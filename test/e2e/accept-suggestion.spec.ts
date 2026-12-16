import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page, Route } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { addOnlySuggestion, addSelectedButton, expect, ramifoldTest, suggestionsDialog as panel } from "./fixtures";

// Changing a suggestion and adding only it as a node (task #126, story #54; dialog since #359): UI-005 success,
// validation, disabled, empty and the banners MSG-002 and MSG-005 of "Add selected". docs/ux/screens/UI-005-suggestions/screen.md; TechSpec 2.9.
// AC-REQ-038-01, AC-REQ-038-02, DER-54-01 to DER-54-05.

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

const nodesDir = (projectDir: string) => path.join(projectDir, ".ramifold", "plans", RAG.planId, "nodes");
const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const cards = (page: Page) => panel(page).getByRole("group");
const card = (page: Page, n: number) => panel(page).getByRole("group", { name: `Suggestion ${n}`, exact: true });
const titleField = (page: Page, n: number) => card(page, n).getByRole("textbox", { name: "Title (required)" });
const objectiveField = (page: Page, n: number) => card(page, n).getByRole("textbox", { name: "Objective" });
const closeButton = (page: Page) => panel(page).locator(".modal-dialog__foot").getByRole("button", { name: "Close" });
/** `includeHidden`: behind the open dialog UI-005 the tree is inert. */
const treeRow = (page: Page, name: string | RegExp) => page.getByRole("row", { name, exact: true, includeHidden: true });
/** The toast; behind the open dialog it is visible but inert. */
const toast = (page: Page, text: string) => page.locator(".toast").filter({ hasText: text });
/** `includeHidden`: behind the open dialog UI-005 the tree is inert. */
const treeRows = (page: Page) => page.getByRole("row", { includeHidden: true }).allTextContents();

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

/** Every POST of the page to …/suggestions/accept with its body. */
function recordAccepts(page: Page): unknown[] {
  const bodies: unknown[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/suggestions/accept")) bodies.push(request.postDataJSON());
  });
  return bodies;
}

/** Answers POST …/suggestions/accept with `status` and the error body. */
function failAccept(page: Page, status: number, error: Record<string, unknown>) {
  return page.route("**/suggestions/accept", (route: Route) =>
    route.fulfill({ status, contentType: "application/json", body: JSON.stringify({ error }) }),
  );
}

test("AC-REQ-038-01, DER-54-01 (UI-005.success): the changed suggestion becomes 2.3 with status No result yet and empty chat; the card leaves, the status shows, the focus goes to the next card", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openSuggestions(page);
  const accepts = recordAccepts(page);

  await titleField(page, 1).fill("Chunking-Strategie");
  await objectiveField(page, 1).fill("Chunk-Größe und Überlappung festlegen.");
  await addOnlySuggestion(page, 1);

  await expect(toast(page, "Added 1 sub-items")).toBeVisible();
  // The dialog stays open and announces the message itself.
  await expect(panel(page).getByRole("status")).toHaveText("Added 1 sub-items");
  await expect(treeRow(page, "2.3 Chunking-Strategie, No result yet")).toBeVisible();
  // The card is gone; the next card is now the first and has the focus.
  await expect(cards(page)).toHaveCount(2);
  await expect(titleField(page, 1)).toHaveValue("Hybrid-Suche");
  await expect(titleField(page, 1)).toBeFocused();
  await expect(panel(page)).toContainText("2 suggestions from the AI.");
  expect(accepts).toHaveLength(1);
  await expectNoAxeViolations(page);
  await closeButton(page).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 Retrieval");

  // The new node: changed objective, no result, empty chat.
  await tree(page).getByRole("row", { name: "2.3 Chunking-Strategie, No result yet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.3 Chunking-Strategie");
  await expect(page.getByText("Chunk-Größe und Überlappung festlegen.")).toBeVisible();
  await expect(page.getByText("No result yet.")).toBeVisible();
  await expect(page.getByText("No messages yet.")).toBeVisible();
});

test("AC-REQ-038-02, DER-54-02 (UI-005.validation): an empty or too long title shows the error below the title; nothing is created; the objective has no limit", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openSuggestions(page);
  const accepts = recordAccepts(page);
  const rowsBefore = await treeRows(page);

  await titleField(page, 1).fill("   ");
  await addOnlySuggestion(page, 1);
  const error = card(page, 1).getByRole("alert");
  await expect(error).toHaveText("A title is required.");
  await expect(error.locator("[data-icon]")).toHaveAttribute("data-icon", "error");
  await expect(titleField(page, 1)).toBeFocused();
  await expect(titleField(page, 1)).toHaveAttribute("aria-invalid", "true");
  await expectNoAxeViolations(page);

  await titleField(page, 1).fill("x".repeat(201));
  await objectiveField(page, 1).fill("o".repeat(5000));
  await addOnlySuggestion(page, 1);
  await expect(error).toHaveText("The title can be at most 200 characters.");

  expect(accepts).toEqual([]);
  await expect(cards(page)).toHaveCount(3);
  expect(await treeRows(page)).toEqual(rowsBefore);

  // Exactly 200 characters and a long objective are accepted.
  await titleField(page, 1).fill("x".repeat(200));
  await addOnlySuggestion(page, 1);
  await expect(cards(page)).toHaveCount(2);
  await expect(card(page, 1).getByRole("alert")).toHaveCount(0);
});

test("DER-54-03 (UI-005.disabled): while the server answers, the button shows Adding…, the buttons of the dialog are disabled and it does not close", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openSuggestions(page);
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/suggestions/accept", async (route) => {
    await held;
    await route.fallback();
  });
  const accepts = recordAccepts(page);

  await addOnlySuggestion(page, 1);
  await expect(addSelectedButton(page)).toHaveText("Adding…");
  await expect(addSelectedButton(page)).toHaveAttribute("aria-busy", "true");
  for (const button of [addSelectedButton(page), closeButton(page), panel(page).getByRole("button", { name: "Discard all" })]) {
    await expect(button).toHaveAttribute("aria-disabled", "true");
  }
  for (const button of await panel(page).getByRole("button", { name: "Discard", exact: true }).all()) await expect(button).toHaveAttribute("aria-disabled", "true");
  await expectNoAxeViolations(page);
  // A second click while it runs sends nothing (forced: Playwright waits for aria-disabled buttons).
  await addSelectedButton(page).click({ force: true });
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeVisible();
  expect(accepts).toHaveLength(1);

  release();
  await expect(toast(page, "Added 1 sub-items")).toBeVisible();
  await expect(cards(page)).toHaveCount(2);
  // The cards left open are not selected: nothing to add until one is.
  await expect(addSelectedButton(page)).toHaveText("Add selected (0)");
  await expect(addSelectedButton(page)).toHaveAttribute("aria-disabled", "true");
  await panel(page).getByRole("checkbox", { name: "Select all" }).check();
  await expect(addSelectedButton(page)).toHaveText("Add selected (2)");
  await expect(addSelectedButton(page)).not.toHaveAttribute("aria-disabled");
});

test.describe("DER-54-04 (UI-005 Aktionen): failed save and change from outside", () => {
  // The browser logs the failed answers as console errors.
  test.use({ expectedConsoleErrors: [/status of (500|409)/] });

  test("saving fails: MSG-002 with its cause; card and changed inputs stay; after the cause is gone the same card is accepted", async ({
    page,
    project,
  }) => {
    await seed(project.dir);
    await openSuggestions(page);
    const rowsBefore = await treeRows(page);
    await titleField(page, 1).fill("Chunking-Strategie");
    await objectiveField(page, 1).fill("Chunk-Größe festlegen.");

    await fsp.chmod(nodesDir(project.dir), 0o555);
    try {
      await addOnlySuggestion(page, 1);
      const banner = panel(page).getByRole("alert");
      await expect(banner).toHaveText(
        "Your change was not saved. Cause: Ramifold has no permission to write to the project folder. Your input is still here; you can try again.",
      );
      await expect(banner.locator("[data-icon]")).toHaveAttribute("data-icon", "error");
      await expect(cards(page)).toHaveCount(3);
      await expect(titleField(page, 1)).toHaveValue("Chunking-Strategie");
      await expect(objectiveField(page, 1)).toHaveValue("Chunk-Größe festlegen.");
      expect(await treeRows(page)).toEqual(rowsBefore);
      await expectNoAxeViolations(page);
    } finally {
      await fsp.chmod(nodesDir(project.dir), 0o755);
    }

    await addOnlySuggestion(page, 1);
    await expect(toast(page, "Added 1 sub-items")).toBeVisible();
    await expect(treeRow(page, "2.3 Chunking-Strategie, No result yet")).toBeVisible();
    await expect(panel(page).getByRole("alert")).toHaveCount(0);
  });

  test("CR-225-03: saving fails after the node was created (createdCount 1): MSG-002; the tree shows the node, its card leaves, the others stay", async ({
    page,
    project,
  }) => {
    await seed(project.dir);
    await openSuggestions(page);
    // The server creates the node; the answer becomes the save_failed of a failure after the node file (e.g. its stamp).
    await page.route("**/suggestions/accept", async (route) => {
      await route.fetch();
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: { code: "save_failed", details: { cause: "disk_full", createdCount: 1 } } }),
      });
    });
    await titleField(page, 1).fill("Chunking-Strategie");

    await addOnlySuggestion(page, 1);

    await expect(panel(page).getByRole("alert")).toHaveText(
      "Your change was not saved. Cause: The disk is full. Your input is still here; you can try again.",
    );
    await expect(treeRow(page, "2.3 Chunking-Strategie, No result yet")).toBeVisible();
    await expect(cards(page)).toHaveCount(2);
    await expect(titleField(page, 1)).toHaveValue("Hybrid-Suche");
    await expect(titleField(page, 2)).toHaveValue("Caching");
    await expectNoAxeViolations(page);
  });

  test("the project was changed from outside: MSG-005; card and changed inputs stay", async ({ page, project }) => {
    await seed(project.dir);
    await openSuggestions(page);
    await failAccept(page, 409, { code: "plan_read_only", details: { planId: RAG.planId, planTitle: "Eigenes produktives RAG" } });
    await titleField(page, 1).fill("Chunking-Strategie");

    await addOnlySuggestion(page, 1);

    const banner = panel(page).getByRole("alert");
    await expect(banner).toHaveText(
      '"Eigenes produktives RAG" was changed outside Ramifold. What this window shows may be out of date. Nothing was saved, and this project is read-only until you restart Ramifold. Copy any text you want to keep now: restarting discards everything that is not saved, including the text in this window. Reloading this window is not enough. Then restart Ramifold in the terminal to load the changed version.' +
        "Affected: 2 Retrieval",
    );
    await expect(banner.locator("[data-icon]")).toHaveAttribute("data-icon", "error");
    await expect(cards(page)).toHaveCount(3);
    await expect(titleField(page, 1)).toHaveValue("Chunking-Strategie");
    await expectNoAxeViolations(page);
  });
});

test("DER-54-05 (UI-005.empty): after the last card the dialog closes, the node shows UI-003 and the toast No suggestions left appears", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await useSuggestions(project.dir, [SUGGESTIONS[0]!]);
  await openSuggestions(page, 1);

  await addOnlySuggestion(page, 1);

  await expect(page.getByRole("status").filter({ hasText: "No suggestions left" })).toBeVisible();
  await expect(toast(page, "Added 1 sub-items")).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 Retrieval");
  await expect(page.getByText("Retrieval planen")).toBeVisible();
  await expect(page.getByRole("button", { name: "Suggest sub-items" })).toBeFocused();
  await expectNoAxeViolations(page);
});

test.describe("CR-225-04 (DER-54-05, UI-005.empty): failed save after the last card was created", () => {
  // The forced 500 answer is logged by the browser as a console error.
  test.use({ expectedConsoleErrors: [/status of 500/] });

  test("the last card is created although saving failed (createdCount 1): MSG-002 in the chat column, the dialog closes and the toast No suggestions left appears", async ({
    page,
    project,
  }) => {
    await seed(project.dir);
    await useSuggestions(project.dir, [SUGGESTIONS[0]!]);
    await openSuggestions(page, 1);
    // The server creates the node; the answer becomes the save_failed of a failure after the node file (e.g. its stamp).
    await page.route("**/suggestions/accept", async (route) => {
      await route.fetch();
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ error: { code: "save_failed", details: { cause: "disk_full", createdCount: 1 } } }),
      });
    });

    await addOnlySuggestion(page, 1);

    await expect(toast(page, "No suggestions left")).toBeVisible();
    await expect(page.locator(".chat-composer__banners").getByRole("alert")).toContainText("Your change was not saved. Cause: The disk is full.");
    await expect(panel(page)).toHaveCount(0);
    await expect(tree(page).getByRole("row", { name: "2.3 Chunking, No result yet", exact: true })).toBeVisible();
    await expectNoAxeViolations(page);
  });
});
