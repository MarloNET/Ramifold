import { describe, expect, it, vi } from "vitest";
import type { AgentFinding, AgentRunFile, AgentRunResult, AgentRunSpec, AbortReason } from "../../src/server/agent/agent-port";
import type { NodeFile } from "../../src/server/area/file-schemas";
import type { ErrorReport } from "../../src/server/observability/error-reporter";
import { AiRequestCoordinator, type AiRequestOrder } from "../../src/server/plan/ai-request-coordinator";
import { ConsentRequiredError, NodeNotFoundError } from "../../src/server/plan/plan-errors";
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
  runThrows?: boolean;
  /** Open promise as hook: step 4 or 5 waits for it (TechSpec 2.6, N-18). */
  consentGate?: Promise<void>;
  agentGate?: Promise<void>;
};

function setup(options: Options = {}) {
  const log: string[] = [];
  const reports: ErrorReport[] = [];
  const started: AiRequestInfo[] = [];
  const finished: AiRequestFinishedEvent[] = [];
  const aborts: AbortReason[] = [];
  const deleted: string[] = [];
  let endRun!: (result: AgentRunResult) => void;
  const plan = {
    planId: PLAN_ID,
    createdAt: AT,
    title: "RAG",
    nodes: [node(ROOT, null, "RAG", "a0"), node(N1, ROOT, "Sources", "a0"), node(N2, ROOT, "Retrieval", "a1")],
    results: new Map(),
    chats: new Map(),
  };
  const coordinator = new AiRequestCoordinator({
    projectFolder: "/work/project",
    planRegistry: {
      getLoaded: async () => {
        log.push("plan");
        return { state: options.state ?? "writable", planId: PLAN_ID, plan, stamp: null as never };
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
      run: () => {
        log.push("run");
        if (options.runThrows) throw new TypeError("contract violation");
        return {
          done: new Promise<AgentRunResult>((resolve) => (endRun = resolve)),
          abort: (reason: AbortReason) => void aborts.push(reason),
        };
      },
    },
    areaStore: {
      writeRunFiles: async () => {
        log.push("writeRunFiles");
        if (options.writeError !== undefined) throw options.writeError;
      },
      deleteRunFiles: async (requestId: string) => {
        log.push("deleteRunFiles");
        deleted.push(requestId);
      },
    },
    windowHub: {
      aiRequestStarted: (info) => void started.push(info),
      aiRequestFinished: (event) => void finished.push(event),
    },
    errorReporter: { report: async (report) => void reports.push(report) },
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
  return { coordinator, order, log, reports, started, finished, aborts, deleted, end };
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

  it("a rejected file name (no errno) is a contract violation: 500 internal_error", async () => {
    const t = setup({ writeError: new Error("Invalid run file name") });
    await expect(t.coordinator.start(t.order())).rejects.toThrow("Invalid run file name");
    expect(t.reports).toEqual([{ kind: "internal_error", detail: "Error" }]);
    expect(t.coordinator.running).toBeNull();
  });

  it("a contract violation in start (N-08) deletes the written files, frees the slot and reports internal_error", async () => {
    const t = setup({ runThrows: true });
    await expect(t.coordinator.start(t.order())).rejects.toBeInstanceOf(TypeError);
    expect(t.log.slice(-2)).toEqual(["run", "deleteRunFiles"]);
    expect(t.reports).toEqual([{ kind: "internal_error", detail: "TypeError" }]);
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

describe("AiRequestCoordinator fallback after session_unknown of a fork (TechSpec 2.8, F-FORK-04/-05; task #129)", () => {
  const fork = { mode: "fork", sessionId: "S" } as const;
  const forkOrder = (t: ReturnType<typeof setup>, finishes: AgentRunResult[], fallbacks: string[]) =>
    t.order({
      kind: "summarize",
      saveBefore: undefined,
      prepare: async () => ({ context: "ctx-fork", message: "task", session: fork }),
      prepareFallback: async (requestId) => {
        fallbacks.push(requestId);
        return { context: "ctx-all", message: "task", session: { mode: "new" } };
      },
      finish: async (result) => {
        finishes.push(result);
        return { outcome: result.outcome === "complete" ? "complete" : "failed", cause: null, saved: false, reason: null };
      },
    });

  it("starts exactly one fallback run under the same request id while the slot stays held; its result is the end", async () => {
    const t = setup();
    const finishes: AgentRunResult[] = [];
    const fallbacks: string[] = [];
    const { requestId } = await t.coordinator.start(forkOrder(t, finishes, fallbacks));
    t.log.length = 0;
    t.end(failed("session_unknown"));
    await settle();
    expect(fallbacks).toEqual([requestId]);
    expect(t.log).toEqual(["runFiles", "writeRunFiles", "run"]);
    expect(t.coordinator.running?.requestId).toBe(requestId);
    expect(t.finished).toEqual([]);
    t.end({ outcome: "complete", sessionId: "N", resultText: "draft" });
    await settle();
    expect(finishes).toEqual([{ outcome: "complete", sessionId: "N", resultText: "draft" }]);
    expect(t.started).toHaveLength(1);
    expect(t.finished).toEqual([expect.objectContaining({ requestId, outcome: "complete" })]);
    expect(t.coordinator.running).toBeNull();
    expect(t.reports).toEqual([]);
  });

  it("a fallback run that ends with session_unknown again gets no third run", async () => {
    const t = setup();
    const finishes: AgentRunResult[] = [];
    const fallbacks: string[] = [];
    await t.coordinator.start(forkOrder(t, finishes, fallbacks));
    t.end(failed("session_unknown"));
    await settle();
    t.end(failed("session_unknown"));
    await settle();
    expect(fallbacks).toHaveLength(1);
    expect(t.log.filter((entry) => entry === "run")).toHaveLength(2);
    expect(finishes).toEqual([failed("session_unknown")]);
    expect(t.coordinator.running).toBeNull();
  });

  it("no fallback for another cause of the fork, nor for session_unknown of a new session", async () => {
    for (const [session, cause] of [
      [fork, "usage_limit"],
      [{ mode: "new" }, "session_unknown"],
    ] as const) {
      const t = setup();
      const finishes: AgentRunResult[] = [];
      const fallbacks: string[] = [];
      await t.coordinator.start({ ...forkOrder(t, finishes, fallbacks), prepare: async () => ({ context: "c", message: "m", session }) });
      t.end(failed(cause));
      await settle();
      expect(fallbacks).toEqual([]);
      expect(finishes).toEqual([failed(cause)]);
    }
  });

  it("aborted by the planner before the fallback starts: no second run, the end is aborted_by_planner", async () => {
    const t = setup();
    const finishes: AgentRunResult[] = [];
    const fallbacks: string[] = [];
    const { requestId } = await t.coordinator.start(forkOrder(t, finishes, fallbacks));
    const aborted = t.coordinator.abort(requestId);
    t.end(failed("session_unknown"));
    await aborted;
    expect(t.log.filter((entry) => entry === "run")).toHaveLength(1);
    expect(finishes).toEqual([{ outcome: "aborted", cause: "aborted_by_planner", sessionId: null }]);
    expect(t.coordinator.running).toBeNull();
  });

  it("a write error of the fallback's run files is reported like step 7 (save_failed with errno), not as ai_request_failed", async () => {
    const options: Options = {};
    const t = setup(options);
    const { requestId } = await t.coordinator.start({ ...forkOrder(t, [], []), finish: undefined });
    options.writeError = errnoError("EACCES");
    t.end(failed("session_unknown"));
    await settle();
    expect(t.log.filter((entry) => entry === "run")).toHaveLength(1);
    expect(t.reports).toEqual([{ kind: "save_failed", cause: "no_permission", planId: PLAN_ID, nodeId: N1, nodeNumber: "1", detail: "EACCES" }]);
    expect(t.finished).toEqual([expect.objectContaining({ requestId, outcome: "incomplete", cause: "unknown" })]);
    expect(t.deleted).toEqual([requestId]);
    expect(t.coordinator.running).toBeNull();
  });

  it("any other error while preparing the fallback is reported as internal_error with the error class", async () => {
    const t = setup();
    const { requestId } = await t.coordinator.start({
      ...forkOrder(t, [], []),
      prepareFallback: async () => {
        throw new TypeError("broken");
      },
      finish: undefined,
    });
    t.end(failed("session_unknown"));
    await settle();
    expect(t.log.filter((entry) => entry === "run")).toHaveLength(1);
    expect(t.reports).toEqual([{ kind: "internal_error", detail: "TypeError" }]);
    expect(t.finished).toEqual([expect.objectContaining({ requestId, outcome: "incomplete", cause: "unknown" })]);
    expect(t.coordinator.running).toBeNull();
  });

  it("the orderly shutdown before the fallback starts: no second run, the end is instance_stopped", async () => {
    const t = setup();
    const finishes: AgentRunResult[] = [];
    const fallbacks: string[] = [];
    await t.coordinator.start(forkOrder(t, finishes, fallbacks));
    const stopped = t.coordinator.stopForShutdown();
    t.end(failed("session_unknown"));
    await stopped;
    expect(t.aborts).toEqual(["instance_stopped"]);
    expect(t.log.filter((entry) => entry === "run")).toHaveLength(1);
    expect(finishes).toEqual([failed("instance_stopped", null, null)]);
  });
});
