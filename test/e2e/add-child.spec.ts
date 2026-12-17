import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { buttonTooltip, expect, ramifoldTest as test } from "./fixtures";

// UI-006 node form, mode "Add child" (docs/ux/screens/UI-006-node-form/screen.md), and the node action "Add child" and
// the toast "Node added" of UI-003; TechSpec 2.4, 2.16; story #24 (AC-REQ-011-01/-02, DER-24-01 to -04), task #81.

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R6P1", title: "Eigenes produktives RAG" };
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R6A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R6A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R6A2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9R6A3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9R6A4",
};
const OBJECTIVE = "Reranking der Treffer mit einem Cross-Encoder bewerten";

/** Node 2 "Retrieval" with the children 2.1 and 2.2 (AC-REQ-011-01). */
async function seedPlan(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: PLAN.title, position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", position: "a0" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding-Modell", position: "a1" },
    ],
  });
}

test.beforeEach(async ({ project }) => {
  await seedPlan(project.dir);
});

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const addChild = (page: Page) => page.getByRole("button", { name: "Add child", exact: true });
const dialog = (page: Page, name: string) => page.getByRole("dialog", { name });
const titleField = (page: Page) => page.getByRole("dialog").getByRole("textbox", { name: "Title (required)" });
const objectiveField = (page: Page) => page.getByRole("dialog").getByRole("textbox", { name: "Objective" });
const addNodeButton = (page: Page) => page.getByRole("dialog").getByRole("button", { name: /^(Add node|Saving…)$/ });
const nodesDir = (projectFolder: string) => path.join(projectFolder, ".ramifold", "plans", PLAN.planId, "nodes");

/** Opens the plan and the node with the given row name; waits for its header. */
async function openNode(page: Page, row: string, heading: string) {
  await page.goto(`/plans/${PLAN.planId}`);
  await treeRow(page, row).click();
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
}

/** Counts the POST requests of the page that create a node. */
function countAddRequests(page: Page): () => number {
  let count = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && new URL(request.url()).pathname === `/api/plans/${PLAN.planId}/nodes`) count++;
  });
  return () => count;
}

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

test("UI-006.default (DER-24-01): Add child opens the dialog with title, empty fields, Add node and focus in Title", async ({ page }) => {
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");

  // The button in the node header: text "Add child" and symbol add-child (TechSpec 2.19 "Knotenkopf"), no tooltip.
  await expect(addChild(page).locator('[data-icon="add-child"]')).toHaveCount(1);
  await expect(addChild(page)).toHaveText("Add child");
  await addChild(page).focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(addChild(page)).toBeFocused();
  await expect(buttonTooltip(page)).toHaveCount(0);
  await expectNoAxeViolations(page);

  await page.keyboard.press("Enter");
  const form = dialog(page, "Add child to 2 Retrieval");
  await expect(form).toBeVisible();
  await expect(form).toHaveAttribute("aria-modal", "true");
  await expect(form.getByRole("heading", { level: 2, name: "Add child to 2 Retrieval" })).toBeVisible();
  await expect(titleField(page)).toBeFocused();
  await expect(titleField(page)).toHaveValue("");
  await expect(objectiveField(page)).toHaveValue("");
  await expect(objectiveField(page)).toHaveJSProperty("tagName", "TEXTAREA");
  await expect(form.getByRole("button", { name: "Add node" })).toBeVisible();
  await expect(form.getByRole("button", { name: "Cancel" })).toBeVisible();
  // The head shows only the title; the only symbol is the close "x" (DESIGN.md "Bewusst ohne Symbol").
  await expect(form.locator("[data-icon]")).toHaveCount(1);
  await expectNoAxeViolations(page);
});

test("UI-006.default (DER-24-01): at the root the dialog title has no number", async ({ page }) => {
  await page.goto(`/plans/${PLAN.planId}`);
  await expect(page.getByRole("heading", { level: 1, name: PLAN.title })).toBeVisible();
  await addChild(page).click();
  await expect(dialog(page, `Add child to ${PLAN.title}`)).toBeVisible();
  await expect(titleField(page)).toBeFocused();
});

test("AC-REQ-011-01, UI-006.loading/success (DER-24-03): Reranking under 2 becomes 2.3, selected, toast Node added", async ({ page, project }) => {
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
  await addChild(page).click();
  await titleField(page).fill("Reranking");
  await objectiveField(page).fill(OBJECTIVE);

  // Hold the answer to see the loading state.
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**/api/plans/${PLAN.planId}/nodes`, async (route) => {
    await released;
    await route.fallback();
  });
  await addNodeButton(page).click();
  await expect(addNodeButton(page)).toHaveText("Saving…");
  await expect(addNodeButton(page)).toHaveAttribute("aria-disabled", "true");
  await expect(titleField(page)).toHaveAttribute("readonly", "");
  await expect(objectiveField(page)).toHaveAttribute("readonly", "");
  await expectNoAxeViolations(page);
  release();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(treeRow(page, "2.3 Reranking, No result yet")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { level: 1, name: "2.3 Reranking" })).toBeVisible();
  await expect(page.getByText(OBJECTIVE)).toBeVisible();
  await expect(page.getByText("No result yet.")).toBeVisible();
  await expect(page.getByText("No messages yet.")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Node added" })).toBeVisible();
  // The toast has no symbol other than its close "x" (DESIGN.md "Bewusst ohne Symbol").
  await expect(page.locator(".toast [data-icon]")).toHaveCount(1);

  const rows = await tree(page).getByRole("row").evaluateAll((elements) => elements.map((e) => e.getAttribute("aria-label")));
  expect(rows).toEqual([
    `${PLAN.title}, No result yet`,
    "1 Datenquellen und Ingestion, No result yet",
    "2 Retrieval, No result yet",
    "2.1 Chunking, No result yet",
    "2.2 Embedding-Modell, No result yet",
    "2.3 Reranking, No result yet",
  ]);
  // One new node file with title and objective; no chat file.
  const files = await fsp.readdir(nodesDir(project.dir));
  expect(files).toHaveLength(6);
  const created = await Promise.all(files.map(async (file) => JSON.parse(await fsp.readFile(path.join(nodesDir(project.dir), file), "utf8"))));
  expect(created.find((node) => node.title === "Reranking")).toMatchObject({ parentId: ID.n2, objective: OBJECTIVE });
  await expect(fsp.access(path.join(project.dir, ".ramifold", "plans", PLAN.planId, "chats"))).rejects.toThrow();
  await expectNoAxeViolations(page);
});

test("UI-006.success: under a leaf the parent is expanded and the new node 2.1.1 is selected", async ({ page }) => {
  await openNode(page, "2.1 Chunking, No result yet", "2.1 Chunking");
  await addChild(page).click();
  await titleField(page).fill("Chunk-Größe");
  await page.keyboard.press("Control+Enter");
  await expect(treeRow(page, "2.1.1 Chunk-Größe, No result yet")).toHaveAttribute("aria-selected", "true");
  await expect(treeRow(page, "2.1 Chunking, No result yet")).toHaveAttribute("aria-expanded", "true");
});

test("UI-006.default, DER-360-03, F-KEY-01: Enter in Title adds the node; in Objective Enter is a line break and Ctrl/Cmd+Enter adds", async ({ page }) => {
  await openNode(page, "2.1 Chunking, No result yet", "2.1 Chunking");
  await addChild(page).click();
  await titleField(page).fill("Chunk-Größe");
  await titleField(page).press("Enter");
  await expect(treeRow(page, "2.1.1 Chunk-Größe, No result yet")).toHaveAttribute("aria-selected", "true");

  await openNode(page, "2.1 Chunking, No result yet", "2.1 Chunking");
  await addChild(page).click();
  await titleField(page).fill("Overlap");
  await objectiveField(page).fill("Zeile 1");
  await objectiveField(page).press("Enter");
  await objectiveField(page).pressSequentially("Zeile 2");
  await expect(objectiveField(page)).toHaveValue("Zeile 1\nZeile 2");
  await expect(page.getByRole("dialog")).toBeVisible();
  await expectNoAxeViolations(page);
  await objectiveField(page).press("ControlOrMeta+Enter");
  await expect(treeRow(page, "2.1.2 Overlap, No result yet")).toHaveAttribute("aria-selected", "true");
});

test("AC-REQ-011-02, UI-006.validation (DER-24-02): empty or too long title creates nothing, error under the field", async ({ page, project }) => {
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
  const requests = countAddRequests(page);
  const before = await checksums(project.dir);
  await addChild(page).click();
  await objectiveField(page).fill(OBJECTIVE);

  // Add node with an empty title.
  await addNodeButton(page).click();
  const error = page.getByRole("dialog").getByText("A title is required.");
  await expect(error).toBeVisible();
  await expect(error.locator('[data-icon="error"]')).toHaveCount(1);
  await expect(titleField(page)).toBeFocused();
  await expect(titleField(page)).toHaveAttribute("aria-invalid", "true");
  await expect(titleField(page)).toHaveAccessibleDescription("A title is required.");
  await expect(titleField(page)).toHaveCSS("border-top-color", "rgb(180, 35, 24)");
  await expect(objectiveField(page)).toHaveValue(OBJECTIVE);
  await expectNoAxeViolations(page);

  // Ctrl+Enter with only spaces, then 201 characters.
  await titleField(page).fill("   ");
  await page.keyboard.press("Control+Enter");
  await expect(error).toBeVisible();
  await titleField(page).fill("x".repeat(201));
  await objectiveField(page).focus();
  await page.keyboard.press("Meta+Enter");
  await expect(page.getByRole("dialog").getByText("The title can be at most 200 characters.")).toBeVisible();
  await expect(titleField(page)).toBeFocused();
  await expect(titleField(page)).toHaveValue("x".repeat(201));
  await expect(objectiveField(page)).toHaveValue(OBJECTIVE);
  await expectNoAxeViolations(page);

  expect(requests()).toBe(0);
  expect(await checksums(project.dir)).toEqual(before);
  await expect(page.getByRole("dialog", { name: "Add child to 2 Retrieval" })).toBeVisible();
});

test.describe("UI-006.validation from the server", () => {
  // The browser logs the forced 422 response as a console error.
  test.use({ expectedConsoleErrors: [/status of 422/] });

  test("UI-006.validation: a server 422 shows the same way, inputs stay", async ({ page }) => {
    await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
    await page.route(`**/api/plans/${PLAN.planId}/nodes`, (route) =>
      route.fulfill({
        status: 422,
        contentType: "application/json",
        body: JSON.stringify({ error: { code: "validation_failed", details: { fields: [{ field: "title", rule: "max_length" }] } } }),
      }),
    );
    await addChild(page).click();
    await titleField(page).fill("Reranking");
    await addNodeButton(page).click();
    await expect(page.getByRole("dialog").getByText("The title can be at most 200 characters.")).toBeVisible();
    await expect(titleField(page)).toBeFocused();
    await expect(titleField(page)).toHaveValue("Reranking");
    await expect(addNodeButton(page)).toHaveText("Add node");
  });
});

test.describe("UI-006 actions (DER-24-04)", () => {
  for (const [name, close] of [
    ["Cancel", (page: Page) => page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click()],
    ["x", (page: Page) => page.getByRole("dialog").getByRole("button", { name: "Close" }).click()],
    ["ESC", (page: Page) => page.keyboard.press("Escape")],
  ] as const) {
    test(`${name} closes without change and the focus returns to Add child`, async ({ page, project }) => {
      await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
      const requests = countAddRequests(page);
      const before = await checksums(project.dir);
      await addChild(page).focus();
      await page.keyboard.press("Enter");
      await titleField(page).fill("Reranking");
      await close(page);

      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(addChild(page)).toBeFocused();
      expect(requests()).toBe(0);
      expect(await checksums(project.dir)).toEqual(before);
      await expect(tree(page).getByRole("row")).toHaveCount(5);
      // Esc closes a tooltip of the focused button (TechSpec 2.16); the axe check then runs on the view without it.
      await page.keyboard.press("Escape");
      await expect(buttonTooltip(page)).toHaveCount(0);
      await expectNoAxeViolations(page);
    });
  }
});
