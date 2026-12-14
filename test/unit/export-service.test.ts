import fsp from "node:fs/promises";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { areaPaths } from "../../src/server/area/area-paths";
import { AreaStore } from "../../src/server/area/area-store";
import type { LoadedPlan } from "../../src/server/area/plan-validator";
import { WriteQueue } from "../../src/server/area/write-queue";
import { ExportService } from "../../src/server/plan/export-service";
import { PlanReadOnlyError, SaveFailedError } from "../../src/server/plan/plan-errors";
import type { PlanRegistry } from "../../src/server/plan/plan-registry";
import { errnoError } from "../helpers/fault-fs";
import { createTempProject } from "../helpers/temp-project";

// ExportService (TechSpec 2.13, 2.0 "Prüfreihenfolge", 2.12, 2.14): renders the saved state with renderExport and
// replaces PLAN.md in one write job of the plan's WriteQueue after the stamp check. A read-only plan and a deviating
// stamp are `409 plan_read_only` with nothing written (the plan becomes read-only); a write error is `500 save_failed`,
// reported once by WriteQueue. DER-66-01, DER-66-02.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
const ROOT = "01JDQ7Z8M3A6Y2W4X5V7T9R1N0";
const NOW = new Date("2026-11-24T09:42:00.000Z");

function setup(
  options: { state?: "writable" | "read_only"; stampMatches?: boolean; writeError?: Error; areaStore?: Pick<AreaStore, "writeExport"> } = {},
) {
  const plan = {
    planId: PLAN_ID,
    title: "Eigenes produktives RAG",
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      {
        id: ROOT,
        parentId: null,
        position: "a0",
        title: "Eigenes produktives RAG",
        objective: "",
        createdAt: "2026-11-03T10:00:00.000Z",
        updatedAt: "2026-11-03T10:00:00.000Z",
      },
    ],
    results: new Map(),
    chats: new Map(),
  } as LoadedPlan;
  const runtime = { state: options.state ?? "writable", planId: PLAN_ID, plan, detectedAt: null, stamp: {
    matchesDisk: vi.fn(async () => options.stampMatches ?? true),
    refresh: vi.fn(async () => undefined),
  } };
  const planRegistry = {
    getLoaded: vi.fn(async () => runtime),
    markReadOnly: vi.fn(() => {
      runtime.state = "read_only";
    }),
  } as unknown as Pick<PlanRegistry, "getLoaded" | "markReadOnly">;
  const written: { planId: string; content: string }[] = [];
  const areaStore = options.areaStore ?? {
    writeExport: vi.fn(async (planId: string, content: string) => {
      if (options.writeError !== undefined) throw options.writeError;
      written.push({ planId, content });
      return `.ramifold/plans/${planId}/PLAN.md`;
    }),
  };
  const report = vi.fn(async () => undefined);
  const writeQueue = new WriteQueue({ report });
  const service = new ExportService({ planRegistry, writeQueue, areaStore, clock: { now: () => NOW } });
  return { service, runtime, planRegistry, written, report };
}

describe("ExportService.export", () => {
  it("DER-66-01/DER-66-02: writes the rendered document after the stamp check and answers with path and time", async () => {
    vi.stubEnv("TZ", "Europe/Berlin");
    const { service, runtime, written } = setup();

    const answer = await service.export(PLAN_ID);

    expect(answer).toEqual({ relativePath: `.ramifold/plans/${PLAN_ID}/PLAN.md`, exportedAt: "2026-11-24T09:42:00.000Z" });
    expect(runtime.stamp.matchesDisk).toHaveBeenCalledTimes(1);
    expect(written).toHaveLength(1);
    expect(written[0]!.content).toBe(
      "# Eigenes produktives RAG\n\nExported by Ramifold on 2026-11-24 10:42 (UTC+01:00). Each export overwrites this file.\n\n**Objective**\n\nNo objective.\n\n**Result: No result yet**\n",
    );
    vi.unstubAllEnvs();
  });

  it("a read-only plan is 409 plan_read_only without a stamp check and without writing", async () => {
    const { service, runtime, written } = setup({ state: "read_only" });

    await expect(service.export(PLAN_ID)).rejects.toBeInstanceOf(PlanReadOnlyError);
    expect(runtime.stamp.matchesDisk).not.toHaveBeenCalled();
    expect(written).toEqual([]);
  });

  it("a stamp deviating from the files makes the plan read-only: 409 plan_read_only, nothing written, nothing reported", async () => {
    const { service, planRegistry, written, report } = setup({ stampMatches: false });

    const error = await service.export(PLAN_ID).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(PlanReadOnlyError);
    expect((error as PlanReadOnlyError).details).toEqual({ planId: PLAN_ID, planTitle: "Eigenes produktives RAG" });
    expect(planRegistry.markReadOnly).toHaveBeenCalledWith(PLAN_ID);
    expect(written).toEqual([]);
    expect(report).not.toHaveBeenCalled();
  });

  it("a write error is 500 save_failed with its cause, reported exactly once without a node", async () => {
    const { service, report } = setup({ writeError: errnoError("ENOSPC") });

    const error = await service.export(PLAN_ID).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SaveFailedError);
    expect((error as SaveFailedError).details).toEqual({ cause: "disk_full" });
    expect(report).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith({ kind: "save_failed", cause: "disk_full", planId: PLAN_ID, detail: "ENOSPC" });
  });

  it("an unexpected error is passed on unchanged and not reported as save_failed", async () => {
    const unexpected = new TypeError("boom");
    const { service, report } = setup({ writeError: unexpected });

    await expect(service.export(PLAN_ID)).rejects.toBe(unexpected);
    expect(report).not.toHaveBeenCalled();
  });

  it.skipIf(process.getuid?.() === 0)(
    "AC-REQ-049-04: with a Ramifold area that is not writable the export is 500 save_failed no_permission and the existing PLAN.md stays byte-identical, without a temporary file",
    async () => {
      const project = await createTempProject();
      const paths = areaPaths(project.dir);
      const planDir = paths.planDir(PLAN_ID);
      const exportFile = path.join(planDir, "PLAN.md");
      await fsp.mkdir(planDir, { recursive: true });
      await fsp.writeFile(exportFile, "# Earlier export\n\nHand note.\n");
      const before = await fsp.readFile(exportFile);
      await fsp.chmod(planDir, 0o555);
      try {
        const { service, written } = setup({ areaStore: new AreaStore(paths) });

        const error = await service.export(PLAN_ID).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(SaveFailedError);
        expect((error as SaveFailedError).details).toEqual({ cause: "no_permission" });
        expect(written).toEqual([]);
        expect(Buffer.compare(await fsp.readFile(exportFile), before)).toBe(0);
        expect(await fsp.readdir(planDir)).toEqual(["PLAN.md"]);
      } finally {
        await fsp.chmod(planDir, 0o755);
        await project.cleanup();
      }
    },
  );
});
