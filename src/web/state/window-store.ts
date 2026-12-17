import { useSyncExternalStore } from "react";
import type { InstanceInfoDto } from "../../shared/api-schemas";
import type { AgentUnavailableCause } from "../../shared/codes";
import type { SaveFailureCause } from "../api/api-client";
import type { AiChunkEvent, AiRequestFinishedEvent, AiRequestInfo, ConnectedEvent } from "../../shared/sse-events";

// State of this window (TechSpec 2.2): connection, instance, the data of `connected`, the running AI request of the
// instance (TechSpec 2.6), the live parts of the chat answer this window requested (TechSpec 2.7) and the confirmation
// of the data notice (TechSpec 2.11), the failed write of a node action in UI-003 (MSG-002, TechSpec 2.0, 2.4) and the
// plans in the state "read-only" (TechSpec 2.12): it lasts until Ramifold ends, there is no way back in the window.
// The last export of this window (MSG-010, TechSpec 2.13) stays until "Dismiss" or the next export.
// A chat answer of this window that ended with `external_change` (TechSpec 2.7, MSG-012) keeps its live parts as an
// unsaved answer, shown with the mark "not saved" until Ramifold ends; it is in no file, so loading the node drops it.
// A finding about Claude Code from a request of this window (MSG-001 on request, TechSpec 2.7 UI-003.error): from
// `409 agent_unavailable` and from an own chat end `not_sent`; it shows at once only in this window and goes once an own
// request reaches Claude Code (DER-35-07).
// The own chat answer after the end of its run (TechSpec 2.7 N-33, bug #388): its text shown so far stays until the
// reload of the node delivers the saved answer; the next request start drops it.

export type Connection = "connecting" | "connected" | "server_down";

/**
 * A failed write of this window in UI-003 (move, send, suggest, summarize, export), shown as MSG-002 above the node head;
 * `nodeId` null for the export, which has no node (TechSpec 2.13): shown whichever node is selected.
 */
export type SaveFailure = { planId: string; nodeId: string | null; cause: SaveFailureCause };

/** The failed end of an own summary for the shown node (MSG-016 or MSG-004). */
export type SummaryFailure = Pick<AiRequestFinishedEvent, "planId" | "nodeId" | "cause" | "reason">;

/** The text parts of the running chat answer from `ai_chunk` (only the requesting window gets them, CC-07). */
export type LiveAnswer = { requestId: string; messageId: string; seq: number; text: string; saved: boolean };

/** The live parts of an own chat answer that was not saved because of a change from outside (MSG-012). */
export type UnsavedAnswer = { planId: string; nodeId: string; messageId: string; text: string };

/**
 * The own chat answer whose run ended with `complete`, `aborted` or `incomplete`, with the text shown so far;
 * `messageId` null if no part arrived.
 */
export type EndedAnswer = { planId: string; nodeId: string; messageId: string | null; text: string };

/** Finding about Claude Code from a request of this window: missing or too old (`409`) or not signed in / not started. */
export type AgentProblem = AgentUnavailableCause | "not_authenticated";

/** A plan changed from outside (MSG-005): the node of the last rejected action ("Affected"), null without one. */
export type ReadOnlyPlan = { affectedNodeId: string | null };

/** A successful export of this window (MSG-010): the plan and the path of its PLAN.md relative to the project folder. */
export type Exported = { planId: string; relativePath: string };

export type WindowState = {
  connection: Connection;
  connected: ConnectedEvent | null;
  instance: InstanceInfoDto | null;
  /** The running AI request of the instance, from `connected` and `ai_request_started`; null after its end. */
  aiRequest: AiRequestInfo | null;
  /** The last `ai_request_finished` (outcome of a request, for example whether a summary delivered a draft). */
  lastFinished: AiRequestFinishedEvent | null;
  /** Live parts of the running chat answer of this window; null after the end of its request. */
  liveAnswer: LiveAnswer | null;
  /** The own chat answer after the end of its run, until the next request starts; null without one. */
  endedAnswer: EndedAnswer | null;
  /** From GET /api/consent after `connected`; null until it has loaded (TechSpec 2.11). */
  consentConfirmed: boolean | null;
  /** The last failed write of a node action in UI-003; null without one or once the next attempt starts. */
  saveFailure: SaveFailure | null;
  summaryFailure: SummaryFailure | null;
  /** Plans in the state "read-only", from `readOnly` in answers and from `409 plan_read_only` (TechSpec 2.12). */
  readOnlyPlans: ReadonlyMap<string, ReadOnlyPlan>;
  /** The last export of this window, shown as MSG-010 in UI-003 of its plan; null without one or after "Dismiss". */
  exported: Exported | null;
  /** Own chat answers ended with `external_change`, at most one per plan (the plan is read-only afterwards). */
  unsavedAnswers: readonly UnsavedAnswer[];
  /** The finding about Claude Code from this window's last rejected request (MSG-001 on request); null without one. */
  agentProblem: AgentProblem | null;
};

type Listener = () => void;
type OwnRequestTarget = Pick<AiRequestInfo, "kind" | "planId" | "nodeId">;
type OwnRequest = OwnRequestTarget & { requestId: string };
type OwnRequestEndedListener = (request: OwnRequest, end: AiRequestFinishedEvent) => void;

export type WindowStore = ReturnType<typeof createWindowStore>;

export function createWindowStore() {
  let state: WindowState = {
    connection: "connecting",
    connected: null,
    instance: null,
    aiRequest: null,
    lastFinished: null,
    liveAnswer: null,
    endedAnswer: null,
    consentConfirmed: null,
    saveFailure: null,
    summaryFailure: null,
    readOnlyPlans: new Map(),
    exported: null,
    unsavedAnswers: [],
    agentProblem: null,
  };
  const listeners = new Set<Listener>();
  const ownRequests = new Map<string, OwnRequest>();
  // The stream broadcasts all ends. Only the HTTP response identifies a request as this window's.
  const unclaimedEnds = new Map<string, AiRequestFinishedEvent>();
  const ownRequestEndedListeners = new Set<OwnRequestEndedListener>();
  // Own requests sent without an answer yet, and actions waiting for them to tell whether an unclaimed end is foreign.
  let sending = 0;
  const foreignEndActions = new Map<string, () => void>();
  const notify = () => {
    for (const listener of listeners) listener();
  };
  const set = (next: Partial<WindowState>) => {
    state = { ...state, ...next };
    notify();
  };
  const planReadOnly = (planId: string, affectedNodeId: string | null) => {
    const known = state.readOnlyPlans.get(planId);
    if (known !== undefined && (affectedNodeId === null || affectedNodeId === known.affectedNodeId)) return;
    set({ readOnlyPlans: new Map(state.readOnlyPlans).set(planId, { affectedNodeId }) });
  };
  const notifyOwnRequestEnded = (request: OwnRequest, end: AiRequestFinishedEvent) => {
    // `not_sent`: Claude Code did not take the request; complete, incomplete or aborted: it did (TechSpec 2.7).
    if (end.outcome === "not_sent" && (end.cause === "agent_not_found" || end.cause === "not_authenticated")) set({ agentProblem: end.cause });
    else if (end.outcome !== "failed" && end.outcome !== "not_sent" && state.agentProblem !== null) set({ agentProblem: null });
    for (const listener of ownRequestEndedListeners) listener(request, end);
  };
  return {
    getState: () => state,
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setConnected(connected: ConnectedEvent) {
      if (state.connection === "server_down") return;
      set({ connection: "connected", connected, aiRequest: connected.aiRequest, ...(connected.aiRequest === null ? {} : { endedAnswer: null }) });
    },
    aiRequestStarted(aiRequest: AiRequestInfo) {
      set({ aiRequest, endedAnswer: null });
    },
    /** Before the POST of an own request; call the returned function once it is answered (after `ownRequestStarted`). */
    ownRequestSending() {
      sending++;
      let answered = false;
      return () => {
        if (answered) return;
        answered = true;
        if (--sending > 0) return;
        const actions = [...foreignEndActions.values()];
        foreignEndActions.clear();
        for (const action of actions) action();
      };
    },
    /**
     * Runs `action` once the finished request `requestId` is known to be another window's: at once while this window
     * sends no request, else when its requests are answered; never for an own request, even if it ended before its `202`.
     */
    whenForeignEnd(requestId: string, action: () => void) {
      if (!unclaimedEnds.has(requestId)) return;
      if (sending === 0) action();
      else foreignEndActions.set(requestId, action);
    },
    ownRequestStarted(requestId: string, target: OwnRequestTarget) {
      const request = { requestId, ...target };
      const end = unclaimedEnds.get(requestId);
      if (end !== undefined) {
        unclaimedEnds.delete(requestId);
        foreignEndActions.delete(requestId);
        notifyOwnRequestEnded(request, end);
      } else {
        ownRequests.set(requestId, request);
        notify();
      }
    },
    onOwnRequestEnded(listener: OwnRequestEndedListener) {
      ownRequestEndedListeners.add(listener);
      return () => void ownRequestEndedListeners.delete(listener);
    },
    isOwnRequest(requestId: string) {
      return ownRequests.has(requestId);
    },
    summaryRunningIn(planId: string, nodeId: string) {
      const matches = (request: OwnRequestTarget) =>
        request.kind === "summarize" && request.planId === planId && request.nodeId === nodeId;
      return (state.aiRequest !== null && matches(state.aiRequest)) || [...ownRequests.values()].some(matches);
    },
    /**
     * The requestId of this window's own summary of the node from its `202` answer until its end, else null (TechSpec
     * 4.3, v0.27): the only source of "Stop" in UI-004.disabled and UI-003.summarizing. An end before the `202` answer
     * never makes it own.
     */
    ownSummaryIn(planId: string, nodeId: string): string | null {
      for (const request of ownRequests.values()) {
        if (request.kind === "summarize" && request.planId === planId && request.nodeId === nodeId) return request.requestId;
      }
      return null;
    },
    aiRequestFinished(event: AiRequestFinishedEvent) {
      const request = ownRequests.get(event.requestId);
      if (request === undefined) unclaimedEnds.set(event.requestId, event);
      else ownRequests.delete(event.requestId);
      const live = state.liveAnswer?.requestId === event.requestId ? state.liveAnswer : null;
      // Only the requesting window has live parts; other windows learn the state on their next opening or save.
      if (event.cause === "external_change" && live !== null) {
        set({ unsavedAnswers: [...state.unsavedAnswers, { planId: event.planId, nodeId: event.nodeId, messageId: live.messageId, text: live.text }] });
        planReadOnly(event.planId, null);
      }
      // Only the requesting window has live parts (CC-07); an own request without parts yet keeps its empty answer.
      const ownChat = live !== null || request?.kind === "chat";
      const kept = ownChat && (event.outcome === "complete" || event.outcome === "aborted" || event.outcome === "incomplete");
      set({
        ...(kept ? { endedAnswer: { planId: event.planId, nodeId: event.nodeId, messageId: live?.messageId ?? null, text: live?.text ?? "" } } : {}),
        ...(state.aiRequest?.requestId === event.requestId ? { aiRequest: null } : {}),
        ...(state.liveAnswer?.requestId === event.requestId ? { liveAnswer: null } : {}),
        lastFinished: event,
      });
      if (request !== undefined) notifyOwnRequestEnded(request, event);
    },
    /** A text part of the running chat answer (TechSpec 2.7): appended in `seq` order; parts of a new request start anew. */
    aiChunk(event: AiChunkEvent) {
      const live = state.liveAnswer;
      if (live === null || live.requestId !== event.requestId) {
        set({ liveAnswer: { requestId: event.requestId, messageId: event.messageId, seq: event.seq, text: event.text, saved: event.saved } });
      } else if (event.seq > live.seq) {
        set({ liveAnswer: { ...live, seq: event.seq, text: live.text + event.text, saved: live.saved && event.saved } });
      }
    },
    setInstance(instance: InstanceInfoDto) {
      set({ instance });
    },
    setConsentConfirmed(consentConfirmed: boolean) {
      set({ consentConfirmed });
    },
    setSaveFailure(saveFailure: SaveFailure | null) {
      set({ saveFailure });
    },
    /** `409 agent_unavailable` of an own request (TechSpec 2.6 precondition 5): MSG-001 in this window. */
    setAgentProblem(agentProblem: AgentProblem) {
      set({ agentProblem });
    },
    setSummaryFailure(summaryFailure: SummaryFailure | null) {
      if (state.summaryFailure !== summaryFailure) set({ summaryFailure });
    },
    /**
     * The plan was changed from outside (TechSpec 2.12): `affectedNodeId` is the node of a rejected action; opening
     * (null) keeps the node of an earlier rejection.
     */
    planReadOnly,
    /** `200` of POST …/export (TechSpec 2.13): MSG-010 with the path; a new export replaces the shown one. */
    planExported(planId: string, relativePath: string) {
      set({ exported: { planId, relativePath } });
    },
    /** "Dismiss" in MSG-010. */
    dismissExported() {
      set({ exported: null });
    },
    /** Final for this window: no reconnect, no further requests (CC-11). */
    setServerDown() {
      set({ connection: "server_down" });
    },
  };
}

export const windowStore = createWindowStore();

/**
 * The running AI request if it runs in `planId` and, when given, in `nodeId`; else null. Drives the mark "AI running" in
 * the tree and the running indicator in the chat (TechSpec 2.7 "Laufanzeige", 2.16 "Baumzeile").
 */
export function aiRequestIn(aiRequest: AiRequestInfo | null, planId: string | null, nodeId?: string): AiRequestInfo | null {
  if (aiRequest === null || aiRequest.planId !== planId) return null;
  return nodeId === undefined || aiRequest.nodeId === nodeId ? aiRequest : null;
}

export function useWindowState<T>(select: (state: WindowState) => T, store: WindowStore = windowStore): T {
  const snapshot = () => select(store.getState());
  // The same snapshot when rendered outside a browser (tests with renderToStaticMarkup).
  return useSyncExternalStore(store.subscribe, snapshot, snapshot);
}

/** Whether Ramifold no longer runs for this window (TechSpec 2.2): every action that needs Ramifold is `aria-disabled`. */
export function useServerDown(store: WindowStore = windowStore): boolean {
  return useWindowState((s) => s.connection === "server_down", store);
}
