import fsp from "node:fs/promises";
import path from "node:path";
import type { Page, Request } from "@playwright/test";
import { checksums } from "../helpers/checksums";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { areaPaths } from "../../src/server/area/area-paths";
import { expect, expectNoAxeViolations, loadFonts, ramifoldTest } from "./fixtures";

// "Stop" in the running indicator of a summary in UI-003 (task #259, story #46; DER-46-02, DER-60-04): the banner
// `running` with "Stop" below the head of the section "Result", only in the requesting window and only in the node of
// the summary; other windows show the short form without "Stop". "Stop" ends the request with `aborted`: no banner, no
// toast, no chat entry, the result unchanged, no AI draft; the focus moves to "Summarize with AI" only if it was lost.
// docs/ux/screens/UI-003-workspace/screen.md (summarizing, "Laufanzeige der Zusammenfassung", "Laufanzeige in anderen
// Fenstern", "Stop", read-only, server-down), UI-004-result-editor/screen.md ("Erneut öffnen", disabled); TechSpec 2.6,
// 2.10 "UI-003 während der Anfrage", "Ende im auslösenden Fenster", "Wer was tut"; 6 F-SUM-16 to F-SUM-19, F-DIS-02.
// Keyboard: in the tab order of design 0.5 (screen.md UI-003 "Responsive und Barrierefreiheit") "Stop" stands in the banner
// of the column before the result text and "Summarize with AI" in the footer, so "Stop" is the tab stop before it.

const { fakeScenarios } = (await import(path.resolve("tools/fake-claude/scenarios.mjs"))) as { fakeScenarios: Record<string, unknown> };
const scenarioFile = (projectDir: string) => path.join(projectDir, "scenario.json");
const useScenario = (projectDir: string, scenario: unknown) => fsp.writeFile(scenarioFile(projectDir), JSON.stringify(scenario));
/** F-SUM-17 with a shorter scenario time than `usage_limit_after_30s`: two parts of 2 s, then the usage limit. */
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

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    await useScenario(project.dir, fakeScenarios.slow_60s);
    await use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) });
  },
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RSP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RSA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RSA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RSA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RSA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RSA4",
  n23: "01JDQ7Z8M3A6Y2W4X5V7T9RSA6",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9RSA5",
};
const CONCEPT_22 = "Hybrid-Suche";
const EDITED = "Hybrid-Suche, überarbeitet";
const BANNER_TEXT = "AI request running in 2.2 Embedding-Modell. A summary is being created. The saved result stays untouched until it arrives.";
const SHORT_FORM = "AI request running in 2.2 Embedding-Modell";

async function seed(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: RAG.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: RAG.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: RAG.n1, parentId: RAG.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: RAG.n2, parentId: RAG.root, title: "Retrieval", position: "a1" },
      { id: RAG.n21, parentId: RAG.n2, title: "Chunking", position: "a0" },
      { id: RAG.n22, parentId: RAG.n2, title: "Embedding-Modell", position: "a1" },
      { id: RAG.n23, parentId: RAG.n2, title: "Reranking", position: "a2" },
      { id: RAG.n3, parentId: RAG.root, title: "Auswertung", position: "a2" },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9RSR1", nodeId: RAG.n22, status: "concept", content: CONCEPT_22, createdAt: "2026-11-20T10:00:00.000Z" }],
  });
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const row = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const section = (page: Page) => page.getByRole("region", { name: "Result" });
const banner = (page: Page) => section(page).locator(".banner[data-variant='running']");
const stop = (page: Page) => section(page).getByRole("button", { name: "Stop", exact: true });
const shortForm = (page: Page) => section(page).locator(".ai-running-indicator");
const summarize = (page: Page) => section(page).getByRole("button", { name: "Summarize with AI" });
const editResult = (page: Page) => section(page).getByRole("button", { name: "Edit result", exact: true });
const message = (page: Page) => page.getByRole("textbox", { name: "Message" });
const msg016 = (page: Page) => page.getByRole("alert").filter({ hasText: "The AI request failed." });
const notice = (page: Page) => section(page).locator(".banner[data-variant='draft']");
const editDialog = (page: Page) => page.getByRole("dialog", { name: "Edit result", exact: true });
const resultField = (page: Page) => page.getByRole("textbox", { name: "Result (Markdown)" });
const isSummaryRequest = (request: Request) => request.method() === "POST" && request.url().endsWith("/summary/request");
const resultsDir = (projectDir: string) => path.join(areaPaths(projectDir).planDir(RAG.planId), "results");

async function attachScreenshot(page: Page, state: string) {
  const { width } = page.viewportSize()!;
  await test.info().attach(`${state}@${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
}

/** The number of runs of the simulated Claude Code. */
async function runs(projectDir: string): Promise<number> {
  const names = await fsp.readdir(path.join(projectDir, "record")).catch(() => [] as string[]);
  return names.filter((name) => /^\d+\.json$/.test(name)).length;
}

/** Every POST of the page to …/abort. */
function recordAborts(page: Page): string[] {
  const seen: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/abort")) seen.push(new URL(request.url()).pathname);
  });
  return seen;
}

/** Every `ai_request_finished` the page receives (TechSpec 2.0); call before the page loads. */
async function recordFinished(page: Page): Promise<() => Promise<unknown[]>> {
  await page.addInitScript(() => {
    const seen: unknown[] = [];
    (window as unknown as { aiRequestsFinished: unknown[] }).aiRequestsFinished = seen;
    const NativeEventSource = window.EventSource;
    window.EventSource = class extends NativeEventSource {
      constructor(url: string | URL, options?: EventSourceInit) {
        super(url, options);
        this.addEventListener("ai_request_finished", (event) => seen.push(JSON.parse((event as MessageEvent<string>).data)));
      }
    };
  });
  return () => page.evaluate(() => (window as unknown as { aiRequestsFinished: unknown[] }).aiRequestsFinished);
}

async function openNode22(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
  await row(page, "2 Retrieval, No result yet").click();
  await row(page, "2.2 Embedding-Modell, Concept").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.2 Embedding-Modell");
}

/** "Summarize with AI" (direct start) and the `202` answer; returns the requestId. */
async function startSummary(page: Page, confirm?: () => Promise<void>): Promise<string> {
  const accepted = page.waitForResponse((response) => isSummaryRequest(response.request()) && response.status() === 202);
  await summarize(page).click();
  if (confirm !== undefined) await confirm();
  return ((await (await accepted).json()) as { requestId: string }).requestId;
}

/** UI-003.summarizing: the banner with "Stop" directly after the head of the section and before the result text. */
async function expectSummarizing(page: Page, resultText: string | null) {
  await expect(banner(page)).toHaveText(BANNER_TEXT + "Stop");
  await expect(banner(page)).toHaveAttribute("role", "status");
  await expect(banner(page).locator("> [data-icon='ai-running']")).toHaveCount(1);
  await expect(stop(page).locator("[data-icon='stop']")).toHaveCount(1);
  await expect(shortForm(page)).toHaveCount(0);
  // Order in the section: head, banner, result text.
  const order = await section(page).evaluate((element) =>
    [...element.children].map((child) => child.className.split(" ")[0] ?? "").filter((name) => ["node-section__head", "banner", "result-content", "result-empty"].includes(name)),
  );
  expect(order.slice(order.indexOf("node-section__head"))).toEqual(["node-section__head", "banner", resultText === null ? "result-empty" : "result-content"]);
  if (resultText !== null) await expect(section(page).locator(".result-content")).toHaveText(resultText);
  await expect(editResult(page)).toHaveAttribute("aria-disabled", "true");
  await expect(summarize(page)).toHaveAttribute("aria-disabled", "true");
  // No second running indicator in the chat.
  await expect(page.locator(".chat-message__running")).toHaveCount(0);
  await expect(row(page, "2.2 Embedding-Modell, Concept, AI running")).toBeVisible();
}

/** After the end of the summary: everything usable again, no draft, no banner, toast or new chat entry. */
async function expectEndedWithoutTrace(page: Page) {
  await expect(banner(page)).toHaveCount(0);
  await expect(shortForm(page)).toHaveCount(0);
  await expect(row(page, "2.2 Embedding-Modell, Concept")).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.locator(".toast")).toHaveCount(0);
  await expect(section(page).getByText("There is an unsaved AI draft for this node.")).toHaveCount(0);
  await expect(page.locator(".chat-message")).toHaveCount(0);
  await expect(section(page).locator(".result-content")).toHaveText(CONCEPT_22);
  // "Send" needs a text (TechSpec 2.7).
  await message(page).fill("Wie geht es weiter?");
  for (const name of ["Edit result", "Summarize with AI", "Send", "Suggest sub-items"]) {
    await expect(page.getByRole("button", { name, exact: true })).not.toHaveAttribute("aria-disabled", "true");
  }
}

test("UI-003.summarizing (AC-REQ-021-02, DER-46-02, F-SUM-16): the banner with Stop below the head; Stop ends with aborted without banner, toast and chat entry, the result unchanged, no AI draft also after a reload, the focus on Summarize with AI", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await useScenario(project.dir, fakeScenarios.slow_10s);
  const finished = await recordFinished(page);
  await openNode22(page);
  const before = await checksums(resultsDir(project.dir));
  const requestId = await startSummary(page);

  await expectSummarizing(page, CONCEPT_22);
  // After the start the focus stays on "Summarize with AI"; "Stop" does not take it.
  await expect(summarize(page)).toBeFocused();
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-003.summarizing");

  const aborts = recordAborts(page);
  await page.keyboard.press("Shift+Tab");
  await expect(stop(page)).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(banner(page)).toHaveCount(0);
  await expect(summarize(page)).toBeFocused();
  await expectEndedWithoutTrace(page);
  expect(aborts).toEqual([`/api/ai-requests/${requestId}/abort`]);
  expect(await runs(project.dir)).toBe(1);
  expect(await checksums(resultsDir(project.dir))).toEqual(before);
  await expectNoAxeViolations(page);
  // A late end would have opened UI-004 with an AI draft.
  await page.waitForTimeout(500);
  await expect(editDialog(page)).toHaveCount(0);
  // AC-REQ-021-02: exactly one end with the outcome `aborted`, nothing saved.
  expect(await finished()).toEqual([
    { requestId, planId: RAG.planId, nodeId: RAG.n22, kind: "summarize", outcome: "aborted", cause: "aborted_by_planner", saved: false, reason: null },
  ]);
  // The server keeps no AI draft either: a reloaded window shows 2.2 without "Draft" and with the saved concept.
  await openNode22(page);
  await expect(row(page, "2.2 Embedding-Modell, Concept")).toBeVisible();
  await expect(section(page).locator(".result-content")).toHaveText(CONCEPT_22);
  await expect(section(page).getByText("There is an unsaved AI draft for this node.")).toHaveCount(0);
  await expect(section(page).getByRole("button", { name: "Review AI draft" })).toHaveCount(0);
  expect(await runs(project.dir)).toBe(1);
  expect(await checksums(resultsDir(project.dir))).toEqual(before);
});

test.describe("F-SUM-17: the focus after a failed summary in UI-003", () => {
  test.beforeEach(async ({ project }) => {
    await seed(project.dir);
    await useScenario(project.dir, USAGE_LIMIT_AFTER_4S);
  });

  test("UI-003.error (a): the focus in the Message field stays there", async ({ page }) => {
    await openNode22(page);
    await startSummary(page);
    await expect(banner(page)).toBeVisible();
    await message(page).focus();
    await expect(msg016(page)).toBeVisible({ timeout: 20_000 });
    await expect(banner(page)).toHaveCount(0);
    await expect(message(page)).toBeFocused();
    await expect(section(page).locator(".result-content")).toHaveText(CONCEPT_22);
    await expectNoAxeViolations(page);
  });

  test("UI-003.error (b): the focus on Stop goes to Summarize with AI", async ({ page }) => {
    await openNode22(page);
    await startSummary(page);
    await page.keyboard.press("Shift+Tab");
    await expect(stop(page)).toBeFocused();
    await expect(msg016(page)).toBeVisible({ timeout: 20_000 });
    await expect(banner(page)).toHaveCount(0);
    await expect(summarize(page)).toBeFocused();
    await expectNoAxeViolations(page);
  });
});

test("UI-003.summarizing in other windows and nodes (DER-46-02, DER-60-04, F-SUM-18, F-DIS-02): short form without Stop in window B; no banner in node 3, back at 2.2 the banner with Stop, Continue editing opens UI-004 disabled; after Stop Draft in this window keeps the unchanged edit", async ({
  page,
  context,
  project,
}) => {
  test.setTimeout(90_000);
  await seed(project.dir);
  const other = await context.newPage();
  await openNode22(page);
  await openNode22(other);

  // A result edit of 2.2 in window A, then "Summarize with AI" with "Summarize and replace".
  await editResult(page).click();
  await resultField(page).fill(EDITED);
  await editDialog(page).locator(".modal-dialog__foot").getByRole("button", { name: "Close" }).click();
  await expect(editDialog(page)).toHaveCount(0);
  await startSummary(page, () => page.getByRole("alertdialog", { name: "Replace the unsaved draft?" }).getByRole("button", { name: "Summarize and replace" }).click());
  await expect(banner(page)).toHaveText(BANNER_TEXT + "Stop");

  // Window B: only the short form, no "Stop" anywhere.
  await expect(shortForm(other)).toHaveText(SHORT_FORM);
  await expect(shortForm(other)).toHaveAttribute("role", "status");
  await expect(other.getByRole("button", { name: "Stop", exact: true })).toHaveCount(0);
  await expect(other.getByText("A summary is being created.", { exact: false })).toHaveCount(0);
  await expectNoAxeViolations(other);

  // Window A in node 3: no banner; "Summarize with AI" shows MSG-003.
  await row(page, "3 Auswertung, No result yet").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("3 Auswertung");
  await expect(banner(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Stop", exact: true })).toHaveCount(0);
  await summarize(page).click({ force: true });
  await expect(page.getByRole("alert").filter({ hasText: "AI request running in 2.2 Embedding-Modell. Your request was not sent." })).toBeVisible();

  // Back at 2.2: UI-003 summarizing with the banner and "Stop", the notice "Draft in this window", node actions and chat.
  await row(page, "2.2 Embedding-Modell, Concept, Draft, AI running").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.2 Embedding-Modell");
  await expect(editDialog(page)).toHaveCount(0);
  await expect(banner(page)).toHaveText(BANNER_TEXT + "Stop");
  await expect(notice(page)).toContainText("You have unsaved changes to this result.");
  await expect(section(page).locator(".result-content")).toHaveText(CONCEPT_22);
  await expect(page.getByRole("button", { name: "More actions" })).toBeVisible();
  await expect(message(page)).toBeEditable();
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-003.summarizing-draft-in-this-window");

  // "Continue editing" opens UI-004 in the state disabled; "Close" keeps the request running.
  await notice(page).getByRole("button", { name: "Continue editing" }).click();
  await expect(editDialog(page)).toBeVisible();
  await expect(resultField(page)).toHaveValue(EDITED);
  await expect(resultField(page)).toHaveAttribute("aria-readonly", "true");
  await expect(editDialog(page).locator(".banner[data-variant='running']")).toContainText(
    "AI request running in 2.2 Embedding-Modell. A summary is being created. The draft stays untouched until it arrives.",
  );
  await expectNoAxeViolations(page);
  await editDialog(page).locator(".modal-dialog__foot").getByRole("button", { name: "Close" }).click();
  await expect(editDialog(page)).toHaveCount(0);
  await expect(banner(page)).toBeVisible();

  // Stop: the request ends; window B loses the short form; UI-003 shows "Draft in this window" with the unchanged edit.
  await stop(page).click();
  await expect(banner(page)).toHaveCount(0);
  await expect(shortForm(other)).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(notice(page)).toContainText("You have unsaved changes to this result.");
  await expect(row(page, "2.2 Embedding-Modell, Concept, Draft")).toBeVisible();
  await expect(section(page).locator(".result-content")).toHaveText(CONCEPT_22);
  await notice(page).getByRole("button", { name: "Continue editing" }).click();
  await expect(editDialog(page)).toBeVisible();
  await expect(resultField(page)).toHaveValue(EDITED);
  await expect(resultField(page)).toBeEditable();
  await expect(resultField(page)).not.toHaveAttribute("aria-readonly");
  await expectNoAxeViolations(page);
});

test("UI-003.summarizing after a reload (F-SUM-18): the reloaded requesting window is a new window and shows the short form without Stop", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openNode22(page);
  await startSummary(page);
  await expect(banner(page)).toBeVisible();

  await page.reload();
  await row(page, "2 Retrieval, No result yet").click();
  await row(page, "2.2 Embedding-Modell, Concept, AI running").click();
  await expect(shortForm(page)).toHaveText(SHORT_FORM);
  await expect(banner(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Stop", exact: true })).toHaveCount(0);
  await expectNoAxeViolations(page);
});

test.describe("read-only", () => {
  // The browser logs the rejected Move up (409 plan_read_only).
  test.use({ expectedConsoleErrors: [/status of 409/] });

  test("UI-003.read-only (F-SUM-19 (a)): Stop stays usable after a change from outside and ends the summary with aborted", async ({ page, project }) => {
    await seed(project.dir);
    await openNode22(page);
    await startSummary(page);
    await expect(banner(page)).toBeVisible();

    // A change from outside, found by a saving action (Move up of 2.2).
    const file = path.join(areaPaths(project.dir).planDir(RAG.planId), "nodes", `${RAG.n1}.json`);
    const node = JSON.parse(await fsp.readFile(file, "utf8")) as Record<string, unknown>;
    await fsp.writeFile(file, `${JSON.stringify({ ...node, title: "Datenquellen (von Hand)" }, null, 2)}\n`);
    await page.getByRole("button", { name: "More actions", exact: true }).click();
    await page.getByRole("menuitem", { name: "Move up", exact: true }).click();
    const msg005 = page.getByRole("alert").filter({ hasText: "this project is read-only until you restart Ramifold" });
    await expect(msg005).toBeVisible();

    await expect(banner(page)).toBeVisible();
    await expect(stop(page)).not.toHaveAttribute("aria-disabled");
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.read-only-summarizing");
    const aborts = recordAborts(page);
    await stop(page).click();
    await expect(banner(page)).toHaveCount(0);
    await expect(row(page, "2.2 Embedding-Modell, Concept")).toBeVisible();
    expect(aborts).toHaveLength(1);
    await expect(page.getByRole("alert")).toHaveCount(1);
    await expect(msg016(page)).toHaveCount(0);
    await expect(section(page).locator(".result-content")).toHaveText(CONCEPT_22);
  });
});

test.describe("server-down", () => {
  test.use({ expectedConsoleErrors: [/ERR_INCOMPLETE_CHUNKED_ENCODING/] });

  test("UI-003.server-down (F-SUM-19 (b)): with MSG-013 the banner goes, no disabled Stop, the result as loaded, no single message; a focus on Stop goes to Summarize with AI", async ({
    page,
    project,
    ramifold,
  }) => {
    await seed(project.dir);
    await openNode22(page);
    await startSummary(page);
    await page.keyboard.press("Shift+Tab");
    await expect(stop(page)).toBeFocused();

    await loadFonts(page);
    await ramifold.stop();
    await expect(page.locator(".server-down-banner").getByRole("alert")).toBeVisible();
    await expect(banner(page)).toHaveCount(0);
    await expect(shortForm(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Stop", exact: true })).toHaveCount(0);
    await expect(section(page).locator(".result-content")).toHaveText(CONCEPT_22);
    await expect(page.getByRole("alert")).toHaveCount(1);
    await expect(summarize(page)).toBeFocused();
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.server-down-summarizing");
  });
});
