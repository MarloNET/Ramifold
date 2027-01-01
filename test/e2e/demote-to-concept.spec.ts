import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { areaPaths } from "../../src/server/area/area-paths";
import { loadPlanFromDisk } from "../../src/server/area/plan-loader";
import { buildContext, buildOutline, type ContextPlan } from "../../src/server/context/context-builder";
import { buildTree, latestResultVersion } from "../../src/server/plan/tree-model";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest as test } from "./fixtures";

// Saving a fixed plan as concept again in UI-004 (docs/ux/screens/UI-004-result-editor/screen.md, state success) and
// the status mark "Concept" in UI-003 (tree row: symbol circle-dot only, word in the accessible name and the tooltip;
// section "Result": pill with symbol and word); afterwards the context of the parent no longer holds the node; its
// title, status and description are in the plan outline (#527, TechSpec 2.5, 2.8, 2.16); story #31 (AC-REQ-044-02, DER-31-02), task #92.

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R9P1", title: "Eigenes produktives RAG" };
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R9A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R9A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R9A2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9R9A3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9R9A4",
};
const FIXED_PLAN = "# Embedding-Modell\n\nWir nehmen `BAAI/bge-m3`.\n";

/** Node 2 "Retrieval" with child 2.2 "Embedding-Modell", whose result is a fixed plan. */
async function seedPlan(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: PLAN.title, objective: "Produktives RAG für interne Dokumente planen", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen", objective: "Quellen erfassen", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", objective: "Retrieval planen", position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", objective: "Chunking festlegen", position: "a0" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding-Modell", objective: "Embedding-Modell auswählen", position: "a1" },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9R9V1", nodeId: ID.n22, status: "fixed", content: FIXED_PLAN, createdAt: "2026-11-24T10:00:00.000Z" }],
    chats: [],
  });
}

/** The context text and the plan outline of node 2 built from the saved plan on disk, the way the plan layer passes it (TechSpec 2.8). */
async function contextOfNode2(projectFolder: string): Promise<{ context: string | null; outline: string }> {
  const check = await loadPlanFromDisk(areaPaths(projectFolder), PLAN.planId);
  if (!check?.readable) throw new Error("plan not readable");
  const { plan } = check;
  const objectives = new Map(plan.nodes.map((node) => [node.id, node.objective]));
  const contextPlan: ContextPlan = {
    title: plan.title,
    nodes: buildTree(plan).map((node) => {
      const version = latestResultVersion(plan.results.get(node.id) ?? []);
      return {
        id: node.id,
        parentId: node.parentId,
        number: node.number,
        title: node.title,
        objective: objectives.get(node.id) ?? "",
        result: version === null ? null : { status: version.status, content: version.content },
      };
    }),
  };
  return { context: buildContext(contextPlan, ID.n2), outline: buildOutline(contextPlan.nodes, ID.n2) };
}

/** The `<child>` element of node 2.2 in a context text. */
function childElementOf22(context: string | null): string | undefined {
  return context?.match(/<child number="2\.2" title="Embedding-Modell">[\s\S]*?<\/child>/)?.[0];
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const editResult = (page: Page) => page.getByRole("button", { name: "Edit result", exact: true });
const resultField = (page: Page) => page.getByRole("textbox", { name: "Result (Markdown)" });
const saveAsConcept = (page: Page) => page.getByRole("button", { name: "Save as concept" });
const resultSection = (page: Page) => page.getByRole("region", { name: "Result" });

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

/** Screenshot of a state for the Playwright report (skill ui-verification; local Chromium has no sandbox, CI has). */
async function attachScreenshot(page: Page, state: string) {
  const { width } = page.viewportSize()!;
  await test.info().attach(`${state}@${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
}

/** The status mark "Concept" of node 2.2 in tree row and section "Result"; the node head carries none. */
async function expectConceptMarks(page: Page) {
  const row = treeRow(page, "2.2 Embedding-Modell, Concept");
  await expect(row).toBeVisible();
  // Tree row: only the symbol circle-dot, no visible word.
  await expect(row.locator('.tree-row__status [data-icon="status-concept"]')).toHaveCount(1);
  await expect(row.locator(".tree-row__status")).toHaveText("");
  // Section "Result": pill with symbol and word.
  const pill = resultSection(page).locator(".status-badge");
  await expect(pill).toHaveText("Concept");
  await expect(pill.locator('[data-icon="status-concept"]')).toHaveCount(1);
  // The node head has no status mark.
  await expect(page.locator(".node-header .status-badge, .node-header [data-icon^='status-']")).toHaveCount(0);
}

test.describe("node 2.2 with a fixed plan", () => {
  test.beforeEach(async ({ project }) => {
    await seedPlan(project.dir);
  });

  test("AC-REQ-044-02, UI-004.success (DER-31-02): Save as concept shows Concept at once; the context of node 2 no longer holds 2.2, the outline shows it as concept", async ({
    page,
    project,
  }) => {
    // Before: the context of node 2 carries the fixed plan of its child 2.2.
    expect(childElementOf22((await contextOfNode2(project.dir)).context)).toBe(
      ['<child number="2.2" title="Embedding-Modell">', `<result status="fixed plan">${FIXED_PLAN}</result>`, "</child>"].join("\n"),
    );

    await page.goto(`/plans/${PLAN.planId}`);
    await treeRow(page, "2.2 Embedding-Modell, Fixed plan").click();
    await expect(page.getByRole("heading", { level: 1, name: "2.2 Embedding-Modell" })).toBeVisible();
    await editResult(page).click();
    await expect(resultField(page)).toHaveValue(FIXED_PLAN);

    // Only the save request: the tree takes the status from its answer, without loading the plan again.
    const requests: string[] = [];
    page.on("request", (request) => request.url().includes("/api/") && requests.push(`${request.method()} ${new URL(request.url()).pathname}`));
    await saveAsConcept(page).click();

    const toast = page.locator(".toast").filter({ hasText: "Saved as concept" });
    await expect(toast).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    await expect(resultField(page)).toHaveCount(0);
    await expect(resultSection(page).getByRole("heading", { level: 1, name: "Embedding-Modell" })).toBeVisible();
    await expectConceptMarks(page);
    await expect(treeRow(page, "2.2 Embedding-Modell, Fixed plan")).toHaveCount(0);
    expect(requests).toEqual([`POST /api/plans/${PLAN.planId}/nodes/${ID.n22}/results`]);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-004.success");

    // The word is in the tooltip of the row (only for seeing, `aria-hidden`: the name of the row has it already).
    await treeRow(page, "2.2 Embedding-Modell, Concept").locator(".tree-row__title").hover();
    await expect(page.getByRole("tooltip", { includeHidden: true })).toHaveText("2.2 Embedding-Modell · Concept");

    // After: 2.2 is only in the outline, with title, status and description; its content is in neither text.
    const { context, outline } = await contextOfNode2(project.dir);
    expect(context).not.toContain("Embedding-Modell");
    expect(outline).toContain('<node number="2.2" title="Embedding-Modell" status="concept, not fixed yet">Embedding-Modell auswählen</node>');
    expect(context + outline).not.toContain("BAAI/bge-m3");

    // After loading the plan again the node still shows "Concept".
    await page.reload();
    await treeRow(page, "2.2 Embedding-Modell, Concept").click();
    await expectConceptMarks(page);
  });
});
