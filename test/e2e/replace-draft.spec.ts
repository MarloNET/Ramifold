import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest } from "./fixtures";

// Confirming the replacement of an AI draft (task #132, story #59): dialog UI-010 before "Summarize with AI" when the
// node has an AI draft, "Keep my draft"/ESC send nothing, "Summarize and replace" sends `replaceConfirmed: true`, and
// `409 replace_confirmation_required` opens the dialog as a fallback. docs/ux/screens/UI-010-replace-draft/screen.md,
// UI-003-workspace/screen.md; TechSpec 2.10. AC-REQ-073-03, AC-REQ-073-04, DER-59-01, DER-59-02, DER-59-03.

const FIRST_DRAFT = "## First AI draft\n\nKeep BM25 as fallback.";
const SECOND_DRAFT = "## Second AI draft\n\nUse hybrid search.";
const step = (text: string) => ({ actions: [{ type: "init" }, { type: "reply", parts: 3, partMs: 700, text }] });
/** The first summary gives the first draft, the second one the second draft. */
const SCENARIO = { requests: [step(FIRST_DRAFT), step(SECOND_DRAFT)], default: step(SECOND_DRAFT) };

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    const scenarioFile = path.join(project.dir, "scenario.json");
    await fsp.writeFile(scenarioFile, JSON.stringify(SCENARIO));
    await use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile });
  },
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RBP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RBA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RBA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RBA2",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9RBA5",
};
const CONCEPT_2 = "Hybrid-Suche mit BM25 (Konzept)";

async function seed(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: RAG.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: RAG.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: RAG.n1, parentId: RAG.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: RAG.n2, parentId: RAG.root, title: "Retrieval", position: "a1", objective: "Retrieval planen" },
      { id: RAG.n3, parentId: RAG.root, title: "Auswertung", position: "a2" },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9RBR1", nodeId: RAG.n2, status: "concept", content: CONCEPT_2, createdAt: "2026-11-20T10:00:00.000Z" }],
  });
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const summarize = (page: Page) => page.getByRole("button", { name: "Summarize with AI" });
const resultField = (page: Page) => page.getByRole("textbox", { name: "Result (Markdown)" });
const replaceDialog = (page: Page) => page.getByRole("alertdialog", { name: "Replace the unsaved draft?" });
const keepDraft = (page: Page) => replaceDialog(page).getByRole("button", { name: "Keep my draft" });
const summarizeAndReplace = (page: Page) => replaceDialog(page).getByRole("button", { name: "Summarize and replace" });
const draftNotice = (page: Page) => page.locator(".banner").filter({ hasText: "There is an unsaved AI draft for this node." });
const DIALOG_TEXT =
  "2 Retrieval has an unsaved draft. If you summarize again, the new AI draft replaces it as soon as it arrives. Until then your draft stays untouched.";

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

async function attachScreenshot(page: Page, state: string) {
  const { width } = page.viewportSize()!;
  await test.info().attach(`${state}@${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
}

async function openRetrieval(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
  await tree(page).getByRole("row", { name: "2 Retrieval, Concept", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 Retrieval");
}

/**
 * Node 2 gets the first AI draft while the window shows node 3, so that the window then shows node 2 with the info
 * banner of the unedited AI draft (no result edit open).
 */
async function withFirstDraft(page: Page) {
  await openRetrieval(page);
  await summarize(page).click();
  await tree(page).getByRole("row", { name: "3 Auswertung, No result yet", exact: true }).click();
  const drafted = tree(page).getByRole("row", { name: "2 Retrieval, Concept, Draft", exact: true });
  await expect(drafted).toBeVisible({ timeout: 20_000 });
  await drafted.click();
  await expect(draftNotice(page)).toBeVisible();
  await expect(summarize(page)).not.toHaveAttribute("aria-disabled", "true");
}

/** Every POST of the page to …/summary/request. */
function recordRequests(page: Page): string[] {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/summary/request")) requests.push(request.postData() ?? "");
  });
  return requests;
}

/** Number of runs fake-claude received. */
async function runs(projectFolder: string): Promise<number> {
  const names = await fsp.readdir(path.join(projectFolder, "record")).catch(() => [] as string[]);
  return names.filter((name) => /^\d+\.json$/.test(name)).length;
}

/** Opens the AI draft of node 2 in UI-004 and checks its text. */
async function expectAiDraft(page: Page, text: string) {
  await draftNotice(page).getByRole("button", { name: "Review AI draft" }).click();
  await expect(resultField(page)).toHaveValue(text);
}

test("UI-010.default (DER-59-01, DER-59-02, AC-REQ-073-03): with an AI draft Summarize with AI opens the dialog; Keep my draft and ESC send nothing and keep the draft", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await withFirstDraft(page);
  const requests = recordRequests(page);

  await summarize(page).click();
  const dialog = replaceDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  await expect(dialog.getByRole("heading", { level: 2 })).toHaveText("Replace the unsaved draft?");
  await expect(dialog.locator(".modal-dialog__head [data-icon='warning']")).toHaveCount(1);
  await expect(dialog.locator(".modal-dialog__head")).toHaveAttribute("data-tone", "status-concept");
  await expect(dialog.getByText(DIALOG_TEXT, { exact: true })).toBeVisible();
  await expect(dialog).toHaveAccessibleDescription(DIALOG_TEXT);
  await expect(summarizeAndReplace(page)).toHaveClass(/button--primary/);
  await expect(summarizeAndReplace(page).locator("[data-icon='summarize']")).toHaveCount(1);
  // Initial focus on the safe choice; the focus stays in the dialog (focus trap).
  await expect(keepDraft(page)).toBeFocused();
  // Size s, 480 px at 1280 px (DER-362-01, DER-362-02; TechSpec 2.19 "Dialoge"); "Keep my draft" left of the primary.
  expect((await page.locator(".modal").boundingBox())!.width).toBe(480);
  await expect(dialog.locator(".modal-dialog__foot").getByRole("button")).toHaveText(["Keep my draft", "Summarize and replace"]);
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-010.default");
  await page.keyboard.press("Tab");
  await expect(summarizeAndReplace(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(keepDraft(page)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(summarizeAndReplace(page)).toBeFocused();

  await keepDraft(page).click();
  await expect(dialog).toHaveCount(0);
  await expect(summarize(page)).toBeFocused();

  await summarize(page).click();
  await expect(keepDraft(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expectNoAxeViolations(page);

  // No request to the AI: neither from the window nor at the simulated Claude Code (only the run of the first draft).
  expect(requests).toEqual([]);
  expect(await runs(project.dir)).toBe(1);
  await expect(page.locator(".result-content")).toContainText(CONCEPT_2);
  await expectAiDraft(page, FIRST_DRAFT);
});

test("UI-010.default (DER-59-02, AC-REQ-073-04): Summarize and replace closes the dialog at once, sends replaceConfirmed true, and the new AI draft arrives", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await withFirstDraft(page);
  const requests = recordRequests(page);

  await summarize(page).click();
  await summarizeAndReplace(page).click();
  await expect(replaceDialog(page)).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "AI request running in 2 Retrieval" })).toBeVisible();
  expect(requests).toEqual([JSON.stringify({ replaceConfirmed: true })]);
  // Until the new draft arrives, the old one stays.
  await expect(draftNotice(page)).toBeVisible();

  await expect(resultField(page)).toHaveValue(SECOND_DRAFT, { timeout: 20_000 });
  await expect(page.getByRole("status").filter({ hasText: "AI draft, not saved yet" })).toBeVisible();
  expect(await runs(project.dir)).toBe(2);
  await expectNoAxeViolations(page);
});

test.describe("draft from another window", () => {
  test.use({ expectedConsoleErrors: [/status of 409/] });

  test("UI-010.default (DER-59-03): a window that does not know the AI draft yet gets 409 replace_confirmation_required and shows UI-010; confirming sends the request", async ({
    page,
    context,
    project,
  }) => {
    await seed(project.dir);
    const other = await context.newPage();
    // The other window shows node 2 as it was before the draft: its node loads stay without the AI draft.
    await other.route(`**/api/plans/${RAG.planId}/nodes/${RAG.n2}`, async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      const response = await route.fetch();
      await route.fulfill({ response, json: { ...(await response.json()), aiDraft: null } });
    });
    await openRetrieval(other);
    await withFirstDraft(page);
    await expect(summarize(other)).not.toHaveAttribute("aria-disabled", "true");
    await expect(draftNotice(other)).toHaveCount(0);
    const requests = recordRequests(other);

    const refused = other.waitForResponse((response) => response.url().endsWith("/summary/request"));
    await summarize(other).click();
    expect((await refused).status()).toBe(409);
    expect(await (await refused).json()).toEqual({ error: { code: "replace_confirmation_required" } });
    await expect(replaceDialog(other)).toBeVisible();
    await expect(keepDraft(other)).toBeFocused();
    await expect(replaceDialog(other).getByText(DIALOG_TEXT, { exact: true })).toBeVisible();
    await expectNoAxeViolations(other);
    await attachScreenshot(other, "UI-010.default-after-409");
    expect(await runs(project.dir)).toBe(1);

    // From now on the other window loads node 2 as it is, so that the new draft opens there.
    await other.unroute(`**/api/plans/${RAG.planId}/nodes/${RAG.n2}`);
    await summarizeAndReplace(other).click();
    await expect(replaceDialog(other)).toHaveCount(0);
    await expect(resultField(other)).toHaveValue(SECOND_DRAFT, { timeout: 20_000 });
    expect(requests).toEqual([JSON.stringify({ replaceConfirmed: false }), JSON.stringify({ replaceConfirmed: true })]);
    expect(await runs(project.dir)).toBe(2);
  });
});
