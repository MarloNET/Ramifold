import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { expect, ramifoldTest as test } from "./fixtures";

// UI-006 node form, mode "Rename" (docs/ux/screens/UI-006-node-form/screen.md), and the node action "Rename" and the
// toast "Saved" of UI-003; TechSpec 2.4, 2.16; story #25 (AC-REQ-012-01/-02, DER-25-01 to -03), task #82.

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R8P1", title: "Eigenes produktives RAG" };
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R8A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R8A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R8A2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9R8A3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9R8A4",
};
const OBJECTIVE = "Welches Embedding-Modell nutzen wir für deutsche Fachtexte?";
const RESULT = "BAAI/bge-m3 als Kandidat";
const MESSAGES = ["Welche Modelle kommen in Frage?", "BAAI/bge-m3", "Nur Open Source, bitte.", "Steht unter MIT."];

/** Node 2.2 "Embedding" with objective, result "Concept" and 4 chat messages (AC-REQ-012-01). */
async function seedPlan(projectFolder: string) {
  const q = (n: number) => `01JDQ7Z8M3A6Y2W4X5V7T9R8Q${n}`;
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
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9R8V1", nodeId: ID.n22, status: "concept", content: RESULT, createdAt: "2026-11-24T10:00:00.000Z" }],
    chats: [
      {
        id: "01JDQ7Z8M3A6Y2W4X5V7T9R8C0",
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
const renameAction = (page: Page) => page.getByRole("button", { name: "Rename", exact: true });
const titleField = (page: Page) => page.getByRole("dialog").getByRole("textbox", { name: "Title (required)" });
const saveTitleButton = (page: Page) => page.getByRole("dialog").getByRole("button", { name: /^(Save title|Saving…)$/ });
const nodeFile = (projectFolder: string, nodeId: string) => path.join(projectFolder, ".ramifold", "plans", PLAN.planId, "nodes", `${nodeId}.json`);

/** Opens the plan and the node with the given row name; waits for its header. */
async function openNode(page: Page, row: string, heading: string) {
  await page.goto(`/plans/${PLAN.planId}`);
  await treeRow(page, row).click();
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
}

/** Counts the PATCH requests of the page that change a node. */
function countPatchRequests(page: Page): () => number {
  let count = 0;
  page.on("request", (request) => {
    if (request.method() === "PATCH") count++;
  });
  return () => count;
}

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

/** Everything of node 2.2 except its title: number, objective, result and the 4 chat messages. */
async function expectNodeContentUnchanged(page: Page) {
  await expect(page.getByText(OBJECTIVE)).toBeVisible();
  await expect(page.getByText(RESULT)).toBeVisible();
  for (const text of MESSAGES) await expect(page.getByText(text, { exact: true })).toBeVisible();
}

test("UI-006.default, mode Rename (DER-25-01): Rename opens the dialog with title, filled field, Save title and focus", async ({ page }) => {
  await openNode(page, "2.2 Embedding, Concept", "2.2 Embedding");

  // The icon button: symbol rename (text-cursor-input), accessible name and tooltip "Rename" (also with keyboard focus),
  // first in the icon row of the node actions.
  await expect(renameAction(page).locator('[data-icon="rename"]')).toHaveCount(1);
  await expect(page.locator(".node-header__actions button").first()).toHaveAccessibleName("Rename");
  await renameAction(page).focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("tooltip")).toHaveText("Rename");
  // Esc closes the tooltip (TechSpec 2.16). It is portalled outside the landmarks, so axe checks the page without it.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await expect(renameAction(page)).toBeFocused();
  await expectNoAxeViolations(page);

  await page.keyboard.press("Enter");
  const form = page.getByRole("dialog", { name: "Rename 2.2 Embedding" });
  await expect(form).toBeVisible();
  await expect(form).toHaveAttribute("aria-modal", "true");
  await expect(form.getByRole("heading", { level: 2, name: "Rename 2.2 Embedding" })).toBeVisible();
  await expect(titleField(page)).toBeFocused();
  await expect(titleField(page)).toHaveValue("Embedding");
  // Only the title field: no objective in this mode.
  await expect(form.getByRole("textbox")).toHaveCount(1);
  await expect(form.getByRole("button", { name: "Save title" })).toBeVisible();
  await expect(form.getByRole("button", { name: "Cancel" })).toBeVisible();
  // The head shows only the title; the only symbol is the close "x" (DESIGN.md "Bewusst ohne Symbol").
  await expect(form.locator("[data-icon]")).toHaveCount(1);
  await expectNoAxeViolations(page);
});

test("UI-006.default, mode Rename: at the root the dialog title has no number", async ({ page }) => {
  await page.goto(`/plans/${PLAN.planId}`);
  await expect(page.getByRole("heading", { level: 1, name: PLAN.title })).toBeVisible();
  await renameAction(page).click();
  await expect(page.getByRole("dialog", { name: `Rename ${PLAN.title}` })).toBeVisible();
  await expect(titleField(page)).toHaveValue(PLAN.title);
});

test("AC-REQ-012-01, UI-006.success (DER-25-02): Embedding becomes Embedding-Modell, keeps 2.2, chat and result; toast Saved", async ({ page, project }) => {
  await openNode(page, "2.2 Embedding, Concept", "2.2 Embedding");
  const fileBefore = JSON.parse(await fsp.readFile(nodeFile(project.dir, ID.n22), "utf8"));
  const before = await checksums(project.dir);
  await renameAction(page).click();
  await titleField(page).fill("Embedding-Modell");

  // Hold the answer to see the loading state.
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**/api/plans/${PLAN.planId}/nodes/${ID.n22}`, async (route) => {
    if (route.request().method() === "PATCH") await released;
    await route.fallback();
  });
  await saveTitleButton(page).click();
  await expect(saveTitleButton(page)).toHaveText("Saving…");
  await expect(saveTitleButton(page)).toHaveAttribute("aria-disabled", "true");
  await expect(titleField(page)).toHaveAttribute("readonly", "");
  release();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "Saved" })).toBeVisible();
  // The toast has no symbol other than its close "x" (DESIGN.md "Bewusst ohne Symbol").
  await expect(page.locator(".toast [data-icon]")).toHaveCount(1);
  // The selection stays on 2.2; header and tree show the new title with the same number.
  await expect(treeRow(page, "2.2 Embedding-Modell, Concept")).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { level: 1, name: "2.2 Embedding-Modell" })).toBeVisible();
  await expectNodeContentUnchanged(page);
  const rows = await tree(page).getByRole("row").evaluateAll((elements) => elements.map((e) => e.getAttribute("aria-label")));
  expect(rows).toEqual([
    `${PLAN.title}, No result yet`,
    "1 Datenquellen und Ingestion, No result yet",
    "2 Retrieval, No result yet",
    "2.1 Chunking, No result yet",
    "2.2 Embedding-Modell, Concept",
  ]);
  await expectNoAxeViolations(page);

  // Only the node file of 2.2 changed, and in it only title and updatedAt.
  const after = await checksums(project.dir);
  const changed = Object.keys(after).filter((key) => after[key] !== before[key]);
  expect(changed).toEqual([path.relative(project.dir, nodeFile(project.dir, ID.n22))]);
  const fileAfter = JSON.parse(await fsp.readFile(nodeFile(project.dir, ID.n22), "utf8"));
  expect(fileAfter).toEqual({ ...fileBefore, title: "Embedding-Modell", updatedAt: expect.any(String) });

  // After reloading the window the node is still 2.2 with the new title, the same chat and result.
  await page.reload();
  await treeRow(page, "2.2 Embedding-Modell, Concept").click();
  await expect(page.getByRole("heading", { level: 1, name: "2.2 Embedding-Modell" })).toBeVisible();
  await expectNodeContentUnchanged(page);
});

test("UI-006.success: Ctrl+Enter saves; renaming the root renames the plan in the breadcrumb and the page title", async ({ page }) => {
  await page.goto(`/plans/${PLAN.planId}`);
  await expect(page.getByRole("heading", { level: 1, name: PLAN.title })).toBeVisible();
  await renameAction(page).click();
  await titleField(page).fill("RAG im Eigenbetrieb");
  await page.keyboard.press("Control+Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "RAG im Eigenbetrieb" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText("RAG im Eigenbetrieb");
  await expect(page).toHaveTitle(/^RAG im Eigenbetrieb – /);
  await expect(treeRow(page, "RAG im Eigenbetrieb, No result yet")).toHaveAttribute("aria-selected", "true");
});

test("AC-REQ-012-02, UI-006.validation, mode Rename (DER-25-03): empty or too long title keeps the old title", async ({ page, project }) => {
  await openNode(page, "2.2 Embedding, Concept", "2.2 Embedding");
  const requests = countPatchRequests(page);
  const before = await checksums(project.dir);
  await renameAction(page).click();

  // Save title with an empty title.
  await titleField(page).fill("");
  await saveTitleButton(page).click();
  const error = page.getByRole("dialog").getByText("A title is required.");
  await expect(error).toBeVisible();
  await expect(error.locator('[data-icon="error"]')).toHaveCount(1);
  await expect(titleField(page)).toBeFocused();
  await expect(titleField(page)).toHaveAttribute("aria-invalid", "true");
  await expect(titleField(page)).toHaveAccessibleDescription("A title is required.");
  await expect(titleField(page)).toHaveCSS("border-top-color", "rgb(180, 35, 24)");
  await expect(titleField(page)).toHaveValue("");
  await expectNoAxeViolations(page);

  // Ctrl+Enter with only spaces, then Cmd+Enter with 201 characters.
  await titleField(page).fill("   ");
  await page.keyboard.press("Control+Enter");
  await expect(error).toBeVisible();
  await expect(titleField(page)).toHaveValue("   ");
  await titleField(page).fill("x".repeat(201));
  await page.keyboard.press("Meta+Enter");
  await expect(page.getByRole("dialog").getByText("The title can be at most 200 characters.")).toBeVisible();
  await expect(titleField(page)).toBeFocused();
  await expect(titleField(page)).toHaveValue("x".repeat(201));
  await expectNoAxeViolations(page);

  expect(requests()).toBe(0);
  expect(await checksums(project.dir)).toEqual(before);
  await expect(page.getByRole("dialog", { name: "Rename 2.2 Embedding" })).toBeVisible();

  // Cancel: the node keeps its title.
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(renameAction(page)).toBeFocused();
  await expect(page.getByRole("heading", { level: 1, name: "2.2 Embedding" })).toBeVisible();
  await expect(treeRow(page, "2.2 Embedding, Concept")).toBeVisible();
});

test.describe("UI-006.validation, mode Rename, from the server", () => {
  // The browser logs the forced 422 response as a console error.
  test.use({ expectedConsoleErrors: [/status of 422/] });

  test("UI-006.validation (DER-25-03): a server 422 shows the same way, input and old title stay", async ({ page }) => {
    await openNode(page, "2.2 Embedding, Concept", "2.2 Embedding");
    await page.route(`**/api/plans/${PLAN.planId}/nodes/${ID.n22}`, (route) =>
      route.request().method() === "PATCH"
        ? route.fulfill({
            status: 422,
            contentType: "application/json",
            body: JSON.stringify({ error: { code: "validation_failed", details: { fields: [{ field: "title", rule: "required" }] } } }),
          })
        : route.fallback(),
    );
    await renameAction(page).click();
    await titleField(page).fill("Embedding-Modell");
    await saveTitleButton(page).click();
    await expect(page.getByRole("dialog").getByText("A title is required.")).toBeVisible();
    await expect(titleField(page)).toBeFocused();
    await expect(titleField(page)).toHaveValue("Embedding-Modell");
    await expect(saveTitleButton(page)).toHaveText("Save title");
    await expect(page.getByRole("heading", { level: 1, name: "2.2 Embedding" })).toBeVisible();
  });
});
