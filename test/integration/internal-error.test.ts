import fsp from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AgentGateway } from "../../src/server/agent/agent-gateway";
import { areaPaths } from "../../src/server/area/area-paths";
import { AreaStore } from "../../src/server/area/area-store";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { errnoError } from "../helpers/fault-fs";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";
import { createTempProject, type TempProject } from "../helpers/temp-project";

// Who reports internal_error (TechSpec 2.14, v0.24, N-25; DER-67-07, REQ-063): every error that toHttpError maps to
// `500 internal_error` is reported exactly once by the error handler of createHttpApp, before the answer is sent;
// `detail` is the error class, never the message text. Other error answers and a repetition report nothing.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R6P1";
const ROOT = "01JDQ7Z8M3A6Y2W4X5V7T9R6A0";
const NODE = "01JDQ7Z8M3A6Y2W4X5V7T9R6A1";
const LINE = /^\[ramifold\] \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z internal_error Error$/;

let project: TempProject;
let app: TestApp | undefined;
let store: AreaStore;

beforeEach(async () => {
  project = await createTempProject();
  await writeSeedArea(project.dir);
  await fsp.mkdir(areaPaths(project.dir).localTmp, { recursive: true });
  await writeSeedPlan(project.dir, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ROOT, parentId: null, title: "Project", position: "a0" },
      { id: NODE, parentId: ROOT, title: "Node", position: "a0" },
    ],
  });
  store = new AreaStore(areaPaths(project.dir));
  vi.stubEnv("RAMIFOLD_FAKE_RECORD_DIR", "");
  vi.stubEnv("RAMIFOLD_FAKE_SCENARIO_FILE", "");
  vi.stubEnv("RAMIFOLD_FAKE_SCENARIO", "demo");
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await app?.close();
  app = undefined;
  await project.cleanup();
});

function headers(requestId = crypto.randomUUID(), contentType = "application/json") {
  const windowId = app!.windowHub.open({ write: () => true, on: () => undefined });
  return {
    host: app!.host,
    "x-ramifold-instance": TEST_INSTANCE_ID,
    "x-ramifold-window": windowId,
    "x-ramifold-request-id": requestId,
    "content-type": contentType,
  };
}

function post(url: string, payload: string, requestHeaders = headers()) {
  return app!.app.inject({ method: "POST", url, headers: requestHeaders, payload });
}

const addNode = (requestHeaders = headers()) =>
  post(`/api/plans/${PLAN_ID}/nodes`, JSON.stringify({ parentId: NODE, title: "New node", objective: "private content" }), requestHeaders);

async function entries() {
  const raw = await fsp.readFile(areaPaths(project.dir).errorsLog, "utf8").catch(() => "");
  return raw.split("\n").filter(Boolean).map((line) => JSON.parse(line) as Record<string, unknown>);
}

describe("internal_error is reported exactly once by the error handler of createHttpApp (DER-67-07)", () => {
  it("an unexpected error while adding a node: 500 internal_error, one line and one entry with the error class", async () => {
    vi.spyOn(store, "writeNode").mockRejectedValueOnce(new Error("private path and content"));
    app = await startTestApp({ projectFolder: project.dir, areaStore: store });
    const res = await addNode();
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: { code: "internal_error" } });
    expect(app.errorLines).toHaveLength(1);
    expect(app.errorLines[0]).toMatch(LINE);
    const logged = await entries();
    expect(logged).toEqual([{ at: expect.any(String), kind: "internal_error", detail: "Error" }]);
    expect(JSON.stringify(logged) + app.errorLines.join("") + res.body).not.toContain("private");
  });

  it("the repetition with the same X-Ramifold-Request-Id gives the same answer without a further line or entry (N-23)", async () => {
    vi.spyOn(store, "writeNode").mockRejectedValueOnce(new Error("private"));
    app = await startTestApp({ projectFolder: project.dir, areaStore: store });
    const requestHeaders = headers();
    const first = await addNode(requestHeaders);
    const again = await addNode(requestHeaders);
    expect(again.statusCode).toBe(500);
    expect(again.json()).toEqual(first.json());
    expect(app.errorLines).toHaveLength(1);
    expect(await entries()).toHaveLength(1);
  });

  it("writes the line and no log file when .ramifold/local/ is missing (DER-67-03)", async () => {
    await fsp.rm(areaPaths(project.dir).local, { recursive: true });
    vi.spyOn(store, "writeNode").mockRejectedValueOnce(new Error("private"));
    app = await startTestApp({ projectFolder: project.dir, areaStore: store });
    expect((await addNode()).json()).toEqual({ error: { code: "internal_error" } });
    expect(app.errorLines).toHaveLength(1);
    expect(app.errorLines[0]).toMatch(LINE);
    await expect(fsp.stat(areaPaths(project.dir).errorsLog)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("a contract violation of the adapter in step 7 gives exactly one internal_error line, not two (TechSpec 2.6)", async () => {
    await fsp.writeFile(areaPaths(project.dir).consentJson, JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
    vi.spyOn(AgentGateway.prototype, "run").mockImplementationOnce(() => {
      throw new TypeError("private contract violation");
    });
    app = await startTestApp({ projectFolder: project.dir, areaStore: store });
    const res = await post(`/api/plans/${PLAN_ID}/nodes/${NODE}/chat/messages`, JSON.stringify({ text: "private question" }));
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: { code: "internal_error" } });
    expect(app.errorLines).toHaveLength(1);
    expect(app.errorLines[0]).toMatch(/ internal_error TypeError$/);
    expect(await entries()).toEqual([{ at: expect.any(String), kind: "internal_error", detail: "TypeError" }]);
    expect(app.aiRequestCoordinator.running).toBeNull();
    expect(await fsp.readdir(areaPaths(project.dir).localTmp)).toEqual([]);
  });
});

describe("other error answers are not reported by the error handler (TechSpec 2.14, N-25)", () => {
  beforeEach(async () => {
    app = await startTestApp({ projectFolder: project.dir, areaStore: store });
  });

  it("400 bad_request", async () => {
    const res = await post(`/api/plans/${PLAN_ID}/nodes`, JSON.stringify({ title: 42 }));
    expect(res.statusCode).toBe(400);
    expect(app!.errorLines).toEqual([]);
  });

  it("404 route_not_found", async () => {
    const res = await post("/api/does-not-exist", "{}");
    expect(res.json()).toEqual({ error: { code: "route_not_found" } });
    expect(app!.errorLines).toEqual([]);
  });

  it("413 payload_too_large", async () => {
    const res = await post("/api/plans", JSON.stringify({ title: "Big", objective: "x".repeat(10 * 1024 * 1024) }));
    expect(res.statusCode).toBe(413);
    expect(app!.errorLines).toEqual([]);
  });

  it("415 unsupported_media_type", async () => {
    const res = await post("/api/plans", "title", headers(undefined, "text/plain"));
    expect(res.statusCode).toBe(415);
    expect(app!.errorLines).toEqual([]);
  });

  it("a DomainError (404 node_not_found)", async () => {
    const res = await post(`/api/plans/${PLAN_ID}/nodes`, JSON.stringify({ parentId: "01JDQ7Z8M3A6Y2W4X5V7T9R6ZZ", title: "New node", objective: "" }));
    expect(res.json()).toMatchObject({ error: { code: "node_not_found" } });
    expect(app!.errorLines).toEqual([]);
    expect(await entries()).toEqual([]);
  });

  it("a save_failed gives only its save_failed line and no internal_error line", async () => {
    vi.spyOn(store, "writeNode").mockRejectedValueOnce(errnoError("ENOSPC"));
    const res = await addNode();
    expect(res.json()).toEqual({ error: { code: "save_failed", details: { cause: "disk_full" } } });
    expect(app!.errorLines).toHaveLength(1);
    expect(app!.errorLines[0]).toMatch(/ save_failed cause=disk_full .* ENOSPC$/);
    expect((await entries()).map((entry) => entry.kind)).toEqual(["save_failed"]);
  });
});
