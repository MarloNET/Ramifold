import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan, type SeedResult } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest as test } from "./fixtures";

// Backflow note in UI-003 (docs/ux/screens/UI-003-workspace/screen.md "Rückfluss-Hinweis"): an info banner in the
// section "Result" of the parent when a direct child was fixed after the parent's result was last saved; it disappears
// once the parent's result is saved again. TechSpec 2.5 (`computeBackflow`), 2.16 (`Banner` `info`); story #33
// (AC-REQ-046-01 to -05, DER-33-01), task #94. "Monday" is a seeded point in time before the run; the saves in the test
// happen later ("Tuesday") with the real clock of the instance.

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R6P1", title: "Eigenes produktives RAG" };
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R6A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R6A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R6A2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9R6A3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9R6A4",
};
const MONDAY = "2026-11-23T10:00:00.000Z";
const SINGULAR = "Child 2.2 Embedding-Modell was fixed after this result was last saved.";

const result = (id: string, nodeId: string, status: "concept" | "fixed", createdAt = MONDAY): SeedResult => ({
  id,
  nodeId,
  status,
  content: `# Ergebnis\n\nStand ${createdAt}`,
  createdAt,
});

async function seedPlan(projectFolder: string, results: SeedResult[]) {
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
    results,
    chats: [],
  });
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const resultSection = (page: Page) => page.getByRole("region", { name: "Result" });
const backflowBanner = (page: Page) => page.getByRole("status").filter({ hasText: "fixed after this result was last saved" });

/** Selects the node by the start of its row name ("2.2 Embedding-Modell, …") and waits for its heading. */
async function openNode(page: Page, numberAndTitle: string) {
  await tree(page).getByRole("row", { name: new RegExp(`^${numberAndTitle.replace(".", "\\.")},`) }).click();
  await expect(page.getByRole("heading", { level: 1, name: numberAndTitle, exact: true })).toBeVisible();
}

/** "Edit result" on the open node, a new text, then "Save as concept" or "Save as fixed plan"; waits for the toast. */
async function saveResult(page: Page, status: "concept" | "fixed") {
  await page.getByRole("button", { name: "Edit result", exact: true }).click();
  await page.getByRole("textbox", { name: "Result (Markdown)" }).fill(`# Neu\n\nGespeichert als ${status}`);
  const label = status === "fixed" ? "Save as fixed plan" : "Save as concept";
  await page.getByRole("button", { name: label }).click();
  await expect(page.locator(".toast").filter({ hasText: status === "fixed" ? "Saved as fixed plan" : "Saved as concept" })).toBeVisible();
}

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

/** Screenshot of a state for the Playwright report (skill ui-verification). */
async function attachScreenshot(page: Page, state: string) {
  const { width } = page.viewportSize()!;
  await test.info().attach(`${state}@${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
}

test.describe("node 2 with a concept from Monday", () => {
  test.beforeEach(async ({ project }) => {
    await seedPlan(project.dir, [result("01JDQ7Z8M3A6Y2W4X5V7T9R6V2", ID.n2, "concept")]);
  });

  test("AC-REQ-046-01, AC-REQ-046-02, DER-33-01: 2.2 fixed → 2 shows the info banner; saving 2 again removes it", async ({ page }) => {
    await page.goto(`/plans/${PLAN.planId}`);
    await openNode(page, "2.2 Embedding-Modell");
    await saveResult(page, "fixed");

    // AC-REQ-046-01: opening 2 shows the backflow note with "2.2 Embedding-Modell".
    await openNode(page, "2 Retrieval");
    const banner = backflowBanner(page);
    await expect(banner).toHaveText(SINGULAR);
    // DER-33-01: info banner (role status, symbol info) in the section "Result", above its head.
    await expect(banner).toHaveAttribute("data-variant", "info");
    await expect(banner.locator('[data-icon="info"]')).toHaveCount(1);
    await expect(resultSection(page).getByRole("status")).toHaveText(SINGULAR);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.default-backflow");
    // Below 1024 px the result, with its banner, is a drawer opened with "Result" in the node header (TechSpec 2.19).
    await page.setViewportSize({ width: 1000, height: 800 });
    await page.getByRole("button", { name: /^Result, / }).click();
    await expect(page.getByRole("dialog", { name: "Result" }).getByRole("status")).toHaveText(SINGULAR);
    await attachScreenshot(page, "UI-003.default-backflow");
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 1280, height: 800 });

    // Still there after loading the window again (computed on every load).
    await page.reload();
    await openNode(page, "2 Retrieval");
    await expect(backflowBanner(page)).toHaveText(SINGULAR);

    // AC-REQ-046-02: saving the result of 2 again removes the note, also after loading again.
    await saveResult(page, "concept");
    await expect(backflowBanner(page)).toHaveCount(0);
    await page.reload();
    await openNode(page, "2 Retrieval");
    await expect(resultSection(page).getByText("Gespeichert als concept")).toBeVisible();
    await expect(backflowBanner(page)).toHaveCount(0);
  });

  test("AC-REQ-046-05: 2.2 saved only as concept → 2 shows no backflow note", async ({ page }) => {
    await page.goto(`/plans/${PLAN.planId}`);
    await openNode(page, "2.2 Embedding-Modell");
    await saveResult(page, "concept");
    await openNode(page, "2 Retrieval");
    await expect(resultSection(page).getByText(`Stand ${MONDAY}`)).toBeVisible();
    await expect(backflowBanner(page)).toHaveCount(0);
  });
});

test.describe("node 2 with result status open", () => {
  test.beforeEach(async ({ project }) => {
    await seedPlan(project.dir, []);
  });

  test("AC-REQ-046-03: 2.2 fixed → 2 (No result yet) shows no backflow note", async ({ page }) => {
    await page.goto(`/plans/${PLAN.planId}`);
    await openNode(page, "2.2 Embedding-Modell");
    await saveResult(page, "fixed");
    await openNode(page, "2 Retrieval");
    await expect(resultSection(page).getByText("No result yet.")).toBeVisible();
    await expect(backflowBanner(page)).toHaveCount(0);
  });
});

test.describe("root and node 2 with results from Monday", () => {
  test.beforeEach(async ({ project }) => {
    await seedPlan(project.dir, [
      result("01JDQ7Z8M3A6Y2W4X5V7T9R6V0", ID.root, "concept"),
      result("01JDQ7Z8M3A6Y2W4X5V7T9R6V2", ID.n2, "fixed"),
    ]);
  });

  test("AC-REQ-046-04: 2.2 fixed → only the direct parent 2 shows the note, the root none", async ({ page }) => {
    await page.goto(`/plans/${PLAN.planId}`);
    await openNode(page, "2.2 Embedding-Modell");
    await saveResult(page, "fixed");

    await tree(page).getByRole("row", { name: new RegExp(`^${PLAN.title},`) }).click();
    await expect(page.getByRole("heading", { level: 1, name: PLAN.title, exact: true })).toBeVisible();
    await expect(resultSection(page).getByText(`Stand ${MONDAY}`)).toBeVisible();
    await expect(backflowBanner(page)).toHaveCount(0);

    await openNode(page, "2 Retrieval");
    await expect(backflowBanner(page)).toHaveText(SINGULAR);
  });
});

test.describe("node 2 with a concept from Monday and two children fixed later", () => {
  test.beforeEach(async ({ project }) => {
    await seedPlan(project.dir, [
      result("01JDQ7Z8M3A6Y2W4X5V7T9R6V2", ID.n2, "concept"),
      result("01JDQ7Z8M3A6Y2W4X5V7T9R6V4", ID.n22, "fixed", "2026-11-24T10:00:00.000Z"),
      result("01JDQ7Z8M3A6Y2W4X5V7T9R6V3", ID.n21, "fixed", "2026-11-25T10:00:00.000Z"),
    ]);
  });

  test("DER-33-01: the plural text names the children in tree order", async ({ page }) => {
    await page.goto(`/plans/${PLAN.planId}`);
    await openNode(page, "2 Retrieval");
    const banner = backflowBanner(page);
    await expect(banner).toHaveText("Children 2.1 Chunking, 2.2 Embedding-Modell were fixed after this result was last saved.");
    await expect(banner.locator('[data-icon="info"]')).toHaveCount(1);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.default-backflow-plural");
  });
});
