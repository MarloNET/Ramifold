import fsp from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, expectNoAxeViolations, nodeAction, ramifoldTest as test } from "./fixtures";

// Stable node identity (REQ-016): chat and result stay with their node when siblings are swapped, a node is renamed
// and a sibling before them is deleted. TechSpec 2.4 (AC-REQ-016-01), 3.1; story #29, task #88.

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9RAP1", title: "Eigenes produktives RAG" };
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RAA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RAA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RAA2",
  chunking: "01JDQ7Z8M3A6Y2W4X5V7T9RAA3",
  embedding: "01JDQ7Z8M3A6Y2W4X5V7T9RAA4",
  reranking: "01JDQ7Z8M3A6Y2W4X5V7T9RAA5",
};
const ROOT_ROW = `${PLAN.title}, No result yet`;

/** What each node shows in its chat and result area; no text is part of another one. */
const CONTENT = {
  chunking: { result: "Absätze mit 512 Tokens", question: "Wie groß sollen die Chunks sein?", answer: "Etwa 512 Tokens je Absatz." },
  embedding: { result: "bge-m3 lokal", question: "Welches Embedding-Modell passt?", answer: "bge-m3 für deutsche Texte." },
  reranking: { result: "Cross-Encoder", question: "Brauchen wir Reranking?", answer: "Ja, mit einem Cross-Encoder." },
};
type Key = keyof typeof CONTENT;

const at = "2026-11-04T09:00:00.000Z";
function chat(key: Key, nodeId: string, n: number) {
  const id = (suffix: string) => `01JDQ7Z8M3A6Y2W4X5V7T9RA${suffix}${n}`;
  return {
    id: id("C"),
    nodeId,
    createdAt: at,
    events: [
      { t: "planner_message", id: id("M"), text: CONTENT[key].question, at },
      { t: "planner_status", id: id("M"), status: "sent", at },
      { t: "ai_start", id: id("N"), replyTo: id("M"), sessionRebuilt: false, at },
      { t: "ai_text", id: id("N"), text: CONTENT[key].answer },
      { t: "ai_end", id: id("N"), status: "complete", at },
    ],
  };
}

/** Node 2 "Retrieval" with 2.1 Chunking (concept), 2.2 Embedding-Modell (fixed plan), 2.3 Reranking (concept), each with an own chat. */
async function seedPlan(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: PLAN.title, position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.chunking, parentId: ID.n2, title: "Chunking", position: "a0" },
      { id: ID.embedding, parentId: ID.n2, title: "Embedding-Modell", position: "a1" },
      { id: ID.reranking, parentId: ID.n2, title: "Reranking", position: "a2" },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RAF1", nodeId: ID.chunking, status: "concept", content: CONTENT.chunking.result, createdAt: at },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RAF2", nodeId: ID.embedding, status: "fixed", content: CONTENT.embedding.result, createdAt: at },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RAF3", nodeId: ID.reranking, status: "concept", content: CONTENT.reranking.result, createdAt: at },
    ],
    chats: [chat("chunking", ID.chunking, 1), chat("embedding", ID.embedding, 2), chat("reranking", ID.reranking, 3)],
  });
}

test.beforeEach(async ({ project }) => {
  await seedPlan(project.dir);
});

const planDir = (projectFolder: string) => path.join(projectFolder, ".ramifold", "plans", PLAN.planId);
const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
/** An entry of the ⋯ menu of the node header, after opening the menu (TechSpec 2.19 "Knotenkopf"). */
const action = (page: Page, name: string) => nodeAction(page, name);

async function rowNames(page: Page) {
  return tree(page).getByRole("row").evaluateAll((elements) => elements.map((e) => e.getAttribute("aria-label")));
}

/** Selects the node of the row and waits for its header. */
async function selectNode(page: Page, row: string, heading: string) {
  await treeRow(page, row).click();
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
}

/** The node area shows exactly the chat and result of `key` and none of the other nodes. */
async function expectShowsContentOf(page: Page, key: Key) {
  const main = page.getByRole("main");
  for (const [other, content] of Object.entries(CONTENT)) {
    for (const text of [content.result, content.question, content.answer]) {
      await expect(main.getByText(text, { exact: true })).toHaveCount(other === key ? 1 : 0);
    }
  }
}

/** Result and chat files of a node, with their contents: the folder `results/<nodeId>/` and every chat file with this nodeId. */
async function nodeFiles(projectFolder: string, nodeId: string): Promise<Record<string, string>> {
  const dir = planDir(projectFolder);
  const files: Record<string, string> = {};
  const resultDir = path.join(dir, "results", nodeId);
  for (const name of await fsp.readdir(resultDir).catch(() => [])) {
    files[`results/${nodeId}/${name}`] = await fsp.readFile(path.join(resultDir, name), "utf8");
  }
  for (const name of await fsp.readdir(path.join(dir, "chats"))) {
    const text = await fsp.readFile(path.join(dir, "chats", name), "utf8");
    if (JSON.parse(text.split("\n")[0]!).nodeId === nodeId) files[`chats/${name}`] = text;
  }
  return files;
}

async function readNode(projectFolder: string, nodeId: string): Promise<{ id: string; parentId: string; title: string }> {
  return JSON.parse(await fsp.readFile(path.join(planDir(projectFolder), "nodes", `${nodeId}.json`), "utf8"));
}

test("AC-REQ-016-01: after swapping, renaming 2.1 and deleting a sibling before them, 2.1 and 2.2 keep their chats and results", async ({
  page,
  project,
}) => {
  const chunkingFiles = await nodeFiles(project.dir, ID.chunking);
  const embeddingFiles = await nodeFiles(project.dir, ID.embedding);
  expect(Object.keys(chunkingFiles)).toHaveLength(2);
  expect(Object.keys(embeddingFiles)).toHaveLength(2);

  await page.goto(`/plans/${PLAN.planId}`);
  await selectNode(page, "2.1 Chunking, Concept", "2.1 Chunking");
  await expectShowsContentOf(page, "chunking");
  await selectNode(page, "2.2 Embedding-Modell, Fixed plan", "2.2 Embedding-Modell");
  await expectShowsContentOf(page, "embedding");

  // 1. Swap: 2.1 Chunking moves down, Embedding-Modell becomes 2.1.
  await selectNode(page, "2.1 Chunking, Concept", "2.1 Chunking");
  await (await action(page, "Move down")).click();
  await expect(page.getByRole("heading", { level: 1, name: "2.2 Chunking" })).toBeVisible();
  await expectShowsContentOf(page, "chunking");
  await selectNode(page, "2.1 Embedding-Modell, Fixed plan", "2.1 Embedding-Modell");
  await expectShowsContentOf(page, "embedding");

  // 2. Rename Chunking (the former 2.1).
  await selectNode(page, "2.2 Chunking, Concept", "2.2 Chunking");
  await (await action(page, "Rename")).click();
  const form = page.getByRole("dialog", { name: "Rename 2.2 Chunking" });
  await form.getByRole("textbox", { name: "Title (required)" }).fill("Chunking-Strategie");
  await form.getByRole("button", { name: "Save title" }).click();
  await expect(form).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "2.2 Chunking-Strategie" })).toBeVisible();
  await expectShowsContentOf(page, "chunking");

  // 3. Delete a sibling before both: Reranking moves to the first place and is deleted with its chat and result.
  await selectNode(page, "2.3 Reranking, Concept", "2.3 Reranking");
  await (await action(page, "Move up")).click();
  await expect(page.getByRole("heading", { level: 1, name: "2.2 Reranking" })).toBeVisible();
  await (await action(page, "Move up")).click();
  await expect(page.getByRole("heading", { level: 1, name: "2.1 Reranking" })).toBeVisible();
  await expectShowsContentOf(page, "reranking");
  expect(await rowNames(page)).toEqual([
    ROOT_ROW,
    "1 Datenquellen und Ingestion, No result yet",
    "2 Retrieval, No result yet",
    "2.1 Reranking, Concept",
    "2.2 Embedding-Modell, Fixed plan",
    "2.3 Chunking-Strategie, Concept",
  ]);
  await (await action(page, "Delete node …")).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete permanently" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "Node deleted" })).toBeVisible();
  await expectNoAxeViolations(page);
  expect(await rowNames(page)).toEqual([
    ROOT_ROW,
    "1 Datenquellen und Ingestion, No result yet",
    "2 Retrieval, No result yet",
    "2.1 Embedding-Modell, Fixed plan",
    "2.2 Chunking-Strategie, Concept",
  ]);

  // Each node still shows the chat and the result it had before, under its new number; also after reloading.
  for (const reload of [false, true]) {
    if (reload) await page.reload();
    await selectNode(page, "2.1 Embedding-Modell, Fixed plan", "2.1 Embedding-Modell");
    await expectShowsContentOf(page, "embedding");
    await selectNode(page, "2.2 Chunking-Strategie, Concept", "2.2 Chunking-Strategie");
    await expectShowsContentOf(page, "chunking");
  }

  // Files: the chat and result files of both nodes are unchanged and still bound to their node id; the node files
  // keep their id and parent, only the renamed title changed. The deleted sibling left no chat or result behind.
  expect(await nodeFiles(project.dir, ID.chunking)).toEqual(chunkingFiles);
  expect(await nodeFiles(project.dir, ID.embedding)).toEqual(embeddingFiles);
  expect(await readNode(project.dir, ID.chunking)).toMatchObject({ id: ID.chunking, parentId: ID.n2, title: "Chunking-Strategie" });
  expect(await readNode(project.dir, ID.embedding)).toMatchObject({ id: ID.embedding, parentId: ID.n2, title: "Embedding-Modell" });
  expect(await nodeFiles(project.dir, ID.reranking)).toEqual({});
  await expect(fsp.stat(path.join(planDir(project.dir), "nodes", `${ID.reranking}.json`))).rejects.toThrow();
});
