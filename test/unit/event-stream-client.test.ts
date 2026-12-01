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

  it("an error closes the stream and the window is server-down", () => {
    const { store, source } = connect();
    source.emit("error");
    expect(source.closed).toBe(true);
    expect(store.getState().connection).toBe("server_down");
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
