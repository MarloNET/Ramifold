import fsp from "node:fs/promises";
import path from "node:path";
import type { Page, Request } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, expectNoAxeViolations, ramifoldTest } from "./fixtures";

// UI-004 in read mode while a summary of the node runs (task #357, story #355, DER-355-06): the dialog stays in read mode
// and shows at the top the running indicator of the section "Result" of UI-003: in the requesting window the banner
// `running` with "Stop", in another window the short form. "Edit" and "Summarize with AI" are `aria-disabled`, focusable
// and described by the indicator (the reason of MSG-003); "Close" stays usable. The end: the AI draft opens edit mode with
// the focus in the field; a failure shows MSG-016 (`role="alert"`) and "Stop" nothing, both in read mode with the focus on
// "Summarize with AI". docs/ux/screens/UI-004-result-editor/screen.md (read-running, "Responsive und Barrierefreiheit");
// TechSpec 2.10 "UI-004 im Lesen-Modus während der Anfrage" (AL-22), "Ende im auslösenden Fenster", "Wer was tut"; 6 F-SUM-22.

const { fakeScenarios } = (await import(path.resolve("tools/fake-claude/scenarios.mjs"))) as { fakeScenarios: Record<string, unknown> };
const scenarioFile = (projectDir: string) => path.join(projectDir, "scenario.json");
const useScenario = (projectDir: string, scenario: unknown) => fsp.writeFile(scenarioFile(projectDir), JSON.stringify(scenario));
/** A failure after two parts of 2 s (like F-SUM-17 in summary-stop.spec.ts). */
const USAGE_LIMIT_AFTER_4S = {
  requests: [],
  default: {
    actions: [
      { type: "init" },
      { type: "reply", parts: 2, partMs: 2000, stopAfter: 2 },
      { type: "error", message: "Claude usage limit reached. Your limit will reset at 5pm." },
    ],
  },
};

/** The summary holds after its first part until the test writes the release file: the checks in both windows run first. */
const releaseFile = (projectDir: string) => path.join(projectDir, "release");
const held = (projectDir: string) => ({
  requests: [],
  default: { actions: [{ type: "init" }, { type: "reply", parts: 2, partMs: 200, holdAfter: 1, releaseFile: releaseFile(projectDir) }] },
});

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    await useScenario(project.dir, fakeScenarios.slow_60s);
    await use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) });
  },
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RRP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RRA0",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RRA2",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RRA4",
};
const CONCEPT_22 = "Hybrid-Suche";
const BANNER_TEXT = "AI request running in 1.1 Embedding-Modell. A summary is being created. The saved result stays untouched until it arrives.";
const SHORT_FORM = "AI request running in 1.1 Embedding-Modell";

async function seed(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: RAG.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: RAG.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: RAG.n2, parentId: RAG.root, title: "Retrieval", position: "a0" },
      { id: RAG.n22, parentId: RAG.n2, title: "Embedding-Modell", position: "a1" },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9RRR1", nodeId: RAG.n22, status: "concept", content: CONCEPT_22, createdAt: "2026-11-20T10:00:00.000Z" }],
  });
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

const row = (page: Page, name: string) => page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name, exact: true });
const section = (page: Page) => page.locator(".result-section");
const reading = (page: Page) => page.getByRole("dialog", { name: "Result", exact: true });
const editing = (page: Page) => page.getByRole("dialog", { name: "Edit result", exact: true });
const banner = (page: Page) => reading(page).locator(".banner[data-variant='running']");
const shortForm = (page: Page) => reading(page).locator(".ai-running-indicator");
const stop = (page: Page) => reading(page).getByRole("button", { name: "Stop", exact: true });
const foot = (page: Page) => page.locator(".modal--l .modal-dialog__foot");
const summarize = (page: Page) => foot(page).getByRole("button", { name: "Summarize with AI", exact: true });
const edit = (page: Page) => foot(page).getByRole("button", { name: "Edit", exact: true });
const close = (page: Page) => foot(page).getByRole("button", { name: "Close", exact: true });
const field = (page: Page) => page.getByRole("textbox", { name: "Result (Markdown)" });
const isSummaryRequest = (request: Request) => request.method() === "POST" && request.url().endsWith("/summary/request");

async function attachScreenshot(page: Page, state: string) {
  const { width } = page.viewportSize()!;
  await test.info().attach(`${state}@${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
}

async function openNode22(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
  await row(page, "1 Retrieval, No result yet").click();
  await row(page, "1.1 Embedding-Modell, Concept").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("1.1 Embedding-Modell");
}
const openLargeView = (page: Page) => section(page).getByRole("button", { name: "Open result in large view" }).click();

/** "Summarize with AI" in the dialog (direct start, no UI-010); returns the bodies of the summary requests. */
async function summarizeInDialog(page: Page): Promise<string[]> {
  const bodies: string[] = [];
  page.on("request", (request) => isSummaryRequest(request) && bodies.push(request.postData() ?? ""));
  const accepted = page.waitForResponse((response) => isSummaryRequest(response.request()) && response.status() === 202);
  await summarize(page).click();
  await accepted;
  return bodies;
}

/** The read mode of UI-004 while the summary runs: the saved text below the indicator, Edit and Summarize disabled. */
async function expectReadRunning(page: Page, indicatorText: string) {
  await expect(reading(page)).toBeVisible();
  await expect(editing(page)).toHaveCount(0);
  await expect(field(page)).toHaveCount(0);
  await expect(reading(page).locator(".markdown")).toHaveText(CONCEPT_22);
  for (const button of [edit(page), summarize(page)]) {
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await expect(button).toHaveAccessibleDescription(indicatorText);
  }
  await expect(close(page)).not.toHaveAttribute("aria-disabled", "true");
  // The indicator stands at the top of the dialog, before the result text.
  const indicator = reading(page).locator(".banner[data-variant='running'], .ai-running-indicator");
  const [indicatorBox, textBox] = [await indicator.boundingBox(), await reading(page).locator(".markdown").boundingBox()];
  expect(indicatorBox!.y).toBeLessThan(textBox!.y);
}

test.beforeEach(async ({ project }) => seed(project.dir));

test("UI-004.read-running (DER-355-06, F-SUM-22): in read mode the banner with Stop in the requesting window and the short form in window B; the AI draft opens edit mode with the focus in the field", async ({
  page,
  context,
  project,
}) => {
  await useScenario(project.dir, held(project.dir));
  const other = await context.newPage();
  await openNode22(page);
  await openNode22(other);
  await openLargeView(page);

  const bodies = await summarizeInDialog(page);
  expect(bodies).toEqual(['{"replaceConfirmed":false}']);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(banner(page)).toHaveText(BANNER_TEXT + "Stop");
  await expect(banner(page)).toHaveAttribute("role", "status");
  await expect(banner(page).locator("> [data-icon='ai-running']")).toHaveCount(1);
  await expect(stop(page).locator("[data-icon='stop']")).toHaveCount(1);
  await expect(shortForm(page)).toHaveCount(0);
  await expectReadRunning(page, BANNER_TEXT);
  // The focus stays on the trigger while the request runs; Edit does nothing.
  await expect(summarize(page)).toBeFocused();
  await edit(page).click({ force: true });
  await expect(reading(page)).toBeVisible();
  await expect(field(page)).toHaveCount(0);
  await summarize(page).focus();
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-004.read-running");

  // Window B, "Open result in large view" during the request: the short form without Stop.
  await openLargeView(other);
  await expect(shortForm(other)).toHaveText(SHORT_FORM);
  await expect(shortForm(other)).toHaveAttribute("role", "status");
  await expect(shortForm(other).locator("[data-icon='ai-running']")).toHaveCount(1);
  await expect(other.getByRole("button", { name: "Stop", exact: true })).toHaveCount(0);
  await expect(banner(other)).toHaveCount(0);
  await expectReadRunning(other, SHORT_FORM);
  await expectNoAxeViolations(other);
  await attachScreenshot(other, "UI-004.read-running-other-window");
  // Still running after the screenshot: it shows the short form, not the state after the end.
  await expect(shortForm(other)).toBeVisible();
  await expect(field(page)).toHaveCount(0);
  await fsp.writeFile(releaseFile(project.dir), "");

  // The AI draft arrives: edit mode with "AI draft, not saved yet", the focus in the field; window B stays in read mode.
  await expect(field(page)).toBeFocused({ timeout: 20_000 });
  await expect(editing(page).getByText("AI draft, not saved yet")).toBeVisible();
  await expect(shortForm(other)).toHaveCount(0);
  await expect(reading(other)).toBeVisible();
});

test("UI-004.read-running Stop (DER-355-06): opened during its own summary from UI-003, Stop ends it without banner, read mode stays, the focus on Summarize with AI", async ({
  page,
}) => {
  await openNode22(page);
  const accepted = page.waitForResponse((response) => isSummaryRequest(response.request()) && response.status() === 202);
  await section(page).getByRole("button", { name: "Summarize with AI" }).click();
  const { requestId } = (await (await accepted).json()) as { requestId: string };
  await openLargeView(page);
  await expect(banner(page)).toHaveText(BANNER_TEXT + "Stop");
  await expectReadRunning(page, BANNER_TEXT);

  const aborts: string[] = [];
  page.on("request", (request) => request.method() === "POST" && request.url().endsWith("/abort") && aborts.push(new URL(request.url()).pathname));
  await stop(page).focus();
  await page.keyboard.press("Enter");
  await expect(banner(page)).toHaveCount(0);
  await expect(summarize(page)).toBeFocused();
  await expect(reading(page)).toBeVisible();
  await expect(reading(page).getByRole("alert")).toHaveCount(0);
  await expect(reading(page).locator(".markdown")).toHaveText(CONCEPT_22);
  await expect(edit(page)).not.toHaveAttribute("aria-disabled", "true");
  await expect(summarize(page)).not.toHaveAttribute("aria-disabled", "true");
  expect(aborts).toEqual([`/api/ai-requests/${requestId}/abort`]);
  await expectNoAxeViolations(page);
});

test("UI-004.read-running error (DER-355-06): a failed summary shows MSG-016 as alert in read mode, the banner goes, the focus on Summarize with AI", async ({ page, project }) => {
  await useScenario(project.dir, USAGE_LIMIT_AFTER_4S);
  await openNode22(page);
  await openLargeView(page);
  await summarizeInDialog(page);
  await expect(banner(page)).toBeVisible();

  await expect(reading(page).getByRole("alert").filter({ hasText: "The AI request failed." })).toBeVisible({ timeout: 20_000 });
  await expect(banner(page)).toHaveCount(0);
  await expect(reading(page)).toBeVisible();
  await expect(field(page)).toHaveCount(0);
  await expect(summarize(page)).toBeFocused();
  await expect(edit(page)).not.toHaveAttribute("aria-disabled", "true");
  await expectNoAxeViolations(page);
});
