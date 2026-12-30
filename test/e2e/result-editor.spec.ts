import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { startRamifold } from "../helpers/ramifold-process";
import { expect, ramifoldTest as test } from "./fixtures";

// UI-004 result editor (docs/ux/screens/UI-004-result-editor/screen.md) with "Save as concept", and "Edit result" in the
// section "Result" of UI-003; TechSpec 2.5, 2.16; story #30 (AC-REQ-042-01, AC-REQ-042-02, DER-30-01 to DER-30-06),
// task #90.

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R6P1", title: "Eigenes produktives RAG" };
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R6A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R6A1",
  n11: "01JDQ7Z8M3A6Y2W4X5V7T9R6A2",
  n12: "01JDQ7Z8M3A6Y2W4X5V7T9R6A3",
};
const OBJECTIVE = "Welches Embedding-Modell nutzen wir für deutsche Fachtexte?";
const RESULT = "# Embedding-Modell\n\nWir nehmen `BAAI/bge-m3`.\n";
const CHAT_MESSAGE = "Welche Modelle kommen in Frage?";

/** Node 1.1 "Embedding-Modell" with result "Concept" and a chat message; node 1.2 "Reranking" without a result. */
async function seedPlan(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: PLAN.title, position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Retrieval", position: "a0" },
      { id: ID.n11, parentId: ID.n1, title: "Embedding-Modell", position: "a0", objective: OBJECTIVE },
      { id: ID.n12, parentId: ID.n1, title: "Reranking", position: "a1" },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9R6V1", nodeId: ID.n11, status: "concept", content: RESULT, createdAt: "2026-11-24T10:00:00.000Z" }],
    chats: [
      {
        id: "01JDQ7Z8M3A6Y2W4X5V7T9R6C0",
        nodeId: ID.n11,
        createdAt: "2026-11-24T09:42:00.000Z",
        events: [{ t: "planner_message", id: "01JDQ7Z8M3A6Y2W4X5V7T9R6Q1", text: CHAT_MESSAGE, at: "2026-11-24T09:42:00.000Z" }],
      },
    ],
  });
}

test.beforeEach(async ({ project }) => {
  await seedPlan(project.dir);
});

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const editResult = (page: Page) => page.getByRole("button", { name: "Edit result", exact: true });
const resultField = (page: Page) => page.getByRole("textbox", { name: "Result (Markdown)" });
const preview = (page: Page) => page.getByRole("region", { name: "Preview" });
const discardDraft = (page: Page) => page.getByRole("dialog", { name: "Edit result", exact: true }).getByRole("button", { name: "Discard draft" });
const closeButton = (page: Page) => page.locator(".modal--l .modal-dialog__foot").getByRole("button", { name: "Close" });
const saveAsConcept = (page: Page) => page.getByRole("button", { name: "Save as concept" });
const primaryButton = (page: Page) => page.getByRole("button", { name: /^(Save as fixed plan|Saving…)$/ });
const resultSection = (page: Page) => page.locator(".result-section");
const dialog = (page: Page) => page.getByRole("dialog", { name: "Edit result" });
const foot = (page: Page) => page.locator(".modal--l .modal-dialog__foot");
const mark = (page: Page) => page.locator(".result-editor__mark");
const resultsDir = (projectFolder: string, nodeId: string) => path.join(projectFolder, ".ramifold", "plans", PLAN.planId, "results", nodeId);

/** Opens the plan and the node with the given row name; waits for its header. */
async function openNode(page: Page, row: string, heading: string) {
  await page.goto(`/plans/${PLAN.planId}`);
  await treeRow(page, row).click();
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
}

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

/** Screenshot of a state for the Playwright report (skill ui-verification; local Chromium has no sandbox, CI has). */
async function attachScreenshot(page: Page, state: string) {
  const { width } = page.viewportSize()!;
  await test.info().attach(`${state}@${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
}

/** Records `defaultPrevented` of the next Ctrl/Cmd+S on the window (after the handlers on `document` and React's). */
async function watchSaveShortcut(page: Page) {
  await page.evaluate(() => {
    (window as unknown as { saveShortcutPrevented: boolean | null }).saveShortcutPrevented = null;
    window.addEventListener("keydown", (event) => {
      if (event.key.toLowerCase() === "s" && (event.ctrlKey || event.metaKey)) {
        (window as unknown as { saveShortcutPrevented: boolean | null }).saveShortcutPrevented = event.defaultPrevented;
      }
    });
  });
}
const saveShortcutPrevented = (page: Page) => page.evaluate(() => (window as unknown as { saveShortcutPrevented: boolean | null }).saveShortcutPrevented);

test("UI-004.default (DER-30-01): Edit result opens the dialog with the saved text, preview, foot and mark over the workspace", async ({ page }) => {
  // Two axe scans and two screenshots: under CPU load the steps together pass the default 30 s budget (bug #324).
  // Hang limit above the central 60 s (TechSpec 4.1 (a)) for this longer flow.
  test.setTimeout(90_000);
  await page.clock.install({ time: new Date("2026-11-24T10:00:00Z") });
  await openNode(page, "1.1 Embedding-Modell, Concept", "1.1 Embedding-Modell");

  // UI-003: "Edit result" with the symbol pencil in the section "Result", next to the status pill with symbol and word.
  await expect(resultSection(page).locator(".status-badge")).toHaveText("Concept");
  await expect(resultSection(page).locator('.status-badge [data-icon="status-concept"]')).toHaveCount(1);
  await expect(editResult(page).locator('[data-icon="edit-result"]')).toHaveCount(1);
  await editResult(page).click();

  // Head with the node and the mark, field with the unchanged saved text and focus.
  await expect(dialog(page).locator(".modal-dialog__head")).toContainText("1.1 Embedding-Modell");
  await expect(mark(page)).toHaveText("Unsaved changes");
  await expect(mark(page)).toHaveAttribute("role", "status");
  await expect(mark(page).locator('[data-icon="draft"]')).toHaveCount(1);
  await expect(resultField(page)).toBeFocused();
  await expect(resultField(page)).toHaveValue(RESULT);

  // Preview: rendered Markdown, not announced, reachable as a region named "Preview".
  await expect(preview(page)).toHaveAttribute("aria-live", "off");
  await expect(preview(page).getByRole("heading", { level: 1, name: "Embedding-Modell" })).toBeVisible();
  await expect(preview(page).locator("code")).toHaveText("BAAI/bge-m3");

  // Foot: "Discard draft" (file-x), "Save as concept" (secondary), "Save as fixed plan" (primary with circle-check).
  await expect(discardDraft(page).locator('[data-icon="discard"]')).toHaveCount(1);
  await expect(saveAsConcept(page)).not.toHaveClass(/button--primary/);
  await expect(primaryButton(page)).toHaveText("Save as fixed plan");
  await expect(primaryButton(page)).toHaveClass(/button--primary/);
  await expect(primaryButton(page).locator('[data-icon="status-fixed"]')).toHaveCount(1);

  // Tree and chat of the node stay behind the dialog.
  await expect(page.getByText(CHAT_MESSAGE)).toBeVisible();
  await expect(tree(page)).toBeVisible();
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-004.default");

  // The preview follows the field 250 ms (≤ 300 ms) after the last input. The clock is paused first: an installed clock
  // keeps ticking with real time, so under load the 250 ms passed before runFor(200) and the preview was already shown.
  await page.clock.pauseAt(new Date("2026-11-24T11:00:00Z"));
  await resultField(page).press("End");
  await resultField(page).pressSequentially("\n**Hybrid-Suche**");
  await page.clock.runFor(200);
  await expect(preview(page).locator("strong")).toHaveCount(0);
  await page.clock.runFor(100);
  await expect(preview(page).locator("strong")).toHaveText("Hybrid-Suche");
  await page.clock.resume();

  // Two columns side by side from 1024 px; below, the preview is behind its tab (DER-355-04).
  const fieldBox = (await resultField(page).boundingBox())!;
  const previewBox = (await preview(page).boundingBox())!;
  expect(previewBox.x).toBeGreaterThan(fieldBox.x + fieldBox.width);
  await page.setViewportSize({ width: 1000, height: 800 });
  await expect(preview(page)).toHaveCount(0);
  await page.getByRole("tab", { name: "Preview" }).click();
  await expect(preview(page).locator("strong")).toHaveText("Hybrid-Suche");
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-004.default");
});

test("UI-004.empty (DER-30-02): Edit result at No result yet starts empty with the mark New result, not saved yet", async ({ page }) => {
  await openNode(page, "1.2 Reranking, No result yet", "1.2 Reranking");
  await expect(resultSection(page).getByText("No result yet.", { exact: true })).toBeVisible();
  await editResult(page).click();

  await expect(resultField(page)).toBeFocused();
  await expect(resultField(page)).toHaveValue("");
  await expect(mark(page)).toHaveText("New result, not saved yet");
  await expect(mark(page)).toHaveAttribute("role", "status");
  await expect(preview(page)).toHaveText("Nothing to preview.");
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-004.empty");
});

test("AC-REQ-042-02, UI-004.validation (DER-30-03): an empty or blank result is not saved; message at the field, focus in the field", async ({
  page,
  project,
}) => {
  await openNode(page, "1.2 Reranking, No result yet", "1.2 Reranking");
  const before = await checksums(project.dir);
  await editResult(page).click();
  // Opening took the result lock (TechSpec 2.5); from here on nothing may be sent.
  await expect(resultField(page)).toBeVisible();
  const requests: string[] = [];
  page.on("request", (request) => request.method() === "POST" && requests.push(request.url()));

  // Empty field, "Save as concept".
  await saveAsConcept(page).click();
  const error = page.getByRole("alert").filter({ hasText: "The result cannot be empty." });
  await expect(error).toBeVisible();
  await expect(error.locator('[data-icon="error"]')).toHaveCount(1);
  await expect(resultField(page)).toBeFocused();
  await expect(resultField(page)).toHaveAttribute("aria-invalid", "true");
  await expect(resultField(page)).toHaveAccessibleDescription("The result cannot be empty.");
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-004.validation");

  // The message goes with the first character that is not blank, and comes back only on the next save (bug #450).
  await resultField(page).pressSequentially("  ");
  await expect(resultField(page)).toHaveValue("  ");
  await expect(error).toBeVisible();
  await expect(resultField(page)).toHaveAttribute("aria-invalid", "true");
  await resultField(page).pressSequentially("H");
  await expect(error).toHaveCount(0);
  await expect(resultField(page)).not.toHaveAttribute("aria-invalid");
  await expect(resultField(page)).not.toHaveAttribute("aria-describedby");
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-004.validation-corrected");
  await resultField(page).fill("");
  await expect(preview(page)).toHaveText("Nothing to preview.");
  await expect(error).toHaveCount(0);
  await expect(resultField(page)).not.toHaveAttribute("aria-invalid");

  // Only spaces and line breaks, Ctrl+S.
  await resultField(page).fill("   \n\t  ");
  await expect(error).toHaveCount(0);
  await saveAsConcept(page).focus();
  await page.keyboard.press("Control+s");
  await expect(error).toBeVisible();
  await expect(resultField(page)).toBeFocused();
  await expect(resultField(page)).toHaveValue("   \n\t  ");

  // Nothing was sent or written; the node is still without a result.
  expect(requests).toEqual([]);
  expect(await checksums(project.dir)).toEqual(before);
  // Without a saved result, a text that is empty after trimming is discarded without the question (TechSpec v0.31 2.5).
  await discardDraft(page).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(resultField(page)).toHaveCount(0);
  await expect(treeRow(page, "1.2 Reranking, No result yet")).toBeVisible();
});

test("AC-REQ-042-01, UI-004.loading and .success (DER-30-04): Saving… with all buttons disabled, then toast and status Concept, also after a restart", async ({
  page,
  project,
  ramifold,
}) => {
  await openNode(page, "1.2 Reranking, No result yet", "1.2 Reranking");
  await editResult(page).click();
  await resultField(page).fill("## Ziel\nHybrid-Suche");

  // Hold the answer to see the loading state.
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**/api/plans/${PLAN.planId}/nodes/${ID.n12}/results`, async (route) => {
    await released;
    await route.fallback();
  });
  await saveAsConcept(page).click();
  await expect(primaryButton(page)).toHaveText("Saving…");
  await expect(primaryButton(page)).toHaveAttribute("aria-busy", "true");
  for (const button of [discardDraft(page), closeButton(page), saveAsConcept(page), primaryButton(page)]) {
    await expect(button).toHaveAttribute("aria-disabled", "true");
  }
  await expect(resultField(page)).toHaveAttribute("readonly", "");
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-004.loading");
  release();

  // Success: the editor closes, toast without symbol, the section shows text and status "Concept", the tree row too.
  await expect(resultField(page)).toHaveCount(0);
  const toast = page.locator(".toast").filter({ hasText: "Saved as concept" });
  await expect(toast).toBeVisible();
  await expect(page.locator(".toast-region")).toHaveAttribute("role", "status");
  await expect(toast.locator("[data-icon]")).toHaveCount(1); // only the close "x"
  await expect(resultSection(page).getByRole("heading", { level: 2, name: "Ziel" })).toBeVisible();
  await expect(resultSection(page).getByText("Hybrid-Suche")).toBeVisible();
  await expect(resultSection(page).locator(".status-badge")).toHaveText("Concept");
  await expect(treeRow(page, "1.2 Reranking, Concept")).toBeVisible();
  await expect(editResult(page)).toBeFocused();
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-004.success");

  // One version file with the unchanged text and status concept.
  const files = await fsp.readdir(resultsDir(project.dir, ID.n12));
  expect(files).toHaveLength(1);
  const version = JSON.parse(await fsp.readFile(path.join(resultsDir(project.dir, ID.n12), files[0]!), "utf8"));
  expect(version).toMatchObject({ nodeId: ID.n12, status: "concept", content: "## Ziel\nHybrid-Suche" });

  // After a restart the node shows the result with status "Concept".
  await page.goto("about:blank");
  await ramifold.stop();
  const restarted = await startRamifold({ folder: project.dir });
  try {
    await page.goto(restarted.url);
    await page.getByRole("link", { name: PLAN.title }).click();
    await tree(page).getByRole("row", { name: "1.2 Reranking, Concept", exact: true }).click();
    await expect(resultSection(page).getByRole("heading", { level: 2, name: "Ziel" })).toBeVisible();
    await expect(resultSection(page).locator(".status-badge")).toHaveText("Concept");
  } finally {
    await page.goto("about:blank");
    await restarted.stop();
  }
});

test("UI-004 keyboard (DER-30-05): Ctrl/Cmd+S saves as concept without the browser dialog; tab order of the editor", async ({ page, project }) => {
  await openNode(page, "1.1 Embedding-Modell, Concept", "1.1 Embedding-Modell");
  await watchSaveShortcut(page);

  // Outside the editor Ramifold leaves Ctrl+S to the browser.
  await editResult(page).focus();
  await page.keyboard.press("Control+s");
  expect(await saveShortcutPrevented(page)).toBe(false);

  await editResult(page).click();
  // Tab order: field, preview, "Summarize with AI", "Discard draft", "Close" (design 0.5, TechSpec v0.31 2.10), "Save as
  // concept", "Save as fixed plan".
  await expect(resultField(page)).toBeFocused();
  const summarize = foot(page).getByRole("button", { name: "Summarize with AI" });
  for (const next of [preview(page), summarize, discardDraft(page), foot(page).getByRole("button", { name: "Close" }), saveAsConcept(page), primaryButton(page)]) {
    await page.keyboard.press("Tab");
    await expect(next).toBeFocused();
  }
  await expectNoAxeViolations(page);

  await resultField(page).fill("## Gewählt\nBAAI/bge-m3");
  await page.keyboard.press("Control+s");
  expect(await saveShortcutPrevented(page)).toBe(true);
  await expect(page.locator(".toast").filter({ hasText: "Saved as concept" })).toBeVisible();
  await expect(resultSection(page).getByRole("heading", { level: 2, name: "Gewählt" })).toBeVisible();
  expect(await fsp.readdir(resultsDir(project.dir, ID.n11))).toHaveLength(2);

  // Cmd+S (Meta) works the same.
  await editResult(page).click();
  await resultField(page).fill("## Gewählt\nBAAI/bge-m3 und e5");
  await page.keyboard.press("Meta+s");
  expect(await saveShortcutPrevented(page)).toBe(true);
  await expect(resultSection(page).getByText("BAAI/bge-m3 und e5")).toBeVisible();
  expect(await fsp.readdir(resultsDir(project.dir, ID.n11))).toHaveLength(3);

  // The shortcut does not depend on the focus while the editor is open: focus on the dialog itself, then in the foot.
  // Not on the body: the focus trap of the dialog (DER-355-01) takes a lost focus back in the next frame.
  await editResult(page).click();
  await resultField(page).fill("## Gewählt\nFokus auf Dialog");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("heading").first().click();
  await expect(dialog).toBeFocused();
  await page.keyboard.press("Control+s");
  expect(await saveShortcutPrevented(page)).toBe(true);
  await expect(resultSection(page).getByText("Fokus auf Dialog")).toBeVisible();
  expect(await fsp.readdir(resultsDir(project.dir, ID.n11))).toHaveLength(4);

  await editResult(page).click();
  await resultField(page).fill("## Gewählt\nFokus im Fuß");
  await discardDraft(page).focus();
  await page.keyboard.press("Control+s");
  expect(await saveShortcutPrevented(page)).toBe(true);
  await expect(resultSection(page).getByText("Fokus im Fuß")).toBeVisible();
  expect(await fsp.readdir(resultsDir(project.dir, ID.n11))).toHaveLength(5);

  // After the editor closed, Ctrl+S belongs to the browser again.
  await editResult(page).focus();
  await page.keyboard.press("Control+s");
  expect(await saveShortcutPrevented(page)).toBe(false);
});

test("UI-004 discard (DER-30-06): unchanged closes at once; changed asks Discard the draft?; focus returns to Edit result", async ({ page, project }) => {
  await openNode(page, "1.1 Embedding-Modell, Concept", "1.1 Embedding-Modell");
  const before = await checksums(project.dir);

  // Unchanged: no question.
  await editResult(page).click();
  await discardDraft(page).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(resultField(page)).toHaveCount(0);
  await expect(editResult(page)).toBeFocused();
  await expect(page.getByText(CHAT_MESSAGE)).toBeVisible();

  // Changed: the question with "Discard draft" and "Keep editing".
  await editResult(page).click();
  await resultField(page).fill("Verworfen");
  await discardDraft(page).click();
  const question = page.getByRole("alertdialog", { name: "Discard the draft?" });
  await expect(question).toBeVisible();
  await expect(question).toHaveAttribute("aria-modal", "true");
  await expect(question.getByRole("button", { name: "Discard draft" })).toBeVisible();
  await expect(question.getByRole("button", { name: "Keep editing" })).toBeVisible();
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-004.discard");

  // "Keep editing" returns to the editor with the text.
  await question.getByRole("button", { name: "Keep editing" }).click();
  await expect(question).toHaveCount(0);
  await expect(resultField(page)).toHaveValue("Verworfen");

  // ESC closes the question like "Keep editing".
  await discardDraft(page).click();
  await page.keyboard.press("Escape");
  await expect(question).toHaveCount(0);
  await expect(resultField(page)).toHaveValue("Verworfen");

  // "Discard draft" closes the editor without saving; the focus returns to "Edit result".
  await discardDraft(page).click();
  await question.getByRole("button", { name: "Discard draft" }).click();
  await expect(question).toHaveCount(0);
  await expect(resultField(page)).toHaveCount(0);
  await expect(editResult(page)).toBeFocused();
  await expect(resultSection(page).getByRole("heading", { level: 1, name: "Embedding-Modell" })).toBeVisible();
  await expect(page.getByText("Verworfen")).toHaveCount(0);
  expect(await checksums(project.dir)).toEqual(before);
  await expectNoAxeViolations(page);

  // A text that was changed back to the saved one is unchanged: no question.
  await editResult(page).click();
  await resultField(page).fill("x");
  await resultField(page).fill(RESULT);
  await discardDraft(page).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(editResult(page)).toBeFocused();
});
