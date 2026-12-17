import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page, Request } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest } from "./fixtures";

// "Summarize with AI" in the result editor UI-004 (task #243, story #59): UI-010 only if something unsaved would be
// replaced (`needsReplaceConfirmation`), otherwise a direct start; UI-009 before UI-010; the view stays UI-004 and the
// focus returns to "Summarize with AI"; the end of the summary while the window shows another node or the project list.
// docs/ux/screens/UI-004-result-editor/screen.md, UI-010-replace-draft/screen.md, UI-003-workspace/screen.md, FLOW-005;
// TechSpec 2.5 "Begriffe", 2.10 "Auslösen", 6 F-SUM-01 to F-SUM-04, F-SUM-08, F-SUM-09a, F-SUM-12, F-SUM-15.
// AC-REQ-073-03, AC-REQ-073-04, DER-59-04, DER-59-05, DER-59-09, DER-59-10, DER-59-11.

const FIRST_DRAFT = "## First AI draft\n\nKeep BM25 as fallback.";
const SECOND_DRAFT = "## Second AI draft\n\nUse hybrid search.";
const step = (text: string) => ({ actions: [{ type: "init" }, { type: "reply", parts: 3, partMs: 700, text }] });
/** The first summary gives the first draft, every further one the second draft. */
const SCENARIO = { requests: [step(FIRST_DRAFT)], default: step(SECOND_DRAFT) };

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    const scenarioFile = path.join(project.dir, "scenario.json");
    await fsp.writeFile(scenarioFile, JSON.stringify(SCENARIO));
    await use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile });
  },
});

/** Scenario `slow_10s` of fake-claude: the summary takes about 10 s. */
const slowTest = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) =>
    use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO: "slow_10s" }),
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RBP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RBA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RBA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RBA2",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9RBA5",
};
const CONCEPT_2 = "Hybrid-Suche mit BM25 (Konzept)";
const CHANGED_2 = "Hybrid-Suche mit BM25 (Konzept), überarbeitet";
const DIALOG_TEXT =
  "2 Retrieval has an unsaved draft. If you summarize again, the new AI draft replaces it as soon as it arrives. Until then your draft stays untouched.";

async function seed(projectFolder: string, options: { consent?: boolean } = {}) {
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
  if (options.consent === false) return;
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const row = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const editResult = (page: Page) => page.getByRole("button", { name: "Edit result" });
/** In UI-004 if it is open, otherwise in the section "Result" of UI-003. */
const summarize = (page: Page) => page.getByRole("button", { name: "Summarize with AI" }).last();
const resultField = (page: Page) => page.getByRole("textbox", { name: "Result (Markdown)" });
const replaceDialog = (page: Page) => page.getByRole("alertdialog", { name: "Replace the unsaved draft?" });
const keepDraft = (page: Page) => replaceDialog(page).getByRole("button", { name: "Keep my draft" });
const summarizeAndReplace = (page: Page) => replaceDialog(page).getByRole("button", { name: "Summarize and replace" });
const dataNotice = (page: Page) => page.getByRole("dialog", { name: "Your content is sent to the AI provider" });
const draftNotice = (page: Page) => page.locator(".banner").filter({ hasText: "There is an unsaved AI draft for this node." });
const editorNotice = (page: Page, text: string) => page.getByRole("dialog", { name: "Edit result" }).getByRole("status").filter({ hasText: text });

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

async function attachScreenshot(page: Page, state: string) {
  const { width } = page.viewportSize()!;
  await test.info().attach(`${state}@${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
}

/** Opens the plan and the node with the row name `name`, after the consent of the window is loaded. */
async function openNode(page: Page, name: string, title: string) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
  await row(page, name).click();
  await expect(heading(page)).toHaveText(title);
}

/** UI-004 of node 2 with the saved concept ("Edit result"). */
async function editRetrieval(page: Page) {
  await openNode(page, "2 Retrieval, Concept", "2 Retrieval");
  await editResult(page).click();
  await expect(resultField(page)).toHaveValue(CONCEPT_2);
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

/** UI-004 of node 2 is still shown in edit mode: its head and the field. */
async function expectEditorOfRetrieval(page: Page, text: string) {
  await expect(page.getByRole("dialog", { name: "Edit result" }).locator(".modal-dialog__head")).toContainText("2 Retrieval");
  await expect(resultField(page)).toHaveValue(text);
}

test("UI-004.empty (DER-59-09, F-SUM-01): with an empty field Summarize with AI starts at once with replaceConfirmed false; UI-004 stays and shows the arriving AI draft", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openNode(page, "3 Auswertung, No result yet", "3 Auswertung");
  await editResult(page).click();
  await expect(resultField(page)).toHaveValue("");
  await expect(editorNotice(page, "New result, not saved yet")).toBeVisible();
  // Foot in the tab order of design 0.5 (TechSpec v0.31 2.10): Summarize with AI, Discard draft, Close, Save as concept,
  // Save as fixed plan.
  const foot = page.locator(".modal-dialog__foot").getByRole("button");
  await expect(foot).toHaveText(["Summarize with AI", "Discard draft", "Close", "Save as concept", "Save as fixed plan"]);
  await expect(summarize(page).locator("[data-icon='summarize']")).toHaveCount(1);
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-004.empty");
  const requests = recordRequests(page);

  await summarize(page).click();
  await expect(replaceDialog(page)).toHaveCount(0);
  await expect.poll(() => requests).toEqual([JSON.stringify({ replaceConfirmed: false })]);
  await expect(page.getByRole("heading", { level: 1, name: "3 Auswertung" })).toBeVisible();
  await expect(resultField(page)).toBeVisible();

  await expect(resultField(page)).toHaveValue(FIRST_DRAFT);
  await expect(editorNotice(page, "AI draft, not saved yet")).toBeVisible();
  await expect(resultField(page)).toBeFocused();
  expect(await runs(project.dir)).toBe(1);
  await expectNoAxeViolations(page);
});

test("UI-004.default (DER-59-09, F-SUM-02): the unchanged saved text and a field emptied to blanks start without UI-010", async ({ page, project }) => {
  await seed(project.dir);
  await editRetrieval(page);
  await expect(editorNotice(page, "Unsaved changes")).toBeVisible();
  const requests = recordRequests(page);

  await summarize(page).click();
  await expect(replaceDialog(page)).toHaveCount(0);
  await expect.poll(() => requests).toEqual([JSON.stringify({ replaceConfirmed: false })]);
  await expectEditorOfRetrieval(page, CONCEPT_2);
  await expect(resultField(page)).toHaveValue(FIRST_DRAFT);
  await expectNoAxeViolations(page);

  // Discarding the unchanged AI draft (after the question, its text differs from the saved one: TechSpec v0.31 2.5)
  // ends the edit and removes the draft; then the saved text is deleted to blanks.
  await page.getByRole("dialog", { name: "Edit result", exact: true }).getByRole("button", { name: "Discard draft" }).click();
  await page.getByRole("alertdialog", { name: "Discard the draft?" }).getByRole("button", { name: "Discard draft" }).click();
  await expect(resultField(page)).toHaveCount(0);
  await expect(draftNotice(page)).toHaveCount(0);
  await editResult(page).click();
  await resultField(page).fill("   ");
  await summarize(page).click();
  await expect(replaceDialog(page)).toHaveCount(0);
  await expect.poll(() => requests).toEqual([JSON.stringify({ replaceConfirmed: false }), JSON.stringify({ replaceConfirmed: false })]);
  await expect(resultField(page)).toHaveValue(SECOND_DRAFT);
  expect(await runs(project.dir)).toBe(2);
});

test("UI-010.default from UI-004 (DER-59-04, DER-59-05, AC-REQ-073-03, F-SUM-03 with changed text): a changed edit opens UI-010; Keep my draft and ESC send nothing, keep the edit and UI-004, and return the focus", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await editRetrieval(page);
  await resultField(page).fill(CHANGED_2);
  const requests = recordRequests(page);

  await summarize(page).click();
  const dialog = replaceDialog(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  await expect(dialog.getByRole("heading", { level: 2 })).toHaveText("Replace the unsaved draft?");
  await expect(dialog.locator(".modal-dialog__head [data-icon='warning']")).toHaveCount(1);
  await expect(dialog.getByText(DIALOG_TEXT, { exact: true })).toBeVisible();
  await expect(dialog).toHaveAccessibleDescription(DIALOG_TEXT);
  await expect(summarizeAndReplace(page)).toHaveClass(/button--primary/);
  await expect(keepDraft(page)).toBeFocused();
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-010.default");
  // Focus trap.
  await page.keyboard.press("Tab");
  await expect(summarizeAndReplace(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(keepDraft(page)).toBeFocused();

  await keepDraft(page).click();
  await expect(dialog).toHaveCount(0);
  await expect(summarize(page)).toBeFocused();
  await expectEditorOfRetrieval(page, CHANGED_2);

  await page.keyboard.press("Enter");
  await expect(keepDraft(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(summarize(page)).toBeFocused();
  await expectEditorOfRetrieval(page, CHANGED_2);
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-004.default");

  expect(requests).toEqual([]);
  expect(await runs(project.dir)).toBe(0);
});

test("UI-010.default from UI-004 (AC-REQ-073-04, DER-59-05, F-SUM-04): Summarize and replace closes the dialog at once, sends replaceConfirmed true, keeps the edit until the new AI draft arrives in UI-004", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await editRetrieval(page);
  await resultField(page).fill(CHANGED_2);
  const requests = recordRequests(page);

  await summarize(page).click();
  await summarizeAndReplace(page).click();
  await expect(replaceDialog(page)).toHaveCount(0);
  await expect(summarize(page)).toBeFocused();
  await expect.poll(() => requests).toEqual([JSON.stringify({ replaceConfirmed: true })]);
  await expectEditorOfRetrieval(page, CHANGED_2);

  await expect(resultField(page)).toHaveValue(FIRST_DRAFT);
  await expect(editorNotice(page, "AI draft, not saved yet")).toBeVisible();
  expect(await runs(project.dir)).toBe(1);
  await expectNoAxeViolations(page);
});

test("UI-010.default from UI-004 (DER-59-10, AC-REQ-073-03, AC-REQ-073-04 for the AI draft, F-SUM-03): with an AI draft of the node the unchanged saved text needs UI-010; Keep keeps text and draft; replacing brings the new draft", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  // Node 2 gets the first AI draft while the window shows node 3.
  await openNode(page, "2 Retrieval, Concept", "2 Retrieval");
  await summarize(page).click();
  await row(page, "3 Auswertung, No result yet").click();
  await expect(row(page, "2 Retrieval, Concept, Draft")).toBeVisible();
  await row(page, "2 Retrieval, Concept, Draft").click();
  await expect(draftNotice(page)).toBeVisible();
  const requests = recordRequests(page);

  await editResult(page).click();
  await expect(resultField(page)).toHaveValue(CONCEPT_2);
  await summarize(page).click();
  await expect(replaceDialog(page)).toBeVisible();
  await expect(keepDraft(page)).toBeFocused();
  await expectNoAxeViolations(page);
  await keepDraft(page).click();
  await expect(summarize(page)).toBeFocused();
  await expectEditorOfRetrieval(page, CONCEPT_2);
  expect(requests).toEqual([]);
  expect(await runs(project.dir)).toBe(1);

  // The AI draft is unchanged: discarding the unchanged saved edit leaves it, and it opens with its text.
  await page.getByRole("dialog", { name: "Edit result", exact: true }).getByRole("button", { name: "Discard draft" }).click();
  await draftNotice(page).getByRole("button", { name: "Review AI draft" }).click();
  await expect(resultField(page)).toHaveValue(FIRST_DRAFT);

  // An edit from an AI draft needs UI-010 as well; replacing it brings the new draft.
  await summarize(page).click();
  await summarizeAndReplace(page).click();
  await expect.poll(() => requests).toEqual([JSON.stringify({ replaceConfirmed: true })]);
  await expect(resultField(page)).toHaveValue(SECOND_DRAFT);
  await expect(editorNotice(page, "AI draft, not saved yet")).toBeVisible();
  expect(await runs(project.dir)).toBe(2);
});

test("UI-009 before UI-010 in UI-004 (DER-59-05, F-SUM-12): Cancel in UI-009 sends nothing and opens no UI-010; Continue opens UI-010, then the request goes with replaceConfirmed true", async ({
  page,
  project,
}) => {
  await seed(project.dir, { consent: false });
  await editRetrieval(page);
  await resultField(page).fill(CHANGED_2);
  const requests = recordRequests(page);

  await summarize(page).click();
  await expect(dataNotice(page)).toBeVisible();
  await expect(replaceDialog(page)).toHaveCount(0);
  await dataNotice(page).getByRole("button", { name: "Cancel" }).click();
  await expect(dataNotice(page)).toBeHidden();
  await expect(replaceDialog(page)).toHaveCount(0);
  await expect(summarize(page)).toBeFocused();
  expect(requests).toEqual([]);

  await summarize(page).click();
  await dataNotice(page).getByRole("checkbox", { name: "I understand and want to continue" }).check();
  await dataNotice(page).getByRole("button", { name: "Continue" }).click();
  await expect(dataNotice(page)).toBeHidden();
  await expect(replaceDialog(page)).toBeVisible();
  await expect(keepDraft(page)).toBeFocused();
  expect(requests).toEqual([]);
  await summarizeAndReplace(page).click();
  await expect(replaceDialog(page)).toHaveCount(0);
  await expect.poll(() => requests).toEqual([JSON.stringify({ replaceConfirmed: true })]);
  await expect(resultField(page)).toHaveValue(FIRST_DRAFT);
  expect(await runs(project.dir)).toBe(1);
});

slowTest.describe("end of a summary started in UI-004 while the window does not show the node (DER-59-11)", () => {
  const lockUrl = `/api/plans/${RAG.planId}/nodes/${RAG.n2}/result-lock`;
  const isRelease = (request: Request) => request.method() === "DELETE" && request.url().endsWith(lockUrl);

  /** Starts the summary from UI-004 of node 2 with a changed edit ("Summarize and replace"). */
  async function startFromEditor(page: Page) {
    await editRetrieval(page);
    await resultField(page).fill(CHANGED_2);
    await summarize(page).click();
    const accepted = page.waitForResponse((response) => response.url().endsWith("/summary/request") && response.status() === 202);
    await summarizeAndReplace(page).click();
    await accepted;
    // UI-004 closes without ending the edit, so that the tree and the header can be used.
    await page.keyboard.press("Escape");
    await expect(resultField(page)).toHaveCount(0);
  }

  /** Node 2 shows UI-003 with the notice of the AI draft; a second window can open the draft (#136). */
  async function expectDraftForAnyWindow(page: Page, other: Page) {
    await row(page, "2 Retrieval, Concept, Draft").click();
    await expect(heading(page)).toHaveText("2 Retrieval");
    await expect(draftNotice(page).getByRole("button", { name: "Review AI draft" })).toBeVisible();
    await expect(resultField(page)).toHaveCount(0);
    await expect(page.locator(".result-content")).toContainText(CONCEPT_2);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.default-ai-draft");

    await openNode(other, "2 Retrieval, Concept, Draft", "2 Retrieval");
    await draftNotice(other).getByRole("button", { name: "Review AI draft" }).click();
    await expect(resultField(other)).toHaveValue(/Simulated draft of the result\./);
    await expectNoAxeViolations(other);
  }

  slowTest("UI-003.default (DER-59-11, F-SUM-08): the draft arrives while another node is shown; the edit is replaced and released", async ({ page, context, project }) => {
    await seed(project.dir);
    await startFromEditor(page);
    // Hang limit above the central 15 s (TechSpec 4.1 (a)): waits for the end of an AI run of 5 s to 10 s.
    const released = page.waitForRequest(isRelease, { timeout: 20_000 });
    await row(page, "3 Auswertung, No result yet").click();
    await expect(heading(page)).toHaveText("3 Auswertung");

    expect((await released).postDataJSON()).toEqual({ discardAiDraftId: null });
    await expectDraftForAnyWindow(page, await context.newPage());
  });

  slowTest("UI-003.default (DER-59-11, F-SUM-09a): the draft arrives in the project list; nothing but the release is sent there", async ({ page, context, project }) => {
    await seed(project.dir);
    await startFromEditor(page);
    const calls: string[] = [];
    page.on("request", (request) => {
      const { pathname } = new URL(request.url());
      if (/\/nodes\/[^/]+(\/result-lock)?$/.test(pathname)) calls.push(`${request.method()} ${pathname}`);
    });
    // Hang limit above the central 15 s (TechSpec 4.1 (a)): waits for the end of an AI run of 5 s to 10 s.
    const released = page.waitForRequest(isRelease, { timeout: 20_000 });
    await page.getByRole("link", { name: "Projects" }).click();
    const projectLink = page.getByRole("link", { name: "Eigenes produktives RAG" });
    await expect(projectLink).toBeVisible();

    expect((await released).postDataJSON()).toEqual({ discardAiDraftId: null });
    expect(calls).toEqual([`DELETE ${lockUrl}`]);
    await expect(projectLink).toBeVisible();
    await projectLink.click();
    await expectDraftForAnyWindow(page, await context.newPage());
  });

  slowTest("UI-003.default (DER-59-11, F-SUM-15): back in the plan before the draft arrives, node 2 does not count as shown", async ({ page, context, project }) => {
    await seed(project.dir);
    await startFromEditor(page);
    // Hang limit above the central 15 s (TechSpec 4.1 (a)): waits for the end of an AI run of 5 s to 10 s.
    const released = page.waitForRequest(isRelease, { timeout: 20_000 });
    await page.getByRole("link", { name: "Projects" }).click();
    await page.getByRole("link", { name: "Eigenes produktives RAG" }).click();
    await expect(heading(page)).toHaveText("Eigenes produktives RAG");

    expect((await released).postDataJSON()).toEqual({ discardAiDraftId: null });
    await expect(heading(page)).toHaveText("Eigenes produktives RAG");
    await expectDraftForAnyWindow(page, await context.newPage());
  });
});
