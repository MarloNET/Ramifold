import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";
import { withoutOutline } from "../helpers/plan-outline";

// A changed result of an ancestor reaches the AI with the next chat message (task #120, story #50): AC-REQ-035-01
// against the simulated Claude Code with recording. The changed fingerprint makes a new session with the whole earlier
// chat (TechSpec 2.8, row "anderer Fingerabdruck"); the chats of other nodes are in no record (end-to-end addition to
// AC-REQ-034-01).

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9KFP1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9KF00",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9KF10",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9KF20",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9KF21",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9KF22",
  n23: "01JDQ7Z8M3A6Y2W4X5V7T9KF23",
};
const CONCEPT_A = "Konzept A: reine Vektorsuche";
const CONCEPT_B = "Konzept B: hybride Suche aus BM25 und Vektorsuche";
const AT = "2026-11-24T09:00:00.000Z";
/** The chats of the root, 2, 2.1 and 2.3, each with its marker. */
const MARKED = [
  { nodeId: ID.root, marker: "MARKER-root", chatId: "01JDQ7Z8M3A6Y2W4X5V7T9KFC0" },
  { nodeId: ID.n2, marker: "MARKER-2", chatId: "01JDQ7Z8M3A6Y2W4X5V7T9KFC2" },
  { nodeId: ID.n21, marker: "MARKER-2.1", chatId: "01JDQ7Z8M3A6Y2W4X5V7T9KFC3" },
  { nodeId: ID.n23, marker: "MARKER-2.3", chatId: "01JDQ7Z8M3A6Y2W4X5V7T9KFC4" },
];
/** fake-claude: request 1 answers, request 2 fails as not signed in (the question stays not sent), then answers. */
const OK = { actions: [{ type: "init" }, { type: "reply", parts: 1, partMs: 10 }] };
const SCENARIO = { requests: [OK, { actions: [{ type: "init" }, { type: "error", message: "Invalid API key · Please run /login" }] }], default: OK };

let projectFolder: string;
let recordDir: string;
let t: TestApp | undefined;

/** Plan root, 1, 2 "Retrieval" with concept A and children 2.1 to 2.3; the chats of the root, 2, 2.1, 2.3 hold markers. */
beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-context-freshness-")));
  recordDir = path.join(projectFolder, "record");
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: AT,
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1", objective: "Retrieval planen" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", position: "a0" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding-Modell", position: "a1", objective: "Welches Embedding-Modell nutzen wir?" },
      { id: ID.n23, parentId: ID.n2, title: "Reranking", position: "a2" },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9KFV1", nodeId: ID.n2, status: "concept", content: CONCEPT_A, createdAt: AT }],
    chats: MARKED.map(({ nodeId, marker, chatId }, index) => ({
      id: chatId,
      nodeId,
      createdAt: AT,
      events: [{ t: "planner_message", id: `01JDQ7Z8M3A6Y2W4X5V7T9KFM${index}`, text: marker, at: AT }],
    })),
  });
  // Data notice confirmed (TechSpec 2.11), so that the messages are sent at once.
  const paths = areaPaths(projectFolder);
  await fsp.mkdir(paths.localTmp, { recursive: true });
  await fsp.writeFile(paths.consentJson, JSON.stringify({ confirmedAt: AT, noticeVersion: 1 }));
  const scenarioFile = path.join(projectFolder, "scenario.json");
  await fsp.writeFile(scenarioFile, JSON.stringify(SCENARIO));
  vi.stubEnv("RAMIFOLD_FAKE_RECORD_DIR", recordDir);
  vi.stubEnv("RAMIFOLD_FAKE_SCENARIO_FILE", scenarioFile);
});

afterEach(async () => {
  await t?.close();
  t = undefined;
  vi.unstubAllEnvs();
  await fsp.rm(projectFolder, { recursive: true, force: true });
});

function headersOf(app: TestApp) {
  const windowId = app.windowHub.open({ write: () => true, on: () => undefined });
  return {
    host: app.host,
    "x-ramifold-instance": TEST_INSTANCE_ID,
    "x-ramifold-window": windowId,
    "content-type": "application/json",
    "x-ramifold-request-id": crypto.randomUUID(),
  };
}

const nodeUrl = (nodeId: string) => `/api/plans/${PLAN_ID}/nodes/${nodeId}`;
const post = (app: TestApp, url: string, body: unknown) => app.app.inject({ method: "POST", url, headers: headersOf(app), payload: JSON.stringify(body) });
const get = (app: TestApp, url: string) => app.app.inject({ method: "GET", url, headers: headersOf(app) });

type Entry = { kind: string; id: string; text: string; status: string };
type Run = { stdin: string; context: string; resumeId: string | null; forked: boolean };

async function entries(app: TestApp): Promise<Entry[]> {
  return ((await get(app, nodeUrl(ID.n22))).json() as { chat: { entries: Entry[] } }).chat.entries;
}

/** Sends a message in 2.2 and waits until the request has ended (no AI request runs any more). */
async function send(app: TestApp, text: string): Promise<void> {
  expect((await post(app, `${nodeUrl(ID.n22)}/chat/messages`, { text })).statusCode).toBe(202);
  await vi.waitFor(() => expect(app.aiRequestCoordinator.running).toBeNull(), { timeout: 15_000, interval: 20 });
}

async function records(): Promise<Run[]> {
  const names = await fsp.readdir(recordDir).catch(() => [] as string[]);
  const runs = names.filter((name) => /^\d+\.json$/.test(name)).sort((a, b) => parseInt(a) - parseInt(b));
  return Promise.all(runs.map(async (name) => JSON.parse(await fsp.readFile(path.join(recordDir, name), "utf8")) as Run));
}

/** The `<message>` elements of `<previous-conversation>` in a context file, as `from:text`. */
function history(context: string): string[] {
  return [...context.matchAll(/<message from="(planner|ai)" at="[^"]*"(?: status="[^"]*")?>([\s\S]*?)<\/message>/g)].map(([, from, text]) => `${from}:${text}`);
}

describe("context fresh on every request (REQ-035)", () => {
  it("AC-REQ-035-01: 2.2 with a running session and 3 messages; the result of 2 changes from concept A to B, the next message gets B in a new session with the whole chat; no other node's chat is recorded", async () => {
    t = await startTestApp({ projectFolder });
    // The 3 messages of 2.2: a question with its answer (the session starts), then a question that is not sent.
    await send(t, "Welche Embedding-Modelle kommen in Frage?");
    await send(t, "Und welches für deutsche Texte?");
    const before = await entries(t);
    expect(before.map((entry) => `${entry.kind}:${entry.status}`)).toEqual(["planner:sent", "ai:complete", "planner:not_sent"]);
    let runs = await records();
    expect(runs).toHaveLength(2);
    expect(runs[0]).toMatchObject({ resumeId: null, forked: false });
    expect(runs[0]!.context).toContain(`<result status="concept, not fixed yet">${CONCEPT_A}</result>`);
    // The session is running: the next message would resume it.
    expect(runs[1]).toMatchObject({ resumeId: expect.any(String), forked: false });
    const sessionId = runs[1]!.resumeId;
    expect((await get(t, `${nodeUrl(ID.n22)}/context`)).json()).toMatchObject({ sessionMode: "resume" });

    const saved = await post(t, `${nodeUrl(ID.n2)}/results`, { status: "concept", content: CONCEPT_B, basis: "saved", aiDraftId: null });
    expect(saved.statusCode).toBe(201);
    await send(t, "Passt das zur neuen Suche?");

    runs = await records();
    expect(runs).toHaveLength(3);
    const latest = runs[2]!;
    expect(latest).toMatchObject({ resumeId: null, forked: false });
    expect(withoutOutline(latest.stdin)).toBe("Passt das zur neuen Suche?");
    expect(latest.context).toContain(
      `<ancestor number="2" title="Retrieval">\n<objective>Retrieval planen</objective>\n<result status="concept, not fixed yet">${CONCEPT_B}</result>`,
    );
    expect(latest.context).not.toContain(CONCEPT_A);
    // The whole earlier chat as history (the question that was not sent is never part of it, TechSpec 2.8).
    expect(history(latest.context)).toEqual([`planner:${before[0]!.text}`, `ai:${before[1]!.text}`]);
    const after = await entries(t);
    // The 3 earlier messages stay (only the derived "resendable" of the old question changes, it is not the latest).
    const saved3 = (list: Entry[]) => list.map(({ kind, id, text, status }) => ({ kind, id, text, status }));
    expect(saved3(after.slice(0, 3))).toEqual(saved3(before));
    expect(after.at(-1)).toMatchObject({ kind: "ai", status: "complete", sessionRebuilt: false });

    // The next message resumes the new session, not the one from before the change.
    await send(t, "Danke.");
    const resumed = (await records()).at(-1)!;
    expect(resumed.resumeId).not.toBeNull();
    expect(resumed.resumeId).not.toBe(sessionId);
    expect(resumed.context).toContain(CONCEPT_B);

    // Chats of other nodes are in no record (AC-REQ-034-01, end to end).
    for (const run of await records()) for (const { marker } of MARKED) expect(run.context).not.toContain(marker);
    // A changed fingerprint is no lost session: no MSG-008 and no ai_session_rebuilt (TechSpec 2.8).
    expect(t.errorLines.join("\n")).not.toContain("ai_session_rebuilt");
  });
});
