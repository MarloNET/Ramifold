import fsp from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths } from "../../src/server/area/area-paths";
import { AreaStore } from "../../src/server/area/area-store";
import { ChatFileWithoutNewlineError } from "../../src/server/area/chat-file";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { errnoError } from "../helpers/fault-fs";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";
import { createTempProject, type TempProject } from "../helpers/temp-project";

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R5P1";
const ROOT = "01JDQ7Z8M3A6Y2W4X5V7T9R5A0";
const NODE = "01JDQ7Z8M3A6Y2W4X5V7T9R5A1";

let project: TempProject;
let app: TestApp | undefined;
let store: AreaStore;

beforeEach(async () => {
  project = await createTempProject();
  await writeSeedArea(project.dir);
  await fsp.mkdir(areaPaths(project.dir).local, { recursive: true });
  await writeSeedPlan(project.dir, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ROOT, parentId: null, title: "Project", position: "a0" },
      { id: NODE, parentId: ROOT, title: "Node", position: "a0" },
    ],
  });
  store = new AreaStore(areaPaths(project.dir));
});

afterEach(async () => {
  await app?.close();
  app = undefined;
  await project.cleanup();
});

function headers(requestId = crypto.randomUUID()) {
  const windowId = app!.windowHub.open({ write: () => true, on: () => undefined });
  return {
    host: app!.host,
    "x-ramifold-instance": TEST_INSTANCE_ID,
    "x-ramifold-window": windowId,
    "x-ramifold-request-id": requestId,
    "content-type": "application/json",
  };
}

function request(url: string, body: unknown, requestHeaders = headers()) {
  return app!.app.inject({ method: "POST", url, headers: requestHeaders, payload: JSON.stringify(body) });
}

async function reports() {
  const raw = await fsp.readFile(areaPaths(project.dir).errorsLog, "utf8").catch(() => "");
  return raw.split("\n").filter(Boolean).map((line) => JSON.parse(line) as Record<string, unknown>);
}

describe("save_failed (DER-67-02, DER-67-03, DER-67-05)", () => {
  it.each([
    ["EACCES", "no_permission"],
    ["EPERM", "no_permission"],
    ["EROFS", "read_only_file_system"],
    ["ENOSPC", "disk_full"],
    ["EDQUOT", "disk_full"],
    ["EIO", "file_system_error"],
  ] as const)("maps %s on node creation once and caches the failure response", async (errno, cause) => {
    const write = vi.spyOn(store, "writeNode").mockRejectedValueOnce(errnoError(errno));
    app = await startTestApp({ projectFolder: project.dir, areaStore: store });
    const requestHeaders = headers();
    const url = `/api/plans/${PLAN_ID}/nodes`;
    const body = { parentId: NODE, title: "New node", objective: "private content" };
    const first = await request(url, body, requestHeaders);
    expect(first.statusCode).toBe(500);
    expect(first.json()).toEqual({ error: { code: "save_failed", details: { cause } } });
    expect(first.body).not.toContain("private content");
    expect(first.body).not.toContain(errno);
    expect((await request(url, body, requestHeaders)).body).toBe(first.body);
    expect(write).toHaveBeenCalledTimes(1);
    expect(app.errorLines).toHaveLength(1);
    expect(app.errorLines[0]).toMatch(new RegExp(`^\\[ramifold\\] \\d{4}-.* save_failed cause=${cause} plan=${PLAN_ID} node=1/${NODE} ${errno}$`));
    expect(await reports()).toEqual([expect.objectContaining({ kind: "save_failed", cause, planId: PLAN_ID, nodeId: NODE, nodeNumber: "1", detail: errno })]);
    const plan = await app.planRegistry.getLoaded(PLAN_ID);
    expect(plan.plan.nodes).toHaveLength(2);
    const retry = await request(url, body, headers());
    expect(retry.statusCode).toBe(201);
    expect(write).toHaveBeenCalledTimes(2);
    expect(app.errorLines).toHaveLength(1);
  });

  it("reports a result write failure with the action node", async () => {
    vi.spyOn(store, "writeResultVersion").mockRejectedValueOnce(errnoError("ENOSPC"));
    app = await startTestApp({ projectFolder: project.dir, areaStore: store });
    const res = await request(`/api/plans/${PLAN_ID}/nodes/${NODE}/results`, { status: "concept", content: "text", basis: "empty", aiDraftId: null });
    expect(res.json()).toEqual({ error: { code: "save_failed", details: { cause: "disk_full" } } });
    expect(app.errorLines).toHaveLength(1);
    expect((await reports())[0]).toMatchObject({ nodeId: NODE, nodeNumber: "1", detail: "ENOSPC" });
  });

  it("reports a new plan failure with its root node", async () => {
    vi.spyOn(store, "createPlan").mockRejectedValueOnce(errnoError("EROFS"));
    app = await startTestApp({ projectFolder: project.dir, areaStore: store });
    const res = await request("/api/plans", { title: "New project", objective: "" });
    expect(res.json()).toEqual({ error: { code: "save_failed", details: { cause: "read_only_file_system" } } });
    expect(app.errorLines).toHaveLength(1);
    expect(app.errorLines[0]).toMatch(/save_failed cause=read_only_file_system plan=[0-9A-HJKMNP-TV-Z]{26} node=root\/[0-9A-HJKMNP-TV-Z]{26} EROFS$/);
  });

  it("writes one terminal line and no log file when local is not writable", async () => {
    await fsp.rm(areaPaths(project.dir).local, { recursive: true });
    vi.spyOn(store, "writeNode").mockRejectedValueOnce(errnoError("ENOSPC"));
    app = await startTestApp({ projectFolder: project.dir, areaStore: store });
    const res = await request(`/api/plans/${PLAN_ID}/nodes`, { parentId: NODE, title: "New node", objective: "private content" });
    expect(res.json()).toEqual({ error: { code: "save_failed", details: { cause: "disk_full" } } });
    expect(app.errorLines).toHaveLength(1);
    expect(app.errorLines[0]).toMatch(/save_failed cause=disk_full .* ENOSPC$/);
    await expect(fsp.stat(areaPaths(project.dir).errorsLog)).rejects.toMatchObject({ code: "ENOENT" });
    await expect(fsp.stat(areaPaths(project.dir).local)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("reports a chat question write failure once", async () => {
    await fsp.writeFile(areaPaths(project.dir).consentJson, JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
    vi.spyOn(store, "createChat").mockRejectedValueOnce(errnoError("EACCES"));
    app = await startTestApp({ projectFolder: project.dir, areaStore: store });
    const res = await request(`/api/plans/${PLAN_ID}/nodes/${NODE}/chat/messages`, { text: "private question" });
    expect(res.json()).toEqual({ error: { code: "save_failed", details: { cause: "no_permission" } } });
    expect(app.errorLines).toHaveLength(1);
    expect((await reports())[0]).toMatchObject({ nodeId: NODE, nodeNumber: "1", detail: "EACCES" });
  });

  it("reports a chat file without any newline once as file_system_error without detail", async () => {
    await fsp.writeFile(areaPaths(project.dir).consentJson, JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
    vi.spyOn(store, "createChat").mockRejectedValueOnce(new ChatFileWithoutNewlineError("chats/private.jsonl"));
    app = await startTestApp({ projectFolder: project.dir, areaStore: store });
    const res = await request(`/api/plans/${PLAN_ID}/nodes/${NODE}/chat/messages`, { text: "private question" });
    expect(res.json()).toEqual({ error: { code: "save_failed", details: { cause: "file_system_error" } } });
    expect(app.errorLines).toHaveLength(1);
    expect(app.errorLines[0]).toMatch(new RegExp(`^\\[ramifold\\] \\d{4}-.* save_failed cause=file_system_error plan=${PLAN_ID} node=1/${NODE}$`));
    const entries = await reports();
    expect(entries).toEqual([expect.objectContaining({ kind: "save_failed", cause: "file_system_error", nodeId: NODE })]);
    expect(entries[0]).not.toHaveProperty("detail");
  });

  it("a chat question failing with a code that is no errno code is internal_error, not save_failed (N-24)", async () => {
    await fsp.writeFile(areaPaths(project.dir).consentJson, JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
    vi.spyOn(store, "createChat").mockRejectedValueOnce(Object.assign(new Error("private"), { code: "ERR_INVALID_ARG_VALUE" }));
    app = await startTestApp({ projectFolder: project.dir, areaStore: store });
    const res = await request(`/api/plans/${PLAN_ID}/nodes/${NODE}/chat/messages`, { text: "private question" });
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: { code: "internal_error" } });
    expect(app.errorLines.filter((line) => line.includes("save_failed"))).toEqual([]);
    expect((await reports()).filter((entry) => entry.kind === "save_failed")).toEqual([]);
  });

  it("treats an unexpected write exception as internal_error without a system message", async () => {
    vi.spyOn(store, "writeNode").mockRejectedValueOnce(new Error("private path and content"));
    app = await startTestApp({ projectFolder: project.dir, areaStore: store });
    const res = await request(`/api/plans/${PLAN_ID}/nodes`, { parentId: NODE, title: "New node", objective: "" });
    expect(res.json()).toEqual({ error: { code: "internal_error" } });
    expect(res.body).not.toContain("private");
    // The error handler of createHttpApp reports it exactly once with the error class (TechSpec 2.14, v0.24, N-25).
    expect(app.errorLines).toHaveLength(1);
    expect(app.errorLines[0]).toMatch(/^\[ramifold\] \d{4}-\S+ internal_error Error$/);
    expect(app.errorLines[0]).not.toContain("private");
  });

  it("rejects input above 10 MiB without exposing the input", async () => {
    app = await startTestApp({ projectFolder: project.dir, areaStore: store });
    const res = await request("/api/plans", { title: "Big", objective: "private".repeat(2 * 1024 * 1024) });
    expect(res.statusCode).toBe(413);
    expect(res.json()).toEqual({ error: { code: "payload_too_large", details: { limitBytes: 10 * 1024 * 1024 } } });
    expect(res.body).not.toContain("private");
  });
});
