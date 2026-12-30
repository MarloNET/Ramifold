import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { addSelectedButton, expect, nodeAction, ramifoldTest, suggestionsDialog as panel } from "./fixtures";
import { withoutOutline } from "../helpers/plan-outline";

// Requesting, checking and showing sub-item suggestions (task #124, story #53): UI-005 default, loading, error and
// inputs, "Suggest sub-items" below the chat input of UI-003, UI-009 before the first request.
// docs/ux/screens/UI-005-suggestions/screen.md, UI-003-workspace/screen.md, UI-009-data-notice/screen.md;
// TechSpec 2.9, 2.11. AC-REQ-037-01, AC-REQ-037-02, DER-53-01, -02, -03, -05, -06.

/** The shipped scenarios of fake-claude as data, written into the scenario file the instance reads per run. */
const { fakeScenarios } = (await import(path.resolve("tools/fake-claude/scenarios.mjs"))) as { fakeScenarios: Record<string, unknown> };

const scenarioFile = (projectDir: string) => path.join(projectDir, "scenario.json");
/** Switches the scenario of the simulated Claude Code; it applies from the next run on. */
const useScenario = (projectDir: string, name: string) => fsp.writeFile(scenarioFile(projectDir), JSON.stringify(fakeScenarios[name]));

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    await useScenario(project.dir, "demo");
    await use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) });
  },
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RBP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RBA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RBA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RBA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RBA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RBA4",
  n23: "01JDQ7Z8M3A6Y2W4X5V7T9RBA5",
};
/** The three suggestions of scenario `demo` (tools/fake-claude/scenarios.mjs). */
const DEMO = [
  { title: "Clarify requirements", objective: "Collect the open questions of this node." },
  { title: "Compare options", objective: "Evaluate at least two options with their effort." },
  { title: "Plan verification", objective: "Describe how the result will be checked." },
];

async function seed(projectFolder: string, options: { consent?: boolean } = {}) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: RAG.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: RAG.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: RAG.n1, parentId: RAG.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: RAG.n2, parentId: RAG.root, title: "Retrieval", position: "a1", objective: "Retrieval planen" },
      { id: RAG.n21, parentId: RAG.n2, title: "Chunking", position: "a0" },
      { id: RAG.n22, parentId: RAG.n2, title: "Embedding-Modell", position: "a1" },
      { id: RAG.n23, parentId: RAG.n2, title: "Reranking", position: "a2" },
    ],
  });
  if (options.consent !== false) {
    await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
    await fsp.writeFile(
      path.join(projectFolder, ".ramifold", "local", "consent.json"),
      JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
    );
  }
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const suggestButton = (page: Page) => page.getByRole("button", { name: "Suggest sub-items" });
const cards = (page: Page) => panel(page).getByRole("group");
const card = (page: Page, n: number) => panel(page).getByRole("group", { name: `Suggestion ${n}`, exact: true });
const titleField = (page: Page, n: number) => card(page, n).getByRole("textbox", { name: "Title (required)" });
const objectiveField = (page: Page, n: number) => card(page, n).getByRole("textbox", { name: "Objective" });
const dataNotice = (page: Page) => page.getByRole("dialog", { name: "Your content is sent to the AI provider" });
const running = (page: Page) => page.getByRole("status").filter({ hasText: "AI request running in 2 Retrieval" });

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

/** Opens the plan and node 2 "Retrieval" and waits until the consent of the window is loaded. */
async function openRetrieval(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
  await tree(page).getByRole("row", { name: "2 Retrieval, No result yet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 Retrieval");
}

/** Every POST of the page to …/suggestions/request. */
function recordRequests(page: Page): string[] {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/suggestions/request")) requests.push(request.url());
  });
  return requests;
}

/** `includeHidden`: behind the open dialog UI-005 the tree is inert. */
const treeRows = (page: Page) => page.getByRole("row", { includeHidden: true }).allTextContents();

async function expectDemoCards(page: Page) {
  await expect(cards(page)).toHaveCount(3);
  for (const [index, suggestion] of DEMO.entries()) {
    await expect(titleField(page, index + 1)).toHaveValue(suggestion.title);
    await expect(objectiveField(page, index + 1)).toHaveValue(suggestion.objective);
  }
}

test("AC-REQ-037-01, DER-53-01 (UI-005.default): three suggestions with title and objective in the order of the AI; tree and chat unchanged; every window shows them", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openRetrieval(page);
  const rowsBefore = await treeRows(page);
  await suggestButton(page).click();

  // The dialog opens by itself in the requesting window, with the initial focus on its title.
  await expect(panel(page).getByRole("heading", { name: "Suggested sub-items for 2 Retrieval", exact: true })).toBeFocused();
  await expect(panel(page)).toContainText(
    "3 suggestions from the AI. Nothing is added to the plan until you add it. Suggestions you do not add stay open.",
  );
  await expectDemoCards(page);
  // Tab order (screen.md): per card checkbox, title, objective, "Discard"; then the foot; the close button is last.
  for (const n of [1, 2, 3]) {
    const controls = [card(page, n).getByRole("checkbox"), titleField(page, n), objectiveField(page, n), card(page, n).getByRole("button", { name: "Discard" })];
    for (const control of controls) {
      await page.keyboard.press("Tab");
      await expect(control).toBeFocused();
    }
  }
  const foot = panel(page).locator(".modal-dialog__foot");
  for (const control of [
    foot.getByRole("checkbox", { name: "Select all" }),
    foot.getByRole("button", { name: "Discard all" }),
    foot.getByRole("button", { name: "Close" }),
    foot.getByRole("button", { name: "Add selected (3)" }),
    panel(page).locator(".modal-dialog__close"),
  ]) {
    await page.keyboard.press("Tab");
    await expect(control).toBeFocused();
  }
  await expectNoAxeViolations(page);

  // The tree is unchanged, the chat of 2 contains neither request nor suggestions.
  expect(await treeRows(page)).toEqual(rowsBefore);
  await expect(page.getByText("No messages yet.")).toBeVisible();
  const [run] = await (async () => {
    const dir = path.join(project.dir, "record");
    const names = (await fsp.readdir(dir)).filter((name) => /^\d+\.json$/.test(name));
    return Promise.all(names.map(async (name) => JSON.parse(await fsp.readFile(path.join(dir, name), "utf8")) as { stdin: string; context: string }));
  })();
  expect(withoutOutline(run!.stdin)).toMatch(/^Suggest sub-items for the current node 2 Retrieval\./);
  expect(run!.context).not.toContain("Suggest sub-items");

  // A second window of the instance shows the same suggestions (REQ-071).
  const other = await page.context().newPage();
  await openRetrieval(other);
  await expect(panel(other)).toHaveCount(0);
  await other.getByRole("button", { name: "Show suggestions (3)" }).click();
  await expectDemoCards(other);
  await other.close();
});

test("DER-53-05 (UI-005.loading): while the request runs the node shows its status with Stop and no panel; after Stop no banner", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await useScenario(project.dir, "slow_10s");
  await openRetrieval(page);
  await suggestButton(page).click();

  await expect(running(page)).toBeVisible();
  await expect(running(page).locator('[data-icon="ai-running"]')).toHaveCount(1);
  const stop = page.getByRole("button", { name: "Stop" });
  await expect(stop).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
  await expectNoAxeViolations(page);

  await stop.click();
  await expect(running(page)).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(panel(page)).toHaveCount(0);
});

test("AC-REQ-037-02, DER-53-02 (UI-005.error): no usable list shows MSG-009, other causes MSG-015 (not signed in with the step to sign in); the tree is unchanged and a new request is possible", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openRetrieval(page);
  const rowsBefore = await treeRows(page);

  for (const [index, scenario] of ["suggest_empty", "suggest_missing_title"].entries()) {
    if (index > 0) {
      // The banner of the earlier run has the same text and stays until the next request is accepted (`202`), so it
      // would satisfy the wait below while the new run is still going (#310). A node change hides it; afterwards only
      // the end of this request (`ai_request_finished`, which also ends the running marker) can show the banner.
      await tree(page).getByRole("row", { name: "1 Datenquellen und Ingestion, No result yet", exact: true }).click();
      await tree(page).getByRole("row", { name: "2 Retrieval, No result yet", exact: true }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 Retrieval");
      await expect(page.getByRole("alert")).toHaveCount(0);
    }
    await useScenario(project.dir, scenario);
    await suggestButton(page).click();
    const warning = page.getByRole("alert").filter({ hasText: "The AI returned no usable suggestions. The plan is unchanged. Try again." });
    await expect(warning).toBeVisible();
    await expect(warning).toHaveAttribute("data-variant", "warn");
    await expect(warning.locator("[data-icon]")).toHaveAttribute("data-icon", "warning");
    await expect(panel(page)).toHaveCount(0);
    await expect(running(page)).toHaveCount(0);
    await expect(tree(page).locator(".tree-row__ai-running")).toHaveCount(0);
    expect(await treeRows(page)).toEqual(rowsBefore);
    await expectNoAxeViolations(page);
  }

  await useScenario(project.dir, "usage_limit");
  await suggestButton(page).click();
  const failed = page
    .getByRole("alert")
    .filter({ hasText: "The AI request failed. Cause: The usage limit of the AI provider was reached. The plan is unchanged. Try again." });
  await expect(failed).toBeVisible();
  await expect(failed).toHaveAttribute("data-variant", "error");
  await expect(failed.locator("[data-icon]")).toHaveAttribute("data-icon", "error");
  await expect(page.getByRole("button", { name: "Send again" })).toHaveCount(0);
  await expectNoAxeViolations(page);

  await useScenario(project.dir, "not_authenticated");
  await suggestButton(page).click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: 'The AI request failed. Cause: Claude Code is not signed in. The plan is unchanged. Open a terminal, run "claude" and sign in, then try again.' }),
  ).toBeVisible();
  await expect(running(page)).toHaveCount(0);
  expect(await treeRows(page)).toEqual(rowsBefore);

  // A new request is possible and replaces the banner.
  await useScenario(project.dir, "demo");
  await suggestButton(page).click();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expectDemoCards(page);
});

test("UI-005.error (N-28): Add selected on a node deleted in another window shows MSG-004 and keeps the card", async ({
  browser,
  page,
  project,
  expectedConsoleErrors,
}) => {
  expectedConsoleErrors.push(/Failed to load resource: the server responded with a status of 404/);
  await seed(project.dir);
  await openRetrieval(page);
  await suggestButton(page).click();
  await expectDemoCards(page);
  await titleField(page, 1).fill("Edited title to keep");

  const otherContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await otherContext.route("**/*", (route) => new URL(route.request().url()).hostname === "127.0.0.1" ? route.fallback() : route.abort());
  const other = await otherContext.newPage();
  try {
    await openRetrieval(other);
    await (await nodeAction(other, "Delete node …")).click();
    await other.getByRole("alertdialog").getByRole("button", { name: "Delete permanently" }).click();
    await expect(other.getByRole("status").filter({ hasText: "Node deleted" })).toBeVisible();

    await addSelectedButton(page).click();
    const banner = panel(page).getByRole("alert").filter({ hasText: "This node no longer exists. It was deleted in another window. Your text stays here so you can copy it." });
    await expect(banner).toBeVisible();
    await expect(banner).toHaveAttribute("data-variant", "error");
    await expect(banner.locator('[data-icon="error"]')).toHaveCount(1);
    await expect(cards(page)).toHaveCount(3);
    await expect(titleField(page, 1)).toHaveValue("Edited title to keep");
    await expectNoAxeViolations(page);
    await test.info().attach("UI-005.error-add@1280.png", { body: await page.screenshot(), contentType: "image/png" });
  } finally {
    await otherContext.close();
  }
});

test("DER-53-03 (UI-005 inputs, KL-05): a new request discards the open suggestions and changed cards at once, without a dialog; the new list replaces them", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openRetrieval(page);
  await suggestButton(page).click();
  await expectDemoCards(page);
  await titleField(page, 1).fill("Mein geänderter Titel");
  await objectiveField(page, 2).fill("Mein geänderter Auftrag");
  await expectNoAxeViolations(page);

  await panel(page).locator(".modal-dialog__foot").getByRole("button", { name: "Close" }).click();
  await useScenario(project.dir, "slow_10s");
  await suggestButton(page).click();
  // Accepted by the server: the earlier cards are gone, without a question or dialog.
  await expect(running(page)).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Stop" }).click();
  await expect(running(page)).toHaveCount(0);

  await useScenario(project.dir, "demo");
  await suggestButton(page).click();
  // The new list with the AI's text; the changed inputs are deleted from the inputStore, so a reload asks nothing.
  await expectDemoCards(page);
  const dialogs: string[] = [];
  page.on("dialog", (dialog) => {
    dialogs.push(dialog.type());
    void dialog.accept();
  });
  await page.reload();
  await expect(tree(page)).toBeVisible();
  expect(dialogs).toEqual([]);
});

test("DER-53-06 (UI-009): without confirmed data notice Suggest sub-items opens UI-009; Cancel and ESC send nothing; after Continue the request runs", async ({
  page,
  project,
}) => {
  await seed(project.dir, { consent: false });
  const requests = recordRequests(page);
  await openRetrieval(page);

  await suggestButton(page).click();
  await expect(dataNotice(page)).toBeVisible();
  await expectNoAxeViolations(page);
  await dataNotice(page).getByRole("button", { name: "Cancel" }).click();
  await expect(dataNotice(page)).toHaveCount(0);

  await suggestButton(page).click();
  await expect(dataNotice(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dataNotice(page)).toHaveCount(0);
  expect(requests).toEqual([]);

  await suggestButton(page).click();
  await dataNotice(page).getByRole("checkbox", { name: "I understand and want to continue" }).check();
  await dataNotice(page).getByRole("button", { name: "Continue" }).click();
  await expect(dataNotice(page)).toHaveCount(0);
  await expectDemoCards(page);
  expect(requests).toHaveLength(1);
});
