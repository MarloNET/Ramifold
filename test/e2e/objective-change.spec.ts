import fsp from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { withoutOutline } from "../helpers/plan-outline";
import { expect, expectNoAxeViolations, nodeAction, ramifoldTest } from "./fixtures";

// A changed objective is part of the context from the next AI request on and creates no result version (task #84,
// story #26). AC-REQ-013-01, AC-REQ-013-02; TechSpec 2.4 ("Auftrag ändern"), 2.8 (context), 6 (fake-claude recording).

/** fake-claude records every run (context file, stdin) in the project folder, outside `.ramifold/`. */
const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record") }),
});

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9RXP1", title: "Eigenes produktives RAG" };
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RXA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RXA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RXA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RXA3",
};
const OLD_OBJECTIVE = "Retrieval planen";
const NEW_OBJECTIVE = "Hybrid-Retrieval planen";
const RESULT = { id: "01JDQ7Z8M3A6Y2W4X5V7T9RXV1", content: "BM25 und Vektorsuche kombinieren" };
/** The 3 earlier chat messages of 2.1: question, answer, and a question that was not sent (not signed in). */
const MESSAGES = ["Wie groß sollen die Chunks sein?", "Etwa 512 Tokens mit Überlappung.", "Und für Tabellen?"];
const QUESTION = "Passt das zum neuen Auftrag?";
const CHAT_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RXC0";

/** Node 2 "Retrieval" with objective "Retrieval planen" and a concept; its child 2.1 "Chunking" with 3 messages. */
async function seed(projectFolder: string) {
  const q = (n: number) => `01JDQ7Z8M3A6Y2W4X5V7T9RXQ${n}`;
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: PLAN.title, position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1", objective: OLD_OBJECTIVE },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", position: "a0" },
    ],
    results: [{ id: RESULT.id, nodeId: ID.n2, status: "concept", content: RESULT.content, createdAt: "2026-11-24T10:00:00.000Z" }],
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
  // Data notice confirmed (TechSpec 2.11), so that Send sends at once.
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

test.beforeEach(async ({ project }) => {
  await seed(project.dir);
});

const planDir = (projectFolder: string) => path.join(projectFolder, ".ramifold", "plans", PLAN.planId);
const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const objectiveBlock = (page: Page) => page.getByRole("region", { name: "Objective" });
const chatMessages = (page: Page) => page.getByRole("log").locator(".chat-message");

/** Opens the plan (waiting for its consent) and selects node 2. */
async function openNode2(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${PLAN.planId}`);
  await consent;
  await treeRow(page, "2 Retrieval, Concept").click();
  await expect(heading(page)).toHaveText("2 Retrieval");
  await expect(objectiveBlock(page).getByText(OLD_OBJECTIVE, { exact: true })).toBeVisible();
}

/** Changes the objective of the selected node with the node action "Edit objective" (UI-006). */
async function editObjective(page: Page, objective: string) {
  await (await nodeAction(page, "Edit objective")).click();
  const form = page.getByRole("dialog");
  await form.getByRole("textbox", { name: "Objective" }).fill(objective);
  await form.getByRole("button", { name: "Save objective" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  await expect(objectiveBlock(page).getByText(objective, { exact: true })).toBeVisible();
  await expectNoAxeViolations(page);
}

/** The recorded runs of fake-claude, in order. */
async function recordedRuns(projectFolder: string): Promise<Array<{ context: string | null; stdin: string }>> {
  const dir = path.join(projectFolder, "record");
  const names = (await fsp.readdir(dir).catch(() => [] as string[])).filter((name) => /^\d+\.json$/.test(name));
  names.sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));
  return Promise.all(names.map(async (name) => JSON.parse(await fsp.readFile(path.join(dir, name), "utf8"))));
}

test("AC-REQ-013-01: after the objective of 2 changes to Hybrid-Retrieval planen, the next request in 2.1 has the new objective in its context; the 3 earlier messages stay", async ({
  page,
  project,
}) => {
  const chatFile = path.join(planDir(project.dir), "chats", `${CHAT_ID}.jsonl`);
  const chatBefore = await fsp.readFile(chatFile, "utf8");
  await openNode2(page);
  await editObjective(page, NEW_OBJECTIVE);

  // Send a message in 2.1.
  await treeRow(page, "2.1 Chunking, No result yet").click();
  await expect(heading(page)).toHaveText("2.1 Chunking");
  await expect(chatMessages(page)).toHaveCount(3);
  const accepted = page.waitForResponse((response) => response.url().endsWith("/chat/messages"));
  await page.getByRole("textbox", { name: "Message" }).fill(QUESTION);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  expect((await accepted).status()).toBe(202);
  await expect(chatMessages(page)).toHaveCount(5);
  await expect(chatMessages(page).nth(4)).toHaveAttribute("data-sender", "ai");

  // Exactly one run: the context given to it holds the new objective of the parent 2, not the old one.
  await expect.poll(async () => (await recordedRuns(project.dir)).length).toBe(1);
  const [run] = await recordedRuns(project.dir);
  expect(withoutOutline(run!.stdin)).toBe(QUESTION);
  const context = run!.context!;
  expect(context).toContain(`<ancestor number="2" title="Retrieval">\n<objective>${NEW_OBJECTIVE}</objective>`);
  // "Retrieval planen" only as part of "Hybrid-Retrieval planen".
  expect(context.match(/Retrieval planen/g)).toHaveLength(1);
  expect(context).not.toContain(`<objective>${OLD_OBJECTIVE}</objective>`);

  // The 3 earlier messages are unchanged: in the chat file (the new question and answer are only appended) …
  const chatAfter = await fsp.readFile(chatFile, "utf8");
  expect(chatAfter.startsWith(chatBefore)).toBe(true);
  expect(chatAfter.length).toBeGreaterThan(chatBefore.length);
  // … and in the chat of 2.1, also after reloading the window.
  for (const [index, text] of MESSAGES.entries()) await expect(chatMessages(page).nth(index)).toContainText(text);
  await page.reload();
  await treeRow(page, "2.1 Chunking, No result yet").click();
  await expect(heading(page)).toHaveText("2.1 Chunking");
  await expect(chatMessages(page)).toHaveCount(5);
  for (const [index, text] of MESSAGES.entries()) await expect(chatMessages(page).nth(index)).toContainText(text);
  await expect(chatMessages(page).nth(3)).toContainText(QUESTION);
});

test("AC-REQ-013-02: changing the objective of node 2 with a saved result creates no new result version", async ({ page, project }) => {
  const resultsDir = path.join(planDir(project.dir), "results");
  const before = await checksums(resultsDir);
  expect(Object.keys(before)).toEqual([ID.n2, path.join(ID.n2, `${RESULT.id}.json`)]);
  await openNode2(page);
  await expect(page.getByRole("region", { name: "Result" }).getByText(RESULT.content, { exact: true })).toBeVisible();

  await editObjective(page, NEW_OBJECTIVE);

  // `results/` holds the same version file with the same bytes; the node shows the same result.
  expect(await checksums(resultsDir)).toEqual(before);
  await expect(treeRow(page, "2 Retrieval, Concept")).toBeVisible();
  await expect(page.getByRole("region", { name: "Result" }).getByText(RESULT.content, { exact: true })).toBeVisible();
  await page.reload();
  await treeRow(page, "2 Retrieval, Concept").click();
  await expect(objectiveBlock(page).getByText(NEW_OBJECTIVE, { exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Result" }).getByText(RESULT.content, { exact: true })).toBeVisible();
  expect(await checksums(resultsDir)).toEqual(before);
  // No AI request was made.
  expect(await recordedRuns(project.dir)).toEqual([]);
});
