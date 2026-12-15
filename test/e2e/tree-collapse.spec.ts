import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { startRamifold } from "../helpers/ramifold-process";
import { expect, ramifoldTest as test } from "./fixtures";

// Collapsing and expanding subtrees in UI-003 (Story #21, task #77): arrow and ←/→, `aria-expanded`, "+n" in the row
// and in its accessible name; the state lives only in the window (REQ-009). docs/ux/screens/UI-003-workspace/screen.md
// "Baumzeile"; TechSpec 2.4 "Ein-/Ausklappen", 2.16 "Baumzeile".

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R4P1", title: "Eigenes produktives RAG" };
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R4A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R4A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R4A2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9R4A3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9R4A4",
  n221: "01JDQ7Z8M3A6Y2W4X5V7T9R4A5",
  n23: "01JDQ7Z8M3A6Y2W4X5V7T9R4A6",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9R4A7",
};

const ROOT = `${PLAN.title}, No result yet`;
const N2 = "2 Retrieval, Concept";
const N21 = "2.1 Chunking, No result yet";
const N22 = "2.2 Embedding-Modell, Concept";
const N221 = "2.2.1 Quantisierung, No result yet";
const N23 = "2.3 Reranking, No result yet";
const N3 = "3 Evaluation, No result yet";

/** Node 2 with three children and one grandchild (AC-REQ-009-01); 2.2 is "Embedding-Modell, Concept" (DER-21-02). */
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
      { id: ID.n221, parentId: ID.n22, title: "Quantisierung", position: "a0" },
      { id: ID.n23, parentId: ID.n2, title: "Reranking", position: "a2" },
      { id: ID.n3, parentId: ID.root, title: "Evaluation", position: "a2" },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R4V1", nodeId: ID.n2, status: "concept", content: "Hybride Suche", createdAt: "2026-11-04T10:00:00.000Z" },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R4V2", nodeId: ID.n22, status: "concept", content: "e5-large", createdAt: "2026-11-04T11:00:00.000Z" },
    ],
  });
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });

async function rowNames(page: Page) {
  return tree(page)
    .getByRole("row")
    .evaluateAll((elements) => elements.map((e) => e.getAttribute("aria-label")));
}

async function expectNoAxeViolations(page: Page) {
  // The h1 of UI-003 is the node header (NodeHeader), which comes with task #78.
  const axe = await new AxeBuilder({ page }).disableRules(["page-has-heading-one"]).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

async function openPlan(page: Page) {
  await page.goto("/");
  await page.getByRole("link", { name: PLAN.title }).click();
  await expect(treeRow(page, ROOT)).toBeVisible();
  await expect(tree(page).getByRole("row")).toHaveCount(8);
}

test.beforeEach(async ({ project }) => {
  await seedPlan(project.dir);
});

test("AC-REQ-009-01: collapsing node 2 hides 2.1, 2.2, 2.3 and the grandchild; node 2 shows 4 hidden descendants", async ({
  page,
}) => {
  await openPlan(page);
  await treeRow(page, N2).getByRole("button", { name: `Collapse ${N2}` }).click();

  const collapsed = treeRow(page, `${N2}, +4`);
  await expect(collapsed).toHaveAttribute("aria-expanded", "false");
  await expect(collapsed.locator(".tree-row__hidden")).toHaveText("+4");
  for (const name of [N21, N22, N221, N23]) await expect(treeRow(page, name)).toHaveCount(0);
  expect(await rowNames(page)).toEqual([ROOT, "1 Datenquellen und Ingestion, No result yet", `${N2}, +4`, N3]);
});

test("AC-REQ-009-02: expanding the collapsed node 2 shows its children again", async ({ page }) => {
  await openPlan(page);
  await treeRow(page, N2).getByRole("button", { name: `Collapse ${N2}` }).click();
  await treeRow(page, `${N2}, +4`).getByRole("button", { name: `Expand ${N2}, +4` }).click();

  await expect(treeRow(page, N2)).toHaveAttribute("aria-expanded", "true");
  await expect(treeRow(page, N2).locator(".tree-row__hidden")).toHaveCount(0);
  for (const name of [N21, N22, N221, N23]) await expect(treeRow(page, name)).toBeVisible();
  await expect(tree(page).getByRole("row")).toHaveCount(8);
});

test("AC-REQ-009-03: after a restart all nodes are expanded and collapsing changed no file in the Ramifold area", async ({
  page,
  project,
  ramifold,
}) => {
  const area = path.join(project.dir, ".ramifold");
  await openPlan(page);
  const before = await checksums(area);

  await treeRow(page, N22).getByRole("button", { name: `Collapse ${N22}` }).click();
  await treeRow(page, N2).getByRole("button", { name: `Collapse ${N2}` }).click();
  await expect(treeRow(page, `${N2}, +4`)).toHaveAttribute("aria-expanded", "false");
  // Give a (wrong) write the time to reach the disk before comparing.
  await page.waitForTimeout(500);
  expect(await checksums(area)).toEqual(before);

  // Leave the page first so that the event stream of the stopped instance does not break off in the browser.
  await page.goto("about:blank");
  await ramifold.stop();
  const restarted = await startRamifold({ folder: project.dir });
  try {
    await page.goto(restarted.url);
    await page.getByRole("link", { name: PLAN.title }).click();
    await expect(tree(page).getByRole("row")).toHaveCount(8);
    expect(await rowNames(page)).toEqual([ROOT, "1 Datenquellen und Ingestion, No result yet", N2, N21, N22, N221, N23, N3]);
    for (const name of [ROOT, N2, N22]) await expect(treeRow(page, name)).toHaveAttribute("aria-expanded", "true");
    // Only the instance lock of the new instance differs (written by the restart, not by collapsing).
    const { "local/instance.lock": lockBefore, ...restBefore } = before;
    const { "local/instance.lock": lockAfter, ...restAfter } = await checksums(area);
    expect(lockBefore && lockAfter).toBeTruthy();
    expect(restAfter).toEqual(restBefore);
  } finally {
    await page.goto("about:blank");
    await restarted.stop();
  }
});

test("DER-21-01 (UI-003 action collapse/expand): arrow and ←/→ toggle aria-expanded; the arrow only at nodes with children", async ({
  page,
}) => {
  await openPlan(page);
  const rows = tree(page).getByRole("row");

  // Arrow only at nodes with children (root, 2, 2.2); a node without children has no aria-expanded.
  const arrows = await rows.evaluateAll((elements) =>
    elements.map((e) => e.querySelectorAll('[data-icon="expand"], [data-icon="collapse"]').length),
  );
  expect(arrows).toEqual([1, 0, 1, 0, 1, 0, 0, 0]);
  await expect(treeRow(page, N21)).not.toHaveAttribute("aria-expanded");

  // Arrow by pointer: collapse, then expand.
  const n22 = treeRow(page, N22);
  await expect(n22).toHaveAttribute("aria-expanded", "true");
  await n22.getByRole("button", { name: `Collapse ${N22}` }).click();
  await expect(treeRow(page, `${N22}, +1`)).toHaveAttribute("aria-expanded", "false");
  await expect(treeRow(page, `${N22}, +1`).locator('[data-icon="expand"]')).toHaveCount(1);
  await expect(treeRow(page, N221)).toHaveCount(0);
  await expectNoAxeViolations(page);
  await treeRow(page, `${N22}, +1`).getByRole("button", { name: `Expand ${N22}, +1` }).click();
  await expect(n22).toHaveAttribute("aria-expanded", "true");
  await expect(n22.locator('[data-icon="collapse"]')).toHaveCount(1);
  await expect(treeRow(page, N221)).toBeVisible();

  // Keyboard: ← collapses, → expands the focused row. The pointer rests in the node area, away from the tree.
  await page.mouse.move(900, 600);
  await treeRow(page, N2).focus();
  await expect(treeRow(page, N2)).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  const collapsed = treeRow(page, `${N2}, +4`);
  await expect(collapsed).toHaveAttribute("aria-expanded", "false");
  await expect(collapsed).toBeFocused();
  await expect(rows).toHaveCount(4);
  await expectNoAxeViolations(page);
  await page.keyboard.press("ArrowRight");
  await expect(treeRow(page, N2)).toHaveAttribute("aria-expanded", "true");
  await expect(treeRow(page, N2)).toBeFocused();
  await expect(rows).toHaveCount(8);

  // ←/→ on a node without children changes nothing.
  await page.keyboard.press("End");
  await expect(treeRow(page, N3)).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(treeRow(page, ROOT)).toBeFocused();
  await expect(treeRow(page, ROOT)).toHaveAttribute("aria-expanded", "true");
  await expect(rows).toHaveCount(8);
  await expectNoAxeViolations(page);
});

test("DER-21-02 (UI-003 tree row): a collapsed node shows +n next to the status mark, the name ends on ', +n'", async ({
  page,
}) => {
  await openPlan(page);
  await treeRow(page, N22).getByRole("button", { name: `Collapse ${N22}` }).click();

  // "<number> <title>, <status word>, +n" in this order; n counts all hidden descendants.
  const n22 = treeRow(page, "2.2 Embedding-Modell, Concept, +1");
  await expect(n22).toBeVisible();
  const plus = n22.locator(".tree-row__hidden");
  await expect(plus).toHaveText("+1");
  await expect(plus).toHaveAttribute("aria-hidden", "true");
  // Directly before the status mark (mockup: title, "+n", status), in tree-muted.
  const order = await n22.evaluate((row) =>
    [...row.querySelectorAll(".tree-row__title, .tree-row__hidden, .tree-row__status")].map((e) => e.className),
  );
  expect(order).toEqual(["tree-row__title", "tree-row__hidden", "tree-row__status"]);
  await expect(plus).toHaveCSS("color", "rgb(74, 85, 97)");

  // n = all hidden descendants: collapsing node 2 hides 2.1, 2.2, 2.2.1 and 2.3, also with 2.2 collapsed.
  await treeRow(page, N2).getByRole("button", { name: `Collapse ${N2}` }).click();
  await expect(treeRow(page, `${N2}, +4`).locator(".tree-row__hidden")).toHaveText("+4");
  // The root: "<title>, <status word>, +n" without number.
  await treeRow(page, ROOT).getByRole("button", { name: `Collapse ${ROOT}` }).click();
  await expect(treeRow(page, `${ROOT}, +7`)).toBeVisible();
  await expect(tree(page).getByRole("row")).toHaveCount(1);
  // The tooltip has no "+n" (TechSpec 2.16): the status word, with the full title before it when the title is cut off
  // in the 260 px tree area (TechSpec 2.19).
  await tree(page).focus();
  await expect(page.getByRole("tooltip", { includeHidden: true })).toHaveText(/^(Eigenes produktives RAG · )?No result yet$/);
  await expectNoAxeViolations(page);

  // Expanded rows have no "+n".
  await treeRow(page, `${ROOT}, +7`).getByRole("button", { name: `Expand ${ROOT}, +7` }).click();
  await expect(treeRow(page, ROOT).locator(".tree-row__hidden")).toHaveCount(0);
  await expect(treeRow(page, `${N2}, +4`)).toBeVisible();
});

test.describe("UI-003 collapse with a German browser language (REQ-068)", () => {
  test.use({ locale: "de-DE" });

  test("+n and the arrow names stay English", async ({ page }) => {
    await openPlan(page);
    await treeRow(page, N2).getByRole("button", { name: `Collapse ${N2}` }).click();
    const arrow = treeRow(page, `${N2}, +4`).getByRole("button");
    await expect(arrow).toHaveAccessibleName(`Expand ${N2}, +4`);
    await expect(tree(page).getByRole("button", { name: /Reduzieren|Erweitern/ })).toHaveCount(0);
  });
});
