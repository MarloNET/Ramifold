import { describe, expect, it } from "vitest";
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
};

function setup(options: Options = {}) {
  const log: string[] = [];
  const reports: ErrorReport[] = [];
  const started: AiRequestInfo[] = [];
  const finished: AiRequestFinishedEvent[] = [];
  const aborts: AbortReason[] = [];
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
        if (options.consent === false) throw new ConsentRequiredError();
      },
    },
    agentGateway: {
      ensureAvailable: async () => {
        log.push("agent");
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
      deleteRunFiles: async () => void log.push("deleteRunFiles"),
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
  return { coordinator, order, log, reports, started, finished, aborts, end };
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
    ["not_found", "agent_not_found", "agent_not_found"],
    ["too_old", "agent_too_old", undefined],
  ] as const)("5: finding %s is 409 agent_unavailable {cause: %s} and one ai_request_failed report", async (finding, cause, reportedCause) => {
    const t = setup({ finding });
    await expect(t.coordinator.start(t.order())).rejects.toMatchObject({ code: "agent_unavailable", details: { cause } });
    expect(t.reports).toEqual([
      { kind: "ai_request_failed", cause: reportedCause, planId: PLAN_ID, nodeId: N1, nodeNumber: "1", requestKind: "chat" },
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
