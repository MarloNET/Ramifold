import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { startRamifold } from "../helpers/ramifold-process";
import { expect, expectNoAxeViolations as expectNoAxeViolationsWithMenu, nodeMenuItem, openNodeMenu, ramifoldTest as test } from "./fixtures";

// Node actions "Move up" / "Move down" of UI-003 (docs/ux/screens/UI-003-workspace/screen.md, states disabled and
// success); TechSpec 2.4, 2.16; story #27 (AC-REQ-014-01 to -03, DER-27-01, DER-27-02), task #85. Since Design 0.5 they
// are entries of the ⋯ menu "More actions" (TechSpec 2.19 "Knotenkopf", DER-353-01, task #354).

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R7P1", title: "Eigenes produktives RAG" };
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R7A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R7A1",
  n11: "01JDQ7Z8M3A6Y2W4X5V7T9R7A2",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R7A3",
  chunking: "01JDQ7Z8M3A6Y2W4X5V7T9R7A4",
  embedding: "01JDQ7Z8M3A6Y2W4X5V7T9R7A5",
  reranking: "01JDQ7Z8M3A6Y2W4X5V7T9R7A6",
};
const ROOT_ROW = `${PLAN.title}, No result yet`;

/** Node 2 "Retrieval" with Chunking (2.1), Embedding-Modell (2.2), Reranking (2.3); Reranking has a result and a chat. */
async function seedPlan(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: PLAN.title, position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: ID.n11, parentId: ID.n1, title: "Quellen", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.chunking, parentId: ID.n2, title: "Chunking", position: "a0" },
      { id: ID.embedding, parentId: ID.n2, title: "Embedding-Modell", position: "a1" },
      { id: ID.reranking, parentId: ID.n2, title: "Reranking", position: "a2" },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R7F1", nodeId: ID.reranking, status: "concept", content: "Cross-Encoder", createdAt: "2026-11-04T10:00:00.000Z" },
    ],
    chats: [
      {
        id: "01JDQ7Z8M3A6Y2W4X5V7T9R7G1",
        nodeId: ID.reranking,
        createdAt: "2026-11-04T09:00:00.000Z",
        events: [
          { t: "planner_message", id: "01JDQ7Z8M3A6Y2W4X5V7T9R7G2", text: "Welches Modell passt?", at: "2026-11-04T09:00:00.000Z" },
          { t: "planner_status", id: "01JDQ7Z8M3A6Y2W4X5V7T9R7G2", status: "sent", at: "2026-11-04T09:00:00.500Z" },
          { t: "ai_start", id: "01JDQ7Z8M3A6Y2W4X5V7T9R7G3", replyTo: "01JDQ7Z8M3A6Y2W4X5V7T9R7G2", sessionRebuilt: false, at: "2026-11-04T09:00:01.000Z" },
          { t: "ai_text", id: "01JDQ7Z8M3A6Y2W4X5V7T9R7G3", text: "Ein Cross-Encoder." },
          { t: "ai_end", id: "01JDQ7Z8M3A6Y2W4X5V7T9R7G3", status: "complete", at: "2026-11-04T09:00:02.000Z" },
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
const moveUp = (page: Page) => nodeMenuItem(page, "Move up");
const moveDown = (page: Page) => nodeMenuItem(page, "Move down");
const moreActions = (page: Page) => page.getByRole("button", { name: "More actions", exact: true });
const moveStatus = (page: Page, position: number) => page.getByRole("status").filter({ hasText: `Moved to position ${position}` });

/** Opens the plan and the node with the given row name; waits for its header. */
async function openNode(page: Page, row: string, heading: string) {
  await page.goto(`/plans/${PLAN.planId}`);
  await treeRow(page, row).click();
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
}

async function rowNames(page: Page) {
  return tree(page).getByRole("row").evaluateAll((elements) => elements.map((e) => e.getAttribute("aria-label")));
}

/** Counts the move requests of the page. */
function countMoveRequests(page: Page): () => number {
  let count = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && new URL(request.url()).pathname.endsWith("/move")) count++;
  });
  return () => count;
}

/** Closes the tooltip of the focused button with Esc (TechSpec 2.16) and runs axe. */
async function expectNoAxeViolations(page: Page) {
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip", { includeHidden: true })).toHaveCount(0);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

test("UI-003 action Move up / Move down (DER-27-01, DER-353-01): entries of the ⋯ menu with their symbols; disabled at the root", async ({ page }) => {
  await openNode(page, "2.2 Embedding-Modell, No result yet", "2.2 Embedding-Modell");

  const menu = await openNodeMenu(page);
  await expect(menu.getByRole("menuitem")).toHaveText(["Rename", "Edit objective", "Move up", "Move down", "Delete node …"]);
  await expect(moveUp(page).locator('[data-icon="move-up"]')).toHaveCount(1);
  await expect(moveDown(page).locator('[data-icon="move-down"]')).toHaveCount(1);
  await expect(moveUp(page)).not.toHaveAttribute("aria-disabled");
  await expect(moveDown(page)).not.toHaveAttribute("aria-disabled");
  await expectNoAxeViolationsWithMenu(page);
  await page.keyboard.press("Escape");

  await treeRow(page, ROOT_ROW).click();
  await expect(page.getByRole("heading", { level: 1, name: PLAN.title })).toBeVisible();
  await openNodeMenu(page);
  await expect(moveUp(page)).toHaveAttribute("aria-disabled", "true");
  await expect(moveDown(page)).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Add child", exact: true })).toBeVisible();
});

test("UI-003.disabled (DER-27-01, DER-353-01): Move up at the first and Move down at the last child are disabled entries without effect", async ({
  page,
  project,
}) => {
  const requests = countMoveRequests(page);
  const before = await checksums(project.dir);
  await openNode(page, "2.1 Chunking, No result yet", "2.1 Chunking");

  await moreActions(page).focus();
  await page.keyboard.press("Enter");
  await expect(moveUp(page)).toHaveAttribute("aria-disabled", "true");
  await expect(moveDown(page)).not.toHaveAttribute("aria-disabled");
  // The arrow keys skip it; a forced click does nothing.
  await expect(nodeMenuItem(page, "Rename")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(moveDown(page)).toBeFocused();
  await moveUp(page).click({ force: true });
  await expectNoAxeViolationsWithMenu(page);
  await page.keyboard.press("Escape");

  await treeRow(page, "2.3 Reranking, Concept").click();
  await expect(page.getByRole("heading", { level: 1, name: "2.3 Reranking" })).toBeVisible();
  await openNodeMenu(page);
  await expect(moveDown(page)).toHaveAttribute("aria-disabled", "true");
  await expect(moveUp(page)).not.toHaveAttribute("aria-disabled");
  await moveDown(page).click({ force: true });
  await page.keyboard.press("Escape");

  // An only child: both disabled.
  await treeRow(page, "1.1 Quellen, No result yet").click();
  await expect(page.getByRole("heading", { level: 1, name: "1.1 Quellen" })).toBeVisible();
  await openNodeMenu(page);
  await expect(moveUp(page)).toHaveAttribute("aria-disabled", "true");
  await expect(moveDown(page)).toHaveAttribute("aria-disabled", "true");

  await page.waitForTimeout(300);
  expect(requests()).toBe(0);
  await expect(moveStatus(page, 1)).toHaveCount(0);
  expect(await checksums(project.dir)).toEqual(before);
});

test("AC-REQ-014-01, UI-003.success (DER-27-02, DER-353-01): Reranking to the first place; numbers anew, focus on More actions, status Moved to position <n>", async ({
  page,
}) => {
  await openNode(page, "2.3 Reranking, Concept", "2.3 Reranking");

  await openNodeMenu(page);
  await moveUp(page).click();
  await expect(page.getByRole("heading", { level: 1, name: "2.2 Reranking" })).toBeVisible();
  await expect(moveStatus(page, 2)).toBeVisible();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(moreActions(page)).toBeFocused();
  await expect(treeRow(page, "2.2 Reranking, Concept")).toHaveAttribute("aria-selected", "true");
  await expectNoAxeViolations(page);

  // Again with the keyboard: the focus is on More actions.
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(moveUp(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "2.1 Reranking" })).toBeVisible();
  await expect(moveStatus(page, 1)).toBeVisible();
  await expect(moreActions(page)).toBeFocused();
  // Now the first child: Move up is disabled (UI-003.disabled).
  await openNodeMenu(page);
  await expect(moveUp(page)).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Escape");
  // The toast has no symbol other than its close "x" (DESIGN.md "Bewusst ohne Symbol").
  for (const toast of await page.locator(".toast").all()) await expect(toast.locator("[data-icon]")).toHaveCount(1);

  expect(await rowNames(page)).toEqual([
    ROOT_ROW,
    "1 Datenquellen und Ingestion, No result yet",
    "1.1 Quellen, No result yet",
    "2 Retrieval, No result yet",
    "2.1 Reranking, Concept",
    "2.2 Chunking, No result yet",
    "2.3 Embedding-Modell, No result yet",
  ]);
  await expect(treeRow(page, "2.1 Reranking, Concept")).toHaveAttribute("aria-selected", "true");
  // The node shows its previous result and chat.
  await expect(page.getByText("Cross-Encoder", { exact: true })).toBeVisible();
  await expect(page.getByText("Welches Modell passt?")).toBeVisible();
  await expect(page.getByText("Ein Cross-Encoder.")).toBeVisible();
  await expectNoAxeViolations(page);

  // The other nodes kept theirs as well.
  await treeRow(page, "2.2 Chunking, No result yet").click();
  await expect(page.getByRole("heading", { level: 1, name: "2.2 Chunking" })).toBeVisible();
  await expect(page.getByText("No result yet.")).toBeVisible();
  await expect(page.getByText("No messages yet.")).toBeVisible();
});

test("Move down swaps with the next sibling: status Moved to position 2, focus on More actions", async ({ page }) => {
  await openNode(page, "2.1 Chunking, No result yet", "2.1 Chunking");
  await openNodeMenu(page);
  await moveDown(page).click();
  await expect(page.getByRole("heading", { level: 1, name: "2.2 Chunking" })).toBeVisible();
  await expect(moveStatus(page, 2)).toBeVisible();
  await expect(moreActions(page)).toBeFocused();
  await expect(treeRow(page, "2.1 Embedding-Modell, No result yet")).toBeVisible();
});

test("AC-REQ-014-02: moving 1.1 under node 2 is not offered; the tree stays unchanged", async ({ page, project }) => {
  const before = await checksums(project.dir);
  const requests = countMoveRequests(page);
  await openNode(page, "1.1 Quellen, No result yet", "1.1 Quellen");
  const rowsBefore = await rowNames(page);

  // The node actions are only Rename, Edit objective, Move up, Move down and Delete node …; both moves stay among the
  // siblings and are disabled for the only child. The tree offers no dragging.
  const menu = await openNodeMenu(page);
  await expect(menu.getByRole("menuitem")).toHaveText(["Rename", "Edit objective", "Move up", "Move down", "Delete node …"]);
  await expect(moveUp(page)).toHaveAttribute("aria-disabled", "true");
  await expect(moveDown(page)).toHaveAttribute("aria-disabled", "true");
  await moveDown(page).click({ force: true });
  await page.keyboard.press("Escape");
  await expect(tree(page).locator('[draggable="true"]')).toHaveCount(0);
  await treeRow(page, "1.1 Quellen, No result yet").dragTo(treeRow(page, "2 Retrieval, No result yet"));

  await page.waitForTimeout(300);
  expect(await rowNames(page)).toEqual(rowsBefore);
  expect(requests()).toBe(0);
  expect(await checksums(project.dir)).toEqual(before);
});

test("AC-REQ-014-03: after a restart the new order is kept", async ({ page, project, ramifold }) => {
  await openNode(page, "2.3 Reranking, Concept", "2.3 Reranking");
  await openNodeMenu(page);
  await moveUp(page).click();
  await expect(moveStatus(page, 2)).toBeVisible();
  await openNodeMenu(page);
  await moveUp(page).click();
  await expect(page.getByRole("heading", { level: 1, name: "2.1 Reranking" })).toBeVisible();

  // Leave the page first so that the event stream of the stopped instance does not break off in the browser.
  await page.goto("about:blank");
  await ramifold.stop();
  const restarted = await startRamifold({ folder: project.dir });
  try {
    await page.goto(restarted.url);
    await page.getByRole("link", { name: PLAN.title }).click();
    await expect(tree(page).getByRole("row")).toHaveCount(7);
    expect((await rowNames(page)).slice(4)).toEqual(["2.1 Reranking, Concept", "2.2 Chunking, No result yet", "2.3 Embedding-Modell, No result yet"]);
  } finally {
    await page.goto("about:blank");
    await restarted.stop();
  }
});
