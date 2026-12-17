import type { Locator, Page } from "@playwright/test";
import { UNREADABLE_SEED, writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, expectNoAxeViolations, nodeAction, ramifoldTest as test } from "./fixtures";

// Dialog sizes and the common focus and button rules (TechSpec 2.19 "Dialoge", 6 F-LAY-06; DESIGN.md; mockup
// docs/ux/redesign/dialog-standard.png); story #362 (DER-362-01, DER-362-02), task #363. Per viewport 1440 (wide),
// 1100 (medium) and 800 px (narrow): width of the dialog, initial focus, buttons at the right with the primary action
// rightmost and the safe choice left of it, axe. UI-010 (size s) is checked in replace-draft.spec.ts, UI-008 (side panel)
// in show-context.spec.ts; UI-009 (F-LAY-11) came with task #364.

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9RDP1", title: "Eigenes produktives RAG" };
const ID = { root: "01JDQ7Z8M3A6Y2W4X5V7T9RDA0", n1: "01JDQ7Z8M3A6Y2W4X5V7T9RDA1", n2: "01JDQ7Z8M3A6Y2W4X5V7T9RDA2" };

async function seedPlan(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: PLAN.title, position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Retrieval", position: "a0", objective: "Retrieval planen" },
      { id: ID.n2, parentId: ID.root, title: "Auswertung", position: "a1" },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9RDR1", nodeId: ID.n1, status: "concept", content: "Hybrid-Suche", createdAt: "2026-11-20T10:00:00.000Z" }],
  });
}

/** Expected width per size at a viewport width (TechSpec 2.19): s 480, m 640, at most 92 %; medium m 92 %; narrow m fills. */
function expectedWidth(size: "s" | "m", viewport: number): number {
  if (size === "s") return Math.min(480, viewport * 0.92);
  if (viewport < 1024) return viewport - 16;
  if (viewport < 1280) return viewport * 0.92;
  return 640;
}

async function expectSize(page: Page, size: "s" | "m") {
  const viewport = page.viewportSize()!.width;
  // The dialog on top: "Discard the draft?" opens over UI-004 (size l: result-dialog.spec.ts).
  const box = await page.locator(".modal").last().boundingBox();
  expect(box!.width).toBeCloseTo(expectedWidth(size, viewport), 0);
  expect(box!.height).toBeLessThanOrEqual(page.viewportSize()!.height * 0.9 + 1);
}

/** Buttons of the foot in DOM order: right-aligned, safe choice before (left of) the primary action at the right end. */
async function expectButtonOrder(dialog: Locator, names: [safe: string, primary: string]) {
  const foot = dialog.locator(".modal-dialog__foot");
  const buttons = foot.getByRole("button");
  await expect(buttons).toHaveText(names);
  const [footBox, safeBox, primaryBox] = await Promise.all([foot.boundingBox(), buttons.nth(0).boundingBox(), buttons.nth(1).boundingBox()]);
  expect(safeBox!.x + safeBox!.width).toBeLessThan(primaryBox!.x);
  expect(primaryBox!.x + primaryBox!.width).toBeCloseTo(footBox!.x + footBox!.width, 0);
}

async function openNode(page: Page) {
  await page.goto(`/plans/${PLAN.planId}`);
  // Below 1024 px the tree is closed at first (TechSpec 2.19, B-1).
  if (page.viewportSize()!.width < 1024) await page.getByRole("button", { name: /^Show plan/ }).click();
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "1 Retrieval, Concept", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "1 Retrieval" })).toBeVisible();
}

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 1100, height: 800 },
  { width: 800, height: 700 },
]) {
  test.describe(`F-LAY-06 at ${viewport.width} px`, () => {
    test.use({ viewport });

    test("UI-002 (DER-362-01, DER-362-02): size m, focus in the first field, Cancel left of Create project", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("button", { name: "New project" }).click();
      const dialog = page.getByRole("dialog", { name: "New project" });
      await expect(dialog.getByRole("textbox", { name: "Title (required)" })).toBeFocused();
      await expectSize(page, "m");
      await expectButtonOrder(dialog, ["Cancel", "Create project"]);
      await expectNoAxeViolations(page);
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
    });

    test("F-LAY-11 UI-009 (DER-362-01, DER-362-02): size m, focus on the title, Cancel left of Continue, details closed and open", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("banner").getByRole("link", { name: "Data notice" }).click();
      const dialog = page.getByRole("dialog", { name: "Your content is sent to the AI provider" });
      await expect(dialog.getByRole("heading", { level: 2 })).toBeFocused();
      await expectSize(page, "m");
      await expectButtonOrder(dialog, ["Cancel", "Continue"]);
      await expectNoAxeViolations(page);
      await dialog.getByRole("button", { name: "What exactly is sent" }).click();
      await expect(dialog.getByRole("listitem")).toHaveCount(3);
      await expectSize(page, "m");
      await expectNoAxeViolations(page);
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
    });

    test("UI-006, UI-007 and Discard the draft? (DER-362-01, DER-362-02): m with focus in the field, s with focus on the safe choice", async ({
      page,
      project,
    }) => {
      await seedPlan(project.dir);
      await openNode(page);

      // UI-006 Edit objective: m, focus in the first (only) field.
      await (await nodeAction(page, "Edit objective")).click();
      const form = page.getByRole("dialog", { name: "Edit objective of 1 Retrieval" });
      await expect(form.getByRole("textbox", { name: "Objective" })).toBeFocused();
      await expectSize(page, "m");
      await expectButtonOrder(form, ["Cancel", "Save objective"]);
      await expectNoAxeViolations(page);
      await page.keyboard.press("Escape");
      await expect(form).toHaveCount(0);

      // UI-007 delete: s, focus on Cancel.
      await (await nodeAction(page, "Delete node …")).click();
      const confirm = page.getByRole("alertdialog");
      await expect(confirm.getByRole("button", { name: "Cancel" })).toBeFocused();
      await expectSize(page, "s");
      await expectButtonOrder(confirm, ["Cancel", "Delete permanently"]);
      await expectNoAxeViolations(page);
      await page.keyboard.press("Escape");
      await expect(confirm).toHaveCount(0);

      // "Discard the draft?" of UI-004: s, focus on Keep editing.
      // Below 1024 px the result is a drawer opened with "Result" in the node header (TechSpec 2.19).
      if (viewport.width < 1024) await page.getByRole("button", { name: /^Result, / }).click();
      await page.getByRole("button", { name: "Edit result", exact: true }).click();
      await page.getByRole("textbox", { name: "Result (Markdown)" }).fill("Verworfen");
      await page.getByRole("dialog", { name: "Edit result", exact: true }).getByRole("button", { name: "Discard draft" }).click();
      const discard = page.getByRole("alertdialog", { name: "Discard the draft?" });
      await expect(discard.getByRole("button", { name: "Keep editing" })).toBeFocused();
      await expectSize(page, "s");
      await expectButtonOrder(discard, ["Keep editing", "Discard draft"]);
      await expectNoAxeViolations(page);
      await page.keyboard.press("Escape");
      await expect(discard).toHaveCount(0);
    });
  });
}

test.describe("F-LAY-06 UI-011", () => {
  test.use({ scenario: "unreadable" });

  test("UI-011 (DER-362-02): unchanged size m", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("row")
      .filter({ has: page.getByRole("cell", { name: UNREADABLE_SEED.rag.title }) })
      .getByRole("button", { name: "Details" })
      .click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await expectSize(page, "m");
    await expectNoAxeViolations(page);
  });
});
