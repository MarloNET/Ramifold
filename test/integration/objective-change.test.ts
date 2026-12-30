import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";
import { withoutOutline } from "../helpers/plan-outline";

// A changed objective is part of the context from the next AI request on and creates no result version (task #84,
// story #26): AC-REQ-013-01 against the simulated Claude Code with recording, AC-REQ-013-02 with `results/` before
// and after. TechSpec 2.4 ("Auftrag ändern"), 2.8 (context), 6.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RYP1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RYA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RYA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RYA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RYA3",
};
const OLD_OBJECTIVE = "Retrieval planen";
const NEW_OBJECTIVE = "Hybrid-Retrieval planen";
const CHAT_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RYC0";
const RESULT_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RYV1";
/** The 3 earlier chat messages of 2.1: question, answer, and a question that was not sent (not signed in). */
const MESSAGES = ["Wie groß sollen die Chunks sein?", "Etwa 512 Tokens mit Überlappung.", "Und für Tabellen?"];
const QUESTION = "Passt das zum neuen Auftrag?";
const q = (n: number) => `01JDQ7Z8M3A6Y2W4X5V7T9RYQ${n}`;

let projectFolder: string;
let recordDir: string;
let t: TestApp | undefined;

/** Node 2 "Retrieval" with objective "Retrieval planen" and a concept; its child 2.1 "Chunking" with 3 messages. */
beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-objective-change-")));
  recordDir = path.join(projectFolder, "record");
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1", objective: OLD_OBJECTIVE },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", position: "a0" },
    ],
    results: [{ id: RESULT_ID, nodeId: ID.n2, status: "concept", content: "BM25 und Vektorsuche kombinieren", createdAt: "2026-11-24T10:00:00.000Z" }],
    chats: [
      {
        id: CHAT_ID,
        nodeId: ID.n21,
        createdAt: "2026-11-24T09:42:00.000Z",
        events: [
          { t: "planner_message", id: q(1), text: MESSAGES[0], at: "2026-11-24T09:42:00.000Z" },
          { t: "ai_start", id: q(2), replyTo: q(1), sessionRebuilt: false, at: "2026-11-24T09:42:05.000Z" },
          { t: "ai_text", id: q(2), text: MESSAGES[1] },
          { t: "ai_end", id: q(2), status: "complete", at: "2026-11-24T09:42:20.000Z" },
          { t: "planner_message", id: q(3), text: MESSAGES[2], at: "2026-11-24T09:44:00.000Z" },
          { t: "planner_status", id: q(3), status: "not_sent", cause: "not_authenticated", at: "2026-11-24T09:44:01.000Z" },
        ],
      },
    ],
  });
  // Data notice confirmed (TechSpec 2.11), so that the message is sent at once.
  const paths = areaPaths(projectFolder);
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

const post = (app: TestApp, method: "PATCH" | "POST", url: string, body: unknown) =>
  app.app.inject({ method, url, headers: headersOf(app), payload: JSON.stringify(body) });
const editObjective = (app: TestApp, nodeId: string, objective: string) => post(app, "PATCH", `/api/plans/${PLAN_ID}/nodes/${nodeId}`, { objective });

const planDir = () => path.join(projectFolder, ".ramifold", "plans", PLAN_ID);
const chatFile = () => path.join(planDir(), "chats", `${CHAT_ID}.jsonl`);

async function records(): Promise<Array<{ stdin: string; context: string }>> {
  const names = await fsp.readdir(recordDir).catch(() => [] as string[]);
  const runs = names.filter((name) => /^\d+\.json$/.test(name)).sort((a, b) => parseInt(a) - parseInt(b));
  return Promise.all(runs.map(async (name) => JSON.parse(await fsp.readFile(path.join(recordDir, name), "utf8"))));
}

describe("changing the objective (REQ-013)", () => {
  it("AC-REQ-013-01: after the objective of 2 changes to Hybrid-Retrieval planen, the next request in 2.1 gets it in its context; the 3 earlier messages stay", async () => {
    t = await startTestApp({ projectFolder });
    const chatBefore = await fsp.readFile(chatFile(), "utf8");
    expect((await editObjective(t, ID.n2, NEW_OBJECTIVE)).statusCode).toBe(200);

    const sent = await post(t, "POST", `/api/plans/${PLAN_ID}/nodes/${ID.n21}/chat/messages`, { text: QUESTION });
    expect(sent.statusCode).toBe(202);
    await vi.waitFor(async () => expect(await fsp.readFile(chatFile(), "utf8")).toMatch(/"t":"ai_end"[^\n]*"status":"complete"[^\n]*\n$/), {
      timeout: 15_000,
      interval: 20,
    });

    // Exactly one run: its context holds the new objective of the ancestor 2 and not the old one.
    const runs = await records();
    expect(runs).toHaveLength(1);
    expect(withoutOutline(runs[0]!.stdin)).toBe(QUESTION);
    const context = runs[0]!.context;
    expect(context).toContain(`<ancestor number="2" title="Retrieval">\n<objective>${NEW_OBJECTIVE}</objective>`);
    expect(context).toContain('<current-node number="2.1" title="Chunking">');
    // "Retrieval planen" only as part of "Hybrid-Retrieval planen".
    expect(context.match(/Retrieval planen/g)).toHaveLength(1);
    expect(context).not.toContain(`<objective>${OLD_OBJECTIVE}</objective>`);

    // The 3 earlier messages are unchanged: the chat file only got the new question and answer appended.
    const chatAfter = await fsp.readFile(chatFile(), "utf8");
    expect(chatAfter.startsWith(chatBefore)).toBe(true);
    const appended = chatAfter.slice(chatBefore.length).split("\n").filter(Boolean).map((line) => JSON.parse(line) as { t: string; text?: string });
    expect(appended[0]).toMatchObject({ t: "planner_message", text: QUESTION });
    expect(appended.map((line) => line.t)).not.toContain("planner_status");
  });

  it("AC-REQ-013-02: changing the objective of node 2 with a saved result creates no new result version", async () => {
    t = await startTestApp({ projectFolder });
    const resultsDir = path.join(planDir(), "results");
    const before = await checksums(resultsDir);
    expect(Object.keys(before).sort()).toEqual([ID.n2, path.join(ID.n2, `${RESULT_ID}.json`)]);

    expect((await editObjective(t, ID.n2, NEW_OBJECTIVE)).statusCode).toBe(200);

    expect(await checksums(resultsDir)).toEqual(before);
    expect(await records()).toEqual([]);
  });
});
