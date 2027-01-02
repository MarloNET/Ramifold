import { execFile } from "node:child_process";
import { EventEmitter } from "node:events";
import fsp from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths, type AreaPaths } from "../../src/server/area/area-paths";
import { AreaStore } from "../../src/server/area/area-store";
import { LocalStateFiles } from "../../src/server/area/local-state-files";
import { toHttpError } from "../../src/server/http/http-error-mapper";
import type { AiRequestOrder } from "../../src/server/plan/ai-request-coordinator";
import { InstanceLock } from "../../src/server/startup/instance-lock";
import { ShutdownController } from "../../src/server/startup/shutdown-controller";
import { systemClock } from "../../src/server/clock";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { errnoError, faultFs } from "../helpers/fault-fs";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";
import { runRamifoldToExit, startRamifold } from "../helpers/ramifold-process";

// AiRequestCoordinator against the simulated Claude Code (TechSpec 2.6, 2.1 "Beenden"; REQ-019, REQ-021, REQ-028,
// REQ-030, REQ-069; issue #105 K1 to K6). The kind services (chat, suggestions, summary) follow with their tasks, so
// the tests start requests at the coordinator with an order of their own; abort and events go over HTTP and SSE.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R7P1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R7A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R7A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R7A2",
};

let projectFolder: string;
let paths: AreaPaths;
let recordDir: string;
let t: TestApp | undefined;

beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-ai-request-")));
  paths = areaPaths(projectFolder);
  recordDir = path.join(projectFolder, "record");
  await writeSeedArea(projectFolder);
  await fsp.mkdir(paths.localTmp, { recursive: true });
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval" },
    ],
  });
  await confirmConsent();
  vi.stubEnv("RAMIFOLD_FAKE_RECORD_DIR", recordDir);
  vi.stubEnv("RAMIFOLD_FAKE_SCENARIO_FILE", "");
  scenario("demo");
});

afterEach(async () => {
  await t?.close();
  t = undefined;
  vi.unstubAllEnvs();
  await fsp.rm(projectFolder, { recursive: true, force: true });
});

const scenario = (name: string) => vi.stubEnv("RAMIFOLD_FAKE_SCENARIO", name);
const confirmConsent = () =>
  fsp.writeFile(paths.consentJson, JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));

function order(overrides: Partial<AiRequestOrder> = {}): AiRequestOrder {
  return {
    kind: "chat",
    planId: PLAN_ID,
    nodeId: ID.n1,
    windowId: "01JDQ7Z8M3A6Y2W4X5V7T9R7W1",
    prepare: async () => ({ context: "# Context\n\nNode 1", message: "What next?", session: { mode: "new" } }),
    ...overrides,
  };
}

/** Runs of `fake-claude` recorded so far (one JSON file per process start). */
async function records(): Promise<string[]> {
  try {
    return (await fsp.readdir(recordDir)).filter((name) => /^\d+\.json$/.test(name));
  } catch {
    return [];
  }
}

const tmpFiles = () => fsp.readdir(paths.localTmp);

async function errorLogEntries(): Promise<Array<Record<string, unknown>>> {
  try {
    const text = await fsp.readFile(paths.errorsLog, "utf8");
    return text.split("\n").filter(Boolean).map((line) => JSON.parse(line) as Record<string, unknown>);
  } catch {
    return [];
  }
}

async function processesWith(marker: string): Promise<string[]> {
  const { stdout } = await promisify(execFile)("ps", ["-eo", "pid=,args="]);
  return stdout.split("\n").filter((line) => line.includes(marker) && !line.includes("ps -eo"));
}

type SseEvent = { name: string; data: Record<string, unknown> };

/** A real SSE connection to GET /api/events; resolves after `connected`. */
function openWindow(app: TestApp): Promise<{ windowId: string; events: SseEvent[]; close(): void }> {
  return new Promise((resolve, reject) => {
    const events: SseEvent[] = [];
    const req = http.get({ host: "127.0.0.1", port: app.port, path: "/api/events", headers: { host: app.host } }, (res) => {
      let buffer = "";
      res.setEncoding("utf8").on("data", (chunk: string) => {
        buffer += chunk;
        let end;
        while ((end = buffer.indexOf("\n\n")) !== -1) {
          const block = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          const name = /^event: (.*)$/m.exec(block)?.[1];
          const data = /^data: (.*)$/m.exec(block)?.[1];
          if (name === undefined || data === undefined) continue;
          const event = { name, data: JSON.parse(data) as Record<string, unknown> };
          events.push(event);
          if (name === "connected") resolve({ windowId: event.data.windowId as string, events, close: () => req.destroy() });
        }
      });
    });
    req.on("error", reject);
  });
}

const aiEvents = (events: SseEvent[]) => events.filter((event) => event.name.startsWith("ai_request_"));

function headersOf(windowId: string) {
  return {
    host: t!.host,
    "x-ramifold-instance": TEST_INSTANCE_ID,
    "x-ramifold-window": windowId,
    "content-type": "application/json",
    "x-ramifold-request-id": crypto.randomUUID(),
  };
}

function abortOverHttp(windowId: string, requestId: string) {
  return t!.app.inject({ method: "POST", url: `/api/ai-requests/${requestId}/abort`, headers: headersOf(windowId), payload: "{}" });
}

/** Resolves with `ai_request_finished` of the request once the window got it. */
async function finishedEvent(events: SseEvent[], requestId: string, timeout = 15_000) {
  let found: SseEvent | undefined;
  await vi.waitFor(
    () => {
      found = events.find((event) => event.name === "ai_request_finished" && event.data.requestId === requestId);
      expect(found).toBeDefined();
    },
    { timeout, interval: 20 },
  );
  return found!.data;
}

describe("K1: one slot per instance (REQ-069)", () => {
  it("a second request for another node gets 409 ai_request_running with number and title of the running node; no agent is started", async () => {
    scenario("slow_10s");
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t);
    const { requestId } = await t.aiRequestCoordinator.start(order({ nodeId: ID.n1 }));
    await vi.waitFor(async () => expect(await records()).toHaveLength(1));

    const second = await t.aiRequestCoordinator.start(order({ nodeId: ID.n2, kind: "suggest" })).catch((error: unknown) => error);
    expect(toHttpError(second)).toEqual({
      statusCode: 409,
      body: {
        error: {
          code: "ai_request_running",
          details: { planId: PLAN_ID, nodeId: ID.n1, nodeNumber: "1", nodeTitle: "Datenquellen und Ingestion", kind: "chat" },
        },
      },
    });
    // Rejections by REQ-069 are no error case: no record of fake-claude, no line, no entry (TechSpec 2.0).
    expect(await records()).toHaveLength(1);
    expect(t.aiRequestCoordinator.running?.requestId).toBe(requestId);
    expect(t.errorLines).toEqual([]);
    expect(await errorLogEntries()).toEqual([]);

    expect((await abortOverHttp(window.windowId, requestId)).statusCode).toBe(200);
    window.close();
  });
});

describe("K2: data notice (AC-REQ-030-01, AC-REQ-030-02)", () => {
  it("without a confirmed consent.json the request gets 409 consent_required and starts no agent; with it, it starts", async () => {
    await fsp.rm(paths.consentJson);
    t = await startTestApp({ projectFolder });
    const rejected = await t.aiRequestCoordinator.start(order()).catch((error: unknown) => error);
    expect(toHttpError(rejected)).toEqual({ statusCode: 409, body: { error: { code: "consent_required" } } });
    expect(t.aiRequestCoordinator.running).toBeNull();
    expect(await records()).toEqual([]);
    expect(await tmpFiles()).toEqual([]);

    await confirmConsent();
    const window = await openWindow(t);
    const { requestId } = await t.aiRequestCoordinator.start(order());
    expect((await finishedEvent(window.events, requestId)).outcome).toBe("complete");
    expect(await records()).toHaveLength(1);
    window.close();
  });
});

describe("K3: events and abort (REQ-019, REQ-021)", () => {
  it("demo: start and end go to all windows as ai_request_started and ai_request_finished, without text; the slot is free again", async () => {
    t = await startTestApp({ projectFolder });
    const a = await openWindow(t);
    const b = await openWindow(t);
    const parts: string[] = [];
    const { requestId } = await t.aiRequestCoordinator.start(order({ nodeId: ID.n2, onText: (text) => parts.push(text) }));
    await finishedEvent(a.events, requestId);
    await finishedEvent(b.events, requestId);

    const expected = [
      {
        name: "ai_request_started",
        data: { requestId, planId: PLAN_ID, nodeId: ID.n2, nodeNumber: "2", nodeTitle: "Retrieval", kind: "chat" },
      },
      {
        name: "ai_request_finished",
        data: { requestId, planId: PLAN_ID, nodeId: ID.n2, kind: "chat", outcome: "complete", cause: null, saved: false, reason: null },
      },
    ];
    expect(aiEvents(a.events)).toEqual(expected);
    expect(aiEvents(b.events)).toEqual(expected);
    expect(parts.length).toBeGreaterThan(0);
    for (const event of [...a.events, ...b.events]) expect(JSON.stringify(event.data)).not.toContain(parts[0]!);
    expect(t.aiRequestCoordinator.running).toBeNull();
    expect(await tmpFiles()).toEqual([]);
    a.close();
    b.close();
  });

  it("a window connecting during a request gets it in connected", async () => {
    scenario("hang");
    t = await startTestApp({ projectFolder });
    const { requestId } = await t.aiRequestCoordinator.start(order());
    const late = await openWindow(t);
    expect(late.events[0]!.data.aiRequest).toMatchObject({ requestId, nodeId: ID.n1, nodeNumber: "1" });
    expect((await abortOverHttp(late.windowId, requestId)).statusCode).toBe(200);
    late.close();
  });

  it("hang: POST abort ends the agent process, frees the slot and reports aborted_by_planner to all windows", async () => {
    scenario("hang");
    t = await startTestApp({ projectFolder });
    const a = await openWindow(t);
    const b = await openWindow(t);
    const { requestId } = await t.aiRequestCoordinator.start(order());
    await vi.waitFor(async () => expect(await processesWith(requestId)).toHaveLength(1), { timeout: 5000 });
    expect((await tmpFiles()).sort()).toEqual([`${requestId}.context.md`, `${requestId}.mcp.json`, `${requestId}.settings.json`]);

    const res = await abortOverHttp(a.windowId, requestId);

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({});
    expect(await processesWith(requestId)).toEqual([]);
    expect(t.aiRequestCoordinator.running).toBeNull();
    expect(await tmpFiles()).toEqual([]);
    for (const window of [a, b]) {
      expect(await finishedEvent(window.events, requestId)).toMatchObject({ outcome: "aborted", cause: "aborted_by_planner" });
    }
    // An abort by the planner is no error case (TechSpec 2.14).
    expect(await errorLogEntries()).toEqual([]);
    a.close();
    b.close();
  });

  it("POST abort for a request that no longer runs answers 404 ai_request_not_found", async () => {
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t);
    const { requestId } = await t.aiRequestCoordinator.start(order());
    await finishedEvent(window.events, requestId);
    const res = await abortOverHttp(window.windowId, requestId);
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: { code: "ai_request_not_found" } });
    expect((await abortOverHttp(window.windowId, "01JDQ7Z8M3A6Y2W4X5V7T9R7ZZ")).statusCode).toBe(404);
    window.close();
  });

  it("an agent error ends the request as incomplete with its cause, frees the slot, deletes the files and reports ai_request_failed", async () => {
    scenario("exit_unexpected");
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t);
    const { requestId } = await t.aiRequestCoordinator.start(order());
    expect(await finishedEvent(window.events, requestId)).toMatchObject({ outcome: "incomplete", cause: "agent_exited" });
    expect(t.aiRequestCoordinator.running).toBeNull();
    expect(await tmpFiles()).toEqual([]);
    expect(await errorLogEntries()).toEqual([
      expect.objectContaining({ kind: "ai_request_failed", cause: "agent_exited", planId: PLAN_ID, nodeId: ID.n1, nodeNumber: "1", requestKind: "chat", detail: expect.stringMatching(/^exit=\d+$/) }),
    ]);
    // The next request gets the slot.
    scenario("demo");
    const next = await t.aiRequestCoordinator.start(order({ nodeId: ID.n2 }));
    expect((await finishedEvent(window.events, next.requestId)).outcome).toBe("complete");
    window.close();
  });

  it("the idle limit ends a hanging request with timeout (TechSpec 2.6, N-09)", async () => {
    scenario("hang");
    t = await startTestApp({ projectFolder, agent: { idleTimeoutMs: 300 } });
    const window = await openWindow(t);
    const { requestId } = await t.aiRequestCoordinator.start(order());
    expect(await finishedEvent(window.events, requestId)).toMatchObject({ outcome: "incomplete", cause: "timeout" });
    expect(t.aiRequestCoordinator.running).toBeNull();
    expect(await tmpFiles()).toEqual([]);
    window.close();
  });
});

describe("K4: functions without AI keep working during a request (AC-REQ-069-05)", () => {
  it("rename, add a node and save a result during slow_10s; the request goes on", async () => {
    scenario("slow_10s");
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t);
    const { requestId } = await t.aiRequestCoordinator.start(order({ nodeId: ID.n1 }));
    const inject = (method: "POST" | "PATCH", url: string, body: unknown) =>
      t!.app.inject({ method, url, headers: headersOf(window.windowId), payload: JSON.stringify(body) });

    const renamed = await inject("PATCH", `/api/plans/${PLAN_ID}/nodes/${ID.n1}`, { title: "Datenquellen" });
    const added = await inject("POST", `/api/plans/${PLAN_ID}/nodes`, { parentId: ID.n2, title: "Chunking", objective: "" });
    const saved = await inject("POST", `/api/plans/${PLAN_ID}/nodes/${ID.n2}/results`, { status: "concept", content: "BAAI/bge-m3", basis: "empty", aiDraftId: null });

    expect([renamed.statusCode, added.statusCode, saved.statusCode]).toEqual([200, 201, 201]);
    expect(t.aiRequestCoordinator.running?.requestId).toBe(requestId);
    expect(aiEvents(window.events).map((event) => event.name)).toEqual(["ai_request_started"]);
    expect(await processesWith(requestId)).toHaveLength(1);

    expect((await abortOverHttp(window.windowId, requestId)).statusCode).toBe(200);
    window.close();
  });
});

describe("K5: orderly shutdown and temp files (TechSpec 2.1 \"Beenden\", REQ-028)", () => {
  it("SIGTERM during slow_10s ends the request with instance_stopped, ends the agent, frees the slot, deletes lock and files, exit code 0", async () => {
    scenario("slow_10s");
    t = await startTestApp({ projectFolder });
    const lock = new InstanceLock({ store: t.areaStore, clock: systemClock, instanceId: TEST_INSTANCE_ID, projectFolder, pid: process.pid });
    expect(await lock.acquire(t.port, { state: "missing" })).toBe(true);
    const window = await openWindow(t);
    const { requestId } = await t.aiRequestCoordinator.start(order());
    await vi.waitFor(async () => expect(await processesWith(requestId)).toHaveLength(1), { timeout: 5000 });

    const proc = Object.assign(new EventEmitter(), { exitCodes: [] as number[], exit(code: number) { this.exitCodes.push(code); } });
    const app = t;
    new ShutdownController(
      {
        stopAiRequest: () => app.aiRequestCoordinator.stopForShutdown(),
        closeHttp: async () => undefined,
        releaseLock: () => lock.release(),
      },
      proc,
    ).install();
    proc.emit("SIGTERM");
    await vi.waitFor(() => expect(proc.exitCodes).toEqual([0]), { timeout: 5000 });

    expect(await finishedEvent(window.events, requestId)).toMatchObject({ outcome: "incomplete", cause: "instance_stopped" });
    expect(t.aiRequestCoordinator.running).toBeNull();
    expect(await processesWith(requestId)).toEqual([]);
    await expect(fsp.access(paths.instanceLock)).rejects.toMatchObject({ code: "ENOENT" });
    expect(await tmpFiles()).toEqual([]);
    window.close();
  });

  it("leftovers of an earlier run in local/tmp/ are deleted by the next start once it holds the lock (built server)", async () => {
    const leftovers = ["01JDQ7Z8M3A6Y2W4X5V7T9R7R1.context.md", "01JDQ7Z8M3A6Y2W4X5V7T9R7R1.settings.json", "x.tmp-1a2b3c4d"];
    for (const name of leftovers) await fsp.writeFile(path.join(paths.localTmp, name), "left over");
    const running = await startRamifold({ folder: projectFolder });
    try {
      expect(await tmpFiles()).toEqual([]);
      await fsp.access(paths.instanceLock);

      // A second start that finds the running instance (TERM-003) holds no lock and deletes nothing.
      await fsp.writeFile(path.join(paths.localTmp, leftovers[0]!), "of the running instance");
      expect((await runRamifoldToExit({ folder: projectFolder })).code).toBe(1);
      expect(await tmpFiles()).toEqual([leftovers[0]]);
    } finally {
      await running.stop();
    }
    expect((await running.exited).code).toBe(0);
  });

  it("stopForShutdown without a running request ends at once", async () => {
    t = await startTestApp({ projectFolder });
    await expect(t.aiRequestCoordinator.stopForShutdown()).resolves.toBeUndefined();
  });
});

describe("K6: files of a run (TechSpec 2.6, N-07, N-08)", () => {
  it("the run files are in local/tmp/ while the agent runs and contain what the adapter returned", async () => {
    scenario("hang");
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t);
    const { requestId } = await t.aiRequestCoordinator.start(order());
    expect(await fsp.readFile(path.join(paths.localTmp, `${requestId}.context.md`), "utf8")).toBe("# Context\n\nNode 1");
    await vi.waitFor(async () => expect(await records()).toHaveLength(1));
    const record = JSON.parse(await fsp.readFile(path.join(recordDir, "1.json"), "utf8")) as { context: string; stdin: string };
    expect(record).toMatchObject({ context: "# Context\n\nNode 1", stdin: "What next?" });
    expect((await abortOverHttp(window.windowId, requestId)).statusCode).toBe(200);
    window.close();
  });

  it("a write error (ENOSPC injected) answers 500 save_failed disk_full: slot free, no process, no file in local/tmp/, one save_failed entry, no event", async () => {
    const enospc = faultFs({ override: { open: () => Promise.reject(errnoError("ENOSPC")) } }).fs;
    t = await startTestApp({ projectFolder, areaStore: new AreaStore(paths, new LocalStateFiles(paths, enospc)) });
    const window = await openWindow(t);

    const error = await t.aiRequestCoordinator.start(order()).catch((e: unknown) => e);

    expect(toHttpError(error)).toEqual({ statusCode: 500, body: { error: { code: "save_failed", details: { cause: "disk_full" } } } });
    expect(t.aiRequestCoordinator.running).toBeNull();
    expect(await records()).toEqual([]);
    expect(await tmpFiles()).toEqual([]);
    expect(await errorLogEntries()).toEqual([
      expect.objectContaining({ kind: "save_failed", cause: "disk_full", planId: PLAN_ID, nodeId: ID.n1, nodeNumber: "1", detail: "ENOSPC" }),
    ]);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(aiEvents(window.events)).toEqual([]);
    window.close();
  });

  it("a contract violation of the adapter (invalid session id) answers 500 internal_error: slot free, no process, no files, no own report (N-25)", async () => {
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t);
    const bad = order({ prepare: async () => ({ context: "x", message: "y", session: { mode: "resume", sessionId: "-bad" } }) });

    const error = await t.aiRequestCoordinator.start(bad).catch((e: unknown) => e);

    expect(toHttpError(error)).toEqual({ statusCode: 500, body: { error: { code: "internal_error" } } });
    expect(t.aiRequestCoordinator.running).toBeNull();
    expect(await records()).toEqual([]);
    expect(await tmpFiles()).toEqual([]);
    // The error handler of createHttpApp reports it (TechSpec 2.14, v0.24, N-25); see internal-error.test.ts.
    expect(await errorLogEntries()).toEqual([]);
    expect(t.errorLines).toEqual([]);
    expect(aiEvents(window.events)).toEqual([]);
    window.close();
  });
});
