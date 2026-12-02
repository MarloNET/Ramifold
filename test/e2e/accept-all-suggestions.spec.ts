import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest } from "./fixtures";

// Accepting all suggestions at once and several in order (task #127, story #55): UI-005 "Accept all" with its check of
// all titles, its validation and empty state; accepting one card leaves the others open.
// docs/ux/screens/UI-005-suggestions/screen.md; TechSpec 2.9. AC-REQ-039-01, AC-REQ-039-02, DER-55-01, DER-55-02.

/** fake-claude answers every suggestion request with `suggestions` (scenario file of the instance). */
async function useSuggestions(projectDir: string, suggestions: { title: string; objective: string }[]) {
  const text = JSON.stringify({ suggestions });
  const scenario = { requests: [], default: { actions: [{ type: "init" }, { type: "reply", parts: 1, partMs: 50, text }] } };
  await fsp.writeFile(path.join(projectDir, "scenario.json"), JSON.stringify(scenario));
}

const SUGGESTIONS = [
  { title: "A Chunking", objective: "Texte in Abschnitte teilen." },
  { title: "B Hybrid-Suche", objective: "Volltext und Vektoren kombinieren." },
  { title: "C Caching", objective: "Häufige Anfragen zwischenspeichern." },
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
};

/** Node 2 "Retrieval" with the one child 2.1. */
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
    ],
  });
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const panel = (page: Page) => page.getByRole("region", { name: "Suggested sub-items" });
const cards = (page: Page) => panel(page).getByRole("group");
const card = (page: Page, n: number) => panel(page).getByRole("group", { name: `Suggestion ${n}`, exact: true });
const titleField = (page: Page, n: number) => card(page, n).getByRole("textbox", { name: "Title (required)" });
const acceptButton = (page: Page, n: number) => card(page, n).getByRole("button", { name: /^(Accept|Accepting…)$/ });
const acceptAllButton = (page: Page) => panel(page).getByRole("button", { name: /^(Accept all|Accepting…)$/ });
const discardAllButton = (page: Page) => panel(page).getByRole("button", { name: "Discard all" });
const status = (page: Page, text: string) => page.getByRole("status").filter({ hasText: text });
const treeRows = (page: Page) => tree(page).getByRole("row").allTextContents();
const fixTitles = "Fix the titles marked above to accept all.";

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

/** Opens node 2 "Retrieval", requests suggestions and waits for the cards. */
async function openSuggestions(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
  await tree(page).getByRole("row", { name: "2 Retrieval, No result yet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 Retrieval");
  await page.getByRole("button", { name: "Suggest sub-items" }).click();
  await expect(cards(page)).toHaveCount(SUGGESTIONS.length, { timeout: 10_000 });
}

/** Every POST of the page to …/suggestions/accept with its body. */
function recordAccepts(page: Page): unknown[] {
  const bodies: unknown[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/suggestions/accept")) bodies.push(request.postDataJSON());
  });
  return bodies;
}

/** Opens a node of the tree and checks it has no result and an empty chat. */
async function expectNewNode(page: Page, name: string) {
  await tree(page).getByRole("row", { name: `${name}, No result yet`, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  await expect(page.getByText("No result yet.")).toBeVisible();
  await expect(page.getByText("No messages yet.")).toBeVisible();
}

test("AC-REQ-039-01: with child 2.1, accepting all of A, B, C creates 2.2 A, 2.3 B, 2.4 C with empty chat and status No result yet", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openSuggestions(page);
  const accepts = recordAccepts(page);

  await acceptAllButton(page).click();

  await expect(panel(page)).toHaveCount(0);
  const rows = await treeRows(page);
  const children = rows.filter((row) => row.startsWith("2."));
  expect(children).toEqual([
    expect.stringContaining("2.1Embedding-Modell"),
    expect.stringContaining("2.2A Chunking"),
    expect.stringContaining("2.3B Hybrid-Suche"),
    expect.stringContaining("2.4C Caching"),
  ]);
  // One request with all three entries in the order of the suggestions.
  expect(accepts).toHaveLength(1);
  expect((accepts[0] as { items: { title: string }[] }).items.map((item) => item.title)).toEqual(SUGGESTIONS.map((s) => s.title));
  for (const name of ["2.2 A Chunking", "2.3 B Hybrid-Suche", "2.4 C Caching"]) await expectNewNode(page, name);
  await tree(page).getByRole("row", { name: "2.2 A Chunking, No result yet", exact: true }).click();
  await expect(page.getByText("Texte in Abschnitte teilen.")).toBeVisible();
});

test("AC-REQ-039-02: accepting only B creates only 2.2 B; A and C stay open suggestions", async ({ page, project }) => {
  await seed(project.dir);
  await openSuggestions(page);

  await acceptButton(page, 2).click();

  await expect(status(page, "Added 2.2 B Hybrid-Suche")).toBeVisible();
  await expect(tree(page).getByRole("row", { name: "2.2 B Hybrid-Suche, No result yet", exact: true })).toBeVisible();
  await expect(tree(page).getByRole("row", { name: /A Chunking|C Caching/ })).toHaveCount(0);
  await expect(cards(page)).toHaveCount(2);
  await expect(titleField(page, 1)).toHaveValue("A Chunking");
  await expect(titleField(page, 2)).toHaveValue("C Caching");
  await expect(panel(page)).toContainText("2 suggestions from the AI.");
});

test("DER-55-01 (UI-005 Aktionen, validation): with an invalid title Accept all accepts nothing, focuses the first invalid field and shows the message", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openSuggestions(page);
  const accepts = recordAccepts(page);
  const rowsBefore = await treeRows(page);

  await titleField(page, 2).fill("   ");
  await titleField(page, 3).fill("x".repeat(201));
  await acceptAllButton(page).click();

  await expect(panel(page).getByRole("alert").filter({ hasText: fixTitles })).toBeVisible();
  await expect(titleField(page, 2)).toBeFocused();
  await expect(card(page, 1).getByRole("alert")).toHaveCount(0);
  await expect(card(page, 2).getByRole("alert")).toHaveText("A title is required.");
  await expect(card(page, 3).getByRole("alert")).toHaveText("The title can be at most 200 characters.");
  await expect(titleField(page, 2)).toHaveAttribute("aria-invalid", "true");
  await expect(titleField(page, 3)).toHaveAttribute("aria-invalid", "true");
  expect(accepts).toEqual([]);
  await expect(cards(page)).toHaveCount(3);
  expect(await treeRows(page)).toEqual(rowsBefore);
  await expectNoAxeViolations(page);

  // Fixed titles: all are accepted, the message and the errors are gone with the panel.
  await titleField(page, 2).fill("B Hybrid-Suche");
  await titleField(page, 3).fill("x".repeat(200));
  await acceptAllButton(page).click();
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByText(fixTitles)).toHaveCount(0);
  await expect(tree(page).getByRole("row", { name: `2.4 ${"x".repeat(200)}, No result yet`, exact: true })).toBeVisible();
});

test.describe("DER-55-01 (UI-005 Aktionen, validation): a 422 of the server", () => {
  // The forced 422 answer is logged by the browser as a console error.
  test.use({ expectedConsoleErrors: [/status of 422/] });

  test("acts the same: nothing is accepted, the focus goes to the first invalid field and the message shows", async ({ page, project }) => {
    await seed(project.dir);
    await openSuggestions(page);
    const rowsBefore = await treeRows(page);
    await page.route("**/suggestions/accept", (route) =>
      route.fulfill({
        status: 422,
        contentType: "application/json",
        body: JSON.stringify({
          error: {
            code: "validation_failed",
            details: {
              fields: [
                { field: "items[1].title", rule: "max_length" },
                { field: "items[2].title", rule: "required" },
              ],
            },
          },
        }),
      }),
    );

    await acceptAllButton(page).click();

    await expect(panel(page).getByRole("alert").filter({ hasText: fixTitles })).toBeVisible();
    await expect(titleField(page, 2)).toBeFocused();
    await expect(card(page, 2).getByRole("alert")).toHaveText("The title can be at most 200 characters.");
    await expect(card(page, 3).getByRole("alert")).toHaveText("A title is required.");
    await expect(cards(page)).toHaveCount(3);
    expect(await treeRows(page)).toEqual(rowsBefore);
    await expectNoAxeViolations(page);
  });
});

test("DER-55-02 (UI-005 Aktionen, disabled, empty): Accept all is the primary button; it creates all nodes in order as last children, the panel closes with the toast No suggestions left", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openSuggestions(page);
  await expect(acceptAllButton(page)).toHaveClass(/button--primary/);
  await expectNoAxeViolations(page);
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/suggestions/accept", async (route) => {
    await held;
    await route.fallback();
  });
  const accepts = recordAccepts(page);
  await titleField(page, 1).fill("A Chunking-Strategie");

  await acceptAllButton(page).click();
  // While the server answers: "Accepting…" and the buttons of the panel are disabled.
  await expect(acceptAllButton(page)).toHaveText("Accepting…");
  await expect(acceptAllButton(page)).toHaveAttribute("aria-busy", "true");
  await expect(discardAllButton(page)).toHaveAttribute("aria-disabled", "true");
  for (const n of [1, 2, 3]) await expect(acceptButton(page, n)).toHaveAttribute("aria-disabled", "true");
  await acceptAllButton(page).click({ force: true });
  expect(accepts).toHaveLength(1);
  release();

  await expect(status(page, "No suggestions left")).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 Retrieval");
  await expect(page.getByRole("button", { name: "Suggest sub-items" })).toBeVisible();
  for (const name of ["2.1 Embedding-Modell", "2.2 A Chunking-Strategie", "2.3 B Hybrid-Suche", "2.4 C Caching"]) {
    await expect(tree(page).getByRole("row", { name: `${name}, No result yet`, exact: true })).toBeVisible();
  }
  await expectNoAxeViolations(page);
});
