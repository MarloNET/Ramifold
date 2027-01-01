import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest as test } from "./fixtures";

// "Save as fixed plan" in UI-004 (docs/ux/screens/UI-004-result-editor/screen.md, state success) and the status mark
// "Fixed plan" in UI-003 (tree row: symbol only, word in the accessible name and the tooltip; section "Result": pill
// with symbol and word; no mark in the node head); TechSpec 2.5, 2.16; story #31 (AC-REQ-043-01, AC-REQ-044-01,
// DER-31-01), task #91.

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R8P1", title: "Eigenes produktives RAG" };
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R8A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R8A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R8A2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9R8A3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9R8A4",
};
const CONCEPT = "# Embedding-Modell\n\nWir nehmen `BAAI/bge-m3`.\n";

/** Node 2.2 "Embedding-Modell" with a result of the given status. */
async function seedPlan(projectFolder: string, status: "concept" | "fixed") {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: PLAN.title, position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", position: "a0" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding-Modell", position: "a1" },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9R8V1", nodeId: ID.n22, status, content: CONCEPT, createdAt: "2026-11-24T10:00:00.000Z" }],
    chats: [],
  });
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const editResult = (page: Page) => page.getByRole("button", { name: "Edit result", exact: true });
const resultField = (page: Page) => page.getByRole("textbox", { name: "Result (Markdown)" });
const saveAsFixedPlan = (page: Page) => page.getByRole("button", { name: "Save as fixed plan" });
const resultSection = (page: Page) => page.getByRole("region", { name: "Result" });
const resultsDir = (projectFolder: string) => path.join(projectFolder, ".ramifold", "plans", PLAN.planId, "results", ID.n22);

async function openNode22(page: Page, status: string) {
  await page.goto(`/plans/${PLAN.planId}`);
  await treeRow(page, `2.2 Embedding-Modell, ${status}`).click();
  await expect(page.getByRole("heading", { level: 1, name: "2.2 Embedding-Modell" })).toBeVisible();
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

/** The status mark "Fixed plan" of node 2.2 in tree row and section "Result"; the node head carries none. */
async function expectFixedPlanMarks(page: Page) {
  const row = treeRow(page, "2.2 Embedding-Modell, Fixed plan");
  await expect(row).toBeVisible();
  // Tree row: only the symbol circle-check, no visible word.
  await expect(row.locator('.tree-row__status [data-icon="status-fixed"]')).toHaveCount(1);
  await expect(row.locator(".tree-row__status")).toHaveText("");
  // Section "Result": pill with symbol and word.
  const pill = resultSection(page).locator(".status-badge");
  await expect(pill).toHaveText("Fixed plan");
  await expect(pill.locator('[data-icon="status-fixed"]')).toHaveCount(1);
  // The node head has no status mark.
  await expect(page.locator(".node-header .status-badge, .node-header [data-icon^='status-']")).toHaveCount(0);
}

test.describe("node 2.2 with a concept", () => {
  test.beforeEach(async ({ project }) => {
    await seedPlan(project.dir, "concept");
  });

  test("AC-REQ-043-01, UI-004.success (DER-31-01): Save as fixed plan saves without a dialog; toast; tree row and section show Fixed plan", async ({
    page,
    project,
  }) => {
    await openNode22(page, "Concept");
    await editResult(page).click();
    await expect(resultField(page)).toHaveValue(CONCEPT);

    // Only the save request: the tree takes the status from its answer, without loading the plan again.
    const requests: string[] = [];
    page.on("request", (request) => request.url().includes("/api/") && requests.push(`${request.method()} ${new URL(request.url()).pathname}`));
    await saveAsFixedPlan(page).click();

    // No confirmation dialog (A-UX-02); the editor closes, the toast without symbol shows.
    const toast = page.locator(".toast").filter({ hasText: "Saved as fixed plan" });
    await expect(toast).toBeVisible();
    await expect(toast.locator("[data-icon]")).toHaveCount(1); // only the close "x"
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await expect(resultField(page)).toHaveCount(0);
    await expect(resultSection(page).getByRole("heading", { level: 1, name: "Embedding-Modell" })).toBeVisible();
    await expectFixedPlanMarks(page);
    await expect(editResult(page)).toBeFocused();
    expect(requests).toEqual([`POST /api/plans/${PLAN.planId}/nodes/${ID.n22}/results`]);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-004.success");

    // The word is in the tooltip of the row (only for seeing, `aria-hidden`: the name of the row has it already).
    await treeRow(page, "2.2 Embedding-Modell, Fixed plan").locator(".tree-row__title").hover();
    await expect(page.getByRole("tooltip", { includeHidden: true })).toHaveText("2.2 Embedding-Modell · Fixed plan");

    // A further version file with the unchanged text and status fixed; the concept version stays.
    const files = await fsp.readdir(resultsDir(project.dir));
    expect(files).toHaveLength(2);
    const versions = await Promise.all(files.map(async (f) => JSON.parse(await fsp.readFile(path.join(resultsDir(project.dir), f), "utf8"))));
    expect(versions.map((v) => v.status).sort()).toEqual(["concept", "fixed"]);
    expect(versions.find((v) => v.status === "fixed")).toMatchObject({ nodeId: ID.n22, content: CONCEPT });

    // After loading the plan again the node still shows "Fixed plan".
    await page.reload();
    await treeRow(page, "2.2 Embedding-Modell, Fixed plan").click();
    await expectFixedPlanMarks(page);
  });
});

test.describe("node 2.2 with a fixed plan", () => {
  test.beforeEach(async ({ project }) => {
    await seedPlan(project.dir, "fixed");
  });

  test("AC-REQ-044-01: a changed text saved as fixed plan shows the new text with status Fixed plan", async ({ page, project }) => {
    await openNode22(page, "Fixed plan");
    await expectFixedPlanMarks(page);
    await editResult(page).click();
    await resultField(page).fill("# Embedding-Modell\n\nWir nehmen `intfloat/multilingual-e5-large`.");
    await saveAsFixedPlan(page).click();

    await expect(page.locator(".toast").filter({ hasText: "Saved as fixed plan" })).toBeVisible();
    await expect(resultSection(page).locator("code")).toHaveText("intfloat/multilingual-e5-large");
    await expect(resultSection(page).getByText("BAAI/bge-m3")).toHaveCount(0);
    await expectFixedPlanMarks(page);
    await expectNoAxeViolations(page);
    expect(await fsp.readdir(resultsDir(project.dir))).toHaveLength(2);
  });
});
