import { describe, expect, it, vi } from "vitest";
import type { AiRequestInfo } from "../../src/shared/sse-events";
import { aiRequestIn, createWindowStore } from "../../src/web/state/window-store";

// Where the running AI request of the instance runs (task #112, TechSpec 2.7 "Laufanzeige", 2.16 "Baumzeile").

const request: AiRequestInfo = {
  requestId: "01JDQ7Z8M3A6Y2W4X5V7T9RQ01",
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RWP1",
  nodeId: "01JDQ7Z8M3A6Y2W4X5V7T9RWA4",
  nodeNumber: "2.2",
  nodeTitle: "Embedding-Modell",
  kind: "chat",
};

describe("aiRequestIn", () => {
  it("is the request when it runs in the plan and the node", () => {
    expect(aiRequestIn(request, request.planId, request.nodeId)).toBe(request);
    expect(aiRequestIn(request, request.planId)).toBe(request);
  });

  it("is null for another node, another plan or without a request", () => {
    expect(aiRequestIn(request, request.planId, "01JDQ7Z8M3A6Y2W4X5V7T9RWA5")).toBeNull();
    expect(aiRequestIn(request, "01JDQ7Z8M3A6Y2W4X5V7T9RWP2", request.nodeId)).toBeNull();
    expect(aiRequestIn(request, null)).toBeNull();
    expect(aiRequestIn(null, request.planId, request.nodeId)).toBeNull();
  });
});

// MSG-002 above the node head of UI-003 (TechSpec 2.0, 2.4 UI-003.error; DER-67-01): the failed write of this window.
describe("windowStore saveFailure", () => {
  it("starts without a failure, keeps the set one and is cleared with null", () => {
    const store = createWindowStore();
    expect(store.getState().saveFailure).toBeNull();
    const failure = { planId: request.planId, nodeId: request.nodeId, cause: "no_permission" } as const;
    store.setSaveFailure(failure);
    expect(store.getState().saveFailure).toEqual(failure);
    store.setSaveFailure(null);
    expect(store.getState().saveFailure).toBeNull();
  });
});

describe("windowStore own AI requests", () => {
  const { requestId, planId, nodeId } = request;
  const kinds = ["chat", "suggest", "summarize"] as const;

  it.each(kinds)("delivers the end of an accepted %s request once and clears ownership", (kind) => {
    const store = createWindowStore();
    const ended = vi.fn();
    const own = { kind, planId, nodeId };
    const end = { requestId, ...own, outcome: "complete", saved: true, cause: null, reason: null } as const;
    store.onOwnRequestEnded(ended);

    store.aiRequestStarted({ ...request, kind });
    expect(store.isOwnRequest(requestId)).toBe(false);
    store.ownRequestStarted(requestId, own);
    expect(store.isOwnRequest(requestId)).toBe(true);
    expect(store.isOwnRequest("other-request")).toBe(false);
    expect(ended).not.toHaveBeenCalled();

    store.aiRequestFinished(end);
    expect(store.isOwnRequest(requestId)).toBe(false);
    expect(ended).toHaveBeenCalledExactlyOnceWith({ requestId, ...own }, end);
  });

  it.each(kinds)("matches an early %s end by ID even after another request ends", (kind) => {
    const store = createWindowStore();
    const ended = vi.fn();
    const own = { kind, planId, nodeId };
    const end = { requestId, ...own, outcome: "aborted", saved: true, cause: null, reason: null } as const;
    store.onOwnRequestEnded(ended);

    store.aiRequestFinished(end);
    store.aiRequestFinished({ ...end, requestId: "other-request" });
    expect(ended).not.toHaveBeenCalled();

    store.ownRequestStarted(requestId, own);
    expect(store.isOwnRequest(requestId)).toBe(false);
    expect(ended).toHaveBeenCalledExactlyOnceWith({ requestId, ...own }, end);
  });

  it("reports an accepted summary before its start event and only for its plan and node", () => {
    const store = createWindowStore();
    const own = { kind: "summarize", planId, nodeId } as const;

    expect(store.summaryRunningIn(planId, nodeId)).toBe(false);
    store.ownRequestStarted(requestId, own);
    expect(store.getState().aiRequest).toBeNull();
    expect(store.summaryRunningIn(planId, nodeId)).toBe(true);
    expect(store.summaryRunningIn("other-plan", nodeId)).toBe(false);
    expect(store.summaryRunningIn(planId, "other-node")).toBe(false);

    store.aiRequestStarted({ ...request, kind: "summarize" });
    expect(store.summaryRunningIn(planId, nodeId)).toBe(true);
    store.aiRequestFinished({ requestId, ...own, outcome: "complete", saved: true, cause: null, reason: null });
    expect(store.summaryRunningIn(planId, nodeId)).toBe(false);
  });

  // TechSpec 4.3 and 6 (after F-SUM-19): the only source of "Stop" in UI-004.disabled and UI-003.summarizing.
  it("ownSummaryIn is the requestId of the own summary of the node from its 202 answer until its end", () => {
    const store = createWindowStore();
    const own = { kind: "summarize", planId, nodeId } as const;

    expect(store.ownSummaryIn(planId, nodeId)).toBeNull();
    store.aiRequestStarted({ ...request, kind: "summarize" });
    expect(store.ownSummaryIn(planId, nodeId)).toBeNull();
    store.ownRequestStarted(requestId, own);
    expect(store.ownSummaryIn(planId, nodeId)).toBe(requestId);
    expect(store.ownSummaryIn("other-plan", nodeId)).toBeNull();
    expect(store.ownSummaryIn(planId, "other-node")).toBeNull();

    store.aiRequestFinished({ requestId, ...own, outcome: "aborted", saved: true, cause: null, reason: null });
    expect(store.ownSummaryIn(planId, nodeId)).toBeNull();
  });

  it("ownSummaryIn never delivers an own summary whose end arrived before its 202 answer", () => {
    const store = createWindowStore();
    const own = { kind: "summarize", planId, nodeId } as const;
    store.aiRequestFinished({ requestId, ...own, outcome: "failed", saved: true, cause: "usage_limit", reason: null });
    store.ownRequestStarted(requestId, own);
    expect(store.ownSummaryIn(planId, nodeId)).toBeNull();
  });

  it("ownSummaryIn is null for a summary of another window and for own requests of other kinds", () => {
    const store = createWindowStore();
    store.aiRequestStarted({ ...request, kind: "summarize" });
    expect(store.ownSummaryIn(planId, nodeId)).toBeNull();
    store.ownRequestStarted("chat-request", { kind: "chat", planId, nodeId });
    store.ownRequestStarted("suggest-request", { kind: "suggest", planId, nodeId });
    expect(store.ownSummaryIn(planId, nodeId)).toBeNull();
  });

  it("reports an instance summary from another window without attributing ownership", () => {
    const store = createWindowStore();
    store.ownRequestStarted(requestId, { kind: "chat", planId, nodeId });
    expect(store.summaryRunningIn(planId, nodeId)).toBe(false);

    store.aiRequestStarted({ ...request, requestId: "other-request", kind: "summarize" });
    expect(store.summaryRunningIn(planId, nodeId)).toBe(true);
    expect(store.isOwnRequest("other-request")).toBe(false);
  });
});

// Other windows reload a node after an end; the requesting window leaves that to ownSummaryEnd, also when the end
// arrives before the `202` answer (TechSpec 2.10 "Ende im auslösenden Fenster", review finding CR-278-01).
describe("windowStore whenForeignEnd", () => {
  const { requestId, planId, nodeId } = request;
  const own = { kind: "summarize", planId, nodeId } as const;
  const end = { requestId, ...own, outcome: "complete", saved: true, cause: null, reason: null } as const;

  it("runs at once for the end of another window while this window sends nothing", () => {
    const store = createWindowStore();
    const action = vi.fn();
    store.aiRequestFinished(end);
    store.whenForeignEnd(requestId, action);
    expect(action).toHaveBeenCalledOnce();
  });

  it("never runs for an own end after the 202 answer", () => {
    const store = createWindowStore();
    const action = vi.fn();
    const sent = store.ownRequestSending();
    store.ownRequestStarted(requestId, own);
    sent();
    store.aiRequestFinished(end);
    store.whenForeignEnd(requestId, action);
    expect(action).not.toHaveBeenCalled();
  });

  it("never runs for an own end that arrives before the 202 answer", () => {
    const store = createWindowStore();
    const action = vi.fn();
    const ended = vi.fn();
    store.onOwnRequestEnded(ended);
    const sent = store.ownRequestSending();
    store.aiRequestFinished(end);
    store.whenForeignEnd(requestId, action);
    store.ownRequestStarted(requestId, own);
    sent();
    expect(ended).toHaveBeenCalledOnce();
    expect(action).not.toHaveBeenCalled();
  });

  it("waits while an own request is sent and runs once it is answered with another request", () => {
    const store = createWindowStore();
    const action = vi.fn();
    const sent = store.ownRequestSending();
    store.aiRequestFinished({ ...end, requestId: "other-request" });
    store.whenForeignEnd("other-request", action);
    expect(action).not.toHaveBeenCalled();
    store.ownRequestStarted(requestId, own);
    sent();
    sent();
    expect(action).toHaveBeenCalledOnce();
  });

  it("runs once a sent request failed without a 202 answer", () => {
    const store = createWindowStore();
    const action = vi.fn();
    const sent = store.ownRequestSending();
    store.aiRequestFinished(end);
    store.whenForeignEnd(requestId, action);
    expect(action).not.toHaveBeenCalled();
    sent();
    expect(action).toHaveBeenCalledOnce();
  });
});

// The state "read-only" per plan (TechSpec 2.12 UI-003.read-only; task #140): from `readOnly` in answers and from
// `409 plan_read_only`; the node of the last rejected action is "Affected" in MSG-005.
describe("readOnlyPlans", () => {
  const planId = "01JDQ7Z8M3A6Y2W4X5V7T9RWP1";
  const nodeId = "01JDQ7Z8M3A6Y2W4X5V7T9RWA4";

  it("is empty at the start", () => {
    expect(createWindowStore().getState().readOnlyPlans.size).toBe(0);
  });

  it("holds the plan with the node of the rejected action; opening without a node keeps that node", () => {
    const store = createWindowStore();
    const listener = vi.fn();
    store.subscribe(listener);

    store.planReadOnly(planId, nodeId);
    expect(store.getState().readOnlyPlans.get(planId)).toEqual({ affectedNodeId: nodeId });
    store.planReadOnly(planId, null);
    expect(store.getState().readOnlyPlans.get(planId)).toEqual({ affectedNodeId: nodeId });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("an opening detects the state without a node; a later rejection names its node; other plans are not affected", () => {
    const store = createWindowStore();
    store.planReadOnly(planId, null);
    expect(store.getState().readOnlyPlans.get(planId)).toEqual({ affectedNodeId: null });
    store.planReadOnly(planId, nodeId);
    expect(store.getState().readOnlyPlans.get(planId)).toEqual({ affectedNodeId: nodeId });
    expect(store.getState().readOnlyPlans.has("01JDQ7Z8M3A6Y2W4X5V7T9RWP2")).toBe(false);
  });
});

// MSG-010 after a successful export in UI-003 (TechSpec 2.13, DER-66-01): the path of PLAN.md per plan until "Dismiss".
describe("windowStore exported", () => {
  const planId = "01JDQ7Z8M3A6Y2W4X5V7T9RWP1";
  const relativePath = `.ramifold/plans/${planId}/PLAN.md`;

  it("starts without an export, holds the last export of a plan and is cleared with Dismiss", () => {
    const store = createWindowStore();
    expect(store.getState().exported).toBeNull();
    store.planExported(planId, relativePath);
    expect(store.getState().exported).toEqual({ planId, relativePath });
    store.dismissExported();
    expect(store.getState().exported).toBeNull();
  });

  it("a new export replaces the shown one", () => {
    const store = createWindowStore();
    const other = "01JDQ7Z8M3A6Y2W4X5V7T9RWP2";
    store.planExported(planId, relativePath);
    store.planExported(other, `.ramifold/plans/${other}/PLAN.md`);
    expect(store.getState().exported).toEqual({ planId: other, relativePath: `.ramifold/plans/${other}/PLAN.md` });
  });
});

// A chat answer of this window that ended with a change from outside (TechSpec 2.7, 2.12, MSG-012; task #142).
describe("windowStore unsaved answers (DER-64-02)", () => {
  const end = { requestId: request.requestId, planId: request.planId, nodeId: request.nodeId, kind: "chat" as const, outcome: "failed" as const, saved: false, reason: null };

  it("an end with external_change keeps the live parts of the request as unsaved answer and marks the plan read-only", () => {
    const store = createWindowStore();
    store.aiChunk({ requestId: request.requestId, messageId: "01JDQ7Z8M3A6Y2W4X5V7T9RWM1", seq: 1, text: "Teil 1 ", saved: true });
    store.aiChunk({ requestId: request.requestId, messageId: "01JDQ7Z8M3A6Y2W4X5V7T9RWM1", seq: 2, text: "Teil 2", saved: false });
    store.aiRequestFinished({ ...end, cause: "external_change" });
    expect(store.getState().liveAnswer).toBeNull();
    expect(store.getState().unsavedAnswers).toEqual([{ planId: request.planId, nodeId: request.nodeId, messageId: "01JDQ7Z8M3A6Y2W4X5V7T9RWM1", text: "Teil 1 Teil 2" }]);
    expect(store.getState().readOnlyPlans.get(request.planId)).toEqual({ affectedNodeId: null });
  });

  it("another cause, or an end without live parts in this window (other windows), keeps nothing", () => {
    const store = createWindowStore();
    store.aiChunk({ requestId: request.requestId, messageId: "01JDQ7Z8M3A6Y2W4X5V7T9RWM1", seq: 1, text: "Teil", saved: false });
    store.aiRequestFinished({ ...end, outcome: "incomplete", cause: "network" });
    store.aiRequestFinished({ ...end, requestId: "01JDQ7Z8M3A6Y2W4X5V7T9RQ09", cause: "external_change" });
    expect(store.getState().unsavedAnswers).toEqual([]);
    expect(store.getState().readOnlyPlans.size).toBe(0);
  });
});

// The own chat answer after the end of its run, until the node is reloaded (TechSpec 2.7 N-33, bug #388).
describe("windowStore endedAnswer", () => {
  const end = { requestId: request.requestId, planId: request.planId, nodeId: request.nodeId, kind: "chat" as const, saved: true, reason: null };
  const chunk = { requestId: request.requestId, messageId: "01JDQ7Z8M3A6Y2W4X5V7T9RWM1", seq: 1, text: "Erster Teil", saved: true };

  it.each([["complete", null], ["aborted", "aborted_by_planner"], ["incomplete", "network"]] as const)(
    "keeps the text shown so far after an own %s end",
    (outcome, cause) => {
      const store = createWindowStore();
      store.ownRequestStarted(request.requestId, request);
      store.aiRequestStarted(request);
      store.aiChunk(chunk);
      store.aiRequestFinished({ ...end, outcome, cause });
      expect(store.getState().endedAnswer).toEqual({ planId: request.planId, nodeId: request.nodeId, messageId: chunk.messageId, text: "Erster Teil" });
      expect(store.getState().liveAnswer).toBeNull();
    },
  );

  it("keeps an own answer without text yet; the next request start clears it", () => {
    const store = createWindowStore();
    store.ownRequestStarted(request.requestId, request);
    store.aiRequestFinished({ ...end, outcome: "complete", cause: null });
    expect(store.getState().endedAnswer).toEqual({ planId: request.planId, nodeId: request.nodeId, messageId: null, text: "" });
    store.aiRequestStarted({ ...request, requestId: "01JDQ7Z8M3A6Y2W4X5V7T9RQ09" });
    expect(store.getState().endedAnswer).toBeNull();
  });

  it("keeps nothing for the end of another window, a failed end or a suggestion", () => {
    const store = createWindowStore();
    store.aiRequestFinished({ ...end, outcome: "complete", cause: null });
    expect(store.getState().endedAnswer).toBeNull();
    store.aiChunk(chunk);
    store.aiRequestFinished({ ...end, outcome: "failed", cause: "external_change", saved: false });
    expect(store.getState().endedAnswer).toBeNull();
    store.ownRequestStarted("01JDQ7Z8M3A6Y2W4X5V7T9RQ09", { ...request, kind: "suggest" });
    store.aiRequestFinished({ ...end, requestId: "01JDQ7Z8M3A6Y2W4X5V7T9RQ09", kind: "suggest", outcome: "complete", cause: null });
    expect(store.getState().endedAnswer).toBeNull();
  });
});

// MSG-001 on request (TechSpec 2.7; DER-35-05, DER-35-07): own `not_sent` and `409 agent_unavailable` set the finding of
// this window; an own end that reached Claude Code clears it; ends of other windows and failed suggestions keep it.
describe("windowStore agentProblem", () => {
  const { requestId, planId, nodeId } = request;
  const own = { kind: "chat" as const, planId, nodeId };
  const end = (outcome: "complete" | "incomplete" | "not_sent" | "failed", cause: "not_authenticated" | "agent_not_found" | "network" | null) =>
    ({ requestId, ...own, outcome, cause, saved: true, reason: null }) as const;

  it.each(["not_authenticated", "agent_not_found"] as const)("is %s after an own chat end not_sent, also before the 202", (cause) => {
    const store = createWindowStore();
    store.ownRequestStarted(requestId, own);
    store.aiRequestFinished(end("not_sent", cause));
    expect(store.getState().agentProblem).toBe(cause);

    const early = createWindowStore();
    early.aiRequestFinished(end("not_sent", cause));
    expect(early.getState().agentProblem).toBeNull();
    early.ownRequestStarted(requestId, own);
    expect(early.getState().agentProblem).toBe(cause);
  });

  it("ignores the not_sent end of another window", () => {
    const store = createWindowStore();
    store.aiRequestFinished(end("not_sent", "not_authenticated"));
    expect(store.getState().agentProblem).toBeNull();
  });

  it.each([["complete", null], ["incomplete", "network"]] as const)("clears after an own %s end; a failed end keeps it", (outcome, cause) => {
    const store = createWindowStore();
    store.setAgentProblem("agent_too_old");
    store.ownRequestStarted(requestId, { ...own, kind: "suggest" });
    store.aiRequestFinished({ ...end("failed", "not_authenticated"), kind: "suggest" });
    expect(store.getState().agentProblem).toBe("agent_too_old");

    store.ownRequestStarted("second", own);
    store.aiRequestFinished({ ...end(outcome, cause), requestId: "second" });
    expect(store.getState().agentProblem).toBeNull();
  });
});
