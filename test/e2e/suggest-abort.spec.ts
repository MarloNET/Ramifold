import fsp from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { withoutOutline } from "../helpers/plan-outline";
import { expect, expectNoAxeViolations, ramifoldTest, suggestionsDialog } from "./fixtures";

// Proof that an abort of the coding agent during "Suggest sub-items" is reported and leaves the tree unchanged
// (task #117, story #47): MSG-015 with cause `agent_exited`, plan data byte-equal before and after the request.
// AC-REQ-028-04; docs/ux/uiux-design.md MSG-015, table "Ursachen".

/** The shipped scenarios of fake-claude as data, written into the scenario file the instance reads per run. */
const { fakeScenarios } = (await import(path.resolve("tools/fake-claude/scenarios.mjs"))) as { fakeScenarios: Record<string, unknown> };

const scenarioFile = (projectDir: string) => path.join(projectDir, "scenario.json");
const recordDir = (projectDir: string) => path.join(projectDir, "record");

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    // Answers with partial text, then exits with code 1 before the result (tools/fake-claude/scenarios.mjs).
    await fsp.writeFile(scenarioFile(project.dir), JSON.stringify(fakeScenarios.exit_unexpected));
    await use({ RAMIFOLD_FAKE_RECORD_DIR: recordDir(project.dir), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) });
  },
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RBP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RBA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RBA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RBA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RBA3",
};

async function seed(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: RAG.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: RAG.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: RAG.n1, parentId: RAG.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: RAG.n2, parentId: RAG.root, title: "Retrieval", position: "a1", objective: "Retrieval planen" },
      { id: RAG.n21, parentId: RAG.n2, title: "Chunking", position: "a0" },
    ],
  });
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

const planFolder = (projectDir: string) => path.join(projectDir, ".ramifold", "plans", RAG.planId);
const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRows = (page: Page) => tree(page).getByRole("row").allTextContents();

/** Opens the plan and node 2 "Retrieval" and waits until the consent of the window is loaded. */
async function openRetrieval(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
  await tree(page).getByRole("row", { name: "2 Retrieval, No result yet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 Retrieval");
}

test("AC-REQ-028-04: the agent aborts during Suggest sub-items; MSG-015 reports it and the tree is unchanged (plan files byte-equal)", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  const before = await checksums(planFolder(project.dir));
  await openRetrieval(page);
  const rowsBefore = await treeRows(page);

  await page.getByRole("button", { name: "Suggest sub-items" }).click();

  const failed = page
    .getByRole("alert")
    .filter({ hasText: "The AI request failed. Cause: Claude Code stopped unexpectedly. The plan is unchanged. Try again." });
  await expect(failed).toBeVisible();
  await expectNoAxeViolations(page);
  await expect(failed).toHaveAttribute("data-variant", "error");
  await expect(suggestionsDialog(page)).toHaveCount(0);

  // The simulated agent really ran the suggestion request and aborted it.
  const runs = (await fsp.readdir(recordDir(project.dir))).filter((name) => /^\d+\.json$/.test(name));
  expect(runs).toHaveLength(1);
  const run = JSON.parse(await fsp.readFile(path.join(recordDir(project.dir), runs[0]!), "utf8")) as { stdin: string };
  expect(withoutOutline(run.stdin)).toMatch(/^Suggest sub-items for the current node 2 Retrieval\./);

  // Unchanged: shown tree, after a reload, and every plan file byte-equal (SHA-256).
  expect(await treeRows(page)).toEqual(rowsBefore);
  await page.reload();
  await expect(tree(page).getByRole("row")).toHaveCount(rowsBefore.length);
  expect(await treeRows(page)).toEqual(rowsBefore);
  expect(await checksums(planFolder(project.dir))).toEqual(before);
});
