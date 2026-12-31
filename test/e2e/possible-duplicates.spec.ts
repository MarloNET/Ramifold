import fsp from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { addSelectedButton, expect, expectNoAxeViolations, ramifoldTest as test, suggestionsDialog as panel } from "./fixtures";

// Possible duplicates in UI-005 (#529): a suggestion similar to an existing node names it and is not selected on opening.

type Suggestion = { title: string; objective: string; similarTo?: string };

const SCENARIO_FILE = "scenario.json";
test.use({
  ramifoldEnv: async ({ project }, use) => {
    await use({ RAMIFOLD_FAKE_SCENARIO_FILE: path.join(project.dir, SCENARIO_FILE) });
  },
});

const COSTS = "Betrieb und Kosten";
const MARK = `Possible duplicate of 3 ${COSTS}`;
const THREE: Suggestion[] = [
  { title: "Abfrage umformulieren", objective: "Suchanfragen verbessern." },
  { title: "Laufende Ausgaben und Hosting", objective: "Kosten im Betrieb klären.", similarTo: "3" },
  { title: "Caching", objective: "", similarTo: "" },
];

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RDP1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RDA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RDA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RDA2",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9RDA3",
};

/** The plan with node 3 "Betrieb und Kosten", and fake-claude answering every suggestion request with `suggestions`. */
async function seed(projectDir: string, suggestions: Suggestion[], costsTitle = COSTS) {
  const text = JSON.stringify({ suggestions });
  const scenario = { requests: [], default: { actions: [{ type: "init" }, { type: "reply", parts: 1, partMs: 50, text }] } };
  await fsp.writeFile(path.join(projectDir, SCENARIO_FILE), JSON.stringify(scenario));
  await writeSeedArea(projectDir);
  await writeSeedPlan(projectDir, {
    planId: PLAN_ID,
    createdAt: "2026-12-30T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes RAG", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.n3, parentId: ID.root, title: costsTitle, position: "a2" },
    ],
  });
  await fsp.mkdir(path.join(projectDir, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectDir, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-12-30T09:00:00.000Z", noticeVersion: 1 }),
  );
}

const card = (page: Page, n: number) => panel(page).getByRole("group", { name: `Suggestion ${n}`, exact: true });
const checkbox = (page: Page, n: number) => panel(page).getByRole("checkbox", { name: `Select suggestion ${n}`, exact: true });
const titleField = (page: Page, n: number) => card(page, n).getByRole("textbox", { name: "Title (required)" });
const mark = (page: Page, n: number) => card(page, n).getByText(/^Possible duplicate of /);
const selectAll = (page: Page) => panel(page).getByRole("checkbox", { name: /^Select all/ });

/** Opens node 2 "Retrieval", requests suggestions and waits for the cards. */
async function openSuggestions(page: Page, count: number) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${PLAN_ID}`);
  await consent;
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2 Retrieval, No result yet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 Retrieval");
  await page.getByRole("button", { name: "Suggest sub-items" }).click();
  await expect(panel(page).getByRole("group")).toHaveCount(count);
}

/** Only suggestion 2 is marked and not selected. */
async function expectOpeningSelection(page: Page) {
  await expect(checkbox(page, 1)).toBeChecked();
  await expect(checkbox(page, 2)).not.toBeChecked();
  await expect(checkbox(page, 3)).toBeChecked();
  await expect(panel(page).getByText("2 of 3 selected")).toBeVisible();
  await expect(addSelectedButton(page)).toHaveText("Add selected (2)");
}

test("#529: a similar suggestion names the node and is not selected on opening, all others are", async ({ page, project }) => {
  await seed(project.dir, THREE);
  await openSuggestions(page, 3);

  await expect(mark(page, 2)).toHaveText(MARK);
  await expect(mark(page, 1)).toHaveCount(0);
  await expect(mark(page, 3)).toHaveCount(0);
  await expectOpeningSelection(page);
  await expect(checkbox(page, 2)).toHaveAccessibleDescription(MARK);
  await expectNoAxeViolations(page);
});

test("#529: after adding the others the marked suggestion stays open, marked and not selected", async ({ page, project }) => {
  await seed(project.dir, THREE);
  await openSuggestions(page, 3);
  await addSelectedButton(page).click();

  await expect(panel(page).getByRole("group")).toHaveCount(1);
  await expect(titleField(page, 1)).toHaveValue("Laufende Ausgaben und Hosting");
  await expect(mark(page, 1)).toHaveText(MARK);
  await expect(checkbox(page, 1)).not.toBeChecked();
  await expect(panel(page).getByText("0 of 1 selected")).toBeVisible();
});

test("#529: closing and opening again starts with the same selection", async ({ page, project }) => {
  await seed(project.dir, THREE);
  await openSuggestions(page, 3);
  await checkbox(page, 2).check();
  await checkbox(page, 1).uncheck();
  await panel(page).locator(".modal-dialog__foot").getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Show suggestions (3)" }).click();

  await expect(mark(page, 2)).toHaveText(MARK);
  await expectOpeningSelection(page);
});

test("#529: a marked suggestion can be selected, changed and added; the new node has nothing of the mark", async ({ page, project }) => {
  await seed(project.dir, THREE);
  await openSuggestions(page, 3);
  const accepts: { items: object[] }[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/suggestions/accept")) accepts.push(request.postDataJSON() as { items: object[] });
  });

  await titleField(page, 2).fill("Hosting");
  await expect(mark(page, 2)).toHaveText(MARK);
  await checkbox(page, 2).check();
  await card(page, 1).getByRole("button", { name: "Discard" }).click();
  // The marked suggestion is the first one now and keeps the choice of the planner.
  await expect(titleField(page, 1)).toHaveValue("Hosting");
  await expect(checkbox(page, 1)).toBeChecked();
  await expect(addSelectedButton(page)).toHaveText("Add selected (2)");
  await addSelectedButton(page).click();
  await expect(panel(page)).toHaveCount(0);

  expect(accepts.map(({ items }) => items.map((item) => Object.keys(item).sort()))).toEqual([
    [
      ["objective", "suggestionId", "title"],
      ["objective", "suggestionId", "title"],
    ],
  ]);
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.1 Hosting, No result yet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.1 Hosting");
  await expect(page.getByText("Kosten im Betrieb klären.")).toBeVisible();
  await expect(page.getByText(/Possible duplicate/)).toHaveCount(0);
});

test("#529: all suggestions marked: nothing is selected, Select all selects them", async ({ page, project }) => {
  await seed(project.dir, [THREE[1]!, { title: "Betriebskosten", objective: "", similarTo: "3" }]);
  await openSuggestions(page, 2);

  await expect(panel(page).getByText("0 of 2 selected")).toBeVisible();
  await expect(selectAll(page)).not.toBeChecked();
  await expect(addSelectedButton(page)).toHaveText("Add selected (0)");
  await expect(addSelectedButton(page)).toHaveAttribute("aria-disabled", "true");
  await selectAll(page).check();
  await expect(panel(page).getByText("2 of 2 selected")).toBeVisible();
});

test("#529: a long title with HTML stands literally and wraps", async ({ page, project }) => {
  const title = `<b>Kosten</b> ${"x".repeat(180)}`;
  await seed(project.dir, THREE, title);
  await openSuggestions(page, 3);

  await expect(mark(page, 2)).toHaveText(`Possible duplicate of 3 ${title}`);
  expect(await card(page, 2).evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
});
