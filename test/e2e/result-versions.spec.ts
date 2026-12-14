import fsp from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, expectNoAxeViolations, ramifoldTest as test } from "./fixtures";

// Versions per result (REQ-045): every save writes a new version file with content, status and time; only the latest
// version is shown. TechSpec 2.5 "Speichern", 3.1 (`results/<nodeId>/<versionId>.json`, latest by (createdAt, id));
// story #32 (AC-REQ-045-01), task #93.

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9RBP1", title: "Eigenes produktives RAG" };
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RBA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RBA1",
};
const VERSIONS = [
  { status: "concept", content: "# Chunking\n\nKonzept A: feste Länge von 256 Tokens.\n", text: "Konzept A: feste Länge von 256 Tokens." },
  { status: "concept", content: "# Chunking\n\nKonzept B: Absätze mit 512 Tokens.\n", text: "Konzept B: Absätze mit 512 Tokens." },
  { status: "fixed", content: "# Chunking\n\nPlan C: Absätze mit 512 Tokens und 64 Tokens Überlappung.\n", text: "Plan C: Absätze mit 512 Tokens und 64 Tokens Überlappung." },
] as const;

/** Node 1 "Chunking" without a result (status open). */
test.beforeEach(async ({ project }) => {
  await writeSeedArea(project.dir);
  await writeSeedPlan(project.dir, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: PLAN.title, position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Chunking", position: "a0" },
    ],
    results: [],
    chats: [],
  });
});

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const editResult = (page: Page) => page.getByRole("button", { name: "Edit result", exact: true });
const resultField = (page: Page) => page.getByRole("textbox", { name: "Result (Markdown)" });
const resultSection = (page: Page) => page.getByRole("region", { name: "Result" });
const resultsDir = (projectFolder: string) => path.join(projectFolder, ".ramifold", "plans", PLAN.planId, "results", ID.n1);

/** Writes `content` in the result editor and saves it with the button of `status`; waits until the editor closed. */
async function saveResult(page: Page, content: string, status: "concept" | "fixed") {
  await editResult(page).click();
  await resultField(page).fill(content);
  await page.getByRole("button", { name: status === "concept" ? "Save as concept" : "Save as fixed plan" }).click();
  await expect(resultField(page)).toHaveCount(0);
}

/** The section "Result" shows plan C with status "Fixed plan" and neither concept A nor concept B. */
async function expectShowsOnlyPlanC(page: Page) {
  await expect(treeRow(page, "1 Chunking, Fixed plan")).toBeVisible();
  await expect(resultSection(page).locator(".status-badge")).toHaveText("Fixed plan");
  await expect(resultSection(page).getByText(VERSIONS[2].text, { exact: true })).toBeVisible();
  for (const older of [VERSIONS[0], VERSIONS[1]]) await expect(page.getByText(older.text)).toHaveCount(0);
}

test("AC-REQ-045-01: concept A, concept B and fixed plan C give three versions with content, status and time in this order; only C is shown", async ({
  page,
  project,
}) => {
  await page.goto(`/plans/${PLAN.planId}`);
  await treeRow(page, "1 Chunking, No result yet").click();
  await expect(page.getByRole("heading", { level: 1, name: "1 Chunking" })).toBeVisible();
  await expect(resultSection(page).getByText("No result yet.", { exact: true })).toBeVisible();

  await saveResult(page, VERSIONS[0].content, "concept");
  await expect(resultSection(page).getByText(VERSIONS[0].text, { exact: true })).toBeVisible();
  await expect(treeRow(page, "1 Chunking, Concept")).toBeVisible();
  await saveResult(page, VERSIONS[1].content, "concept");
  await expect(resultSection(page).getByText(VERSIONS[1].text, { exact: true })).toBeVisible();
  await expectNoAxeViolations(page);
  await saveResult(page, VERSIONS[2].content, "fixed");
  await expectShowsOnlyPlanC(page);

  // Three version files of node 1 in the Ramifold area; ordered by (createdAt, id) they are A, B, C, each with
  // unchanged content, its status and a save time; the file name is the version id.
  const files = await fsp.readdir(resultsDir(project.dir));
  expect(files).toHaveLength(3);
  const versions: { file: string; id: string; nodeId: string; status: string; content: string; createdAt: string }[] = await Promise.all(
    files.map(async (file) => ({ file, ...JSON.parse(await fsp.readFile(path.join(resultsDir(project.dir), file), "utf8")) })),
  );
  versions.sort((a, b) => (a.createdAt === b.createdAt ? (a.id < b.id ? -1 : 1) : a.createdAt < b.createdAt ? -1 : 1));
  expect(versions.map(({ status, content }) => ({ status, content }))).toEqual(VERSIONS.map(({ status, content }) => ({ status, content })));
  for (const version of versions) {
    expect(version).toMatchObject({ file: `${version.id}.json`, nodeId: ID.n1 });
    expect(new Date(version.createdAt).toISOString()).toBe(version.createdAt);
  }
  expect(new Set(versions.map((version) => version.id)).size).toBe(3);

  // After loading the plan again the node still shows only C.
  await page.reload();
  await treeRow(page, "1 Chunking, Fixed plan").click();
  await expect(page.getByRole("heading", { level: 1, name: "1 Chunking" })).toBeVisible();
  await expectShowsOnlyPlanC(page);
});
