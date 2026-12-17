import fsp from "node:fs/promises";
import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { buttonTooltip, expect, expectNoAxeViolations, nodeAction, ramifoldTest } from "./fixtures";

// Bug #494 (QA-D1 of PR #453): with the keyboard focus on the "x" of a dialog its tooltip "Close" is open, and the first
// Esc must close the dialog, not only the tooltip; the focus returns to the trigger. TechSpec 2.16 (icon buttons, tooltip),
// 2.19 "Dialoge"; docs/ux/screens/UI-008-context/screen.md ("Esc oder Close schließt"), UI-005 ("Esc = Close"); REQ-062,
// DER-362-04. One case per dialog with "x": UI-002, UI-004, UI-005, UI-006, UI-008 and the result drawer below 1024 px.

const SUGGESTIONS = ["A", "B"].map((title) => ({ title, objective: `Auftrag ${title}` }));

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    const file = path.join(project.dir, "scenario.json");
    const text = JSON.stringify({ suggestions: SUGGESTIONS });
    await fsp.writeFile(file, JSON.stringify({ requests: [], default: { actions: [{ type: "init" }, { type: "reply", parts: 1, partMs: 50, text }] } }));
    await use({ RAMIFOLD_FAKE_SCENARIO_FILE: file });
  },
});

const PLAN = "01JDQ7Z8M3A6Y2W4X5V7T9RXP1";
const ID = { root: "01JDQ7Z8M3A6Y2W4X5V7T9RXA0", n1: "01JDQ7Z8M3A6Y2W4X5V7T9RXA1", n2: "01JDQ7Z8M3A6Y2W4X5V7T9RXA2" };

async function seed(projectDir: string) {
  await writeSeedArea(projectDir);
  await writeSeedPlan(projectDir, {
    planId: PLAN,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Retrieval", position: "a0", objective: "Retrieval planen" },
      { id: ID.n2, parentId: ID.root, title: "Auswertung", position: "a1" },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9RXR1", nodeId: ID.n1, status: "concept", content: "Hybrid-Suche", createdAt: "2026-11-20T10:00:00.000Z" }],
  });
  await fsp.mkdir(path.join(projectDir, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(path.join(projectDir, ".ramifold", "local", "consent.json"), JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
}

async function openNode(page: Page, projectDir: string) {
  await seed(projectDir);
  await page.goto(`/plans/${PLAN}`);
  // Below 1024 px the tree is closed at first (TechSpec 2.19, B-1).
  if (page.viewportSize()!.width < 1024) await page.getByRole("button", { name: /^Show plan/ }).click();
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "1 Retrieval, Concept", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "1 Retrieval" })).toBeVisible();
}

/** Moves the focus with Tab onto the "x" of `dialog` (the focus trap cycles; at least one Tab, as the initial focus on the
 * "x" of UI-004 shows no tooltip), checks its tooltip, then presses Esc once. */
async function escapeOnCloseX(page: Page, dialog: Locator) {
  const closeX = dialog.locator(".modal-dialog__close");
  // A Tab before the dialog holds the focus would move it off the trigger, which the dialog then restores.
  await expect.poll(() => dialog.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    if (await closeX.evaluate((element) => element === document.activeElement)) break;
  }
  await expect(closeX).toBeFocused();
  await expect(buttonTooltip(page)).toHaveText("Close");
  await expectNoAxeViolations(page);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  // The tooltip "Close" is gone with the dialog; a trigger that is an icon button shows its own tooltip with the focus.
  await expect(buttonTooltip(page).filter({ hasText: /^Close$/ })).toHaveCount(0);
}

test("UI-002 (#494): one Esc on the x with its tooltip closes New project, focus on New project", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New project" }).click();
  await escapeOnCloseX(page, page.getByRole("dialog", { name: "New project" }));
  await expect(page.getByRole("button", { name: "New project" })).toBeFocused();
});

test("UI-008 (#494, QA-D1 of PR #453): one Esc on the x with its tooltip closes Show context, focus on Show context", async ({ page, project }) => {
  await openNode(page, project.dir);
  await page.getByRole("button", { name: "Show context" }).click();
  await escapeOnCloseX(page, page.getByRole("dialog", { name: "Context for 1 Retrieval" }));
  await expect(page.getByRole("button", { name: "Show context" })).toBeFocused();
});

test("UI-006 (#494): one Esc on the x with its tooltip closes Edit objective, focus on More actions", async ({ page, project }) => {
  await openNode(page, project.dir);
  await (await nodeAction(page, "Edit objective")).click();
  await escapeOnCloseX(page, page.getByRole("dialog", { name: "Edit objective of 1 Retrieval" }));
  await expect(page.getByRole("button", { name: "More actions", exact: true })).toBeFocused();
});

test("UI-004 read and edit (#494): one Esc on the x with its tooltip closes the result dialog, focus on its trigger", async ({ page, project }) => {
  await openNode(page, project.dir);
  const section = page.locator(".result-section");
  await section.getByRole("button", { name: "Open result in large view" }).click();
  await escapeOnCloseX(page, page.getByRole("dialog", { name: "Result", exact: true }));
  await expect(section.getByRole("button", { name: "Open result in large view" })).toBeFocused();

  await section.getByRole("button", { name: "Edit result" }).click();
  // Initial focus of the edit mode, set once the result lock is there.
  await expect(page.getByRole("textbox", { name: "Result (Markdown)" })).toBeFocused();
  await escapeOnCloseX(page, page.getByRole("dialog", { name: "Edit result", exact: true }));
  await expect(section.getByRole("button", { name: "Edit result" })).toBeFocused();
});

test("UI-005 (#494): one Esc on the x with its tooltip closes the suggestions, focus on Show suggestions", async ({ page, project }) => {
  await openNode(page, project.dir);
  await page.getByRole("button", { name: "Suggest sub-items" }).click();
  const dialog = page.getByRole("dialog", { name: /^Suggested sub-items for / });
  await expect(dialog.getByRole("group")).toHaveCount(2);
  await escapeOnCloseX(page, dialog);
  await expect(page.getByRole("button", { name: "Show suggestions (2)" })).toBeFocused();
});

test.describe("result drawer below 1024 px", () => {
  test.use({ viewport: { width: 800, height: 700 } });

  test("UI-003 drawer (#494): one Esc on the x with its tooltip closes the drawer, focus on Result", async ({ page, project }) => {
    await openNode(page, project.dir);
    const result = page.getByRole("button", { name: /^Result, / });
    await result.click();
    await escapeOnCloseX(page, page.getByRole("dialog", { name: "Result", exact: true }));
    await expect(result).toBeFocused();
  });
});
