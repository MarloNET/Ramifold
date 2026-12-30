import fsp from "node:fs/promises";
import path from "node:path";
import type { Page, Request } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, expectNoAxeViolations, loadFonts, nodeAction, ramifoldTest } from "./fixtures";

// The result edit survives a failed or stopped summary (task #133, story #60): UI-004.disabled while the summary runs
// (field only readable, the four actions aria-disabled, running indicator banner with "Stop" instead of the mark of the
// edit, Ctrl/Cmd+S without effect), then UI-004.error with MSG-016 or, after "Stop", no banner; the text is unchanged
// and editable again and the focus is on "Summarize with AI". server-down drops the banner and shows the mark;
// read-only keeps "Stop" usable. docs/ux/screens/UI-004-result-editor/screen.md (disabled, error), UI-003 (read-only,
// server-down); TechSpec 2.10 "UI-004 während der Anfrage", "Ende im auslösenden Fenster", 6 F-SUM-05, F-SUM-06,
// F-SUM-11, F-SUM-19 (a), (c), (d). AC-REQ-073-06, AC-REQ-073-07, DER-60-01, DER-60-02, DER-60-05, DER-60-06.

/** fake-claude with the shipped scenario `scenario`, recording its runs in the project folder. */
const withScenario = (scenario: string) =>
  ramifoldTest.extend({
    ramifoldEnv: async ({ project }, use) =>
      use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO: scenario }),
  });
const test = withScenario("usage_limit_after_30s");
const slowTest = withScenario("slow_60s");

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RKP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RKA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RKA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RKA2",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9RKA3",
};
const SAVED = "Hybrid-Suche";
const EDITED = "Hybrid-Suche, überarbeitet";
const RUNNING = "AI request running in 2 Retrieval. A summary is being created. The draft stays untouched until it arrives.";
const MSG_016_USAGE_LIMIT =
  "The AI request failed. Cause: The usage limit of the AI provider was reached. Your draft and the saved result are unchanged. Try again.";
const ACTIONS = ["Summarize with AI", "Discard draft", "Save as concept", "Save as fixed plan"];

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
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9RKR1", nodeId: RAG.n2, status: "concept", content: SAVED, createdAt: "2026-11-20T10:00:00.000Z" }],
  });
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const row = (page: Page, name: string | RegExp) => tree(page).getByRole("row", { name, exact: typeof name === "string" });
/** UI-004 in edit mode: a dialog over UI-003, which has its own "Summarize with AI" and its own banners behind it. */
const dialog = (page: Page) => page.getByRole("dialog", { name: "Edit result", exact: true });
const button = (page: Page, name: string) => dialog(page).getByRole("button", { name, exact: true });
const resultField = (page: Page) => page.getByRole("textbox", { name: "Result (Markdown)" });
const runningBanner = (page: Page) => dialog(page).getByRole("status").filter({ hasText: RUNNING });
const draftNotice = (page: Page, text: string) => dialog(page).locator(".result-editor__mark[role=status]").filter({ hasText: text });
const serverDownBanner = (page: Page) => dialog(page).getByRole("alert").filter({ hasText: "Ramifold is no longer running." });

async function attachScreenshot(page: Page, state: string) {
  const { width } = page.viewportSize()!;
  await test.info().attach(`${state}@${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
}

/** Every request of the page that matches. */
function record(page: Page, matches: (request: Request) => boolean): string[] {
  const seen: string[] = [];
  page.on("request", (request) => {
    if (matches(request)) seen.push(`${request.method()} ${new URL(request.url()).pathname}`);
  });
  return seen;
}
const isSave = (request: Request) => request.method() === "POST" && request.url().endsWith("/results");
const isAbort = (request: Request) => request.method() === "POST" && request.url().endsWith("/abort");

/** Number of runs fake-claude received. */
async function runs(projectFolder: string): Promise<number> {
  const names = await fsp.readdir(path.join(projectFolder, "record")).catch(() => [] as string[]);
  return names.filter((name) => /^\d+\.json$/.test(name)).length;
}

/**
 * F-SUM-04: node 2, "Edit result", text "Hybrid-Suche, überarbeitet", "Summarize with AI", "Summarize and replace";
 * resolves after the `202` answer, once fake-claude has the run.
 */
async function startSummaryOfEditedResult(page: Page, projectFolder: string) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
  await row(page, "2 Retrieval, Concept").click();
  await page.getByRole("button", { name: "Edit result", exact: true }).click();
  await resultField(page).fill(EDITED);
  await expect(draftNotice(page, "Unsaved changes")).toBeVisible();
  await button(page, "Summarize with AI").click();
  const accepted = page.waitForResponse((response) => response.url().endsWith("/summary/request") && response.status() === 202);
  await page.getByRole("alertdialog", { name: "Replace the unsaved draft?" }).getByRole("button", { name: "Summarize and replace" }).click();
  await accepted;
  await expect.poll(() => runs(projectFolder)).toBe(1);
}

/** UI-004.disabled (DER-60-01): text unchanged and only readable, the four actions aria-disabled, banner instead of the notice. */
async function expectDisabled(page: Page) {
  await expect(runningBanner(page)).toBeVisible();
  await expect(runningBanner(page).locator("[data-icon='ai-running']")).toHaveCount(1);
  await expect(draftNotice(page, "Unsaved changes")).toHaveCount(0);
  await expect(resultField(page)).toHaveValue(EDITED);
  await expect(resultField(page)).toHaveAttribute("aria-readonly", "true");
  await expect(resultField(page)).not.toBeEditable();
  for (const name of ACTIONS) await expect(button(page, name), name).toHaveAttribute("aria-disabled", "true");
  await expect(row(page, /^2 Retrieval, .*AI running$/)).toBeVisible();
}

/** Back to the state before the request: "Unsaved changes", text unchanged and editable, actions usable, focus on "Summarize with AI". */
async function expectEditableAgain(page: Page) {
  await expect(runningBanner(page)).toHaveCount(0);
  await expect(button(page, "Stop")).toHaveCount(0);
  await expect(draftNotice(page, "Unsaved changes")).toBeVisible();
  await expect(resultField(page)).toHaveValue(EDITED);
  await expect(resultField(page)).toBeEditable();
  await expect(resultField(page)).not.toHaveAttribute("aria-readonly");
  for (const name of ACTIONS) await expect(button(page, name), name).not.toHaveAttribute("aria-disabled");
  await expect(button(page, "Summarize with AI")).toBeFocused();
}

test.describe("scenario usage_limit_after_30s", () => {
  test("UI-004.disabled, UI-004.error (AC-REQ-073-06, DER-60-01, DER-60-02, F-SUM-05, F-SUM-11): the edit stays unchanged and read-only for 30 s, Ctrl+S does nothing; then MSG-016 names the cause and the text is editable again", async ({
    page,
    project,
  }) => {
    test.setTimeout(120_000);
    await seed(project.dir);
    const saves = record(page, isSave);
    await startSummaryOfEditedResult(page, project.dir);

    await expectDisabled(page);
    await expect(button(page, "Stop")).toBeVisible();
    await expect(button(page, "Stop").locator("[data-icon='stop']")).toHaveCount(1);
    // The text stays selectable.
    await resultField(page).focus();
    await page.keyboard.press("Control+a");
    expect(await resultField(page).evaluate((field: HTMLTextAreaElement) => field.value.slice(field.selectionStart, field.selectionEnd))).toBe(EDITED);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-004.disabled");

    // F-SUM-11: Ctrl/Cmd+S and the disabled save and discard buttons do nothing: no save, no banner, no dialog.
    await page.keyboard.press("Control+s");
    await page.keyboard.press("Meta+s");
    for (const name of ["Save as concept", "Save as fixed plan", "Discard draft"]) await button(page, name).click({ force: true });
    await expect(dialog(page).getByRole("alert")).toHaveCount(0);
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await expectDisabled(page);

    // The end after about 30 s: MSG-016 with its cause at the top of UI-004, the edit as before the request.
    const failure = dialog(page).getByRole("alert").filter({ hasText: MSG_016_USAGE_LIMIT });
    await expect(failure).toBeVisible({ timeout: 60_000 });
    await expect(failure.locator("[data-icon='error']")).toHaveCount(1);
    await expectEditableAgain(page);
    await expect(page.getByRole("heading", { level: 1, name: "2 Retrieval" })).toBeVisible();
    await expect(row(page, /AI running$/)).toHaveCount(0);
    expect(saves).toEqual([]);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-004.error");
  });
});

slowTest.describe("scenario slow_60s", () => {
  // The browser logs the end of the event stream when Ramifold ends (F-SUM-19 (c), (d)).
  slowTest.use({ expectedConsoleErrors: [/ERR_INCOMPLETE_CHUNKED_ENCODING/] });

  slowTest.beforeEach(async ({ project }) => {
    await seed(project.dir);
  });

  slowTest("UI-004.disabled, UI-004.default (AC-REQ-073-07, DER-60-02, F-SUM-06): Stop during the run aborts it without a banner; the text is unchanged and editable, the focus on Summarize with AI", async ({
    page,
    project,
  }) => {
    await startSummaryOfEditedResult(page, project.dir);
    await expectDisabled(page);
    const aborts = record(page, isAbort);
    const finished = page.waitForResponse((response) => isAbort(response.request()));

    await button(page, "Stop").click();
    expect((await finished).status()).toBe(200);
    await expectEditableAgain(page);
    await expect(dialog(page).getByRole("alert")).toHaveCount(0);
    await expect(row(page, /AI running$/)).toHaveCount(0);
    expect(aborts).toHaveLength(1);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-004.default-after-stop");
  });

  slowTest("UI-004.disabled read-only (DER-60-06, F-SUM-19 (a)): Stop stays usable after the plan became read-only; the request ends aborted, no banner, the text unchanged", async ({
    page,
    project,
  }) => {
    await startSummaryOfEditedResult(page, project.dir);
    // A change from outside, found when node 3 opens (MSG-005).
    const file = path.join(project.dir, ".ramifold", "plans", RAG.planId, "nodes", `${RAG.n3}.json`);
    const node = JSON.parse(await fsp.readFile(file, "utf8")) as Record<string, unknown>;
    await fsp.writeFile(file, `${JSON.stringify({ ...node, title: "Auswertung (extern)" }, null, 2)}\n`);
    // The request goes on and the edit stays while the dialog is closed.
    await dialog(page).locator(".modal-dialog__foot").getByRole("button", { name: "Close" }).click();
    await row(page, /^3 Auswertung, /).click();
    await expect(page.getByRole("alert").filter({ hasText: "Eigenes produktives RAG" })).toBeVisible();
    const readOnly = dialog(page).getByRole("alert").filter({ hasText: "Eigenes produktives RAG" });
    await row(page, /^2 Retrieval, /).click();
    await page.getByRole("button", { name: "Continue editing" }).click();
    await expect(readOnly).toBeVisible();

    await expectDisabled(page);
    await expect(button(page, "Stop")).not.toHaveAttribute("aria-disabled");
    const finished = page.waitForResponse((response) => isAbort(response.request()));
    await button(page, "Stop").click();
    expect((await finished).status()).toBe(200);
    await expect(runningBanner(page)).toHaveCount(0);
    await expect(row(page, /AI running$/)).toHaveCount(0);
    await expect(dialog(page).getByRole("alert")).toHaveCount(1);
    await expect(readOnly).toBeVisible();
    await expect(draftNotice(page, "Unsaved changes")).toBeVisible();
    await expect(resultField(page)).toHaveValue(EDITED);
    await expectNoAxeViolations(page);
  });

  slowTest("UI-004.error (MSG-004): the node is deleted in another window during the run; MSG-004 stands once, no MSG-016, the text stays to copy", async ({
    browser,
    page,
    project,
  }) => {
    await startSummaryOfEditedResult(page, project.dir);
    const otherContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    try {
      const other = await otherContext.newPage();
      await other.route("**/*", (route) => (new URL(route.request().url()).hostname === "127.0.0.1" ? route.fallback() : route.abort()));
      await other.goto(`/plans/${RAG.planId}`);
      await row(other, /^2 Retrieval, /).click();
      await (await nodeAction(other, "Delete node …")).click();
      await other.getByRole("alertdialog").getByRole("button", { name: "Delete permanently" }).click();

      await expect(dialog(page).getByRole("alert").filter({ hasText: "This node no longer exists." })).toBeVisible();
      await expect(dialog(page).getByRole("alert")).toHaveCount(1);
      await expect(runningBanner(page)).toHaveCount(0);
      await expect(resultField(page)).toHaveValue(EDITED);
      await expectNoAxeViolations(page);
    } finally {
      await otherContext.close();
    }
  });

  slowTest("UI-004.server-down (DER-60-05, F-SUM-19 (c)): with the focus on Stop, Ramifold ends; the banner goes, the draft notice stands, the focus moves to Summarize with AI, which then shows nothing", async ({
    page,
    project,
    ramifold,
  }) => {
    await startSummaryOfEditedResult(page, project.dir);
    await expectDisabled(page);
    await button(page, "Stop").focus();
    await expect(button(page, "Stop")).toBeFocused();

    await loadFonts(page);
    await ramifold.stop();
    await expect(serverDownBanner(page)).toBeVisible();
    await expect(runningBanner(page)).toHaveCount(0);
    await expect(button(page, "Stop")).toHaveCount(0);
    await expect(draftNotice(page, "Unsaved changes")).toBeVisible();
    await expect(button(page, "Summarize with AI")).toBeFocused();
    await expect(resultField(page)).toHaveValue(EDITED);
    await expect(resultField(page)).toHaveAttribute("aria-readonly", "true");
    for (const name of ACTIONS) await expect(button(page, name), name).toHaveAttribute("aria-disabled", "true");
    // The text stays selectable.
    await resultField(page).focus();
    await page.keyboard.press("Control+a");
    expect(await resultField(page).evaluate((field: HTMLTextAreaElement) => field.value.slice(field.selectionStart, field.selectionEnd))).toBe(EDITED);

    // Activating "Summarize with AI" shows nothing, no MSG-003: MSG-013 stays the only message.
    await button(page, "Summarize with AI").focus();
    await page.keyboard.press("Enter");
    await button(page, "Summarize with AI").click({ force: true });
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await expect(dialog(page).getByRole("alert")).toHaveCount(1);
    await expect(dialog(page).getByRole("alert").filter({ hasText: "AI request running" })).toHaveCount(0);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-004.server-down");
  });

  slowTest("UI-004.server-down (DER-60-05, F-SUM-19 (d)): with the focus in the field, Ramifold ends; the focus stays in the field", async ({
    page,
    project,
    ramifold,
  }) => {
    await startSummaryOfEditedResult(page, project.dir);
    await expectDisabled(page);
    await resultField(page).focus();

    await loadFonts(page);
    await ramifold.stop();
    await expect(serverDownBanner(page)).toBeVisible();
    await expect(runningBanner(page)).toHaveCount(0);
    await expect(draftNotice(page, "Unsaved changes")).toBeVisible();
    await expect(resultField(page)).toBeFocused();
    await expect(resultField(page)).toHaveValue(EDITED);
    await expect(dialog(page).getByRole("alert")).toHaveCount(1);
    await expectNoAxeViolations(page);
  });
});
