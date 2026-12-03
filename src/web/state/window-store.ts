import { useSyncExternalStore } from "react";
import type { InstanceInfoDto } from "../../shared/api-schemas";
import type { SaveFailureCause } from "../api/api-client";
import type { AiChunkEvent, AiRequestFinishedEvent, AiRequestInfo, ConnectedEvent } from "../../shared/sse-events";

// State of this window (TechSpec 2.2): connection, instance, the data of `connected`, the running AI request of the
// instance (TechSpec 2.6), the live parts of the chat answer this window requested (TechSpec 2.7) and the confirmation
// of the data notice (TechSpec 2.11) and the failed write of a node action in UI-003 (MSG-002, TechSpec 2.0, 2.4).
// Read-only follows with its feature.

export type Connection = "connecting" | "connected" | "server_down";

/** A failed write of this window in UI-003 (move, send, suggest, summarize), shown as MSG-002 above the node head. */
export type SaveFailure = { planId: string; nodeId: string; cause: SaveFailureCause };

/** The text parts of the running chat answer from `ai_chunk` (only the requesting window gets them, CC-07). */
export type LiveAnswer = { requestId: string; messageId: string; seq: number; text: string; saved: boolean };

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
  /** From GET /api/consent after `connected`; null until it has loaded (TechSpec 2.11). */
  consentConfirmed: boolean | null;
  /** The last failed write of a node action in UI-003; null without one or once the next attempt starts. */
  saveFailure: SaveFailure | null;
};

type Listener = () => void;

export type WindowStore = ReturnType<typeof createWindowStore>;

export function createWindowStore() {
  let state: WindowState = {
    connection: "connecting",
    connected: null,
    instance: null,
    aiRequest: null,
    lastFinished: null,
    liveAnswer: null,
    consentConfirmed: null,
    saveFailure: null,
  };
  const listeners = new Set<Listener>();
  const set = (next: Partial<WindowState>) => {
    state = { ...state, ...next };
    for (const listener of listeners) listener();
  };
  return {
    getState: () => state,
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setConnected(connected: ConnectedEvent) {
      if (state.connection === "server_down") return;
      set({ connection: "connected", connected, aiRequest: connected.aiRequest });
    },
    aiRequestStarted(aiRequest: AiRequestInfo) {
      set({ aiRequest });
    },
    aiRequestFinished(event: AiRequestFinishedEvent) {
      set({
        ...(state.aiRequest?.requestId === event.requestId ? { aiRequest: null } : {}),
        ...(state.liveAnswer?.requestId === event.requestId ? { liveAnswer: null } : {}),
        lastFinished: event,
      });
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
