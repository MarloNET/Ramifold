import fsp from "node:fs/promises";
import path from "node:path";
import type { Browser, Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, expectMessage, expectNoAxeViolations, loadFonts, nodeAction, ramifoldTest } from "./fixtures";

// "Discard draft" with the question and the AI draft discarded in all windows (task #351, story #350): TechSpec v0.31
// 2.5 "Verwerfen", "Verwerfen auf dem Server", "Sperre holen nach Zweck" (`review_ai_draft`), 6 (F-DIS-01, F-DIS-03,
// F-DIS-05), 8.7 (AL-18, K-01); docs/ux/screens/UI-004-result-editor/screen.md ("Discard draft", `permission (Entwurf
// verworfen)`), UI-003-workspace/screen.md (`draft no longer available`). AC-REQ-073-08, AC-REQ-073-09, AC-REQ-071-09,
// DER-350-01, DER-350-02. Two browser contexts are two windows of the same instance.

const scenarioFile = (projectDir: string) => path.join(projectDir, "scenario.json");
const releaseFile = (projectDir: string) => path.join(projectDir, "release");
const AI_DRAFT = "Hybrid-Suche mit BM25";

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    // The summary holds after its only part until the test creates the release file, so that the triggering window can
    // leave the node first and no window takes the lock of the AI draft.
    const reply = { type: "reply", parts: 1, partMs: 100, text: AI_DRAFT, holdAfter: 1, releaseFile: releaseFile(project.dir) };
    await fsp.writeFile(scenarioFile(project.dir), JSON.stringify({ requests: [], default: { actions: [{ type: "init" }, reply] } }));
    await use({ RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) });
  },
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RDP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RDA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RDA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RDA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RDA3",
};
const CONCEPT_A = "A";
const EDITED = "Hybrid-Suche, überarbeitet";
const MSG_017 = "This draft was discarded in another window. The node was reloaded. Your text stays here so you can copy it.";

/** Node 2 "Retrieval" with the saved concept "A" (one version), child 2.1 without a result; data notice confirmed. */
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
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9RDR1", nodeId: RAG.n2, status: "concept", content: CONCEPT_A, createdAt: "2026-11-20T10:00:00.000Z" }],
  });
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

/** A second window in its own browser context, with the same network rule as the fixture (only the instance). */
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
const editResult = (page: Page) => page.getByRole("button", { name: "Edit result" });
const resultField = (page: Page) => page.getByRole("textbox", { name: "Result (Markdown)" });
const resultContent = (page: Page) => page.locator(".result-content");
const discardDraft = (page: Page) => page.getByRole("dialog", { name: "Edit result", exact: true }).getByRole("button", { name: "Discard draft" });
const question = (page: Page) => page.getByRole("alertdialog", { name: "Discard the draft?" });
const draftNotice = (page: Page) => page.locator(".banner").filter({ hasText: "There is an unsaved AI draft for this node." });
const reviewAiDraft = (page: Page) => draftNotice(page).getByRole("button", { name: "Review AI draft" });
const draftGoneBanner = (page: Page) => page.locator(".banner-strip").getByRole("status").filter({ hasText: MSG_017 });
const versionFiles = (projectFolder: string) => fsp.readdir(path.join(projectFolder, ".ramifold", "plans", RAG.planId, "results", RAG.n2));

/** The locked "Discard draft" of the open question does nothing: no request, the question stays; "Keep editing" closes it. */
async function expectLockedQuestion(page: Page, message: RegExp) {
  await expect(question(page).getByRole("alert").filter({ hasText: message })).toBeVisible();
  const confirm = question(page).getByRole("button", { name: "Discard draft" });
  await expect(confirm).toHaveAttribute("aria-disabled", "true");
  const requests: string[] = [];
  page.on("request", (request) => requests.push(`${request.method()} ${request.url()}`));
  await confirm.click({ force: true });
  await expectNoAxeViolations(page);
  await expect(question(page)).toBeVisible();
  await confirm.press("Enter");
  await expect(question(page)).toBeVisible();
  expect(requests).toEqual([]);
  await question(page).getByRole("button", { name: "Keep editing" }).click();
  await expect(question(page)).toHaveCount(0);
  await expect(resultField(page)).toHaveValue(EDITED);
}

async function attachScreenshot(page: Page, state: string) {
  const { width } = page.viewportSize()!;
  await test.info().attach(`${state}@${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
}

async function openNode(page: Page, row: string, heading: string) {
  if (!page.url().includes(`/plans/${RAG.planId}`)) await page.goto(`/plans/${RAG.planId}`);
  await treeRow(page, row).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
}

/**
 * The simulated Claude Code delivers the AI draft "Hybrid-Suche mit BM25" for node 2 while no window edits the result:
 * `page` starts the summary and leaves node 2 before it ends; afterwards `page` and `other` show node 2 with the notice.
 */
async function aiDraftInTwoWindows(page: Page, other: Page, projectFolder: string) {
  await openNode(page, "2 Retrieval, Concept", "2 Retrieval");
  await page.getByRole("button", { name: "Summarize with AI" }).click();
  await openNode(page, "2.1 Chunking, No result yet", "2.1 Chunking");
  await fsp.writeFile(releaseFile(projectFolder), "");
  await expect(treeRow(page, "2 Retrieval, Concept, Draft")).toBeVisible();
  for (const window of [page, other]) {
    await openNode(window, "2 Retrieval, Concept, Draft", "2 Retrieval");
    await expect(reviewAiDraft(window)).toBeVisible();
  }
}

test.beforeEach(async ({ project }) => {
  await seed(project.dir);
});

test("F-DIS-01 (AC-REQ-073-08, AC-REQ-073-09, DER-350-01): Keep editing keeps the edit; Discard draft shows A without draft and keeps the versions", async ({
  page,
  project,
}) => {
  await openNode(page, "2 Retrieval, Concept", "2 Retrieval");
  const versionsBefore = await versionFiles(project.dir);
  await editResult(page).click();
  await resultField(page).fill(EDITED);

  // The question: alert dialog "Discard the draft?" with the initial focus on "Keep editing".
  await discardDraft(page).click();
  await expect(question(page)).toBeVisible();
  await expect(question(page)).toHaveAttribute("aria-modal", "true");
  await expect(question(page).locator('[data-icon="warning"]')).toHaveCount(1);
  await expect(question(page).getByRole("button")).toHaveText(["Keep editing", "Discard draft"]);
  // The text of the mockup UI-004-discard-draft-confirm.png with number and title of the node, describing the dialog (#436).
  await expect(question(page)).toHaveAccessibleDescription(
    "The unsaved changes to the result of 2 Retrieval are lost. The saved result stays as it is.",
  );
  await expect(question(page).getByRole("button", { name: "Keep editing" })).toBeFocused();
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-004.discard-confirm");

  // AC-REQ-073-08: declined, the edit is unchanged.
  await question(page).getByRole("button", { name: "Keep editing" }).click();
  await expect(question(page)).toHaveCount(0);
  await expect(resultField(page)).toHaveValue(EDITED);
  await expect(treeRow(page, "2 Retrieval, Concept, Draft")).toBeVisible();

  // AC-REQ-073-09: confirmed, 2 shows "A" without a draft; the number of versions is unchanged.
  const released = page.waitForRequest((request) => request.method() === "DELETE" && request.url().endsWith("/result-lock"));
  await discardDraft(page).click();
  await question(page).getByRole("button", { name: "Discard draft" }).click();
  expect((await released).postDataJSON()).toEqual({ discardAiDraftId: null });
  await expect(question(page)).toHaveCount(0);
  await expect(resultField(page)).toHaveCount(0);
  await expect(resultContent(page)).toHaveText(CONCEPT_A);
  await expect(treeRow(page, "2 Retrieval, Concept")).toBeVisible();
  await expect(page.getByText(EDITED)).toHaveCount(0);
  expect(await versionFiles(project.dir)).toEqual(versionsBefore);
  await expectNoAxeViolations(page);
});

test("F-DIS-03 (AC-REQ-071-09, DER-350-01): the unedited AI draft discarded in window A after the question is gone in window B, which can edit A", async ({
  page,
  project,
  browser,
  baseURL,
}) => {
  const b = await secondWindow(browser, baseURL!);
  await aiDraftInTwoWindows(page, b.page, project.dir);

  // Window A reviews the AI draft and discards it: its text differs from "A", so the question comes.
  const reviewed = page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith("/result-lock"));
  await reviewAiDraft(page).click();
  const reviewBody = (await reviewed).postDataJSON() as { purpose: string; aiDraftId: string };
  expect(reviewBody).toEqual({ purpose: "review_ai_draft", aiDraftId: expect.stringMatching(/^[0-9A-HJKMNP-TV-Z]{26}$/) });
  await expect(resultField(page)).toHaveValue(AI_DRAFT);
  const released = page.waitForRequest((request) => request.method() === "DELETE" && request.url().endsWith("/result-lock"));
  await discardDraft(page).click();
  await expect(question(page).getByRole("button", { name: "Keep editing" })).toBeFocused();
  await question(page).getByRole("button", { name: "Discard draft" }).click();
  expect((await released).postDataJSON()).toEqual({ discardAiDraftId: reviewBody.aiDraftId });
  await expect(resultField(page)).toHaveCount(0);
  await expect(resultContent(page)).toHaveText(CONCEPT_A);
  await expect(draftNotice(page)).toHaveCount(0);
  await expect(treeRow(page, "2 Retrieval, Concept")).toBeVisible();

  // Window B opens node 2 again (its tree row still has the mark from before, no live update): no AI draft, the
  // concept "A", and it can edit it.
  await openNode(b.page, "2.1 Chunking, No result yet", "2.1 Chunking");
  await openNode(b.page, "2 Retrieval, Concept, Draft", "2 Retrieval");
  await expect(treeRow(b.page, "2 Retrieval, Concept")).toBeVisible();
  await expect(draftNotice(b.page)).toHaveCount(0);
  await expect(resultContent(b.page)).toHaveText(CONCEPT_A);
  await expectNoAxeViolations(b.page);
  await editResult(b.page).click();
  await expect(resultField(b.page)).toHaveValue(CONCEPT_A);
  expect(b.consoleErrors).toEqual([]);
  await b.page.context().close();
});

test.describe("with a stale view of the AI draft", () => {
  test.use({ expectedConsoleErrors: [/status of 409/] });

  test("F-DIS-05 (DER-350-02): window B reviews the AI draft discarded in window A: 409 ai_draft_gone, MSG-017 in the banner strip, UI-004 does not open, the node is loaded anew, inputs stay", async ({
    page,
    project,
    browser,
    baseURL,
  }) => {
    const a = await secondWindow(browser, baseURL!);
    await aiDraftInTwoWindows(a.page, page, project.dir);
    await page.getByRole("textbox", { name: "Message" }).fill("Noch eine Frage");

    // Window A discards the AI draft; B still shows the notice (no live update).
    await reviewAiDraft(a.page).click();
    await discardDraft(a.page).click();
    await question(a.page).getByRole("button", { name: "Discard draft" }).click();
    await expect(resultField(a.page)).toHaveCount(0);
    await expect(reviewAiDraft(page)).toBeVisible();

    const refused = page.waitForResponse((response) => response.request().method() === "POST" && response.url().endsWith("/result-lock"));
    const reloaded = page.waitForResponse((response) => response.request().method() === "GET" && response.url().endsWith(`/nodes/${RAG.n2}`));
    await reviewAiDraft(page).click();
    const answer = await refused;
    expect(answer.status()).toBe(409);
    expect(await answer.json()).toEqual({ error: { code: "ai_draft_gone" } });
    await reloaded;
    await expect(resultField(page)).toHaveCount(0);
    await expect(draftGoneBanner(page)).toBeVisible();
    await expect(draftGoneBanner(page).locator('[data-icon="info"]')).toHaveCount(1);
    await expect(draftNotice(page)).toHaveCount(0);
    await expect(treeRow(page, "2 Retrieval, Concept")).toBeVisible();
    await expect(resultContent(page)).toHaveText(CONCEPT_A);
    await expectMessage(page.getByRole("textbox", { name: "Message" }), "Noch eine Frage");
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.draft-no-longer-available");

    // "Dismiss" removes MSG-017; another node ends it as well.
    await draftGoneBanner(page).getByRole("button", { name: "Dismiss" }).click();
    await expect(draftGoneBanner(page)).toHaveCount(0);
    expect(a.consoleErrors).toEqual([]);
    await a.page.context().close();
  });
});

test.describe("with a failed Discard draft", () => {
  test.use({ expectedConsoleErrors: [/status of 409/] });

  test("UI-004 permission (Entwurf verworfen) (DER-350-02, AL-18): 409 ai_draft_gone from Discard draft shows MSG-017 in the editor; the text stays, Save as … and Discard draft are disabled", async ({
    page,
  }) => {
    await openNode(page, "2 Retrieval, Concept", "2 Retrieval");
    await editResult(page).click();
    await resultField(page).fill(EDITED);
    // Not reachable while the window holds the lock (AL-18); the answer of the server is simulated.
    await page.route("**/result-lock", (route) =>
      route.request().method() === "DELETE"
        ? route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ error: { code: "ai_draft_gone" } }) })
        : route.fallback(),
    );
    await discardDraft(page).click();
    await question(page).getByRole("button", { name: "Discard draft" }).click();
    const banner = page.getByRole("dialog", { name: "Edit result" }).getByRole("status").filter({ hasText: MSG_017 });
    await expect(banner).toBeVisible();
    await expect(resultField(page)).toHaveValue(EDITED);
    for (const name of ["Discard draft", "Save as concept", "Save as fixed plan"]) {
      await expect(page.getByRole("dialog", { name: "Edit result" }).getByRole("button", { name })).toHaveAttribute("aria-disabled", "true");
    }
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-004.permission-draft-discarded");
    await banner.getByRole("button", { name: "Dismiss" }).click();
    await expect(banner).toHaveCount(0);
    await expect(discardDraft(page)).toHaveAttribute("aria-disabled", "true");

    // "Close" ends the edit, frees the lock and loads the node again (TechSpec 2.5 "Schließen von UI-004").
    await page.unroute("**/result-lock");
    const released = page.waitForRequest((request) => request.method() === "DELETE" && request.url().endsWith("/result-lock"));
    await page.locator(".modal-dialog__foot").getByRole("button", { name: "Close" }).click();
    expect((await released).postDataJSON()).toEqual({ discardAiDraftId: null });
    await expect(resultField(page)).toHaveCount(0);
    await expect(treeRow(page, "2 Retrieval, Concept")).toBeVisible();
  });

  test("409 plan_read_only from Discard draft (DER-350-02): MSG-005 shows, the entry stays", async ({ page }) => {
    await openNode(page, "2 Retrieval, Concept", "2 Retrieval");
    await editResult(page).click();
    await resultField(page).fill(EDITED);
    await page.route("**/result-lock", (route) =>
      route.request().method() === "DELETE"
        ? route.fulfill({
            status: 409,
            contentType: "application/json",
            body: JSON.stringify({ error: { code: "plan_read_only", details: { planId: RAG.planId } } }),
          })
        : route.fallback(),
    );
    await discardDraft(page).click();
    await question(page).getByRole("button", { name: "Discard draft" }).click();
    await expect(page.getByRole("dialog", { name: "Edit result" }).getByRole("alert").filter({ hasText: "was changed outside Ramifold" })).toBeVisible();
    await expect(resultField(page)).toHaveValue(EDITED);
    await expect(treeRow(page, "2 Retrieval, Concept, Draft")).toBeVisible();
    await expect(discardDraft(page)).toHaveAttribute("aria-disabled", "true");
    await expectNoAxeViolations(page);
  });
});

test.describe("with the question open when the window gets locked (CR-418-01)", () => {
  test.use({ expectedConsoleErrors: [/status of 409|ERR_INCOMPLETE_CHUNKED_ENCODING/] });

  test("UI-004.server-down (DER-350-01): the locked Discard draft keeps the question open with MSG-013 and discards nothing", async ({ page, ramifold }) => {
    await openNode(page, "2 Retrieval, Concept", "2 Retrieval");
    await editResult(page).click();
    await resultField(page).fill(EDITED);
    await discardDraft(page).click();
    await expect(question(page)).toBeVisible();

    await loadFonts(page);
    await ramifold.stop();
    await expectLockedQuestion(page, /^Ramifold is no longer running\./);
  });

  test("UI-004.read-only (DER-350-01): the locked Discard draft keeps the question open with MSG-005 and discards nothing", async ({ page, project }) => {
    await openNode(page, "2 Retrieval, Concept", "2 Retrieval");
    // "Move up" reaches the server only after the question is open; the server then finds the change from outside.
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/move", async (route) => {
      await held;
      await route.continue();
    });
    await (await nodeAction(page, "Move up")).click();
    await editResult(page).click();
    await resultField(page).fill(EDITED);
    await discardDraft(page).click();
    await expect(question(page)).toBeVisible();

    const file = path.join(project.dir, ".ramifold", "plans", RAG.planId, "nodes", `${RAG.n1}.json`);
    const node = JSON.parse(await fsp.readFile(file, "utf8")) as Record<string, unknown>;
    await fsp.writeFile(file, `${JSON.stringify({ ...node, title: "Von Hand" }, null, 2)}\n`);
    release();
    await expectLockedQuestion(page, /was changed outside Ramifold/);
  });
});

// Bug #437 (Inbox #429, #459): while "Discard draft" waits for `DELETE …/result-lock`, the field is only readable and
// "Close", "x" and Esc do nothing (the rule of saving, CR-441-01), so nothing typed after the confirmation is lost and a
// failed discard always shows in the dialog. The answer of the server is held with `page.route`.
const editDialog = (page: Page) => page.getByRole("dialog", { name: "Edit result", exact: true });
const editFoot = (page: Page) => editDialog(page).locator(".modal-dialog__foot");

/** Confirms "Discard draft" of the edit EDITED and holds the answer of the server until the returned function runs. */
async function discardHeld(page: Page, answer: { status: number; body?: unknown }) {
  await openNode(page, "2 Retrieval, Concept", "2 Retrieval");
  await editResult(page).click();
  await resultField(page).fill(EDITED);
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/result-lock", async (route) => {
    if (route.request().method() !== "DELETE") return route.fallback();
    await held;
    if (answer.body === undefined) await route.continue();
    else await route.fulfill({ status: answer.status, contentType: "application/json", body: JSON.stringify(answer.body) });
  });
  const sent = page.waitForRequest((request) => request.method() === "DELETE" && request.url().endsWith("/result-lock"));
  await discardDraft(page).click();
  await question(page).getByRole("button", { name: "Discard draft" }).click();
  await sent;
  return release;
}

/** While the discard runs: the field is only readable and keeps its text; Close, x and Esc leave the dialog open. */
async function expectBusyWhileDiscarding(page: Page) {
  await expect(resultField(page)).toHaveAttribute("aria-readonly", "true");
  await resultField(page).focus();
  await page.keyboard.type(" und mehr");
  await expect(resultField(page)).toHaveValue(EDITED);
  for (const name of ["Summarize with AI", "Discard draft", "Close", "Save as concept", "Save as fixed plan"]) {
    await expect(editFoot(page).getByRole("button", { name, exact: true })).toHaveAttribute("aria-disabled", "true");
  }
  await expectNoAxeViolations(page);
  await editFoot(page).getByRole("button", { name: "Close" }).click({ force: true });
  await expect(editDialog(page)).toBeVisible();
  await editDialog(page).locator(".modal-dialog__close").click();
  await expect(editDialog(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(editDialog(page)).toBeVisible();
  await expect(resultField(page)).toHaveValue(EDITED);
}

test("Bug #437 and case C (AC-REQ-073-08, AC-REQ-073-09): while Discard draft waits for the server, the field is only readable and Close, x and Esc do nothing; on 200 the edit is discarded", async ({
  page,
  project,
}) => {
  const versionsBefore = await versionFiles(project.dir);
  const release = await discardHeld(page, { status: 200 });
  await expectBusyWhileDiscarding(page);
  await attachScreenshot(page, "UI-004.discard-running");

  release();
  await expect(editDialog(page)).toHaveCount(0);
  await expect(resultContent(page)).toHaveText(CONCEPT_A);
  await expect(treeRow(page, "2 Retrieval, Concept")).toBeVisible();
  expect(await versionFiles(project.dir)).toEqual(versionsBefore);
});

test.describe("with a failed Discard draft held by the server", () => {
  test.use({ expectedConsoleErrors: [/status of 500/] });

  test("Bug #437 case B (TechSpec 2.5 Verwerfen): Close, x and Esc during the request do nothing, so the 500 shows MSG-002 in the dialog; the text stays editable and the entry stays", async ({
    page,
  }) => {
    const release = await discardHeld(page, { status: 500, body: { error: { code: "save_failed", details: { cause: "disk_full" } } } });
    await expectBusyWhileDiscarding(page);

    release();
    await expect(editDialog(page).getByRole("alert")).toContainText("Your change was not saved. Cause: The disk is full.");
    await expect(resultField(page)).toHaveValue(EDITED);
    await expect(resultField(page)).not.toHaveAttribute("aria-readonly", "true");
    await expect(treeRow(page, "2 Retrieval, Concept, Draft")).toBeVisible();
    await expect(editFoot(page).getByRole("button", { name: "Close" })).not.toHaveAttribute("aria-disabled", "true");
    await resultField(page).press("End");
    await page.keyboard.type(" und mehr");
    await expect(resultField(page)).toHaveValue(`${EDITED} und mehr`);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-004.error-discard");
  });
});
