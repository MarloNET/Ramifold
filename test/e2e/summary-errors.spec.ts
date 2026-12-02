import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { expect, ramifoldTest } from "./fixtures";

// Failed "Summarize with AI" (task #130, story #57): MSG-016 in UI-003 (error banner with `circle-x`, the short text
// of the cause, the variant for not signed in, the short text of `unusable_result` for an empty summary, no "Send
// again", no banner after Stop), and the saved result stays unchanged. docs/ux/uiux-design.md MSG-016,
// docs/ux/screens/UI-003-workspace/screen.md "Summarize with AI"; TechSpec 2.10. AC-REQ-041-03, DER-57-03.

/** The shipped scenarios of fake-claude as data, written into the scenario file the instance reads per run. */
const { fakeScenarios } = (await import(path.resolve("tools/fake-claude/scenarios.mjs"))) as { fakeScenarios: Record<string, unknown> };
const scenarioFile = (projectDir: string) => path.join(projectDir, "scenario.json");
/** Switches the scenario of the simulated Claude Code; it applies from the next run on. */
const useScenario = (projectDir: string, name: string) => fsp.writeFile(scenarioFile(projectDir), JSON.stringify(fakeScenarios[name]));

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    await useScenario(project.dir, "demo");
    await use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) });
  },
});

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RCP1";
const ROOT = "01JDQ7Z8M3A6Y2W4X5V7T9RCA0";
const N1 = "01JDQ7Z8M3A6Y2W4X5V7T9RCA1";
const N2 = "01JDQ7Z8M3A6Y2W4X5V7T9RCA2";
/** The saved concept "A" of node 2. */
const CONCEPT_A = "A";

async function seed(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ROOT, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: N1, parentId: ROOT, title: "Datenquellen und Ingestion", position: "a0" },
      { id: N2, parentId: ROOT, title: "Retrieval", position: "a1", objective: "Retrieval planen" },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9RCR1", nodeId: N2, status: "concept", content: CONCEPT_A, createdAt: "2026-11-20T10:00:00.000Z" }],
  });
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const summarize = (page: Page) => page.getByRole("button", { name: "Summarize with AI" });
const runningIndicator = (page: Page) => page.getByRole("status").filter({ hasText: "AI request running in 2 Retrieval" });
const resultSection = (page: Page) => page.getByRole("region", { name: "Result" });
const msg016 = (page: Page, ending: string) => page.getByRole("alert").filter({ hasText: `The AI request failed. Cause: ${ending}` });

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

/** Opens the plan and node 2 Retrieval and waits until the consent of the window is loaded. */
async function openRetrieval(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${PLAN_ID}`);
  await consent;
  await tree(page).getByRole("row", { name: "2 Retrieval, Concept", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 Retrieval");
}

/** The saved concept "A" is shown unchanged, as concept. */
async function expectConceptA(page: Page) {
  await expect(resultSection(page).locator(".result-content")).toHaveText(CONCEPT_A);
  await expect(tree(page).getByRole("row", { name: "2 Retrieval, Concept", exact: true })).toBeVisible();
}

test("AC-REQ-041-03, DER-57-03 (UI-003.error): provider_error shows MSG-016 with circle-x and without Send again; the saved concept A stays unchanged", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  const planFiles = await checksums(areaPaths(project.dir).planDir(PLAN_ID));
  await openRetrieval(page);
  await useScenario(project.dir, "provider_error");
  await summarize(page).click();

  const banner = msg016(page, "The AI provider reported an error. Your draft and the saved result are unchanged. Try again.");
  await expect(banner).toBeVisible({ timeout: 10_000 });
  await expect(banner).toHaveAttribute("data-variant", "error");
  await expect(banner.locator("[data-icon]")).toHaveAttribute("data-icon", "error");
  await expect(page.getByRole("alert")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Send again" })).toHaveCount(0);
  await expect(runningIndicator(page)).toHaveCount(0);
  await expectConceptA(page);
  await expectNoAxeViolations(page);

  // Unchanged on disk and after loading again; the result is editable again and the editor starts from "A".
  expect(await checksums(areaPaths(project.dir).planDir(PLAN_ID))).toEqual(planFiles);
  await openRetrieval(page);
  await expectConceptA(page);
  await page.getByRole("button", { name: "Edit result" }).click();
  await expect(page.getByRole("textbox", { name: "Result (Markdown)" })).toHaveValue(CONCEPT_A);
});

test("DER-57-03 (UI-003.error): not signed in shows the step to sign in instead of Try again; an empty summary shows the short text of unusable_result; a new request removes the banner", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openRetrieval(page);

  await useScenario(project.dir, "not_authenticated");
  await summarize(page).click();
  await expect(
    msg016(page, 'Claude Code is not signed in. Your draft and the saved result are unchanged. Open a terminal, run "claude" and sign in, then try again.'),
  ).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("alert")).not.toContainText("Try again.");
  await expectNoAxeViolations(page);

  await useScenario(project.dir, "summary_empty");
  await summarize(page).click();
  const unusable = msg016(page, "The AI answer was not in the expected format. Your draft and the saved result are unchanged. Try again.");
  await expect(unusable).toBeVisible({ timeout: 10_000 });
  await expect(unusable).toHaveAttribute("data-variant", "error");
  await expect(unusable.locator("[data-icon]")).toHaveAttribute("data-icon", "error");
  await expect(page.getByRole("alert")).toHaveCount(1);
  await expectConceptA(page);
  await expectNoAxeViolations(page);

  // A new request removes the banner; its draft opens in UI-004.
  await useScenario(project.dir, "demo");
  await summarize(page).click();
  await expect(page.getByRole("textbox", { name: "Result (Markdown)" })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("DER-57-03: another node hides the banner of the failed summary", async ({ page, project }) => {
  await seed(project.dir);
  await openRetrieval(page);
  await useScenario(project.dir, "usage_limit");
  await summarize(page).click();
  await expect(msg016(page, "The usage limit of the AI provider was reached. Your draft and the saved result are unchanged. Try again.")).toBeVisible({
    timeout: 10_000,
  });

  await tree(page).getByRole("row", { name: "1 Datenquellen und Ingestion", exact: false }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("1 Datenquellen und Ingestion");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("DER-57-03: after Stop no banner appears and the saved concept A stays unchanged", async ({ page, project }) => {
  await seed(project.dir);
  await openRetrieval(page);
  await useScenario(project.dir, "slow_10s");
  const requested = page.waitForResponse((response) => response.url().endsWith("/summary/request"));
  await summarize(page).click();
  const response = await requested;
  const { requestId } = (await response.json()) as { requestId: string };
  await expect(runningIndicator(page)).toBeVisible();

  // UI-003 has no "Stop" for the summary yet; the planner's abort goes to the same endpoint with the window's headers.
  const headers = response.request().headers();
  const abort = await page.request.post(`/api/ai-requests/${requestId}/abort`, {
    headers: {
      "x-ramifold-instance": headers["x-ramifold-instance"]!,
      "x-ramifold-window": headers["x-ramifold-window"]!,
      "x-ramifold-request-id": crypto.randomUUID(),
      "content-type": "application/json",
    },
    data: {},
  });
  expect(abort.status()).toBe(200);
  await expect(runningIndicator(page)).toHaveCount(0, { timeout: 10_000 });
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expectConceptA(page);
});
