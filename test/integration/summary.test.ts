import fsp from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths, type AreaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { currentResultOf } from "../helpers/current-result";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";
import { outlineOf, withoutOutline } from "../helpers/plan-outline";

// "Summarize with AI" against the simulated Claude Code (TechSpec 2.6, 2.8, 2.10; task #129): AC-REQ-041-01/-02, the
// fork of the chat session F-FORK-01, -02, -04, -07 and -08 (TechSpec 6), the AI draft in the node detail, saving and
// discarding it (DER-57-02), the lock `summary_running` while the request runs and the failed end (AC-REQ-041-03,
// task #130).

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9S9P1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9S9A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9S9A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9S9A2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9S9A3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9S9A4",
  concept2: "01JDQ7Z8M3A6Y2W4X5V7T9S9R1",
  fixed22: "01JDQ7Z8M3A6Y2W4X5V7T9S9R2",
};
const { demoAnswers } = (await import(path.resolve(import.meta.dirname, "../../tools/fake-claude/scenarios.mjs"))) as {
  demoAnswers: { summarize: string };
};
const FIXED_PLAN_22 = "Wir nutzen **bge-m3** als Embedding-Modell.";
const CONCEPT_2 = "Hybrid-Suche mit BM25 (Konzept)";

/** A step of a scenario file: init, then the answer of the task in `parts` parts `partMs` apart. */
const reply = (parts: number, partMs: number) => ({ actions: [{ type: "init" }, { type: "reply", parts, partMs }] });
const FAST = reply(1, 10);

let projectFolder: string;
let paths: AreaPaths;
let recordDir: string;
let t: TestApp | undefined;

async function seed(): Promise<void> {
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", objective: "Retrieval planen" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding-Modell" },
    ],
    results: [
      { id: ID.concept2, nodeId: ID.n2, status: "concept", content: CONCEPT_2, createdAt: "2026-11-20T10:00:00.000Z" },
      { id: ID.fixed22, nodeId: ID.n22, status: "fixed", content: FIXED_PLAN_22, createdAt: "2026-11-21T10:00:00.000Z" },
    ],
  });
}

/** The steps of fake-claude for the requests 1, 2, … of the test; then the fast default. */
async function scenario(requests: unknown[]): Promise<void> {
  const file = path.join(projectFolder, "scenario.json");
  await fsp.writeFile(file, JSON.stringify({ requests, default: FAST }));
  vi.stubEnv("RAMIFOLD_FAKE_SCENARIO_FILE", file);
}

beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-summary-")));
  paths = areaPaths(projectFolder);
  recordDir = path.join(projectFolder, "record");
  await writeSeedArea(projectFolder);
  await fsp.mkdir(paths.localTmp, { recursive: true });
  await fsp.writeFile(paths.consentJson, JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
  vi.stubEnv("RAMIFOLD_FAKE_RECORD_DIR", recordDir);
  vi.stubEnv("RAMIFOLD_FAKE_SCENARIO", "");
  await scenario([]);
  await seed();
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

/** A request with the headers of the window (TechSpec 2.0). */
async function request(window: Window, method: "GET" | "POST" | "PATCH" | "DELETE", url: string, body?: unknown) {
  const response = await fetch(`http://127.0.0.1:${t!.port}${url}`, {
    method,
    headers: {
      "x-ramifold-instance": TEST_INSTANCE_ID,
      "x-ramifold-window": window.windowId,
      ...(method === "GET" ? {} : { "content-type": "application/json", "x-ramifold-request-id": crypto.randomUUID() }),
    },
    body: method === "GET" ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

const nodeUrl = (nodeId: string) => `/api/plans/${PLAN_ID}/nodes/${nodeId}`;
const summarize = (window: Window, nodeId: string, replaceConfirmed = false) =>
  request(window, "POST", `${nodeUrl(nodeId)}/summary/request`, { replaceConfirmed });
const openNode = async (window: Window, nodeId: string) => (await request(window, "GET", nodeUrl(nodeId))).body as NodeDetail;

type NodeDetail = {
  result: { status: string; content: string; versionId: string } | null;
  chat: { entries: Array<{ kind: string; id: string; sessionRebuilt?: boolean }> };
  aiDraft: { draftId: string; content: string } | null;
  resultLock: string;
  aiRequest: { requestId: string; kind: string } | null;
};
type Run = { args: string[]; stdin: string; context: string; settings: unknown; resumeId: string | null; forked: boolean };

async function finishedEvent(window: Window, requestId: unknown, timeout = 15_000) {
  let found: SseEvent | undefined;
  await vi.waitFor(
    () => {
      found = window.events.find((event) => event.name === "ai_request_finished" && event.data.requestId === requestId);
      expect(found).toBeDefined();
    },
    { timeout, interval: 20 },
  );
  return found!.data;
}

async function records(): Promise<Run[]> {
  const names = await fsp.readdir(recordDir).catch(() => [] as string[]);
  const runs = names.filter((name) => /^\d+\.json$/.test(name)).sort((a, b) => parseInt(a) - parseInt(b));
  return Promise.all(runs.map(async (name) => JSON.parse(await fsp.readFile(path.join(recordDir, name), "utf8")) as Run));
}

/** Sends a chat message in `nodeId` and waits for its end. */
async function chat(window: Window, nodeId: string, text: string): Promise<void> {
  const sent = await request(window, "POST", `${nodeUrl(nodeId)}/chat/messages`, { text });
  expect(sent.status).toBe(202);
  expect(await finishedEvent(window, sent.body.requestId)).toMatchObject({ outcome: "complete" });
}

/** Summarizes `nodeId` and waits for its end. */
async function summary(window: Window, nodeId: string) {
  const requested = await summarize(window, nodeId);
  expect(requested.status).toBe(202);
  return finishedEvent(window, requested.body.requestId);
}

/** Checksums of `sessions.json` and of the chat files of the plan. */
const chatState = async () => ({
  sessions: await fsp.readFile(paths.sessionsJson, "utf8").catch(() => null),
  chats: await checksums(path.join(paths.planDir(PLAN_ID), "chats")).catch(() => null),
});

/** Arguments of a run without the paths of the run files, which contain the request id. */
const fixedArgs = (run: Run) => run.args.filter((arg) => !arg.includes(".ramifold/local/tmp/")).filter((arg) => arg !== "--resume" && arg !== "--fork-session" && arg !== run.resumeId);

/** The `<message>` elements of `<previous-conversation>` in a context file. */
const historyMessages = (context: string) => context.match(/<message from=/g)?.length ?? 0;

const errorLogEntries = async () => (await fsp.readFile(paths.errorsLog, "utf8").catch(() => "")).split("\n").filter(Boolean);

describe("Plan outline of a summary request (#527)", () => {
  const TASK = /^Write the result of the current node 2 Retrieval as Markdown\. /;

  it("a one-off session gets the outline before the task", async () => {
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t.port);
    expect(await summary(window, ID.n2)).toMatchObject({ outcome: "complete" });
    const [run] = await records();
    expect(run!.resumeId).toBeNull();
    expect(outlineOf(run!.stdin)).toContain('<node number="2" title="Retrieval" status="concept, not fixed yet" current="true">');
    expect(withoutOutline(run!.stdin)).toMatch(TASK);
    window.close();
  });

  it("a fork of a session that knows the outline gets only the task", async () => {
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t.port);
    await chat(window, ID.n2, "Frage eins");
    expect(await summary(window, ID.n2)).toMatchObject({ outcome: "complete" });
    const fork = (await records())[1]!;
    expect(fork.forked).toBe(true);
    expect(outlineOf(fork.stdin)).toBeNull();
    expect(fork.stdin).toMatch(TASK);
    window.close();
  });

  it("after a change in another branch the fork gets the new outline; sessions.json stays unchanged and the next chat message gets it too", async () => {
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t.port);
    await chat(window, ID.n2, "Frage eins");
    const before = await chatState();
    const added = await request(window, "POST", `/api/plans/${PLAN_ID}/nodes`, { parentId: ID.n1, title: "Neue Quelle", objective: "" });
    expect(added.status).toBe(201);
    expect(await summary(window, ID.n2)).toMatchObject({ outcome: "complete" });
    expect(await chatState()).toEqual(before);
    await chat(window, ID.n2, "Frage zwei");
    const [, fork, next] = await records();
    expect(fork!.forked).toBe(true);
    expect(outlineOf(fork!.stdin)).toContain('<node number="1.1" title="Neue Quelle"');
    expect(withoutOutline(fork!.stdin)).toMatch(TASK);
    expect(next).toMatchObject({ forked: false, resumeId: fork!.resumeId });
    expect(outlineOf(next!.stdin)).toBe(outlineOf(fork!.stdin));
    window.close();
  });
});

describe("POST …/summary/request (TechSpec 2.10)", () => {
  it("AC-REQ-041-01/-02, F-FORK-01: the fork gets the context of the next chat message with the fixed plan of 2.2; the draft appears; result status, chat and sessions.json stay unchanged", async () => {
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t.port);
    await chat(window, ID.n2, "Wie kombinieren wir die Suche?");
    const before = await chatState();
    const chatEntries = (await openNode(window, ID.n2)).chat.entries;

    expect(await summary(window, ID.n2)).toMatchObject({ outcome: "complete", cause: null, kind: "summarize", nodeId: ID.n2 });

    const [chatRun, summaryRun] = await records();
    // F-FORK-01: --resume S --fork-session with the chat session; the task only on stdin.
    expect(summaryRun!.forked).toBe(true);
    expect(summaryRun!.resumeId).not.toBeNull();
    const sessions = JSON.parse(before.sessions!) as { sessions: Record<string, { sessionId: string }> };
    expect(summaryRun!.resumeId).toBe(Object.values(sessions.sessions)[0]!.sessionId);
    expect(summaryRun!.stdin).toBe(
      "Write the result of the current node 2 Retrieval as Markdown. Base it on the context, especially the fixed plans of the direct children, and on the previous conversation. Reply only with the result text, without an introduction.",
    );
    expect(summaryRun!.context).not.toContain("Write the result");
    // The context file is the one of the next chat message: identical to the chat run's (same session start, same plan).
    expect(summaryRun!.context).toBe(chatRun!.context);
    // AC-REQ-041-01: the context carries the fixed plan of child 2.2.
    expect(summaryRun!.context).toContain(`<child number="2.2" title="Embedding-Modell">`);
    expect(summaryRun!.context).toContain(`<result status="fixed plan">${FIXED_PLAN_22}</result>`);
    expect(fixedArgs(summaryRun!)).toEqual(fixedArgs(chatRun!));
    expect(summaryRun!.settings).toEqual(chatRun!.settings);

    // The draft is in the instance; AC-REQ-041-02: status, chat and session entry unchanged.
    const detail = await openNode(window, ID.n2);
    expect(detail.aiDraft).toMatchObject({ draftId: expect.stringMatching(/^[0-9A-HJKMNP-TV-Z]{26}$/), content: demoAnswers.summarize });
    expect(detail.result).toMatchObject({ versionId: ID.concept2, status: "concept", content: CONCEPT_2 });
    expect(detail.chat.entries).toEqual(chatEntries);
    expect(detail.resultLock).toBe("free");
    expect(await chatState()).toEqual(before);

    // F-FORK-01: the next chat message resumes S without --fork-session and without MSG-008.
    await chat(window, ID.n2, "Und das Reranking?");
    const next = (await records())[2]!;
    expect(next.resumeId).toBe(summaryRun!.resumeId);
    expect(next.forked).toBe(false);
    const answers = (await openNode(window, ID.n2)).chat.entries.filter((entry) => entry.kind === "ai");
    expect(answers.map((answer) => answer.sessionRebuilt)).toEqual([false, false]);
    window.close();
  });

  it("F-FORK-02: after a change of the objective of 2 the summary runs without --resume, with the new objective and all 4 messages; entry and chat unchanged", async () => {
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t.port);
    await chat(window, ID.n2, "Frage eins");
    await chat(window, ID.n2, "Frage zwei");
    expect((await request(window, "PATCH", nodeUrl(ID.n2), { objective: "Retrieval mit Hybrid-Suche planen" })).status).toBe(200);
    const before = await chatState();

    expect(await summary(window, ID.n2)).toMatchObject({ outcome: "complete" });

    const run = (await records())[2]!;
    expect(run.resumeId).toBeNull();
    expect(run.forked).toBe(false);
    expect(run.context).toContain("<objective>Retrieval mit Hybrid-Suche planen</objective>");
    expect(historyMessages(run.context)).toBe(4);
    expect(await chatState()).toEqual(before);
    expect((await openNode(window, ID.n2)).aiDraft?.content).toBe(demoAnswers.summarize);
    window.close();
  });

  it("F-FORK-04: session_unknown of the fork → exactly one fallback run without --resume with all 4 messages under one request id; draft appears; no MSG-008, no log entry; entry and chat unchanged", async () => {
    await scenario([FAST, FAST, { actions: [{ type: "session_unknown" }] }]);
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t.port);
    await chat(window, ID.n2, "Frage eins");
    await chat(window, ID.n2, "Frage zwei");
    const before = await chatState();

    const requested = await summarize(window, ID.n2);
    expect(await finishedEvent(window, requested.body.requestId)).toMatchObject({ outcome: "complete", cause: null });

    const runs = await records();
    expect(runs).toHaveLength(4);
    expect(runs[2]).toMatchObject({ forked: true });
    expect(runs[2]!.resumeId).not.toBeNull();
    expect(runs[3]).toMatchObject({ forked: false, resumeId: null });
    expect(historyMessages(runs[3]!.context)).toBe(4);
    expect(withoutOutline(runs[3]!.stdin)).toBe(runs[2]!.stdin);
    expect(outlineOf(runs[3]!.stdin)).not.toBeNull();
    expect(currentResultOf(runs[3]!.stdin)).not.toBeNull();
    expect(runs[3]!.settings).toEqual(runs[2]!.settings);
    // One request: one start and one end in the window.
    const events = window.events.filter((event) => event.data.requestId === requested.body.requestId).map((event) => event.name);
    expect(events).toEqual(["ai_request_started", "ai_request_finished"]);
    expect((await openNode(window, ID.n2)).aiDraft?.content).toBe(demoAnswers.summarize);
    expect(await chatState()).toEqual(before);
    expect(t.errorLines).toEqual([]);
    expect(await errorLogEntries()).toEqual([]);

    // The next chat message resumes the unchanged chat session.
    await chat(window, ID.n2, "Frage drei");
    expect((await records())[4]).toMatchObject({ forked: false, resumeId: runs[2]!.resumeId });
    window.close();
  });

  it("F-FORK-07: chat file extended from outside (a) or reset by git checkout (b), then restarted → summary without --resume with all messages of the current chat; entry and chat unchanged", async () => {
    // (a) one round, then a question and an answer appended from outside (like git pull from the second computer).
    t = await startTestApp({ projectFolder });
    let window = await openWindow(t.port);
    await chat(window, ID.n2, "Frage eins");
    await chat(window, ID.n2, "Frage zwei");
    window.close();
    await t.close();
    const chatFile = path.join(paths.planDir(PLAN_ID), "chats", (await fsp.readdir(path.join(paths.planDir(PLAN_ID), "chats")))[0]!);
    const q = "01JDQ7Z8M3A6Y2W4X5V7T9S9Q9";
    const a = "01JDQ7Z8M3A6Y2W4X5V7T9S9QA";
    const outside = [
      { t: "planner_message", id: q, text: "Vom Desktop", at: "2026-11-30T09:00:00.000Z" },
      { t: "ai_start", id: a, replyTo: q, sessionRebuilt: false, at: "2026-11-30T09:00:01.000Z" },
      { t: "ai_text", id: a, text: "Antwort vom Desktop" },
      { t: "ai_end", id: a, status: "complete", at: "2026-11-30T09:00:02.000Z" },
    ];
    const twoRounds = await fsp.readFile(chatFile, "utf8");
    await fsp.writeFile(chatFile, twoRounds + outside.map((line) => JSON.stringify(line) + "\n").join(""));
    t = await startTestApp({ projectFolder });
    window = await openWindow(t.port);
    let before = await chatState();
    expect(await summary(window, ID.n2)).toMatchObject({ outcome: "complete" });
    let run = (await records()).at(-1)!;
    expect(run).toMatchObject({ forked: false, resumeId: null });
    expect(historyMessages(run.context)).toBe(6);
    expect(await chatState()).toEqual(before);
    window.close();
    await t.close();

    // (b) a third round, then the chat file reset to the state before it (git checkout), restarted.
    await fsp.writeFile(chatFile, twoRounds);
    t = await startTestApp({ projectFolder });
    window = await openWindow(t.port);
    await chat(window, ID.n2, "Frage drei");
    window.close();
    await t.close();
    await fsp.writeFile(chatFile, twoRounds);
    t = await startTestApp({ projectFolder });
    window = await openWindow(t.port);
    before = await chatState();
    expect(await summary(window, ID.n2)).toMatchObject({ outcome: "complete" });
    run = (await records()).at(-1)!;
    expect(run).toMatchObject({ forked: false, resumeId: null });
    expect(historyMessages(run.context)).toBe(4);
    expect(await chatState()).toEqual(before);
    window.close();
  });

  it("F-FORK-08: Stop after 1 s of a slow fork → exactly one run, aborted, no fallback, no draft, concept unchanged", async () => {
    await scenario([FAST, reply(10, 1000)]);
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t.port);
    await chat(window, ID.n2, "Frage eins");

    const requested = await summarize(window, ID.n2);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    expect((await request(window, "POST", `/api/ai-requests/${String(requested.body.requestId)}/abort`, {})).status).toBe(200);
    expect(await finishedEvent(window, requested.body.requestId)).toMatchObject({ outcome: "aborted", cause: "aborted_by_planner" });

    const runs = await records();
    expect(runs).toHaveLength(2);
    expect(runs[1]).toMatchObject({ forked: true });
    const detail = await openNode(window, ID.n2);
    expect(detail.aiDraft).toBeNull();
    expect(detail.result).toMatchObject({ versionId: ID.concept2, content: CONCEPT_2 });
    expect(detail.resultLock).toBe("free");
    window.close();
  });

  it("while the summary runs the result is summary_running for every window: saving is 409 result_locked; afterwards free", async () => {
    await scenario([reply(3, 400)]);
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t.port);
    const other = await openWindow(t.port);

    const requested = await summarize(window, ID.n22);
    expect(requested.status).toBe(202);
    const running = await openNode(other, ID.n22);
    expect(running.resultLock).toBe("summary_running");
    expect(running.aiRequest).toMatchObject({ requestId: requested.body.requestId, kind: "summarize" });
    expect(other.events.map((event) => event.name)).toContain("ai_request_started");
    const save = { status: "concept", content: "x", basis: "saved", aiDraftId: null };
    expect(await request(other, "POST", `${nodeUrl(ID.n22)}/results`, save)).toEqual({
      status: 409,
      body: { error: { code: "result_locked", details: { reason: "summary_running" } } },
    });

    await finishedEvent(window, requested.body.requestId);
    expect((await openNode(other, ID.n22)).resultLock).toBe("free");
    window.close();
    other.close();
  });

  it("an existing AI draft without replaceConfirmed is 409 replace_confirmation_required and nothing is sent; with it the draft is replaced", async () => {
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t.port);
    await summary(window, ID.n22);
    const first = (await openNode(window, ID.n22)).aiDraft!;

    expect(await summarize(window, ID.n22)).toEqual({ status: 409, body: { error: { code: "replace_confirmation_required" } } });
    expect(await records()).toHaveLength(1);

    const replaced = await summarize(window, ID.n22, true);
    expect(replaced.status).toBe(202);
    await finishedEvent(window, replaced.body.requestId);
    expect((await openNode(window, ID.n22)).aiDraft?.draftId).not.toBe(first.draftId);
    window.close();
  });

  it("F-SUM-14, DER-59-07, DER-59-12: server rules after option E: own lock without AI draft → 202; own lock with AI draft → 409 replace_confirmation_required; lock of another window → 409 result_locked other_window and no run", async () => {
    t = await startTestApp({ projectFolder });
    const a = await openWindow(t.port);
    const b = await openWindow(t.port);
    const lockUrl = `${nodeUrl(ID.n22)}/result-lock`;
    expect(await request(a, "POST", lockUrl, {})).toEqual({ status: 200, body: { resultLock: "mine" } });

    // Rule 3: the own lock (a result edit of A) is no reason for a 409; the window decides about UI-010.
    const first = await summarize(a, ID.n22);
    expect(first.status).toBe(202);
    await finishedEvent(a, first.body.requestId);
    expect((await openNode(a, ID.n22)).aiDraft).not.toBeNull();
    expect((await openNode(a, ID.n22)).resultLock).toBe("mine");

    // Rule 2: an AI draft without replaceConfirmed stays protected, also while A holds the lock.
    expect(await summarize(a, ID.n22)).toEqual({ status: 409, body: { error: { code: "replace_confirmation_required" } } });
    expect(await records()).toHaveLength(1);

    // Rule 1: another window's lock refuses the request whatever replaceConfirmed is, and no run starts.
    const startedBefore = b.events.filter((event) => event.name === "ai_request_started").length;
    for (const replaceConfirmed of [false, true]) {
      expect(await summarize(b, ID.n22, replaceConfirmed)).toEqual({
        status: 409,
        body: { error: { code: "result_locked", details: { reason: "other_window" } } },
      });
    }
    expect(await records()).toHaveLength(1);
    expect(b.events.filter((event) => event.name === "ai_request_started")).toHaveLength(startedBefore);
    expect((await openNode(b, ID.n22)).aiRequest).toBeNull();
    // The edit of A is untouched: A still holds the lock and the AI draft is the one A knows.
    const inA = await openNode(a, ID.n22);
    expect(inA.resultLock).toBe("mine");
    expect(inA.aiDraft?.content).toBe(demoAnswers.summarize);
    a.close();
    b.close();
  });

  it("node deleted while the summary runs and the run fails: failed with reason node_deleted, no cause, no log entry", async () => {
    await scenario([{ actions: [{ type: "init" }, { type: "reply", parts: 5, partMs: 300, stopAfter: 2 }, { type: "error", message: "Connection error: fetch failed" }] }]);
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t.port);
    const requested = await summarize(window, ID.n21);
    expect(requested.status).toBe(202);
    expect((await request(window, "DELETE", nodeUrl(ID.n21), {})).status).toBe(200);

    expect(await finishedEvent(window, requested.body.requestId)).toMatchObject({ outcome: "failed", cause: null, saved: false, reason: "node_deleted" });
    expect(t.errorLines).toEqual([]);
    expect(await errorLogEntries()).toEqual([]);
    window.close();
  });

  it("an empty summary (summary_empty) creates no draft and ends failed with unusable_result", async () => {
    vi.stubEnv("RAMIFOLD_FAKE_SCENARIO_FILE", "");
    vi.stubEnv("RAMIFOLD_FAKE_SCENARIO", "summary_empty");
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t.port);
    expect(await summary(window, ID.n22)).toMatchObject({ outcome: "failed", cause: "unusable_result" });
    const detail = await openNode(window, ID.n22);
    expect(detail.aiDraft).toBeNull();
    expect(detail.result).toMatchObject({ versionId: ID.fixed22 });
    window.close();
  });

  it("AC-REQ-041-03: a failed summary (provider_error, not_authenticated) ends failed with its cause; concept, AI draft, chat and plan files stay unchanged", async () => {
    const fail = (message: string) => ({ actions: [{ type: "init" }, { type: "error", message }] });
    await scenario([FAST, fail("API Error: 529 Overloaded"), fail("Invalid API key · Please run /login")]);
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t.port);
    await summary(window, ID.n2);
    const before = await openNode(window, ID.n2);
    const files = await checksums(paths.planDir(PLAN_ID));
    const chats = await chatState();

    for (const cause of ["provider_error", "not_authenticated"]) {
      const requested = await summarize(window, ID.n2, true);
      expect(requested.status).toBe(202);
      expect(await finishedEvent(window, requested.body.requestId)).toMatchObject({ outcome: "failed", cause, saved: false, reason: null });
      const after = await openNode(window, ID.n2);
      expect(after.result).toEqual(before.result);
      expect(after.result).toMatchObject({ versionId: ID.concept2, status: "concept", content: CONCEPT_2 });
      expect(after.aiDraft).toEqual(before.aiDraft);
      expect(after.resultLock).toBe("free");
    }
    expect(await checksums(paths.planDir(PLAN_ID))).toEqual(files);
    expect(await chatState()).toEqual(chats);
    window.close();
  });

  it("DER-57-02: saving with basis ai_draft and the draft id saves the edited text and removes the draft; discarding removes it too", async () => {
    t = await startTestApp({ projectFolder });
    const window = await openWindow(t.port);
    await summary(window, ID.n2);
    const draft = (await openNode(window, ID.n2)).aiDraft!;
    const saved = await request(window, "POST", `${nodeUrl(ID.n2)}/results`, {
      status: "fixed",
      content: `${draft.content}\n\nOK`,
      basis: "ai_draft",
      aiDraftId: draft.draftId,
    });
    expect(saved.status).toBe(201);
    let detail = await openNode(window, ID.n2);
    expect(detail.result).toMatchObject({ status: "fixed", content: `${draft.content}\n\nOK` });
    expect(detail.aiDraft).toBeNull();

    await summary(window, ID.n2);
    const second = (await openNode(window, ID.n2)).aiDraft!;
    expect(await request(window, "DELETE", `${nodeUrl(ID.n2)}/result-lock`, { discardAiDraftId: second.draftId })).toEqual({ status: 200, body: {} });
    detail = await openNode(window, ID.n2);
    expect(detail.aiDraft).toBeNull();
    expect(detail.result).toMatchObject({ status: "fixed" });
    window.close();
  });
});
