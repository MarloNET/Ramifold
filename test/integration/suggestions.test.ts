import fsp from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths, type AreaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan, type SeedChat } from "../../tools/seed/seed-scenarios";
import { currentResultOf } from "../helpers/current-result";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";
import { outlineOf, withoutOutline } from "../helpers/plan-outline";

// Requesting sub-item suggestions against the simulated Claude Code (TechSpec 2.6, 2.8, 2.9; task #124): AC-REQ-037-01
// as fork and as one-off session (F-FORK-01, -03, -05, -06, -09 of TechSpec 6) and AC-REQ-037-02.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RAP1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RAA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RAA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RAA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RAA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RAA4",
  n23: "01JDQ7Z8M3A6Y2W4X5V7T9RAA5",
};
const DEMO_SUGGESTIONS = [
  { title: "Clarify requirements", objective: "Collect the open questions of this node." },
  { title: "Compare options", objective: "Evaluate at least two options with their effort." },
  { title: "Plan verification", objective: "Describe how the result will be checked." },
];

let projectFolder: string;
let paths: AreaPaths;
let recordDir: string;
let t: TestApp | undefined;
const windows: Array<{ close(): void }> = [];

async function seed(chats: SeedChat[] = []): Promise<void> {
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", objective: "Retrieval planen" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding-Modell", objective: "Welches Embedding-Modell nutzen wir?" },
      { id: ID.n23, parentId: ID.n2, title: "Reranking" },
    ],
    chats,
  });
}

beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-suggest-")));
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
  for (const window of windows.splice(0)) window.close();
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
          if (name === "connected") {
            const window = { windowId: event.data.windowId as string, events, close: () => req.destroy() };
            windows.push(window);
            resolve(window);
          }
        }
      });
    });
    req.on("error", reject);
  });
}

/** A request with the headers of the window (TechSpec 2.0). */
async function request(windowId: string, method: "GET" | "POST", url: string, body?: unknown) {
  const response = await fetch(`http://127.0.0.1:${t!.port}${url}`, {
    method,
    headers: {
      "x-ramifold-instance": TEST_INSTANCE_ID,
      "x-ramifold-window": windowId,
      ...(method === "POST" ? { "content-type": "application/json", "x-ramifold-request-id": crypto.randomUUID() } : {}),
    },
    body: method === "POST" ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

const requestSuggestions = (w: Window, nodeId = ID.n22) =>
  request(w.windowId, "POST", `/api/plans/${PLAN_ID}/nodes/${nodeId}/suggestions/request`, {});
const sendMessage = (w: Window, text: string, nodeId = ID.n22) =>
  request(w.windowId, "POST", `/api/plans/${PLAN_ID}/nodes/${nodeId}/chat/messages`, { text });
const openNode = (w: Window, nodeId = ID.n22) => request(w.windowId, "GET", `/api/plans/${PLAN_ID}/nodes/${nodeId}`);
const openPlan = (w: Window) => request(w.windowId, "GET", `/api/plans/${PLAN_ID}`);

async function finishedEvent(w: Window, requestId: unknown, timeout = 15_000) {
  let found: SseEvent | undefined;
  await vi.waitFor(
    () => {
      found = w.events.find((event) => event.name === "ai_request_finished" && event.data.requestId === requestId);
      expect(found).toBeDefined();
    },
    { timeout, interval: 20 },
  );
  return found!.data;
}

/** Sends a message and waits for the end of its run. */
async function chatRound(w: Window, text: string) {
  const sent = await sendMessage(w, text);
  expect(sent.status).toBe(202);
  return finishedEvent(w, sent.body.requestId);
}

/** Requests suggestions and waits for the end of the request. */
async function suggestRound(w: Window, nodeId = ID.n22) {
  const requested = await requestSuggestions(w, nodeId);
  expect(requested.status).toBe(202);
  return { requestId: requested.body.requestId, finished: await finishedEvent(w, requested.body.requestId) };
}

type Run = { args: string[]; context: string; settings: unknown; stdin: string; resumeId: string | null; forked: boolean };

async function records(dir = recordDir): Promise<Run[]> {
  const names = await fsp.readdir(dir).catch(() => [] as string[]);
  const runs = names.filter((name) => /^\d+\.json$/.test(name)).sort((a, b) => parseInt(a) - parseInt(b));
  return Promise.all(runs.map(async (name) => JSON.parse(await fsp.readFile(path.join(dir, name), "utf8")) as Run));
}

const readOrNull = (file: string) => fsp.readFile(file, "utf8").catch(() => null);
async function chatFiles(): Promise<Record<string, string>> {
  const dir = path.join(paths.planDir(PLAN_ID), "chats");
  const names = await fsp.readdir(dir).catch(() => [] as string[]);
  return Object.fromEntries(await Promise.all(names.map(async (name) => [name, await fsp.readFile(path.join(dir, name), "utf8")])));
}
/** Chat files and `sessions.json` byte for byte, to prove that a suggestion request changed nothing. */
const chatState = async () => ({ chats: await chatFiles(), sessions: await readOrNull(paths.sessionsJson) });

/** The arguments of a run without the run-specific file paths and the session arguments at the end. */
const fixedArgs = (run: Run) =>
  run.args
    .filter((arg) => !arg.includes(`${path.sep}tmp${path.sep}`))
    .join(" ")
    .replace(/ --resume \S+( --fork-session)?$/, "");

const historyMessages = (context: string) => (/<previous-conversation>[\s\S]*<\/previous-conversation>/.exec(context)?.[0].match(/<message /g) ?? []).length;
const titlesOf = (suggestions: unknown) => (suggestions as Array<{ title: string; objective: string; suggestionId: string }>);

/** Two finished chat rounds in 2.2, written as files (no `sessions.json`): four messages. */
function seededChat(): SeedChat {
  const at = (minute: number) => `2026-11-24T09:${String(minute).padStart(2, "0")}:00.000Z`;
  const q1 = "01JDQ7Z8M3A6Y2W4X5V7T9RAQ1";
  const a1 = "01JDQ7Z8M3A6Y2W4X5V7T9RAB1";
  const q2 = "01JDQ7Z8M3A6Y2W4X5V7T9RAQ2";
  const a2 = "01JDQ7Z8M3A6Y2W4X5V7T9RAB2";
  return {
    id: "01JDQ7Z8M3A6Y2W4X5V7T9RAC1",
    nodeId: ID.n22,
    createdAt: at(0),
    events: [
      { t: "planner_message", id: q1, text: "Welche Modelle?", at: at(1) },
      { t: "ai_start", id: a1, replyTo: q1, sessionRebuilt: false, at: at(2) },
      { t: "ai_text", id: a1, text: "Drei Kandidaten." },
      { t: "ai_end", id: a1, status: "complete", at: at(2) },
      { t: "planner_message", id: q2, text: "Und die Lizenzen?", at: at(3) },
      { t: "ai_start", id: a2, replyTo: q2, sessionRebuilt: false, at: at(4) },
      { t: "ai_text", id: a2, text: "Alle drei sind frei nutzbar." },
      { t: "ai_end", id: a2, status: "complete", at: at(4) },
    ],
  };
}

describe("Plan outline of a suggestion request (#527)", () => {
  const TASK = /^Suggest sub-items for the current node 2\.2 Embedding-Modell\. /;

  it("a one-off session gets the outline before the task", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    expect((await suggestRound(w)).finished).toMatchObject({ outcome: "complete" });
    const [run] = await records();
    expect(run!.resumeId).toBeNull();
    expect(outlineOf(run!.stdin)).toContain('<node number="2.2" title="Embedding-Modell" status="no result yet" current="true">');
    expect(withoutOutline(run!.stdin)).toMatch(TASK);
  });

  it("a fork of a session that knows the outline gets only the task", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    await chatRound(w, "Frage eins");
    await suggestRound(w);
    const fork = (await records())[1]!;
    expect(fork.forked).toBe(true);
    expect(outlineOf(fork.stdin)).toBeNull();
    expect(fork.stdin).toMatch(TASK);
  });

  it("after a change in another branch the fork gets the new outline; sessions.json stays unchanged and the next chat message gets it too", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    await chatRound(w, "Frage eins");
    const before = await chatState();
    const added = await request(w.windowId, "POST", `/api/plans/${PLAN_ID}/nodes`, { parentId: ID.n1, title: "Neue Quelle", objective: "" });
    expect(added.status).toBe(201);
    expect((await suggestRound(w)).finished).toMatchObject({ outcome: "complete" });
    expect(await chatState()).toEqual(before);
    await chatRound(w, "Frage zwei");
    const [, fork, next] = await records();
    expect(fork!.forked).toBe(true);
    expect(outlineOf(fork!.stdin)).toContain('<node number="1.1" title="Neue Quelle"');
    expect(withoutOutline(fork!.stdin)).toMatch(TASK);
    expect(next).toMatchObject({ forked: false, resumeId: fork!.resumeId });
    expect(outlineOf(next!.stdin)).toBe(outlineOf(fork!.stdin));
  });
});

describe("Requesting sub-item suggestions (TechSpec 2.9)", () => {
  it("F-FORK-01 / AC-REQ-037-01: forks the chat session; context equal to the next chat message's, task only on stdin; three suggestions; tree, chat and sessions.json unchanged; the next chat message resumes without --fork-session", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    await chatRound(w, "Welche Embedding-Modelle kommen in Frage?");
    const before = await chatState();
    const treeBefore = (await openPlan(w)).body.nodes;
    const chatBefore = (await openNode(w)).body.chat;

    const { requestId, finished } = await suggestRound(w);
    expect(finished).toMatchObject({ requestId, kind: "suggest", outcome: "complete", cause: null, reason: null });
    const [chatRun, forkRun] = await records();
    // The session of the chat run, as saved in sessions.json.
    expect(forkRun!.resumeId).not.toBeNull();
    expect(before.sessions).toContain(`"${forkRun!.resumeId}"`);
    expect(forkRun!.forked).toBe(true);
    expect(forkRun!.stdin).toMatch(/^Suggest sub-items for the current node 2\.2 Embedding-Modell\. /);
    expect(forkRun!.context).not.toContain("Suggest sub-items");
    expect(fixedArgs(forkRun!)).toBe(fixedArgs(chatRun!));
    expect(forkRun!.settings).toEqual(chatRun!.settings);

    const detail = (await openNode(w)).body;
    expect(titlesOf(detail.suggestions).map(({ title, objective }) => ({ title, objective }))).toEqual(DEMO_SUGGESTIONS);
    expect(detail.chat).toEqual(chatBefore);
    expect((await openPlan(w)).body.nodes).toEqual(treeBefore);
    expect(await chatState()).toEqual(before);
    // Every window of the instance sees the suggestions (REQ-071).
    const other = await openWindow(t.port);
    expect(titlesOf((await openNode(other)).body.suggestions)).toHaveLength(3);

    await chatRound(w, "Und die Lizenzen?");
    const next = (await records())[2]!;
    expect(next.resumeId).toBe(forkRun!.resumeId);
    expect(next.forked).toBe(false);
    expect(next.context).toBe(forkRun!.context);
    const entries = (await openNode(w)).body.chat as { entries: Array<{ kind: string; sessionRebuilt?: boolean }> };
    expect(entries.entries.filter((entry) => entry.kind === "ai").every((entry) => entry.sessionRebuilt === false)).toBe(true);
  });

  it("F-FORK-03: without sessions.json (second computer) a one-off session with all 4 messages; no entry written; the next chat message rebuilds its session (MSG-008)", async () => {
    await seed([seededChat()]);
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    const { finished } = await suggestRound(w);
    expect(finished).toMatchObject({ outcome: "complete" });
    const [run] = await records();
    expect(run!.resumeId).toBeNull();
    expect(run!.forked).toBe(false);
    expect(historyMessages(run!.context)).toBe(4);
    expect(await readOrNull(paths.sessionsJson)).toBeNull();
    expect(titlesOf((await openNode(w)).body.suggestions)).toHaveLength(3);

    await chatRound(w, "Noch eine Frage");
    const chat = (await openNode(w)).body.chat as { entries: Array<{ kind: string; sessionRebuilt?: boolean }> };
    expect(chat.entries.at(-1)).toMatchObject({ kind: "ai", sessionRebuilt: true });
  });

  it("F-FORK-05: session_unknown_then_usage_limit: exactly two runs, the second without --resume with the whole chat; failed usage_limit; tree, entry and chat unchanged", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    await chatRound(w, "Welche Embedding-Modelle kommen in Frage?");
    const before = await chatState();
    const treeBefore = (await openPlan(w)).body.nodes;
    const suggestDir = path.join(projectFolder, "record-suggest");
    vi.stubEnv("RAMIFOLD_FAKE_RECORD_DIR", suggestDir);
    vi.stubEnv("RAMIFOLD_FAKE_SCENARIO", "session_unknown_then_usage_limit");

    const { finished } = await suggestRound(w);
    expect(finished).toMatchObject({ kind: "suggest", outcome: "failed", cause: "usage_limit" });
    await new Promise((resolve) => setTimeout(resolve, 300));
    const runs = await records(suggestDir);
    expect(runs).toHaveLength(2);
    expect(runs[0]).toMatchObject({ forked: true });
    expect(runs[0]!.resumeId).not.toBeNull();
    expect(runs[1]).toMatchObject({ forked: false, resumeId: null });
    expect(withoutOutline(runs[1]!.stdin)).toBe(runs[0]!.stdin);
    expect(outlineOf(runs[1]!.stdin)).not.toBeNull();
    expect(currentResultOf(runs[1]!.stdin)).not.toBeNull();
    expect(historyMessages(runs[1]!.context)).toBe(2);
    expect((await openNode(w)).body.suggestions).toBeNull();
    expect((await openPlan(w)).body.nodes).toEqual(treeBefore);
    expect(await chatState()).toEqual(before);
    // The fallback is no case of REQ-029: no ai_session_rebuilt, only the failed request.
    expect(t.errorLines.filter((line) => line.includes("ai_session_rebuilt"))).toEqual([]);
  });

  it("F-FORK-06: an adapter without canForkSession starts a one-off session with the whole chat; nothing is saved", async () => {
    await seed();
    t = await startTestApp({ projectFolder, agent: { canForkSession: false } });
    const w = await openWindow(t.port);
    await chatRound(w, "Welche Embedding-Modelle kommen in Frage?");
    const before = await chatState();
    const { finished } = await suggestRound(w);
    expect(finished).toMatchObject({ outcome: "complete" });
    const run = (await records())[1]!;
    expect(run.resumeId).toBeNull();
    expect(run.forked).toBe(false);
    expect(historyMessages(run.context)).toBe(2);
    expect(await chatState()).toEqual(before);
  });

  it("F-FORK-09 (a): a not_sent question does not count; the request still forks with the context of the next chat message", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    await chatRound(w, "Welche Embedding-Modelle kommen in Frage?");
    vi.stubEnv("RAMIFOLD_FAKE_SCENARIO", "not_authenticated");
    expect(await chatRound(w, "Noch da?")).toMatchObject({ outcome: "not_sent" });
    vi.stubEnv("RAMIFOLD_FAKE_SCENARIO", "demo");
    const before = await chatState();
    await suggestRound(w);
    const [chatRun, , forkRun] = await records();
    expect(forkRun).toMatchObject({ forked: true });
    expect(forkRun!.resumeId).not.toBeNull();
    // The next chat message would get the same context as the first chat run had (no history, same base text).
    expect(forkRun!.context).toBe(chatRun!.context);
    expect(await chatState()).toEqual(before);
  });

  it("F-FORK-09 (b): after a restart of Ramifold without a change to the chat the request still forks", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    let w = await openWindow(t.port);
    await chatRound(w, "Welche Embedding-Modelle kommen in Frage?");
    w.close();
    await t.close();
    t = await startTestApp({ projectFolder });
    w = await openWindow(t.port);
    const before = await chatState();
    await suggestRound(w);
    const [chatRun, forkRun] = await records();
    expect(forkRun).toMatchObject({ forked: true });
    expect(forkRun!.context).toBe(chatRun!.context);
    expect(await chatState()).toEqual(before);
  });

  it.each(["suggest_empty", "suggest_missing_title"])(
    "AC-REQ-037-02 (%s): no usable list ends as failed unusable_result; the tree is unchanged and a new request is possible",
    async (scenario) => {
      await seed();
      t = await startTestApp({ projectFolder });
      const w = await openWindow(t.port);
      const treeBefore = (await openPlan(w)).body.nodes;
      vi.stubEnv("RAMIFOLD_FAKE_SCENARIO", scenario);
      const { finished } = await suggestRound(w);
      expect(finished).toMatchObject({ kind: "suggest", outcome: "failed", cause: "unusable_result" });
      expect((await openNode(w)).body.suggestions).toBeNull();
      expect((await openPlan(w)).body.nodes).toEqual(treeBefore);
      vi.stubEnv("RAMIFOLD_FAKE_SCENARIO", "demo");
      expect((await suggestRound(w)).finished).toMatchObject({ outcome: "complete" });
    },
  );

  it("KL-05: a new request discards the open suggestions at once with its 202; the new list replaces them", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    await suggestRound(w);
    const first = titlesOf((await openNode(w)).body.suggestions);
    vi.stubEnv("RAMIFOLD_FAKE_SCENARIO", "slow_10s");
    const requested = await requestSuggestions(w);
    expect(requested.status).toBe(202);
    expect((await openNode(w)).body.suggestions).toBeNull();
    await request(w.windowId, "POST", `/api/ai-requests/${String(requested.body.requestId)}/abort`, {});
    const finished = await finishedEvent(w, requested.body.requestId);
    expect(finished).toMatchObject({ outcome: "aborted", cause: "aborted_by_planner" });
    vi.stubEnv("RAMIFOLD_FAKE_SCENARIO", "demo");
    await suggestRound(w);
    const second = titlesOf((await openNode(w)).body.suggestions);
    expect(second).toHaveLength(3);
    expect(second.map((s) => s.suggestionId)).not.toEqual(first.map((s) => s.suggestionId));
  });

  it("AC-REQ-037-03 (task #125): the three open suggestions of a node stay after opening another node and the node again, in every window", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    await suggestRound(w, ID.n2);
    const open = titlesOf((await openNode(w, ID.n2)).body.suggestions);
    expect(open.map(({ title, objective }) => ({ title, objective }))).toEqual(DEMO_SUGGESTIONS);

    expect((await openNode(w, ID.n1)).body.suggestions).toBeNull();
    expect((await openNode(w, ID.n2)).body.suggestions).toEqual(open);
    const other = await openWindow(t.port);
    expect((await openNode(other, ID.n2)).body.suggestions).toEqual(open);
  });

  it("the body must be {}; preconditions as for all AI requests (409 consent_required)", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    const bad = await request(w.windowId, "POST", `/api/plans/${PLAN_ID}/nodes/${ID.n22}/suggestions/request`, { force: true });
    expect(bad.status).toBe(400);
    await fsp.rm(paths.consentJson);
    const rejected = await requestSuggestions(w);
    expect(rejected).toMatchObject({ status: 409, body: { error: { code: "consent_required" } } });
    expect(await records()).toEqual([]);
  });
});

// Accepting a suggestion as a node (TechSpec 2.9 "Übernehmen", task #126): AC-REQ-038-01, AC-REQ-038-02, the error
// answers of the endpoint and `save_failed` with `createdCount`.

/** A scenario of fake-claude whose suggestion answer is `suggestions`, written as scenario file of the instance. */
async function useSuggestions(suggestions: { title: string; objective: string; similarTo?: string }[]): Promise<void> {
  const file = path.join(projectFolder, "scenario.json");
  const text = JSON.stringify({ suggestions });
  await fsp.writeFile(file, JSON.stringify({ requests: [], default: { actions: [{ type: "init" }, { type: "reply", parts: 1, partMs: 10, text }] } }));
  vi.stubEnv("RAMIFOLD_FAKE_SCENARIO_FILE", file);
}

const acceptSuggestions = (w: Window, items: unknown[], nodeId = ID.n22) =>
  request(w.windowId, "POST", `/api/plans/${PLAN_ID}/nodes/${nodeId}/suggestions/accept`, { items });

const discardSuggestions = (w: Window, body: unknown, nodeId = ID.n22) =>
  request(w.windowId, "POST", `/api/plans/${PLAN_ID}/nodes/${nodeId}/suggestions/discard`, body);

/** The node files of the plan by file name. */
async function nodeFiles(): Promise<Record<string, string>> {
  const dir = paths.nodesDir(PLAN_ID);
  const names = (await fsp.readdir(dir)).sort();
  return Object.fromEntries(await Promise.all(names.map(async (name) => [name, await fsp.readFile(path.join(dir, name), "utf8")] as const)));
}

type Open = { suggestionId: string; title: string; objective: string };

/** Requests the suggestions of node 2.2 and returns them as the window sees them. */
async function openSuggestionsOf22(w: Window): Promise<Open[]> {
  expect((await suggestRound(w)).finished).toMatchObject({ outcome: "complete" });
  return (await openNode(w)).body.suggestions as Open[];
}

describe("Accepting a suggestion (TechSpec 2.9)", () => {
  beforeEach(() =>
    useSuggestions([
      { title: "Chunking", objective: "Texte in Abschnitte teilen." },
      { title: "Kandidaten vergleichen", objective: "Drei Modelle gegenüberstellen." },
    ]),
  );

  it("AC-REQ-038-01: the changed title and objective become the last child 2.2.1 with status open and empty chat; the rest stays open", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    const [chunking, other] = await openSuggestionsOf22(w);

    const accepted = await acceptSuggestions(w, [
      { suggestionId: chunking!.suggestionId, title: "Chunking-Strategie", objective: "Chunk-Größe und Überlappung festlegen." },
    ]);

    expect(accepted.status).toBe(201);
    const [created] = accepted.body.created as { nodeId: string; number: string; title: string }[];
    expect(created).toMatchObject({ number: "2.2.1", title: "Chunking-Strategie" });
    expect(accepted.body.remaining).toEqual([other]);
    const tree = accepted.body.tree as { id: string; number: string; title: string; resultStatus: string }[];
    expect(tree.find((node) => node.id === created!.nodeId)).toMatchObject({ number: "2.2.1", title: "Chunking-Strategie", resultStatus: "open" });
    // The node file on disk, and the new node opens with no result and an empty chat.
    const file = JSON.parse((await nodeFiles())[`${created!.nodeId}.json`]!) as Record<string, unknown>;
    expect(file).toMatchObject({ parentId: ID.n22, title: "Chunking-Strategie", objective: "Chunk-Größe und Überlappung festlegen." });
    const opened = (await openNode(w, created!.nodeId)).body;
    expect(opened).toMatchObject({ result: null, chat: { entries: [] }, suggestions: null });
    // Every window sees the rest of the suggestions (REQ-071).
    expect((await openNode(w)).body.suggestions).toEqual([other]);
    expect((await openPlan(w)).body.nodes).toEqual(tree);
  });

  it("AC-REQ-038-02: an empty title is 422 items[0].title required; a title over 200 characters max_length; nothing created", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    const open = await openSuggestionsOf22(w);
    const before = await nodeFiles();

    const empty = await acceptSuggestions(w, [{ suggestionId: open[0]!.suggestionId, title: "  ", objective: "Texte in Abschnitte teilen." }]);
    expect(empty).toEqual({ status: 422, body: { error: { code: "validation_failed", details: { fields: [{ field: "items[0].title", rule: "required" }] } } } });
    const tooLong = await acceptSuggestions(w, [{ suggestionId: open[0]!.suggestionId, title: "x".repeat(201), objective: "" }]);
    expect(tooLong.body).toMatchObject({ error: { details: { fields: [{ field: "items[0].title", rule: "max_length" }] } } });

    expect(await nodeFiles()).toEqual(before);
    expect((await openNode(w)).body.suggestions).toEqual(open);
  });

  it("a suggestion accepted already (e.g. in another window): 404 suggestion_not_found; unknown node 404 node_not_found; no entry 400", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    const [chunking] = await openSuggestionsOf22(w);
    const item = { suggestionId: chunking!.suggestionId, title: "Chunking", objective: "" };
    expect((await acceptSuggestions(w, [item])).status).toBe(201);
    const before = await nodeFiles();

    expect(await acceptSuggestions(w, [item])).toMatchObject({ status: 404, body: { error: { code: "suggestion_not_found" } } });
    expect(await acceptSuggestions(w, [item], "01JDQ7Z8M3A6Y2W4X5V7T9RAA9")).toMatchObject({
      status: 404,
      body: { error: { code: "node_not_found" } },
    });
    expect(await acceptSuggestions(w, [])).toMatchObject({ status: 400, body: { error: { code: "bad_request" } } });
    expect(await nodeFiles()).toEqual(before);
  });

  it("DER-54-01 (CR-225-01): the same suggestion accepted at the same time in two windows creates one node; the other gets 404", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    const other = await openWindow(t.port);
    const [chunking, rest] = await openSuggestionsOf22(w);
    const before = Object.keys(await nodeFiles()).length;
    const item = { suggestionId: chunking!.suggestionId, title: "Chunking", objective: "" };

    const answers = await Promise.all([acceptSuggestions(w, [item]), acceptSuggestions(other, [item])]);

    expect(answers.map((answer) => answer.status).sort()).toEqual([201, 404]);
    expect(answers.find((answer) => answer.status === 404)?.body).toMatchObject({ error: { code: "suggestion_not_found" } });
    expect(Object.keys(await nodeFiles())).toHaveLength(before + 1);
    expect((await openNode(other)).body.suggestions).toEqual([rest]);
  });

  it("CR-225-02: the same suggestion twice in one request is 404 suggestion_not_found; nothing created, the suggestion stays open", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    const open = await openSuggestionsOf22(w);
    const before = await nodeFiles();
    const item = { suggestionId: open[0]!.suggestionId, title: "Chunking", objective: "" };

    expect(await acceptSuggestions(w, [item, { ...item, title: "Chunking 2" }])).toMatchObject({
      status: 404,
      body: { error: { code: "suggestion_not_found" } },
    });
    expect(await nodeFiles()).toEqual(before);
    expect((await openNode(w)).body.suggestions).toEqual(open);
  });

  it("DER-54-04: a failed write is 500 save_failed with its cause and createdCount 0; the suggestion stays open and can be accepted afterwards", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    const open = await openSuggestionsOf22(w);
    const before = await nodeFiles();
    const item = { suggestionId: open[0]!.suggestionId, title: "Chunking-Strategie", objective: "" };

    await fsp.chmod(paths.nodesDir(PLAN_ID), 0o555);
    try {
      const failed = await acceptSuggestions(w, [item]);
      expect(failed).toEqual({ status: 500, body: { error: { code: "save_failed", details: { cause: "no_permission", createdCount: 0 } } } });
    } finally {
      await fsp.chmod(paths.nodesDir(PLAN_ID), 0o755);
    }
    expect(await nodeFiles()).toEqual(before);
    expect((await openNode(w)).body.suggestions).toEqual(open);
    expect((await acceptSuggestions(w, [item])).status).toBe(201);
  });
});

// Accepting all suggestions at once (TechSpec 2.9 "Übernehmen", task #127): AC-REQ-039-01, DER-55-01, DER-55-02.
describe("Accepting all suggestions (TechSpec 2.9)", () => {
  beforeEach(() =>
    useSuggestions([
      { title: "A", objective: "Erster Vorschlag." },
      { title: "B", objective: "Zweiter Vorschlag." },
      { title: "C", objective: "" },
    ]),
  );

  it("AC-REQ-039-01, DER-55-02: all entries become the last children in their order with status open and empty chat; none stays open", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    const open = await openSuggestionsOf22(w);

    const accepted = await acceptSuggestions(w, open.map(({ suggestionId, title, objective }) => ({ suggestionId, title, objective })));

    expect(accepted.status).toBe(201);
    const created = accepted.body.created as { nodeId: string; number: string; title: string }[];
    expect(created.map(({ number, title }) => ({ number, title }))).toEqual([
      { number: "2.2.1", title: "A" },
      { number: "2.2.2", title: "B" },
      { number: "2.2.3", title: "C" },
    ]);
    expect(accepted.body.remaining).toEqual([]);
    const tree = accepted.body.tree as { id: string; parentId: string | null; number: string; resultStatus: string }[];
    expect(tree.filter((node) => node.parentId === ID.n22).map((node) => [node.number, node.resultStatus])).toEqual([
      ["2.2.1", "open"],
      ["2.2.2", "open"],
      ["2.2.3", "open"],
    ]);
    for (const { nodeId } of created) expect((await openNode(w, nodeId)).body).toMatchObject({ result: null, chat: { entries: [] } });
    expect((await openNode(w)).body.suggestions).toBeNull();
  });

  it("DER-55-01: one invalid title is 422 with its items[<i>].title; nothing is created and all suggestions stay open", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    const open = await openSuggestionsOf22(w);
    const before = await nodeFiles();

    const items = open.map(({ suggestionId, title, objective }, i) => ({ suggestionId, title: i === 1 ? " " : title, objective }));
    expect(await acceptSuggestions(w, items)).toEqual({
      status: 422,
      body: { error: { code: "validation_failed", details: { fields: [{ field: "items[1].title", rule: "required" }] } } },
    });

    expect(await nodeFiles()).toEqual(before);
    expect((await openNode(w)).body.suggestions).toEqual(open);
  });
});

describe("Discarding suggestions (TechSpec 2.9)", () => {
  beforeEach(() =>
    useSuggestions([
      { title: "Chunking", objective: "Texte in Abschnitte teilen." },
      { title: "Kandidaten vergleichen", objective: "Drei Modelle gegenüberstellen." },
      { title: "Caching", objective: "" },
    ]),
  );

  it("AC-REQ-040-01: discarding B is 200 with A and C still open, in every window; node files and tree unchanged", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    const [a, b, c] = await openSuggestionsOf22(w);
    const files = await nodeFiles();
    const tree = (await openPlan(w)).body.nodes;

    const discarded = await discardSuggestions(w, { suggestionIds: [b!.suggestionId] });

    expect(discarded).toEqual({ status: 200, body: { remaining: [a, c] } });
    expect((await openNode(w)).body.suggestions).toEqual([a, c]);
    expect((await openNode(await openWindow(t.port))).body.suggestions).toEqual([a, c]);
    expect(await nodeFiles()).toEqual(files);
    expect((await openPlan(w)).body.nodes).toEqual(tree);
  });

  it("AC-REQ-040-02: discarding all is 200 with no open suggestion left (suggestions null); node files and tree unchanged", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    const open = await openSuggestionsOf22(w);
    const files = await nodeFiles();
    const tree = (await openPlan(w)).body.nodes;

    const discarded = await discardSuggestions(w, { suggestionIds: open.map((suggestion) => suggestion.suggestionId) });

    expect(discarded).toEqual({ status: 200, body: { remaining: [] } });
    expect((await openNode(w)).body.suggestions).toBeNull();
    expect(await nodeFiles()).toEqual(files);
    expect((await openPlan(w)).body.nodes).toEqual(tree);
  });

  it("a suggestion gone meanwhile is ignored; a body without suggestionIds is 400", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    const [a, b, c] = await openSuggestionsOf22(w);
    await discardSuggestions(w, { suggestionIds: [a!.suggestionId] });

    expect(await discardSuggestions(w, { suggestionIds: [a!.suggestionId] })).toEqual({ status: 200, body: { remaining: [b, c] } });
    expect((await discardSuggestions(w, {})).status).toBe(400);
    expect((await openNode(w)).body.suggestions).toEqual([b, c]);
  });
});

describe("Suggestions similar to a node (#529)", () => {
  it("the open rest keeps its mark after accept and discard; the new node has nothing of it", async () => {
    await useSuggestions([
      { title: "A", objective: "", similarTo: "1" },
      { title: "B", objective: "", similarTo: "1" },
      { title: "C", objective: "" },
    ]);
    await seed();
    t = await startTestApp({ projectFolder });
    const w = await openWindow(t.port);
    const [a, b, c] = await openSuggestionsOf22(w);
    const similarNode = { number: "1", title: "Datenquellen und Ingestion" };
    expect([a, b, c]).toMatchObject([{ similarNode }, { similarNode }, { similarNode: null }]);

    const fileOf = async (accepted: Awaited<ReturnType<typeof acceptSuggestions>>) =>
      (await nodeFiles())[`${(accepted.body.created as { nodeId: string }[])[0]!.nodeId}.json`]!;
    // The whole suggestion as the window has it: the mark in the body is ignored.
    const unmarked = await acceptSuggestions(w, [c]);
    expect(unmarked.body.remaining).toEqual([a, b]);
    expect((await discardSuggestions(w, { suggestionIds: [a!.suggestionId] })).body).toEqual({ remaining: [b] });
    const marked = await acceptSuggestions(w, [b]);
    expect(marked.status).toBe(201);
    const file = await fileOf(marked);
    expect(Object.keys(JSON.parse(file) as object)).toEqual(Object.keys(JSON.parse(await fileOf(unmarked)) as object));
    expect(file).not.toMatch(/similar|Datenquellen/);
  });
});
