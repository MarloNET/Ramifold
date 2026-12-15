import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page, Route } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { expect, nodeMenuItem, openNodeMenu, ramifoldTest as test } from "./fixtures";

// Delete dialog UI-007 (docs/ux/screens/UI-007-delete-node/screen.md, states default, loading, error, actions) and the
// node action "Delete" with the toast "Node deleted" of UI-003; TechSpec 2.4, 2.16; story #28 (AC-REQ-015-01 to -04,
// DER-28-01 to DER-28-04), task #86.

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R9P1", title: "Eigenes produktives RAG" };
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R9A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R9A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R9A2",
  chunking: "01JDQ7Z8M3A6Y2W4X5V7T9R9A3",
  embedding: "01JDQ7Z8M3A6Y2W4X5V7T9R9A4",
  reranking: "01JDQ7Z8M3A6Y2W4X5V7T9R9A5",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9R9A6",
};
const SUBTREE = [ID.n2, ID.chunking, ID.embedding, ID.reranking];
const ROOT_ROW = `${PLAN.title}, No result yet`;

const message = (id: string, text: string) => ({ t: "planner_message", id, text, at: "2026-11-04T09:00:00.000Z" });
const chat = (id: string, nodeId: string, messageId: string, text: string) => ({
  id,
  nodeId,
  createdAt: "2026-11-04T09:00:00.000Z",
  events: [message(messageId, text)],
});

/**
 * AC-REQ-015-01: node 2 "Retrieval" with chat messages and 3 children; Chunking and Embedding-Modell with chat
 * messages, Embedding-Modell with a fixed plan, Reranking with a concept. Node 1 and 3 Evaluation are not affected.
 */
async function seedPlan(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: PLAN.title, position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.chunking, parentId: ID.n2, title: "Chunking", position: "a0" },
      { id: ID.embedding, parentId: ID.n2, title: "Embedding-Modell", position: "a1" },
      { id: ID.reranking, parentId: ID.n2, title: "Reranking", position: "a2" },
      { id: ID.n3, parentId: ID.root, title: "Evaluation", position: "a2" },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R9F1", nodeId: ID.n1, status: "fixed", content: "Confluence", createdAt: "2026-11-04T10:00:00.000Z" },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R9F2", nodeId: ID.embedding, status: "fixed", content: "bge-m3", createdAt: "2026-11-04T10:00:00.000Z" },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R9F3", nodeId: ID.reranking, status: "concept", content: "Cross-Encoder", createdAt: "2026-11-04T10:00:00.000Z" },
    ],
    chats: [
      chat("01JDQ7Z8M3A6Y2W4X5V7T9R9C1", ID.n1, "01JDQ7Z8M3A6Y2W4X5V7T9R9M1", "Welche Quellen?"),
      chat("01JDQ7Z8M3A6Y2W4X5V7T9R9C2", ID.n2, "01JDQ7Z8M3A6Y2W4X5V7T9R9M2", "Hybride Suche?"),
      chat("01JDQ7Z8M3A6Y2W4X5V7T9R9C3", ID.chunking, "01JDQ7Z8M3A6Y2W4X5V7T9R9M3", "Wie groß?"),
      chat("01JDQ7Z8M3A6Y2W4X5V7T9R9C4", ID.embedding, "01JDQ7Z8M3A6Y2W4X5V7T9R9M4", "Welches Modell?"),
    ],
  });
}

test.beforeEach(async ({ project }) => {
  await seedPlan(project.dir);
});

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const deleteAction = (page: Page) => nodeMenuItem(page, "Delete node …");
const moreActions = (page: Page) => page.getByRole("button", { name: "More actions", exact: true });
const dialog = (page: Page) => page.getByRole("alertdialog");
const cancelButton = (page: Page) => dialog(page).getByRole("button", { name: "Cancel" });
const confirmButton = (page: Page) => dialog(page).locator(".button--danger");
const impactRows = (page: Page) => dialog(page).getByRole("listitem");
const toast = (page: Page) => page.getByRole("status").filter({ hasText: "Node deleted" });

async function openNode(page: Page, row: string, heading: string) {
  await page.goto(`/plans/${PLAN.planId}`);
  await treeRow(page, row).click();
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
}

async function openDeleteDialog(page: Page, row: string, heading: string) {
  await openNode(page, row, heading);
  await openNodeMenu(page);
  await deleteAction(page).click();
  await expect(dialog(page)).toBeVisible();
}

async function rowNames(page: Page) {
  return tree(page).getByRole("row").evaluateAll((elements) => elements.map((e) => e.getAttribute("aria-label")));
}

/** Counts the DELETE requests of the page. */
function countDeleteRequests(page: Page): () => number {
  let count = 0;
  page.on("request", (request) => {
    if (request.method() === "DELETE") count++;
  });
  return () => count;
}

/** Files of the subtree in the plan folder (node files, result folders, chat files with these nodes). */
async function subtreeFiles(projectFolder: string): Promise<string[]> {
  const planDir = path.join(projectFolder, ".ramifold", "plans", PLAN.planId);
  const files: string[] = [];
  for (const id of SUBTREE) {
    for (const file of [path.join(planDir, "nodes", `${id}.json`), path.join(planDir, "results", id)]) {
      if (await fsp.stat(file).catch(() => null)) files.push(path.relative(planDir, file));
    }
  }
  for (const name of await fsp.readdir(path.join(planDir, "chats"))) {
    const text = await fsp.readFile(path.join(planDir, "chats", name), "utf8");
    if (SUBTREE.some((id) => text.split("\n")[0]!.includes(id))) files.push(`chats/${name}`);
  }
  return files;
}

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

/** Holds DELETE requests until `release` is called; other requests pass. */
async function holdDelete(page: Page): Promise<() => void> {
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**/api/plans/${PLAN.planId}/nodes/*`, async (route: Route) => {
    if (route.request().method() === "DELETE") await released;
    await route.fallback();
  });
  return release;
}

test("UI-007.default (DER-28-01, DER-28-04), AC-REQ-015-01: alertdialog with warning head, the numbers of node 2, focus on Cancel; nothing deleted", async ({
  page,
  project,
}) => {
  const before = await checksums(project.dir);
  const deletes = countDeleteRequests(page);
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
  // Red entry with symbol at the end of the ⋯ menu (TechSpec 2.19 "Knotenkopf").
  await openNodeMenu(page);
  await expect(deleteAction(page).locator('[data-icon="delete"]')).toHaveCount(1);
  await deleteAction(page).click();

  await expect(dialog(page)).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(dialog(page)).toHaveAttribute("aria-modal", "true");
  await expect(dialog(page).getByRole("heading", { level: 2 })).toHaveText("Delete 2 Retrieval?");
  await expect(dialog(page)).toHaveAccessibleName("Delete 2 Retrieval?");
  // Head symbol warning (red) left of the heading, never the error symbol in the head.
  await expect(dialog(page).locator(".modal-dialog__head > [data-icon]")).toHaveAttribute("data-icon", "warning");
  await expect(dialog(page).locator(".modal-dialog__head")).toHaveAttribute("data-tone", "error");
  await expect(dialog(page).getByText("This permanently deletes the following. There is no undo.")).toBeVisible();
  await expect(impactRows(page)).toHaveText([
    "4 nodes (this node and all sub-nodes)",
    "3 chats with at least one message",
    "1 fixed plan",
  ]);
  // The description of the alertdialog is the text and the list.
  await expect(dialog(page)).toHaveAccessibleDescription(
    /^This permanently deletes the following\. There is no undo\.\s*4 nodes \(this node and all sub-nodes\)\s*3 chats with at least one message\s*1 fixed plan$/,
  );
  await expect(cancelButton(page)).toBeFocused();
  await expect(confirmButton(page)).toHaveText("Delete permanently");
  await expect(confirmButton(page).locator('[data-icon="delete"]')).toHaveCount(1);
  await expect(dialog(page).locator("[data-icon]")).toHaveCount(2);
  await expectNoAxeViolations(page);

  expect(deletes()).toBe(0);
  expect(await checksums(project.dir)).toEqual(before);
});

test("DER-28-01: rows with 0 stay visible, singular and plural are correct", async ({ page }) => {
  await openDeleteDialog(page, "2.3 Reranking, Concept", "2.3 Reranking");
  await expect(dialog(page).getByRole("heading", { level: 2 })).toHaveText("Delete 2.3 Reranking?");
  await expect(impactRows(page)).toHaveText(["1 node (this node and all sub-nodes)", "0 chats with at least one message", "0 fixed plans"]);
  await page.keyboard.press("Escape");

  await treeRow(page, "2.2 Embedding-Modell, Fixed plan").click();
  await expect(page.getByRole("heading", { level: 1, name: "2.2 Embedding-Modell" })).toBeVisible();
  await openNodeMenu(page);
  await deleteAction(page).click();
  await expect(impactRows(page)).toHaveText(["1 node (this node and all sub-nodes)", "1 chat with at least one message", "1 fixed plan"]);
});

test.describe("UI-007 actions (DER-28-03), AC-REQ-015-02", () => {
  for (const [name, close] of [
    ["Cancel", (page: Page) => cancelButton(page).click()],
    ["ESC", (page: Page) => page.keyboard.press("Escape")],
  ] as const) {
    test(`${name} closes without deleting; all 4 nodes with chats and results stay; the focus returns to More actions`, async ({
      page,
      project,
    }) => {
      const before = await checksums(project.dir);
      const deletes = countDeleteRequests(page);
      await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
      await moreActions(page).focus();
      await page.keyboard.press("Enter");
      await page.keyboard.press("End");
      await expect(deleteAction(page)).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(cancelButton(page)).toBeFocused();

      await close(page);

      await expect(dialog(page)).toHaveCount(0);
      await expect(moreActions(page)).toBeFocused();
      await expect(toast(page)).toHaveCount(0);
      await expect(page.getByRole("heading", { level: 1, name: "2 Retrieval" })).toBeVisible();
      expect(await rowNames(page)).toEqual([
        ROOT_ROW,
        "1 Datenquellen und Ingestion, Fixed plan",
        "2 Retrieval, No result yet",
        "2.1 Chunking, No result yet",
        "2.2 Embedding-Modell, Fixed plan",
        "2.3 Reranking, Concept",
        "3 Evaluation, No result yet",
      ]);
      // The tooltip of the focused More actions is portalled outside the landmarks (TechSpec 2.16); Esc hides it.
      await page.keyboard.press("Escape");
      await expectNoAxeViolations(page);
      expect(deletes()).toBe(0);
      expect(await checksums(project.dir)).toEqual(before);
      // Chat and result of a child are still shown.
      await treeRow(page, "2.2 Embedding-Modell, Fixed plan").click();
      await expect(page.getByText("bge-m3", { exact: true })).toBeVisible();
      await expect(page.getByText("Welches Modell?")).toBeVisible();
    });
  }
});

test("UI-007.loading/success (DER-28-02), AC-REQ-015-03: Deleting… with disabled buttons; then the parent is selected, toast Node deleted, numbers anew, files gone", async ({
  page,
  project,
}) => {
  expect(await subtreeFiles(project.dir)).toHaveLength(9);
  await openDeleteDialog(page, "2 Retrieval, No result yet", "2 Retrieval");

  const release = await holdDelete(page);
  await confirmButton(page).click();
  await expect(confirmButton(page)).toHaveText("Deleting…");
  await expect(confirmButton(page)).toHaveAttribute("aria-disabled", "true");
  await expect(confirmButton(page)).toHaveAttribute("aria-busy", "true");
  await expect(cancelButton(page)).toHaveAttribute("aria-disabled", "true");
  // While it runs, Cancel and ESC do not close the dialog.
  await cancelButton(page).click({ force: true });
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeVisible();
  await expectNoAxeViolations(page);
  release();

  await expect(dialog(page)).toHaveCount(0);
  await expect(toast(page)).toBeVisible();
  // The toast has no symbol other than its close "x" (DESIGN.md "Bewusst ohne Symbol").
  await expect(page.locator(".toast [data-icon]")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1, name: PLAN.title })).toBeVisible();
  await expect(treeRow(page, ROOT_ROW)).toHaveAttribute("aria-selected", "true");
  // The root has no Delete node ….
  await openNodeMenu(page);
  await expect(deleteAction(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  expect(await rowNames(page)).toEqual([ROOT_ROW, "1 Datenquellen und Ingestion, Fixed plan", "2 Evaluation, No result yet"]);
  // The tooltip of the focused More actions is portalled outside the landmarks (TechSpec 2.16); Esc hides it.
  await page.keyboard.press("Escape");
  await expectNoAxeViolations(page);

  // AC-REQ-015-03: chats, results and versions of the 4 nodes are gone from the area; node 1 keeps its own.
  expect(await subtreeFiles(project.dir)).toEqual([]);
  await treeRow(page, "1 Datenquellen und Ingestion, Fixed plan").click();
  await expect(page.getByText("Confluence", { exact: true })).toBeVisible();
  await expect(page.getByText("Welche Quellen?")).toBeVisible();
  // After reloading the window the tree stays without the deleted nodes.
  await page.reload();
  await expect(tree(page).getByRole("row")).toHaveCount(3);
});

test("AC-REQ-015-04: at the root Delete is not offered", async ({ page }) => {
  await page.goto(`/plans/${PLAN.planId}`);
  await expect(page.getByRole("heading", { level: 1, name: PLAN.title })).toBeVisible();
  await expect(treeRow(page, ROOT_ROW)).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "Add child", exact: true })).toBeVisible();
  await openNodeMenu(page);
  await expect(deleteAction(page)).toHaveCount(0);
  await expect(page.locator('[data-icon="delete"]')).toHaveCount(0);
  await page.keyboard.press("Escape");
  // A child has it.
  await treeRow(page, "3 Evaluation, No result yet").click();
  await openNodeMenu(page);
  await expect(deleteAction(page)).toBeVisible();
});

test.describe("UI-007.error (DER-28-04)", () => {
  // The browser logs the forced error responses as console errors.
  test.use({ expectedConsoleErrors: [/status of (500|404)/] });

  test("a forced 500 save_failed shows the error banner MSG-002 with its cause; the head stays warning; nothing deleted", async ({
    page,
    project,
  }) => {
    const before = await checksums(project.dir);
    await openDeleteDialog(page, "2 Retrieval, No result yet", "2 Retrieval");
    await page.route(`**/api/plans/${PLAN.planId}/nodes/${ID.n2}`, (route) =>
      route.request().method() === "DELETE"
        ? route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ error: { code: "save_failed", details: { cause: "disk_full" } } }),
          })
        : route.fallback(),
    );

    await confirmButton(page).click();

    const banner = dialog(page).getByRole("alert");
    await expect(banner).toHaveText(
      "Your change was not saved. Cause: The disk is full. Your input is still here; you can try again.",
    );
    await expect(banner.locator("[data-icon]")).toHaveAttribute("data-icon", "error");
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page).locator(".modal-dialog__head > [data-icon]")).toHaveAttribute("data-icon", "warning");
    await expect(dialog(page).locator(".modal-dialog__head")).toHaveAttribute("data-tone", "error");
    await expect(dialog(page).getByRole("heading", { level: 2 })).toHaveText("Delete 2 Retrieval?");
    // Try again is possible.
    await expect(confirmButton(page)).toHaveText("Delete permanently");
    await expect(confirmButton(page)).not.toHaveAttribute("aria-disabled");
    await expect(toast(page)).toHaveCount(0);
    await expectNoAxeViolations(page);
    expect(await checksums(project.dir)).toEqual(before);

    // After the cause is gone, the same dialog deletes.
    await page.unroute(`**/api/plans/${PLAN.planId}/nodes/${ID.n2}`);
    await confirmButton(page).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(toast(page)).toBeVisible();
  });

  test("a 404 (deleted in another window) shows MSG-004 in the dialog", async ({ page }) => {
    await openDeleteDialog(page, "2.3 Reranking, Concept", "2.3 Reranking");
    await page.route(`**/api/plans/${PLAN.planId}/nodes/${ID.reranking}`, (route) =>
      route.request().method() === "DELETE"
        ? route.fulfill({
            status: 404,
            contentType: "application/json",
            body: JSON.stringify({ error: { code: "node_not_found", details: { planId: PLAN.planId, nodeId: ID.reranking } } }),
          })
        : route.fallback(),
    );
    await confirmButton(page).click();
    await expect(dialog(page).getByRole("alert")).toHaveText(
      "This node no longer exists. It was deleted in another window. Your text stays here so you can copy it.",
    );
    await expect(dialog(page).locator(".modal-dialog__head > [data-icon]")).toHaveAttribute("data-icon", "warning");
  });
});
