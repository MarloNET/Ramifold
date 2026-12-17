import fsp from "node:fs/promises";
import path from "node:path";
import type { Page, Request } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, expectNoAxeViolations, ramifoldTest } from "./fixtures";

// Every node opens UI-003, also with a result edit of this window (task #352, story #350): the result column shows the
// notice "Draft in this window" (`Banner` `draft`, `file-pen`, "You have unsaved changes to this result.") with
// "Continue editing" and "Discard draft" (DiscardDraftAction); the result text below stays the saved result, node
// actions and chat stay reachable, and leaving the edit (chat, other node, project list) never discards it.
// docs/ux/screens/UI-003-workspace/screen.md ("Draft in this window", "Knoten mit Ergebnisbearbeitung öffnen", "Discard
// draft"), UI-004-result-editor/screen.md ("Erneut öffnen"); TechSpec v0.31 2.5 "Öffnen eines Knotens", "Verwerfen",
// 2.16 `Banner` `draft`, 6 F-DIS-02, F-SUM-10, F-SUM-20 (a). AC-REQ-073-10, DER-350-03, DER-60-03, DER-59-13 (E2E only).

const { fakeScenarios } = (await import(path.resolve("tools/fake-claude/scenarios.mjs"))) as { fakeScenarios: Record<string, unknown> };
const scenarioFile = (projectDir: string) => path.join(projectDir, "scenario.json");
/** Switches the scenario of the simulated Claude Code; it applies from the next run on. */
const useScenario = (projectDir: string, scenario: unknown) => fsp.writeFile(scenarioFile(projectDir), JSON.stringify(scenario));
/** F-SUM-10 with a shorter scenario time than `usage_limit_after_30s`: two parts of 1.5 s, then the usage limit. */
const USAGE_LIMIT_AFTER_3S = {
  requests: [],
  default: {
    actions: [
      { type: "init" },
      { type: "reply", parts: 2, partMs: 1500, stopAfter: 2 },
      { type: "error", message: "Claude usage limit reached. Your limit will reset at 5pm." },
    ],
  },
};

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    await useScenario(project.dir, fakeScenarios.demo);
    await use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) });
  },
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RDP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RDA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RDA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RDA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RDA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RDA4",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9RDA5",
};
/** The saved concept "A" of node 2 (AC-REQ-073-08). */
const CONCEPT_A = "A";
const FIXED_PLAN_22 = "Wir nutzen bge-m3 als Embedding-Modell.";
const EDITED = "Hybrid-Suche, überarbeitet";
const NOTICE = "You have unsaved changes to this result.";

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
      { id: RAG.n22, parentId: RAG.n2, title: "Embedding-Modell", position: "a1" },
      { id: RAG.n3, parentId: RAG.root, title: "Auswertung", position: "a2" },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RDR1", nodeId: RAG.n2, status: "concept", content: CONCEPT_A, createdAt: "2026-11-20T10:00:00.000Z" },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RDR2", nodeId: RAG.n22, status: "fixed", content: FIXED_PLAN_22, createdAt: "2026-11-19T10:00:00.000Z" },
    ],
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
const notice = (page: Page) => section(page).locator(".banner[data-variant='draft']");
const continueEditing = (page: Page) => notice(page).getByRole("button", { name: "Continue editing" });
const discardDraft = (page: Page) => notice(page).getByRole("button", { name: "Discard draft" });
const editDialog = (page: Page) => page.getByRole("dialog", { name: "Edit result", exact: true });
const resultField = (page: Page) => page.getByRole("textbox", { name: "Result (Markdown)" });
const summarize = (page: Page) => section(page).getByRole("button", { name: "Summarize with AI" });
const replaceDialog = (page: Page) => page.getByRole("alertdialog", { name: "Replace the unsaved draft?" });
const runningIndicator = (page: Page, node: string) => section(page).getByRole("status").filter({ hasText: `AI request running in ${node}` });
const discardQuestion = (page: Page) => page.getByRole("alertdialog", { name: "Discard the draft?" });

async function attachScreenshot(page: Page, state: string) {
  const { width } = page.viewportSize()!;
  await test.info().attach(`${state}@${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
}

/** Every request of the page that matches, as "<method> <path>" (with the body for summary requests). */
function record(page: Page, matches: (request: Request) => boolean): Array<{ call: string; body: string | null }> {
  const seen: Array<{ call: string; body: string | null }> = [];
  page.on("request", (request) => {
    if (matches(request)) seen.push({ call: `${request.method()} ${new URL(request.url()).pathname}`, body: request.postData() });
  });
  return seen;
}
const isSummaryRequest = (request: Request) => request.method() === "POST" && request.url().endsWith("/summary/request");
const isResultLock = (request: Request) => request.url().endsWith("/result-lock");

async function openPlan(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
}

/** "Edit result" of the shown node, the text, then "Close": the edit stays in this window (UI-004 "Close"). */
async function editAndClose(page: Page, text: string) {
  await section(page).getByRole("button", { name: "Edit result", exact: true }).click();
  await resultField(page).fill(text);
  await editDialog(page).locator(".modal-dialog__foot").getByRole("button", { name: "Close" }).click();
  await expect(editDialog(page)).toHaveCount(0);
}

/** UI-003 of the node with the notice "Draft in this window": the saved result below, node actions and chat reachable. */
async function expectDraftInThisWindow(page: Page, heading: string, savedText: string) {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
  await expect(editDialog(page)).toHaveCount(0);
  await expect(notice(page)).toHaveText(new RegExp(`^${NOTICE}`));
  await expect(notice(page)).toHaveAttribute("role", "status");
  await expect(notice(page).locator("> [data-icon='draft']")).toHaveCount(1);
  await expect(continueEditing(page)).toBeVisible();
  await expect(discardDraft(page)).toBeVisible();
  await expect(discardDraft(page).locator("[data-icon='discard']")).toHaveCount(1);
  await expect(section(page).getByText("There is an unsaved AI draft for this node.")).toHaveCount(0);
  await expect(section(page).locator(".result-content")).toHaveText(savedText);
  await expect(page.getByRole("button", { name: "More actions" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Message" })).toBeEditable();
}

test("UI-003.default with a result edit (AC-REQ-073-10, DER-350-03, F-DIS-02): node 3 and back opens UI-003 with Draft in this window; Continue editing opens UI-004 with the text; chat and project list keep the edit", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openPlan(page);
  await row(page, "2 Retrieval, Concept").click();
  await editAndClose(page, EDITED);

  await row(page, "3 Auswertung, No result yet").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("3 Auswertung");
  await row(page, "2 Retrieval, Concept, Draft").click();
  await expectDraftInThisWindow(page, "2 Retrieval", CONCEPT_A);
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-003.default-draft-in-this-window");

  // Using the chat leaves the edit unchanged.
  const answered = page.waitForResponse((response) => response.request().method() === "GET" && response.url().endsWith(`/nodes/${RAG.n2}`));
  await page.getByRole("textbox", { name: "Message" }).fill("Wie kombinieren wir die Suche?");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await answered;
  await expect(page.getByText("This answer comes from the simulated Claude Code, not from Claude.")).toBeVisible();
  await expectDraftInThisWindow(page, "2 Retrieval", CONCEPT_A);

  // The project list in the same window leaves it unchanged as well.
  await page.getByRole("link", { name: "Projects" }).click();
  await page.getByRole("link", { name: "Eigenes produktives RAG" }).click();
  await row(page, "2 Retrieval, Concept, Draft").click();
  await expectDraftInThisWindow(page, "2 Retrieval", CONCEPT_A);

  await continueEditing(page).click();
  await expect(editDialog(page)).toBeVisible();
  await expect(resultField(page)).toHaveValue(EDITED);
  await expect(resultField(page)).toBeFocused();
  await expect(resultField(page)).toBeEditable();
  await page.keyboard.press("Escape");
  // The focus returns to "Continue editing", the notice stays.
  await expect(continueEditing(page)).toBeFocused();
  await expectDraftInThisWindow(page, "2 Retrieval", CONCEPT_A);
});

test("UI-003 Discard draft in Draft in this window (DER-350-03): Keep editing keeps the edit; Discard draft removes notice and Draft mark, the saved concept stays and the focus moves to Edit result", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openPlan(page);
  await row(page, "2 Retrieval, Concept").click();
  await editAndClose(page, EDITED);
  await row(page, "3 Auswertung, No result yet").click();
  await row(page, "2 Retrieval, Concept, Draft").click();
  const locks = record(page, isResultLock);

  await discardDraft(page).click();
  await expect(discardQuestion(page)).toBeVisible();
  // The text of the mockup names number and title of the node.
  await expect(discardQuestion(page)).toHaveAccessibleDescription(
    "The unsaved changes to the result of 2 Retrieval are lost. The saved result stays as it is.",
  );
  await expect(discardQuestion(page).getByRole("button", { name: "Keep editing" })).toBeFocused();
  await expectNoAxeViolations(page);
  await discardQuestion(page).getByRole("button", { name: "Keep editing" }).click();
  await expect(discardQuestion(page)).toHaveCount(0);
  await expect(discardDraft(page)).toBeFocused();
  await expectDraftInThisWindow(page, "2 Retrieval", CONCEPT_A);
  expect(locks).toEqual([]);

  await discardDraft(page).click();
  const discarded = page.waitForResponse((response) => response.request().method() === "DELETE" && response.url().endsWith("/result-lock"));
  await discardQuestion(page).getByRole("button", { name: "Discard draft" }).click();
  expect((await discarded).status()).toBe(200);
  await expect(notice(page)).toHaveCount(0);
  await expect(row(page, "2 Retrieval, Concept")).toBeVisible();
  await expect(section(page).locator(".result-content")).toHaveText(CONCEPT_A);
  await expect(section(page).getByRole("button", { name: "Edit result", exact: true })).toBeFocused();
  expect(locks.map((l) => [l.call, l.body])).toEqual([[`DELETE /api/plans/${RAG.planId}/nodes/${RAG.n2}/result-lock`, JSON.stringify({ discardAiDraftId: null })]]);
  await expectNoAxeViolations(page);
});

test("UI-003 with Draft in this window after a failed summary elsewhere (DER-60-03, F-SUM-10): no MSG-016; Continue editing opens UI-004 in edit mode with the unchanged, editable text", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await useScenario(project.dir, USAGE_LIMIT_AFTER_3S);
  await openPlan(page);
  await row(page, "2 Retrieval, Concept").click();
  await row(page, "2.2 Embedding-Modell, Fixed plan").click();
  await section(page).getByRole("button", { name: "Edit result", exact: true }).click();
  await resultField(page).fill(EDITED);
  await editDialog(page).getByRole("button", { name: "Summarize with AI" }).click();
  const accepted = page.waitForResponse((response) => isSummaryRequest(response.request()) && response.status() === 202);
  await replaceDialog(page).getByRole("button", { name: "Summarize and replace" }).click();
  await accepted;

  // After the start to node 3; the end with the usage limit arrives there.
  await editDialog(page).locator(".modal-dialog__foot").getByRole("button", { name: "Close" }).click();
  await row(page, "3 Auswertung, No result yet").click();
  await expect(tree(page).getByRole("row", { name: /AI running$/ })).toHaveCount(1);
  await expect(tree(page).getByRole("row", { name: /AI running$/ })).toHaveCount(0, { timeout: 30_000 });
  await expect(page.getByRole("alert")).toHaveCount(0);

  await row(page, "2.2 Embedding-Modell, Fixed plan, Draft").click();
  await expectDraftInThisWindow(page, "2.2 Embedding-Modell", FIXED_PLAN_22);
  await expect(page.getByRole("alert").filter({ hasText: "The AI request failed." })).toHaveCount(0);
  await expectNoAxeViolations(page);

  await continueEditing(page).click();
  await expect(editDialog(page)).toBeVisible();
  await expect(resultField(page)).toHaveValue(EDITED);
  await expect(resultField(page)).toBeEditable();
  await expect(resultField(page)).not.toHaveAttribute("aria-readonly");
  await expectNoAxeViolations(page);
});

test.describe("with scenario slow_10s", () => {
  test.beforeEach(async ({ project }) => {
    await seed(project.dir);
    await useScenario(project.dir, fakeScenarios.slow_10s);
  });

  test("UI-003.summarizing from Draft in this window (DER-59-13, F-SUM-20 (a)): Summarize with AI asks with UI-010; Keep my draft sends nothing; Summarize and replace sends replaceConfirmed, Discard draft is aria-disabled, the AI draft opens UI-004", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await openPlan(page);
    await row(page, "2 Retrieval, Concept").click();
    await row(page, "2.2 Embedding-Modell, Fixed plan").click();
    await editAndClose(page, EDITED);
    await expectDraftInThisWindow(page, "2.2 Embedding-Modell", FIXED_PLAN_22);
    const requests = record(page, isSummaryRequest);

    await summarize(page).click();
    await expect(replaceDialog(page)).toBeVisible();
    await expect(replaceDialog(page).getByRole("button", { name: "Keep my draft" })).toBeFocused();
    await replaceDialog(page).getByRole("button", { name: "Keep my draft" }).click();
    await expect(replaceDialog(page)).toHaveCount(0);
    await expect(summarize(page)).toBeFocused();
    await expectDraftInThisWindow(page, "2.2 Embedding-Modell", FIXED_PLAN_22);
    expect(requests).toEqual([]);

    await summarize(page).click();
    const accepted = page.waitForResponse((response) => isSummaryRequest(response.request()) && response.status() === 202);
    await replaceDialog(page).getByRole("button", { name: "Summarize and replace" }).click();
    await accepted;
    expect(requests).toHaveLength(1);
    expect(JSON.parse(requests[0]!.body!)).toMatchObject({ replaceConfirmed: true });
    const locks = record(page, (request) => request.method() === "POST" && isResultLock(request));
    // UI-003.summarizing: the running indicator banner with "Stop" (task #259), "Discard draft" in the notice
    // aria-disabled.
    await expect(runningIndicator(page, "2.2 Embedding-Modell")).toHaveText(
      "AI request running in 2.2 Embedding-Modell. A summary is being created. The saved result stays untouched until it arrives.Stop",
    );
    await expect(runningIndicator(page, "2.2 Embedding-Modell").getByRole("button", { name: "Stop", exact: true })).not.toHaveAttribute("aria-disabled");
    await expect(notice(page)).toHaveText(new RegExp(`^${NOTICE}`));
    await expect(discardDraft(page)).toHaveAttribute("aria-disabled", "true");
    await discardDraft(page).click({ force: true });
    await expect(discardQuestion(page)).toHaveCount(0);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.summarizing-draft-in-this-window");

    // The AI draft arrives: UI-004 in edit mode with "AI draft, not saved yet", without taking the lock again.
    await expect(editDialog(page)).toBeVisible({ timeout: 30_000 });
    await expect(editDialog(page).getByText("AI draft, not saved yet")).toBeVisible();
    await expect(resultField(page)).toBeFocused();
    expect(locks).toEqual([]);
  });

  test("DER-59-13 (F-SUM-20 (a)): an edit whose text does not deviate and no AI draft start the summary without UI-010", async ({ page }) => {
    await openPlan(page);
    await row(page, "3 Auswertung, No result yet").click();
    // Only spaces: kept on closing, but nothing unsaved would be replaced.
    await editAndClose(page, "  ");
    await expect(notice(page)).toBeVisible();
    const accepted = page.waitForResponse((response) => isSummaryRequest(response.request()) && response.status() === 202);
    await summarize(page).click();
    await accepted;
    await expect(replaceDialog(page)).toHaveCount(0);
    await expect(runningIndicator(page, "3 Auswertung").getByRole("button", { name: "Stop", exact: true })).toBeVisible();
    await expect(discardDraft(page)).toHaveAttribute("aria-disabled", "true");
  });
});
