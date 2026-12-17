import fsp from "node:fs/promises";
import path from "node:path";
import type { Browser, Locator, Page } from "@playwright/test";
import { startRamifold } from "../helpers/ramifold-process";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, expectGreyedOutActions, expectNoAxeViolations, nodeAction, ramifoldTest } from "./fixtures";

// "Use in result" at complete AI answers (task #343, story #342; TechSpec 2.17, 6 F-ADO-01 to -03, -08): the menu at the
// answer, the result edit of this window in UI-004 with "Unsaved changes" and "Started from the message of 10:31",
// nothing saved, no AI request, no UI-010, no data notice. AC-REQ-075-07 (append to an own edit) is checked by the
// component test `use-in-result-action.test.tsx` and in the browser by `replace-chat-answer.spec.ts` (task #346, with UI-010).
// Not available (task #348, story #347; F-ADO-07, F-ADO-09; UI-003 permission, summarizing, read-only, server-down, deleted
// node): `aria-disabled` with the reason, nothing sent; a stale window learns it from the answer of the server.

/** fake-claude records every run in the project folder (outside `.ramifold/`): no file means no AI request. */
const test = ramifoldTest.extend<{ agentScenario: string }>({
  agentScenario: ["demo", { option: true }],
  ramifoldEnv: async ({ project, agentScenario }, use) =>
    use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO: agentScenario }),
});

// The times of the chat are shown in Europe/Berlin: 09:31Z is 10:31.
test.use({ timezoneId: "Europe/Berlin" });

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RYP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RYA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RYA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RYA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RYA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RYA4",
  n23: "01JDQ7Z8M3A6Y2W4X5V7T9RYA5",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9RYA6",
  n31: "01JDQ7Z8M3A6Y2W4X5V7T9RYA7",
};
const SAVED = "## Auswahl\nbge-m3 als Kandidat";
const ANSWER = "## Kosten\nSelbst gehostet ca. 40 € im Monat";
/** Text of the answer of 10:31 as the chat renders it (Markdown). */
const ANSWER_SHOWN = "Selbst gehostet ca. 40 € im Monat";
const OLDER_ANSWER = "bge-m3 und e5-large kommen in Frage.";
const RERANK_ANSWER = "Cross-Encoder verwenden";
const id = (n: number) => `01JDQ7Z8M3A6Y2W4X5V7T9RY${n}`;

/** Question and answer as chat lines; `status` and `text` of the answer as given (TechSpec 3.1). */
function exchange(n: number, question: string, answer: { text: string; status: string; cause?: string }, at: string): Record<string, unknown>[] {
  const [q, a] = [id(n), id(n + 1)];
  return [
    { t: "planner_message", id: q, text: question, at },
    { t: "ai_start", id: a, replyTo: q, sessionRebuilt: false, at },
    ...(answer.text === "" ? [] : [{ t: "ai_text", id: a, text: answer.text }]),
    { t: "ai_end", id: a, status: answer.status, ...(answer.cause === undefined ? {} : { cause: answer.cause }), at },
  ];
}

/** The starting situation of story #342; with `consent` the data notice is confirmed in this folder. */
async function seed(projectFolder: string, consent: boolean, saved = SAVED) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: RAG.planId,
    createdAt: "2026-12-01T08:00:00.000Z",
    nodes: [
      { id: RAG.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: RAG.n1, parentId: RAG.root, title: "Datenquellen", position: "a0" },
      { id: RAG.n2, parentId: RAG.root, title: "Retrieval", position: "a1" },
      { id: RAG.n21, parentId: RAG.n2, title: "Chunking", position: "a0" },
      { id: RAG.n22, parentId: RAG.n2, title: "Embedding-Modell", position: "a1" },
      { id: RAG.n23, parentId: RAG.n2, title: "Reranking", position: "a2" },
      { id: RAG.n3, parentId: RAG.root, title: "Evaluation", position: "a2" },
      { id: RAG.n31, parentId: RAG.n3, title: "Metriken", position: "a0" },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9RYV1", nodeId: RAG.n22, status: "concept", content: saved, createdAt: "2026-12-14T08:00:00.000Z" }],
    chats: [
      {
        id: "01JDQ7Z8M3A6Y2W4X5V7T9RYC1",
        nodeId: RAG.n22,
        createdAt: "2026-12-14T08:00:00.000Z",
        events: [
          ...exchange(10, "Welche Modelle gibt es?", { text: OLDER_ANSWER, status: "complete" }, "2026-12-14T08:10:00.000Z"),
          ...exchange(12, "Was kostet der Betrieb?", { text: ANSWER, status: "complete" }, "2026-12-14T09:31:00.000Z"),
          // AC-REQ-075-06 and F-ADO-03: incomplete, aborted and empty answers after the answer of 10:31.
          ...exchange(14, "Und die Latenz?", { text: "Die Latenz liegt", status: "incomplete", cause: "timeout" }, "2026-12-14T09:40:00.000Z"),
          ...exchange(16, "Und mit GPU?", { text: "Mit GPU sinkt", status: "aborted", cause: "aborted_by_planner" }, "2026-12-14T09:45:00.000Z"),
          ...exchange(18, "Noch etwas?", { text: "", status: "complete" }, "2026-12-14T09:50:00.000Z"),
        ],
      },
      {
        id: "01JDQ7Z8M3A6Y2W4X5V7T9RYC2",
        nodeId: RAG.n23,
        createdAt: "2026-12-14T08:00:00.000Z",
        events: exchange(20, "Wie ranken wir?", { text: RERANK_ANSWER, status: "complete" }, "2026-12-14T09:20:00.000Z"),
      },
    ],
  });
  if (!consent) return;
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-12-01T09:00:00.000Z", noticeVersion: 1 }),
  );
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const chatMessage = (page: Page, text: string) => page.getByRole("log").locator(".chat-message").filter({ hasText: text });
const useInResult = (message: Locator) => message.getByRole("button", { name: "Use in result" });
const menu = (page: Page) => page.getByRole("menu", { name: "Use in result" });
const field = (page: Page) => page.getByRole("textbox", { name: "Result (Markdown)" });

async function openPlan(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
}

async function selectNode(page: Page, row: string, title: string) {
  await tree(page).getByRole("row", { name: row, exact: true }).click();
  await expect(heading(page)).toHaveText(title);
}

const records = async (projectFolder: string) =>
  (await fsp.readdir(path.join(projectFolder, "record")).catch(() => [] as string[])).filter((name) => /^\d+\.json$/.test(name));
const resultFiles = (projectFolder: string, nodeId: string) =>
  fsp.readdir(path.join(projectFolder, ".ramifold", "plans", RAG.planId, "results", nodeId)).catch(() => [] as string[]);

/** Opens the menu at `message` and chooses `entry`; resolves with the body of the lock request. */
async function adopt(page: Page, message: Locator, entry: "Append as section" | "Replace result") {
  const lock = page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith("/result-lock"));
  await useInResult(message).click();
  await menu(page).getByRole("menuitem", { name: entry }).click();
  return (await lock).postDataJSON();
}

/** UI-004 in edit mode after an adoption: the text, "Unsaved changes", the line with the time, the focus in the field. */
async function expectAdopted(page: Page, text: string, time: string) {
  await expect(field(page)).toHaveValue(text);
  await expect(field(page)).toBeFocused();
  await expect(page.getByText("Unsaved changes", { exact: true })).toBeVisible();
  await expect(page.getByText(`Started from the message of ${time}`, { exact: true })).toBeVisible();
  // No UI-010, no UI-009.
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(1);
}

test.describe("data notice confirmed", () => {
  test.beforeEach(async ({ project }) => seed(project.dir, true));

  test("DER-342-01: Use in result at the answers of 2.2: latest always visible, older on hover or focus, tab order, Esc returns the focus", async ({ page }) => {
    await openPlan(page);
    await selectNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
    const latest = chatMessage(page, ANSWER_SHOWN);
    const older = chatMessage(page, OLDER_ANSWER);
    await expect(useInResult(latest)).toBeVisible();
    await expect(latest.locator(".use-in-result")).toHaveCSS("opacity", "1");
    // The older answer: in the DOM, transparent until hovered or focused.
    await expect(older.locator(".use-in-result")).toHaveCSS("opacity", "0");
    await older.hover();
    await expect(older.locator(".use-in-result")).toHaveCSS("opacity", "1");
    await page.mouse.move(0, 0);
    await expect(older.locator(".use-in-result")).toHaveCSS("opacity", "0");

    // In reading order after the focusable chat history: older answer, then the answer of 10:31.
    await page.getByRole("log").focus();
    await page.keyboard.press("Tab");
    await expect(useInResult(older)).toBeFocused();
    await expect(older.locator(".use-in-result")).toHaveCSS("opacity", "1");
    await page.keyboard.press("Tab");
    await expect(useInResult(latest)).toBeFocused();

    // The menu with both entries and their texts; Esc closes it and the focus returns to the button.
    await page.keyboard.press("Enter");
    await expect(menu(page)).toBeVisible();
    await expect(menu(page).getByRole("menuitem")).toHaveText([
      "Append as section Opens the result editor with this answer added at the end",
      "Replace result Opens the result editor with this answer; the saved result stays until you save",
    ]);
    await expectNoAxeViolations(page);
    await page.keyboard.press("Escape");
    await expect(menu(page)).toHaveCount(0);
    await expect(useInResult(latest)).toBeFocused();
    await expectNoAxeViolations(page);
  });

  test("F-ADO-01, AC-REQ-075-01: Append as section opens UI-004 with the saved result, one empty line and the answer of 10:31; nothing saved, no AI request", async ({
    page,
    project,
  }) => {
    await openPlan(page);
    await selectNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
    const body = await adopt(page, chatMessage(page, ANSWER_SHOWN), "Append as section");
    expect(body).toEqual({ purpose: "adopt", discardAiDraftId: null });
    await expectAdopted(page, `${SAVED}\n\n${ANSWER}`, "10:31");
    await expectNoAxeViolations(page);
    expect(await resultFiles(project.dir, RAG.n22)).toHaveLength(1);
    expect(await records(project.dir)).toEqual([]);
  });

  test("a second choice before the answer to the first sends no second lock request and adds the answer once (double click)", async ({ page }) => {
    await openPlan(page);
    await selectNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
    let requests = 0;
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/result-lock", async (route) => {
      requests++;
      await held;
      await route.continue();
    });
    const message = chatMessage(page, ANSWER_SHOWN);
    await adopt(page, message, "Append as section");
    await useInResult(message).click();
    await menu(page).getByRole("menuitem", { name: "Append as section" }).click();
    await expect(menu(page)).toHaveCount(0);
    release();
    await expectAdopted(page, `${SAVED}\n\n${ANSWER}`, "10:31");
    expect(requests).toBe(1);
  });

  test("F-ADO-02, AC-REQ-075-03: Replace result opens UI-004 with exactly the answer; the saved concept stays", async ({ page, project }) => {
    await openPlan(page);
    await selectNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
    await adopt(page, chatMessage(page, ANSWER_SHOWN), "Replace result");
    await expectAdopted(page, ANSWER, "10:31");
    await expectNoAxeViolations(page);
    const files = await resultFiles(project.dir, RAG.n22);
    expect(files).toHaveLength(1);
    const version = JSON.parse(await fsp.readFile(path.join(project.dir, ".ramifold", "plans", RAG.planId, "results", RAG.n22, files[0]!), "utf8"));
    expect(version).toMatchObject({ status: "concept", content: SAVED });
    expect(await records(project.dir)).toEqual([]);
  });

  test("F-ADO-02, AC-REQ-075-04: Append as section at 2.3 without result gives exactly the answer without a leading empty line", async ({ page, project }) => {
    await openPlan(page);
    await selectNode(page, "2.3 Reranking, No result yet", "2.3 Reranking");
    await adopt(page, chatMessage(page, RERANK_ANSWER), "Append as section");
    await expectAdopted(page, RERANK_ANSWER, "10:20");
    await expectNoAxeViolations(page);
    expect(await resultFiles(project.dir, RAG.n23)).toEqual([]);
  });

  test("F-ADO-03, AC-REQ-075-06: no Use in result at the question, the incomplete, the aborted and the empty answer; no result edit", async ({ page }) => {
    await openPlan(page);
    await selectNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
    await expect(useInResult(chatMessage(page, ANSWER_SHOWN))).toHaveCount(1);
    for (const text of ["Was kostet der Betrieb?", "Die Latenz liegt", "Mit GPU sinkt"]) {
      await expect(chatMessage(page, text)).toHaveCount(1);
      await expect(useInResult(chatMessage(page, text))).toHaveCount(0);
    }
    const messages = page.getByRole("log").locator(".chat-message");
    await expect(messages).toHaveCount(10);
    // Answers: older, 10:31, incomplete, aborted, empty; only the first two can be used.
    await expect(page.getByRole("log").getByRole("button", { name: "Use in result" })).toHaveCount(2);
    await expect(useInResult(messages.last())).toHaveCount(0);
    await expect(field(page)).toHaveCount(0);
    await expectNoAxeViolations(page);
  });
});

// Closing UI-004 returns the focus to its trigger (screen.md UI-004 "Close", "Responsive und Barrierefreiheit"; TechSpec
// 2.5 "Schließen von UI-004"; REQ-062, WCAG 2.4.3), also where "Edit result" is not shown: the drawer is closed (below
// 1024 px) or the result area is collapsed (CR-413-03).
test.describe("UI-004.success: the focus returns to Use in result of the used answer", () => {
  test.beforeEach(async ({ project }) => seed(project.dir, true));

  async function adoptWithKeyboard(page: Page, text: string) {
    await useInResult(chatMessage(page, text)).focus();
    await page.keyboard.press("Enter");
    await expect(menu(page).getByRole("menuitem", { name: "Append as section" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(field(page)).toBeFocused();
  }

  async function saveAsConcept(page: Page) {
    await page.getByRole("button", { name: "Save as concept" }).focus();
    await page.keyboard.press("Enter");
  }

  async function discardDraft(page: Page) {
    await page.getByRole("dialog", { name: "Edit result", exact: true }).getByRole("button", { name: "Discard draft" }).focus();
    await page.keyboard.press("Enter");
    const question = page.getByRole("alertdialog", { name: "Discard the draft?" });
    await expect(question.getByRole("button", { name: "Keep editing" })).toBeFocused();
    await question.getByRole("button", { name: "Discard draft" }).focus();
    await page.keyboard.press("Enter");
  }

  async function expectFocusOnUsedAnswer(page: Page, text: string) {
    await expect(field(page)).toHaveCount(0);
    await expect(useInResult(chatMessage(page, text))).toBeFocused();
    await expect(useInResult(chatMessage(page, text))).toBeInViewport();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }

  for (const viewport of [{ width: 853, height: 533 }, { width: 640, height: 400 }]) {
    test.describe(`tier narrow at ${viewport.width} × ${viewport.height}`, () => {
      test.use({ viewport });

      test("after Save as concept and after Discard draft, also for an older answer", async ({ page }) => {
        await openPlan(page);
        await page.getByRole("button", { name: /^Show plan/ }).click();
        await selectNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");

        await adoptWithKeyboard(page, ANSWER_SHOWN);
        await saveAsConcept(page);
        await expectFocusOnUsedAnswer(page, ANSWER_SHOWN);
        await expectNoAxeViolations(page);

        await adoptWithKeyboard(page, OLDER_ANSWER);
        await discardDraft(page);
        await expectFocusOnUsedAnswer(page, OLDER_ANSWER);
      });
    });
  }

  // Bug #440: the focus was on `body` because "Edit result" lies in the collapsed area.
  test("at 1280 px with the result area collapsed: after Save as concept, Discard draft and Close", async ({ page }) => {
    await openPlan(page);
    await selectNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
    await page.getByRole("button", { name: "Collapse result", exact: true }).click();
    await adoptWithKeyboard(page, ANSWER_SHOWN);
    await saveAsConcept(page);
    await expectFocusOnUsedAnswer(page, ANSWER_SHOWN);
    await adoptWithKeyboard(page, ANSWER_SHOWN);
    await discardDraft(page);
    await expectFocusOnUsedAnswer(page, ANSWER_SHOWN);
    // "Close" in the foot keeps the edit; the focus still returns to the trigger.
    await adoptWithKeyboard(page, ANSWER_SHOWN);
    await page.getByRole("dialog", { name: "Edit result", exact: true }).getByRole("button", { name: "Close", exact: true }).last().focus();
    await page.keyboard.press("Enter");
    await expectFocusOnUsedAnswer(page, ANSWER_SHOWN);
    await expect(page.getByRole("button", { name: "Expand result", exact: true })).toBeVisible();
  });
});

test.describe("F-ADO-08, AC-REQ-075-14: a chat request in 3.1 runs (fake-claude slow_10s)", () => {
  test.use({ agentScenario: "slow_10s" });
  test.beforeEach(async ({ project }) => seed(project.dir, true));

  test("Append as section in 2.2 works meanwhile, and the answer of 3.1 appears in the chat of 3.1", async ({ page, project }) => {
    await openPlan(page);
    await selectNode(page, "3.1 Metriken, No result yet", "3.1 Metriken");
    const accepted = page.waitForResponse((response) => response.url().endsWith("/chat/messages"));
    await page.getByRole("textbox", { name: "Message" }).fill("Welche Metriken?");
    await page.getByRole("button", { name: "Send", exact: true }).click();
    expect((await accepted).status()).toBe(202);

    await selectNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
    await expect(useInResult(chatMessage(page, ANSWER_SHOWN))).not.toHaveAttribute("aria-disabled", "true");
    await adopt(page, chatMessage(page, ANSWER_SHOWN), "Append as section");
    await expectAdopted(page, `${SAVED}\n\n${ANSWER}`, "10:31");
    await expectNoAxeViolations(page);

    await page.keyboard.press("Escape");
    await selectNode(page, "3.1 Metriken, No result yet", "3.1 Metriken");
    // Hang limit above the central 15 s (TechSpec 4.1 (a)): the answer of fake-claude `slow_10s` takes 10 s.
    await expect(page.getByRole("log").locator('.chat-message[data-sender="ai"]')).toContainText("simulated Claude Code", { timeout: 30_000 });
    expect(await records(project.dir)).toHaveLength(1);
    expect(await resultFiles(project.dir, RAG.n22)).toHaveLength(1);
  });
});

test.describe("F-ADO-08, AC-REQ-075-15: cloned folder with included chats, data notice not confirmed", () => {
  test.beforeEach(async ({ project }) => seed(project.dir, false));

  test("Append as section works without the data notice", async ({ page, project }) => {
    await openPlan(page);
    await selectNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
    await adopt(page, chatMessage(page, ANSWER_SHOWN), "Append as section");
    await expectAdopted(page, `${SAVED}\n\n${ANSWER}`, "10:31");
    await expectNoAxeViolations(page);
    expect(await fsp.readdir(path.join(project.dir, ".ramifold", "local")).catch(() => [] as string[])).not.toContain("consent.json");
    expect(await records(project.dir)).toEqual([]);
  });
});

/** A second window of the same instance in its own browser context, with the network rule of the fixture. */
async function secondWindow(browser: Browser, baseURL: string): Promise<Page> {
  const context = await browser.newContext({ baseURL, timezoneId: "Europe/Berlin" });
  await context.route("**/*", (route) => (new URL(route.request().url()).hostname === "127.0.0.1" ? route.fallback() : route.abort()));
  return context.newPage();
}

async function openEmbedding(page: Page) {
  await openPlan(page);
  await selectNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
}

async function attachScreenshot(page: Page, state: string) {
  const name = `${state}@${page.viewportSize()!.width}.png`;
  await test.info().attach(name, { body: await page.screenshot({ path: test.info().outputPath(name) }), contentType: "image/png" });
}

/** Counts the lock requests the page sends from now on. */
function countLockRequests(page: Page): () => number {
  let count = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/result-lock")) count++;
  });
  return () => count;
}

/**
 * DER-347-01: every "Use in result" is `aria-disabled` and focusable with short text and tooltip (null: none); activating
 * it by keyboard and mouse opens no menu, no UI-004 and sends nothing.
 */
async function expectNotAvailable(page: Page, reason: { short: string | null; tooltip: string | null }) {
  const requests = countLockRequests(page);
  const message = chatMessage(page, ANSWER_SHOWN);
  const button = useInResult(message);
  for (const each of await page.getByRole("log").getByRole("button", { name: "Use in result" }).all()) await expect(each).toHaveAttribute("aria-disabled", "true");
  await expect(message.locator(".use-in-result__reason")).toHaveText(reason.short === null ? [] : [reason.short]);
  if (reason.short !== null) await expect(button).toHaveAccessibleDescription(reason.short);
  // Keyboard focus from the older answer before it shows the tooltip at once.
  await useInResult(chatMessage(page, OLDER_ANSWER)).focus();
  await page.keyboard.press("Tab");
  await expect(button).toBeFocused();
  await expect(page.getByRole("tooltip")).toHaveText(reason.tooltip === null ? [] : [reason.tooltip]);
  // Esc closes the tooltip (it stands outside the landmarks, which axe reports); the focus stays.
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  await expect(button).toBeFocused();
  await expectNoAxeViolations(page);
  await page.keyboard.press("Enter");
  await button.click({ force: true });
  await expect(button).toBeFocused();
  await expect(menu(page)).toHaveCount(0);
  await expect(field(page)).toHaveCount(0);
  expect(requests()).toBe(0);
}

const OTHER_WINDOW = { short: "Edited in another window", tooltip: "Not available: this result is being edited in another window" };
const msg011 = (page: Page) => page.locator(".banner-strip").getByRole("status").filter({ hasText: "This result is being edited in another window." });
const msg004 = (page: Page) => page.locator(".banner-strip").getByRole("alert").filter({ hasText: "This node no longer exists. It was deleted in another window." });
const msg005 = (page: Page) => page.locator(".banner-strip").getByRole("alert").filter({ hasText: "was changed outside Ramifold." });
const anyMsg003 = (page: Page) => page.getByRole("alert").filter({ hasText: "AI request running in" });

test.describe("F-ADO-07, F-ADO-09: Use in result not available (story #347)", () => {
  // The browser logs every 404 and 409 answer, and the end of the event stream when Ramifold ends.
  test.use({ expectedConsoleErrors: [/status of 4(04|09)|ERR_INCOMPLETE_CHUNKED_ENCODING/] });
  // All messages in view: React Aria closes a tooltip when the focus scrolls the chat.
  test.use({ viewport: { width: 1440, height: 1400 } });
  // Hang limit above the central 60 s (TechSpec 4.1 (a)): two windows and several axe scans.
  test.describe.configure({ timeout: 90_000 });
  test.beforeEach(async ({ project }) => seed(project.dir, true));

  test("UI-003.permission, AC-REQ-075-12: edited in another window, also with a view from before the edit; available again after Check again", async ({
    page,
    browser,
    baseURL,
  }) => {
    const a = await secondWindow(browser, baseURL!);
    await openEmbedding(a);
    await openEmbedding(page);
    await a.getByRole("button", { name: "Edit result" }).click();
    await field(a).fill(`${SAVED}\nin A`);

    // The view of this window is from before the edit: the server rejects, the node is loaded anew.
    await adopt(page, chatMessage(page, ANSWER_SHOWN), "Append as section");
    await expect(msg011(page)).toBeVisible();
    await expect(useInResult(chatMessage(page, ANSWER_SHOWN))).toBeFocused();
    await expectNotAvailable(page, OTHER_WINDOW);
    await expect(msg011(page)).toHaveCount(1);
    await expect(anyMsg003(page)).toHaveCount(0);
    await attachScreenshot(page, "UI-003.permission");
    await expect(field(a)).toHaveValue(`${SAVED}\nin A`);

    // Opened again, the node detail has the lock from the start.
    await selectNode(page, "2.1 Chunking, No result yet", "2.1 Chunking");
    await selectNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
    await expectNotAvailable(page, OTHER_WINDOW);

    await a.getByRole("button", { name: "Save as concept" }).click();
    await expect(field(a)).toHaveCount(0);
    await page.getByRole("button", { name: "Check again" }).click();
    await expect(msg011(page)).toHaveCount(0);
    await expect(useInResult(chatMessage(page, ANSWER_SHOWN))).not.toHaveAttribute("aria-disabled", "true");
    await a.context().close();
  });

  test.describe("with fake-claude slow_60s", () => {
    // Longer than `slow_10s` of F-ADO-07, so that the summary still runs after the axe scan under CPU load.
    test.use({ agentScenario: "slow_60s" });

    test("UI-003.summarizing, AC-REQ-075-13: a summary of 2.2 runs: Summary running and MSG-003 on activation; result unchanged", async ({ page, project }) => {
      await openEmbedding(page);
      await page.getByRole("button", { name: "Summarize with AI" }).click();
      await expect(page.getByRole("status").filter({ hasText: "AI request running in 2.2 Embedding-Modell" })).toBeVisible();
      await expect(anyMsg003(page)).toHaveCount(0);
      await expectNotAvailable(page, { short: "Summary running", tooltip: "Not available: a summary is running for this node" });
      await expect(page.locator(".chat-composer__banners").getByRole("alert")).toHaveText("AI request running in 2.2 Embedding-Modell. Your request was not sent.");
      await attachScreenshot(page, "UI-003.summarizing");
      expect(await resultFiles(project.dir, RAG.n22)).toHaveLength(1);
      await expect(page.locator(".result-content")).toContainText("bge-m3 als Kandidat");
    });
  });

  test("F-ADO-09, AC-REQ-075-16: 2.2 deleted in another window: one lock request, MSG-004, no result edit, tree not loaded anew", async ({ page, browser, baseURL }) => {
    const a = await secondWindow(browser, baseURL!);
    await openEmbedding(a);
    await openEmbedding(page);
    await (await nodeAction(a, "Delete node …")).click();
    await a.getByRole("alertdialog").getByRole("button", { name: "Delete permanently" }).click();
    await expect(a.getByRole("status").filter({ hasText: "Node deleted" })).toBeVisible();

    const requests: string[] = [];
    page.on("request", (request) => requests.push(`${request.method()} ${new URL(request.url()).pathname}`));
    await adopt(page, chatMessage(page, ANSWER_SHOWN), "Append as section");
    await expect(msg004(page)).toBeVisible();
    await expectNotAvailable(page, { short: null, tooltip: null });
    await expect(msg004(page)).toHaveCount(1);
    expect(requests).toEqual([`POST /api/plans/${RAG.planId}/nodes/${RAG.n22}/result-lock`]);
    await expect(tree(page).getByRole("row", { name: "2.2 Embedding-Modell, Concept", exact: true })).toBeVisible();
    await attachScreenshot(page, "UI-003.node-deleted");
    await a.context().close();
  });

  test("F-ADO-09, DER-347-02: with an own edit of 2.2, kept by Close, 2.2 is deleted in another window: one lock request, MSG-004, the edit unchanged", async ({ page, browser, baseURL }) => {
    const b = await secondWindow(browser, baseURL!);
    await openEmbedding(b);
    await openEmbedding(page);
    await page.getByRole("button", { name: "Edit result" }).click();
    await field(page).fill(`${SAVED}\nown edit`);
    await page.getByRole("button", { name: "Close", exact: true }).last().click();
    await expect(field(page)).toHaveCount(0);
    await (await nodeAction(b, "Delete node …")).click();
    await b.getByRole("alertdialog").getByRole("button", { name: "Delete permanently" }).click();
    await expect(b.getByRole("status").filter({ hasText: "Node deleted" })).toBeVisible();

    const requests: string[] = [];
    page.on("request", (request) => requests.push(`${request.method()} ${new URL(request.url()).pathname}`));
    await adopt(page, chatMessage(page, ANSWER_SHOWN), "Append as section");
    await expect(msg004(page)).toBeVisible();
    await expectNotAvailable(page, { short: null, tooltip: null });
    await expect(msg004(page)).toHaveCount(1);
    expect(requests).toEqual([`POST /api/plans/${RAG.planId}/nodes/${RAG.n22}/result-lock`]);
    await attachScreenshot(page, "UI-003.node-deleted-own-edit");
    await page.getByRole("button", { name: "Continue editing" }).click();
    await expect(field(page)).toHaveValue(`${SAVED}\nown edit`);
    await b.context().close();
  });

  test("UI-003.read-only: the plan was changed from outside: tooltip with the reason, nothing sent, MSG-005 stays", async ({ page, project, browser, baseURL }) => {
    const a = await secondWindow(browser, baseURL!);
    await openEmbedding(page);
    await openPlan(a);
    const file = path.join(project.dir, ".ramifold", "plans", RAG.planId, "nodes", `${RAG.n21}.json`);
    const node = JSON.parse(await fsp.readFile(file, "utf8")) as Record<string, unknown>;
    await fsp.writeFile(file, `${JSON.stringify({ ...node, title: "Modell X" }, null, 2)}\n`);
    // Window A detects the change by opening a node; this window learns it from `409 plan_read_only`.
    await selectNode(a, "2.3 Reranking, No result yet", "2.3 Reranking");
    await expect(msg005(a)).toBeVisible();

    await adopt(page, chatMessage(page, ANSWER_SHOWN), "Append as section");
    await expect(msg005(page)).toBeVisible();
    await expectNotAvailable(page, { short: null, tooltip: "Not available: this project is read-only until you restart Ramifold" });
    // UI polish (task #449, UIP-12-02; mockup docs/ux/redesign/UI-003-read-only.png): visibly greyed out.
    await expectGreyedOutActions(chatMessage(page, ANSWER_SHOWN), ["Use in result"]);
    await expect(msg005(page)).toHaveCount(1);
    await attachScreenshot(page, "UI-003.read-only");
    await a.context().close();
  });

  test("UI-003.server-down: aria-disabled without a message of its own", async ({ page, ramifold }) => {
    await openEmbedding(page);
    // The browser loads each font face when text first needs it. A face still loading when Ramifold ends breaks off with
    // ERR_CONNECTION_RESET, one first needed afterwards (server-down banner, greyed actions) fails with
    // ERR_CONNECTION_REFUSED (bug #489): load all of them while Ramifold runs.
    await page.evaluate(() => Promise.all([...document.fonts].map((font) => font.load())));
    await ramifold.stop();
    await expect(page.locator(".server-down-banner").getByRole("alert")).toBeVisible();
    await expectNotAvailable(page, { short: null, tooltip: null });
    // UI polish (task #449, UIP-12-03; mockup docs/ux/redesign/UI-003-server-down.png): visibly greyed out.
    await expectGreyedOutActions(chatMessage(page, ANSWER_SHOWN), ["Use in result"]);
    await expect(page.getByRole("alert")).toHaveCount(1);
    await attachScreenshot(page, "UI-003.server-down");
  });
});

// Saving the adopted text and the marker "New" (task #344, story #342; TechSpec 2.17 "Herkunft und New", 6 F-ADO-01 second
// part, F-ADO-10; DER-342-04). Appending twice before saving (F-ADO-10, 10:31 and 10:35) is not reachable in the browser
// while UI-004 replaces the chat column (UI-004 as a dialog follows with task #356); the unit tests
// `use-in-result-action.test.tsx` and `new-section-marker.test.ts` check it.
test.describe("save the adopted text, marker New", () => {
  const result = (page: Page) => page.locator(".result-content");
  const marker = (page: Page) => page.locator(".new-section-mark");
  const seen = (page: Page) => marker(page).getByRole("button", { name: "Seen" });
  /** Tag and text of the block after the marker. */
  const blockAfterMarker = (page: Page) => marker(page).evaluate((element) => `${element.nextElementSibling?.tagName} ${element.nextElementSibling?.textContent}`);

  async function save(page: Page, as: "concept" | "fixed plan" = "concept") {
    await page.getByRole("button", { name: `Save as ${as}` }).click();
    await expect(field(page)).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: `Saved as ${as}` })).toBeVisible();
  }

  async function appendAndSave(page: Page) {
    await openEmbedding(page);
    await adopt(page, chatMessage(page, ANSWER_SHOWN), "Append as section");
    await save(page);
    await expect(marker(page)).toHaveText(/^New, \d\d:\d\dSeen$/);
  }

  test.describe("restart", () => {
    // Stopping the instance cuts the event connection of the window.
    test.use({ expectedConsoleErrors: [/ERR_INCOMPLETE_CHUNKED_ENCODING/] });

    test("F-ADO-01, AC-REQ-075-02: after a restart without saving 2.2 shows the concept, no draft, one version, no AI request", async ({ page, project, ramifold }) => {
      await seed(project.dir, true);
      await openEmbedding(page);
      await adopt(page, chatMessage(page, ANSWER_SHOWN), "Append as section");
      await expectAdopted(page, `${SAVED}\n\n${ANSWER}`, "10:31");
      await page.goto("about:blank");
      await ramifold.stop();

      const again = await startRamifold({ folder: project.dir, env: { RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record") } });
      try {
        await page.goto(`${again.url}/plans/${RAG.planId}`);
        await selectNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
        await expect(result(page).getByRole("heading")).toHaveText(["Auswahl"]);
        await expect(result(page)).toContainText("bge-m3 als Kandidat");
        await expect(page.locator(".result-section .status-badge")).toHaveText("Concept");
        await expect(page.getByRole("button", { name: /Review AI draft|Continue editing/ })).toHaveCount(0);
        await expect(field(page)).toHaveCount(0);
        await expectNoAxeViolations(page);
        expect(await resultFiles(project.dir, RAG.n22)).toHaveLength(1);
        expect(await records(project.dir)).toEqual([]);
      } finally {
        await again.stop();
      }
    });
  });

  test("UI-003.success, F-ADO-01, F-ADO-10, AC-REQ-075-05: Save as concept gives a second version with the text; New stands before the section, only in this window, until Seen", async ({
    page,
    project,
    browser,
    baseURL,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await seed(project.dir, true);
    await appendAndSave(page);

    await expect(page.locator(".result-section .status-badge")).toHaveText("Concept");
    const folder = path.join(project.dir, ".ramifold", "plans", RAG.planId, "results", RAG.n22);
    const versions = await Promise.all((await resultFiles(project.dir, RAG.n22)).map(async (file) => JSON.parse(await fsp.readFile(path.join(folder, file), "utf8"))));
    versions.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    expect(versions.map(({ status, content }) => ({ status, content }))).toEqual([
      { status: "concept", content: SAVED },
      { status: "concept", content: `${SAVED}\n\n${ANSWER}` },
    ]);
    const time = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Berlin" });
    await expect(marker(page)).toContainText(`New, ${time.format(new Date(versions[1].createdAt))}`);
    expect(await blockAfterMarker(page)).toBe("H2 Kosten");
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.success-new-section");

    const b = await secondWindow(browser, baseURL!);
    await openEmbedding(b);
    await expect(result(b)).toContainText(ANSWER_SHOWN);
    await expect(marker(b)).toHaveCount(0);
    await b.context().close();

    await seen(page).focus();
    await page.keyboard.press("Enter");
    await expect(marker(page)).toHaveCount(0);
    await expect(result(page)).toBeFocused();
    await expect(result(page)).toContainText(ANSWER_SHOWN);
    await expectNoAxeViolations(page);
  });

  test("F-ADO-10: New goes with another node and with the next save by Edit result", async ({ page, project }) => {
    await seed(project.dir, true);
    await appendAndSave(page);
    await selectNode(page, "2.3 Reranking, No result yet", "2.3 Reranking");
    await selectNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
    await expect(result(page)).toContainText(ANSWER_SHOWN);
    await expect(marker(page)).toHaveCount(0);

    await adopt(page, chatMessage(page, OLDER_ANSWER), "Append as section");
    await save(page, "fixed plan");
    expect(await blockAfterMarker(page)).toBe(`P ${OLDER_ANSWER}`);
    await page.getByRole("button", { name: "Edit result" }).click();
    await field(page).press("End");
    await field(page).pressSequentially(" ");
    await save(page);
    await expect(result(page)).toContainText(OLDER_ANSWER);
    await expect(marker(page)).toHaveCount(0);
    await expectNoAxeViolations(page);
  });

  test("F-ADO-10: no New when the first line was changed before saving and after Replace result", async ({ page, project }) => {
    await seed(project.dir, true);
    await openEmbedding(page);
    await adopt(page, chatMessage(page, ANSWER_SHOWN), "Append as section");
    await field(page).fill(`${SAVED}\n\n${ANSWER.replace("## Kosten", "## Kosten pro Monat")}`);
    await save(page);
    await expect(result(page)).toContainText("Kosten pro Monat");
    await expect(marker(page)).toHaveCount(0);

    await adopt(page, chatMessage(page, ANSWER_SHOWN), "Replace result");
    await save(page);
    await expect(result(page).getByRole("heading")).toHaveText(["Kosten"]);
    await expect(marker(page)).toHaveCount(0);
    await expectNoAxeViolations(page);
  });

  test("F-ADO-10: no New when the saved result ends in an open code block", async ({ page, project }) => {
    const saved = "Beispiel:\n\n```\nnpm run bench";
    await seed(project.dir, true, saved);
    await openEmbedding(page);
    await adopt(page, chatMessage(page, ANSWER_SHOWN), "Append as section");
    await expectAdopted(page, `${saved}\n\n${ANSWER}`, "10:31");
    await save(page);
    await expect(result(page).locator("pre")).toContainText("## Kosten");
    await expect(marker(page)).toHaveCount(0);
    await expectNoAxeViolations(page);
  });
});
