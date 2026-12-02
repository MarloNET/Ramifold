import fsp from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { areaPaths } from "../../src/server/area/area-paths";
import { ChatFileWithoutNewlineError } from "../../src/server/area/chat-file";
import { PlanStamp } from "../../src/server/area/plan-stamp";
import { WriteQueue } from "../../src/server/area/write-queue";
import type { ErrorReport } from "../../src/server/observability/error-reporter";
import { NodeNotFoundError } from "../../src/server/plan/plan-errors";
import { errnoError } from "../helpers/fault-fs";
import { createTempProject, type TempProject } from "../helpers/temp-project";

// TechSpec 2.12 "Serialisierung von Prüfung und Schreiben" (FIND-024): one job at a time per plan, in the order of
// enqueueing; a check enqueued while a write job sits between writing and refreshing the stamp runs only afterwards.

const noReports = { report: async () => undefined };

function hold() {
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => (release = resolve));
  return { released, release };
}

describe("WriteQueue", () => {
  it("runs the jobs of one plan one after another in enqueue order", async () => {
    const queue = new WriteQueue(noReports);
    const log: string[] = [];
    const gate = hold();
    const first = queue.run("P", async () => {
      log.push("first:start");
      await gate.released;
      log.push("first:end");
      return 1;
    });
    const second = queue.run("P", async () => {
      log.push("second");
      return 2;
    });
    await Promise.resolve();
    expect(log).toEqual(["first:start"]);
    gate.release();
    await expect(Promise.all([first, second])).resolves.toEqual([1, 2]);
    expect(log).toEqual(["first:start", "first:end", "second"]);
  });

  it("continues after a failed job and passes the error to its caller", async () => {
    const queue = new WriteQueue(noReports);
    const failed = queue.run("P", async () => {
      throw new Error("ENOSPC");
    });
    const next = queue.run("P", async () => "ok");
    await expect(failed).rejects.toThrow("ENOSPC");
    await expect(next).resolves.toBe("ok");
  });

  it("does not make other plans wait", async () => {
    const queue = new WriteQueue(noReports);
    const gate = hold();
    const blocked = queue.run("P", () => gate.released);
    await expect(queue.run("Q", async () => "other")).resolves.toBe("other");
    gate.release();
    await blocked;
  });
});

describe("WriteQueue with PlanStamp (FIND-024)", () => {
  let project: TempProject;
  let planDir: string;
  beforeEach(async () => {
    project = await createTempProject();
    planDir = path.join(project.dir, ".ramifold", "plans", "P");
    await fsp.mkdir(planDir, { recursive: true });
    await fsp.writeFile(path.join(planDir, "plan.json"), "{}\n");
  });
  afterEach(() => project.cleanup());

  it.each([
    ["finishes", false],
    ["fails midway", true],
  ])("a check enqueued between writing and refreshing runs afterwards and finds no deviation (write job %s)", async (_name, fails) => {
    const queue = new WriteQueue(noReports);
    const stamp = await PlanStamp.capture(areaPaths(project.dir), "P");
    const written = hold();
    const proceed = hold();
    const writeJob = queue.run("P", async () => {
      try {
        await fsp.writeFile(path.join(planDir, "node.json"), "{}\n");
        written.release();
        await proceed.released;
        if (fails) throw new Error("EIO");
      } finally {
        await stamp.refresh(["node.json"]);
      }
    });
    await written.released;
    const check = queue.run("P", () => stamp.matchesDisk());
    proceed.release();
    await writeJob.catch(() => undefined);
    await expect(check).resolves.toBe(true);
  });
});

describe("WriteQueue.write (TechSpec 2.12 \"Schreibauftrag\")", () => {
  let project: TempProject;
  let planDir: string;
  beforeEach(async () => {
    project = await createTempProject();
    planDir = path.join(project.dir, ".ramifold", "plans", "P");
    await fsp.mkdir(planDir, { recursive: true });
    await fsp.writeFile(path.join(planDir, "plan.json"), "{}\n");
  });
  afterEach(() => project.cleanup());

  it.each([
    ["finishes", false],
    ["fails midway", true],
  ])("refreshes the stamp of the touched paths in the same job (write job %s)", async (_name, fails) => {
    const queue = new WriteQueue(noReports);
    const stamp = await PlanStamp.capture(areaPaths(project.dir), "P");
    const job = queue.write("P", stamp, () => null, async (touch) => {
      touch("nodes/N.json");
      await fsp.mkdir(path.join(planDir, "nodes"));
      await fsp.writeFile(path.join(planDir, "nodes", "N.json"), "{}\n");
      if (fails) throw new Error("EIO");
      return "done";
    });
    const check = queue.run("P", () => stamp.matchesDisk());
    if (fails) await expect(job).rejects.toThrow("EIO");
    else await expect(job).resolves.toBe("done");
    await expect(check).resolves.toBe(true);
    expect(stamp.paths()).toEqual(["nodes/N.json", "plan.json"]);
  });
});

// TechSpec 2.14 "Wer `save_failed` meldet" (v0.23, N-22; v0.24, N-24): a failed write job reports `save_failed` exactly
// once, with the node from `subject`, and passes the error on unchanged; other errors and check jobs report nothing.
describe("WriteQueue.write reports a failed write (TechSpec 2.14, N-22)", () => {
  const NODE = { nodeId: "01JNODE00000000000000000000", nodeNumber: "2.1" };

  function setupReports() {
    const reports: ErrorReport[] = [];
    return { reports, queue: new WriteQueue({ report: async (report) => void reports.push(report) }) };
  }

  it("a job failing with ENOSPC reports once save_failed disk_full with detail and node, and passes the error on", async () => {
    const { queue, reports } = setupReports();
    const failure = errnoError("ENOSPC");
    const error = await queue
      .write("P", null, () => NODE, async () => {
        throw failure;
      })
      .catch((e: unknown) => e);
    expect(error).toBe(failure);
    expect(reports).toEqual([{ kind: "save_failed", cause: "disk_full", planId: "P", detail: "ENOSPC", ...NODE }]);
  });

  it("subject null: the report has no node", async () => {
    const { queue, reports } = setupReports();
    await queue.write("P", null, () => null, async () => Promise.reject(errnoError("EACCES"))).catch(() => undefined);
    expect(reports).toEqual([{ kind: "save_failed", cause: "no_permission", planId: "P", detail: "EACCES" }]);
  });

  it("ChatFileWithoutNewlineError reports once save_failed file_system_error without detail", async () => {
    const { queue, reports } = setupReports();
    const failure = new ChatFileWithoutNewlineError("chats/C.jsonl");
    const error = await queue.write("P", null, () => NODE, async () => Promise.reject(failure)).catch((e: unknown) => e);
    expect(error).toBe(failure);
    expect(reports).toEqual([{ kind: "save_failed", cause: "file_system_error", planId: "P", ...NODE }]);
  });

  it.each([
    ["a DomainError", new NodeNotFoundError("P", "N")],
    ["an error without code", new Error("unexpected")],
    ["ERR_INVALID_ARG_VALUE (no errno code, N-24)", Object.assign(new Error("injected"), { code: "ERR_INVALID_ARG_VALUE" })],
  ])("a job ending with %s reports nothing and passes the error on", async (_name, failure) => {
    const { queue, reports } = setupReports();
    let asked = false;
    const error = await queue
      .write("P", null, () => ((asked = true), NODE), async () => Promise.reject(failure))
      .catch((e: unknown) => e);
    expect(error).toBe(failure);
    expect(reports).toEqual([]);
    expect(asked).toBe(false);
  });

  it("a check job (run) never reports, also with an errno code", async () => {
    const { queue, reports } = setupReports();
    const failure = errnoError("EIO");
    await expect(queue.run("P", async () => Promise.reject(failure))).rejects.toBe(failure);
    expect(reports).toEqual([]);
  });
});
