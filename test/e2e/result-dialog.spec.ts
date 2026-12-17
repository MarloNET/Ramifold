import fsp from "node:fs/promises";
import path from "node:path";
import type { Browser, Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, expectNoAxeViolations, ramifoldTest as test } from "./fixtures";

// UI-004 as a dialog over UI-003 with the modes read and edit (task #356, story #355, DER-355-01 to DER-355-05):
// docs/ux/screens/UI-004-result-editor/screen.md; TechSpec 2.5 "Öffnen eines Knotens", "Schließen von UI-004", 2.10, 2.19
// "Dialoge"; F-LAY-11 (dialog l), F-LAY-06 (tabs at 853 px), F-SUM-21, F-DIS-04. Saving, validation and Ctrl/Cmd+S are in result-editor.spec.ts,
// "Summarize with AI" in edit mode (F-SUM-03, F-SUM-04) in summarize-editor.spec.ts.

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RKP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RKA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RKA1",
  n11: "01JDQ7Z8M3A6Y2W4X5V7T9RKA2",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RKA3",
};
// Long enough to scroll in the dialog at every viewport.
const SAVED = `## Embedding-Modell\n\n${Array.from({ length: 60 }, (_, i) => `Absatz ${i + 1}: Open-Source-Modell für deutsche Fachtexte.`).join("\n\n")}`;
const CHANGED = "## Embedding-Modell\n\nGeändert";
const UNSAVED = "You have unsaved changes to this result.";

async function seed(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: RAG.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: RAG.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: RAG.n1, parentId: RAG.root, title: "Retrieval", position: "a0", objective: "Retrieval planen" },
      { id: RAG.n11, parentId: RAG.n1, title: "Chunking", position: "a0" },
      { id: RAG.n2, parentId: RAG.root, title: "Auswertung", position: "a1" },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RKR1", nodeId: RAG.n1, status: "concept", content: SAVED, createdAt: "2026-11-20T10:00:00.000Z" },
      // Fixed after the result of 1 was saved: backflow note (REQ-046).
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RKR2", nodeId: RAG.n11, status: "fixed", content: "Chunks", createdAt: "2026-11-21T10:00:00.000Z" },
    ],
  });
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

const row = (page: Page, name: string) => page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name, exact: true });
const section = (page: Page) => page.locator(".result-section");
const largeView = (page: Page) => section(page).getByRole("button", { name: "Open result in large view" });
const editResult = (page: Page) => section(page).getByRole("button", { name: "Edit result" });
const continueEditing = (page: Page) => section(page).getByRole("button", { name: "Continue editing" });
const reading = (page: Page) => page.getByRole("dialog", { name: "Result", exact: true });
const editing = (page: Page) => page.getByRole("dialog", { name: "Edit result", exact: true });
const anyDialog = (page: Page) => page.getByRole("dialog");
const closeX = (page: Page) => page.locator(".modal--l .modal-dialog__close");
const foot = (page: Page) => page.locator(".modal--l .modal-dialog__foot");
const field = (page: Page) => page.getByRole("textbox", { name: "Result (Markdown)" });
const preview = (page: Page) => page.getByRole("region", { name: "Preview" });
const replaceDialog = (page: Page) => page.getByRole("alertdialog", { name: "Replace the unsaved draft?" });

async function attachScreenshot(page: Page, state: string) {
  const { width } = page.viewportSize()!;
  await test.info().attach(`${state}@${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
}

async function openNode(page: Page, name: string, title: string) {
  if (!page.url().includes(RAG.planId)) {
    const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
    await page.goto(`/plans/${RAG.planId}`);
    await consent;
  }
  await row(page, name).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
}
const openRetrieval = (page: Page, draft = "") => openNode(page, `1 Retrieval, Concept${draft}`, "1 Retrieval");

/** Selects the node at 1440 px, then sets the width of the test; below 1024 px opens the drawer of the result (TechSpec 2.19). */
async function openRetrievalAt(page: Page, width: number, height: number) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openRetrieval(page);
  await page.setViewportSize({ width, height });
  if (width < 1024) await page.getByRole("button", { name: /^Result, / }).click();
}

async function secondWindow(browser: Browser, baseURL: string): Promise<Page> {
  const context = await browser.newContext({ baseURL });
  await context.route("**/*", (route) => (new URL(route.request().url()).hostname === "127.0.0.1" ? route.fallback() : route.abort()));
  return context.newPage();
}

const lockRequests = (page: Page) => {
  const requests: string[] = [];
  page.on("request", (request) => request.url().endsWith("/result-lock") && requests.push(`${request.method()} ${request.postData()}`));
  return requests;
};

test.beforeEach(async ({ project }) => seed(project.dir));

test("UI-004.default read (DER-355-01, DER-355-02, F-LAY-11): size l, focus on the x, focus trap, inert background, Saved time, backflow; Esc returns the focus", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openRetrieval(page);
  const requests = lockRequests(page);
  await largeView(page).click();

  const dialog = reading(page);
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  await expect(closeX(page)).toBeFocused();
  const box = (await page.locator(".modal--l").boundingBox())!;
  expect(box.width).toBeCloseTo(1240, 0);
  expect(box.height).toBeCloseTo(810, 0);
  // Tree and chat stay behind the scrim, but cannot be used.
  await expect(page.locator(".workspace__chat")).toBeVisible();
  expect(await page.locator(".workspace").evaluate((element) => element.closest("[inert]") !== null)).toBe(true);

  await expect(dialog.locator(".modal-dialog__head")).toContainText("1 Retrieval");
  await expect(dialog.locator(".modal-dialog__head .status-badge")).toHaveText("Concept");
  await expect(dialog.getByText(/^Saved \d\d:\d\d$/)).toBeVisible();
  await expect(dialog.getByText("Child 1.1 Chunking was fixed after this result was last saved.")).toBeVisible();
  await expect(dialog.getByRole("heading", { level: 2, name: "Embedding-Modell" })).toBeVisible();
  await expect(dialog.getByText(UNSAVED)).toHaveCount(0);
  expect((await dialog.locator(".result-editor__document").boundingBox())!.width).toBeCloseTo(860, 0);
  await expect(foot(page).getByRole("button")).toHaveText(["Summarize with AI", "Close", "Edit"]);
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-004.default-read");

  // The focus stays in the dialog: text, foot, x and again the text.
  const text = dialog.getByRole("region", { name: "Result" });
  const button = (name: string) => foot(page).getByRole("button", { name, exact: true });
  for (const next of [text, button("Summarize with AI"), button("Close"), button("Edit"), closeX(page), text]) {
    await page.keyboard.press("Tab");
    await expect(next).toBeFocused();
  }
  await page.keyboard.press("Escape");
  await expect(anyDialog(page)).toHaveCount(0);
  await expect(largeView(page)).toBeFocused();

  // One Esc is enough right after opening, also by keyboard (the tooltip of the focused x does not take it).
  await page.keyboard.press("Enter");
  await expect(closeX(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(anyDialog(page)).toHaveCount(0);
  await expect(largeView(page)).toBeFocused();
  // Reading takes no lock.
  expect(requests).toEqual([]);
});

test("UI-004.default edit (DER-355-01, DER-355-02): Edit changes to edit mode in the dialog with two columns that scroll on their own; Close without a change leaves no edit", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openRetrieval(page);
  const requests = lockRequests(page);
  await largeView(page).click();
  await foot(page).getByRole("button", { name: "Edit", exact: true }).click();

  await expect(editing(page)).toBeVisible();
  await expect(anyDialog(page)).toHaveCount(1);
  await expect(field(page)).toBeFocused();
  await expect(field(page)).toHaveValue(SAVED);
  expect(requests).toEqual(['POST {"purpose":"edit"}']);
  const left = (await field(page).boundingBox())!;
  const right = (await preview(page).boundingBox())!;
  expect(right.x).toBeGreaterThan(left.x + left.width);
  for (const part of [field(page), preview(page)]) {
    expect(await part.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  }
  expect(await page.locator(".modal--l .modal-dialog").evaluate((element) => element.scrollHeight <= element.clientHeight)).toBe(true);
  const mark = editing(page).getByRole("status").filter({ hasText: "Unsaved changes" });
  await expect(mark.locator('[data-icon="draft"]')).toHaveCount(1);
  await expect(foot(page).getByRole("button")).toHaveText(["Summarize with AI", "Discard draft", "Close", "Save as concept", "Save as fixed plan"]);
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-004.default-edit");

  await foot(page).getByRole("button", { name: "Close" }).click();
  await expect(anyDialog(page)).toHaveCount(0);
  await expect(largeView(page)).toBeFocused();
  await expect(row(page, "1 Retrieval, Concept")).toBeVisible();
  await expect(section(page).getByText(UNSAVED)).toHaveCount(0);
  await expect.poll(() => requests).toEqual(['POST {"purpose":"edit"}', 'DELETE {"discardAiDraftId":null}']);
});

for (const way of ["Close", "x", "Esc"] as const) {
  test(`UI-004 closing with ${way} (DER-355-03, DER-355-02): a changed text stays in this window; Continue editing from UI-003 and from read mode`, async ({ page }) => {
    await openRetrieval(page);
    await editResult(page).click();
    await expect(field(page)).toBeFocused();
    await field(page).fill(CHANGED);
    const requests = lockRequests(page);
    if (way === "Close") await foot(page).getByRole("button", { name: "Close" }).click();
    else if (way === "x") await closeX(page).click();
    else await page.keyboard.press("Escape");

    await expect(anyDialog(page)).toHaveCount(0);
    await expect(editResult(page)).toBeFocused();
    await expect(row(page, "1 Retrieval, Concept, Draft")).toBeVisible();
    await expect(section(page).getByText(UNSAVED)).toBeVisible();
    await expect(section(page).getByText("Absatz 1:")).toBeVisible();
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.draft-in-this-window");

    // Another node and back: the node opens as UI-003, and the edit is still there.
    await openNode(page, "2 Auswertung, No result yet", "2 Auswertung");
    await openRetrieval(page, ", Draft");
    await expect(anyDialog(page)).toHaveCount(0);
    await continueEditing(page).click();
    await expect(field(page)).toBeFocused();
    await expect(field(page)).toHaveValue(CHANGED);
    await closeX(page).click();
    await expect(continueEditing(page)).toBeFocused();

    // Read mode shows the saved text and, above it, the notice.
    await largeView(page).click();
    await expect(reading(page).getByText(UNSAVED)).toBeVisible();
    await expect(reading(page).getByText("Absatz 1:")).toBeVisible();
    await expect(reading(page).getByText("Geändert")).toHaveCount(0);
    await expectNoAxeViolations(page);
    await reading(page).getByRole("button", { name: "Continue editing" }).click();
    await expect(field(page)).toBeFocused();
    await expect(field(page)).toHaveValue(CHANGED);
    // Closing and continuing needs no request: the window still holds the lock.
    expect(requests).toEqual([]);
  });
}

test("UI-003 Edit result as icon button (TechSpec 2.16, REQ-062, task #449): its tooltip shows at once with keyboard focus; none when the focus returns from UI-004, so the next Esc is not taken by it", async ({ page }) => {
  await openRetrieval(page);
  await largeView(page).focus();
  await page.keyboard.press("Shift+Tab");
  await expect(editResult(page)).toBeFocused();
  await expect(page.getByRole("tooltip")).toHaveText("Edit result");
  await expect(editResult(page)).toHaveText("");

  await page.keyboard.press("Enter");
  await expect(field(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(anyDialog(page)).toHaveCount(0);
  await expect(editResult(page)).toBeFocused();
  await expect(page.getByRole("tooltip")).toHaveCount(0);

  // Tab away and back: the tooltip is there again.
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(editResult(page)).toBeFocused();
  await expect(page.getByRole("tooltip")).toHaveText("Edit result");
  // Esc closes the tooltip (it stands outside the landmarks, which axe reports); the focus stays.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await expect(editResult(page)).toBeFocused();
  await expectNoAxeViolations(page);
});

test("UI-004 (DER-355-03): reloading the browser asks first while a closed edit is unsaved", async ({ page }) => {
  await openRetrieval(page);
  await editResult(page).click();
  await field(page).fill(CHANGED);
  await page.keyboard.press("Escape");
  await expect(continueEditing(page)).toBeVisible();
  const question = page.waitForEvent("dialog");
  const reload = page.reload().catch(() => undefined);
  const asked = await question;
  expect(asked.type()).toBe("beforeunload");
  await asked.accept();
  await reload;
});

for (const [width, height, flow] of [
  [1023, 800, "F-LAY-11"],
  [853, 533, "F-LAY-06"],
  [800, 600, "F-LAY-11"],
  [640, 400, "F-LAY-11"],
] as const) {
  test(`UI-004 at ${width} px (DER-355-04, ${flow}): the dialog fills the window, tabs Edit and Preview, the foot wraps with the primary action last`, async ({ page }) => {
    await openRetrievalAt(page, width, height);
    await editResult(page).click();
    await expect(field(page)).toBeFocused();
    const box = (await page.locator(".modal--l").boundingBox())!;
    expect([box.x, box.y, box.width, box.height].map(Math.round)).toEqual([0, 0, width, height]);

    const tabs = editing(page).getByRole("tablist");
    await expect(tabs.getByRole("tab")).toHaveText(["Edit", "Preview"]);
    await expect(preview(page)).toHaveCount(0);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-004.default-edit");
    await field(page).fill(CHANGED);
    await tabs.getByRole("tab", { name: "Preview" }).click();
    await expect(field(page)).toHaveCount(0);
    await expect(preview(page).getByText("Geändert")).toBeVisible();
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-004.default-preview");

    // Every button is inside the window (scrolled to, if necessary); the primary action is last, right or at the bottom.
    const boxes = [];
    for (const button of await foot(page).getByRole("button").all()) {
      await button.scrollIntoViewIfNeeded();
      await expect(button).toBeInViewport({ ratio: 1 });
      boxes.push((await button.boundingBox())!);
    }
    const primary = boxes.at(-1)!;
    for (const other of boxes.slice(0, -1)) expect(primary.y > other.y || primary.x > other.x).toBe(true);

    // Validation from the tab "Preview" goes back to the field.
    await tabs.getByRole("tab", { name: "Edit" }).click();
    await field(page).fill(" ");
    await tabs.getByRole("tab", { name: "Preview" }).click();
    await foot(page).getByRole("button", { name: "Save as fixed plan" }).click();
    await expect(page.getByText("The result cannot be empty.")).toBeVisible();
    await expect(field(page)).toBeFocused();
  });
}

test("UI-004 tabs with the keyboard (DER-355-04, REQ-062, CR-441-02): the arrow keys change the tab in both directions and the focus stays in the tab list; the field keeps text and cursor", async ({ page }) => {
  await openRetrievalAt(page, 853, 533);
  await editResult(page).click();
  await expect(field(page)).toBeFocused();
  await field(page).fill("Geändert");
  await page.keyboard.press("ArrowLeft");
  const tab = (name: string) => editing(page).getByRole("tab", { name });

  await page.keyboard.press("Shift+Tab");
  await expect(tab("Edit")).toBeFocused();
  for (const [key, name] of [["ArrowRight", "Preview"], ["ArrowLeft", "Edit"], ["ArrowRight", "Preview"], ["ArrowLeft", "Edit"]] as const) {
    await page.keyboard.press(key);
    await expect(tab(name)).toHaveAttribute("aria-selected", "true");
    await expect(name === "Edit" ? field(page) : preview(page)).toBeVisible();
    await expect(tab(name)).toBeFocused();
  }
  await page.keyboard.press("Tab");
  await expect(field(page)).toBeFocused();
  await page.keyboard.press("x");
  await expect(field(page)).toHaveValue("Geänderxt");
});

test("UI-004 over the drawer of the result (DER-355-01, DER-370-02): Esc closes only the dialog, the focus returns to its opener in the drawer", async ({ page }) => {
  await openRetrievalAt(page, 853, 533);
  const drawer = page.locator(".workspace__drawer");
  for (const [opener, dialog] of [[largeView(page), reading(page).filter({ has: page.locator(".result-editor__read") })], [editResult(page), editing(page)]] as const) {
    await opener.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".modal--l")).toHaveCount(0);
    await expect(drawer).toBeVisible();
    await expect(opener).toBeFocused();
  }
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Result, / })).toBeFocused();
});

test("UI-004 at 1100 px (DER-355-04, F-LAY-11): 92 % of the width with two columns", async ({ page }) => {
  await openRetrievalAt(page, 1100, 800);
  await editResult(page).click();
  await expect(preview(page)).toBeVisible();
  await expect(page.getByRole("tablist")).toHaveCount(0);
  expect((await page.locator(".modal--l").boundingBox())!.width).toBeCloseTo(1012, 0);
  await expectNoAxeViolations(page);
});

test("UI-004.empty read: No result yet. with Edit, then New result, not saved yet", async ({ page }) => {
  await openNode(page, "2 Auswertung, No result yet", "2 Auswertung");
  await largeView(page).click();
  await expect(reading(page).getByText("No result yet.", { exact: true })).toBeVisible();
  await expect(reading(page).getByText(/^Saved/)).toHaveCount(0);
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-004.empty-read");
  await foot(page).getByRole("button", { name: "Edit", exact: true }).click();
  await expect(field(page)).toHaveValue("");
  await expect(editing(page).getByText("New result, not saved yet")).toBeVisible();
});

test("UI-004.permission read: another window edits; MSG-011 and being edited in another window, Edit disabled; Check again frees it", async ({ page, browser, baseURL }) => {
  const other = await secondWindow(browser, baseURL!);
  await openRetrieval(other);
  await editResult(other).click();
  await expect(field(other)).toBeFocused();

  await openRetrieval(page);
  await largeView(page).click();
  const dialog = reading(page);
  const edit = foot(page).getByRole("button", { name: "Edit", exact: true });
  await expect(dialog.getByRole("status").filter({ hasText: "This result is being edited in another window." })).toBeVisible();
  await expect(edit).toHaveAttribute("aria-disabled", "true");
  await expect(edit).toHaveAccessibleDescription("being edited in another window");
  await expect(dialog.getByText("Absatz 1:")).toBeVisible();
  await edit.click({ force: true });
  await expect(reading(page)).toBeVisible();
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-004.permission");

  const released = other.waitForResponse((response) => response.request().method() === "DELETE" && response.url().endsWith("/result-lock"));
  await foot(other).getByRole("button", { name: "Close" }).click();
  await released;
  await dialog.getByRole("button", { name: "Check again" }).click();
  await expect(edit).not.toHaveAttribute("aria-disabled", "true");
  await expect(edit).toBeFocused();
  await other.context().close();
});

test.describe("with a 409", () => {
  test.use({ expectedConsoleErrors: [/status of 409/] });

  test("UI-004.permission: Edit in read mode with an older view gets 409 and stays in read mode with MSG-011", async ({ page, browser, baseURL }) => {
    await openRetrieval(page);
    await largeView(page).click();
    const other = await secondWindow(browser, baseURL!);
    await openRetrieval(other);
    await editResult(other).click();
    await expect(field(other)).toBeFocused();

    await foot(page).getByRole("button", { name: "Edit", exact: true }).click();
    await expect(reading(page).getByText("This result is being edited in another window.")).toBeVisible();
    await expect(field(page)).toHaveCount(0);
    await other.context().close();
  });
});

test.describe("UI-004.loading with a 500", () => {
  test.use({ expectedConsoleErrors: [/status of 500/] });

  for (const text of [CHANGED, SAVED]) {
    test(`UI-004.loading (DER-30-04, AC-REQ-003-03, CR-441-01): while ${text === SAVED ? "an unchanged" : "a changed"} text is saved, Close, x and Esc do nothing; the failure shows MSG-002 in the dialog`, async ({ page }) => {
      await openRetrieval(page);
      await editResult(page).click();
      await field(page).fill(text);
      let answer: () => void = () => undefined;
      const answered = new Promise<void>((resolve) => (answer = resolve));
      await page.route("**/results", async (route) => {
        await answered;
        await route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: { code: "save_failed", details: { cause: "disk_full" } } }) });
      });
      const close = foot(page).getByRole("button", { name: "Close" });

      await foot(page).getByRole("button", { name: "Save as fixed plan" }).click();
      await expect(foot(page).getByRole("button", { name: "Saving…" })).toBeVisible();
      await expect(close).toHaveAttribute("aria-disabled", "true");
      await close.click({ force: true });
      await expect(editing(page)).toBeVisible();
      await closeX(page).click();
      await expect(editing(page)).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(editing(page)).toBeVisible();

      answer();
      await expect(editing(page).getByRole("alert")).toContainText("Your change was not saved. Cause: The disk is full.");
      await expect(field(page)).toHaveValue(text);
      await expect(close).not.toHaveAttribute("aria-disabled", "true");
      await close.click();
      await expect(anyDialog(page)).toHaveCount(0);
    });
  }
});

test.describe("UI-004 with fake-claude slow_10s", () => {
  test.use({
    ramifoldEnv: async ({ project }, use) => use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO: "slow_10s" }),
  });
  const recordSummaryRequests = (page: Page) => {
    const requests: string[] = [];
    page.on("request", (request) => request.url().endsWith("/summary/request") && requests.push(request.postData() ?? ""));
    return requests;
  };

  test("F-SUM-21 (DER-355-05): Summarize with AI in read mode asks with UI-010 because of the edit; Keep my draft sends nothing, the edit stays, the dialog stays in read mode with the focus on Summarize with AI", async ({ page }) => {
    await openRetrieval(page);
    await editResult(page).click();
    await field(page).fill(CHANGED);
    await page.keyboard.press("Escape");
    await largeView(page).click();
    const requests = recordSummaryRequests(page);
    const summarize = foot(page).getByRole("button", { name: "Summarize with AI", exact: true });

    await summarize.click();
    await expect(replaceDialog(page).getByRole("button", { name: "Keep my draft" })).toBeFocused();
    await expectNoAxeViolations(page);
    await replaceDialog(page).getByRole("button", { name: "Keep my draft" }).click();
    await expect(replaceDialog(page)).toHaveCount(0);
    await expect(reading(page)).toBeVisible();
    await expect(summarize).toBeFocused();
    expect(requests).toEqual([]);
    await reading(page).getByRole("button", { name: "Continue editing" }).click();
    await expect(field(page)).toHaveValue(CHANGED);
  });

  test("UI-004.disabled (DER-355-05): without an edit read mode starts at once and the AI draft opens in edit mode, also after closing; while it runs edit mode is only readable", async ({ page }) => {
    // Hang limit above the central 60 s (TechSpec 4.1 (a)): two AI runs of 10 s each.
    test.setTimeout(90_000);
    await openRetrieval(page);
    await largeView(page).click();
    const requests = recordSummaryRequests(page);
    await foot(page).getByRole("button", { name: "Summarize with AI" }).click();
    await expect.poll(() => requests).toEqual(['{"replaceConfirmed":false}']);
    await expect(replaceDialog(page)).toHaveCount(0);
    await expect(foot(page).getByRole("button", { name: "Edit", exact: true })).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Escape");
    await expect(anyDialog(page)).toHaveCount(0);
    await expect(field(page)).toBeFocused({ timeout: 30_000 });
    await expect(editing(page).getByText("AI draft, not saved yet")).toBeVisible();

    // Again from edit mode: the field can only be read, Ctrl+S saves nothing, closing keeps the edit until the draft arrives.
    await foot(page).getByRole("button", { name: "Summarize with AI" }).click();
    await replaceDialog(page).getByRole("button", { name: "Summarize and replace" }).click();
    await expect(field(page)).toHaveAttribute("readonly", "");
    for (const name of ["Summarize with AI", "Discard draft", "Save as concept", "Save as fixed plan"]) {
      await expect(foot(page).getByRole("button", { name })).toHaveAttribute("aria-disabled", "true");
    }
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-004.disabled");
    await page.keyboard.press("Control+s");
    await expect(page.locator(".toast")).toHaveCount(0);
    await foot(page).getByRole("button", { name: "Close" }).click();
    await expect(section(page).getByText(UNSAVED)).toBeVisible();
    await expect(field(page)).toBeFocused({ timeout: 30_000 });
  });
});

test("F-DIS-04 (DER-355-03, AL-16): Edit result or Review AI draft, then Close without a change: no edit stays, the lock is free for window B, and the AI draft notice is back", async ({ page, browser, baseURL }) => {
  await openRetrieval(page);
  const other = await secondWindow(browser, baseURL!);
  const released = () => page.waitForResponse((response) => response.request().method() === "DELETE" && response.url().endsWith("/result-lock"));

  await editResult(page).click();
  await expect(field(page)).toBeFocused();
  let free = released();
  await foot(page).getByRole("button", { name: "Close" }).click();
  expect((await free).status()).toBe(200);
  await expect(row(page, "1 Retrieval, Concept")).toBeVisible();
  await openRetrieval(other);
  await editResult(other).click();
  await expect(field(other)).toHaveValue(SAVED);
  await foot(other).getByRole("button", { name: "Discard draft" }).click();
  await expect(anyDialog(other)).toHaveCount(0);

  // An AI draft of the node: it opens after the summary, and closing it unchanged leaves it in the instance.
  await section(page).getByRole("button", { name: "Summarize with AI" }).click();
  await expect(editing(page).getByText("AI draft, not saved yet")).toBeVisible();
  const draft = await field(page).inputValue();
  const review = (window: Page) => section(window).getByRole("button", { name: "Review AI draft" });
  for (const close of ["Close", "x"]) {
    free = released();
    await (close === "Close" ? foot(page).getByRole("button", { name: "Close" }) : closeX(page)).click();
    expect((await free).status()).toBe(200);
    await expect(section(page).getByText("There is an unsaved AI draft for this node.")).toBeVisible();
    await expect(section(page).getByText(UNSAVED)).toHaveCount(0);
    if (close === "x") break;
    await review(page).click();
    await expect(field(page)).toHaveValue(draft);
  }
  await expect(review(page)).toBeFocused();

  await openNode(other, "2 Auswertung, No result yet", "2 Auswertung");
  await openRetrieval(other, ", Draft");
  await review(other).click();
  await expect(field(other)).toHaveValue(draft);
  await expectNoAxeViolations(page);
  await other.context().close();
});

test.describe("UI-004 closed while Edit waits for the lock (bug #509)", () => {
  for (const way of ["Esc", "Close", "x"] as const) {
    test(`UI-004.default read (DER-355-03, REQ-073): ${way} before the answer to POST result-lock closes the dialog for good, leaves no edit and frees the lock`, async ({ page, browser, baseURL }) => {
      await openRetrieval(page);
      let answer!: () => void;
      const held = new Promise<void>((resolve) => (answer = resolve));
      await page.route("**/result-lock", async (route) => {
        if (route.request().method() === "POST") await held;
        await route.fallback();
      });
      const requests = lockRequests(page);
      await largeView(page).click();
      const posted = page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith("/result-lock"));
      await foot(page).getByRole("button", { name: "Edit", exact: true }).click();
      await posted;

      if (way === "Esc") await page.keyboard.press("Escape");
      else await (way === "Close" ? foot(page).getByRole("button", { name: "Close" }) : closeX(page)).click();
      await expect(anyDialog(page)).toHaveCount(0);

      const freed = page.waitForResponse((response) => response.request().method() === "DELETE" && response.url().endsWith("/result-lock"));
      answer();
      expect((await freed).status()).toBe(200);
      await expect(anyDialog(page)).toHaveCount(0);
      await expect(largeView(page)).toBeFocused();
      await expect(row(page, "1 Retrieval, Concept")).toBeVisible();
      await expect(section(page).getByText(UNSAVED)).toHaveCount(0);
      expect(requests).toEqual(['POST {"purpose":"edit"}', 'DELETE {"discardAiDraftId":null}']);

      const other = await secondWindow(browser, baseURL!);
      await openRetrieval(other);
      await editResult(other).click();
      await expect(field(other)).toHaveValue(SAVED);
      await other.context().close();
    });
  }
});
