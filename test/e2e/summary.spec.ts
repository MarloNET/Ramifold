import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page, Request } from "@playwright/test";
import { withoutOutline } from "../helpers/plan-outline";
import { startRamifold } from "../helpers/ramifold-process";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest } from "./fixtures";

// "Summarize with AI" and the AI draft in UI-004 (task #129, story #57): UI-003 section "Result" (action, disabled
// state, running indicator), UI-004 with "AI draft, not saved yet", saving and discarding the draft, and UI-009 before
// the first request. docs/ux/screens/UI-003-workspace/screen.md, UI-004-result-editor/screen.md,
// UI-009-data-notice/screen.md; TechSpec 2.5, 2.10, 2.11. AC-REQ-041-01, AC-REQ-041-02, DER-57-01, DER-57-02,
// DER-57-04.

/** fake-claude records every run in the project folder (outside `.ramifold/`). */
const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record") }),
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RBP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RBA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RBA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RBA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RBA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RBA4",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9RBA5",
};
const FIXED_PLAN_22 = "Wir nutzen bge-m3 als Embedding-Modell.";
const CONCEPT_2 = "Hybrid-Suche mit BM25 (Konzept)";
/** First line of the summary of scenario `demo` (tools/fake-claude/scenarios.mjs). */
const DRAFT_START = "## Result\n\nSimulated draft of the result.";

async function seed(projectFolder: string, options: { consent?: boolean } = {}) {
  await writeSeedArea(projectFolder);
  const question = "01JDQ7Z8M3A6Y2W4X5V7T9RBQ0";
  const answer = "01JDQ7Z8M3A6Y2W4X5V7T9RBQ1";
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
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RBR1", nodeId: RAG.n2, status: "concept", content: CONCEPT_2, createdAt: "2026-11-20T10:00:00.000Z" },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RBR2", nodeId: RAG.n22, status: "fixed", content: FIXED_PLAN_22, createdAt: "2026-11-19T10:00:00.000Z" },
    ],
    chats: [
      {
        id: "01JDQ7Z8M3A6Y2W4X5V7T9RBC0",
        nodeId: RAG.n2,
        createdAt: "2026-11-24T09:42:00.000Z",
        events: [
          { t: "planner_message", id: question, text: "Wie kombinieren wir die Suche?", at: "2026-11-24T09:42:00.000Z" },
          { t: "ai_start", id: answer, replyTo: question, sessionRebuilt: false, at: "2026-11-24T09:42:05.000Z" },
          { t: "ai_text", id: answer, text: "Mit BM25 und Vektoren." },
          { t: "ai_end", id: answer, status: "complete", at: "2026-11-24T09:42:20.000Z" },
        ],
      },
    ],
  });
  if (options.consent !== false) {
    await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
    await fsp.writeFile(
      path.join(projectFolder, ".ramifold", "local", "consent.json"),
      JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
    );
  }
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const editResult = (page: Page) => page.getByRole("button", { name: "Edit result" });
const summarize = (page: Page) => page.getByRole("button", { name: "Summarize with AI" });
const runningIndicator = (page: Page) => page.getByRole("status").filter({ hasText: "AI request running in 2 Retrieval" });
const resultField = (page: Page) => page.getByRole("textbox", { name: "Result (Markdown)" });
const dataNotice = (page: Page) => page.getByRole("dialog", { name: "Your content is sent to the AI provider" });

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

async function attachScreenshot(page: Page, state: string) {
  const { width } = page.viewportSize()!;
  await test.info().attach(`${state}@${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
}

/** Opens the plan and node 2 Retrieval and waits until the consent of the window is loaded. */
async function openRetrieval(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
  // Below 1024 px the tree starts closed (TechSpec 2.19, B-1).
  if (page.viewportSize()!.width < 1024) await page.getByRole("button", { name: /^Show plan/ }).click();
  await tree(page).getByRole("row", { name: "2 Retrieval, Concept", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 Retrieval");
}

/** Every POST of the page to …/summary/request. */
function recordRequests(page: Page): string[] {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/summary/request")) requests.push(request.postData() ?? "");
  });
  return requests;
}

async function records(projectFolder: string): Promise<Array<{ stdin: string; context: string }>> {
  const dir = path.join(projectFolder, "record");
  const names = (await fsp.readdir(dir).catch(() => [] as string[])).filter((name) => /^\d+\.json$/.test(name)).sort();
  return Promise.all(names.map(async (name) => JSON.parse(await fsp.readFile(path.join(dir, name), "utf8"))));
}

test.describe("with scenario slow_10s", () => {
  test.use({ ramifoldEnv: async ({ project }, use) => use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO: "slow_10s" }) });

  test("DER-57-01: while the summary runs, Edit result and Summarize with AI are aria-disabled in every window, with the running indicator", async ({
    page,
    context,
    project,
  }) => {
    await seed(project.dir);
    const other = await context.newPage();
    await openRetrieval(page);
    await openRetrieval(other);

    await summarize(page).click();
    for (const window of [page, other]) {
      await expect(runningIndicator(window)).toBeVisible();
      await expect(runningIndicator(window).locator('[data-icon="ai-running"]')).toBeVisible();
      await expect(editResult(window)).toHaveAttribute("aria-disabled", "true");
      await expect(summarize(window)).toHaveAttribute("aria-disabled", "true");
    }
    // The result stays readable; "Edit result" does not open the editor while the summary runs.
    await expect(page.locator(".result-content")).toContainText(CONCEPT_2);
    await editResult(other).click({ force: true });
    await expect(resultField(other)).toHaveCount(0);
    await expectNoAxeViolations(page);
    await expectNoAxeViolations(other);
  });
});

test("AC-REQ-041-01, AC-REQ-041-02, DER-57-01: the agent gets the fixed plan of 2.2; UI-004 opens with the editable draft and 'AI draft, not saved yet'; result status and chat of 2 stay unchanged", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  const requests = recordRequests(page);
  await openRetrieval(page);
  await expect(page.locator(".chat-message")).toHaveCount(2);

  await summarize(page).click();
  await expect(runningIndicator(page)).toBeVisible();
  expect(requests).toEqual([JSON.stringify({ replaceConfirmed: false })]);

  // UI-004 with the draft: the mark, the draft editable in "Result (Markdown)", focus in the field.
  await expect(page.getByRole("status").filter({ hasText: "AI draft, not saved yet" })).toBeVisible();
  await expect(resultField(page)).toHaveValue(new RegExp(`^${DRAFT_START.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
  await expect(resultField(page)).toBeEditable();
  await expect(resultField(page)).toBeFocused();
  await expect(page.getByRole("region", { name: "Preview" }).getByRole("heading", { name: "Result" })).toBeVisible();
  await expectNoAxeViolations(page);

  // AC-REQ-041-01: the simulated agent got the fixed plan of child 2.2 in its context; the task on stdin.
  const [run] = await records(project.dir);
  expect(run!.context).toContain(`<child number="2.2" title="Embedding-Modell">`);
  expect(run!.context).toContain(`<result status="fixed plan">${FIXED_PLAN_22}</result>`);
  expect(withoutOutline(run!.stdin)).toMatch(/^Write the result of the current node 2 Retrieval as Markdown\./);

  // AC-REQ-041-02: the result status of 2 is unchanged and its chat has no new message.
  await expect(tree(page).getByRole("row", { name: "2 Retrieval, Concept, Draft", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await tree(page).getByRole("row", { name: "2.1 Chunking, No result yet", exact: true }).click();
  await tree(page).getByRole("row", { name: "2 Retrieval, Concept, Draft", exact: true }).click();
  await page.getByRole("button", { name: "Review AI draft" }).click();
  await expect(resultField(page)).toHaveValue(/Simulated draft of the result\./);
  await page.getByRole("dialog", { name: "Edit result", exact: true }).getByRole("button", { name: "Discard draft" }).click();
  await page.getByRole("alertdialog", { name: "Discard the draft?" }).getByRole("button", { name: "Discard draft" }).click();
  await expect(page.locator(".result-content")).toContainText(CONCEPT_2);
  await expect(page.locator(".chat-message")).toHaveCount(2);
});

test("DER-57-02: Save as fixed plan from the AI draft saves with basis ai_draft and its id and removes the draft; Discard draft removes it after the question", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openRetrieval(page);

  // Save as fixed plan: basis ai_draft with the id, the editor closes as in UI-004.
  await summarize(page).click();
  await expect(resultField(page)).toHaveValue(/Simulated draft of the result\./);
  await resultField(page).press("Control+End");
  await resultField(page).pressSequentially("\n\nGeprüft.");
  const saved = page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith("/results"));
  await page.getByRole("button", { name: "Save as fixed plan" }).click();
  const body = JSON.parse((await saved).postData()!) as Record<string, unknown>;
  expect(body).toMatchObject({ status: "fixed", basis: "ai_draft", aiDraftId: expect.stringMatching(/^[0-9A-HJKMNP-TV-Z]{26}$/) });
  expect(body.content).toMatch(/Geprüft\.$/);
  await expect(page.locator(".toast").filter({ hasText: "Saved as fixed plan" })).toBeVisible();
  await expect(resultField(page)).toHaveCount(0);
  await expect(page.locator(".result-content")).toContainText("Geprüft.");
  await expect(tree(page).getByRole("row", { name: "2 Retrieval, Fixed plan", exact: true })).toBeVisible();
  await expectNoAxeViolations(page);

  // The draft is gone: a new summary needs no confirmation to replace (202, not 409 replace_confirmation_required).
  const requested = page.waitForResponse((response) => response.url().endsWith("/summary/request"));
  await summarize(page).click();
  expect((await requested).status()).toBe(202);
  await expect(resultField(page)).toHaveValue(/Simulated draft of the result\./);

  // Discard draft after a change: the question "Discard the draft?", then the draft is removed in the instance.
  await resultField(page).fill("Geändert");
  await page.getByRole("dialog", { name: "Edit result", exact: true }).getByRole("button", { name: "Discard draft" }).click();
  const question = page.getByRole("alertdialog", { name: "Discard the draft?" });
  await expect(question).toBeVisible();
  await expect(question.getByRole("button", { name: "Keep editing" })).toBeFocused();
  await expectNoAxeViolations(page);
  const discarded = page.waitForRequest((request) => request.method() === "DELETE" && request.url().endsWith("/result-lock"));
  await question.getByRole("button", { name: "Discard draft" }).click();
  expect(JSON.parse((await discarded).postData()!)).toEqual({ discardAiDraftId: expect.stringMatching(/^[0-9A-HJKMNP-TV-Z]{26}$/) });
  await expect(resultField(page)).toHaveCount(0);
  // Back to the button that brought the AI draft into UI-004 (DER-355-01).
  await expect(summarize(page)).toBeFocused();
  await expect(page.locator(".result-content")).toContainText("Geprüft.");
  const again = page.waitForResponse((response) => response.url().endsWith("/summary/request"));
  await summarize(page).click();
  expect((await again).status()).toBe(202);
});

test("DER-57-02, DER-350-01: Discard draft of an unedited AI draft asks and removes the draft; Save as concept from the AI draft saves with basis ai_draft and its id", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openRetrieval(page);

  // Discard draft unchanged: its text differs from the saved result, so the question comes (TechSpec v0.31 2.5
  // "Verwerfen"; until v0.30 without a question); the draft is removed in the instance and the editor closes.
  await summarize(page).click();
  await expect(resultField(page)).toHaveValue(/Simulated draft of the result\./);
  const discarded = page.waitForRequest((request) => request.method() === "DELETE" && request.url().endsWith("/result-lock"));
  await page.getByRole("dialog", { name: "Edit result", exact: true }).getByRole("button", { name: "Discard draft" }).click();
  await page.getByRole("alertdialog", { name: "Discard the draft?" }).getByRole("button", { name: "Discard draft" }).click();
  expect(JSON.parse((await discarded).postData()!)).toEqual({ discardAiDraftId: expect.stringMatching(/^[0-9A-HJKMNP-TV-Z]{26}$/) });
  await expect(page.getByRole("alertdialog", { name: "Discard the draft?" })).toHaveCount(0);
  await expect(resultField(page)).toHaveCount(0);
  // Back to the button that brought the AI draft into UI-004 (DER-355-01).
  await expect(summarize(page)).toBeFocused();
  await expect(page.locator(".result-content")).toContainText(CONCEPT_2);

  // The draft is gone: a new summary needs no confirmation to replace (202, not 409 replace_confirmation_required).
  const requested = page.waitForResponse((response) => response.url().endsWith("/summary/request"));
  await summarize(page).click();
  expect((await requested).status()).toBe(202);
  await expect(resultField(page)).toHaveValue(/Simulated draft of the result\./);

  // Save as concept: basis ai_draft with the id, the editor closes as in UI-004.
  const saved = page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith("/results"));
  await page.getByRole("button", { name: "Save as concept" }).click();
  const body = JSON.parse((await saved).postData()!) as Record<string, unknown>;
  expect(body).toMatchObject({ status: "concept", basis: "ai_draft", aiDraftId: expect.stringMatching(/^[0-9A-HJKMNP-TV-Z]{26}$/) });
  expect(String(body.content).startsWith(DRAFT_START)).toBe(true);
  await expect(page.locator(".toast").filter({ hasText: "Saved as concept" })).toBeVisible();
  await expect(resultField(page)).toHaveCount(0);
  await expect(page.locator(".result-content")).toContainText("Simulated draft of the result.");
  await expect(tree(page).getByRole("row", { name: "2 Retrieval, Concept", exact: true })).toBeVisible();
  await expectNoAxeViolations(page);
  const again = page.waitForResponse((response) => response.url().endsWith("/summary/request"));
  await summarize(page).click();
  expect((await again).status()).toBe(202);
});

test("DER-57-04: without confirmed data notice Summarize with AI opens UI-009; Cancel and ESC send nothing; after Continue the request runs", async ({
  page,
  project,
}) => {
  await seed(project.dir, { consent: false });
  const requests = recordRequests(page);
  await openRetrieval(page);

  await summarize(page).click();
  await expect(dataNotice(page)).toBeVisible();
  await expect(dataNotice(page).getByRole("checkbox", { name: "I understand and want to continue" })).toBeVisible();
  await expectNoAxeViolations(page);
  await dataNotice(page).getByRole("button", { name: "Cancel" }).click();
  await expect(dataNotice(page)).toBeHidden();
  await summarize(page).click();
  await expect(dataNotice(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dataNotice(page)).toBeHidden();
  expect(requests).toEqual([]);
  expect(await records(project.dir)).toEqual([]);

  await summarize(page).click();
  await dataNotice(page).getByRole("checkbox", { name: "I understand and want to continue" }).check();
  await dataNotice(page).getByRole("button", { name: "Continue" }).click();
  await expect(dataNotice(page)).toBeHidden();
  await expect(page.getByRole("status").filter({ hasText: "AI draft, not saved yet" })).toBeVisible();
  expect(requests).toEqual([JSON.stringify({ replaceConfirmed: false })]);
});

test.describe("own summary completion in the project list", () => {
  test.use({ ramifoldEnv: { RAMIFOLD_FAKE_SCENARIO: "slow_10s" } });

  for (const viewport of [{ width: 1280, height: 800 }, { width: 640, height: 400 }]) {
    test(`UI-003.default / UI-004.default (DER-59-08, F-SUM-09b): an unedited draft arrives in Projects at ${viewport.width}px`, async ({
      page,
      context,
      project,
    }) => {
      await seed(project.dir);
      await page.setViewportSize(viewport);
      // Observe the event on the initiating window's existing stream, including when its workspace is unmounted.
      await page.addInitScript((nodeId) => {
        const NativeEventSource = window.EventSource;
        window.EventSource = class extends NativeEventSource {
          constructor(url: string | URL, options?: EventSourceInit) {
            super(url, options);
            this.addEventListener("ai_request_finished", (event: MessageEvent<string>) => {
              const { kind, outcome, nodeId: finishedNodeId } = JSON.parse(event.data);
              if (kind === "summarize" && outcome === "complete" && finishedNodeId === nodeId) {
                document.documentElement.dataset.summaryCompleted = nodeId;
              }
            });
          }
        };
      }, RAG.n22);
      const other = await context.newPage();
      await other.setViewportSize(viewport);
      const row = (window: Page, hasDraft: boolean) => tree(window).getByRole("row", {
        name: `2.2 Embedding-Modell, Fixed plan${hasDraft ? ", Draft" : ""}`,
        exact: true,
      });
      for (const window of [page, other]) {
        await openRetrieval(window);
        await row(window, false).click();
        await expect(window.getByRole("heading", { level: 1 })).toHaveText("2.2 Embedding-Modell");
      }
      await expect(resultField(page)).toHaveCount(0);

      const nodePath = `/api/plans/${RAG.planId}/nodes/${RAG.n22}`;
      const backgroundCalls: string[] = [];
      const record = (request: Request) => {
        const { pathname } = new URL(request.url());
        const method = request.method();
        if ((/\/api\/plans\/[^/]+\/nodes\/[^/]+$/.test(pathname) && method === "GET") ||
          (pathname.endsWith("/result-lock") && (method === "POST" || method === "DELETE"))) {
          backgroundCalls.push(`${method} ${pathname}`);
        }
      };
      const accepted = page.waitForResponse((response) =>
        response.url().endsWith(nodePath + "/summary/request") && response.status() === 202);
      // Below 1024 px the result is a drawer, opened with "Result" in the node header (TechSpec 2.19).
      const openDrawer = async (window: Page) => {
        if (viewport.width < 1024) await window.getByRole("button", { name: /^Result, / }).click();
      };
      await openDrawer(page);
      await summarize(page).click();
      await accepted;
      if (viewport.width < 1024) await page.keyboard.press("Escape");
      page.on("request", record);
      await page.getByRole("link", { name: "Projects" }).click();
      const projectLink = page.getByRole("link", { name: "Eigenes produktives RAG" });
      await expect(projectLink).toBeVisible();

      // Hang limit above the central 15 s (TechSpec 4.1 (a)): waits for the end of an AI run of 5 s to 10 s.
      await expect(page.locator("html")).toHaveAttribute("data-summary-completed", RAG.n22, { timeout: 20_000 });
      await expect(row(other, true)).toBeVisible();
      await expect(projectLink).toBeVisible();
      expect(backgroundCalls).toEqual([]);
      page.off("request", record);

      await projectLink.click();
      if (viewport.width < 1024) await page.getByRole("button", { name: /^Show plan/ }).click();
      await row(page, true).click();
      await openDrawer(page);
      const notice = page.locator(".banner").filter({ hasText: "There is an unsaved AI draft for this node." });
      await expect(notice.getByRole("button", { name: "Review AI draft" })).toBeVisible();
      await expect(resultField(page)).toHaveCount(0);
      await expectNoAxeViolations(page);
      await notice.scrollIntoViewIfNeeded();
      await attachScreenshot(page, "UI-003.default-draft-after-projects");

      await openDrawer(other);
      await other.getByRole("button", { name: "Review AI draft" }).click();
      await expect(resultField(other)).toHaveValue(/Simulated draft of the result\./);
      await expect(other.getByRole("status").filter({ hasText: "AI draft, not saved yet" })).toBeVisible();
      await expectNoAxeViolations(other);
      await attachScreenshot(other, "UI-004.default-ai-draft-after-projects");
    });
  }
});

// Review finding CR-278-01 (TechSpec 2.10 "Ende im auslösenden Fenster"): the end arrives before the `202` answer; the
// initiating window still takes the lock first and loads the node once, then opens UI-004.
test("UI-004.default (DER-59-08): an own end before the 202 answer takes the lock before loading the node", async ({ page, project }) => {
  await seed(project.dir);
  await page.addInitScript(() => {
    const NativeEventSource = window.EventSource;
    window.EventSource = class extends NativeEventSource {
      constructor(url: string | URL, options?: EventSourceInit) {
        super(url, options);
        this.addEventListener("ai_request_finished", () => {
          document.documentElement.dataset.summaryFinished = "true";
        });
      }
    };
  });
  await openRetrieval(page);
  await expect(page.locator(".result-content")).toContainText(CONCEPT_2);

  const nodePath = `/api/plans/${RAG.planId}/nodes/${RAG.n2}`;
  const calls: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if ((pathname === nodePath && request.method() === "GET") || pathname === nodePath + "/result-lock") {
      calls.push(`${request.method()} ${pathname}`);
    }
  });
  // Hold the `202` answer until the end of the request has reached the window.
  await page.route(`**${nodePath}/summary/request`, async (route) => {
    const response = await route.fetch();
    await expect(page.locator("html")).toHaveAttribute("data-summary-finished", "true");
    await route.fulfill({ response });
  });

  await summarize(page).click();
  await expect(page.getByRole("status").filter({ hasText: "AI draft, not saved yet" })).toBeVisible();
  await expect(resultField(page)).toHaveValue(/Simulated draft of the result\./);
  expect(calls).toEqual([`POST ${nodePath}/result-lock`, `GET ${nodePath}`]);
});

test.describe("draft preservation while a summary finishes", () => {
  test.use({ ramifoldEnv: async ({ project }, use) => use({ RAMIFOLD_FAKE_SCENARIO: "slow_10s", RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record") }) });

  test("UI-003.default (AC-REQ-073-01, DER-58-01, DER-58-02): the draft survives node changes and Review AI draft opens UI-004", async ({ page, project }) => {
    await seed(project.dir);
    await openRetrieval(page);
    await summarize(page).click();
    await expect(runningIndicator(page)).toBeVisible();
    await tree(page).getByRole("row", { name: "3 Auswertung, No result yet", exact: true }).click();
    // Hang limit above the central 15 s (TechSpec 4.1 (a)): waits for the end of an AI run of 5 s to 10 s.
    await expect(tree(page).getByRole("row", { name: "2 Retrieval, Concept, Draft", exact: true })).toBeVisible({ timeout: 20_000 });
    await tree(page).getByRole("row", { name: "2 Retrieval, Concept, Draft", exact: true }).click();
    const notice = page.locator(".banner").filter({ hasText: "There is an unsaved AI draft for this node." });
    await expect(notice).toBeVisible();
    await expect(notice.locator('[data-icon="info"]')).toHaveCount(1);
    await expect(notice.getByRole("button", { name: "Review AI draft" })).toBeVisible();
    await expect(page.locator(".result-content")).toContainText(CONCEPT_2);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.default-draft");
    await notice.getByRole("button", { name: "Review AI draft" }).click();
    await expect(resultField(page)).toHaveValue(/Simulated draft of the result\./);
    await expect(page.getByRole("status").filter({ hasText: "AI draft, not saved yet" })).toBeVisible();
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-004.default-ai-draft");
  });
});

test.describe("draft mark in every window", () => {
  test.use({ ramifoldEnv: async ({ project }, use) => use({ RAMIFOLD_FAKE_SCENARIO: "slow_10s", RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record") }) });

  test("UI-003.default (DER-58-01, DER-58-02): a summary started in one window marks the tree row with Draft in every open window, and a window showing the node gets the info banner", async ({
    page,
    context,
    project,
  }) => {
    await seed(project.dir);
    const elsewhere = await context.newPage();
    const showing = await context.newPage();
    await openRetrieval(page);
    await openRetrieval(elsewhere);
    await tree(elsewhere).getByRole("row", { name: "3 Auswertung, No result yet", exact: true }).click();
    await expect(elsewhere.getByRole("heading", { level: 1 })).toHaveText("3 Auswertung");
    await openRetrieval(showing);

    await summarize(page).click();
    // Leave the node before completion so the draft is available in the window still showing it.
    await tree(page).getByRole("row", { name: "3 Auswertung, No result yet", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("3 Auswertung");

    // Without reloading: the other windows mark the row, with "Draft" after the status word in the accessible name.
    for (const window of [elsewhere, showing]) {
      const row = tree(window).getByRole("row", { name: "2 Retrieval, Concept, Draft", exact: true });
      // Hang limit above the central 15 s (TechSpec 4.1 (a)): waits for the end of an AI run of 5 s to 10 s.
      await expect(row).toBeVisible({ timeout: 20_000 });
      await expect(row.locator('[data-icon="draft"]')).toHaveCount(1);
      await expectNoAxeViolations(window);
    }
    await attachScreenshot(elsewhere, "UI-003.default-draft-other-window");
    const notice = showing.locator(".banner").filter({ hasText: "There is an unsaved AI draft for this node." });
    await expect(notice.getByRole("button", { name: "Review AI draft" })).toBeVisible();
    await expect(showing.locator(".result-content")).toContainText(CONCEPT_2);
  });
});

test("UI-003.default (DER-58-02): after saving the AI draft no info banner shows for the consumed draft, even while the node loads again slowly", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openRetrieval(page);
  await summarize(page).click();
  await expect(resultField(page)).toHaveValue(/Simulated draft of the result\./);

  // Hold every later GET of node 2 until the checks below are done.
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  let held = 0;
  await page.route(`**/api/plans/${RAG.planId}/nodes/${RAG.n2}`, async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    held++;
    await released;
    await route.continue();
  });

  await page.getByRole("button", { name: "Save as concept" }).click();
  await expect(page.locator(".toast").filter({ hasText: "Saved as concept" })).toBeVisible();
  await expect(resultField(page)).toHaveCount(0);
  await expect(page.locator(".result-content")).toContainText("Simulated draft of the result.");
  await expect.poll(() => held).toBeGreaterThan(0);
  await expect(page.getByText("There is an unsaved AI draft for this node.")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Review AI draft" })).toHaveCount(0);
  await expect(tree(page).getByRole("row", { name: "2 Retrieval, Concept", exact: true })).toBeVisible();

  const reloaded = page.waitForResponse((response) => response.request().method() === "GET" && response.url().endsWith(`/nodes/${RAG.n2}`));
  release();
  await reloaded;
  await expect(page.getByRole("button", { name: "Review AI draft" })).toHaveCount(0);
  await expectNoAxeViolations(page);
});

test("UI-004.default (AC-REQ-073-02, DER-58-01, DER-58-03): a window keeps its edited result through node and list navigation", async ({ page, project }) => {
  await seed(project.dir);
  await page.goto(`/plans/${RAG.planId}`);
  await tree(page).getByRole("row", { name: "2.2 Embedding-Modell, Fixed plan", exact: true }).click();
  await editResult(page).click();
  const changed = `${FIXED_PLAN_22}\nBM25 als Fallback`;
  await resultField(page).fill(changed);
  await page.keyboard.press("Escape");
  await tree(page).getByRole("row", { name: "3 Auswertung, No result yet", exact: true }).click();
  await expect(tree(page).getByRole("row", { name: "2.2 Embedding-Modell, Fixed plan, Draft", exact: true })).toBeVisible();
  await tree(page).getByRole("row", { name: "2.2 Embedding-Modell, Fixed plan, Draft", exact: true }).click();
  await page.getByRole("button", { name: "Continue editing" }).click();
  await expect(resultField(page)).toHaveValue(changed);
  await expect(page.getByText("Unsaved changes", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Projects" }).click();
  await page.getByRole("link", { name: "Eigenes produktives RAG" }).click();
  await tree(page).getByRole("row", { name: "2.2 Embedding-Modell, Fixed plan, Draft", exact: true }).click();
  await page.getByRole("button", { name: "Continue editing" }).click();
  await expect(resultField(page)).toHaveValue(changed);
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-004.default-unsaved-changes");
  const dialogs: string[] = [];
  page.on("dialog", (dialog) => { dialogs.push(dialog.type()); void dialog.accept(); });
  await page.reload();
  expect(dialogs).toContain("beforeunload");
  await tree(page).getByRole("row", { name: "2.2 Embedding-Modell, Fixed plan", exact: true }).click();
  await expect(resultField(page)).toHaveCount(0);
  await expect(page.locator(".result-content")).toContainText(FIXED_PLAN_22);
});

test("UI-003.default (AC-REQ-073-05): restarting drops the AI draft and preserves saved concept A", async ({ page, project, ramifold }) => {
  await seed(project.dir);
  await openRetrieval(page);
  await summarize(page).click();
  await expect(resultField(page)).toHaveValue(/Simulated draft of the result\./);
  page.on("dialog", (dialog) => void dialog.accept());
  await page.goto("about:blank");
  await ramifold.stop();
  const restarted = await startRamifold({ folder: project.dir });
  try {
    await page.goto(`${restarted.url}/plans/${RAG.planId}`);
    await tree(page).getByRole("row", { name: "2 Retrieval, Concept", exact: true }).click();
    await expect(page.locator(".result-content")).toContainText(CONCEPT_2);
    await expect(resultField(page)).toHaveCount(0);
    await expect(page.getByText("There is an unsaved AI draft for this node.")).toHaveCount(0);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.default-after-restart");
  } finally {
    await page.goto("about:blank");
    await restarted.stop();
  }
});
