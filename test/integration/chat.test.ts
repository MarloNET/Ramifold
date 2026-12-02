import fsp from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths, type AreaPaths } from "../../src/server/area/area-paths";
import { AreaStore } from "../../src/server/area/area-store";
import type { ChatEventLine } from "../../src/server/area/file-schemas";
import { writeSeedArea, writeSeedPlan, type SeedChat } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { errnoError } from "../helpers/fault-fs";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";
import { startRamifold } from "../helpers/ramifold-process";

// Sending a chat message against the simulated Claude Code (TechSpec 2.6, 2.7, 2.8, 2.14; task #109): AC-REQ-017-01,
// AC-REQ-017-02, DER-42-05, DER-42-07 (mapping ELOOP → 500 save_failed) and the orderly shutdown during a run;
// AC-REQ-022-02 (source instruction and web tools per request, task #99); live parts `ai_chunk` only to the requesting
// window and the collected writing of `ai_text` (REQ-020, REQ-054, task #113).

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R9P1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R9A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R9A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R9A2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9R9A3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9R9A4",
  n23: "01JDQ7Z8M3A6Y2W4X5V7T9R9A5",
};
const QUESTION = "Welche Embedding-Modelle kommen in Frage?";

let projectFolder: string;
let paths: AreaPaths;
let recordDir: string;
let t: TestApp | undefined;

async function seed(chats: SeedChat[] = []): Promise<void> {
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding-Modell", objective: "Welches Embedding-Modell nutzen wir?" },
      { id: ID.n23, parentId: ID.n2, title: "Reranking" },
    ],
    chats,
  });
}

beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-chat-")));
  paths = areaPaths(projectFolder);
  recordDir = path.join(projectFolder, "record");
  await writeSeedArea(projectFolder);
  await fsp.mkdir(paths.localTmp, { recursive: true });
  await fsp.writeFile(paths.consentJson, JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
  vi.stubEnv("RAMIFOLD_FAKE_RECORD_DIR", recordDir);
  vi.stubEnv("RAMIFOLD_FAKE_SCENARIO_FILE", "");
  vi.stubEnv("RAMIFOLD_FAKE_SCENARIO", "demo");
});

afterEach(async () => {
  await t?.close();
  t = undefined;
  vi.unstubAllEnvs();
  await fsp.rm(projectFolder, { recursive: true, force: true });
});

type SseEvent = { name: string; data: Record<string, unknown> };
type Window = { windowId: string; events: SseEvent[]; close(): void };

/** A real SSE connection to GET /api/events; resolves after `connected`. */
function openWindow(port: number): Promise<Window> {
  return new Promise((resolve, reject) => {
    const events: SseEvent[] = [];
    const req = http.get({ host: "127.0.0.1", port, path: "/api/events" }, (res) => {
      let buffer = "";
      res.setEncoding("utf8").on("data", (chunk: string) => {
        buffer += chunk;
        let end;
        while ((end = buffer.indexOf("\n\n")) !== -1) {
          const block = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          const name = /^event: (.*)$/m.exec(block)?.[1];
          const data = /^data: (.*)$/m.exec(block)?.[1];
          if (name === undefined || data === undefined) continue;
          const event = { name, data: JSON.parse(data) as Record<string, unknown> };
          events.push(event);
          if (name === "connected") resolve({ windowId: event.data.windowId as string, events, close: () => req.destroy() });
        }
      });
    });
    req.on("error", reject);
  });
}

/** A request with the headers of the window, over the network to `port` (TechSpec 2.0). */
async function request(port: number, windowId: string, method: "GET" | "POST", url: string, body?: unknown) {
  const response = await fetch(`http://127.0.0.1:${port}${url}`, {
    method,
    headers: {
      "x-ramifold-instance": instanceIdOf(port),
      "x-ramifold-window": windowId,
      ...(method === "POST" ? { "content-type": "application/json", "x-ramifold-request-id": crypto.randomUUID() } : {}),
    },
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

const instanceIds = new Map<number, string>();
const instanceIdOf = (port: number) => instanceIds.get(port) ?? TEST_INSTANCE_ID;

const sendMessage = (port: number, windowId: string, nodeId: string, text: string) =>
  request(port, windowId, "POST", `/api/plans/${PLAN_ID}/nodes/${nodeId}/chat/messages`, { text });
const openNode = (port: number, windowId: string, nodeId: string) => request(port, windowId, "GET", `/api/plans/${PLAN_ID}/nodes/${nodeId}`);

async function finishedEvent(events: SseEvent[], requestId: unknown, timeout = 15_000) {
  let found: SseEvent | undefined;
  await vi.waitFor(
    () => {
      found = events.find((event) => event.name === "ai_request_finished" && event.data.requestId === requestId);
      expect(found).toBeDefined();
    },
    { timeout, interval: 20 },
  );
  return found!.data;
}

type Settings = { permissions: { allow: string[]; deny: string[] } };

async function records(): Promise<Array<{ args: string[]; stdin: string; context: string; settings: Settings; resumeId: string | null }>> {
  const names = await fsp.readdir(recordDir).catch(() => [] as string[]);
  const runs = names.filter((name) => /^\d+\.json$/.test(name)).sort((a, b) => parseInt(a) - parseInt(b));
  return Promise.all(runs.map(async (name) => JSON.parse(await fsp.readFile(path.join(recordDir, name), "utf8"))));
}

async function chatFileLines(name: string): Promise<Array<Record<string, unknown>>> {
  const text = await fsp.readFile(path.join(paths.planDir(PLAN_ID), "chats", name), "utf8");
  return text.split("\n").filter(Boolean).map((line) => JSON.parse(line) as Record<string, unknown>);
}

async function errorLogEntries(): Promise<Array<Record<string, unknown>>> {
  const text = await fsp.readFile(paths.errorsLog, "utf8").catch(() => "");
  return text.split("\n").filter(Boolean).map((line) => JSON.parse(line) as Record<string, unknown>);
}

describe("POST …/chat/messages (TechSpec 2.7)", () => {
  it("AC-REQ-017-01: the message appears in the chat of 2.2, the agent gets it with the context of 2.2, its answer appears in the chat of 2.2", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t.port);

    const sent = await sendMessage(t.port, window.windowId, ID.n22, QUESTION);
    expect(sent.status).toBe(202);
    const { requestId, messageId } = sent.body;
    expect(await finishedEvent(window.events, requestId)).toMatchObject({ outcome: "complete", cause: null, saved: true, nodeId: ID.n22 });

    const [run] = await records();
    expect(run!.stdin).toBe(QUESTION);
    expect(run!.context).toContain('<current-node number="2.2" title="Embedding-Modell">');
    expect(run!.context).toContain('<sibling number="2.1" title="Chunking">');
    expect(run!.context).not.toContain("<previous-conversation>");

    const { body } = await openNode(t.port, window.windowId, ID.n22);
    const entries = (body.chat as { entries: Array<Record<string, unknown>> }).entries;
    expect(entries).toEqual([
      expect.objectContaining({ kind: "planner", id: messageId, text: QUESTION, status: "sent" }),
      expect.objectContaining({ kind: "ai", replyTo: messageId, status: "complete", derived: false }),
    ]);
    expect(entries[1]!.text).not.toBe("");
    // Other nodes keep their chats (REQ-034): 2.1 has none.
    expect(((await openNode(t.port, window.windowId, ID.n21)).body.chat as { entries: unknown[] }).entries).toEqual([]);

    // The session entry makes the next message resume the session (TechSpec 2.8).
    const second = await sendMessage(t.port, window.windowId, ID.n22, "Nur Open Source, bitte.");
    await finishedEvent(window.events, second.body.requestId);
    const runs = await records();
    expect(runs[1]!.resumeId).not.toBeNull();
    const sessions = JSON.parse(await fsp.readFile(paths.sessionsJson, "utf8")) as { sessions: Record<string, { knownThroughMessageId: string }> };
    const answers = (((await openNode(t.port, window.windowId, ID.n22)).body.chat as { entries: Array<{ kind: string; id: string }> }).entries).filter((e) => e.kind === "ai");
    expect(Object.values(sessions.sessions)[0]!.knownThroughMessageId).toBe(answers.at(-1)!.id);
    window.close();
  });

  it("AC-REQ-022-02: every message reaches the agent with the source instruction in the context and web search and web fetch allowed", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t.port);

    // The first message starts a new session, the second resumes it (TechSpec 2.8); both must carry the rule and the tools.
    for (const text of [QUESTION, "Nenne bitte die Quellen."]) {
      const sent = await sendMessage(t.port, window.windowId, ID.n22, text);
      expect(sent.status).toBe(202);
      expect(await finishedEvent(window.events, sent.body.requestId)).toMatchObject({ outcome: "complete" });
    }

    const runs = await records();
    expect(runs).toHaveLength(2);
    expect(runs[1]!.resumeId).not.toBeNull();
    for (const run of runs) {
      expect(run.context).toContain("- When you report research results, name each source with its URL.");
      for (const option of ["--tools", "--allowedTools"]) {
        expect(run.args[run.args.indexOf(option) + 1]!.split(",")).toEqual(expect.arrayContaining(["WebSearch", "WebFetch"]));
      }
      expect(run.args[run.args.indexOf("--permission-mode") + 1]).toBe("dontAsk");
      expect(run.settings.permissions.allow).toEqual(expect.arrayContaining(["WebSearch", "WebFetch"]));
      expect(run.settings.permissions.deny.filter((rule) => /^Web(Search|Fetch)/.test(rule))).toEqual([]);
    }
    window.close();
  });

  it("AC-REQ-017-02: an empty message or one of spaces only is 422 {field: text, rule: required}; nothing is saved or sent", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t.port);
    for (const text of ["", "  \n "]) {
      const rejected = await sendMessage(t.port, window.windowId, ID.n22, text);
      expect(rejected).toEqual({ status: 422, body: { error: { code: "validation_failed", details: { fields: [{ field: "text", rule: "required" }] } } } });
    }
    await expect(fsp.access(path.join(paths.planDir(PLAN_ID), "chats"))).rejects.toMatchObject({ code: "ENOENT" });
    expect(await records()).toEqual([]);
    window.close();
  });

  it("DER-42-05: with two chat files for a node the one with the earliest createdAt applies for reading and appending; the other stays byte for byte", async () => {
    const older = "01JDQ7Z8M3A6Y2W4X5V7T9R9CZ";
    const newer = "01JDQ7Z8M3A6Y2W4X5V7T9R9C1";
    const q = (id: string, text: string) => ({ t: "planner_message", id, text, at: "2026-11-20T09:00:00.000Z" });
    await seed([
      { id: older, nodeId: ID.n22, createdAt: "2026-11-20T08:00:00.000Z", events: [q("01JDQ7Z8M3A6Y2W4X5V7T9R9Q1", "older chat")] },
      { id: newer, nodeId: ID.n22, createdAt: "2026-11-21T08:00:00.000Z", events: [q("01JDQ7Z8M3A6Y2W4X5V7T9R9Q2", "newer chat")] },
    ]);
    const newerFile = path.join(paths.planDir(PLAN_ID), "chats", `${newer}.jsonl`);
    const newerBefore = await fsp.readFile(newerFile);
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t.port);

    const opened = await openNode(t.port, window.windowId, ID.n22);
    expect(opened.status).toBe(200);
    expect((opened.body.chat as { chatId: string }).chatId).toBe(older);

    const sent = await sendMessage(t.port, window.windowId, ID.n22, QUESTION);
    await finishedEvent(window.events, sent.body.requestId);
    // The answer of `demo` (5 parts in 1.5 s) is written in one or more ai_text lines (TechSpec 2.7, at most 1 s apart).
    const types = (await chatFileLines(`${older}.jsonl`)).map((line) => line.t);
    expect(types.slice(0, 4)).toEqual(["chat", "planner_message", "planner_message", "ai_start"]);
    expect(types.slice(4, -1).every((type) => type === "ai_text") && types.length > 5).toBe(true);
    expect(types.at(-1)).toBe("ai_end");
    expect(await fsp.readFile(newerFile)).toEqual(newerBefore);
    const entries = ((await openNode(t.port, window.windowId, ID.n22)).body.chat as { entries: Array<{ kind: string; text: string }> }).entries;
    expect(entries.filter((e) => e.kind === "planner").map((e) => e.text)).toEqual(["older chat", QUESTION]);
    window.close();
  });

  it("DER-42-07: ELOOP when appending (injected after the stamp check) is 500 save_failed with file_system_error; no run, one save_failed entry", async () => {
    await seed([
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R9C2", nodeId: ID.n22, createdAt: "2026-11-20T08:00:00.000Z", events: [] },
    ]);
    class LinkedChatStore extends AreaStore {
      override async appendChat(): Promise<void> {
        throw errnoError("ELOOP");
      }
    }
    t = await startTestApp({ projectFolder, areaStore: new LinkedChatStore(paths) });
    const window = await openWindow(t.port);
    const before = await checksums(path.join(paths.planDir(PLAN_ID), "chats"));
    const rejected = await sendMessage(t.port, window.windowId, ID.n22, QUESTION);
    expect(rejected).toEqual({ status: 500, body: { error: { code: "save_failed", details: { cause: "file_system_error" } } } });
    expect(await records()).toEqual([]);
    expect(t.aiRequestCoordinator.running).toBeNull();
    expect(await checksums(path.join(paths.planDir(PLAN_ID), "chats"))).toEqual(before);
    expect(await errorLogEntries()).toEqual([
      expect.objectContaining({ kind: "save_failed", cause: "file_system_error", planId: PLAN_ID, nodeId: ID.n22, nodeNumber: "2.2", detail: "ELOOP" }),
    ]);
    window.close();
  });
});

describe("live parts of the answer (TechSpec 2.0, 2.7; REQ-020, REQ-054, CC-07)", () => {
  it("parts_5x2s: every delivered part comes as its own ai_chunk in delivery order, only to the requesting window; the file has the part ≤ 1 s later; GET shows the running answer without text", async () => {
    vi.stubEnv("RAMIFOLD_FAKE_SCENARIO", "parts_5x2s");
    await seed();
    t = await startTestApp({ projectFolder });
    const a = await openWindow(t.port);
    const b = await openWindow(t.port);
    const chunksOf = (window: Window) => window.events.filter((event) => event.name === "ai_chunk").map((event) => event.data);

    const sent = await sendMessage(t.port, a.windowId, ID.n22, QUESTION);
    expect(sent.status).toBe(202);
    const { requestId } = sent.body;
    await vi.waitFor(() => expect(chunksOf(a)).toHaveLength(1), { timeout: 5000, interval: 20 });
    const first = chunksOf(a)[0]!;
    expect(first).toMatchObject({ requestId, seq: 1, saved: true });
    // At most 1 s after the part, it is in the chat file (TechSpec 2.7); the next part comes only 2 s later.
    await new Promise((resolve) => setTimeout(resolve, 1200));
    expect(chunksOf(a)).toHaveLength(1);
    const chatFile = (await fsp.readdir(path.join(paths.planDir(PLAN_ID), "chats")))[0]!;
    expect((await chatFileLines(chatFile)).filter((line) => line.t === "ai_text")).toEqual([{ t: "ai_text", id: first.messageId, text: first.text }]);
    // CC-07: GET …/nodes/:nodeId never carries the text of the running answer.
    const running = ((await openNode(t.port, b.windowId, ID.n22)).body.chat as { entries: Array<Record<string, unknown>> }).entries.at(-1)!;
    expect(running).toMatchObject({ kind: "ai", id: first.messageId, status: "running", text: "" });

    const finished = await finishedEvent(a.events, requestId, 20_000);
    expect(finished).toMatchObject({ outcome: "complete", saved: true });
    const chunks = chunksOf(a);
    expect(chunks.map((chunk) => chunk.seq)).toEqual([1, 2, 3, 4, 5]);
    expect(chunks.every((chunk) => chunk.requestId === requestId && chunk.messageId === first.messageId && chunk.saved === true)).toBe(true);
    // Every part arrives before the end of the request, and only window A gets parts.
    expect(a.events.findIndex((event) => event.name === "ai_chunk" && event.data.seq === 5)).toBeLessThan(a.events.findIndex((event) => event.name === "ai_request_finished"));
    expect(chunksOf(b)).toEqual([]);
    const answer = ((await openNode(t.port, b.windowId, ID.n22)).body.chat as { entries: Array<Record<string, unknown>> }).entries.at(-1)!;
    expect(answer).toMatchObject({ id: first.messageId, status: "complete", text: chunks.map((chunk) => chunk.text).join("") });
    a.close();
    b.close();
  }, 30_000);
});

describe("orderly shutdown during a chat run (TechSpec 2.1, 2.6, 2.7; built server)", () => {
  it("SIGTERM during slow_10s: answer ends with incomplete instance_stopped, session entry with the answer, lock deleted, exit 0; after a restart the chat shows it incomplete", async () => {
    await seed();
    const env = { RAMIFOLD_FAKE_SCENARIO: "slow_10s", RAMIFOLD_FAKE_RECORD_DIR: recordDir };
    const running = await startRamifold({ folder: projectFolder, env });
    let window: Window | undefined;
    try {
      instanceIds.set(running.port, ((await (await fetch(`${running.url}/api/instance`)).json()) as { instanceId: string }).instanceId);
      window = await openWindow(running.port);
      const sent = await sendMessage(running.port, window.windowId, ID.n22, QUESTION);
      expect(sent.status).toBe(202);
      // The agent runs and has sent its init line and first parts.
      await vi.waitFor(async () => expect(await records()).toHaveLength(1), { timeout: 5000 });
      await new Promise((resolve) => setTimeout(resolve, 1500));
      running.kill("SIGTERM");
      expect((await running.exited).code).toBe(0);
    } finally {
      window?.close();
      await running.stop();
    }

    const chatName = (await fsp.readdir(path.join(paths.planDir(PLAN_ID), "chats")))[0]!;
    const lines = (await chatFileLines(chatName)) as unknown as ChatEventLine[];
    const start = lines.find((line) => line.t === "ai_start")!;
    expect(lines.at(-1)).toMatchObject({ t: "ai_end", id: start.id, status: "incomplete", cause: "instance_stopped" });
    const sessions = JSON.parse(await fsp.readFile(paths.sessionsJson, "utf8")) as { sessions: Record<string, { knownThroughMessageId: string }> };
    expect(sessions.sessions[chatName.replace(".jsonl", "")]).toMatchObject({ knownThroughMessageId: start.id });
    await expect(fsp.access(paths.instanceLock)).rejects.toMatchObject({ code: "ENOENT" });

    const restarted = await startRamifold({ folder: projectFolder, env });
    try {
      instanceIds.set(restarted.port, ((await (await fetch(`${restarted.url}/api/instance`)).json()) as { instanceId: string }).instanceId);
      const again = await openWindow(restarted.port);
      const entries = ((await openNode(restarted.port, again.windowId, ID.n22)).body.chat as { entries: unknown[] }).entries;
      expect(entries.at(-1)).toMatchObject({ kind: "ai", id: start.id, status: "incomplete", cause: "instance_stopped", derived: false });
      again.close();
    } finally {
      await restarted.stop();
    }
  });
});
