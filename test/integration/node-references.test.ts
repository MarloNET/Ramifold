import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths, type AreaPaths } from "../../src/server/area/area-paths";
import { WriteQueue } from "../../src/server/area/write-queue";
import type { ChatViewDto } from "../../src/shared/api-schemas";
import { referenceMarker } from "../../src/shared/node-references";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";
import { referencesOf, withoutReferences } from "../helpers/node-references";
import { withoutOutline } from "../helpers/plan-outline";

// References to other nodes in the chat (#534), over the HTTP interface against the simulated Claude Code with
// recording: what goes with a message, when it goes again, and which state of the result it is.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9P1P1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9P100",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9P110",
  n11: "01JDQ7Z8M3A6Y2W4X5V7T9P111",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9P120",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9P121",
  n211: "01JDQ7Z8M3A6Y2W4X5V7T9P122",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9P123",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9P130",
  n31: "01JDQ7Z8M3A6Y2W4X5V7T9P131",
};
const AT = "2026-12-30T09:00:00.000Z";
const M1 = referenceMarker("1", ID.n1);
const init = { type: "init" };
const reply = { type: "reply", parts: 1, partMs: 10 };
const OK = { actions: [init, reply] };
const BROKEN_OFF = { actions: [init, { ...reply, parts: 2, stopAfter: 1 }, { type: "error", message: "API Error: Connection error (TypeError: fetch failed)" }] };
const COMPACTED = { actions: [init, { type: "compact" }, reply] };
const NOT_SENT = { actions: [init, { type: "error", message: "Invalid API key · Please run /login" }] };
const SESSION_UNKNOWN = { actions: [{ type: "session_unknown" }] };

let projectFolder: string;
let paths: AreaPaths;
let recordDir: string;
let t: TestApp;

/** The steps of fake-claude for the requests 1, 2, … of the test; then the plain answer. */
async function scenario(...requests: unknown[]): Promise<void> {
  await fsp.writeFile(path.join(projectFolder, "scenario.json"), JSON.stringify({ requests, default: OK }));
}

beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-node-references-")));
  paths = areaPaths(projectFolder);
  recordDir = path.join(projectFolder, "record");
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: AT,
    nodes: [
      { id: ID.root, parentId: null, title: "RAG", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen", position: "a0" },
      { id: ID.n11, parentId: ID.n1, title: "Wiki", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", position: "a0" },
      { id: ID.n211, parentId: ID.n21, title: "Größe", position: "a0" },
      { id: ID.n22, parentId: ID.n2, title: "Reranking", position: "a1" },
      { id: ID.n3, parentId: ID.root, title: "Betrieb", position: "a2" },
      { id: ID.n31, parentId: ID.n3, title: "Kosten", position: "a0" },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9P1V1", nodeId: ID.n1, status: "concept", content: "V1-MARKER", createdAt: AT },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9P1V2", nodeId: ID.n11, status: "fixed", content: "CHILD-MARKER", createdAt: AT },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9P1V3", nodeId: ID.n211, status: "fixed", content: "FIXED-CHILD-MARKER", createdAt: AT },
    ],
  });
  await fsp.mkdir(paths.localTmp, { recursive: true });
  await fsp.writeFile(paths.consentJson, JSON.stringify({ confirmedAt: AT, noticeVersion: 1 }));
  await scenario();
  vi.stubEnv("RAMIFOLD_FAKE_RECORD_DIR", recordDir);
  vi.stubEnv("RAMIFOLD_FAKE_SCENARIO_FILE", path.join(projectFolder, "scenario.json"));
  t = await startTestApp({ projectFolder });
});

afterEach(async () => {
  await t.close();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await fsp.rm(projectFolder, { recursive: true, force: true });
});

const nodeUrl = (nodeId: string) => `/api/plans/${PLAN_ID}/nodes/${nodeId}`;
type Method = "GET" | "POST" | "PATCH" | "DELETE";

async function request(method: Method, url: string, body?: unknown) {
  const headers = {
    host: t.host,
    "x-ramifold-instance": TEST_INSTANCE_ID,
    "x-ramifold-window": t.windowHub.open({ write: () => true, on: () => undefined }),
    ...(method === "GET" ? {} : { "content-type": "application/json", "x-ramifold-request-id": crypto.randomUUID() }),
  };
  return t.app.inject({ method, url, headers, payload: body === undefined ? undefined : JSON.stringify(body) });
}

/** A request that must succeed; the parsed body. */
async function call(method: Method, url: string, body?: unknown): Promise<Record<string, unknown>> {
  const response = await request(method, url, body);
  expect(response.statusCode, `${method} ${url}: ${response.body}`).toBeLessThan(300);
  return response.json();
}

type Run = { stdin: string; context: string; resumeId: string | null; forked: boolean };
async function records(): Promise<Run[]> {
  const names = await fsp.readdir(recordDir).catch(() => [] as string[]);
  const runs = names.filter((name) => /^\d+\.json$/.test(name)).sort((a, b) => parseInt(a) - parseInt(b));
  return Promise.all(runs.map(async (name) => JSON.parse(await fsp.readFile(path.join(recordDir, name), "utf8")) as Run));
}

/** An AI request; resolves with its last recorded run once it has ended. */
async function aiRequest(url: string, body: unknown): Promise<Run & { messageId: string }> {
  const { messageId } = await call("POST", url, body);
  await vi.waitFor(() => expect(t.aiRequestCoordinator.running).toBeNull(), { timeout: 15_000, interval: 20 });
  return { ...(await records()).at(-1)!, messageId: messageId as string };
}
/** A chat message in 2.1; every marker in it is a reference. */
const send = (text: string, nodeId = ID.n21) =>
  aiRequest(`${nodeUrl(nodeId)}/chat/messages`, { text, references: [...text.matchAll(/\(node:(\w+)\)/g)].map((match) => match[1]) });
const sendAgain = (messageId: string) => aiRequest(`${nodeUrl(ID.n21)}/chat/resend`, { messageId });
/** The planner's text as the AI got it. */
const textOf = (run: Run) => withoutOutline(withoutReferences(run.stdin));
const historyOf = (run: Run) => /<previous-conversation>[\s\S]*<\/previous-conversation>/.exec(run.context)?.[0] ?? "";

const saveResult = (nodeId: string, content: string, status: "concept" | "fixed" = "concept") =>
  call("POST", `${nodeUrl(nodeId)}/results`, { status, content, basis: "empty", aiDraftId: null });
/** The ancestor 2 is in the context of 2.1, so its change starts a new session with the next message. */
const startNewSession = () => call("PATCH", nodeUrl(ID.n2), { objective: `Neu ${crypto.randomUUID()}` });
const move = (nodeId: string, direction: "up" | "down") => call("POST", `${nodeUrl(nodeId)}/move`, { direction });
const chatFile = async () => {
  const dir = path.join(paths.planDir(PLAN_ID), "chats");
  const files = await fsp.readdir(dir).catch(() => [] as string[]);
  return (await Promise.all(files.sort().map((file) => fsp.readFile(path.join(dir, file), "utf8")))).join("");
};
/** What the AI gets about node 1, changed since the reference, in a session that knows the state of the reference (#537). */
const HINT = '<referenced-nodes>\n<node number="1" title="Datenquellen" changed-since-reference="true"/>\n</referenced-nodes>';
const chatLines = async () => (await chatFile()).trim().split("\n").map((line) => JSON.parse(line) as Record<string, unknown>);

describe("a reference in a chat message (#534)", () => {
  it("the first reference: result and status of the node without its children, a readable text, the same session and context", async () => {
    const before = await send("F0");
    const run = await send(`Passt das zu ${M1}?`);
    expect(referencesOf(run.stdin)).toBe(
      ["<referenced-nodes>", '<node number="1" title="Datenquellen" status="concept, not fixed yet">', "<result>V1-MARKER</result>", "</node>", "</referenced-nodes>"].join("\n"),
    );
    expect(run.stdin).not.toContain("CHILD-MARKER");
    expect(textOf(run)).toBe("Passt das zu #1 (Datenquellen)?");
    expect(run.resumeId).not.toBeNull();
    expect(run.context).toBe(before.context);
    expect(await chatFile()).not.toContain("referenced-nodes");
  });

  it("the content goes once: not with the next message, not with the same reference, not after a change without a new reference", async () => {
    await send(M1);
    expect((await send("F2")).stdin).toBe("F2");
    expect((await send(M1)).stdin).toBe("#1 (Datenquellen)");
    await saveResult(ID.n1, "V2-MARKER");
    const changed = await send("F4");
    expect(referencesOf(changed.stdin)).toBe(HINT);
    expect(changed.stdin).not.toContain("V2-MARKER");
    const again = await send(M1);
    expect(referencesOf(again.stdin)).toContain("V2-MARKER");
    expect(again.resumeId).not.toBeNull();
  });

  it("a new session gets the state of the latest reference, not the state of today", async () => {
    await send(M1);
    await saveResult(ID.n1, "V2-MARKER");
    await startNewSession();
    const run = await send("F2");
    expect(run.resumeId).toBeNull();
    expect(referencesOf(run.stdin)).toContain("V1-MARKER");
    expect(run.stdin).not.toContain("V2-MARKER");
    expect(historyOf(run)).toContain(">#1 (Datenquellen)</message>");
    expect((await send("F3")).stdin).toBe(`${HINT}\n\nF3`);
  });

  it("nodes whose result is in the context: no content; the rest of a node without a result", async () => {
    const markers = [referenceMarker("2", ID.n2), referenceMarker("2.1", ID.n21), referenceMarker("2.1.1", ID.n211), referenceMarker("2.2", ID.n22)];
    const run = await send(markers.join(" "));
    expect(run.context).toContain("FIXED-CHILD-MARKER");
    expect(referencesOf(run.stdin)).toBe('<referenced-nodes>\n<node number="2.2" title="Reranking" status="no result yet">\n</node>\n</referenced-nodes>');
    expect(textOf(run)).toBe("#2 (Retrieval) #2.1 (Chunking) #2.1.1 (Größe) #2.2 (Reranking)");
  });

  it("a marker the planner typed literally stays text", async () => {
    const run = await aiRequest(`${nodeUrl(ID.n21)}/chat/messages`, { text: M1 });
    expect(withoutOutline(run.stdin)).toBe(M1);
    expect((await chatLines())[1]).not.toHaveProperty("references");
  });

  it("an answer that broke off: the content goes again", async () => {
    await scenario(OK, BROKEN_OFF);
    await send("F0");
    await send(M1);
    const next = await send("F2");
    expect(next.resumeId).not.toBeNull();
    expect(referencesOf(next.stdin)).toContain("V1-MARKER");
    expect((await send("F3")).stdin).toBe("F3");
  });

  it("a compacted chat: the content goes again", async () => {
    await scenario(OK, COMPACTED);
    await send(M1);
    expect(referencesOf((await send("F2")).stdin)).toBeNull();
    const next = await send("F3");
    expect(next.resumeId).not.toBeNull();
    expect(referencesOf(next.stdin)).toContain("V1-MARKER");
  });

  it("session_unknown: the fallback run gets the states of all references", async () => {
    await scenario(OK, OK, SESSION_UNKNOWN);
    await send(M1);
    await send(referenceMarker("2.2", ID.n22));
    await saveResult(ID.n1, "V2-MARKER");
    const run = await send("F3");
    const [failed] = (await records()).slice(-2);
    expect(referencesOf(failed!.stdin)).toBe(HINT);
    expect(run.resumeId).toBeNull();
    expect(referencesOf(run.stdin)).toContain("V1-MARKER");
    expect(referencesOf(run.stdin)).toContain('title="Reranking" status="no result yet"');
    expect((await send("F4")).stdin).toBe(`${HINT}\n\nF4`);
  });

  it("session_unknown and the answer of the fallback run broke off: the content goes again", async () => {
    await scenario(OK, SESSION_UNKNOWN, BROKEN_OFF);
    await send(M1);
    const fallback = await send("F2");
    expect(fallback.resumeId).toBeNull();
    expect(referencesOf(fallback.stdin)).toContain("V1-MARKER");
    const next = await send("F3");
    expect(next.resumeId).not.toBeNull();
    expect(referencesOf(next.stdin)).toContain("V1-MARKER");
    expect((await send("F4")).stdin).toBe("F4");
  });

  it("a restart of Ramifold keeps what the session knows", async () => {
    await send(M1);
    await t.close();
    t = await startTestApp({ projectFolder });
    const next = await send("F2");
    expect(next.resumeId).not.toBeNull();
    expect(next.stdin).toBe("F2");
    expect((await send(M1)).stdin).toBe("#1 (Datenquellen)");
  });

  it("every chat knows its own references", async () => {
    await send(M1);
    expect(referencesOf((await send(M1, ID.n22)).stdin)).toContain("V1-MARKER");
    expect((await send("F2")).stdin).toBe("F2");
  });

  it("chat file and session entry without the new fields: #1 stays text, a new reference goes along in the same session", async () => {
    await send("Siehe #1");
    const sessions = JSON.parse(await fsp.readFile(paths.sessionsJson, "utf8")) as { sessions: Record<string, Record<string, unknown>> };
    for (const entry of Object.values(sessions.sessions)) delete entry.knownReferences;
    await fsp.writeFile(paths.sessionsJson, JSON.stringify(sessions));
    const next = await send(M1);
    expect(next.resumeId).not.toBeNull();
    expect(referencesOf(next.stdin)).toContain("V1-MARKER");
    await startNewSession();
    expect(historyOf(await send("F3"))).toContain(">Siehe #1</message>");
  });

  it("the version of the reference is gone, the node exists: the entry says so", async () => {
    await send(M1);
    await saveResult(ID.n1, "V2-MARKER");
    await t.close();
    await fsp.rm(path.join(paths.planDir(PLAN_ID), "results", ID.n1, "01JDQ7Z8M3A6Y2W4X5V7T9P1V1.json"));
    t = await startTestApp({ projectFolder });
    await startNewSession();
    expect(referencesOf((await send("F2")).stdin)).toContain('<node number="1" title="Datenquellen" status="result no longer available" changed-since-reference="true">\n</node>');
  });
});

describe("a referenced node was moved or deleted (#534)", () => {
  // 3 and 3.1 keep their numbers when 1 and 2 change places, so the chat of 3.1 keeps its session.
  const inCosts = (text: string) => send(text, ID.n31);

  it("moved, running session: the older number goes once, without content", async () => {
    await inCosts(M1);
    await move(ID.n1, "down");
    const next = await inCosts("F2");
    expect(next.resumeId).not.toBeNull();
    expect(referencesOf(next.stdin)).toBe('<referenced-nodes>\n<node number="2" title="Datenquellen" previously="#1"/>\n</referenced-nodes>');
    expect((await inCosts("F3")).stdin).toBe("F3");
  });

  it("moved, the answer broke off: the older number goes again, the content only if it was in that request", async () => {
    await scenario(OK, BROKEN_OFF);
    await inCosts(M1);
    await move(ID.n1, "down");
    await inCosts("F2");
    const next = await inCosts("F3");
    expect(referencesOf(next.stdin)).toBe('<referenced-nodes>\n<node number="2" title="Datenquellen" previously="#1"/>\n</referenced-nodes>');
    expect((await inCosts("F4")).stdin).toBe("F4");
  });

  it("moved, the chat was compacted before: older number and content", async () => {
    await scenario(COMPACTED);
    await inCosts(M1);
    await move(ID.n1, "down");
    const next = await inCosts("F2");
    expect(next.resumeId).not.toBeNull();
    expect(referencesOf(next.stdin)).toContain('status="concept, not fixed yet" previously="#1">\n<result>V1-MARKER</result>');
  });

  it("moved, new session: the history names the number of today, the block the older one", async () => {
    await send(`Siehe ${M1}`);
    await move(ID.n1, "down");
    await move(ID.n1, "down");
    const next = await send("F2");
    expect(next.resumeId).toBeNull();
    expect(historyOf(next)).toContain(">Siehe #3 (Datenquellen)</message>");
    expect(referencesOf(next.stdin)).toContain('<node number="3" title="Datenquellen" status="concept, not fixed yet" previously="#1">\n<result>V1-MARKER</result>');
  });

  it("deleted: named once in a running session, in every new session without content", async () => {
    await send(referenceMarker("2.2", ID.n22));
    await call("DELETE", nodeUrl(ID.n22), {});
    const deleted = '<referenced-nodes>\n<node previously="#2.2" status="deleted"/>\n</referenced-nodes>';
    const next = await send("F2");
    expect(next.resumeId).not.toBeNull();
    expect(referencesOf(next.stdin)).toBe(deleted);
    expect((await send("F3")).stdin).toBe("F3");
    await startNewSession();
    const rebuilt = await send("F4");
    expect(referencesOf(rebuilt.stdin)).toBe(deleted);
    expect(historyOf(rebuilt)).toContain(">#2.2 (deleted node)</message>");
  });

  it.each(["deleted", "moved"])("%s before sending: 409 reference_outdated, the chat file is unchanged, no request", async (change) => {
    await send("F1");
    const before = await chatFile();
    await (change === "deleted" ? call("DELETE", nodeUrl(ID.n1), {}) : move(ID.n1, "down"));
    const response = await request("POST", `${nodeUrl(ID.n21)}/chat/messages`, { text: M1, references: [ID.n1] });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ error: { code: "reference_outdated" } });
    expect(await chatFile()).toBe(before);
    expect(await records()).toHaveLength(1);
    expect(t.aiRequestCoordinator.running).toBeNull();
  });

  it("moved by a write job queued before the message: 409 reference_outdated, the chat file is unchanged, no request", async () => {
    await send("F1");
    const before = await chatFile();
    const writeNode = t.areaStore.writeNode.bind(t.areaStore);
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const write = vi.spyOn(t.areaStore, "writeNode").mockImplementation(async (...args) => {
      await held;
      return writeNode(...args);
    });
    const moved = move(ID.n1, "down");
    await vi.waitFor(() => expect(write).toHaveBeenCalled());
    // The message queues its write job behind the held move, while the loaded plan still has the old number.
    const queued = vi.spyOn(WriteQueue.prototype, "write");
    const message = request("POST", `${nodeUrl(ID.n21)}/chat/messages`, { text: M1, references: [ID.n1] });
    await vi.waitFor(() => expect(queued).toHaveBeenCalled());
    release();
    await moved;
    const response = await message;
    expect(response.statusCode).toBe(409);
    expect(response.json()).toMatchObject({ error: { code: "reference_outdated" } });
    expect(await chatFile()).toBe(before);
    expect(await records()).toHaveLength(1);
    expect(t.aiRequestCoordinator.running).toBeNull();
  });
});

describe('"Send again" of a message with a reference (#534)', () => {
  it.each([
    ["not sent", NOT_SENT],
    ["an incomplete answer", BROKEN_OFF],
  ])("after %s: the state of today, which then counts", async (_label, step) => {
    await scenario(OK, step);
    await send("F1");
    const { messageId } = await send(M1);
    await saveResult(ID.n1, "V2-MARKER");
    const again = await sendAgain(messageId);
    expect(referencesOf(again.stdin)).toContain("V2-MARKER");
    expect(textOf(again)).toBe("#1 (Datenquellen)");
    const lines = await chatLines();
    const question = lines.find((line) => line.id === messageId)!;
    const start = lines.filter((line) => line.t === "ai_start" && line.replyTo === messageId).at(-1)!;
    expect(question.references).toEqual([{ nodeId: ID.n1, resultVersionId: "01JDQ7Z8M3A6Y2W4X5V7T9P1V1", title: "Datenquellen" }]);
    expect(start.references).toEqual([{ nodeId: ID.n1, resultVersionId: expect.not.stringMatching("01JDQ7Z8M3A6Y2W4X5V7T9P1V1") }]);

    await saveResult(ID.n1, "V3-MARKER");
    await startNewSession();
    const next = await send("F3");
    expect(next.resumeId).toBeNull();
    expect(referencesOf(next.stdin)).toContain("V2-MARKER");
  });

  it("the node was moved: it is sent with the number of today", async () => {
    await scenario(NOT_SENT);
    const { messageId } = await send(M1, ID.n31);
    await move(ID.n1, "down");
    const again = await aiRequest(`${nodeUrl(ID.n31)}/chat/resend`, { messageId });
    expect(textOf(again)).toBe("#2 (Datenquellen)");
    expect(referencesOf(again.stdin)).toContain("V1-MARKER");
  });

  it("the node was deleted: the message is sent anyway", async () => {
    await scenario(NOT_SENT);
    const { messageId } = await send(`Passt ${M1}?`);
    await call("DELETE", nodeUrl(ID.n1), {});
    const again = await sendAgain(messageId);
    expect(textOf(again)).toBe("Passt #1 (deleted node)?");
    expect((await chatLines()).find((line) => line.t === "ai_start")!.references).toEqual([]);
  });
});

describe.each([
  ["suggest", "suggestions/request", {}],
  ["summarize", "summary/request", { replaceConfirmed: false }],
])("%s after a reference in the chat (#534)", (_kind, route, body) => {
  const run = () => aiRequest(`${nodeUrl(ID.n21)}/${route}`, body);
  const sessions = () => fsp.readFile(paths.sessionsJson, "utf8");

  it("a fork of a session that knows the node gets no block, after a change only the hint (#537)", async () => {
    await send(M1);
    const forked = await run();
    expect(forked.forked).toBe(true);
    expect(referencesOf(forked.stdin)).toBeNull();
    await saveResult(ID.n1, "V2-MARKER");
    const changed = await aiRequest(`${nodeUrl(ID.n21)}/${route}`, route.startsWith("summary") ? { replaceConfirmed: true } : body);
    expect(changed.forked).toBe(true);
    expect(referencesOf(changed.stdin)).toBe(HINT);
  });

  it("a fork after an aborted answer gets the content and does not change sessions.json", async () => {
    await scenario(OK, BROKEN_OFF);
    await send("F0");
    await send(M1);
    const before = await sessions();
    for (let i = 0; i < 2; i += 1) {
      const forked = await aiRequest(`${nodeUrl(ID.n21)}/${route}`, route.startsWith("summary") ? { replaceConfirmed: true } : body);
      expect(forked.forked).toBe(true);
      expect(referencesOf(forked.stdin)).toContain("V1-MARKER");
    }
    expect(await sessions()).toBe(before);
  });

  it("a new session gets the state of the latest reference", async () => {
    await send(`Siehe ${M1}`);
    await saveResult(ID.n1, "V2-MARKER");
    await startNewSession();
    const fresh = await run();
    expect(fresh).toMatchObject({ resumeId: null, forked: false });
    expect(referencesOf(fresh.stdin)).toContain("V1-MARKER");
    expect(fresh.stdin).not.toContain("V2-MARKER");
    expect(historyOf(fresh)).toContain(">Siehe #1 (Datenquellen)</message>");
  });

  it("the fallback run after session_unknown gets all states", async () => {
    await scenario(OK, OK, SESSION_UNKNOWN);
    await send(M1);
    await send(referenceMarker("2.2", ID.n22));
    const rebuilt = await run();
    const [failed] = (await records()).slice(-2);
    expect(referencesOf(failed!.stdin)).toBeNull();
    expect(rebuilt).toMatchObject({ resumeId: null, forked: false });
    expect(referencesOf(rebuilt.stdin)).toContain("V1-MARKER");
    expect(referencesOf(rebuilt.stdin)).toContain('title="Reranking" status="no result yet"');
  });
});

describe("GET …/context (#534)", () => {
  it("shows the referenced nodes only if they go with the next request, exactly as they are sent then", async () => {
    const preview = async () => (await call("GET", `${nodeUrl(ID.n21)}/context`)).references;
    expect(await preview()).toBeNull();
    await send(M1);
    expect(await preview()).toBeNull();
    await startNewSession();
    const shown = await preview();
    expect(shown).toContain("V1-MARKER");
    expect(referencesOf((await send("F2")).stdin)).toBe(shown);
    expect(await preview()).toBeNull();
  });
});

describe("a referenced node changed since (#537)", () => {
  /** What the chat of 2.1 shows as outdated, per question. */
  const outdated = async () =>
    ((await call("GET", nodeUrl(ID.n21))).chat as ChatViewDto).entries.flatMap((entry) => (entry.kind === "planner" ? [entry.outdatedReferences] : []));

  it("the chat marks a changed node; a new reference is not marked", async () => {
    await send(M1);
    expect(await outdated()).toEqual([[]]);
    await saveResult(ID.n1, "V2-MARKER");
    await send(M1);
    expect(await outdated()).toEqual([[{ nodeId: ID.n1, state: "changed", title: "Datenquellen" }], []]);
  });

  it("number, title, description and saving without a change do not count", async () => {
    await send(M1);
    await move(ID.n1, "down");
    await call("PATCH", nodeUrl(ID.n1), { title: "Quellen" });
    await call("PATCH", nodeUrl(ID.n1), { objective: "Neue Beschreibung" });
    await saveResult(ID.n1, "V1-MARKER");
    expect(await outdated()).toEqual([[]]);
  });

  it("a deleted node is named with its title at the time of the reference", async () => {
    await send(M1);
    await call("DELETE", nodeUrl(ID.n1), {});
    expect(await outdated()).toEqual([[{ nodeId: ID.n1, state: "deleted", title: "Datenquellen" }]]);
  });

  it("a change starts no AI request", async () => {
    await send(M1);
    const before = (await records()).length;
    await saveResult(ID.n1, "V2-MARKER");
    await outdated();
    expect(t.aiRequestCoordinator.running).toBeNull();
    expect(await records()).toHaveLength(before);
  });

  it("every message carries the hint until the planner refers to the node again; the session stays", async () => {
    const { resumeId } = (await send(M1), await send("F1"));
    await saveResult(ID.n1, "V2-MARKER");
    for (const text of ["F2", "F3"]) {
      const run = await send(text);
      expect(run.stdin).toContain(`${HINT}\n\n${text}`);
      expect(run.stdin).not.toContain("V2-MARKER");
      expect(run.resumeId).toBe(resumeId);
    }
    const again = await send(M1);
    expect(referencesOf(again.stdin)).toContain("V2-MARKER");
    expect(again.stdin).not.toContain("changed-since-reference");
    expect((await send("F5")).stdin).toBe("F5");
  });

  it("the hint goes again after an answer that broke off", async () => {
    await scenario(OK, BROKEN_OFF);
    await send(M1);
    await saveResult(ID.n1, "V2-MARKER");
    expect(referencesOf((await send("F2")).stdin)).toBe(HINT);
    expect(referencesOf((await send("F3")).stdin)).toBe(HINT);
  });

  it('"Send again" after a change takes the new state without the hint', async () => {
    await scenario(NOT_SENT);
    const { messageId } = await send(M1);
    await saveResult(ID.n1, "V2-MARKER");
    const again = await sendAgain(messageId);
    expect(referencesOf(again.stdin)).toContain("V2-MARKER");
    expect(again.stdin).not.toContain("changed-since-reference");
    expect(await outdated()).toEqual([[]]);
  });

  it("GET …/context shows the hint exactly as it is sent", async () => {
    await send(M1);
    await saveResult(ID.n1, "V2-MARKER");
    expect((await call("GET", `${nodeUrl(ID.n21)}/context`)).references).toBe(HINT);
    expect(referencesOf((await send("F2")).stdin)).toBe(HINT);
  });
});
