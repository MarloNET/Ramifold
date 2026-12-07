import { EventEmitter } from "node:events";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CONNECTED_WAIT_MS, WindowHub, type AgentFindingSource } from "../../src/server/events/window-hub";
import { aiChunkEventSchema, connectedEventSchema, type AgentFindingDto } from "../../src/shared/sse-events";

// WindowHub (TechSpec 2.2, 2.6): `connected` carries the finding about Claude Code once the first check is done,
// at the latest after 3 s with `checking`.

const INSTANCE_ID = "6f9619ff-8b86-4011-b42d-00c04fc964ff";

class FakeStream extends EventEmitter {
  written: string[] = [];
  write(chunk: string) {
    this.written.push(chunk);
    return true;
  }
}

/** Agent finding that stays `checking` until `set` ends the first check (like AgentGateway). */
function pendingAgent() {
  let finish!: () => void;
  const checked = new Promise<void>((resolve) => (finish = resolve));
  const agent: { finding: AgentFindingDto; whenChecked(): Promise<void>; set(finding: AgentFindingDto): void } = {
    finding: { status: "checking", version: null },
    whenChecked: () => checked,
    set(finding) {
      this.finding = finding;
      finish();
    },
  };
  return agent;
}

const checkedAgent = (finding: AgentFindingDto): AgentFindingSource => ({ finding, whenChecked: () => Promise.resolve() });

function connectedOf(stream: FakeStream) {
  const [eventLine, dataLine] = stream.written[0]!.split("\n");
  expect(eventLine).toBe("event: connected");
  return connectedEventSchema.parse(JSON.parse(dataLine!.slice("data: ".length)));
}

afterEach(() => vi.useRealTimers());

describe("WindowHub", () => {
  it("sends connected with a new window id and the agent finding as the first event", async () => {
    const hub = new WindowHub({ instanceId: INSTANCE_ID, simulated: true, agent: checkedAgent({ status: "ok", version: "2.1.300" }) });
    const stream = new FakeStream();
    const windowId = hub.open(stream);
    await vi.waitFor(() => expect(stream.written).toHaveLength(1));
    expect(connectedOf(stream)).toEqual({
      instanceId: INSTANCE_ID,
      windowId,
      aiRequest: null,
      agent: { status: "ok", version: "2.1.300" },
      simulated: true,
    });
  });

  it("registers the window at once but waits with connected until the first check of Claude Code is done", async () => {
    const agent = pendingAgent();
    const hub = new WindowHub({ instanceId: INSTANCE_ID, simulated: false, agent });
    const stream = new FakeStream();
    const windowId = hub.open(stream);
    expect(hub.isOpen(windowId)).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(stream.written).toEqual([]);
    agent.set({ status: "not_found", version: null });
    await vi.waitFor(() => expect(stream.written).toHaveLength(1));
    expect(connectedOf(stream).agent).toEqual({ status: "not_found", version: null });
  });

  it.each([
    { status: "not_found", version: null },
    { status: "too_old", version: "2.1.247" },
  ] as const)("sends the negative finding $status to every later window", async (finding) => {
    const hub = new WindowHub({ instanceId: INSTANCE_ID, simulated: false, agent: checkedAgent(finding) });
    const stream = new FakeStream();
    hub.open(stream);
    await vi.waitFor(() => expect(stream.written).toHaveLength(1));
    expect(connectedOf(stream).agent).toEqual(finding);
  });

  it("sends connected with checking after 3 s at the latest when the first check is not done", async () => {
    vi.useFakeTimers();
    const hub = new WindowHub({ instanceId: INSTANCE_ID, simulated: false, agent: pendingAgent() });
    const stream = new FakeStream();
    hub.open(stream);
    await vi.advanceTimersByTimeAsync(CONNECTED_WAIT_MS - 1);
    expect(stream.written).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(stream.written).toHaveLength(1);
    expect(connectedOf(stream).agent).toEqual({ status: "checking", version: null });
    expect(CONNECTED_WAIT_MS).toBe(3000);
  });

  it("sends connected only once, also when the check ends after the 3 s", async () => {
    vi.useFakeTimers();
    const agent = pendingAgent();
    const hub = new WindowHub({ instanceId: INSTANCE_ID, simulated: false, agent });
    const stream = new FakeStream();
    hub.open(stream);
    await vi.advanceTimersByTimeAsync(CONNECTED_WAIT_MS);
    agent.set({ status: "ok", version: "2.1.300" });
    await vi.advanceTimersByTimeAsync(0);
    expect(stream.written).toHaveLength(1);
  });

  it("writes nothing to a stream that closed before connected", async () => {
    const agent = pendingAgent();
    const hub = new WindowHub({ instanceId: INSTANCE_ID, simulated: false, agent });
    const stream = new FakeStream();
    hub.open(stream);
    stream.emit("close");
    agent.set({ status: "ok", version: "2.1.300" });
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(stream.written).toEqual([]);
  });

  it("never reuses window ids and forgets closed windows", () => {
    const hub = new WindowHub({ instanceId: INSTANCE_ID, simulated: false, agent: pendingAgent() });
    const a = new FakeStream();
    const first = hub.open(a);
    const second = hub.open(new FakeStream());
    expect(first).not.toBe(second);
    expect(hub.isOpen(first)).toBe(true);
    a.emit("close");
    expect(hub.isOpen(first)).toBe(false);
    expect(hub.isOpen(second)).toBe(true);
  });

  it("DER-62-05: reports windowClosed with the window id to the lock registry once its stream ended, once per window", () => {
    const closed: string[] = [];
    const editLockRegistry = { windowClosed: (windowId: string) => void closed.push(windowId) };
    const hub = new WindowHub({ instanceId: INSTANCE_ID, simulated: false, agent: pendingAgent(), editLockRegistry });
    const a = new FakeStream();
    const first = hub.open(a);
    hub.open(new FakeStream());
    expect(closed).toEqual([]);
    a.emit("close");
    a.emit("close");
    expect(closed).toEqual([first]);
  });

  it("writes a ping comment every 5 s until the stream closes", async () => {
    vi.useFakeTimers();
    const hub = new WindowHub({ instanceId: INSTANCE_ID, simulated: false, agent: checkedAgent({ status: "ok", version: "2.1.300" }) });
    const stream = new FakeStream();
    hub.open(stream);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(stream.written.slice(1)).toEqual([": ping\n\n", ": ping\n\n"]);
    stream.emit("close");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(stream.written).toHaveLength(3);
  });
});

describe("WindowHub AI request events (TechSpec 2.6)", () => {
  const INFO = {
    requestId: "01JDZ000000000000000REQ001",
    planId: "01JDZ00000000000000000PLAN",
    nodeId: "01JDZ00000000000000000NODE",
    nodeNumber: "2.1",
    nodeTitle: "Embedding model",
    kind: "chat" as const,
  };
  const FINISHED = {
    requestId: INFO.requestId,
    planId: INFO.planId,
    nodeId: INFO.nodeId,
    kind: INFO.kind,
    outcome: "aborted" as const,
    cause: "aborted_by_planner" as const,
    saved: false,
    reason: null,
  };
  const events = (stream: FakeStream) =>
    stream.written.slice(1).map((chunk) => {
      const [eventLine, dataLine] = chunk.split("\n");
      return { name: eventLine!.slice("event: ".length), data: JSON.parse(dataLine!.slice("data: ".length)) as unknown };
    });

  async function connectedHub() {
    const hub = new WindowHub({ instanceId: INSTANCE_ID, simulated: true, agent: checkedAgent({ status: "ok", version: "2.1.300" }) });
    const a = new FakeStream();
    const b = new FakeStream();
    const windowA = hub.open(a);
    hub.open(b);
    await vi.waitFor(() => expect([a.written.length, b.written.length]).toEqual([1, 1]));
    return { hub, a, b, windowA };
  }

  it("REQ-020, CC-07: sends ai_chunk only to the requesting window, each part as its own event in order", async () => {
    const { hub, a, b, windowA } = await connectedHub();
    const chunk = (seq: number, text: string) => ({ requestId: INFO.requestId, messageId: "01JDQ7Z8M3A6Y2W4X5V7T9R8M1", seq, text, saved: true });
    hub.aiChunk(windowA, chunk(1, "## Simu"));
    hub.aiChunk(windowA, chunk(2, "lated"));
    expect(b.written).toHaveLength(1);
    const events = a.written.slice(1).map((written) => {
      const [eventLine, dataLine] = written.split("\n");
      expect(eventLine).toBe("event: ai_chunk");
      return aiChunkEventSchema.parse(JSON.parse(dataLine!.slice("data: ".length)));
    });
    expect(events).toEqual([chunk(1, "## Simu"), chunk(2, "lated")]);
  });

  it("sends no ai_chunk to a closed or unknown window", async () => {
    const { hub, a, b, windowA } = await connectedHub();
    a.emit("close");
    hub.aiChunk(windowA, { requestId: INFO.requestId, messageId: "01JDQ7Z8M3A6Y2W4X5V7T9R8M1", seq: 1, text: "x", saved: true });
    hub.aiChunk("01JDQ7Z8M3A6Y2W4X5V7T9R8ZZ", { requestId: INFO.requestId, messageId: "01JDQ7Z8M3A6Y2W4X5V7T9R8M1", seq: 1, text: "x", saved: true });
    expect([a.written.length, b.written.length]).toEqual([1, 1]);
  });

  it("sends ai_request_started and ai_request_finished to all connected windows", async () => {
    const { hub, a, b } = await connectedHub();
    hub.aiRequestStarted(INFO);
    hub.aiRequestFinished(FINISHED);
    for (const stream of [a, b]) {
      expect(events(stream)).toEqual([
        { name: "ai_request_started", data: INFO },
        { name: "ai_request_finished", data: FINISHED },
      ]);
    }
  });

  it("names the running request in connected of a window that connects during the request, and null after its end", async () => {
    const { hub } = await connectedHub();
    hub.aiRequestStarted(INFO);
    const during = new FakeStream();
    hub.open(during);
    await vi.waitFor(() => expect(during.written).toHaveLength(1));
    expect(connectedOf(during).aiRequest).toEqual(INFO);

    hub.aiRequestFinished(FINISHED);
    const after = new FakeStream();
    hub.open(after);
    await vi.waitFor(() => expect(after.written).toHaveLength(1));
    expect(connectedOf(after).aiRequest).toBeNull();
  });

  it("sends no event to a closed window and none before connected", async () => {
    const agent = pendingAgent();
    const hub = new WindowHub({ instanceId: INSTANCE_ID, simulated: false, agent });
    const waiting = new FakeStream();
    const closed = new FakeStream();
    hub.open(waiting);
    hub.open(closed);
    closed.emit("close");
    hub.aiRequestStarted(INFO);
    expect(waiting.written).toEqual([]);
    agent.set({ status: "ok", version: "2.1.300" });
    await vi.waitFor(() => expect(waiting.written).toHaveLength(1));
    expect(connectedOf(waiting).aiRequest).toEqual(INFO);
    expect(closed.written).toEqual([]);
  });
});
