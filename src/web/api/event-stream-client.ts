import {
  aiRequestFinishedEventSchema,
  aiRequestInfoSchema,
  connectedEventSchema,
  SSE_EVENT_AI_REQUEST_FINISHED,
  SSE_EVENT_AI_REQUEST_STARTED,
  SSE_EVENT_CONNECTED,
} from "../../shared/sse-events";
import type { WindowStore } from "../state/window-store";

// One EventSource per window (TechSpec 2.2). No reconnect: an error closes the stream and the window is server-down.
// `connected`, `ai_request_started` and `ai_request_finished` go to the window store (TechSpec 2.6).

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
    if (parsed.success) store.aiRequestFinished(parsed.data);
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
