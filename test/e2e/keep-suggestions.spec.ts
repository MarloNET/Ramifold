import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest, suggestionsDialog as panel } from "./fixtures";

// Keeping open suggestions (task #125, story #53): the open suggestions of a node stay when another node is opened and
// in every window (`NodeDetailDto.suggestions` from the SuggestionStore); changed cards come back from the inputStore of
// the window. "Close", the close button and ESC close the dialog, "Show suggestions (n)" opens it again, without
// discarding a suggestion. docs/ux/screens/UI-005-suggestions/screen.md and UI-003-workspace/screen.md (Aktionen); TechSpec 2.9. AC-REQ-037-03, DER-53-04.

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
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RDP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RDA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RDA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RDA2",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9RDA3",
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
      { id: RAG.n3, parentId: RAG.root, title: "Betrieb", position: "a2", objective: "Betrieb planen" },
    ],
  });
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const nodeHeading = (page: Page) => page.getByRole("heading", { level: 1 });
const cards = (page: Page) => panel(page).getByRole("group");
const card = (page: Page, n: number) => panel(page).getByRole("group", { name: `Suggestion ${n}`, exact: true });
const titleField = (page: Page, n: number) => card(page, n).getByRole("textbox", { name: "Title (required)" });
const objectiveField = (page: Page, n: number) => card(page, n).getByRole("textbox", { name: "Objective" });
const closeButton = (page: Page) => panel(page).locator(".modal-dialog__foot").getByRole("button", { name: "Close" });
const showSuggestions = (page: Page, n: number) => page.getByRole("button", { name: `Show suggestions (${n})`, exact: true });

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

async function openNode(page: Page, row: string, heading: string) {
  await tree(page).getByRole("row", { name: row, exact: true }).click();
  await expect(nodeHeading(page)).toHaveText(heading);
}

/** Opens node 2 "Retrieval", requests suggestions and waits for the three cards. */
async function openSuggestions(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
  await page.getByRole("button", { name: "Suggest sub-items" }).click();
  await expect(cards(page)).toHaveCount(3);
}

/** Every POST of the page that changes suggestions (request, accept, discard). */
function recordSuggestionChanges(page: Page): string[] {
  const urls: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && /\/suggestions\/(request|accept|discard)$/.test(request.url())) urls.push(request.url());
  });
  return urls;
}

async function expectSuggestionCards(page: Page, titles: readonly string[]) {
  await expect(cards(page)).toHaveCount(titles.length);
  for (const [i, title] of titles.entries()) await expect(titleField(page, i + 1)).toHaveValue(title);
}

test("AC-REQ-037-03: three open suggestions of node 2 are still there after opening node 3 and node 2 again; changed cards come back in this window; every window shows them", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openSuggestions(page);
  await titleField(page, 2).fill("Hybride Suche");
  await objectiveField(page, 3).fill("Antworten cachen.");
  const changes = recordSuggestionChanges(page);

  await closeButton(page).click();
  await openNode(page, "3 Betrieb, No result yet", "3 Betrieb");
  // Node 3 has no suggestions of its own: no dialog and no "Show suggestions".
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Show suggestions/ })).toHaveCount(0);

  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
  await expect(panel(page)).toHaveCount(0);
  await showSuggestions(page, 3).click();
  await expectSuggestionCards(page, ["Chunking", "Hybride Suche", "Caching"]);
  await expect(objectiveField(page, 1)).toHaveValue("Texte in Abschnitte teilen.");
  await expect(objectiveField(page, 3)).toHaveValue("Antworten cachen.");
  await expect(panel(page)).toContainText("3 suggestions from the AI.");
  expect(changes).toEqual([]);

  // Another window of the instance gets the same open suggestions on opening the node, with the AI's text: the changed
  // cards are inputs of the first window only.
  const other = await page.context().newPage();
  await other.goto(`/plans/${RAG.planId}`);
  await openNode(other, "2 Retrieval, No result yet", "2 Retrieval");
  await showSuggestions(other, 3).click();
  await expectSuggestionCards(other, SUGGESTIONS.map((s) => s.title));
  await expect(objectiveField(other, 3)).toHaveValue("Häufige Anfragen zwischenspeichern.");
  await other.close();
});

for (const [way, close] of [
  ["Close", (page: Page) => closeButton(page).click()],
  ["the close button", (page: Page) => panel(page).locator(".modal-dialog__close").click()],
  ["ESC", (page: Page) => page.keyboard.press("Escape")],
] as const) {
  test(`DER-53-04, DER-358-02 (UI-005 Aktionen): ${way} closes the dialog and keeps all suggestions; Show suggestions (n) next to Suggest sub-items has the focus and opens it again`, async ({
    page,
    project,
  }) => {
    await seed(project.dir);
    await openSuggestions(page);
    await titleField(page, 1).fill("Chunking-Strategie");
    await card(page, 2).getByRole("checkbox").uncheck();
    const changes = recordSuggestionChanges(page);

    await close(page);

    await expect(panel(page)).toHaveCount(0);
    await expect(showSuggestions(page, 3)).toBeFocused();
    // Between "Suggest sub-items" and "Show context" (UI-003 screen.md, tab order).
    await expect(page.locator(".chat-composer__tools").getByRole("button")).toHaveText(["Suggest sub-items", "Show suggestions (3)", "Show context"]);
    await expect(nodeHeading(page)).toHaveText("2 Retrieval");
    await expectNoAxeViolations(page);

    await page.keyboard.press("Enter");

    // The changed card is kept, the selection is not: every opening selects all (TechSpec 2.9).
    await expectSuggestionCards(page, ["Chunking-Strategie", "Hybrid-Suche", "Caching"]);
    await expect(panel(page)).toContainText("3 of 3 selected");
    expect(changes).toEqual([]);

    // The suggestions stay open in the instance: after a reload they can be shown again.
    await closeButton(page).click();
    await page.reload();
    await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
    await expect(panel(page)).toHaveCount(0);
    await showSuggestions(page, 3).click();
    await expectSuggestionCards(page, SUGGESTIONS.map((s) => s.title));
  });
}

test("DER-53-04: the count of Show suggestions (n) follows the open suggestions; without suggestions there is no button", async ({ page, project }) => {
  await seed(project.dir);
  await openSuggestions(page);
  await card(page, 2).getByRole("button", { name: "Discard", exact: true }).click();
  await expect(cards(page)).toHaveCount(2);

  await closeButton(page).click();
  await showSuggestions(page, 2).click();

  await panel(page).getByRole("button", { name: "Discard all", exact: true }).click();
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Show suggestions/ })).toHaveCount(0);
});
