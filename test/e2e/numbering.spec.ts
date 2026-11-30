import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest as test } from "./fixtures";

// Numbering by position (REQ-008) in the tree row and the node header of UI-003; TechSpec 2.4 "Baumregeln" (TreeModel);
// story #22 (AC-REQ-008-01, AC-REQ-008-02), task #79.

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9N8P1", title: "Eigenes produktives RAG" };
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9N8A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9N8A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9N8A2",
  chunking: "01JDQ7Z8M3A6Y2W4X5V7T9N8A3",
  embedding: "01JDQ7Z8M3A6Y2W4X5V7T9N8A4",
  reranking: "01JDQ7Z8M3A6Y2W4X5V7T9N8A5",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9N8A6",
};

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const rows = (page: Page) => tree(page).getByRole("row");
const heading = (page: Page) => page.getByRole("heading", { level: 1 });

/** Number and title of each tree row in tree order; null for a row without number. */
async function rowNumbers(page: Page) {
  return rows(page).evaluateAll((elements) =>
    elements.map((row) => [
      row.querySelector(".tree-row__number")?.textContent ?? null,
      row.querySelector(".tree-row__title")?.textContent ?? null,
    ]),
  );
}

/** Opens the node of the tree row with the title and returns number and title of the node header. */
async function headerOf(page: Page, title: string) {
  await rows(page).filter({ has: page.locator(".tree-row__title", { hasText: title }) }).click();
  await expect(heading(page)).toContainText(title);
  return [await heading(page).locator(".node-header__number").allTextContents(), await heading(page).textContent()];
}

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

test("AC-REQ-008-01: the plan of the example in REQ-008 shows the numbers 1, 2, 2.1, 2.2, 2.3 in tree row and node header; the root has no number", async ({
  page,
  project,
}) => {
  await writeSeedArea(project.dir);
  // The files are written in another order than the tree order: the number comes from the position only.
  await writeSeedPlan(project.dir, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: PLAN.title, position: "a0" },
      { id: ID.reranking, parentId: ID.n2, title: "Reranking", position: "a2" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.embedding, parentId: ID.n2, title: "Embedding-Modell", position: "a1" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: ID.chunking, parentId: ID.n2, title: "Chunking", position: "a0" },
    ],
  });

  await page.goto(`/plans/${PLAN.planId}`);

  await expect(rows(page)).toHaveCount(6);
  expect(await rowNumbers(page)).toEqual([
    [null, PLAN.title],
    ["1", "Datenquellen und Ingestion"],
    ["2", "Retrieval"],
    ["2.1", "Chunking"],
    ["2.2", "Embedding-Modell"],
    ["2.3", "Reranking"],
  ]);
  // The root is opened first; its header has no number.
  await expect(heading(page)).toHaveText(PLAN.title);
  await expect(heading(page).locator(".node-header__number")).toHaveCount(0);
  await expectNoAxeViolations(page);

  expect(await headerOf(page, "Datenquellen und Ingestion")).toEqual([["1 "], "1 Datenquellen und Ingestion"]);
  expect(await headerOf(page, "Retrieval")).toEqual([["2 "], "2 Retrieval"]);
  expect(await headerOf(page, "Chunking")).toEqual([["2.1 "], "2.1 Chunking"]);
  expect(await headerOf(page, "Embedding-Modell")).toEqual([["2.2 "], "2.2 Embedding-Modell"]);
  expect(await headerOf(page, "Reranking")).toEqual([["2.3 "], "2.3 Reranking"]);
  await expectNoAxeViolations(page);
  expect(await headerOf(page, PLAN.title)).toEqual([[], PLAN.title]);
});

test("AC-REQ-008-02: after deleting node 2 of 1, 2, 3 the former node 3 has the number 2 in tree row and node header", async ({
  page,
  project,
}) => {
  await writeSeedArea(project.dir);
  await writeSeedPlan(project.dir, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: PLAN.title, position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.n3, parentId: ID.root, title: "Evaluation", position: "a2" },
    ],
  });
  const n3File = path.join(project.dir, ".ramifold", "plans", PLAN.planId, "nodes", `${ID.n3}.json`);
  const n3Before = await fsp.readFile(n3File, "utf8");

  await page.goto(`/plans/${PLAN.planId}`);
  await expect(rows(page)).toHaveCount(4);
  expect(await rowNumbers(page)).toEqual([
    [null, PLAN.title],
    ["1", "Datenquellen und Ingestion"],
    ["2", "Retrieval"],
    ["3", "Evaluation"],
  ]);
  expect(await headerOf(page, "Evaluation")).toEqual([["3 "], "3 Evaluation"]);

  expect(await headerOf(page, "Retrieval")).toEqual([["2 "], "2 Retrieval"]);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete permanently" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);

  await expect(rows(page)).toHaveCount(3);
  expect(await rowNumbers(page)).toEqual([
    [null, PLAN.title],
    ["1", "Datenquellen und Ingestion"],
    ["2", "Evaluation"],
  ]);
  expect(await headerOf(page, "Evaluation")).toEqual([["2 "], "2 Evaluation"]);
  await expectNoAxeViolations(page);
  // The number is not stored: the file of the former node 3 is unchanged.
  expect(await fsp.readFile(n3File, "utf8")).toBe(n3Before);

  // After reloading the window the number stays 2.
  await page.reload();
  expect(await headerOf(page, "Evaluation")).toEqual([["2 "], "2 Evaluation"]);
});
