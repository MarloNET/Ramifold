import { useSyncExternalStore } from "react";
import type { InstanceInfoDto } from "../../shared/api-schemas";
import type { AiRequestFinishedEvent, AiRequestInfo, ConnectedEvent } from "../../shared/sse-events";

// State of this window (TechSpec 2.2): connection, instance, the data of `connected`, the running AI request of the
// instance (TechSpec 2.6) and the confirmation of the data notice (TechSpec 2.11). Live parts and read-only follow
// with their features.

export type Connection = "connecting" | "connected" | "server_down";

export type WindowState = {
  connection: Connection;
  connected: ConnectedEvent | null;
  instance: InstanceInfoDto | null;
  /** The running AI request of the instance, from `connected` and `ai_request_started`; null after its end. */
  aiRequest: AiRequestInfo | null;
  /** The last `ai_request_finished` (outcome of a request, for example whether a summary delivered a draft). */
  lastFinished: AiRequestFinishedEvent | null;
  /** From GET /api/consent after `connected`; null until it has loaded (TechSpec 2.11). */
  consentConfirmed: boolean | null;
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
    consentConfirmed: null,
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
      set(state.aiRequest?.requestId === event.requestId ? { aiRequest: null, lastFinished: event } : { lastFinished: event });
    },
    setInstance(instance: InstanceInfoDto) {
      set({ instance });
    },
    setConsentConfirmed(consentConfirmed: boolean) {
      set({ consentConfirmed });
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
