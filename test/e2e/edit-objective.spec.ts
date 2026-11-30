import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { expect, ramifoldTest as test } from "./fixtures";

// UI-006 node form, mode "Edit objective" (docs/ux/screens/UI-006-node-form/screen.md), and the node action "Edit
// objective", the block "Objective" and the toast "Saved" of UI-003; TechSpec 2.4, 2.16; story #26 (AC-REQ-013-02,
// DER-26-01, DER-26-02), task #83.

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R9P1", title: "Eigenes produktives RAG" };
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R9A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R9A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R9A2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9R9A3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9R9A4",
};
const OBJECTIVE = "Welches Embedding-Modell nutzen wir für deutsche Fachtexte?";
const RESULT = "BAAI/bge-m3 als Kandidat";
const MESSAGES = ["Welche Modelle kommen in Frage?", "BAAI/bge-m3", "Nur Open Source, bitte.", "Steht unter MIT."];

/** Node 2.2 "Embedding" with objective, result "Concept" and 4 chat messages (AC-REQ-013-02). */
async function seedPlan(projectFolder: string) {
  const q = (n: number) => `01JDQ7Z8M3A6Y2W4X5V7T9R9Q${n}`;
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: PLAN.title, position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", position: "a0" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding", position: "a1", objective: OBJECTIVE },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9R9V1", nodeId: ID.n22, status: "concept", content: RESULT, createdAt: "2026-11-24T10:00:00.000Z" }],
    chats: [
      {
        id: "01JDQ7Z8M3A6Y2W4X5V7T9R9C0",
        nodeId: ID.n22,
        createdAt: "2026-11-24T09:42:00.000Z",
        events: [
          { t: "planner_message", id: q(1), text: MESSAGES[0], at: "2026-11-24T09:42:00.000Z" },
          { t: "ai_start", id: q(2), replyTo: q(1), sessionRebuilt: false, at: "2026-11-24T09:42:05.000Z" },
          { t: "ai_text", id: q(2), text: MESSAGES[1] },
          { t: "ai_end", id: q(2), status: "complete", at: "2026-11-24T09:42:20.000Z" },
          { t: "planner_message", id: q(3), text: MESSAGES[2], at: "2026-11-24T09:44:00.000Z" },
          { t: "ai_start", id: q(4), replyTo: q(3), sessionRebuilt: false, at: "2026-11-24T09:44:03.000Z" },
          { t: "ai_text", id: q(4), text: MESSAGES[3] },
          { t: "ai_end", id: q(4), status: "complete", at: "2026-11-24T09:44:10.000Z" },
        ],
      },
    ],
  });
}

test.beforeEach(async ({ project }) => {
  await seedPlan(project.dir);
});

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const editObjectiveAction = (page: Page) => page.getByRole("button", { name: "Edit objective", exact: true });
const objectiveField = (page: Page) => page.getByRole("dialog").getByRole("textbox", { name: "Objective" });
const saveObjectiveButton = (page: Page) => page.getByRole("dialog").getByRole("button", { name: /^(Save objective|Saving…)$/ });
const objectiveBlock = (page: Page) => page.getByRole("region", { name: "Objective" });
const nodeFile = (projectFolder: string, nodeId: string) => path.join(projectFolder, ".ramifold", "plans", PLAN.planId, "nodes", `${nodeId}.json`);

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

/** Everything of node 2.2 except its objective: number and title, result and the 4 chat messages. */
async function expectNodeContentUnchanged(page: Page) {
  await expect(page.getByRole("heading", { level: 1, name: "2.2 Embedding" })).toBeVisible();
  await expect(treeRow(page, "2.2 Embedding, Concept")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText(RESULT)).toBeVisible();
  for (const text of MESSAGES) await expect(page.getByText(text, { exact: true })).toBeVisible();
}

test("UI-006.default, mode Edit objective (DER-26-01): the action opens the dialog with title, filled field, Save objective", async ({ page }) => {
  await openNode(page, "2.2 Embedding, Concept", "2.2 Embedding");

  // The icon button: symbol edit-objective (file-text), accessible name and tooltip "Edit objective" (also with
  // keyboard focus), second in the icon row after "Rename".
  await expect(editObjectiveAction(page).locator('[data-icon="edit-objective"]')).toHaveCount(1);
  await expect(page.locator(".node-header__actions button").nth(1)).toHaveAccessibleName("Edit objective");
  await editObjectiveAction(page).focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("tooltip")).toHaveText("Edit objective");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await expect(editObjectiveAction(page)).toBeFocused();
  await expectNoAxeViolations(page);

  await page.keyboard.press("Enter");
  const form = page.getByRole("dialog", { name: "Edit objective of 2.2 Embedding" });
  await expect(form).toBeVisible();
  await expect(form).toHaveAttribute("aria-modal", "true");
  await expect(form.getByRole("heading", { level: 2, name: "Edit objective of 2.2 Embedding" })).toBeVisible();
  await expect(objectiveField(page)).toBeFocused();
  await expect(objectiveField(page)).toHaveValue(OBJECTIVE);
  // Only the objective field: no title in this mode.
  await expect(form.getByRole("textbox")).toHaveCount(1);
  await expect(form.getByRole("button", { name: "Save objective" })).toBeVisible();
  await expect(form.getByRole("button", { name: "Cancel" })).toBeVisible();
  // The head shows only the title; the only symbol is the close "x" (DESIGN.md "Bewusst ohne Symbol").
  await expect(form.locator("[data-icon]")).toHaveCount(1);
  await expectNoAxeViolations(page);

  // Cancel: nothing changes, the focus returns to the node action.
  await objectiveField(page).fill("Verworfen");
  await form.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(editObjectiveAction(page)).toBeFocused();
  await expect(objectiveBlock(page).getByText(OBJECTIVE, { exact: true })).toBeVisible();
});

test("UI-006.default, mode Edit objective: at the root the dialog title has no number; an empty objective is an empty field", async ({ page }) => {
  await page.goto(`/plans/${PLAN.planId}`);
  await expect(page.getByRole("heading", { level: 1, name: PLAN.title })).toBeVisible();
  await editObjectiveAction(page).click();
  await expect(page.getByRole("dialog", { name: `Edit objective of ${PLAN.title}` })).toBeVisible();
  await expect(objectiveField(page)).toHaveValue("");
});

test("AC-REQ-013-02, UI-006.success (DER-26-02): the new objective shows in the block Objective; number, chat and result stay; toast Saved", async ({ page, project }) => {
  await openNode(page, "2.2 Embedding, Concept", "2.2 Embedding");
  const fileBefore = JSON.parse(await fsp.readFile(nodeFile(project.dir, ID.n22), "utf8"));
  const before = await checksums(project.dir);
  await editObjectiveAction(page).click();
  // A multi-line objective: Enter is a line break in the field, not a submit.
  await objectiveField(page).fill("");
  await objectiveField(page).pressSequentially("Welches **Open-Source**-Modell?");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await objectiveField(page).pressSequentially("Nur deutsche Fachtexte.");
  const newObjective = "Welches **Open-Source**-Modell?\n\nNur deutsche Fachtexte.";
  await expect(objectiveField(page)).toHaveValue(newObjective);

  // Hold the answer to see the loading state.
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**/api/plans/${PLAN.planId}/nodes/${ID.n22}`, async (route) => {
    if (route.request().method() === "PATCH") await released;
    await route.fallback();
  });
  await saveObjectiveButton(page).click();
  await expect(saveObjectiveButton(page)).toHaveText("Saving…");
  await expect(saveObjectiveButton(page)).toHaveAttribute("aria-disabled", "true");
  await expect(objectiveField(page)).toHaveAttribute("readonly", "");
  release();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  await expect(page.locator(".toast [data-icon]")).toHaveCount(1);
  // The block "Objective" shows the new text as Markdown; the old one is gone.
  await expect(objectiveBlock(page).locator("strong")).toHaveText("Open-Source");
  await expect(objectiveBlock(page).getByText("Nur deutsche Fachtexte.")).toBeVisible();
  await expect(page.getByText(OBJECTIVE)).toHaveCount(0);
  await expectNodeContentUnchanged(page);
  const rows = await tree(page).getByRole("row").evaluateAll((elements) => elements.map((e) => e.getAttribute("aria-label")));
  expect(rows).toEqual([
    `${PLAN.title}, No result yet`,
    "1 Datenquellen und Ingestion, No result yet",
    "2 Retrieval, No result yet",
    "2.1 Chunking, No result yet",
    "2.2 Embedding, Concept",
  ]);
  await expectNoAxeViolations(page);

  // Only the node file of 2.2 changed, and in it only objective and updatedAt; no result version was added.
  const after = await checksums(project.dir);
  const changed = Object.keys(after).filter((key) => after[key] !== before[key]);
  expect(changed).toEqual([path.relative(project.dir, nodeFile(project.dir, ID.n22))]);
  expect(Object.keys(after).sort()).toEqual(Object.keys(before).sort());
  const fileAfter = JSON.parse(await fsp.readFile(nodeFile(project.dir, ID.n22), "utf8"));
  expect(fileAfter).toEqual({ ...fileBefore, objective: newObjective, updatedAt: expect.any(String) });

  // After reloading the window node 2.2 shows the new objective, the same chat and result.
  await page.reload();
  await treeRow(page, "2.2 Embedding, Concept").click();
  await expect(objectiveBlock(page).getByText("Nur deutsche Fachtexte.")).toBeVisible();
  await expectNodeContentUnchanged(page);
});

test("UI-006.success: Ctrl+Enter saves an empty objective; the block shows No objective.", async ({ page }) => {
  await openNode(page, "2.2 Embedding, Concept", "2.2 Embedding");
  await editObjectiveAction(page).click();
  await objectiveField(page).fill("");
  await page.keyboard.press("Control+Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  await expect(objectiveBlock(page).getByText("No objective.", { exact: true })).toBeVisible();
  await expect(page.getByText(OBJECTIVE)).toHaveCount(0);
  await expectNodeContentUnchanged(page);
});
