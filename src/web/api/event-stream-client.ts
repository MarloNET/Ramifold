import {
  aiChunkEventSchema,
  type AiRequestFinishedEvent,
  aiRequestFinishedEventSchema,
  aiRequestInfoSchema,
  connectedEventSchema,
  SSE_EVENT_AI_CHUNK,
  SSE_EVENT_AI_REQUEST_FINISHED,
  SSE_EVENT_AI_REQUEST_STARTED,
  SSE_EVENT_CONNECTED,
} from "../../shared/sse-events";
import type { WindowStore } from "../state/window-store";

// One EventSource per window (TechSpec 2.2). No reconnect: an error closes the stream and the window is server-down.
// `connected`, `ai_request_started`, `ai_request_finished` (TechSpec 2.6) and `ai_chunk` (2.7) go to the window store; the end of a
// request also goes to the listeners of `onAiRequestFinished` with its outcome (suggestions: TechSpec 2.9).

const finishedListeners = new Set<(event: AiRequestFinishedEvent) => void>();

/** Calls `listener` with every `ai_request_finished` after the window store has ended the request; returns unsubscribe. */
export function onAiRequestFinished(listener: (event: AiRequestFinishedEvent) => void): () => void {
  finishedListeners.add(listener);
  return () => void finishedListeners.delete(listener);
}

type EventSourceLike = Pick<EventSource, "addEventListener" | "close">;

export function connectEventStream(
  store: WindowStore,
  open: (url: string) => EventSourceLike = (url) => new EventSource(url),
): () => void {
  const source = open("/api/events");
  source.addEventListener(SSE_EVENT_CONNECTED, (event) => {
    const parsed = connectedEventSchema.safeParse(dataOf(event));
    if (parsed.success) store.setConnected(parsed.data);
  });
  source.addEventListener(SSE_EVENT_AI_REQUEST_STARTED, (event) => {
    const parsed = aiRequestInfoSchema.safeParse(dataOf(event));
    if (parsed.success) store.aiRequestStarted(parsed.data);
  });
  source.addEventListener(SSE_EVENT_AI_REQUEST_FINISHED, (event) => {
    const parsed = aiRequestFinishedEventSchema.safeParse(dataOf(event));
    // Ramifold ends (TechSpec 2.7 "Ramifold geordnet beendet": no reaction, the window is server-down): the running
    // answer and its live text stay, so server-down shows them as "incomplete" (TechSpec 2.2).
    if (!parsed.success || parsed.data.cause === "instance_stopped") return;
    store.aiRequestFinished(parsed.data);
    for (const listener of finishedListeners) listener(parsed.data);
  });
  source.addEventListener(SSE_EVENT_AI_CHUNK, (event) => {
    const parsed = aiChunkEventSchema.safeParse(dataOf(event));
    if (parsed.success) store.aiChunk(parsed.data);
  });
  source.addEventListener("error", () => {
    source.close();
    store.setServerDown();
  });
  return () => source.close();
}

function dataOf(event: Event): unknown {
  return JSON.parse((event as MessageEvent<string>).data);
}
