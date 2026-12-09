import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Browser, Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest } from "./fixtures";

// The result lock between windows (task #136, story #62): UI-003.permission with the info banner MSG-011, "Check
// again", "being edited in another window" and disabled "Edit result"/"Summarize with AI"; UI-004 does not open while
// another window holds the lock (UI-004.permission); a running summary disables both in every window. Two browser
// contexts are two windows of the same instance. docs/ux/screens/UI-003-workspace/screen.md (permission),
// UI-004-result-editor/screen.md (permission); TechSpec 2.5, 2.10. AC-REQ-071-05, DER-62-01 to DER-62-04.

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record") }),
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RMP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RMA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RMA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RMA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RMA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RMA4",
};
const CONCEPT_22 = "## Embedding\nOpen-Source-Modell";
const CONCEPT_2 = "Hybrid-Suche mit BM25 (Konzept)";
const ADDED_LINE = "BM25 als Fallback";
const MSG_011 =
  "This result is being edited in another window. If you closed that window just now, it can take a moment (up to about 15 seconds) until you can edit here.";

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
      { id: RAG.n22, parentId: RAG.n2, title: "Embedding-Modell", position: "a1", objective: "Welches Modell?" },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RMR1", nodeId: RAG.n2, status: "concept", content: CONCEPT_2, createdAt: "2026-11-20T10:00:00.000Z" },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RMR2", nodeId: RAG.n22, status: "concept", content: CONCEPT_22, createdAt: "2026-11-21T10:00:00.000Z" },
    ],
  });
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

/**
 * A second window in its own browser context, with the same network rule as the fixture (only the instance) and its
 * console errors collected (checked by `expectNoConsoleErrors`).
 */
async function secondWindow(browser: Browser, baseURL: string): Promise<{ page: Page; consoleErrors: string[] }> {
  const context = await browser.newContext({ baseURL });
  await context.route("**/*", (route) => (new URL(route.request().url()).hostname === "127.0.0.1" ? route.fallback() : route.abort()));
  const page = await context.newPage();
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  return { page, consoleErrors };
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const editResult = (page: Page) => page.getByRole("button", { name: "Edit result" });
const summarize = (page: Page) => page.getByRole("button", { name: "Summarize with AI" });
const checkAgain = (page: Page) => page.getByRole("button", { name: "Check again" });
const lockBanner = (page: Page) => page.getByRole("status").filter({ hasText: MSG_011 });
const lockNote = (page: Page) => page.locator(".result-lock-note");
const resultField = (page: Page) => page.getByRole("textbox", { name: "Result (Markdown)" });
const resultContent = (page: Page) => page.locator(".result-content");
const draftNotice = (page: Page) => page.locator(".banner").filter({ hasText: "There is an unsaved AI draft for this node." });

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

async function attachScreenshot(page: Page, state: string) {
  const { width } = page.viewportSize()!;
  await test.info().attach(`${state}@${width}.png`, { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
}

/** Opens the plan and selects the row; waits for the heading of the node. */
async function openNode(page: Page, row: string, heading: string) {
  if (!page.url().includes(`/plans/${RAG.planId}`)) {
    const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
    await page.goto(`/plans/${RAG.planId}`);
    await consent;
  }
  await tree(page).getByRole("row", { name: row, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
}

const openEmbedding = (page: Page) => openNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");

/** Opens node 2.2 again: another node first, then 2.2 (a new GET of the node). */
async function reopenEmbedding(page: Page) {
  await openNode(page, "2.1 Chunking, No result yet", "2.1 Chunking");
  await openEmbedding(page);
}

/** UI-003.permission as DER-62-01 describes it. */
async function expectPermission(page: Page) {
  await expect(lockBanner(page)).toBeVisible();
  await expect(lockBanner(page).locator('[data-icon="info"]')).toHaveCount(1);
  await expect(lockBanner(page).getByRole("button", { name: "Check again" }).locator('[data-icon="check-again"]')).toHaveCount(1);
  await expect(lockNote(page)).toHaveText("being edited in another window");
  await expect(lockNote(page).locator('[data-icon="locked"]')).toHaveCount(1);
  for (const action of [editResult(page), summarize(page)]) {
    await expect(action).toHaveAttribute("aria-disabled", "true");
    await expect(action).toHaveAccessibleDescription("being edited in another window");
  }
}

test("AC-REQ-071-05, UI-003.permission (DER-62-01): window B shows the saved concept read-only while window A edits it; A keeps its unsaved line", async ({
  page,
  project,
  browser,
  baseURL,
}) => {
  await seed(project.dir);
  const a = await secondWindow(browser, baseURL!);
  await openEmbedding(a.page);
  await openEmbedding(page);

  // Window A adds the line and does not save.
  await editResult(a.page).click();
  await expect(resultField(a.page)).toHaveValue(CONCEPT_22);
  await resultField(a.page).fill(`${CONCEPT_22}\n${ADDED_LINE}`);

  // Window B opens 2.2 again: the saved concept without the line, read-only, with MSG-011.
  await reopenEmbedding(page);
  await expectPermission(page);
  await expect(resultContent(page)).toContainText("Embedding");
  await expect(resultContent(page)).toContainText("Open-Source-Modell");
  await expect(resultContent(page)).not.toContainText(ADDED_LINE);
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-003.permission");

  // Changing the heading is not possible in B: "Edit result" does not open UI-004 and sends nothing.
  const lockRequests: string[] = [];
  page.on("request", (request) => request.url().endsWith("/result-lock") && lockRequests.push(request.method()));
  await editResult(page).click({ force: true });
  await editResult(page).focus();
  await page.keyboard.press("Enter");
  await expect(resultField(page)).toHaveCount(0);
  await expect(lockBanner(page)).toBeVisible();
  expect(lockRequests).toEqual([]);

  // Window A opens 2.2 again (its tree row has the mark Draft for the edit): the edit with the line is still there.
  await openNode(a.page, "2.1 Chunking, No result yet", "2.1 Chunking");
  await openNode(a.page, "2.2 Embedding-Modell, Concept, Draft", "2.2 Embedding-Modell");
  await expect(resultField(a.page)).toHaveValue(`${CONCEPT_22}\n${ADDED_LINE}`);
  expect(a.consoleErrors).toEqual([]);
  await a.page.context().close();
});

test("UI-003.permission (DER-62-01, A-UX-05): title and objective of the node stay editable in the window without the lock", async ({
  page,
  project,
  browser,
  baseURL,
}) => {
  await seed(project.dir);
  const a = await secondWindow(browser, baseURL!);
  await openEmbedding(a.page);
  await editResult(a.page).click();
  await expect(resultField(a.page)).toBeVisible();

  await openEmbedding(page);
  await expectPermission(page);
  for (const action of ["Rename", "Edit objective"]) {
    await expect(page.getByRole("button", { name: action, exact: true })).not.toHaveAttribute("aria-disabled", "true");
  }

  await page.getByRole("button", { name: "Rename", exact: true }).click();
  await page.getByRole("dialog").getByRole("textbox", { name: "Title (required)" }).fill("Embedding");
  await page.getByRole("dialog").getByRole("button", { name: "Save title" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.2 Embedding");

  await page.getByRole("button", { name: "Edit objective", exact: true }).click();
  await page.getByRole("dialog").getByRole("textbox", { name: "Objective" }).fill("Welches Modell, welche Lizenz?");
  await page.getByRole("dialog").getByRole("button", { name: "Save objective" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Welches Modell, welche Lizenz?", { exact: true })).toBeVisible();

  // The result stays locked.
  await expectPermission(page);
  await expectNoAxeViolations(page);
  await a.page.context().close();
});

test.describe("with a 409 in the window without the lock", () => {
  test.use({ expectedConsoleErrors: [/status of 409/], ramifoldEnv: { RAMIFOLD_FAKE_SCENARIO: "slow_10s" } });

  test("UI-003 Check again (DER-62-02): Check again checks the lock anew; while it is held MSG-011 stays, once it is free the banner goes and both actions are active", async ({
    page,
    project,
    browser,
    baseURL,
  }) => {
    await seed(project.dir);
    const a = await secondWindow(browser, baseURL!);
    await openEmbedding(a.page);
    await editResult(a.page).click();
    await expect(resultField(a.page)).toBeVisible();

    await openEmbedding(page);
    await expectPermission(page);

    // Still held: the check asks the server, and MSG-011 stays.
    const held = page.waitForResponse((response) => response.request().method() === "GET" && response.url().endsWith("/result-lock"));
    await checkAgain(page).click();
    expect(await (await held).json()).toEqual({ resultLock: "other_window" });
    await expectPermission(page);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.permission-check-again");

    // Without "Check again" or opening the node again the view does not change, even if the lock were free now.
    // Releasing the lock follows with task #137; here the answer of the check stands in for it.
    await page.route("**/result-lock", (route) =>
      route.request().method() === "GET" ? route.fulfill({ json: { resultLock: "free" } }) : route.fallback(),
    );
    await page.waitForTimeout(500);
    await expectPermission(page);
    await checkAgain(page).click();
    await expect(lockBanner(page)).toHaveCount(0);
    await expect(lockNote(page)).toHaveCount(0);
    for (const action of [editResult(page), summarize(page)]) await expect(action).not.toHaveAttribute("aria-disabled", "true");
    await expect(editResult(page)).toBeFocused();
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.default-after-check-again");

    // The lock is in fact still held by A: "Edit result" asks the server and leads back to UI-003.permission (DER-62-03).
    await page.unroute("**/result-lock");
    const refused = page.waitForResponse((response) => response.request().method() === "POST" && response.url().endsWith("/result-lock"));
    await editResult(page).click();
    expect((await refused).status()).toBe(409);
    await expectPermission(page);
    await expect(resultField(page)).toHaveCount(0);
    await a.page.context().close();
  });

  test("UI-004.permission (DER-62-03): with an older view, Edit result gets 409 result_locked other_window; UI-004 does not open and UI-003.permission shows", async ({
    page,
    project,
    browser,
    baseURL,
  }) => {
    await seed(project.dir);
    const a = await secondWindow(browser, baseURL!);
    // B shows 2.2 while it is free, then A takes the lock.
    await openEmbedding(page);
    await expect(lockBanner(page)).toHaveCount(0);
    await openEmbedding(a.page);
    await editResult(a.page).click();
    await expect(resultField(a.page)).toBeVisible();

    const refused = page.waitForResponse((response) => response.request().method() === "POST" && response.url().endsWith("/result-lock"));
    await editResult(page).click();
    const answer = await refused;
    expect(answer.status()).toBe(409);
    expect(await answer.json()).toEqual({ error: { code: "result_locked", details: { reason: "other_window" } } });
    await expect(resultField(page)).toHaveCount(0);
    await expectPermission(page);
    await expect(resultContent(page)).toContainText("Open-Source-Modell");
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-004.permission");
    await a.page.context().close();
  });

  test("UI-004.permission (DER-62-03): with an older view, Review AI draft gets 409 result_locked other_window; UI-004 does not open and UI-003.permission shows", async ({
    page,
    project,
    browser,
    baseURL,
  }) => {
    await seed(project.dir);
    const a = await secondWindow(browser, baseURL!);
    const c = await a.page.context().newPage();
    // A leaves node 2 before the summary finishes, so it does not take the draft lock.
    await openNode(page, "2 Retrieval, Concept", "2 Retrieval");
    await openNode(a.page, "2 Retrieval, Concept", "2 Retrieval");
    await summarize(a.page).click();
    await openNode(a.page, "2.1 Chunking, No result yet", "2.1 Chunking");
    await expect(draftNotice(page).getByRole("button", { name: "Review AI draft" })).toBeVisible({ timeout: 20_000 });

    // Window C reviews the draft and so takes the lock.
    await openNode(c, "2 Retrieval, Concept, Draft", "2 Retrieval");
    await draftNotice(c).getByRole("button", { name: "Review AI draft" }).click();
    await expect(resultField(c)).toHaveValue(/Simulated draft of the result\./);

    // B still shows the notice from before: "Review AI draft" is refused and B shows UI-003.permission.
    const refused = page.waitForResponse((response) => response.request().method() === "POST" && response.url().endsWith("/result-lock"));
    await draftNotice(page).getByRole("button", { name: "Review AI draft" }).click();
    const answer = await refused;
    expect(answer.status()).toBe(409);
    expect(await answer.json()).toEqual({ error: { code: "result_locked", details: { reason: "other_window" } } });
    await expect(resultField(page)).toHaveCount(0);
    await expectPermission(page);
    await expect(resultContent(page)).toContainText(CONCEPT_2);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-004.permission-review-ai-draft");
    expect(a.consoleErrors).toEqual([]);
    await a.page.context().close();
  });
});

test.describe("with scenario slow_10s", () => {
  test.use({ ramifoldEnv: async ({ project }, use) => use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO: "slow_10s" }) });

  test("UI-003 during a summary (DER-62-04): taking the lock and saving are 409 result_locked summary_running, and Edit result and Summarize with AI are disabled in every window", async ({
    page,
    project,
    browser,
    baseURL,
  }) => {
    await seed(project.dir);
    const a = await secondWindow(browser, baseURL!);
    await openNode(a.page, "2 Retrieval, Concept", "2 Retrieval");
    // The headers of window B, for its own requests below (TechSpec 2.0).
    const nodeLoad = page.waitForRequest((request) => request.url().endsWith(`/nodes/${RAG.n2}`));
    await openNode(page, "2 Retrieval, Concept", "2 Retrieval");
    const headers = await (await nodeLoad).allHeaders();

    await summarize(a.page).click();
    for (const window of [a.page, page]) {
      await expect(window.getByRole("status").filter({ hasText: "AI request running in 2 Retrieval" })).toBeVisible();
      for (const action of [editResult(window), summarize(window)]) await expect(action).toHaveAttribute("aria-disabled", "true");
      await expect(lockBanner(window)).toHaveCount(0);
    }
    // A window that opens the node while the summary runs gets summary_running in the node detail.
    const c = await a.page.context().newPage();
    await openNode(c, "2 Retrieval, Concept, AI running", "2 Retrieval");
    for (const action of [editResult(c), summarize(c)]) await expect(action).toHaveAttribute("aria-disabled", "true");

    const own = {
      "x-ramifold-instance": headers["x-ramifold-instance"]!,
      "x-ramifold-window": headers["x-ramifold-window"]!,
      "content-type": "application/json",
    };
    const url = `/api/plans/${RAG.planId}/nodes/${RAG.n2}`;
    const locked = { error: { code: "result_locked", details: { reason: "summary_running" } } };
    const take = await page.request.post(`${url}/result-lock`, { headers: { ...own, "x-ramifold-request-id": crypto.randomUUID() }, data: {} });
    expect([take.status(), await take.json()]).toEqual([409, locked]);
    const save = await page.request.post(`${url}/results`, {
      headers: { ...own, "x-ramifold-request-id": crypto.randomUUID() },
      data: { status: "concept", content: "x", basis: "saved", aiDraftId: null },
    });
    expect([save.status(), await save.json()]).toEqual([409, locked]);
    const check = await page.request.get(`${url}/result-lock`, { headers: { "x-ramifold-instance": own["x-ramifold-instance"], "x-ramifold-window": own["x-ramifold-window"] } });
    expect(await check.json()).toEqual({ resultLock: "summary_running" });

    // "Edit result" does not open UI-004 while the summary runs.
    await editResult(page).click({ force: true });
    await expect(resultField(page)).toHaveCount(0);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.summary-running");
    await a.page.context().close();
  });
});

test.describe("with a summary that fails after 10 seconds", () => {
  test.use({
    ramifoldEnv: async ({ project }, use) => {
      const scenarioFile = path.join(project.dir, "scenario.json");
      const failing = [{ type: "init" }, { type: "reply", parts: 10, partMs: 1000, stopAfter: 10 }, { type: "error", message: "Connection error: fetch failed" }];
      await fsp.writeFile(scenarioFile, JSON.stringify({ requests: [], default: { actions: failing } }));
      await use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile });
    },
  });

  test("FIND-251-01 (TechSpec 2.10 Ende): windows that opened the node during the summary have Edit result and Summarize with AI active again once it failed", async ({
    page,
    project,
    browser,
    baseURL,
  }) => {
    await seed(project.dir);
    const a = await secondWindow(browser, baseURL!);
    await openNode(a.page, "2 Retrieval, Concept", "2 Retrieval");
    await summarize(a.page).click();

    // B opens the node while the summary runs (summary_running in the node detail); A changes the node and comes back.
    await openNode(page, "2 Retrieval, Concept, AI running", "2 Retrieval");
    await openNode(a.page, "2.1 Chunking, No result yet", "2.1 Chunking");
    await openNode(a.page, "2 Retrieval, Concept, AI running", "2 Retrieval");
    for (const window of [a.page, page]) {
      for (const action of [editResult(window), summarize(window)]) await expect(action).toHaveAttribute("aria-disabled", "true");
    }

    await expect(a.page.getByRole("alert").filter({ hasText: "The AI request failed." })).toBeVisible({ timeout: 20_000 });
    for (const window of [a.page, page]) {
      await expect(window.getByRole("status").filter({ hasText: "AI request running" })).toHaveCount(0);
      for (const action of [editResult(window), summarize(window)]) await expect(action).not.toHaveAttribute("aria-disabled", "true");
      await expect(lockBanner(window)).toHaveCount(0);
    }
    // The result is editable again: B takes the lock and UI-004 opens with the saved concept.
    await editResult(page).click();
    await expect(resultField(page)).toHaveValue(CONCEPT_2);
    await expectNoAxeViolations(page);
    await a.page.context().close();
  });
});

test.describe("with an unexpected error while taking the lock", () => {
  test.use({ expectedConsoleErrors: [/status of 500/] });

  test("FIND-251-02 (TechSpec 2.0): 500 internal_error on POST result-lock shows MSG-002 with cause unknown; UI-004 does not open", async ({ page, project }) => {
    await seed(project.dir);
    await openEmbedding(page);
    await page.route("**/result-lock", (route) =>
      route.request().method() === "POST"
        ? route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: { code: "internal_error" } }) })
        : route.fallback(),
    );

    await editResult(page).click();
    await expect(page.getByRole("alert")).toHaveText(
      "Your change was not saved. Cause: An unknown error occurred. Details are in the terminal and the error log. Your input is still here; you can try again.",
    );
    await expect(resultField(page)).toHaveCount(0);
    await expect(lockBanner(page)).toHaveCount(0);
    await expectNoAxeViolations(page);

    // "Edit result" again is the retry: once the lock can be taken, UI-004 opens and MSG-002 goes.
    await page.unroute("**/result-lock");
    await editResult(page).click();
    await expect(resultField(page)).toHaveValue(CONCEPT_22);
    await expect(page.getByRole("alert")).toHaveCount(0);
  });
});
