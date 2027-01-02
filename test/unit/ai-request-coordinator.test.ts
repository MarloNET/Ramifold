import { describe, expect, it, vi } from "vitest";
import type { AgentFinding, AgentRunFile, AgentRunResult, AgentRunSpec, AbortReason } from "../../src/server/agent/agent-port";
import type { NodeFile } from "../../src/server/area/file-schemas";
import type { ErrorReport } from "../../src/server/observability/error-reporter";
import { AiRequestCoordinator, type AiRequestEnd, type AiRequestOrder } from "../../src/server/plan/ai-request-coordinator";
import { ConsentRequiredError, NodeNotFoundError, SaveFailedError } from "../../src/server/plan/plan-errors";
import { RamifoldTools } from "../../src/server/plan/ramifold-tools";
import type { AiRequestFinishedEvent, AiRequestInfo } from "../../src/shared/sse-events";
import { errnoError } from "../helpers/fault-fs";

// AiRequestCoordinator with test doubles (TechSpec 2.6): order of the preconditions, the slot, rejections, the run
// files, the contract of AgentPort (N-08) and the end of a request. Against fake-claude: integration test.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R7P1";
const ROOT = "01JDQ7Z8M3A6Y2W4X5V7T9R7A0";
const N1 = "01JDQ7Z8M3A6Y2W4X5V7T9R7A1";
const N2 = "01JDQ7Z8M3A6Y2W4X5V7T9R7A2";
const AT = "2026-11-30T08:00:00.000Z";

const node = (id: string, parentId: string | null, title: string, position: string): NodeFile => ({
  id,
  parentId,
  position,
  title,
  objective: "",
  createdAt: AT,
  updatedAt: AT,
});

type Options = {
  state?: "writable" | "read_only";
  consent?: boolean;
  finding?: AgentFinding["status"];
  writeError?: unknown;
  /** Number of writes that succeed before `writeError` is thrown. */
  writeErrorAfter?: number;
  runThrows?: boolean;
  /** Open promise as hook: step 4 or 5 waits for it (TechSpec 2.6, N-18). */
  consentGate?: Promise<void>;
  agentGate?: Promise<void>;
  /** Open promise as hook: writes after the first one wait for it (fallback files, TechSpec 2.8). */
  writeGate?: Promise<void>;
};

function setup(options: Options = {}) {
  const log: string[] = [];
  const reports: ErrorReport[] = [];
  /** Error reports and `ai_request_finished` in the order they happen. */
  const outputs: string[] = [];
  const started: AiRequestInfo[] = [];
  const finished: AiRequestFinishedEvent[] = [];
  const aborts: AbortReason[] = [];
  const deleted: string[] = [];
  const runs: AgentRunSpec[] = [];
  const written: AgentRunFile[][] = [];
  let endRun!: (result: AgentRunResult) => void;
  const plan = {
    planId: PLAN_ID,
    createdAt: AT,
    title: "RAG",
    nodes: [node(ROOT, null, "RAG", "a0"), node(N1, ROOT, "Sources", "a0"), node(N2, ROOT, "Retrieval", "a1")],
    results: new Map(),
    chats: new Map(),
  };
  const ramifoldTools = new RamifoldTools({
    planRegistry: { getLoaded: async () => ({ state: "writable", planId: PLAN_ID, plan, stamp: null as never, detectedAt: null }) },
    port: () => 4100,
  });
  const coordinator = new AiRequestCoordinator({
    projectFolder: "/work/project",
    ramifoldTools,
    planRegistry: {
      getLoaded: async () => {
        log.push("plan");
        return { state: options.state ?? "writable", planId: PLAN_ID, plan, stamp: null as never, detectedAt: null };
      },
    },
    consentService: {
      assertConfirmed: async () => {
        log.push("consent");
        await options.consentGate;
        if (options.consent === false) throw new ConsentRequiredError();
      },
    },
    agentGateway: {
      ensureAvailable: async () => {
        log.push("agent");
        await options.agentGate;
        return { status: options.finding ?? "ok", version: null };
      },
      runFiles: (spec: AgentRunSpec): AgentRunFile[] => {
        log.push("runFiles");
        return [{ name: `${spec.requestId}.context.md`, content: spec.context }];
      },
      run: (spec: AgentRunSpec) => {
        log.push("run");
        runs.push(spec);
        if (options.runThrows) throw new TypeError("contract violation");
        return {
          done: new Promise<AgentRunResult>((resolve) => (endRun = resolve)),
          abort: (reason: AbortReason) => void aborts.push(reason),
        };
      },
    },
    areaStore: {
      writeRunFiles: async (_requestId: string, files: AgentRunFile[]) => {
        log.push("writeRunFiles");
        written.push(files);
        if (written.length > 1) await options.writeGate;
        if (options.writeError !== undefined && written.length > (options.writeErrorAfter ?? 0)) throw options.writeError;
      },
      deleteRunFiles: async (requestId: string) => {
        log.push("deleteRunFiles");
        deleted.push(requestId);
      },
    },
    windowHub: {
      aiRequestStarted: (info) => void started.push(info),
      aiRequestFinished: (event) => {
        outputs.push("ai_request_finished");
        finished.push(event);
      },
    },
    errorReporter: {
      report: async (report) => {
        outputs.push(report.kind);
        reports.push(report);
      },
    },
  });
  const order = (overrides: Partial<AiRequestOrder> = {}): AiRequestOrder => ({
    kind: "chat",
    planId: PLAN_ID,
    nodeId: N1,
    windowId: "01JDQ7Z8M3A6Y2W4X5V7T9R7W1",
    check: () => void log.push("check"),
    saveBefore: async () => void log.push("saveBefore"),
    prepare: async () => {
      log.push("prepare");
      return { context: "ctx", message: "msg", session: { mode: "new" } };
    },
    ...overrides,
  });
  const end = (result: AgentRunResult) => endRun(result);
  /** Removes a node from the loaded plan, as the deletion of its subtree does (TechSpec 2.4 "Löschen" (2)). */
  const deleteNode = (nodeId: string) => (plan.nodes = plan.nodes.filter((n) => n.id !== nodeId));
  return { coordinator, order, log, reports, outputs, started, finished, aborts, deleted, end, runs, written, deleteNode, ramifoldTools };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const failed = (cause: Extract<AgentRunResult, { outcome: "failed" }>["cause"], exitCode: number | null = 1, signal: string | null = null): AgentRunResult => ({
  outcome: "failed",
  cause,
  sessionId: null,
  exitCode,
  signal,
});

describe("AiRequestCoordinator.start", () => {
  it("runs preconditions 1 to 7 in order, then sends ai_request_started with number and title", async () => {
    const t = setup();
    const { requestId } = await t.coordinator.start(t.order());
    expect(t.log).toEqual(["plan", "check", "consent", "agent", "saveBefore", "prepare", "runFiles", "writeRunFiles", "run"]);
    expect(t.started).toEqual([{ requestId, planId: PLAN_ID, nodeId: N1, nodeNumber: "1", nodeTitle: "Sources", kind: "chat" }]);
    expect(t.coordinator.running?.requestId).toBe(requestId);
  });

  it("1: a read-only plan is 409 plan_read_only, an unknown node 404 node_not_found; nothing else happens", async () => {
    const readOnly = setup({ state: "read_only" });
    await expect(readOnly.coordinator.start(readOnly.order())).rejects.toMatchObject({ code: "plan_read_only", details: { planId: PLAN_ID, planTitle: "RAG" } });
    expect(readOnly.log).toEqual(["plan"]);
    const missing = setup();
    await expect(missing.coordinator.start(missing.order({ nodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R7ZZ" }))).rejects.toBeInstanceOf(NodeNotFoundError);
  });

  it("2 before 3: the kind-specific check rejects before the slot is looked at", async () => {
    const t = setup();
    await t.coordinator.start(t.order());
    const invalid = new Error("text empty");
    await expect(t.coordinator.start(t.order({ check: () => { throw invalid; } }))).rejects.toBe(invalid);
  });

  it("3: the slot is taken synchronously, so of two parallel starts exactly one wins", async () => {
    const t = setup();
    const results = await Promise.allSettled([t.coordinator.start(t.order({ nodeId: N1 })), t.coordinator.start(t.order({ nodeId: N2 }))]);
    expect(results.map((r) => r.status).sort()).toEqual(["fulfilled", "rejected"]);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(rejected.reason).toMatchObject({ code: "ai_request_running", details: { nodeId: N1, nodeNumber: "1", nodeTitle: "Sources", kind: "chat" } });
    expect(t.log.filter((entry) => entry === "run")).toHaveLength(1);
  });

  it.each([
    ["4 consent_required", { consent: false }, "consent_required"],
    ["5 agent_unavailable", { finding: "not_found" as const }, "agent_unavailable"],
  ])("%s frees the slot again and starts no agent", async (_label, options, code) => {
    const t = setup(options);
    await expect(t.coordinator.start(t.order())).rejects.toMatchObject({ code });
    expect(t.coordinator.running).toBeNull();
    expect(t.log).not.toContain("run");
    expect(t.started).toEqual([]);
  });

  it.each([
    ["not_found", "agent_not_found"],
    ["too_old", "agent_too_old"],
  ] as const)("5: finding %s is 409 agent_unavailable {cause: %s} and one ai_request_failed report with that cause", async (finding, cause) => {
    const t = setup({ finding });
    await expect(t.coordinator.start(t.order())).rejects.toMatchObject({ code: "agent_unavailable", details: { cause } });
    expect(t.reports).toEqual([
      { kind: "ai_request_failed", cause, planId: PLAN_ID, nodeId: N1, nodeNumber: "1", requestKind: "chat" },
    ]);
  });

  it("6 and 7: an error of the kind service frees the slot and starts no agent", async () => {
    const t = setup();
    await expect(t.coordinator.start(t.order({ saveBefore: async () => { throw errnoError("EIO"); } }))).rejects.toMatchObject({ code: "EIO" });
    await expect(t.coordinator.start(t.order({ prepare: async () => { throw new Error("read"); } }))).rejects.toThrow("read");
    expect(t.coordinator.running).toBeNull();
    expect(t.log).not.toContain("run");
  });

  it.each([
    ["EACCES", "no_permission"],
    ["EROFS", "read_only_file_system"],
    ["ENOSPC", "disk_full"],
    ["ELOOP", "file_system_error"],
  ] as const)("a write error %s of the run files is 500 save_failed %s: files deleted, no start, one save_failed report", async (errno, cause) => {
    const t = setup({ writeError: errnoError(errno) });
    await expect(t.coordinator.start(t.order())).rejects.toMatchObject({ code: "save_failed", details: { cause } });
    expect(t.log.slice(-2)).toEqual(["writeRunFiles", "deleteRunFiles"]);
    expect(t.coordinator.running).toBeNull();
    expect(t.reports).toEqual([{ kind: "save_failed", cause, planId: PLAN_ID, nodeId: N1, nodeNumber: "1", detail: errno }]);
    expect(t.started).toEqual([]);
  });

  it("a rejected file name (no errno) is a contract violation: the error is passed on unchanged, not reported (N-25)", async () => {
    const error = new Error("Invalid run file name");
    const t = setup({ writeError: error });
    await expect(t.coordinator.start(t.order())).rejects.toBe(error);
    expect(t.log.slice(-2)).toEqual(["writeRunFiles", "deleteRunFiles"]);
    expect(t.reports).toEqual([]);
    expect(t.coordinator.running).toBeNull();
  });

  it("a write error with a code that is no errno code (N-24) is not save_failed: files deleted, passed on unreported (N-25)", async () => {
    const error = Object.assign(new Error("injected"), { code: "ERR_FS_FILE_TOO_LARGE" });
    const t = setup({ writeError: error });
    await expect(t.coordinator.start(t.order())).rejects.toBe(error);
    expect(t.log.slice(-2)).toEqual(["writeRunFiles", "deleteRunFiles"]);
    expect(t.reports).toEqual([]);
    expect(t.coordinator.running).toBeNull();
  });

  it("a contract violation in start (N-08) deletes the written files, frees the slot and passes the error on unreported (N-25)", async () => {
    const t = setup({ runThrows: true });
    await expect(t.coordinator.start(t.order())).rejects.toBeInstanceOf(TypeError);
    expect(t.log.slice(-2)).toEqual(["run", "deleteRunFiles"]);
    expect(t.reports).toEqual([]);
    expect(t.coordinator.running).toBeNull();
    expect(t.started).toEqual([]);
  });
});

describe("AiRequestCoordinator end of a request", () => {
  it("calls finish before freeing the slot, then deletes the files and sends ai_request_finished with its outcome", async () => {
    const t = setup();
    let runningDuringFinish: unknown;
    const { requestId } = await t.coordinator.start(
      t.order({
        finish: async () => {
          runningDuringFinish = t.coordinator.running?.requestId;
          t.log.push("finish");
          return { outcome: "not_sent", cause: "not_authenticated", saved: true, reason: null };
        },
      }),
    );
    t.end(failed("not_authenticated"));
    await settle();
    expect(runningDuringFinish).toBe(requestId);
    expect(t.log.slice(-2)).toEqual(["finish", "deleteRunFiles"]);
    expect(t.coordinator.running).toBeNull();
    expect(t.finished).toEqual([
      { requestId, planId: PLAN_ID, nodeId: N1, kind: "chat", outcome: "not_sent", cause: "not_authenticated", saved: true, reason: null },
    ]);
    expect(t.reports).toEqual([
      { kind: "ai_request_failed", cause: "not_authenticated", planId: PLAN_ID, nodeId: N1, nodeNumber: "1", requestKind: "chat", detail: "exit=1" },
    ]);
  });

  it.each([
    ["complete", { outcome: "complete", sessionId: null, resultText: "x" } as AgentRunResult, { outcome: "complete", cause: null }],
    ["aborted", { outcome: "aborted", cause: "aborted_by_planner", sessionId: null } as AgentRunResult, { outcome: "aborted", cause: "aborted_by_planner" }],
    ["failed", failed("timeout", null, "SIGTERM"), { outcome: "incomplete", cause: "timeout" }],
    ["session_unknown", failed("session_unknown"), { outcome: "incomplete", cause: "unknown" }],
  ])("without finish the end of %s is derived from the result with saved: false", async (_label, result, expected) => {
    const t = setup();
    await t.coordinator.start(t.order({ finish: undefined }));
    t.end(result);
    await settle();
    expect(t.finished[0]).toMatchObject({ ...expected, saved: false, reason: null });
  });

  it("a failing finish still frees the slot and ends the request", async () => {
    const t = setup();
    await t.coordinator.start(t.order({ finish: async () => { throw new Error("disk"); } }));
    t.end(failed("network"));
    await settle();
    expect(t.coordinator.running).toBeNull();
    expect(t.finished[0]).toMatchObject({ outcome: "incomplete", cause: "network", saved: false });
  });
  it.each([
    ["aborted_by_planner", { outcome: "aborted", cause: "aborted_by_planner", saved: false, reason: null }],
    ["external_change", { outcome: "failed", cause: "external_change", saved: false, reason: null }],
    ["node deletion", { outcome: "failed", cause: null, saved: false, reason: "node_deleted" }],
    ["complete", { outcome: "complete", cause: null, saved: true, reason: null }],
  ] as const)("%s is no error case and is not reported", async (_label, end) => {
    const t = setup();
    await t.coordinator.start(t.order({ finish: async () => end }));
    t.end(failed("unknown"));
    await settle();
    expect(t.reports).toEqual([]);
  });

  it("instance_stopped is reported with signal detail", async () => {
    const t = setup();
    await t.coordinator.start(t.order({ finish: undefined }));
    const stopped = t.coordinator.stopForShutdown();
    expect(t.aborts).toEqual(["instance_stopped"]);
    t.end(failed("instance_stopped", null, "SIGTERM"));
    await stopped;
    expect(t.coordinator.running).toBeNull();
    expect(t.reports).toEqual([
      expect.objectContaining({ kind: "ai_request_failed", cause: "instance_stopped", detail: "signal=SIGTERM" }),
    ]);
  });
});

describe("AiRequestCoordinator: an error of finish after the 202 answer (DER-67-08, TechSpec 2.14 v0.26, N-26)", () => {
  const complete: AgentRunResult = { outcome: "complete", sessionId: null, resultText: "- a" };
  const aborted: AgentRunResult = { outcome: "aborted", cause: "aborted_by_planner", sessionId: null };

  async function endWith(kind: AiRequestOrder["kind"], result: AgentRunResult, error: unknown = new Error("secret message")) {
    const t = setup();
    const { requestId } = await t.coordinator.start(
      t.order({
        kind,
        finish: async () => {
          throw error;
        },
      }),
    );
    t.end(result);
    await settle();
    return { ...t, requestId };
  }

  it("an Error from finish is reported exactly once as internal_error with its class, before ai_request_finished", async () => {
    const t = await endWith("summarize", complete);
    expect(t.reports.filter((r) => r.kind === "internal_error")).toEqual([{ kind: "internal_error", detail: "Error" }]);
    expect(t.outputs).toEqual(["internal_error", "ai_request_finished", "ai_request_failed"]);
    expect(t.finished).toEqual([
      { requestId: t.requestId, planId: PLAN_ID, nodeId: N1, kind: "summarize", outcome: "failed", cause: "unknown", saved: false, reason: null },
    ]);
  });

  it("the detail is the error class, never the message; a value that is no Error is Error", async () => {
    class PlanLoadError extends Error {}
    const typed = await endWith("suggest", complete, new PlanLoadError("secret message"));
    const raw = await endWith("suggest", complete, "secret message");
    expect(typed.reports.filter((r) => r.kind === "internal_error")).toEqual([{ kind: "internal_error", detail: "PlanLoadError" }]);
    expect(raw.reports.filter((r) => r.kind === "internal_error")).toEqual([{ kind: "internal_error", detail: "Error" }]);
    expect(JSON.stringify([...typed.reports, ...raw.reports])).not.toContain("secret message");
  });

  it.each([
    ["chat", "complete", complete, { outcome: "complete", cause: null }],
    ["suggest", "complete", complete, { outcome: "failed", cause: "unknown" }],
    ["summarize", "complete", complete, { outcome: "failed", cause: "unknown" }],
    ["chat", "failed usage_limit", failed("usage_limit"), { outcome: "incomplete", cause: "usage_limit" }],
    ["suggest", "failed usage_limit", failed("usage_limit"), { outcome: "failed", cause: "usage_limit" }],
    ["summarize", "failed usage_limit", failed("usage_limit"), { outcome: "failed", cause: "usage_limit" }],
    ["chat", "aborted", aborted, { outcome: "aborted", cause: "aborted_by_planner" }],
    ["suggest", "aborted", aborted, { outcome: "aborted", cause: "aborted_by_planner" }],
    ["summarize", "aborted", aborted, { outcome: "aborted", cause: "aborted_by_planner" }],
    ["chat", "failed session_unknown", failed("session_unknown"), { outcome: "incomplete", cause: "unknown" }],
    ["suggest", "failed session_unknown", failed("session_unknown"), { outcome: "failed", cause: "unknown" }],
    ["summarize", "failed session_unknown", failed("session_unknown"), { outcome: "failed", cause: "unknown" }],
  ] as const)("%s: the end of a %s run is derived per kind with saved: false", async (kind, _label, result, expected) => {
    const t = await endWith(kind, result);
    expect(t.finished).toHaveLength(1);
    expect(t.finished[0]).toMatchObject({ kind, ...expected, saved: false, reason: null });
  });

  it.each(["chat", "suggest", "summarize"] as const)(
    "%s: a failed run with usage_limit adds one ai_request_failed entry next to internal_error",
    async (kind) => {
      const t = await endWith(kind, failed("usage_limit"));
      expect(t.reports).toEqual([
        { kind: "internal_error", detail: "Error" },
        { kind: "ai_request_failed", cause: "usage_limit", planId: PLAN_ID, nodeId: N1, nodeNumber: "1", requestKind: kind, detail: "exit=1" },
      ]);
    },
  );

  it("a complete suggestions run reports ai_request_failed with unknown; a complete chat only internal_error", async () => {
    const suggest = await endWith("suggest", complete);
    const chat = await endWith("chat", complete);
    expect(suggest.reports).toEqual([
      { kind: "internal_error", detail: "Error" },
      { kind: "ai_request_failed", cause: "unknown", planId: PLAN_ID, nodeId: N1, nodeNumber: "1", requestKind: "suggest", detail: undefined },
    ]);
    expect(chat.reports).toEqual([{ kind: "internal_error", detail: "Error" }]);
  });

  it("an aborted run is not reported as ai_request_failed (TechSpec 2.6 exception)", async () => {
    const t = await endWith("summarize", aborted);
    expect(t.reports).toEqual([{ kind: "internal_error", detail: "Error" }]);
  });

  it("the slot is free afterwards and the files of the run are deleted", async () => {
    const t = await endWith("summarize", complete);
    expect(t.coordinator.running).toBeNull();
    expect(t.deleted).toEqual([t.requestId]);
    await expect(t.coordinator.start(t.order({ kind: "suggest" }))).resolves.toMatchObject({ requestId: expect.any(String) });
  });

  it("a SaveFailedError from finish is not reported as internal_error (already reported as save_failed)", async () => {
    const t = await endWith("chat", failed("usage_limit"), new SaveFailedError("disk_full"));
    expect(t.reports.filter((r) => r.kind === "internal_error")).toEqual([]);
    expect(t.finished[0]).toMatchObject({ outcome: "incomplete", cause: "usage_limit", saved: false });
  });

  it("a node deleted during the request still ends with reason node_deleted; the error is reported", async () => {
    const t = setup();
    await t.coordinator.start(
      t.order({
        kind: "suggest",
        finish: async () => {
          throw new Error("secret message");
        },
      }),
    );
    const ended = t.coordinator.endForDeletion(PLAN_ID, new Set([N1]), Promise.resolve(t.deleteNode(N1)));
    t.end(aborted);
    await ended;
    expect(t.finished[0]).toMatchObject({ outcome: "failed", cause: null, saved: false, reason: "node_deleted" });
    expect(t.reports).toEqual([{ kind: "internal_error", detail: "Error" }]);
  });

});

describe("AiRequestCoordinator.abort", () => {
  it("aborts the run as planner and resolves after the end; another id is 404 ai_request_not_found", async () => {
    const t = setup();
    const { requestId } = await t.coordinator.start(t.order({ finish: undefined }));
    await expect(t.coordinator.abort("01JDQ7Z8M3A6Y2W4X5V7T9R7ZZ")).rejects.toMatchObject({ code: "ai_request_not_found" });
    let resolved = false;
    const aborted = t.coordinator.abort(requestId).then(() => (resolved = true));
    expect(t.aborts).toEqual(["planner"]);
    await settle();
    expect(resolved).toBe(false);
    t.end({ outcome: "aborted", cause: "aborted_by_planner", sessionId: null });
    await aborted;
    expect(t.coordinator.running).toBeNull();
    await expect(t.coordinator.abort(requestId)).rejects.toMatchObject({ code: "ai_request_not_found" });
  });
});

/** An open promise as hook and its resolve function. */
function gate(): { promise: Promise<void>; open(): void } {
  let open!: () => void;
  const promise = new Promise<void>((resolve) => (open = resolve));
  return { promise, open };
}

/** Whether the promise has settled after one more macrotask. */
async function settled(promise: Promise<unknown>): Promise<boolean> {
  let done = false;
  promise.then(
    () => (done = true),
    () => (done = true),
  );
  await settle();
  return done;
}

describe("AiRequestCoordinator.stopForShutdown before the process start (DER-42-08, TechSpec 2.6 v0.20, N-18)", () => {
  it.each([
    ["(1) without saveBefore", false],
    ["(2) with saveBefore: the question is saved", true],
  ])("%s: shutdown during step 5 waits for the attempt; no process, files deleted, slot free, one instance_stopped report, no answer", async (_label, withSaveBefore) => {
    const agentGate = gate();
    const t = setup({ agentGate: agentGate.promise });
    const finish = vi.fn(async () => ({ outcome: "complete" as const, cause: null, saved: true, reason: null }));
    const start = t.coordinator.start(t.order({ finish, ...(withSaveBefore ? {} : { saveBefore: undefined }) }));
    await settle();
    const requestId = t.coordinator.running!.requestId;
    let stopDone = false;
    const stopped = t.coordinator.stopForShutdown().then(() => (stopDone = true));
    await settle();
    expect(stopDone).toBe(false);
    agentGate.open();
    await stopped;
    expect(t.log).not.toContain("run");
    expect(t.log.includes("saveBefore")).toBe(withSaveBefore);
    expect(t.deleted).toEqual([requestId]);
    expect(t.coordinator.running).toBeNull();
    expect(t.reports).toEqual([
      { kind: "ai_request_failed", cause: "instance_stopped", planId: PLAN_ID, nodeId: N1, nodeNumber: "1", requestKind: "chat" },
    ]);
    expect(t.started).toEqual([]);
    expect(t.finished).toEqual([]);
    expect(finish).not.toHaveBeenCalled();
    expect(await settled(start)).toBe(false);
  });

  it.each([
    ["without", false],
    ["with", true],
  ])("(3) start() after stopForShutdown() %s a running request: no slot, no 409, no hook, no report, no answer", async (_label, running) => {
    const t = setup();
    if (running) await t.coordinator.start(t.order({ finish: undefined }));
    const runningBefore = t.coordinator.running;
    const stopped = t.coordinator.stopForShutdown();
    t.log.length = 0;
    const start = t.coordinator.start(t.order({ nodeId: N2 }));
    expect(await settled(start)).toBe(false);
    expect(t.log).toEqual(["plan", "check"]);
    expect(t.coordinator.running).toBe(runningBefore);
    if (running) t.end(failed("instance_stopped", null, "SIGTERM"));
    await stopped;
    expect(t.reports.filter((report) => report.kind !== "ai_request_failed" || report.nodeId === N2)).toEqual([]);
    expect(await settled(start)).toBe(false);
  });

  it("(4) consent_required after the shutdown has begun: start() rejects as before, the slot is free, stopForShutdown() resolves", async () => {
    const consentGate = gate();
    const t = setup({ consent: false, consentGate: consentGate.promise });
    const start = t.coordinator.start(t.order());
    await settle();
    const stopped = t.coordinator.stopForShutdown();
    consentGate.open();
    await expect(start).rejects.toBeInstanceOf(ConsentRequiredError);
    await stopped;
    expect(t.coordinator.running).toBeNull();
    expect(t.log).not.toContain("run");
    expect(t.reports).toEqual([]);
  });

  it("(5) a running request: unchanged abort(instance_stopped) and waiting for its end", async () => {
    const t = setup();
    await t.coordinator.start(t.order({ finish: undefined }));
    let stopDone = false;
    const stopped = t.coordinator.stopForShutdown().then(() => (stopDone = true));
    expect(t.aborts).toEqual(["instance_stopped"]);
    await settle();
    expect(stopDone).toBe(false);
    t.end(failed("instance_stopped", null, "SIGTERM"));
    await stopped;
    expect(t.finished).toEqual([expect.objectContaining({ outcome: "incomplete", cause: "instance_stopped" })]);
  });
});

describe("AiRequestCoordinator: fallback after session_unknown of a fork or a resumed chat session (TechSpec 2.7, 2.8)", () => {
  const SESSION = "11111111-2222-4333-8444-555555555555";
  const forkOrder = (t: ReturnType<typeof setup>, overrides: Partial<AiRequestOrder> = {}) =>
    t.order({
      kind: "suggest",
      saveBefore: undefined,
      prepare: async () => ({ context: "fork ctx", message: "task", session: { mode: "fork", sessionId: SESSION }, fallback: { context: "full ctx", message: "fallback task" } }),
      ...overrides,
    });

  it("starts exactly one new run under the same requestId: context file rewritten with the whole chat, its own message, slot kept", async () => {
    const t = setup();
    const { requestId } = await t.coordinator.start(forkOrder(t));
    t.end(failed("session_unknown"));
    await settle();
    expect(t.runs).toHaveLength(2);
    expect(t.runs[1]).toMatchObject({ requestId, context: "full ctx", message: "fallback task", session: { mode: "new" } });
    expect(t.written[1]).toEqual([{ name: `${requestId}.context.md`, content: "full ctx" }]);
    expect(t.coordinator.running?.requestId).toBe(requestId);
    expect(t.started).toHaveLength(1);
    expect(t.finished).toEqual([]);
    expect(t.deleted).toEqual([]);
    t.end({ outcome: "complete", sessionId: "new-session", resultText: "{}" });
    await settle();
    expect(t.finished).toEqual([expect.objectContaining({ requestId, kind: "suggest", outcome: "complete" })]);
    expect(t.coordinator.running).toBeNull();
    expect(t.deleted).toEqual([requestId]);
    expect(t.reports).toEqual([]);
  });

  it("a summary request gets the same one fallback run; its result is the end (task #129)", async () => {
    const t = setup();
    const finish = vi.fn(async (result: AgentRunResult) => ({
      outcome: result.outcome === "complete" ? ("complete" as const) : ("failed" as const),
      cause: null,
      saved: result.outcome === "complete",
      reason: null,
    }));
    const { requestId } = await t.coordinator.start(forkOrder(t, { kind: "summarize", finish }));
    t.end(failed("session_unknown"));
    await settle();
    expect(t.runs).toHaveLength(2);
    expect(t.runs[1]).toMatchObject({ requestId, context: "full ctx", message: "fallback task", session: { mode: "new" } });
    t.end({ outcome: "complete", sessionId: "new-session", resultText: "draft" });
    await settle();
    expect(finish).toHaveBeenCalledExactlyOnceWith({ outcome: "complete", sessionId: "new-session", resultText: "draft" }, { proposal: null, questions: null });
    expect(t.finished).toEqual([expect.objectContaining({ requestId, kind: "summarize", outcome: "complete" })]);
    expect(t.coordinator.running).toBeNull();
  });

  it("a failing fallback run ends with its own cause and is never followed by a third run", async () => {
    const t = setup();
    const finish = vi.fn(async (result: AgentRunResult) => ({
      outcome: "failed" as const,
      cause: result.outcome === "failed" && result.cause !== "session_unknown" ? result.cause : ("unknown" as const),
      saved: false,
      reason: null,
    }));
    await t.coordinator.start(forkOrder(t, { finish }));
    t.end(failed("session_unknown"));
    await settle();
    t.end(failed("usage_limit"));
    await settle();
    expect(t.runs).toHaveLength(2);
    expect(finish).toHaveBeenCalledTimes(1);
    expect(t.finished).toEqual([expect.objectContaining({ outcome: "failed", cause: "usage_limit" })]);
    expect(t.reports).toEqual([expect.objectContaining({ kind: "ai_request_failed", cause: "usage_limit", requestKind: "suggest" })]);

    const again = setup();
    await again.coordinator.start(forkOrder(again));
    again.end(failed("session_unknown"));
    await settle();
    again.end(failed("session_unknown"));
    await settle();
    expect(again.runs).toHaveLength(2);
    expect(again.finished).toEqual([expect.objectContaining({ outcome: "incomplete", cause: "unknown" })]);
  });

  it("no fallback for another cause of the fork run", async () => {
    const t = setup();
    const onFallback = vi.fn();
    await t.coordinator.start(forkOrder(t, { onFallback }));
    t.end(failed("usage_limit"));
    await settle();
    expect(t.runs).toHaveLength(1);
    expect(t.finished).toHaveLength(1);
    expect(onFallback).not.toHaveBeenCalled();
  });

  it("a resumed chat session with session_unknown gets the same one new run (TechSpec 2.7); onFallback is called once right before it", async () => {
    const t = setup();
    const onFallback = vi.fn(() => expect(t.runs).toHaveLength(1));
    const { requestId } = await t.coordinator.start(
      forkOrder(t, {
        kind: "chat",
        onFallback,
        prepare: async () => ({ context: "resume ctx", message: "question", session: { mode: "resume", sessionId: SESSION }, fallback: { context: "full ctx", message: "fallback task" } }),
      }),
    );
    t.end(failed("session_unknown"));
    await settle();
    expect(onFallback).toHaveBeenCalledOnce();
    expect(t.runs).toHaveLength(2);
    expect(t.runs[1]).toMatchObject({ requestId, context: "full ctx", message: "fallback task", session: { mode: "new" } });
    expect(t.started).toHaveLength(1);
    t.end(failed("session_unknown"));
    await settle();
    expect(t.runs).toHaveLength(2);
    expect(onFallback).toHaveBeenCalledOnce();
    expect(t.finished).toEqual([expect.objectContaining({ requestId, kind: "chat", outcome: "incomplete", cause: "unknown" })]);
  });

  it("onFallback is not called when Stop came before the fallback", async () => {
    const t = setup();
    const onFallback = vi.fn();
    const { requestId } = await t.coordinator.start(forkOrder(t, { onFallback }));
    const aborted = t.coordinator.abort(requestId);
    t.end(failed("session_unknown"));
    await aborted;
    expect(onFallback).not.toHaveBeenCalled();
  });

  it("no fallback without a fallback context", async () => {
    const t = setup();
    await t.coordinator.start(forkOrder(t, { prepare: async () => ({ context: "c", message: "m", session: { mode: "fork", sessionId: SESSION } }) }));
    t.end(failed("session_unknown"));
    await settle();
    expect(t.runs).toHaveLength(1);
  });

  it("Stop during the fallback run aborts that run; Stop before the fork ends prevents the fallback", async () => {
    const t = setup();
    const { requestId } = await t.coordinator.start(forkOrder(t));
    t.end(failed("session_unknown"));
    await settle();
    const aborted = t.coordinator.abort(requestId);
    expect(t.aborts).toEqual(["planner"]);
    t.end({ outcome: "aborted", cause: "aborted_by_planner", sessionId: null });
    await aborted;
    expect(t.finished).toEqual([expect.objectContaining({ outcome: "aborted", cause: "aborted_by_planner" })]);

    const early = setup();
    const started = await early.coordinator.start(forkOrder(early));
    const abortedEarly = early.coordinator.abort(started.requestId);
    early.end(failed("session_unknown"));
    await abortedEarly;
    expect(early.runs).toHaveLength(1);
    expect(early.finished).toEqual([expect.objectContaining({ outcome: "aborted", cause: "aborted_by_planner" })]);
  });

  it("the orderly shutdown before the fork ends prevents the fallback; the request ends with instance_stopped", async () => {
    const t = setup();
    await t.coordinator.start(forkOrder(t));
    const stopped = t.coordinator.stopForShutdown();
    expect(t.aborts).toEqual(["instance_stopped"]);
    t.end(failed("session_unknown"));
    await stopped;
    expect(t.runs).toHaveLength(1);
    expect(t.finished).toEqual([expect.objectContaining({ outcome: "incomplete", cause: "instance_stopped" })]);
  });

  it("a failed write of the fallback files starts no second run and ends the request as unknown with a save_failed report", async () => {
    const t = setup({ writeError: errnoError("ENOSPC"), writeErrorAfter: 1 });
    const { requestId } = await t.coordinator.start(forkOrder(t));
    t.end(failed("session_unknown"));
    await settle();
    expect(t.runs).toHaveLength(1);
    expect(t.finished).toEqual([expect.objectContaining({ requestId, outcome: "incomplete", cause: "unknown" })]);
    expect(t.reports[0]).toMatchObject({ kind: "save_failed", cause: "disk_full", detail: "ENOSPC" });
    expect(t.coordinator.running).toBeNull();
    expect(t.deleted).toContain(requestId);
  });

  it("a contract violation of the fallback run ends no HTTP response: the coordinator reports internal_error once itself", async () => {
    const t = setup({ writeError: Object.assign(new Error("private"), { code: "ERR_INVALID_ARG_VALUE" }), writeErrorAfter: 1 });
    const { requestId } = await t.coordinator.start(forkOrder(t));
    t.end(failed("session_unknown"));
    await settle();
    expect(t.runs).toHaveLength(1);
    expect(t.finished).toEqual([expect.objectContaining({ requestId, outcome: "incomplete", cause: "unknown" })]);
    expect(t.reports.filter((r) => r.kind === "internal_error")).toEqual([{ kind: "internal_error", detail: "Error" }]);
    expect(t.coordinator.running).toBeNull();
  });

  it("Stop while the fallback files are written starts no second run; the request ends as aborted and the files are deleted", async () => {
    const writeGate = gate();
    const t = setup({ writeGate: writeGate.promise });
    const { requestId } = await t.coordinator.start(forkOrder(t));
    t.end(failed("session_unknown"));
    await settle();
    expect(t.written).toHaveLength(2);
    const aborted = t.coordinator.abort(requestId);
    writeGate.open();
    await aborted;
    expect(t.runs).toHaveLength(1);
    expect(t.finished).toEqual([expect.objectContaining({ requestId, outcome: "aborted", cause: "aborted_by_planner" })]);
    expect(t.coordinator.running).toBeNull();
    expect(t.deleted).toEqual([requestId]);
  });
});

describe("AiRequestCoordinator.endForDeletion (TechSpec 2.4 \"Löschen\" (1), AC-REQ-015-05)", () => {
  it("ends a request in the subtree at once; its end waits for the deletion and is failed with reason node_deleted", async () => {
    const t = setup();
    const finish = vi.fn(async (): Promise<AiRequestEnd> => ({ outcome: "aborted", cause: "aborted_by_planner", saved: false, reason: null }));
    const { requestId } = await t.coordinator.start(t.order({ finish }));
    const deletion = gate();
    const ended = t.coordinator.endForDeletion(PLAN_ID, new Set([N1]), deletion.promise);
    expect(t.aborts).toEqual(["planner"]);
    t.end({ outcome: "aborted", cause: "aborted_by_planner", sessionId: null });
    expect(await settled(ended)).toBe(false);
    expect(finish).not.toHaveBeenCalled();
    t.deleteNode(N1);
    deletion.open();
    await ended;
    expect(finish).toHaveBeenCalledOnce();
    expect(t.coordinator.running).toBeNull();
    expect(t.deleted).toEqual([requestId]);
    expect(t.finished).toEqual([
      { requestId, planId: PLAN_ID, nodeId: N1, kind: "chat", outcome: "failed", cause: null, saved: false, reason: "node_deleted" },
    ]);
    expect(t.reports).toEqual([]);
  });

  it.each([
    ["a node outside the subtree", PLAN_ID, [N2]],
    ["another plan", "01JDQ7Z8M3A6Y2W4X5V7T9R7P9", [N1]],
    ["no node (unknown node, root, read-only plan)", PLAN_ID, []],
  ])("a request for %s keeps running; resolves at once", async (_label, planId, nodeIds) => {
    const t = setup();
    await t.coordinator.start(t.order());
    await t.coordinator.endForDeletion(planId, new Set(nodeIds), gate().promise);
    expect(t.aborts).toEqual([]);
    expect(t.coordinator.running).not.toBeNull();
  });

  it("resolves at once without a running request", async () => {
    const t = setup();
    await t.coordinator.endForDeletion(PLAN_ID, new Set([N1]), gate().promise);
    expect(t.aborts).toEqual([]);
  });

  it("waits for a start attempt in steps 4 to 7 and then ends its run", async () => {
    const consent = gate();
    const t = setup({ consentGate: consent.promise });
    const started = t.coordinator.start(t.order({ finish: undefined }));
    await settle();
    const ended = t.coordinator.endForDeletion(PLAN_ID, new Set([N1]), Promise.resolve());
    expect(t.aborts).toEqual([]);
    consent.open();
    await started;
    await settle();
    expect(t.aborts).toEqual(["planner"]);
    t.deleteNode(N1);
    t.end({ outcome: "aborted", cause: "aborted_by_planner", sessionId: null });
    await ended;
    expect(t.finished[0]).toMatchObject({ outcome: "failed", reason: "node_deleted" });
  });

  it("starts no fallback run after session_unknown", async () => {
    const t = setup();
    await t.coordinator.start(
      t.order({
        kind: "suggest",
        finish: undefined,
        prepare: async () => ({ context: "fork", message: "task", session: { mode: "fork", sessionId: "s1" }, fallback: { context: "full", message: "fallback task" } }),
      }),
    );
    const ended = t.coordinator.endForDeletion(PLAN_ID, new Set([N1]), Promise.resolve());
    t.deleteNode(N1);
    t.end(failed("session_unknown"));
    await ended;
    expect(t.runs).toHaveLength(1);
    expect(t.finished[0]).toMatchObject({ outcome: "failed", cause: null, reason: "node_deleted" });
    expect(t.reports).toEqual([]);
  });

  it("a deletion that failed before the node keeps the end of the kind service", async () => {
    const t = setup();
    await t.coordinator.start(t.order({ finish: undefined }));
    const ended = t.coordinator.endForDeletion(PLAN_ID, new Set([N1]), Promise.reject(new Error("save_failed")));
    t.end({ outcome: "aborted", cause: "aborted_by_planner", sessionId: null });
    await ended;
    expect(t.finished[0]).toMatchObject({ outcome: "aborted", cause: "aborted_by_planner", reason: null });
  });
});

describe("AiRequestCoordinator: access to the tools of Ramifold (#547)", () => {
  const CHANGE = { content: "New" };

  it.each(["chat", "suggest", "summarize"] as const)("opens the access for a request of kind %s and closes it before finish", async (kind) => {
    const t = setup();
    let accepted: boolean | null = null;
    const finish = async () => {
      accepted = t.ramifoldTools.accepts(t.runs[0]!.mcpAccess.token);
      return { outcome: "complete", cause: null, saved: true, reason: null } as const;
    };
    await t.coordinator.start(t.order({ kind, finish }));
    expect(t.runs[0]!.mcpAccess.url).toBe("http://127.0.0.1:4100/mcp");
    expect(t.ramifoldTools.accepts(t.runs[0]!.mcpAccess.token)).toBe(true);
    t.end({ outcome: "complete", sessionId: null, resultText: "" });
    await vi.waitFor(() => expect(accepted).toBe(false));
  });

  it("passes the last recorded proposal to finish", async () => {
    const t = setup();
    const proposals: unknown[] = [];
    await t.coordinator.start(
      t.order({
        finish: async (_result, { proposal }) => {
          proposals.push(proposal);
          return { outcome: "complete", cause: null, saved: true, reason: null };
        },
      }),
    );
    await t.ramifoldTools.call(t.runs[0]!.mcpAccess.token, "propose_result_change", CHANGE);
    t.end({ outcome: "complete", sessionId: null, resultText: "" });
    await vi.waitFor(() => expect(proposals).toEqual([{ baseVersionId: null, content: "New" }]));
  });

  it.each([
    ["the consent is missing", { consent: false }],
    ["the run files cannot be written", { writeError: errnoError("EIO") }],
    ["the agent cannot be started", { runThrows: true }],
  ])("closes the access when %s", async (_label, options) => {
    const t = setup(options);
    const open = vi.spyOn(t.ramifoldTools, "open");
    await expect(t.coordinator.start(t.order())).rejects.toThrow();
    expect(open).toHaveBeenCalledOnce();
    expect(t.ramifoldTools.accepts((open.mock.results[0]!.value as { token: string }).token)).toBe(false);
  });

  it("closes the access when the shutdown stops the start", async () => {
    let confirm!: () => void;
    const t = setup({ consentGate: new Promise((resolve) => (confirm = resolve)) });
    const open = vi.spyOn(t.ramifoldTools, "open");
    void t.coordinator.start(t.order());
    await vi.waitFor(() => expect(open).toHaveBeenCalledOnce());
    const stopped = t.coordinator.stopForShutdown();
    confirm();
    await stopped;
    expect(t.runs).toEqual([]);
    expect(t.ramifoldTools.accepts((open.mock.results[0]!.value as { token: string }).token)).toBe(false);
  });

  it("the fallback run keeps the token, and a proposal of the first run does not count", async () => {
    const t = setup();
    const finish = vi.fn(async () => ({ outcome: "complete", cause: null, saved: true, reason: null }) as const);
    await t.coordinator.start(
      t.order({
        prepare: async () => ({ context: "ctx", message: "msg", session: { mode: "resume", sessionId: "s1" }, fallback: { context: "full", message: "msg" } }),
        finish,
      }),
    );
    const { mcpAccess } = t.runs[0]!;
    await t.ramifoldTools.call(mcpAccess.token, "propose_result_change", CHANGE);
    t.end(failed("session_unknown"));
    await vi.waitFor(() => expect(t.runs).toHaveLength(2));
    expect(t.runs[1]!.mcpAccess).toEqual(mcpAccess);
    expect(t.ramifoldTools.accepts(mcpAccess.token)).toBe(true);
    t.end({ outcome: "complete", sessionId: null, resultText: "" });
    await vi.waitFor(() => expect(finish).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ outcome: "complete" }), { proposal: null, questions: null }));
  });
});
