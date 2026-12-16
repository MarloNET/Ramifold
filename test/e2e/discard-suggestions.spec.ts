import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest, suggestionsDialog as panel } from "./fixtures";

// Discarding suggestions (task #128, story #56): "Discard" per card, "Discard all" with the question "Discard all
// suggestions?" only for changed cards, and the empty state with the toast "No suggestions left". The tree stays
// unchanged. docs/ux/screens/UI-005-suggestions/screen.md; TechSpec 2.9. AC-REQ-040-01, AC-REQ-040-02, DER-56-01,
// DER-56-02.

/** fake-claude answers every suggestion request with `suggestions` (scenario file of the instance). */
async function useSuggestions(projectDir: string, suggestions: { title: string; objective: string }[]) {
  const text = JSON.stringify({ suggestions });
  const scenario = { requests: [], default: { actions: [{ type: "init" }, { type: "reply", parts: 1, partMs: 50, text }] } };
  await fsp.writeFile(path.join(projectDir, "scenario.json"), JSON.stringify(scenario));
}

const SUGGESTIONS = [
  { title: "Chunking", objective: "Texte in Abschnitte teilen." },
  { title: "Hybrid-Suche", objective: "Volltext und Vektoren kombinieren." },
  { title: "Caching", objective: "Häufige Anfragen zwischenspeichern." },
];

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    await useSuggestions(project.dir, SUGGESTIONS);
    await use({ RAMIFOLD_FAKE_SCENARIO_FILE: path.join(project.dir, "scenario.json") });
  },
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RCP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RCA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RCA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RCA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RCA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RCA4",
};

async function seed(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: RAG.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: RAG.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: RAG.n1, parentId: RAG.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: RAG.n2, parentId: RAG.root, title: "Retrieval", position: "a1", objective: "Retrieval planen" },
      { id: RAG.n21, parentId: RAG.n2, title: "Embedding-Modell", position: "a0" },
      { id: RAG.n22, parentId: RAG.n2, title: "Reranking", position: "a1" },
    ],
  });
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const cards = (page: Page) => panel(page).getByRole("group");
const card = (page: Page, n: number) => panel(page).getByRole("group", { name: `Suggestion ${n}`, exact: true });
const titleField = (page: Page, n: number) => card(page, n).getByRole("textbox", { name: "Title (required)" });
const objectiveField = (page: Page, n: number) => card(page, n).getByRole("textbox", { name: "Objective" });
const discardButton = (page: Page, n: number) => card(page, n).getByRole("button", { name: "Discard", exact: true });
const discardAllButton = (page: Page) => panel(page).getByRole("button", { name: "Discard all", exact: true });
const confirmDialog = (page: Page) => page.getByRole("dialog", { name: "Discard all suggestions?" });
const status = (page: Page, text: string) => page.getByRole("status").filter({ hasText: text });
/** `includeHidden`: behind the open dialog UI-005 the tree is inert. */
const treeRows = (page: Page) => page.getByRole("row", { includeHidden: true }).allTextContents();

/** The node files of the plan by file name, to prove that discarding wrote nothing. */
async function nodeFiles(projectDir: string): Promise<Record<string, string>> {
  const dir = path.join(projectDir, ".ramifold", "plans", RAG.planId, "nodes");
  const names = (await fsp.readdir(dir)).sort();
  return Object.fromEntries(await Promise.all(names.map(async (name) => [name, await fsp.readFile(path.join(dir, name), "utf8")] as const)));
}

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

/** Opens node 2 "Retrieval", requests suggestions and waits for the cards. */
async function openSuggestions(page: Page, count = SUGGESTIONS.length) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
  await tree(page).getByRole("row", { name: "2 Retrieval, No result yet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 Retrieval");
  await page.getByRole("button", { name: "Suggest sub-items" }).click();
  await expect(cards(page)).toHaveCount(count);
}

/** Every POST of the page to …/suggestions/discard with its body. */
function recordDiscards(page: Page): unknown[] {
  const bodies: unknown[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/suggestions/discard")) bodies.push(request.postDataJSON());
  });
  return bodies;
}

/** The dialog closed (UI-005.empty): the node shows UI-003 again, with the toast "No suggestions left". */
async function expectEmptyState(page: Page) {
  await expect(status(page, "No suggestions left")).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 Retrieval");
  await expect(page.getByText("Retrieval planen")).toBeVisible();
  await expect(page.getByRole("button", { name: "Suggest sub-items" })).toBeFocused();
  await expect(page.getByRole("button", { name: /^Show suggestions/ })).toHaveCount(0);
}

test("AC-REQ-040-01, DER-56-01 (UI-005 Aktionen): Discard on B removes its card; A and C stay open, also after reloading; the tree is unchanged", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openSuggestions(page);
  const discards = recordDiscards(page);
  const rowsBefore = await treeRows(page);
  const filesBefore = await nodeFiles(project.dir);
  await expect(discardButton(page, 2)).toHaveCSS("color", "rgb(180, 35, 24)");

  await discardButton(page, 2).click();

  await expect(cards(page)).toHaveCount(2);
  await expect(titleField(page, 1)).toHaveValue("Chunking");
  await expect(titleField(page, 2)).toHaveValue("Caching");
  await expect(panel(page)).toContainText("2 suggestions from the AI.");
  // The focus goes to the card that took the place of the discarded one.
  await expect(titleField(page, 2)).toBeFocused();
  expect(discards).toHaveLength(1);
  expect(await treeRows(page)).toEqual(rowsBefore);
  expect(await nodeFiles(project.dir)).toEqual(filesBefore);
  await expectNoAxeViolations(page);

  // The open suggestions are those of the instance: after reloading A and C are still there.
  await page.reload();
  await tree(page).getByRole("row", { name: "2 Retrieval, No result yet", exact: true }).click();
  await page.getByRole("button", { name: "Show suggestions (2)" }).click();
  await expect(cards(page)).toHaveCount(2);
  await expect(titleField(page, 1)).toHaveValue("Chunking");
  await expect(titleField(page, 2)).toHaveValue("Caching");
});

test("DER-56-01, DER-56-02 (UI-005.empty): discarding the last card closes the dialog with the toast No suggestions left", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await useSuggestions(project.dir, [SUGGESTIONS[0]!]);
  await openSuggestions(page, 1);
  const rowsBefore = await treeRows(page);

  await discardButton(page, 1).click();

  await expectEmptyState(page);
  expect(await treeRows(page)).toEqual(rowsBefore);
  await expectNoAxeViolations(page);
});

test("AC-REQ-040-02, DER-56-02 (UI-005.empty): Discard all without changed cards removes all cards without a question; the dialog closes with the toast; the tree is unchanged", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openSuggestions(page);
  const discards = recordDiscards(page);
  const rowsBefore = await treeRows(page);
  const filesBefore = await nodeFiles(project.dir);
  await expectNoAxeViolations(page);

  await discardAllButton(page).click();

  await expectEmptyState(page);
  await expect(confirmDialog(page)).toHaveCount(0);
  expect(discards).toHaveLength(1);
  expect((discards[0] as { suggestionIds: string[] }).suggestionIds).toHaveLength(3);
  expect(await treeRows(page)).toEqual(rowsBefore);
  expect(await nodeFiles(project.dir)).toEqual(filesBefore);
  await expectNoAxeViolations(page);

  // No open suggestion is left on the server either.
  await page.reload();
  await tree(page).getByRole("row", { name: "2 Retrieval, No result yet", exact: true }).click();
  await expect(page.getByRole("button", { name: "Suggest sub-items" })).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
});

test("DER-56-02 (UI-005 Aktionen): with a changed card, Discard all asks Discard all suggestions? with Keep and Discard all; Keep keeps all cards and the change, Discard all removes them", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openSuggestions(page);
  const discards = recordDiscards(page);
  const rowsBefore = await treeRows(page);
  await objectiveField(page, 2).fill("Nur BM25 und Vektoren.");

  await discardAllButton(page).click();
  const dialog = confirmDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button")).toHaveText(["Keep", "Discard all"]);
  // The safe choice "Keep" has the initial focus.
  await expect(dialog.getByRole("button", { name: "Keep" })).toBeFocused();
  await expectNoAxeViolations(page);

  await dialog.getByRole("button", { name: "Keep" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(cards(page)).toHaveCount(3);
  await expect(objectiveField(page, 2)).toHaveValue("Nur BM25 und Vektoren.");
  await expect(discardAllButton(page)).toBeFocused();
  expect(discards).toEqual([]);

  // Ctrl/Cmd+Enter presses the focused "Keep"; it adds nothing from the dialog behind.
  await discardAllButton(page).click();
  await expect(dialog.getByRole("button", { name: "Keep" })).toBeFocused();
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(dialog).toHaveCount(0);
  await expect(cards(page)).toHaveCount(3);
  expect(discards).toEqual([]);

  // ESC is "Keep" as well.
  await discardAllButton(page).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(cards(page)).toHaveCount(3);
  expect(discards).toEqual([]);

  await discardAllButton(page).click();
  await dialog.getByRole("button", { name: "Discard all" }).click();

  await expectEmptyState(page);
  expect(discards).toHaveLength(1);
  expect(await treeRows(page)).toEqual(rowsBefore);
  await expectNoAxeViolations(page);
});

test.describe("UI-005 read-only: discarding in a project changed from outside", () => {
  // The browser logs the 409 answer as a console error.
  test.use({ expectedConsoleErrors: [/status of 409/] });

  test("409 plan_read_only shows MSG-005 in the dialog; the cards stay", async ({ page, project }) => {
    await seed(project.dir);
    await openSuggestions(page);
    await page.route("**/suggestions/discard", (route) =>
      route.fulfill({
        status: 409,
        contentType: "application/json",
        body: JSON.stringify({ error: { code: "plan_read_only", details: { planId: RAG.planId, planTitle: "Eigenes produktives RAG" } } }),
      }),
    );

    await discardButton(page, 1).click();

    await expect(panel(page).getByRole("alert")).toContainText('"Eigenes produktives RAG" was changed outside Ramifold.');
    await expect(cards(page)).toHaveCount(3);
    await expectNoAxeViolations(page);
  });
});
