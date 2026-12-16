import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest } from "./fixtures";

// Running indicator and mark "AI running" (task #112, story #44): AC-REQ-019-01/-02, DER-44-01 to DER-44-03.
// TechSpec 2.7 "Zustandsabbildung" (UI-003 Laufanzeige, auslösendes und andere Fenster), 2.16 "Baumzeile";
// fake-claude `slow_10s` (10 parts of 1 s each).

/** The shipped scenarios of fake-claude as data, written into the scenario file the instance reads per run. */
const { fakeScenarios } = (await import(path.resolve("tools/fake-claude/scenarios.mjs"))) as { fakeScenarios: Record<string, unknown> };

const scenarioFile = (projectDir: string) => path.join(projectDir, "scenario.json");
/** Switches the scenario of the simulated Claude Code; it applies from the next run on. */
const useScenario = (projectDir: string, scenario: unknown) => fsp.writeFile(scenarioFile(projectDir), JSON.stringify(scenario));

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    await useScenario(project.dir, fakeScenarios.slow_10s);
    await use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) });
  },
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RWP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RWA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RWA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RWA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RWA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RWA4",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9RWA5",
};
const QUESTION = "Welche Embedding-Modelle kommen in Frage?";
/** A line of the chat answer of fake-claude (tools/fake-claude/scenarios.mjs, `demoAnswers.chat`). */
const DEMO_LINE = "This answer comes from the simulated Claude Code, not from Claude.";
const RUNNING_TEXT = "AI request running in 2.2 Embedding-Modell";
const ROW_22 = "2.2 Embedding-Modell, No result yet";
const ROW_22_RUNNING = "2.2 Embedding-Modell, No result yet, AI running";
const ROW_3 = "3 Evaluation, No result yet";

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
      { id: RAG.n22, parentId: RAG.n2, title: "Embedding-Modell", position: "a1", objective: "Welches Embedding-Modell nutzen wir?" },
      { id: RAG.n3, parentId: RAG.root, title: "Evaluation", position: "a2" },
    ],
  });
  // Data notice confirmed (TechSpec 2.11), so that Send sends at once.
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
/** The visible mark "AI running" in a tree row. */
const runningMark = (page: Page) => tree(page).locator(".tree-row__ai-running");
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const message = (page: Page) => page.getByRole("textbox", { name: "Message" });
const sendButton = (page: Page) => page.getByRole("button", { name: "Send", exact: true });
const chatLog = (page: Page) => page.getByRole("log");
const chatMessages = (page: Page) => chatLog(page).locator(".chat-message");
/** The running indicator in the chat (`role="status"`). */
const runningIndicator = (page: Page) => chatLog(page).getByRole("status").filter({ hasText: RUNNING_TEXT });

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

/** Opens the plan and waits until its consent is loaded. */
async function openPlan(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
}

async function selectNode(page: Page, row: string, title: string) {
  // Away from the tree first: the tooltip of a hovered row covers the row below it.
  await page.mouse.move(900, 600);
  await treeRow(page, row).click();
  await expect(heading(page)).toHaveText(title);
}

/** Waits until `ms` have passed since `since`; fake-claude `slow_10s` has delivered parts from 1 s on. */
async function waitUntil(page: Page, since: number, ms: number) {
  await page.waitForTimeout(Math.max(0, since + ms - Date.now()));
}

/** Sends the question in the opened node and returns the time of the click. */
async function send(page: Page): Promise<number> {
  const accepted = page.waitForResponse((response) => response.url().endsWith("/chat/messages"));
  await message(page).fill(QUESTION);
  const sentAt = Date.now();
  await sendButton(page).click();
  expect((await accepted).status()).toBe(202);
  return sentAt;
}

type IndicatorChange = { shown: boolean; at: number };
type IndicatorWindow = { indicatorChanges: IndicatorChange[] };

/** Runs in the page before the app (addInitScript): records every change of the running indicator in the chat with its time. */
function recordIndicator(runningText: string) {
  const changes: IndicatorChange[] = [];
  (window as unknown as IndicatorWindow).indicatorChanges = changes;
  let shown = false;
  new MutationObserver(() => {
    const now = [...document.querySelectorAll('[role="log"] [role="status"]')].some((status) => status.textContent?.includes(runningText));
    if (now !== shown) {
      shown = now;
      changes.push({ shown, at: Date.now() });
    }
  }).observe(document, { subtree: true, childList: true, characterData: true });
}

/** Delivery times of the parts of request 1 (fake-claude with `timestamps`); the record is written once the run has ended. */
async function deliveredAt(projectDir: string): Promise<number[]> {
  let delivered: number[] = [];
  await expect
    .poll(
      async () => {
        // Missing or still being written: not there yet.
        const text = await fsp.readFile(path.join(projectDir, "record", "1.json"), "utf8").catch(() => "");
        try {
          delivered = (JSON.parse(text) as { timestamps?: { deliveredAt: number[] } }).timestamps?.deliveredAt ?? [];
        } catch {
          delivered = [];
        }
        return delivered.length;
      },
      // Hang limit above the central 15 s (TechSpec 4.1 (a)): waits for the end of an AI run of 5 s to 10 s.
      { message: "parts delivered by fake-claude in request 1", timeout: 20_000 },
    )
    .toBe(10);
  return delivered;
}

test("AC-REQ-019-01, DER-44-01 (UI-003 Laufanzeige): during the 10 s the chat of 2.2 shows the running indicator, afterwards no more", async ({
  page,
  project,
}) => {
  // The 10 s run, an axe scan and the checks around it: under CPU load the steps together pass the default 30 s budget
  // (bug #325); the budget is set for that work, not for a wait.
  // Hang limit above the central 60 s (TechSpec 4.1 (a)) for this longer flow.
  test.setTimeout(90_000);
  await seed(project.dir);
  await useScenario(project.dir, { ...(fakeScenarios.slow_10s as object), timestamps: true });
  await page.addInitScript(recordIndicator, RUNNING_TEXT);
  await openPlan(page);
  await selectNode(page, ROW_22, "2.2 Embedding-Modell");

  await send(page);
  // Shown after sending (TechSpec 2.6). The 1 s budget of REQ-054 is measured only in test/perf/ai-feedback.spec.ts
  // (TechSpec 4.1 "Testordner und CI-Gate", N-03); AC-REQ-019-01 does not require it.
  await expect(runningIndicator(page)).toBeVisible();
  // In the running AI message: after the question, sender AI, the symbol loader-circle and the text.
  await expect(chatMessages(page)).toHaveCount(2);
  await expect(chatMessages(page).first()).toContainText(QUESTION);
  const answer = chatMessages(page).nth(1);
  await expect(answer).toHaveAttribute("data-sender", "ai");
  await expect(answer.getByRole("status")).toHaveText(RUNNING_TEXT);
  await expect(answer.getByRole("status").locator('svg[data-icon="ai-running"]')).toHaveClass(/lucide-loader-circle/);
  await expect(treeRow(page, ROW_22_RUNNING)).toBeVisible();
  await expectNoAxeViolations(page);

  // After the answer: no indicator, no mark, the answer shows (its parts show already while it runs, task #113).
  // Hang limit above the central 15 s (TechSpec 4.1 (a)): waits for the end of an AI run of 5 s to 10 s.
  await expect(runningIndicator(page)).toHaveCount(0, { timeout: 20_000 });
  await expect(chatMessages(page).nth(1)).toContainText(DEMO_LINE);
  await expect(page.getByText(RUNNING_TEXT)).toHaveCount(0);
  await expect(treeRow(page, ROW_22)).toBeVisible();
  await expect(runningMark(page)).toHaveCount(0);

  // During the whole run, not only at one moment: shown once and hidden once, and hidden only after fake-claude delivered
  // its last part. Recorded in the page, so it does not depend on how long the checks above take under load (bug #325).
  const changes = await page.evaluate(() => (window as unknown as IndicatorWindow).indicatorChanges);
  expect(changes.map((change) => change.shown)).toEqual([true, false]);
  const delivered = await deliveredAt(project.dir);
  expect(changes[1]!.at).toBeGreaterThanOrEqual(delivered.at(-1)!);
});

test("AC-REQ-019-02, DER-44-02 (UI-003 Markierung „AI running“): with 3 open, the tree row of 2.2 still shows AI running until the end", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openPlan(page);
  await selectNode(page, ROW_22, "2.2 Embedding-Modell");
  await send(page);
  await expect(runningIndicator(page)).toBeVisible();

  await selectNode(page, ROW_3, "3 Evaluation");
  // The mark stands next to the status mark of 2.2 (symbol loader-circle and text) and is named last in the row name.
  const row = treeRow(page, ROW_22_RUNNING);
  await expect(row).toBeVisible();
  await expect(runningMark(page)).toHaveCount(1);
  await expect(row.locator(".tree-row__ai-running")).toHaveText("AI running");
  await expect(row.locator('.tree-row__ai-running svg[data-icon="ai-running"]')).toBeVisible();
  await expect(row.locator(".tree-row__ai-running + .tree-row__status")).toHaveCount(1);
  // Node 3 has no running indicator and no mark.
  await expect(treeRow(page, ROW_3)).toBeVisible();
  await expect(page.getByText(RUNNING_TEXT)).toHaveCount(0);
  await expectNoAxeViolations(page);

  // It disappears with the end of the request.
  // Hang limit above the central 15 s (TechSpec 4.1 (a)): waits for the end of an AI run of 5 s to 10 s.
  await expect(treeRow(page, ROW_22)).toBeVisible({ timeout: 20_000 });
  await expect(runningMark(page)).toHaveCount(0);
});

test("DER-44-03 (UI-003 Laufanzeige in anderen Fenstern, CC-07): another window shows only the indicator, and the answer only after reopening", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  // The checks in the other window, reopening and the axe scan must all see the running request, however long they take
  // under CPU load (bug #337): fake-claude holds after its 2nd part (2 s) until the test creates the release file.
  const releaseFile = path.join(project.dir, "release");
  const reply = { type: "reply", parts: 10, partMs: 1000, holdAfter: 2, releaseFile };
  await useScenario(project.dir, { requests: [], default: { actions: [{ type: "init" }, reply] } });
  await openPlan(page);
  await selectNode(page, ROW_22, "2.2 Embedding-Modell");
  const other = await page.context().newPage();
  await openPlan(other);
  await selectNode(other, ROW_22, "2.2 Embedding-Modell");
  await expect(other.getByText("No messages yet.")).toBeVisible();

  const sentAt = await send(page);

  // The other window: mark in the tree; instead of the answer only the indicator, without part text and without Stop.
  await expect(treeRow(other, ROW_22_RUNNING)).toBeVisible();
  await expect(runningIndicator(other)).toBeVisible();
  await expect(chatMessages(other)).toHaveCount(1);
  await expect(chatMessages(other).first()).toHaveAttribute("data-sender", "ai");
  // Parts are delivered by now (the triggering window shows them), but the other window shows none of them.
  await waitUntil(other, sentAt, 3_000);
  await expect(chatMessages(page).nth(1).locator(".markdown")).toBeVisible();
  await expect(chatMessages(other).first().locator(".markdown")).toHaveCount(0);
  await expect(other.getByRole("button", { name: "Stop" })).toHaveCount(0);

  // Opened again while the request runs: the question, and instead of the answer only the indicator.
  await selectNode(other, ROW_3, "3 Evaluation");
  await selectNode(other, ROW_22_RUNNING, "2.2 Embedding-Modell");
  await expect(chatMessages(other)).toHaveCount(2);
  await expect(chatMessages(other).first()).toContainText(QUESTION);
  await expect(chatMessages(other).nth(1).getByRole("status")).toHaveText(RUNNING_TEXT);
  await expect(chatMessages(other).nth(1).locator(".markdown")).toHaveCount(0);
  await expectNoAxeViolations(other);
  // The scan above saw the running state: the request has not ended yet.
  await expect(runningIndicator(other)).toBeVisible();
  await fsp.writeFile(releaseFile, "");

  // After the end: the indicator and the mark disappear, the answer does not show by itself.
  // Hang limit above the central 15 s (TechSpec 4.1 (a)): waits for the end of an AI run of 5 s to 10 s.
  await expect(runningIndicator(page)).toHaveCount(0, { timeout: 20_000 });
  // The triggering window keeps its answer after the end (bug #388).
  await expect(chatMessages(page).nth(1)).toContainText(DEMO_LINE);
  await expect(treeRow(other, ROW_22)).toBeVisible();
  await expect(runningIndicator(other)).toHaveCount(0);
  await expect(chatMessages(other)).toHaveCount(1);
  await expect(chatMessages(other).first()).toContainText(QUESTION);
  await expect(other.getByText(DEMO_LINE)).toHaveCount(0);

  // It shows once the node is opened again.
  await selectNode(other, ROW_3, "3 Evaluation");
  await selectNode(other, ROW_22, "2.2 Embedding-Modell");
  await expect(chatMessages(other)).toHaveCount(2);
  await expect(chatMessages(other).nth(1)).toContainText(DEMO_LINE);
  await other.close();
});

type AnswerWindow = { answerLost: boolean };

/** Runs in the page before the app (addInitScript): notes if a shown AI answer text ever leaves the chat log. */
function recordAnswerLoss() {
  const recorded = window as unknown as AnswerWindow;
  recorded.answerLost = false;
  let seen = false;
  new MutationObserver(() => {
    const shown = document.querySelector('[role="log"] .chat-message[data-sender="ai"] .markdown') !== null;
    if (shown) seen = true;
    else if (seen) recorded.answerLost = true;
  }).observe(document, { subtree: true, childList: true, characterData: true });
}

type EntryWindow = { replacedEntries: number };

/** Runs in the page: counts chat messages that leave the log from now on (removed and inserted anew included). */
function recordReplacedEntries() {
  const recorded = window as unknown as EntryWindow;
  recorded.replacedEntries = 0;
  new MutationObserver((records) => {
    for (const node of records.flatMap((record) => [...record.removedNodes])) {
      if (node instanceof Element && node.matches(".chat-message")) recorded.replacedEntries++;
    }
  }).observe(document.querySelector('[role="log"]')!, { childList: true });
}
const replacedEntries = (page: Page) => page.evaluate(() => (window as unknown as EntryWindow).replacedEntries);

const ANSWER = "Erster Teil der Antwort. Zweiter Teil der Antwort.";

// Bug #388 (TechSpec 2.7 N-33 „Übergang im auslösenden Fenster“; UI-003 „Send“, „Stop“; AC-REQ-017-01, DER-42-02): until
// the reload of the node after the end delivers the saved answer, the requesting window keeps the answer with the text
// shown so far, without running indicator and without "Stop". The reload is held by the test, so the gap is certain.
// Bug #435 (REQ-062): the reload keeps the DOM element of the answer, so that `aria-live` does not announce it again.
for (const outcome of ["complete", "aborted", "incomplete"] as const) {
  test(`bug #388, #435 (UI-003 Send, Stop): after an end ${outcome} the answer stays in place until and after the reload of the node`, async ({ page, project }) => {
    await seed(project.dir);
    const releaseFile = path.join(project.dir, "release");
    // fake-claude holds after the 1st of 2 parts; `incomplete` ends there with a broken connection.
    const reply = { type: "reply", parts: 2, partMs: 100, text: ANSWER, holdAfter: 1, releaseFile };
    const actions =
      outcome === "incomplete"
        ? [{ type: "init" }, { ...reply, stopAfter: 1 }, { type: "error", message: "Connection error: fetch failed" }]
        : [{ type: "init" }, reply];
    await useScenario(project.dir, { requests: [], default: { actions } });
    await page.addInitScript(recordAnswerLoss);
    await openPlan(page);
    await selectNode(page, ROW_22, "2.2 Embedding-Modell");
    await send(page);
    const answer = chatMessages(page).nth(1);
    await expect(answer.locator(".markdown")).toBeVisible();
    const shownBefore = await answer.locator(".markdown").innerText();

    // Hold the reload of the node after the end until the checks of the gap are done.
    let releaseReload!: () => void;
    const reloadReleased = new Promise<void>((resolve) => (releaseReload = resolve));
    let reloadRequested!: () => void;
    const reloadStarted = new Promise<void>((resolve) => (reloadRequested = resolve));
    await page.route(`**/api/plans/${RAG.planId}/nodes/${RAG.n22}`, async (route) => {
      reloadRequested();
      await reloadReleased;
      await route.continue();
    });

    if (outcome === "aborted") await page.getByRole("button", { name: "Stop" }).click();
    else await fsp.writeFile(releaseFile, "");
    await reloadStarted;

    // The gap: no indicator, no Stop, the answer with the text shown so far.
    await expect(runningIndicator(page)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Stop" })).toHaveCount(0);
    await expect(chatMessages(page)).toHaveCount(2);
    await expect(answer).toHaveAttribute("data-sender", "ai");
    await expect(answer.locator(".markdown")).toHaveText(outcome === "complete" ? ANSWER : shownBefore);
    await expectNoAxeViolations(page);

    // The reload delivers the saved answer in the same place and the same element, without a second entry.
    const element = (await answer.elementHandle())!;
    await page.evaluate(recordReplacedEntries);
    const reloaded = page.waitForResponse((response) => response.url().endsWith(`/nodes/${RAG.n22}`));
    releaseReload();
    await reloaded;
    // The saved answer has its time.
    await expect(answer.locator("time")).toBeVisible();
    if (outcome === "aborted") await expect(answer).toContainText("aborted");
    if (outcome === "incomplete") await expect(answer).toContainText("incomplete");
    await expect(chatMessages(page)).toHaveCount(2);
    await expect(answer.locator(".markdown")).toHaveText(outcome === "complete" ? ANSWER : shownBefore);
    expect(await page.evaluate(() => (window as unknown as AnswerWindow).answerLost)).toBe(false);
    expect(await answer.evaluate((now, before) => now === before, element)).toBe(true);
    expect(await replacedEntries(page)).toBe(0);
  });
}

// Bug #435, finding 2 (CR-412-02): the run ends while the reload after the `202` is still pending, and that older answer
// arrives last.
test("bug #435 (UI-003 Stop): the answer stays if the run ends before the first reload, and a late older reload does not replace the saved answer", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  const reply = { type: "reply", parts: 2, partMs: 100, text: ANSWER, holdAfter: 1, releaseFile: path.join(project.dir, "release") };
  await useScenario(project.dir, { requests: [], default: { actions: [{ type: "init" }, reply] } });
  await page.addInitScript(recordAnswerLoss);
  await openPlan(page);
  await selectNode(page, ROW_22, "2.2 Embedding-Modell");
  await expect(page.getByText("No messages yet.")).toBeVisible();

  // Both reloads (after the `202`, after the end) get their state from Ramifold at once and wait for the test.
  const gate = () => {
    let open!: () => void;
    const opened = new Promise<void>((resolve) => (open = resolve));
    return { open, opened };
  };
  const reloads = [0, 1].map(() => ({ fetched: gate(), release: gate() }));
  let count = 0;
  await page.route(`**/api/plans/${RAG.planId}/nodes/${RAG.n22}`, async (route) => {
    const reload = reloads[count++]!;
    const response = await route.fetch();
    reload.fetched.open();
    await reload.release.opened;
    await route.fulfill({ response });
  });
  const releaseReload = async (index: number) => {
    const arrived = page.waitForResponse((response) => response.url().endsWith(`/nodes/${RAG.n22}`));
    reloads[index]!.release.open();
    await (await arrived).finished();
  };

  await send(page);
  await reloads[0]!.fetched.opened;
  const answer = chatLog(page).locator('.chat-message[data-sender="ai"]');
  await expect(answer.locator(".markdown")).toBeVisible();
  const shownBefore = await answer.locator(".markdown").innerText();
  const element = (await answer.elementHandle())!;
  await page.evaluate(recordReplacedEntries);
  await page.getByRole("button", { name: "Stop" }).click();
  await reloads[1]!.fetched.opened;

  // (a) No reload has arrived: the answer stays with the text shown so far.
  await expect(runningIndicator(page)).toHaveCount(0);
  await expect(answer.locator(".markdown")).toHaveText(shownBefore);

  await releaseReload(1);
  await expect(chatMessages(page)).toHaveCount(2);
  await expect(answer).toContainText("aborted");

  // (b) The older state (answer still running) arrives last and changes nothing.
  await releaseReload(0);
  await page.evaluate(() => new Promise((resolve) => setTimeout(() => requestAnimationFrame(resolve), 0)));
  await expect(chatMessages(page)).toHaveCount(2);
  await expect(answer).toContainText("aborted");
  await expect(answer.locator(".markdown")).toHaveText(shownBefore);
  expect(await page.evaluate(() => (window as unknown as AnswerWindow).answerLost)).toBe(false);
  expect(await answer.evaluate((now, before) => now === before, element)).toBe(true);
  expect(await replacedEntries(page)).toBe(0);
});

test("the indicator and the mark also disappear when the request ends with an error", async ({ page, project }) => {
  await seed(project.dir);
  await useScenario(project.dir, {
    requests: [],
    default: {
      actions: [
        { type: "init" },
        { type: "reply", parts: 3, partMs: 1000, stopAfter: 3 },
        { type: "error", message: "Connection error: fetch failed" },
      ],
    },
  });
  await openPlan(page);
  await selectNode(page, ROW_22, "2.2 Embedding-Modell");
  await send(page);
  await expect(runningIndicator(page)).toBeVisible();
  await expect(treeRow(page, ROW_22_RUNNING)).toBeVisible();

  await expect(treeRow(page, ROW_22)).toBeVisible();
  await expect(runningIndicator(page)).toHaveCount(0);
  await expect(runningMark(page)).toHaveCount(0);
});
