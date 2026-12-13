import { describe, expect, it } from "vitest";
import { connectEventStream, onAiRequestFinished } from "../../src/web/api/event-stream-client";
import { createWindowStore } from "../../src/web/state/window-store";

// EventStreamClient and windowStore (TechSpec 2.2, 2.6): `connected`, `ai_request_started` and `ai_request_finished`
// set the running AI request of the window; an error makes the window server-down.

const INFO = {
  requestId: "01JDZ000000000000000REQ001",
  planId: "01JDZ00000000000000000PLAN",
  nodeId: "01JDZ00000000000000000NODE",
  nodeNumber: "2.1",
  nodeTitle: "Embedding model",
  kind: "chat",
};
const CONNECTED = {
  instanceId: "6f9619ff-8b86-4011-b42d-00c04fc964ff",
  windowId: "01JDZ0000000000000000WXND1",
  aiRequest: null,
  agent: { status: "ok", version: "2.1.300" },
  simulated: true,
};
const finished = (requestId: string) => ({
  requestId,
  planId: INFO.planId,
  nodeId: INFO.nodeId,
  kind: "chat",
  outcome: "complete",
  cause: null,
  saved: true,
  reason: null,
});

function fakeSource() {
  const listeners = new Map<string, (event: Event) => void>();
  return {
    closed: false,
    addEventListener(name: string, listener: (event: Event) => void) {
      listeners.set(name, listener);
    },
    close() {
      this.closed = true;
    },
    emit(name: string, data?: unknown) {
      listeners.get(name)!(new MessageEvent(name, { data: JSON.stringify(data) }));
    },
  };
}

function connect() {
  const store = createWindowStore();
  const source = fakeSource();
  connectEventStream(store, () => source as unknown as EventSource);
  return { store, source };
}

describe("EventStreamClient AI request events", () => {
  it("takes the running request from connected", () => {
    const { store, source } = connect();
    source.emit("connected", { ...CONNECTED, aiRequest: INFO });
    expect(store.getState()).toMatchObject({ connection: "connected", aiRequest: INFO });
  });

  it("sets the request on ai_request_started and clears it on ai_request_finished of the same request", () => {
    const { store, source } = connect();
    source.emit("connected", CONNECTED);
    expect(store.getState().aiRequest).toBeNull();
    source.emit("ai_request_started", INFO);
    expect(store.getState().aiRequest).toEqual(INFO);
    source.emit("ai_request_finished", finished("01JDZ000000000000000REQ999"));
    expect(store.getState().aiRequest).toEqual(INFO);
    source.emit("ai_request_finished", finished(INFO.requestId));
    expect(store.getState().aiRequest).toBeNull();
  });

  it("ignores events that do not match their schema", () => {
    const { store, source } = connect();
    source.emit("connected", CONNECTED);
    source.emit("ai_request_started", { ...INFO, kind: "other" });
    expect(store.getState().aiRequest).toBeNull();
  });

  it("the end of a request with instance_stopped (Ramifold ends) changes nothing: the running answer and its live text stay for server-down (TechSpec 2.7)", () => {
    const { store, source } = connect();
    source.emit("connected", CONNECTED);
    source.emit("ai_request_started", INFO);
    source.emit("ai_chunk", { requestId: INFO.requestId, messageId: "01JDZ0000000000000000ANSW1", seq: 1, text: "Part", saved: true });
    const seen: string[] = [];
    const unsubscribe = onAiRequestFinished((event) => seen.push(event.requestId));
    source.emit("ai_request_finished", { ...finished(INFO.requestId), outcome: "incomplete", cause: "instance_stopped" });
    unsubscribe();
    expect(store.getState()).toMatchObject({ aiRequest: INFO, liveAnswer: { text: "Part" }, lastFinished: null });
    expect(seen).toEqual([]);
    source.emit("error");
    expect(store.getState()).toMatchObject({ connection: "server_down", aiRequest: INFO, liveAnswer: { text: "Part" } });
  });

  it("an error closes the stream and the window is server-down", () => {
    const { store, source } = connect();
    source.emit("error");
    expect(source.closed).toBe(true);
    expect(store.getState().connection).toBe("server_down");
  });
});

describe("EventStreamClient and windowStore live parts (TechSpec 2.7, REQ-020)", () => {
  const chunk = (seq: number, text: string, requestId = INFO.requestId) => ({ requestId, messageId: "01JDZ0000000000000000ANSW1", seq, text, saved: true });

  it("collects the text of ai_chunk in seq order for the request; a repeated or older seq is ignored", () => {
    const { store, source } = connect();
    source.emit("connected", CONNECTED);
    source.emit("ai_request_started", INFO);
    source.emit("ai_chunk", chunk(1, "## Simu"));
    expect(store.getState().liveAnswer).toEqual({ requestId: INFO.requestId, messageId: "01JDZ0000000000000000ANSW1", seq: 1, text: "## Simu", saved: true });
    source.emit("ai_chunk", chunk(2, "lated"));
    source.emit("ai_chunk", chunk(2, "lated"));
    source.emit("ai_chunk", { ...chunk(3, " answer"), saved: false });
    expect(store.getState().liveAnswer).toMatchObject({ seq: 3, text: "## Simulated answer", saved: false });
  });

  it("parts of a new request start new live text; the end of the request clears it; an invalid ai_chunk is ignored", () => {
    const { store, source } = connect();
    source.emit("connected", CONNECTED);
    source.emit("ai_chunk", chunk(1, "old", "01JDZ000000000000000REQ000"));
    source.emit("ai_chunk", chunk(1, "new"));
    expect(store.getState().liveAnswer).toMatchObject({ requestId: INFO.requestId, text: "new" });
    source.emit("ai_chunk", { ...chunk(2, "x"), seq: 0 });
    expect(store.getState().liveAnswer).toMatchObject({ text: "new" });
    source.emit("ai_request_finished", finished(INFO.requestId));
    expect(store.getState().liveAnswer).toBeNull();
  });
});

describe("onAiRequestFinished (TechSpec 2.9: the requesting window reacts to the end of its suggestion request)", () => {
  it("passes every ai_request_finished to the listeners after the store has ended the request; unsubscribing stops it", () => {
    const { source, store } = connect();
    source.emit("connected", CONNECTED);
    source.emit("ai_request_started", INFO);
    const seen: Array<{ requestId: string; running: unknown }> = [];
    const unsubscribe = onAiRequestFinished((event) => seen.push({ requestId: event.requestId, running: store.getState().aiRequest }));
    source.emit("ai_request_finished", finished(INFO.requestId));
    unsubscribe();
    source.emit("ai_request_finished", finished("01JDZ000000000000000REQ002"));
    expect(seen).toEqual([{ requestId: INFO.requestId, running: null }]);
  });
});
