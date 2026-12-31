import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Browser, Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, expectMessage, ramifoldTest } from "./fixtures";
import { withoutOutline } from "../helpers/plan-outline";

// The state after opening again in several windows (task #135, story #61): AC-REQ-071-01, AC-REQ-071-03,
// AC-REQ-071-04, DER-61-01 (UI/UX design "Kein Live-Abgleich zwischen Fenstern", FLOW-007). Two browser contexts are
// two windows of the same instance. Without opening again window B keeps its state and shows no message; the only
// exception is the running mark of an AI request (REQ-019). fake-claude records every run, so "the agent gets no
// request" is the number of records.

const { fakeScenarios } = (await import(path.resolve("tools/fake-claude/scenarios.mjs"))) as { fakeScenarios: Record<string, unknown> };

const scenarioFile = (projectDir: string) => path.join(projectDir, "scenario.json");
const recordDir = (projectDir: string) => path.join(projectDir, "record");

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    await fsp.writeFile(scenarioFile(project.dir), JSON.stringify(fakeScenarios.slow_10s));
    await use({ RAMIFOLD_FAKE_RECORD_DIR: recordDir(project.dir), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) });
  },
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RFP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RFA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RFA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RFA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RFA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RFA4",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9RFA5",
  n31: "01JDQ7Z8M3A6Y2W4X5V7T9RFA6",
};
const QUESTION_22 = "Welche Embedding-Modelle kommen in Frage?";
const QUESTION_31 = "Welche Metriken brauchen wir?";
const MSG_003_MESSAGE = "AI request running in 2.2 Embedding-Modell. Your message was not sent.";
const ROW_2 = "2 Retrieval, No result yet";
const ROW_21 = "2.1 Chunking, No result yet";
const ROW_22 = "2.2 Embedding-Modell, No result yet";
const ROW_22_CONCEPT = "2.2 Embedding-Modell, Concept";
const ROW_22_RUNNING = "2.2 Embedding-Modell, No result yet, AI running";
const ROW_23 = "2.3 Hybrid Search, No result yet";
const ROW_31 = "3.1 Metriken, No result yet";

async function seed(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: RAG.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: RAG.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: RAG.n1, parentId: RAG.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: RAG.n2, parentId: RAG.root, title: "Retrieval", position: "a1" },
      { id: RAG.n21, parentId: RAG.n2, title: "Chunking", position: "a0" },
      { id: RAG.n22, parentId: RAG.n2, title: "Embedding-Modell", position: "a1", objective: "Welches Embedding-Modell nutzen wir?" },
      { id: RAG.n3, parentId: RAG.root, title: "Evaluation", position: "a2" },
      { id: RAG.n31, parentId: RAG.n3, title: "Metriken", position: "a0", objective: "Wie messen wir die Qualität?" },
    ],
    results: [],
    chats: [],
  });
  // Data notice confirmed (TechSpec 2.11), so that the AI actions send at once.
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

async function records(projectFolder: string): Promise<Array<{ stdin: string }>> {
  const names = (await fsp.readdir(recordDir(projectFolder)).catch(() => [] as string[])).filter((name) => /^\d+\.json$/.test(name)).sort();
  return Promise.all(names.map(async (name) => JSON.parse(await fsp.readFile(path.join(recordDir(projectFolder), name), "utf8"))));
}

/** Window B in its own browser context, with the network rule of the fixture and its console errors collected. */
async function secondWindow(browser: Browser, baseURL: string): Promise<{ page: Page; consoleErrors: string[] }> {
  const context = await browser.newContext({ baseURL });
  await context.route("**/*", (route) => (new URL(route.request().url()).hostname === "127.0.0.1" ? route.fallback() : route.abort()));
  const page = await context.newPage();
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  return { page, consoleErrors };
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const message = (page: Page) => page.getByRole("textbox", { name: "Message" });
const sendButton = (page: Page) => page.getByRole("button", { name: "Send", exact: true });
const resultSection = (page: Page) => page.getByRole("region", { name: "Result" });
const resultField = (page: Page) => page.getByRole("textbox", { name: "Result (Markdown)" });
const banners = (page: Page) => page.locator(".banner");
const msg003 = (page: Page) => page.getByRole("alert").filter({ hasText: /^AI request running in / });
const resultsDir = (projectFolder: string) => path.join(projectFolder, ".ramifold", "plans", RAG.planId, "results", RAG.n22);

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

/** Opens the plan (again): a new page load of the plan, as after opening it from the plan list. */
async function openPlan(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
  await expect(tree(page)).toBeVisible();
}

async function selectNode(page: Page, row: string, title: string) {
  // Away from the tree first: the tooltip of a hovered row covers the row below it.
  await page.mouse.move(900, 600);
  await treeRow(page, row).click();
  await expect(heading(page)).toHaveText(title);
}

/** Saves `content` as concept in the result editor of the selected node; waits until the editor closed. */
async function saveConcept(page: Page, content: string) {
  await page.getByRole("button", { name: "Edit result", exact: true }).click();
  await resultField(page).fill(content);
  await page.getByRole("button", { name: "Save as concept" }).click();
  await expect(resultField(page)).toHaveCount(0);
}

test("AC-REQ-071-01, DER-61-01: Hybrid Search added under 2 in window A shows in window B only after B opens the plan again, without a message before", async ({
  page,
  project,
  browser,
  baseURL,
}) => {
  await seed(project.dir);
  const b = await secondWindow(browser, baseURL!);
  await openPlan(page);
  await openPlan(b.page);
  await selectNode(b.page, ROW_2, "2 Retrieval");
  const rowsBefore = await tree(b.page).getByRole("row").allTextContents();

  // Window A adds "Hybrid Search" under 2.
  await selectNode(page, ROW_2, "2 Retrieval");
  await page.getByRole("button", { name: "Add child", exact: true }).click();
  await page.getByRole("dialog").getByRole("textbox", { name: "Title (required)" }).fill("Hybrid Search");
  await page.getByRole("dialog").getByRole("button", { name: "Add node" }).click();
  await expect(heading(page)).toHaveText("2.3 Hybrid Search");
  await expect(treeRow(page, ROW_23)).toBeVisible();

  // Window B is unchanged and shows no message (no live sync), also after selecting another node.
  await selectNode(b.page, ROW_21, "2.1 Chunking");
  await selectNode(b.page, ROW_2, "2 Retrieval");
  expect(await tree(b.page).getByRole("row").allTextContents()).toEqual(rowsBefore);
  await expect(treeRow(b.page, ROW_23)).toHaveCount(0);
  await expect(banners(b.page)).toHaveCount(0);
  await expectNoAxeViolations(b.page);

  // Window B opens the plan again: "Hybrid Search" is under 2.
  await openPlan(b.page);
  await expect(treeRow(b.page, ROW_23)).toBeVisible();
  await selectNode(b.page, ROW_23, "2.3 Hybrid Search");
  await expect(banners(b.page)).toHaveCount(0);
  await expectNoAxeViolations(b.page);
  expect(b.consoleErrors).toEqual([]);
  await b.page.context().close();
});

test("AC-REQ-071-03, DER-61-01: concept A saved in window A, then concept B in window B; after opening again both windows show B, and the area holds the versions A and B in this order", async ({
  page,
  project,
  browser,
  baseURL,
}) => {
  await seed(project.dir);
  const b = await secondWindow(browser, baseURL!);
  await openPlan(page);
  await openPlan(b.page);
  await selectNode(page, ROW_22, "2.2 Embedding-Modell");
  await selectNode(b.page, ROW_22, "2.2 Embedding-Modell");

  await saveConcept(page, "A");
  await expect(resultSection(page).getByText("A", { exact: true })).toBeVisible();
  await expect(treeRow(page, ROW_22_CONCEPT)).toBeVisible();

  // Window B still shows its loaded state without a message (no live sync).
  await expect(resultSection(b.page)).toContainText("No result yet.");
  await expect(treeRow(b.page, ROW_22)).toBeVisible();
  await expect(banners(b.page)).toHaveCount(0);
  await expectNoAxeViolations(b.page);

  // The last save wins.
  await saveConcept(b.page, "B");
  await expect(resultSection(b.page).getByText("B", { exact: true })).toBeVisible();

  for (const window of [page, b.page]) {
    await openPlan(window);
    await selectNode(window, ROW_22_CONCEPT, "2.2 Embedding-Modell");
    await expect(resultSection(window).locator(".status-badge")).toHaveText("Concept");
    await expect(resultSection(window).getByText("B", { exact: true })).toBeVisible();
    await expect(resultSection(window).getByText("A", { exact: true })).toHaveCount(0);
    await expectNoAxeViolations(window);
  }

  // Two version files of 2.2 in the Ramifold area; ordered by (createdAt, id) they are A, then B.
  const files = await fsp.readdir(resultsDir(project.dir));
  expect(files).toHaveLength(2);
  const versions: { id: string; createdAt: string; status: string; content: string }[] = await Promise.all(
    files.map(async (file) => JSON.parse(await fsp.readFile(path.join(resultsDir(project.dir), file), "utf8"))),
  );
  versions.sort((x, y) => (x.createdAt === y.createdAt ? (x.id < y.id ? -1 : 1) : x.createdAt < y.createdAt ? -1 : 1));
  expect(versions.map(({ status, content }) => ({ status, content }))).toEqual([
    { status: "concept", content: "A" },
    { status: "concept", content: "B" },
  ]);
  expect(b.consoleErrors).toEqual([]);
  await b.page.context().close();
});

test("AC-REQ-071-04, DER-61-01: while an AI request runs in 2.2 of window A, window B shows only the running mark; a message in 3.1 of B is not sent and MSG-003 names 2.2 Embedding-Modell", async ({
  page,
  project,
  browser,
  baseURL,
}) => {
  await seed(project.dir);
  const b = await secondWindow(browser, baseURL!);
  await openPlan(page);
  await openPlan(b.page);
  await selectNode(b.page, ROW_31, "3.1 Metriken");

  // Window A starts the request in 2.2 (fake-claude slow_10s).
  await selectNode(page, ROW_22, "2.2 Embedding-Modell");
  const accepted = page.waitForResponse((response) => response.url().endsWith("/chat/messages"));
  await message(page).fill(QUESTION_22);
  await sendButton(page).click();
  expect((await accepted).status()).toBe(202);

  // Window B gets the running mark without opening again (the one exception), and no partial text.
  await expect(treeRow(b.page, ROW_22_RUNNING)).toBeVisible();
  await expect(b.page.getByText(QUESTION_22)).toHaveCount(0);

  const posts: string[] = [];
  b.page.on("request", (request) => {
    if (request.method() === "POST" && /\/(chat\/messages|suggestions\/request|summary\/request)$/.test(request.url())) posts.push(request.url());
  });
  await message(b.page).fill(QUESTION_31);
  await expect(sendButton(b.page)).toHaveAttribute("aria-disabled", "true");
  // `aria-disabled` keeps the button operable; Playwright waits for enabled buttons unless forced.
  await sendButton(b.page).click({ force: true });

  await expect(msg003(b.page)).toHaveText(MSG_003_MESSAGE);
  await expectMessage(message(b.page), QUESTION_31);
  expect(posts).toEqual([]);
  const runs = await records(project.dir);
  expect(runs).toHaveLength(1);
  expect(withoutOutline(runs[0]!.stdin)).toBe(QUESTION_22);
  await expectNoAxeViolations(b.page);
  expect(b.consoleErrors).toEqual([]);
  await b.page.context().close();
});
