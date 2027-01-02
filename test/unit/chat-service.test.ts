import { describe, expect, it, vi } from "vitest";
import type { AgentRunResult, AgentRunSpec } from "../../src/server/agent/agent-port";
import type { ChatEventLine, ChatHeaderLine, NodeFile, SessionEntry } from "../../src/server/area/file-schemas";
import type { LoadedPlan } from "../../src/server/area/plan-validator";
import { WriteQueue } from "../../src/server/area/write-queue";
import type { ErrorReport } from "../../src/server/observability/error-reporter";
import { AiRequestCoordinator } from "../../src/server/plan/ai-request-coordinator";
import { CHAT_TEXT_WRITE_INTERVAL_MS, ChatService } from "../../src/server/plan/chat-service";
import { RamifoldTools } from "../../src/server/plan/ramifold-tools";
import { referenceMarker } from "../../src/shared/node-references";
import type { AiChunkEvent, AiRequestFinishedEvent } from "../../src/shared/sse-events";
import { errnoError } from "../helpers/fault-fs";
import { currentResultOf } from "../helpers/current-result";
import { referencesOf } from "../helpers/node-references";
import { outlineOf, withoutOutline } from "../helpers/plan-outline";

// ChatService with test doubles (TechSpec 2.7, 2.8, FIND-039): sending appends the question before the run, plans
// the session, and at the end saves the answer and the session entry by the table "Ende des Laufs (Chat)" before the
// slot is freed. The outcome of the run is injected; against fake-claude: integration test chat.test.ts.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R8P1";
const ROOT = "01JDQ7Z8M3A6Y2W4X5V7T9R8A0";
const NODE = "01JDQ7Z8M3A6Y2W4X5V7T9R8A1";
const WINDOW = "01JDQ7Z8M3A6Y2W4X5V7T9R8W1";
const NOW = new Date("2026-11-24T09:42:00.000Z");
const SESSION = "4b1c7a8e-0f5d-4b8e-9a51-2a3c9d3e7f10";

const node = (id: string, parentId: string | null, title: string): NodeFile => ({
  id,
  parentId,
  position: "a0",
  title,
  objective: `objective of ${title}`,
  createdAt: NOW.toISOString(),
  updatedAt: NOW.toISOString(),
});

function setup(options: { appendError?: unknown; sessionEntry?: SessionEntry } = {}) {
  const plan: LoadedPlan = {
    planId: PLAN_ID,
    createdAt: NOW.toISOString(),
    title: "RAG",
    nodes: [node(ROOT, null, "RAG"), node(NODE, ROOT, "Retrieval")],
    results: new Map(),
    chats: new Map(),
  };
  const files = new Map<string, { header: ChatHeaderLine; lines: ChatEventLine[] }>();
  const sessions: Array<{ chatId: string; entry: SessionEntry; slotHeld: boolean }> = [];
  const reports: ErrorReport[] = [];
  const finished: AiRequestFinishedEvent[] = [];
  const chunks: Array<{ windowId: string; event: AiChunkEvent }> = [];
  const specs: AgentRunSpec[] = [];
  let endRun!: (result: AgentRunResult) => void;
  const runtime = { state: "writable" as "writable" | "read_only", planId: PLAN_ID, plan, stamp: null as never, detectedAt: null };
  const planRegistry = { getLoaded: async () => runtime, markReadOnly: () => undefined };
  const errorReporter = { report: async (report: ErrorReport) => void reports.push(report) };
  const ramifoldTools = new RamifoldTools({ planRegistry, port: () => 4100 });
  const coordinator = new AiRequestCoordinator({
    projectFolder: "/work/project",
    ramifoldTools,
    planRegistry,
    consentService: { assertConfirmed: async () => undefined },
    agentGateway: {
      ensureAvailable: async () => ({ status: "ok", version: null }),
      runFiles: () => [],
      run: (spec) => {
        specs.push(spec);
        return { done: new Promise<AgentRunResult>((resolve) => (endRun = resolve)), abort: () => undefined };
      },
    },
    areaStore: { writeRunFiles: async () => undefined, deleteRunFiles: async () => undefined },
    windowHub: { aiRequestStarted: () => undefined, aiRequestFinished: (event) => void finished.push(event) },
    errorReporter,
  });
  const service = new ChatService({
    planRegistry,
    writeQueue: new WriteQueue(errorReporter),
    areaStore: {
      createChat: async (_planId, header, lines) => void files.set(header.id, { header, lines: [...lines] }),
      appendChat: async (_planId, chatId, lines) => {
        if (options.appendError !== undefined) throw options.appendError;
        files.get(chatId)!.lines.push(...lines);
      },
      // The entry written by the last run of this setup, like LocalStateFiles on one machine.
      readSessionEntry: async () => options.sessionEntry ?? sessions.at(-1)?.entry ?? null,
      writeSessionEntry: async (chatId, entry) => void sessions.push({ chatId, entry, slotHeld: coordinator.running !== null }),
    },
    aiRequestCoordinator: coordinator,
    ramifoldTools,
    windowHub: { aiChunk: (windowId, event) => void chunks.push({ windowId, event }) },
    agent: { kind: "claude-code", capabilities: { canForkSession: true } },
    errorReporter,
    clock: { now: () => NOW },
  });
  const send = (text = "Welche Embedding-Modelle kommen in Frage?", references: string[] = []) =>
    service.sendMessage(PLAN_ID, NODE, WINDOW, { text, references });
  /** Lets the run report a session id and text parts, ends it and waits for the end of the request. */
  const finishRun = async (result: AgentRunResult, parts: string[] = [], sessionId: string | null = null) => {
    const spec = specs.at(-1)!;
    if (sessionId !== null) spec.onSessionId?.(sessionId);
    for (const part of parts) spec.onText(part);
    endRun(result);
    while (coordinator.running !== null) await new Promise((resolve) => setTimeout(resolve, 0));
  };
  /** Ends the current run only and waits for the next one (the one new run after `session_unknown`). */
  const endRunAndWaitForNext = async (result: AgentRunResult, parts: string[] = []) => {
    const count = specs.length;
    for (const part of parts) specs.at(-1)!.onText(part);
    endRun(result);
    await vi.waitFor(() => expect(specs).toHaveLength(count + 1));
  };
  const chatLines = () => [...files.values()][0]?.lines ?? [];
  return { service, coordinator, runtime, plan, files, sessions, reports, finished, chunks, specs, send, finishRun, endRunAndWaitForNext, chatLines, ramifoldTools };
}

const failed = (cause: Extract<AgentRunResult, { outcome: "failed" }>["cause"]): AgentRunResult => ({
  outcome: "failed",
  cause,
  sessionId: null,
  exitCode: 1,
  signal: null,
});

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("ChatService live parts (TechSpec 2.7 \"Während des Laufs\", REQ-020)", () => {
  it("AC-REQ-020-01: every text part goes at once as its own ai_chunk to the requesting window, seq from 1", async () => {
    const t = setup();
    const { requestId } = await t.send();
    const spec = t.specs[0]!;
    spec.onText("## Simu");
    expect(t.chunks).toHaveLength(1);
    spec.onText("lated");
    const answerId = t.service.runningChat(PLAN_ID, NODE)!.aiMessageId;
    expect(t.chunks).toEqual([
      { windowId: WINDOW, event: { requestId, messageId: answerId, seq: 1, text: "## Simu", saved: true } },
      { windowId: WINDOW, event: { requestId, messageId: answerId, seq: 2, text: "lated", saved: true } },
    ]);
    await t.finishRun({ outcome: "complete", sessionId: null, resultText: "" });
    expect(t.chatLines().find((line) => line.t === "ai_start")!.id).toBe(answerId);
  });

  it("writes the collected parts as one ai_text at the latest 1 s after the oldest unwritten part, the rest at the end", async () => {
    const t = setup();
    const { messageId } = await t.send();
    const spec = t.specs[0]!;
    const answerLines = () => t.chatLines().filter((line) => line.t !== "planner_message").map(({ at: _at, ...rest }) => rest);
    spec.onText("A");
    await sleep(300);
    spec.onText("B");
    expect(answerLines()).toEqual([]);
    await sleep(CHAT_TEXT_WRITE_INTERVAL_MS);
    const answerId = t.service.runningChat(PLAN_ID, NODE)!.aiMessageId;
    expect(answerLines()).toEqual([
      { t: "ai_start", id: answerId, replyTo: messageId, sessionRebuilt: false },
      { t: "ai_text", id: answerId, text: "AB" },
    ]);
    spec.onText("C");
    await t.finishRun({ outcome: "complete", sessionId: null, resultText: "" }, ["D"]);
    expect(answerLines()).toEqual([
      { t: "ai_start", id: answerId, replyTo: messageId, sessionRebuilt: false },
      { t: "ai_text", id: answerId, text: "AB" },
      { t: "ai_text", id: answerId, text: "CD" },
      { t: "ai_end", id: answerId, status: "complete" },
    ]);
    // ai_start carries the time of the first part.
    expect(t.chatLines().find((line) => line.t === "ai_start")).toMatchObject({ at: NOW.toISOString() });
  });

  it("while running, the chat of the node shows the running answer without text (CC-07; the window has the live parts)", async () => {
    const t = setup();
    await t.send();
    t.specs[0]!.onText("Teil 1");
    await sleep(CHAT_TEXT_WRITE_INTERVAL_MS + 100);
    const view = t.service.chatView(t.plan, NODE);
    expect(view.entries.at(-1)).toMatchObject({ kind: "ai", status: "running", text: "" });
    await t.finishRun({ outcome: "complete", sessionId: null, resultText: "" });
    expect(t.service.chatView(t.plan, NODE).entries.at(-1)).toMatchObject({ status: "complete", text: "Teil 1" });
  });

  it("a failed intermediate write: one save_failed report, later parts with saved: false and not written, the end saved: false", async () => {
    const t = setup();
    await t.send();
    const append = t.service["deps"].areaStore.appendChat;
    t.service["deps"].areaStore.appendChat = async () => {
      throw errnoError("EIO");
    };
    const spec = t.specs[0]!;
    spec.onText("A");
    await sleep(CHAT_TEXT_WRITE_INTERVAL_MS + 100);
    t.service["deps"].areaStore.appendChat = append;
    spec.onText("B");
    await t.finishRun({ outcome: "complete", sessionId: null, resultText: "" }, [], SESSION);
    expect(t.chunks.map(({ event }) => event.saved)).toEqual([true, false]);
    expect(t.chatLines().map((line) => line.t)).toEqual(["planner_message"]);
    expect(t.reports).toEqual([expect.objectContaining({ kind: "save_failed", cause: "file_system_error", detail: "EIO" })]);
    expect(t.finished).toEqual([expect.objectContaining({ outcome: "complete", saved: false })]);
    expect(t.sessions).toEqual([]);
  });

  it("node deleted while parts are written: nothing more written, later parts saved: false, failed with node_deleted", async () => {
    const t = setup();
    await t.send();
    t.plan.nodes = t.plan.nodes.filter((candidate) => candidate.id !== NODE);
    const spec = t.specs[0]!;
    spec.onText("A");
    await sleep(CHAT_TEXT_WRITE_INTERVAL_MS + 100);
    spec.onText("B");
    await t.finishRun({ outcome: "complete", sessionId: null, resultText: "" });
    expect(t.chunks.map(({ event }) => event.saved)).toEqual([true, false]);
    expect(t.chatLines().map((line) => line.t)).toEqual(["planner_message"]);
    expect(t.finished).toEqual([expect.objectContaining({ outcome: "failed", reason: "node_deleted", saved: false })]);
  });
});

describe("ChatService.sendMessage", () => {
  it("AC-REQ-017-02: an empty message or one of spaces only is 422 {field: text, rule: required}; nothing is saved", async () => {
    for (const text of ["", "   \n\t "]) {
      const t = setup();
      await expect(t.send(text)).rejects.toMatchObject({ code: "validation_failed", details: { fields: [{ field: "text", rule: "required" }] } });
      expect(t.files.size).toBe(0);
      expect(t.specs).toEqual([]);
    }
  });

  it("the first question creates the chat with header and question before the run; stdin is the text, the context the node's", async () => {
    const t = setup();
    const { requestId, messageId } = await t.send();
    expect(requestId).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    const [chat] = [...t.files.values()];
    expect(chat!.header).toMatchObject({ t: "chat", nodeId: NODE, createdAt: NOW.toISOString() });
    expect(chat!.lines).toEqual([{ t: "planner_message", id: messageId, text: "Welche Embedding-Modelle kommen in Frage?", at: NOW.toISOString() }]);
    expect(t.specs[0]).toMatchObject({ session: { mode: "new" } });
    expect(withoutOutline(t.specs[0]!.message)).toBe("Welche Embedding-Modelle kommen in Frage?");
    expect(t.specs[0]!.context).toContain('<current-node number="1" title="Retrieval">');
    expect(t.specs[0]!.context).not.toContain("<previous-conversation>");
    // While running, the node shows the derived running entry after the question.
    expect(t.service.runningChat(PLAN_ID, NODE)).toEqual({ replyTo: messageId, aiMessageId: expect.any(String) });
  });

  it("a second question with a known session resumes it with the history the session started with", async () => {
    const t = setup();
    await t.send("F1");
    await t.finishRun({ outcome: "complete", sessionId: SESSION, resultText: "A1" }, ["A1"], SESSION);
    const entry = t.sessions[0]!.entry;
    const t2 = setup({ sessionEntry: entry });
    t2.plan.chats = t.plan.chats;
    t2.files.set(t.sessions[0]!.chatId, [...t.files.values()][0]!);
    await t2.send("F2");
    expect(t2.specs[0]).toMatchObject({ message: "F2", session: { mode: "resume", sessionId: SESSION } });
  });

  it("a failed write of the question is 500 save_failed with its cause and one save_failed report; no run", async () => {
    const t = setup({ appendError: errnoError("ENOSPC") });
    await t.send("F1");
    await t.finishRun({ outcome: "complete", sessionId: null, resultText: "" });
    await expect(t.send("F2")).rejects.toMatchObject({ code: "save_failed", details: { cause: "disk_full" } });
    expect(t.reports.at(-1)).toEqual({ kind: "save_failed", cause: "disk_full", planId: PLAN_ID, nodeId: NODE, nodeNumber: "1", detail: "ENOSPC" });
    expect(t.specs).toHaveLength(1);
    expect(t.coordinator.running).toBeNull();
  });
});

describe("ChatService end of the run (TechSpec 2.7 table 'Ende des Laufs (Chat)', session entry rule FIND-039)", () => {
  type Row = {
    label: string;
    result: AgentRunResult;
    parts: string[];
    lines: (q: string) => Array<Record<string, unknown>>;
    outcome: AiRequestFinishedEvent["outcome"];
    cause: AiRequestFinishedEvent["cause"];
    storesEntry: boolean;
  };
  const answer = (status: string, cause?: string, text = "Teil 1 Teil 2") => (q: string) => [
    { t: "ai_start", replyTo: q, sessionRebuilt: false },
    ...(text === "" ? [] : [{ t: "ai_text", text }]),
    cause === undefined ? { t: "ai_end", status } : { t: "ai_end", status, cause },
  ];
  const rows: Row[] = [
    { label: "complete", result: { outcome: "complete", sessionId: null, resultText: "" }, parts: ["Teil 1 ", "Teil 2"], lines: answer("complete"), outcome: "complete", cause: null, storesEntry: true },
    { label: "not_authenticated without text part", result: failed("not_authenticated"), parts: [], lines: (q) => [{ t: "planner_status", id: q, status: "not_sent", cause: "not_authenticated" }], outcome: "not_sent", cause: "not_authenticated", storesEntry: false },
    { label: "agent_not_found without text part", result: failed("agent_not_found"), parts: [], lines: (q) => [{ t: "planner_status", id: q, status: "not_sent", cause: "agent_not_found" }], outcome: "not_sent", cause: "agent_not_found", storesEntry: false },
    { label: "abort by the planner", result: { outcome: "aborted", cause: "aborted_by_planner", sessionId: null }, parts: ["Teil 1 ", "Teil 2"], lines: answer("aborted", "aborted_by_planner"), outcome: "aborted", cause: "aborted_by_planner", storesEntry: true },
    { label: "other cause after text parts", result: failed("network"), parts: ["Teil 1 ", "Teil 2"], lines: answer("incomplete", "network"), outcome: "incomplete", cause: "network", storesEntry: true },
    { label: "other cause before the first part", result: failed("usage_limit"), parts: [], lines: answer("incomplete", "usage_limit", ""), outcome: "incomplete", cause: "usage_limit", storesEntry: true },
    { label: "not_authenticated after a text part", result: failed("not_authenticated"), parts: ["Teil 1 ", "Teil 2"], lines: answer("incomplete", "not_authenticated"), outcome: "incomplete", cause: "not_authenticated", storesEntry: true },
    { label: "Ramifold stopped in order (instance_stopped)", result: failed("instance_stopped"), parts: ["Teil 1 ", "Teil 2"], lines: answer("incomplete", "instance_stopped"), outcome: "incomplete", cause: "instance_stopped", storesEntry: true },
  ];

  describe.each([
    ["with", SESSION],
    ["without", null],
  ])("%s known session id", (_label, sessionId) => {
    it.each(rows)("$label", async (row) => {
      const t = setup();
      const { messageId } = await t.send();
      const chatBefore = t.chatLines().length;
      await t.finishRun(row.result, row.parts, sessionId);
      const written = t.chatLines().slice(chatBefore).map(({ id: _id, at: _at, ...rest }) => rest);
      expect(written).toEqual(row.lines(messageId).map(({ id: _id, ...rest }) => rest));
      expect(t.finished).toEqual([expect.objectContaining({ outcome: row.outcome, cause: row.cause, saved: true, reason: null })]);
      if (row.storesEntry && sessionId !== null) {
        const answerId = t.chatLines().find((line) => line.t === "ai_start")!.id;
        expect(t.sessions).toEqual([
          {
            chatId: [...t.files.keys()][0],
            slotHeld: true,
            entry: {
              agent: "claude-code",
              sessionId,
              contextFingerprint: expect.stringMatching(/^[0-9a-f]{64}$/),
              outlineFingerprint: row.outcome === "complete" ? expect.stringMatching(/^[0-9a-f]{64}$/) : undefined,
              resultFingerprint: row.outcome === "complete" ? expect.stringMatching(/^[0-9a-f]{64}$/) : undefined,
              knownReferences: {},
              historyThroughMessageId: null,
              knownThroughMessageId: answerId,
              updatedAt: NOW.toISOString(),
            },
          },
        ]);
      } else {
        expect(t.sessions).toEqual([]);
      }
    });

    it("node deleted during the run: nothing written, no session entry, failed with reason node_deleted", async () => {
      const t = setup();
      await t.send();
      const chatBefore = t.chatLines().length;
      t.plan.nodes = t.plan.nodes.filter((candidate) => candidate.id !== NODE);
      await t.finishRun({ outcome: "complete", sessionId: null, resultText: "" }, ["Teil"], sessionId);
      expect(t.chatLines()).toHaveLength(chatBefore);
      expect(t.sessions).toEqual([]);
      expect(t.finished).toEqual([expect.objectContaining({ outcome: "failed", reason: "node_deleted", saved: false })]);
    });
  });

  it("saving the answer fails: no session entry, saved: false, one save_failed report", async () => {
    const t = setup();
    await t.send();
    const error = errnoError("EIO");
    t.service["deps"].areaStore.appendChat = async () => {
      throw error;
    };
    await t.finishRun({ outcome: "complete", sessionId: null, resultText: "" }, ["Teil"], SESSION);
    expect(t.sessions).toEqual([]);
    expect(t.finished).toEqual([expect.objectContaining({ outcome: "complete", saved: false })]);
    expect(t.reports).toEqual([expect.objectContaining({ kind: "save_failed", cause: "file_system_error", detail: "EIO" })]);
  });

  it("saving the answer fails without errno: no session entry, saved: false, one internal_error report with the class", async () => {
    const t = setup();
    await t.send();
    t.service["deps"].areaStore.appendChat = async () => {
      throw new TypeError("unexpected");
    };
    await t.finishRun({ outcome: "complete", sessionId: null, resultText: "" }, ["Teil"], SESSION);
    expect(t.sessions).toEqual([]);
    expect(t.finished).toEqual([expect.objectContaining({ outcome: "complete", saved: false })]);
    expect(t.reports).toEqual([{ kind: "internal_error", detail: "TypeError" }]);
  });

  it("the plan became read-only during the run (TechSpec 2.12): no further part is appended, saved: false, nothing reported (REQ-063)", async () => {
    const t = setup();
    await t.send();
    const before = [...t.chatLines()];
    t.runtime.state = "read_only";
    await t.finishRun({ outcome: "complete", sessionId: null, resultText: "" }, ["Teil"], SESSION);
    expect(t.chatLines()).toEqual(before);
    expect(t.sessions).toEqual([]);
    expect(t.finished).toEqual([{ ...t.finished[0], outcome: "failed", cause: "external_change", saved: false, reason: null }]);
    expect(t.reports).toEqual([]);
  });

  it("DER-64-02: the stamp deviates before parts are appended (TechSpec 2.7, 2.12): the plan becomes read-only, later parts go with saved: false and are never appended, failed external_change, no session entry, nothing reported", async () => {
    const t = setup();
    let matches = true;
    let markedReadOnly = 0;
    t.runtime.stamp = { matchesDisk: async () => matches, refresh: async () => undefined } as never;
    t.service["deps"].planRegistry.markReadOnly = () => {
      markedReadOnly++;
      t.runtime.state = "read_only";
    };
    await t.send();
    const spec = t.specs[0]!;
    spec.onText("Teil 1 ");
    await sleep(CHAT_TEXT_WRITE_INTERVAL_MS + 100);
    const beforeChange = [...t.chatLines()];
    expect(beforeChange.map((line) => line.t)).toEqual(["planner_message", "ai_start", "ai_text"]);
    // The change from outside: the next append finds the deviation.
    matches = false;
    spec.onText("Teil 2 ");
    await sleep(CHAT_TEXT_WRITE_INTERVAL_MS + 100);
    spec.onText("Teil 3");
    await t.finishRun({ outcome: "complete", sessionId: null, resultText: "" }, [], SESSION);
    expect(t.chatLines()).toEqual(beforeChange);
    expect(markedReadOnly).toBe(1);
    expect(t.chunks.map(({ event }) => [event.text, event.saved])).toEqual([
      ["Teil 1 ", true],
      ["Teil 2 ", true],
      ["Teil 3", false],
    ]);
    expect(t.finished).toEqual([expect.objectContaining({ outcome: "failed", cause: "external_change", saved: false, reason: null })]);
    expect(t.sessions).toEqual([]);
    expect(t.reports).toEqual([]);
  });

  it("DER-64-02: the stamp deviates only at the end: nothing of the answer is appended, failed external_change, no session entry, nothing reported", async () => {
    const t = setup();
    t.service["deps"].planRegistry.markReadOnly = () => void (t.runtime.state = "read_only");
    await t.send();
    const before = [...t.chatLines()];
    t.runtime.stamp = { matchesDisk: async () => false, refresh: async () => undefined } as never;
    await t.finishRun({ outcome: "complete", sessionId: null, resultText: "" }, ["Teil"], SESSION);
    expect(t.chatLines()).toEqual(before);
    expect(t.runtime.state).toBe("read_only");
    expect(t.finished).toEqual([expect.objectContaining({ outcome: "failed", cause: "external_change", saved: false, reason: null })]);
    expect(t.sessions).toEqual([]);
    expect(t.reports).toEqual([]);
  });

  it("AC-REQ-074-04: the stamp deviates before the question is appended: 409 plan_read_only, the agent gets no request, nothing written, nothing reported", async () => {
    const t = setup();
    t.runtime.stamp = { matchesDisk: async () => false, refresh: async () => undefined } as never;
    t.service["deps"].planRegistry.markReadOnly = () => void (t.runtime.state = "read_only");
    await expect(t.send()).rejects.toMatchObject({ code: "plan_read_only" });
    expect(t.specs).toEqual([]);
    expect(t.files.size).toBe(0);
    expect(t.coordinator.running).toBeNull();
    expect(t.reports).toEqual([]);
  });
});

describe("ChatService: session rebuilt from the saved chat (TechSpec 2.7, 2.8, REQ-029)", () => {
  const NEW_SESSION = "9d2e4f60-1a3b-4c5d-8e7f-0a1b2c3d4e5f";
  const historyMessages = (context: string) => context.match(/<message from=/g)?.length ?? 0;
  const answerIds = (t: ReturnType<typeof setup>) => t.chatLines().filter((line) => line.t === "ai_start").map((line) => line.id);

  /** Node with 4 saved messages F1, A1, F2, A2; the session entry knows A2. */
  async function fourMessages() {
    const t = setup();
    for (const [question, answer] of [["F1", "A1"], ["F2", "A2"]]) {
      await t.send(question);
      await t.finishRun({ outcome: "complete", sessionId: SESSION, resultText: answer! }, [answer!], SESSION);
    }
    t.reports.length = 0;
    return t;
  }

  it("AC-REQ-029-01/-02: session_unknown of the resumed session → exactly one new run with the 4 earlier messages; answer with sessionRebuilt, earlier lines unchanged, entry of the new session, one ai_session_rebuilt", async () => {
    const t = await fourMessages();
    const before = structuredClone(t.chatLines());
    const [, a2] = answerIds(t);
    const { messageId } = await t.send("F3");
    expect(t.specs.at(-1)).toMatchObject({ message: "F3", session: { mode: "resume", sessionId: SESSION } });

    await t.endRunAndWaitForNext({ outcome: "failed", cause: "session_unknown", sessionId: null, exitCode: 1, signal: null }, ["lost"]);
    const rebuilt = t.specs.at(-1)!;
    expect(rebuilt).toMatchObject({ session: { mode: "new" } });
    expect(withoutOutline(rebuilt.message)).toBe("F3");
    expect(historyMessages(rebuilt.context)).toBe(4);
    expect(rebuilt.context).not.toContain(">F3</message>");
    await t.finishRun({ outcome: "complete", sessionId: NEW_SESSION, resultText: "Neu" }, ["Neu"], NEW_SESSION);

    expect(t.specs).toHaveLength(4);
    expect(t.chatLines().slice(0, before.length)).toEqual(before);
    const written = t.chatLines().slice(before.length + 1);
    const answerId = written[0]!.id;
    expect(written).toEqual([
      { t: "ai_start", id: answerId, replyTo: messageId, sessionRebuilt: true, at: NOW.toISOString() },
      { t: "ai_text", id: answerId, text: "Neu" },
      { t: "ai_end", id: answerId, status: "complete", at: NOW.toISOString() },
    ]);
    expect(t.sessions.at(-1)!.entry).toMatchObject({ sessionId: NEW_SESSION, historyThroughMessageId: a2, knownThroughMessageId: answerId });
    expect(t.finished.at(-1)).toMatchObject({ outcome: "complete", cause: null, saved: true });
    expect(t.reports).toEqual([{ kind: "ai_session_rebuilt", planId: PLAN_ID, nodeId: NODE, nodeNumber: "1" }]);
  });

  it("the new run fails too: its cause applies, no third run; the answer still shows the rebuild", async () => {
    const t = await fourMessages();
    await t.send("F3");
    await t.endRunAndWaitForNext({ outcome: "failed", cause: "session_unknown", sessionId: null, exitCode: 1, signal: null });
    await t.finishRun({ outcome: "failed", cause: "usage_limit", sessionId: NEW_SESSION, exitCode: 1, signal: null }, [], NEW_SESSION);
    expect(t.specs).toHaveLength(4);
    expect(t.chatLines().at(-2)).toMatchObject({ t: "ai_start", sessionRebuilt: true });
    expect(t.chatLines().at(-1)).toMatchObject({ t: "ai_end", status: "incomplete", cause: "usage_limit" });
    expect(t.finished.at(-1)).toMatchObject({ outcome: "incomplete", cause: "usage_limit" });
    expect(t.reports.map((report) => report.kind)).toEqual(["ai_session_rebuilt", "ai_request_failed"]);
  });

  it("AC-REQ-029-03: no session entry on this machine but earlier messages → new session with all of them, sessionRebuilt, one ai_session_rebuilt", async () => {
    const t = await fourMessages();
    const t2 = setup();
    t2.plan.chats = t.plan.chats;
    t2.files.set(t.sessions[0]!.chatId, [...t.files.values()][0]!);
    await t2.send("F3");
    expect(t2.specs[0]).toMatchObject({ session: { mode: "new" } });
    expect(historyMessages(t2.specs[0]!.context)).toBe(4);
    await t2.finishRun({ outcome: "complete", sessionId: NEW_SESSION, resultText: "" }, ["Neu"], NEW_SESSION);
    expect(t2.specs).toHaveLength(1);
    expect(t2.chatLines().find((line) => line.t === "ai_start" && line.sessionRebuilt)).toBeDefined();
    expect(t2.reports).toEqual([{ kind: "ai_session_rebuilt", planId: PLAN_ID, nodeId: NODE, nodeNumber: "1" }]);
  });

  it("DER-48-02: an entry that does not know the chat (stale or without the field) → new session with all messages, without MSG-008 and ai_session_rebuilt; then an entry with the new answer", async () => {
    for (const knownThroughMessageId of ["01JDQ7Z8M3A6Y2W4X5V7T9R8ZZ", undefined]) {
      const t = await fourMessages();
      const entry: SessionEntry = { ...t.sessions.at(-1)!.entry, knownThroughMessageId };
      if (knownThroughMessageId === undefined) delete entry.knownThroughMessageId;
      const t2 = setup({ sessionEntry: entry });
      t2.plan.chats = t.plan.chats;
      t2.files.set(t.sessions[0]!.chatId, [...t.files.values()][0]!);
      await t2.send("F3");
      expect(t2.specs[0]).toMatchObject({ session: { mode: "new" } });
      expect(historyMessages(t2.specs[0]!.context)).toBe(4);
      await t2.finishRun({ outcome: "complete", sessionId: NEW_SESSION, resultText: "" }, ["Neu"], NEW_SESSION);
      const start = t2.chatLines().at(-3)!;
      expect(start).toMatchObject({ t: "ai_start", sessionRebuilt: false });
      expect(t2.sessions.at(-1)!.entry).toMatchObject({ sessionId: NEW_SESSION, knownThroughMessageId: start.id });
      expect(t2.reports).toEqual([]);
    }
  });

  it("a matching entry resumes without MSG-008; another cause than session_unknown starts no new run", async () => {
    const t = await fourMessages();
    await t.send("F3");
    expect(t.specs.at(-1)).toMatchObject({ session: { mode: "resume", sessionId: SESSION } });
    await t.finishRun({ outcome: "failed", cause: "network", sessionId: null, exitCode: 1, signal: null }, ["Teil"], SESSION);
    expect(t.specs).toHaveLength(3);
    expect(t.chatLines().at(-3)).toMatchObject({ t: "ai_start", sessionRebuilt: false });
    expect(t.reports.map((report) => report.kind)).toEqual(["ai_request_failed"]);
  });
});

describe("ChatService: context from the saved tree on every request (TechSpec 2.8 fingerprint, REQ-035)", () => {
  const NEW_SESSION = "9d2e4f60-1a3b-4c5d-8e7f-0a1b2c3d4e5f";
  const CONCEPT_A = "Konzept A: reine Vektorsuche";
  const CONCEPT_B = "Konzept B: hybride Suche aus BM25 und Vektorsuche";
  const version = (id: string, content: string, createdAt: string) => ({ id, nodeId: ROOT, status: "concept" as const, content, createdAt });

  it("AC-REQ-035-01: running session with 3 messages, the ancestor's result changes from concept A to B → the next message gets B in a new session with all earlier messages", async () => {
    const t = setup();
    t.plan.results.set(ROOT, [version("01JDQ7Z8M3A6Y2W4X5V7T9R8VA", CONCEPT_A, "2026-11-24T09:00:00.000Z")]);
    // 3 messages: F1, its answer A1, and F2 that was not sent (not signed in); the session knows the chat.
    await t.send("F1");
    await t.finishRun({ outcome: "complete", sessionId: SESSION, resultText: "A1" }, ["A1"], SESSION);
    await t.send("F2");
    await t.finishRun(failed("not_authenticated"));
    expect(t.chatLines().filter((line) => line.t === "planner_message" || line.t === "ai_start")).toHaveLength(3);
    expect(t.specs[1]).toMatchObject({ message: "F2", session: { mode: "resume", sessionId: SESSION } });
    expect(t.specs[1]!.context).toContain(CONCEPT_A);
    expect(await t.service.previewContext(PLAN_ID, NODE)).toMatchObject({ sessionMode: "resume" });

    t.plan.results.set(ROOT, [...t.plan.results.get(ROOT)!, version("01JDQ7Z8M3A6Y2W4X5V7T9R8VB", CONCEPT_B, "2026-11-24T09:50:00.000Z")]);
    await t.send("F3");

    const spec = t.specs.at(-1)!;
    expect(spec).toMatchObject({ session: { mode: "new" } });
    expect(withoutOutline(spec.message)).toBe("F3");
    expect(spec.context).toContain(`<ancestor number="" title="RAG">\n<objective>objective of RAG</objective>\n<result status="concept, not fixed yet">${CONCEPT_B}</result>`);
    expect(spec.context).not.toContain(CONCEPT_A);
    // The whole earlier chat as history; F2 was not sent, so it is not part of it (TechSpec 2.8 "Maßgebliche Nachrichten").
    expect([...spec.context.matchAll(/<message from="(planner|ai)"[^>]*>([^<]*)<\/message>/g)].map(([, from, text]) => `${from}:${text}`)).toEqual([
      "planner:F1",
      "ai:A1",
    ]);
    await t.finishRun({ outcome: "complete", sessionId: NEW_SESSION, resultText: "A3" }, ["A3"], NEW_SESSION);
    expect(t.chatLines().at(-3)).toMatchObject({ t: "ai_start", sessionRebuilt: false });
    expect(t.sessions.at(-1)!.entry).toMatchObject({ sessionId: NEW_SESSION });
    expect(t.sessions.at(-1)!.entry.contextFingerprint).not.toBe(t.sessions[0]!.entry.contextFingerprint);
    expect(t.reports.map((report) => report.kind)).not.toContain("ai_session_rebuilt");
  });
});

describe("ChatService: plan outline (#527)", () => {
  const OTHER = "01JDQ7Z8M3A6Y2W4X5V7T9R8A2";
  const CHANGED = 'title="Betrieb" status="concept, not fixed yet"';
  const complete: AgentRunResult = { outcome: "complete", sessionId: null, resultText: "" };
  const aborted: AgentRunResult = { outcome: "aborted", cause: "aborted_by_planner", sessionId: null };

  /** A plan with the sibling "2 Betrieb". */
  function setupWithSibling(sessionEntry?: SessionEntry) {
    const t = setup({ sessionEntry });
    t.plan.nodes.push({ ...node(OTHER, ROOT, "Betrieb"), position: "a1" });
    return t;
  }
  type Setup = ReturnType<typeof setup>;
  /** A concept of the sibling changes only the outline, not the context of the node. */
  const changeOtherBranch = (t: Setup) =>
    t.plan.results.set(OTHER, [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9R8VA", nodeId: OTHER, status: "concept", content: "Konzept", createdAt: NOW.toISOString() }]);
  const chat = async (t: Setup, text: string, result: AgentRunResult = complete) => {
    const sent = await t.send(text);
    await t.finishRun(result, ["A"], SESSION);
    return sent;
  };

  it("the first message starts with the outline; the saved question has only the planner's text", async () => {
    const t = setupWithSibling();
    await t.send("F1");
    expect(outlineOf(t.specs[0]!.message)).toContain('title="Betrieb"');
    expect(withoutOutline(t.specs[0]!.message)).toBe("F1");
    expect(t.chatLines()[0]).toMatchObject({ text: "F1" });
  });

  it("an unchanged plan: the next message has no outline", async () => {
    const t = setupWithSibling();
    await chat(t, "F1");
    await chat(t, "F2");
    expect(t.specs[1]!.message).toBe("F2");
  });

  it("another branch changes: same session, unchanged context, the new outline once", async () => {
    const t = setupWithSibling();
    await chat(t, "F1");
    changeOtherBranch(t);
    await chat(t, "F2");
    await chat(t, "F3");
    expect(t.specs[1]!.session).toEqual({ mode: "resume", sessionId: SESSION });
    expect(t.specs[1]!.context).toBe(t.specs[0]!.context);
    expect(outlineOf(t.specs[1]!.message)).toContain(CHANGED);
    expect(withoutOutline(t.specs[1]!.message)).toBe("F2");
    expect(t.specs[2]!.message).toBe("F3");
  });

  it("aborted with the outline: sent again; aborted without it: not sent again", async () => {
    const withOutline = setupWithSibling();
    await chat(withOutline, "F1");
    changeOtherBranch(withOutline);
    await chat(withOutline, "F2", aborted);
    await chat(withOutline, "F3");
    expect(outlineOf(withOutline.specs[1]!.message)).toContain(CHANGED);
    expect(withOutline.specs[2]!.session).toEqual({ mode: "resume", sessionId: SESSION });
    expect(outlineOf(withOutline.specs[2]!.message)).toContain(CHANGED);

    const without = setupWithSibling();
    await chat(without, "F1");
    await chat(without, "F2", aborted);
    await chat(without, "F3");
    expect(without.specs.slice(1).map((spec) => spec.message)).toEqual(["F2", "F3"]);
  });

  it("compacted: sent again without a change", async () => {
    const t = setupWithSibling();
    await chat(t, "F1");
    await t.send("F2");
    t.specs[1]!.onCompacted?.();
    await t.finishRun(complete, ["A"], SESSION);
    await chat(t, "F3");
    expect(t.specs[1]!.message).toBe("F2");
    expect(t.specs[2]!.session).toEqual({ mode: "resume", sessionId: SESSION });
    expect(outlineOf(t.specs[2]!.message)).not.toBeNull();
    expect(outlineOf(t.specs[2]!.message)).toBe(outlineOf(t.specs[0]!.message));
  });

  it("not sent: the known outline stays, a change goes with the next message", async () => {
    const t = setupWithSibling();
    await chat(t, "F1");
    changeOtherBranch(t);
    await t.send("F2");
    await t.finishRun(failed("not_authenticated"));
    expect(t.finished.at(-1)).toMatchObject({ outcome: "not_sent" });
    await chat(t, "F3");
    expect(outlineOf(t.specs[2]!.message)).toContain(CHANGED);
  });

  it("not sent with the outline, then back to the old plan: the outline goes again, since the session may know the other one (#546)", async () => {
    const t = setupWithSibling();
    await chat(t, "F1");
    const before = { ...t.sessions.at(-1)!.entry };
    changeOtherBranch(t);
    await t.send("F2");
    await t.finishRun(failed("not_authenticated"));
    expect(t.finished.at(-1)).toMatchObject({ outcome: "not_sent" });
    expect(t.sessions.at(-1)!.entry).toEqual({ ...before, outlineFingerprint: undefined });
    t.plan.results.delete(OTHER);
    await chat(t, "F3");
    expect(t.specs[2]!.session).toEqual({ mode: "resume", sessionId: SESSION });
    expect(t.specs[2]!.message).toBe(`${outlineOf(t.specs[0]!.message)}\n\nF3`);
  });

  it("not sent without outline and own result: the entry is not written", async () => {
    const t = setupWithSibling();
    await chat(t, "F1");
    await t.send("F2");
    await t.finishRun(failed("not_authenticated"));
    expect(t.finished.at(-1)).toMatchObject({ outcome: "not_sent" });
    expect(t.sessions).toHaveLength(1);
    await chat(t, "F3");
    expect(t.specs.slice(1).map((spec) => spec.message)).toEqual(["F2", "F3"]);
  });

  it("compacted, then not sent: only the known outline and own result leave the entry, the outline goes again in the same session", async () => {
    const t = setupWithSibling();
    await chat(t, "F1");
    const before = { ...t.sessions.at(-1)!.entry };
    await t.send("F2");
    t.specs[1]!.onCompacted?.();
    await t.finishRun(failed("not_authenticated"));
    expect(t.finished.at(-1)).toMatchObject({ outcome: "not_sent" });
    expect(before.outlineFingerprint).toBeDefined();
    expect(t.sessions).toHaveLength(2);
    expect(t.sessions.at(-1)!.entry).toEqual({ ...before, outlineFingerprint: undefined, resultFingerprint: undefined });
    await chat(t, "F3");
    expect(t.specs[2]!.session).toEqual({ mode: "resume", sessionId: SESSION });
    expect(outlineOf(t.specs[2]!.message)).not.toBeNull();
  });

  it("Send again checks anew: the outline of an incomplete answer goes again in the same session", async () => {
    const t = setupWithSibling();
    await chat(t, "F1");
    changeOtherBranch(t);
    const { messageId } = await chat(t, "F2", failed("network"));
    await t.service.resendMessage(PLAN_ID, NODE, WINDOW, { messageId });
    expect(outlineOf(t.specs[1]!.message)).toContain(CHANGED);
    expect(t.specs[2]!.session).toEqual({ mode: "resume", sessionId: SESSION });
    expect(t.specs[2]!.message).toBe(t.specs[1]!.message);
    await t.finishRun(complete, ["A"], SESSION);
  });

  it("session_unknown: the fallback run has the outline although the first run had none", async () => {
    const t = setupWithSibling();
    await chat(t, "F1");
    await chat(t, "F2");
    await t.send("F3");
    await t.endRunAndWaitForNext(failed("session_unknown"));
    await t.finishRun(complete, ["A"], SESSION);
    expect(t.specs[2]!.message).toBe("F3");
    expect(outlineOf(t.specs[3]!.message)).not.toBeNull();
    expect(withoutOutline(t.specs[3]!.message)).toBe("F3");
    await chat(t, "F4");
    expect(t.specs[4]!.message).toBe("F4");
  });

  it("session_unknown, then the fallback run is aborted: the outline goes again", async () => {
    const t = setupWithSibling();
    await chat(t, "F1");
    await t.send("F2");
    await t.endRunAndWaitForNext(failed("session_unknown"));
    await t.finishRun(aborted, ["A"], SESSION);
    await chat(t, "F3");
    expect(t.specs[3]!.session).toEqual({ mode: "resume", sessionId: SESSION });
    expect(outlineOf(t.specs[3]!.message)).not.toBeNull();
  });

  it("an entry without the field resumes with the outline", async () => {
    const first = setupWithSibling();
    await chat(first, "F1");
    const oldEntry = { ...first.sessions[0]!.entry };
    delete oldEntry.outlineFingerprint;
    const t = setupWithSibling(oldEntry);
    t.plan.chats = first.plan.chats;
    t.files.set(first.sessions[0]!.chatId, [...first.files.values()][0]!);
    await t.send("F2");
    expect(t.specs[0]!.session).toEqual({ mode: "resume", sessionId: SESSION });
    expect(outlineOf(t.specs[0]!.message)).not.toBeNull();
  });
});

describe("ChatService: own result (#546)", () => {
  const OTHER = "01JDQ7Z8M3A6Y2W4X5V7T9R8A2";
  const MARKER = referenceMarker("2", OTHER);
  const complete: AgentRunResult = { outcome: "complete", sessionId: null, resultText: "" };
  const aborted: AgentRunResult = { outcome: "aborted", cause: "aborted_by_planner", sessionId: null };
  const blockOf = (content: string) => `<current-result status="concept, not fixed yet">${content}</current-result>`;
  type Setup = ReturnType<typeof setup>;

  const saveResult = (t: Setup, content: string, nodeId = NODE) =>
    t.plan.results.set(nodeId, [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9R8VA", nodeId, status: "concept", content, createdAt: NOW.toISOString() }]);
  /** The node with the concept "A" and the sibling "2 Betrieb" with a concept. */
  function setupWithResult(sessionEntry?: SessionEntry) {
    const t = setup({ sessionEntry });
    t.plan.nodes.push({ ...node(OTHER, ROOT, "Betrieb"), position: "a1" });
    saveResult(t, "Konzept", OTHER);
    saveResult(t, "A");
    return t;
  }
  const chat = async (t: Setup, text: string, result: AgentRunResult = complete) => {
    await t.send(text);
    await t.finishRun(result, ["A"], SESSION);
  };

  it("the first message: outline, own result, referenced nodes, text; the saved question has only the planner's text", async () => {
    const t = setupWithResult();
    await t.send(`Passt ${MARKER}?`, [OTHER]);
    const { message, context } = t.specs[0]!;
    expect(message).toBe([outlineOf(message), blockOf("A"), referencesOf(message), "Passt #2 (Betrieb)?"].join("\n\n"));
    expect(referencesOf(message)).toContain("<result>Konzept</result>");
    expect(context).not.toContain(">A<");
    expect(t.chatLines()[0]).toMatchObject({ text: `Passt ${MARKER}?` });
  });

  it("changed: same session, unchanged context, the new result once", async () => {
    const t = setupWithResult();
    await chat(t, "F1");
    saveResult(t, "B");
    await chat(t, "F2");
    await chat(t, "F3");
    expect(t.specs[1]).toMatchObject({ session: { mode: "resume", sessionId: SESSION }, context: t.specs[0]!.context, message: `${blockOf("B")}\n\nF2` });
    expect(t.specs[2]).toMatchObject({ session: { mode: "resume", sessionId: SESSION }, message: "F3" });
  });

  it("aborted with the result: sent again; aborted without it: not sent again", async () => {
    const withResult = setupWithResult();
    await chat(withResult, "F1");
    saveResult(withResult, "B");
    await chat(withResult, "F2", aborted);
    await chat(withResult, "F3");
    expect(withResult.specs[2]).toMatchObject({ session: { mode: "resume", sessionId: SESSION }, message: `${blockOf("B")}\n\nF3` });

    const without = setupWithResult();
    await chat(without, "F1");
    await chat(without, "F2", aborted);
    await chat(without, "F3");
    expect(without.specs.slice(1).map((spec) => spec.message)).toEqual(["F2", "F3"]);
  });

  it("not sent with the result, then back to the old one: it goes again, since the session may know the other one", async () => {
    const t = setupWithResult();
    await chat(t, "F1");
    const before = { ...t.sessions.at(-1)!.entry };
    saveResult(t, "B");
    await t.send("F2");
    await t.finishRun(failed("not_authenticated"));
    expect(t.finished.at(-1)).toMatchObject({ outcome: "not_sent" });
    expect(t.specs[1]!.message).toBe(`${blockOf("B")}\n\nF2`);
    expect(t.sessions.at(-1)!.entry).toEqual({ ...before, resultFingerprint: undefined });
    await t.send("F3");
    await t.finishRun(failed("not_authenticated"));
    // Nothing more to forget, so nothing is written again.
    expect(t.sessions).toHaveLength(2);
    saveResult(t, "A");
    await chat(t, "F4");
    expect(t.specs[3]).toMatchObject({ session: { mode: "resume", sessionId: SESSION }, message: `${blockOf("A")}\n\nF4` });
  });

  it.each([
    ["compacted", complete, "complete"],
    ["compacted, then not sent", failed("not_authenticated"), "not_sent"],
  ])("%s: sent again without a change in the same session", async (_label, result, outcome) => {
    const t = setupWithResult();
    await chat(t, "F1");
    await t.send("F2");
    t.specs[1]!.onCompacted?.();
    await t.finishRun(result, outcome === "complete" ? ["A"] : [], outcome === "complete" ? SESSION : null);
    expect(t.finished.at(-1)).toMatchObject({ outcome });
    await chat(t, "F3");
    expect(t.specs[1]!.message).toBe("F2");
    expect(t.specs[2]!.session).toEqual({ mode: "resume", sessionId: SESSION });
    expect(currentResultOf(t.specs[2]!.message)).toBe(blockOf("A"));
  });

  it.each([
    ["complete: known afterwards", complete, null],
    ["aborted: sent once more", aborted, blockOf("A")],
  ])("session_unknown: the fallback run has the result although the first run had none; %s", async (_label, result, next) => {
    const t = setupWithResult();
    await chat(t, "F1");
    await t.send("F2");
    await t.endRunAndWaitForNext(failed("session_unknown"));
    await t.finishRun(result, ["A"], SESSION);
    expect(t.specs[1]!.message).toBe("F2");
    expect(currentResultOf(t.specs[2]!.message)).toBe(blockOf("A"));
    expect(withoutOutline(t.specs[2]!.message)).toBe("F2");
    await chat(t, "F3");
    await chat(t, "F4");
    expect(t.specs[3]!.session).toEqual({ mode: "resume", sessionId: SESSION });
    expect(currentResultOf(t.specs[3]!.message)).toBe(next);
    expect(t.specs[4]!.message).toBe("F4");
  });

  it("an entry without the field resumes with the result", async () => {
    const first = setupWithResult();
    await chat(first, "F1");
    const oldEntry = { ...first.sessions[0]!.entry };
    delete oldEntry.resultFingerprint;
    const t = setupWithResult(oldEntry);
    t.plan.chats = first.plan.chats;
    t.files.set(first.sessions[0]!.chatId, [...first.files.values()][0]!);
    await t.send("F2");
    expect(t.specs[0]).toMatchObject({ session: { mode: "resume", sessionId: SESSION }, message: `${blockOf("A")}\n\nF2` });
  });
});

describe("ChatService: references to other nodes (#534)", () => {
  const OTHER = "01JDQ7Z8M3A6Y2W4X5V7T9R8A2";
  const V1 = "01JDQ7Z8M3A6Y2W4X5V7T9R8VA";
  const MARKER = referenceMarker("2", OTHER);
  const complete: AgentRunResult = { outcome: "complete", sessionId: null, resultText: "" };

  /** A plan with the sibling "2 Betrieb" and its concept. */
  function setupWithReference() {
    const t = setup();
    t.plan.nodes.push({ ...node(OTHER, ROOT, "Betrieb"), position: "a1" });
    t.plan.results.set(OTHER, [{ id: V1, nodeId: OTHER, status: "concept", content: "Konzept", createdAt: NOW.toISOString() }]);
    return t;
  }

  it("stores the referenced node with its current version in the question", async () => {
    const t = setupWithReference();
    await t.send(`Passt ${MARKER}?`, [OTHER]);
    expect(t.chatLines()[0]).toMatchObject({ t: "planner_message", text: `Passt ${MARKER}?`, references: [{ nodeId: OTHER, resultVersionId: V1, title: "Betrieb" }] });
    expect(referencesOf(t.specs[0]!.message)).toContain("<result>Konzept</result>");
    await t.finishRun(complete, ["A"], SESSION);
    // Only "Send again" stores versions with the answer.
    expect(t.chatLines().find((line) => line.t === "ai_start")).not.toHaveProperty("references");
  });

  it.each(["deleted", "moved"])("a referenced node was %s: 409 reference_outdated, nothing saved, no run", async (change) => {
    const t = setupWithReference();
    if (change === "deleted") t.plan.nodes = t.plan.nodes.filter((other) => other.id !== OTHER);
    else t.plan.nodes = t.plan.nodes.map((other) => (other.id === OTHER ? { ...other, position: "Zz" } : other));
    await expect(t.send(`Passt ${MARKER}?`, [OTHER])).rejects.toMatchObject({ code: "reference_outdated" });
    expect(t.files.size).toBe(0);
    expect(t.specs).toEqual([]);
    expect(t.reports).toEqual([]);
    expect(t.service.runningChat(PLAN_ID, NODE)).toBeNull();
    await t.send("F2");
    expect(t.specs).toHaveLength(1);
  });

  it('while "Send again" runs, the changed node is not marked, since the request took the new state (#537)', async () => {
    const t = setupWithReference();
    const outdated = () => t.service.chatView(t.plan, NODE).entries.flatMap((entry) => (entry.kind === "planner" ? entry.outdatedReferences : []));
    await t.send(MARKER, [OTHER]);
    await t.finishRun(failed("timeout"), ["A"], SESSION);
    t.plan.results.set(OTHER, [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9R8V9", nodeId: OTHER, status: "concept", content: "Neu", createdAt: NOW.toISOString() }]);
    // The version of the question is gone in this plan, so it counts as changed.
    expect(outdated()).toEqual([{ nodeId: OTHER, state: "changed", title: "Betrieb" }]);
    await t.service.resendMessage(PLAN_ID, NODE, WINDOW, { messageId: t.chatLines()[0]!.id });
    expect(outdated()).toEqual([]);
    await t.finishRun(complete, ["A"], SESSION);
    expect(outdated()).toEqual([]);
  });

  it("ignores listed ids without a marker, and markers that are not listed", async () => {
    const t = setupWithReference();
    const text = `Passt ${MARKER}?`;
    await t.send(text, [ROOT]);
    expect(t.chatLines()[0]).toEqual({ t: "planner_message", id: expect.any(String), text, at: NOW.toISOString() });
    expect(withoutOutline(t.specs[0]!.message)).toBe(text);
  });

  it("stores what the session knows after a complete, an aborted and a compacted run", async () => {
    const t = setupWithReference();
    const known = () => t.sessions.at(-1)!.entry.knownReferences;
    await t.send(MARKER, [OTHER]);
    await t.finishRun(complete, ["A"], SESSION);
    expect(known()).toEqual({ [OTHER]: { number: "2", fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/) } });

    t.plan.results.set(OTHER, [{ id: V1, nodeId: OTHER, status: "concept", content: "Neu", createdAt: NOW.toISOString() }]);
    await t.send(MARKER, [OTHER]);
    await t.finishRun({ outcome: "aborted", cause: "aborted_by_planner", sessionId: null }, ["A"], SESSION);
    expect(known()).toEqual({ [OTHER]: { number: "2" } });

    await t.send("F3");
    await t.finishRun(complete, ["A"], SESSION);
    expect(known()![OTHER]!.fingerprint).toBeDefined();
    await t.send("F4");
    t.specs.at(-1)!.onCompacted?.();
    await t.finishRun(complete, ["A"], SESSION);
    expect(known()).toEqual({ [OTHER]: { number: "2" } });
  });

  it("compacted, then not sent: the content is unknown, the number stays", async () => {
    const t = setupWithReference();
    await t.send(MARKER, [OTHER]);
    await t.finishRun(complete, ["A"], SESSION);
    await t.send("F2");
    t.specs.at(-1)!.onCompacted?.();
    await t.finishRun(failed("not_authenticated"));
    expect(t.finished.at(-1)).toMatchObject({ outcome: "not_sent" });
    expect(t.sessions.at(-1)!.entry.knownReferences).toEqual({ [OTHER]: { number: "2" } });
  });

  it("the preview while a request runs: the references as after its complete end", async () => {
    const t = setupWithReference();
    const preview = async () => (await t.service.previewContext(PLAN_ID, NODE)).references;
    expect(await preview()).toBeNull();
    await t.send(MARKER, [OTHER]);
    expect(await preview()).toBeNull();
    // Another context: the next message starts a new session, which gets the state of the reference.
    t.plan.nodes = t.plan.nodes.map((other) => (other.id === NODE ? { ...other, objective: "Neu" } : other));
    expect(await preview()).toContain("<result>Konzept</result>");
    await t.finishRun(complete, ["A"], SESSION);
    expect(await preview()).toBe(referencesOf(t.specs[0]!.message));
  });
});

describe("ChatService.resendMessage (TechSpec 2.7 \"Erneut senden\", task #116)", () => {
  const resend = (t: ReturnType<typeof setup>, messageId: string) => t.service.resendMessage(PLAN_ID, NODE, WINDOW, { messageId });
  const withoutAt = (lines: ChatEventLine[]) => lines.map(({ at: _at, ...rest }) => rest);
  const complete: AgentRunResult = { outcome: "complete", sessionId: null, resultText: "" };

  /** A question that ended `not_sent` (not_authenticated without a text part). */
  async function notSentQuestion() {
    const t = setup();
    const { messageId } = await t.send("Welche Modelle?");
    await t.finishRun(failed("not_authenticated"));
    return { t, questionId: messageId };
  }

  /**
   * After a complete exchange F1/A1 a question whose answer ended `incomplete` (network after two parts) with a known
   * session (TechSpec 2.8: a question without earlier messages always starts a new session).
   */
  async function incompleteAnswer() {
    const t = setup();
    await t.send("F1");
    await t.finishRun(complete, ["A1"], SESSION);
    const { messageId } = await t.send("Welche Modelle?");
    await t.finishRun(failed("network"), ["Teil 1 ", "Teil 2"], SESSION);
    const answerId = t.chatLines().filter((line) => line.t === "ai_start").at(-1)!.id;
    return { t, questionId: messageId, answerId };
  }

  it("409 not_resendable when the latest entry is a complete answer, another question, or the id is unknown; no run, nothing written", async () => {
    const t = setup();
    const first = await t.send("F1");
    await t.finishRun(failed("network"), ["halb"], SESSION);
    const second = await t.send("F2");
    await t.finishRun(complete, ["ganz"], SESSION);
    const lines = structuredClone(t.chatLines());
    for (const messageId of [second.messageId, first.messageId, "01JDQ7Z8M3A6Y2W4X5V7T9R8ZZ"]) {
      await expect(resend(t, messageId)).rejects.toMatchObject({ code: "not_resendable" });
    }
    expect(t.specs).toHaveLength(2);
    expect(t.chatLines()).toEqual(lines);
    expect(t.coordinator.running).toBeNull();
  });

  it("409 not_resendable for a node without chat", async () => {
    const t = setup();
    await expect(resend(t, "01JDQ7Z8M3A6Y2W4X5V7T9R8ZZ")).rejects.toMatchObject({ code: "not_resendable" });
    expect(t.specs).toHaveLength(0);
  });

  it("not_sent → nothing appended before the run; the same question on stdin; planner_status sent before ai_start, no copy", async () => {
    const { t, questionId } = await notSentQuestion();
    const before = structuredClone(t.chatLines());
    const sent = await resend(t, questionId);
    expect(sent.messageId).toBe(questionId);
    expect(t.chatLines()).toEqual(before);
    expect(t.specs.at(-1)).toMatchObject({ session: { mode: "new" } });
    expect(withoutOutline(t.specs.at(-1)!.message)).toBe("Welche Modelle?");

    await t.finishRun(complete, ["Antwort"], SESSION);
    const answerId = t.chatLines().at(-1)!.id;
    expect(withoutAt(t.chatLines().slice(before.length))).toEqual([
      { t: "planner_status", id: questionId, status: "sent" },
      { t: "ai_start", id: answerId, replyTo: questionId, sessionRebuilt: false },
      { t: "ai_text", id: answerId, text: "Antwort" },
      { t: "ai_end", id: answerId, status: "complete" },
    ]);
    expect(t.chatLines().filter((line) => line.t === "planner_message")).toHaveLength(1);
    expect(t.finished.at(-1)).toMatchObject({ outcome: "complete", saved: true });
  });

  it.each(["not_authenticated", "agent_not_found"] as const)("not_sent → fails again with %s without a text part: a new planner_status not_sent with the cause, no session entry", async (cause) => {
    const { t, questionId } = await notSentQuestion();
    const before = t.chatLines().length;
    await resend(t, questionId);
    await t.finishRun(failed(cause));
    expect(withoutAt(t.chatLines().slice(before))).toEqual([{ t: "planner_status", id: questionId, status: "not_sent", cause }]);
    expect(t.sessions).toEqual([]);
    expect(t.finished.at(-1)).toMatchObject({ outcome: "not_sent", cause });
  });

  it("not_sent → network before the first text part: the question is sent, its answer incomplete without text", async () => {
    const { t, questionId } = await notSentQuestion();
    const before = t.chatLines().length;
    await resend(t, questionId);
    await t.finishRun(failed("network"));
    const answerId = t.chatLines().at(-1)!.id;
    expect(withoutAt(t.chatLines().slice(before))).toEqual([
      { t: "planner_status", id: questionId, status: "sent" },
      { t: "ai_start", id: answerId, replyTo: questionId, sessionRebuilt: false },
      { t: "ai_end", id: answerId, status: "incomplete", cause: "network" },
    ]);
  });

  it("DER-47-02: incomplete → a further answer with the same replyTo below it; the incomplete answer stays unchanged", async () => {
    const { t, questionId, answerId } = await incompleteAnswer();
    const before = structuredClone(t.chatLines());
    await resend(t, questionId);
    expect(t.chatLines()).toEqual(before);
    await t.finishRun(complete, ["Neu"], SESSION);
    expect(t.chatLines().slice(0, before.length)).toEqual(before);
    const newAnswerId = t.chatLines().at(-1)!.id;
    expect(newAnswerId).not.toBe(answerId);
    expect(withoutAt(t.chatLines().slice(before.length))).toEqual([
      { t: "ai_start", id: newAnswerId, replyTo: questionId, sessionRebuilt: false },
      { t: "ai_text", id: newAnswerId, text: "Neu" },
      { t: "ai_end", id: newAnswerId, status: "complete" },
    ]);
    expect(t.service.chatView(t.plan, NODE).entries.map((entry) => [entry.id, entry.kind === "ai" ? entry.status : "question"])).toEqual([
      [expect.any(String), "question"],
      [expect.any(String), "complete"],
      [questionId, "question"],
      [answerId, "incomplete"],
      [newAnswerId, "complete"],
    ]);
  });

  it("DER-48-03: incomplete with a matching session entry → resume of the session, the same question on stdin, no MSG-008; then an entry with the new answer", async () => {
    const { t, questionId, answerId } = await incompleteAnswer();
    expect(t.sessions.at(-1)!.entry).toMatchObject({ sessionId: SESSION, knownThroughMessageId: answerId });
    await resend(t, questionId);
    expect(t.specs.at(-1)).toMatchObject({ message: "Welche Modelle?", session: { mode: "resume", sessionId: SESSION } });
    await t.finishRun(complete, ["Neu"], SESSION);
    const newAnswerId = t.chatLines().at(-1)!.id;
    expect(t.chatLines().find((line) => line.t === "ai_start" && line.id === newAnswerId)).toMatchObject({ sessionRebuilt: false });
    expect(t.sessions.at(-1)!.entry).toMatchObject({ sessionId: SESSION, knownThroughMessageId: newAnswerId });
    expect(t.reports.filter((report) => report.kind === "ai_session_rebuilt")).toEqual([]);
  });

  it("incomplete without a matching session entry → new session whose history ends before the resent question", async () => {
    const t = setup();
    await t.send("F1");
    await t.finishRun(complete, ["A1"], SESSION);
    const { messageId } = await t.send("F2");
    await t.finishRun(failed("usage_limit"), [], null);
    await resend(t, messageId);
    const spec = t.specs.at(-1)!;
    expect(spec).toMatchObject({ session: { mode: "new" } });
    expect(withoutOutline(spec.message)).toBe("F2");
    expect(spec.context).toContain(">F1</message>");
    expect(spec.context).not.toContain(">F2</message>");
    await t.finishRun(complete, ["A2"]);
  });

  it("incomplete → fails with not_authenticated without a text part: nothing appended, outcome not_sent, session entry unchanged", async () => {
    const { t, questionId } = await incompleteAnswer();
    const before = structuredClone(t.chatLines());
    const sessions = t.sessions.length;
    await resend(t, questionId);
    await t.finishRun(failed("not_authenticated"));
    expect(t.chatLines()).toEqual(before);
    expect(t.sessions).toHaveLength(sessions);
    expect(t.finished.at(-1)).toMatchObject({ outcome: "not_sent", cause: "not_authenticated" });
  });

  it.each(["usage_limit", "provider_error", "network"] as const)("incomplete → fails again with %s: a further incomplete answer with the cause", async (cause) => {
    const { t, questionId } = await incompleteAnswer();
    const before = t.chatLines().length;
    await resend(t, questionId);
    await t.finishRun(failed(cause));
    const newAnswerId = t.chatLines().at(-1)!.id;
    expect(withoutAt(t.chatLines().slice(before))).toEqual([
      { t: "ai_start", id: newAnswerId, replyTo: questionId, sessionRebuilt: false },
      { t: "ai_end", id: newAnswerId, status: "incomplete", cause },
    ]);
    expect(t.finished.at(-1)).toMatchObject({ outcome: "incomplete", cause });
  });
});

describe("ChatService.previewContext (TechSpec 2.8, REQ-036)", () => {
  it("shows the outline and whether it goes with the next message; looking at it does not count as sending (#527)", async () => {
    const t = setup();
    const outline = async () => (await t.service.previewContext(PLAN_ID, NODE)).outline;
    const first = await outline();
    expect(first.sent).toBe(true);
    expect(await outline()).toEqual(first);
    expect(t.sessions).toEqual([]);
    await t.send("F1");
    expect(outlineOf(t.specs[0]!.message)).toBe(first.text);
    await t.finishRun({ outcome: "complete", sessionId: SESSION, resultText: "A1" }, ["A1"], SESSION);
    expect(await outline()).toEqual({ text: first.text, sent: false });

    // The first concept of a child changes only the outline.
    const child = "01JDQ7Z8M3A6Y2W4X5V7T9R8A2";
    t.plan.nodes.push(node(child, NODE, "Chunking"));
    await t.send("F2");
    await t.finishRun({ outcome: "complete", sessionId: SESSION, resultText: "A2" }, ["A2"], SESSION);
    t.plan.results.set(child, [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9R8VA", nodeId: child, status: "concept", content: "Konzept", createdAt: NOW.toISOString() }]);
    expect(await t.service.previewContext(PLAN_ID, NODE)).toMatchObject({
      sessionMode: "resume",
      outline: { sent: true, text: expect.stringContaining('title="Chunking" status="concept, not fixed yet"') },
    });
  });

  it("while a request of the node runs: the outline as after its complete end; a plan change meanwhile is sent (#527)", async () => {
    const child = "01JDQ7Z8M3A6Y2W4X5V7T9R8A2";
    const t = setup();
    t.plan.nodes.push(node(child, NODE, "Chunking"));
    const concept = (nodeId: string, content: string) =>
      t.plan.results.set(nodeId, [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9R8VA", nodeId, status: "concept", content, createdAt: NOW.toISOString() }]);
    concept(ROOT, "Altes Konzept");
    const sent = async () => (await t.service.previewContext(PLAN_ID, NODE)).outline.sent;
    const complete: AgentRunResult = { outcome: "complete", sessionId: SESSION, resultText: "" };
    await t.send("F1");
    expect(await sent()).toBe(false);
    await t.finishRun(complete, ["A1"], SESSION);
    expect(await sent()).toBe(false);

    await t.send("F2");
    expect(await sent()).toBe(false);
    // The first concept of a child changes only the outline.
    concept(child, "Konzept");
    expect(await sent()).toBe(true);
    await t.finishRun(complete, ["A2"], SESSION);
    expect(await sent()).toBe(true);

    // After a compaction, and after a change of the context (a new session), the outline goes again.
    await t.send("F3");
    expect(await sent()).toBe(false);
    t.specs.at(-1)!.onCompacted?.();
    expect(await sent()).toBe(true);
    await t.finishRun(complete, ["A3"], SESSION);
    expect(await sent()).toBe(true);
    await t.send("F4");
    expect(await sent()).toBe(false);
    // The result text of an ancestor with the same status is only in the context, not in the outline.
    concept(ROOT, "Neues Konzept");
    expect(await sent()).toBe(true);
    await t.finishRun(complete, ["A4"], SESSION);
    expect(await sent()).toBe(true);
  });

  it("shows the own result and whether it goes with the next message; looking at it does not count as sending (#546)", async () => {
    const t = setup();
    const currentResult = async () => (await t.service.previewContext(PLAN_ID, NODE)).currentResult;
    const empty = { text: '<current-result status="no result yet"></current-result>', sent: true };
    expect(await currentResult()).toEqual(empty);
    expect(await currentResult()).toEqual(empty);
    await t.send("F1");
    await t.finishRun({ outcome: "complete", sessionId: SESSION, resultText: "A1" }, ["A1"], SESSION);
    expect(await currentResult()).toEqual({ ...empty, sent: false });

    t.plan.results.set(NODE, [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9R8VB", nodeId: NODE, status: "concept", content: "Konzept", createdAt: NOW.toISOString() }]);
    expect(await currentResult()).toEqual({ text: '<current-result status="concept, not fixed yet">Konzept</current-result>', sent: true });
  });

  it("while a request of the node runs: the own result as after its complete end; a change meanwhile is sent (#546)", async () => {
    const t = setup();
    const save = (nodeId: string, content: string) =>
      t.plan.results.set(nodeId, [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9R8VB", nodeId, status: "concept", content, createdAt: NOW.toISOString() }]);
    const sent = async () => (await t.service.previewContext(PLAN_ID, NODE)).currentResult.sent;
    const complete: AgentRunResult = { outcome: "complete", sessionId: SESSION, resultText: "" };
    await t.send("F1");
    expect(await sent()).toBe(false);
    await t.finishRun(complete, ["A1"], SESSION);
    expect(await sent()).toBe(false);

    await t.send("F2");
    expect(await sent()).toBe(false);
    save(NODE, "A");
    expect(await sent()).toBe(true);
    await t.finishRun(complete, ["A2"], SESSION);
    expect(await sent()).toBe(true);

    await t.send("F3");
    expect(await sent()).toBe(false);
    t.specs.at(-1)!.onCompacted?.();
    expect(await sent()).toBe(true);
    await t.finishRun(complete, ["A3"], SESSION);
    expect(await sent()).toBe(true);
    await t.send("F4");
    expect(await sent()).toBe(false);
    // A changed context starts a new session.
    save(ROOT, "Neues Konzept");
    expect(await sent()).toBe(true);
    await t.finishRun(complete, ["A4"], SESSION);
    expect(await sent()).toBe(true);
  });

  it("without messages: the context of a new session without history, byte-equal to the context of the next message", async () => {
    const t = setup();
    const preview = await t.service.previewContext(PLAN_ID, NODE);
    expect(preview).toMatchObject({ sessionMode: "new", includesHistory: false });
    await t.send();
    expect(t.specs[0]!.context).toBe(preview.text);
  });

  it("after a run with a known session: resume with the history the session started with, as the next message gets it", async () => {
    const t = setup();
    await t.send("F1");
    await t.finishRun({ outcome: "complete", sessionId: SESSION, resultText: "A1" }, ["A1"], SESSION);
    const t2 = setup({ sessionEntry: t.sessions[0]!.entry });
    t2.plan.chats = t.plan.chats;
    t2.files.set(t.sessions[0]!.chatId, [...t.files.values()][0]!);
    const preview = await t2.service.previewContext(PLAN_ID, NODE);
    expect(preview).toMatchObject({ sessionMode: "resume", includesHistory: false });
    await t2.send("F2");
    expect(t2.specs[0]).toMatchObject({ session: { mode: "resume", sessionId: SESSION } });
    expect(t2.specs[0]!.context).toBe(preview.text);
  });

  it("without a session entry but with earlier messages: a new session with the whole chat as history, as the next message gets it", async () => {
    const t = setup();
    await t.send("F1");
    await t.finishRun({ outcome: "complete", sessionId: SESSION, resultText: "A1" }, ["A1"], SESSION);
    const t2 = setup();
    t2.plan.chats = t.plan.chats;
    t2.files.set(t.sessions[0]!.chatId, [...t.files.values()][0]!);
    const preview = await t2.service.previewContext(PLAN_ID, NODE);
    expect(preview).toMatchObject({ sessionMode: "new", includesHistory: true });
    expect(preview.text).toContain("<previous-conversation>");
    await t2.send("F2");
    expect(t2.specs[0]!.context).toBe(preview.text);
  });

  it("is built anew from the saved plan on every call: a changed objective shows at once (AC-REQ-036-02)", async () => {
    const t = setup();
    expect((await t.service.previewContext(PLAN_ID, NODE)).text).toContain("<objective>objective of Retrieval</objective>");
    t.plan.nodes[1] = { ...t.plan.nodes[1]!, objective: "Changed objective" };
    expect((await t.service.previewContext(PLAN_ID, NODE)).text).toContain("<objective>Changed objective</objective>");
  });

  it("an unknown node is NodeNotFoundError (404 node_not_found)", async () => {
    const t = setup();
    await expect(t.service.previewContext(PLAN_ID, "01JDQ7Z8M3A6Y2W4X5V7T9R8ZZ")).rejects.toMatchObject({ code: "node_not_found" });
  });
});

describe("ChatService proposed change of the result (#547)", () => {
  const VERSION = "01JDQ7Z8M3A6Y2W4X5V7T9R8V1";
  const withResult = () => {
    const t = setup();
    t.plan.results.set(NODE, [{ id: VERSION, nodeId: NODE, status: "concept", content: "Cost: 40", createdAt: NOW.toISOString() }]);
    const propose = () => t.ramifoldTools.call(t.specs.at(-1)!.mcpAccess.token, "propose_result_change", { edits: [{ oldText: "40", newText: "50" }] });
    return { ...t, propose };
  };

  it("knows the text of the result for the AI, also when it does not go with the message again", async () => {
    const t = withResult();
    await t.send("F1");
    expect(currentResultOf(t.specs[0]!.message)).toContain("Cost: 40");
    await t.finishRun({ outcome: "complete", sessionId: SESSION, resultText: "A1" }, ["A1"], SESSION);
    await t.send("F2");
    expect(currentResultOf(t.specs[1]!.message)).toBeNull();
    expect(await t.propose()).toMatchObject({ isError: false });
    await t.finishRun({ outcome: "complete", sessionId: SESSION, resultText: "A2" }, ["A2"], SESSION);
    const lines = t.chatLines().slice(-2);
    const answerId = (lines[0] as { id: string }).id;
    expect(lines).toEqual([
      { t: "ai_end", id: answerId, status: "complete", at: NOW.toISOString() },
      { t: "result_change", id: expect.any(String), answerId, mode: "review", baseVersionId: VERSION, content: "Cost: 50", at: NOW.toISOString() },
    ]);
  });

  it.each<[string, AgentRunResult]>([
    ["aborted", { outcome: "aborted", cause: "aborted_by_planner", sessionId: null }],
    ["incomplete", failed("network")],
    ["not sent", failed("not_authenticated")],
  ])("AC-17: an answer that is %s proposes nothing", async (_label, result) => {
    const t = withResult();
    await t.send();
    expect(await t.propose()).toMatchObject({ isError: false });
    await t.finishRun(result);
    expect(t.chatLines().filter((line) => line.t === "result_change")).toEqual([]);
  });
});

describe("ChatService questions of the AI (#558)", () => {
  const option = (label: string, recommended: boolean) => ({ label, description: "Why.", recommended });
  const asked = { question: "Where?", options: [option("Camp", true), option("Tent", false)] };
  const ask = (t: ReturnType<typeof setup>) => t.ramifoldTools.call(t.specs.at(-1)!.mcpAccess.token, "ask_questions", { questions: [asked] });

  it.each([["with", ["One question."]], ["without", []]])("go directly before ai_end, a proposed change after it, %s a text", async (_label, parts) => {
    const t = setup();
    await t.send();
    await t.ramifoldTools.call(t.specs[0]!.mcpAccess.token, "propose_result_change", { content: "New" });
    expect(await ask(t)).toMatchObject({ isError: false });
    await t.finishRun({ outcome: "complete", sessionId: SESSION, resultText: "" }, parts);
    const lines = t.chatLines();
    expect(lines.map((line) => line.t)).toEqual(["planner_message", "ai_start", ...parts.map(() => "ai_text"), "questions", "ai_end", "result_change"]);
    const answerId = lines.find((line) => line.t === "ai_end")!.id;
    expect(lines.at(-3)).toEqual({ t: "questions", id: expect.any(String), answerId, questions: [{ ...asked, multiSelect: false }], at: NOW.toISOString() });
  });

  it.each<[string, AgentRunResult]>([
    ["aborted", { outcome: "aborted", cause: "aborted_by_planner", sessionId: null }],
    ["incomplete", failed("network")],
    ["not sent", failed("not_authenticated")],
  ])("AC-11: an answer that is %s has none", async (_label, result) => {
    const t = setup();
    await t.send();
    await ask(t);
    await t.finishRun(result);
    expect(t.chatLines().filter((line) => line.t === "questions")).toEqual([]);
  });
});
