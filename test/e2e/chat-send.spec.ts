import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest } from "./fixtures";
import { withoutOutline } from "../helpers/plan-outline";

// Sending a chat message and showing the answer (task #109, story #42): UI-003 "Message", "Send", chat history, and
// UI-009 before the first sending. docs/ux/screens/UI-003-workspace/screen.md, UI-009-data-notice/screen.md;
// TechSpec 2.7, 2.11. AC-REQ-017-01, AC-REQ-017-02, DER-42-01 to DER-42-03, DER-42-06, DER-42-07 (text stays),
// DER-23-03 (rest). 409 consent_required (CR-214-03); field follows the inputStore (CR-214-05).

/** fake-claude records every run in the project folder (outside `.ramifold/`). */
const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record") }),
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RAP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RAA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RAA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RAA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RAA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RAA4",
  n23: "01JDQ7Z8M3A6Y2W4X5V7T9RAA5",
};
const QUESTION = "Welche Embedding-Modelle kommen in Frage?";
/** A line of the chat answer of scenario `demo` (tools/fake-claude/scenarios.mjs). */
const DEMO_LINE = "This answer comes from the simulated Claude Code, not from Claude.";

async function seed(projectFolder: string, options: { consent?: boolean; history?: number } = {}) {
  await writeSeedArea(projectFolder);
  const q = (n: number) => `01JDQ7Z8M3A6Y2W4X5V7T9RAQ${"0123456789ABCDEFGHJKMNPQRSTVWXYZ"[n]}`;
  const events = Array.from({ length: options.history ?? 0 }, (_, i) => [
    { t: "planner_message", id: q(2 * i), text: `Frage ${i + 1}`, at: "2026-11-24T09:42:00.000Z" },
    { t: "ai_start", id: q(2 * i + 1), replyTo: q(2 * i), sessionRebuilt: false, at: "2026-11-24T09:42:05.000Z" },
    { t: "ai_text", id: q(2 * i + 1), text: `Antwort ${i + 1}\n\n${"Ein längerer Absatz der Antwort. ".repeat(6)}` },
    { t: "ai_end", id: q(2 * i + 1), status: "complete", at: "2026-11-24T09:42:20.000Z" },
  ]).flat();
  await writeSeedPlan(projectFolder, {
    planId: RAG.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: RAG.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: RAG.n1, parentId: RAG.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: RAG.n2, parentId: RAG.root, title: "Retrieval", position: "a1" },
      { id: RAG.n21, parentId: RAG.n2, title: "Chunking", position: "a0" },
      { id: RAG.n22, parentId: RAG.n2, title: "Embedding-Modell", position: "a1", objective: "Welches Embedding-Modell nutzen wir?" },
      { id: RAG.n23, parentId: RAG.n2, title: "Reranking", position: "a2" },
    ],
    chats: events.length === 0 ? [] : [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9RAC0", nodeId: RAG.n22, createdAt: "2026-11-24T09:42:00.000Z", events }],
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
const message = (page: Page) => page.getByRole("textbox", { name: "Message" });
const sendButton = (page: Page) => page.getByRole("button", { name: "Send", exact: true });
const chatLog = (page: Page) => page.getByRole("log");
const chatMessages = (page: Page) => chatLog(page).locator(".chat-message");
const dataNotice = (page: Page) => page.getByRole("dialog", { name: "Your content is sent to the AI provider" });

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

/** Opens the plan and the node with the given tree row, and waits until its consent is loaded. */
async function openNode(page: Page, row: string, heading: string) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
  await tree(page).getByRole("row", { name: row, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
}

const openEmbedding = (page: Page) => openNode(page, "2.2 Embedding-Modell, No result yet", "2.2 Embedding-Modell");

/** Every POST of the page to …/chat/messages. */
function recordSends(page: Page): string[] {
  const sends: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/chat/messages")) sends.push(request.postData() ?? "");
  });
  return sends;
}

/** Dispatches an Enter keydown as an IME reports it; `keyCode` cannot be set by the event's init dictionary in every engine. */
async function pressImeEnter(field: Locator, ime: { isComposing: boolean; keyCode: number }) {
  await field.evaluate((element, { isComposing, keyCode }) => {
    const event = new KeyboardEvent("keydown", { key: "Enter", code: "Enter", isComposing, bubbles: true, cancelable: true });
    Object.defineProperty(event, "keyCode", { get: () => keyCode });
    element.dispatchEvent(event);
  }, ime);
}

async function records(projectFolder: string): Promise<Array<{ stdin: string; context: string }>> {
  const dir = path.join(projectFolder, "record");
  const names = (await fsp.readdir(dir).catch(() => [] as string[])).filter((name) => /^\d+\.json$/.test(name)).sort();
  return Promise.all(names.map(async (name) => JSON.parse(await fsp.readFile(path.join(dir, name), "utf8"))));
}

test("AC-REQ-017-01, DER-42-02: the message appears at once as 'You' with time, the field is emptied, the agent gets it with the context of 2.2, and its answer appears as 'AI'", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openEmbedding(page);
  await expect(page.getByText("No messages yet.")).toBeVisible();

  await message(page).fill(QUESTION);
  await sendButton(page).click();
  // UI-003 "Aktion Send": the question at once, with sender and time; the field is empty.
  const question = chatMessages(page).first();
  await expect(question).toContainText("You");
  await expect(question).toContainText(QUESTION);
  await expect(question.locator("time")).toHaveText(/^[A-Z][a-z]{2} \d{1,2}, \d{2}:\d{2}$/);
  await expect(message(page)).toHaveValue("");
  await expectNoAxeViolations(page);

  // The answer of the simulated agent follows as "AI".
  const answer = chatMessages(page).nth(1);
  await expect(answer).toContainText("AI");
  await expect(answer).toHaveAttribute("data-sender", "ai");
  await expect(answer).toContainText(DEMO_LINE);
  await expect(answer.getByRole("heading", { name: "Simulated answer" })).toBeVisible();
  await expectNoAxeViolations(page);

  const [run] = await records(project.dir);
  expect(withoutOutline(run!.stdin)).toBe(QUESTION);
  expect(run!.context).toContain('<current-node number="2.2" title="Embedding-Modell">');
  expect(run!.context).toContain("<objective>Welches Embedding-Modell nutzen wir?</objective>");

  // The chat belongs to 2.2 only.
  await tree(page).getByRole("row", { name: "2.1 Chunking, No result yet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.1 Chunking");
  await expect(page.getByText("No messages yet.")).toBeVisible();
});

test("AC-REQ-017-02, DER-42-01, DER-360-01, DER-360-02, F-KEY-01, UI-003.empty: multi-line field without placeholder with the hint line; Send is aria-disabled while empty or spaces only and Send or Enter sends nothing; Shift+Enter is a line break, Enter sends, never during an IME composition", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  const sends = recordSends(page);
  await openEmbedding(page);

  const field = message(page);
  await expect(field).toHaveJSProperty("tagName", "TEXTAREA");
  await expect(field).not.toHaveAttribute("placeholder");
  // Suggest sub-items and Show context above the field, Send at the bottom right inside it (mockup UI-003-default.png,
  // UIP-4-04); the tab order is Message, Suggest sub-items, Show context, Send.
  const fieldBox = (await field.boundingBox())!;
  for (const name of ["Suggest sub-items", "Show context"]) {
    const box = (await page.getByRole("button", { name, exact: true }).boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(fieldBox.y);
  }
  const sendBox = (await sendButton(page).boundingBox())!;
  expect(sendBox.y + sendBox.height).toBeLessThanOrEqual(fieldBox.y + fieldBox.height);
  expect(sendBox.x + sendBox.width).toBeLessThanOrEqual(fieldBox.x + fieldBox.width);
  await field.focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Suggest sub-items" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Show context" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(sendButton(page)).toBeFocused();

  // Empty and spaces only: aria-disabled, focusable, no message and no request (AC-REQ-017-02).
  // `aria-disabled` stays clickable for the user; Playwright treats it as disabled, so the click is forced.
  await expect(sendButton(page)).toHaveAttribute("aria-disabled", "true");
  await sendButton(page).click({ force: true });
  await field.fill("   \n  ");
  await expect(sendButton(page)).toHaveAttribute("aria-disabled", "true");
  await sendButton(page).click({ force: true });
  await field.press("Enter");
  await expect(field).toHaveValue("   \n  ");
  await expect(page.getByRole("alert")).toHaveCount(0);
  // The hint line below the field describes it (DER-360-01, screen.md UI-003 "Message").
  const hint = page.getByText("Enter sends, Shift+Enter adds a line.", { exact: true });
  await expect(hint).toBeVisible();
  expect((await hint.boundingBox())!.y).toBeGreaterThanOrEqual(fieldBox.y + fieldBox.height);
  await expect(field).toHaveAccessibleDescription("Enter sends, Shift+Enter adds a line.");
  await expectNoAxeViolations(page);

  // Shift+Enter makes a line break; Ctrl/Cmd+Enter no longer sends (A-UX-24).
  await field.fill("");
  await field.pressSequentially("Zeile 1");
  await field.press("Shift+Enter");
  await field.pressSequentially("Zeile 2");
  await expect(field).toHaveValue("Zeile 1\nZeile 2");
  await expect(sendButton(page)).not.toHaveAttribute("aria-disabled");
  await field.press("ControlOrMeta+Enter");
  await field.press("Alt+Enter");
  // Enter that ends an IME composition (isComposing, or keyCode 229 with isComposing false as in Safari) sends nothing.
  await pressImeEnter(field, { isComposing: true, keyCode: 13 });
  await pressImeEnter(field, { isComposing: false, keyCode: 229 });
  await expect(field).toHaveValue("Zeile 1\nZeile 2");
  expect(sends).toEqual([]);

  // Enter sends like "Send".
  await field.press("Enter");
  await expect(chatMessages(page).first()).toContainText("Zeile 1");
  expect(sends).toEqual([JSON.stringify({ text: "Zeile 1\nZeile 2", references: [] })]);
  await expect(chatMessages(page)).toHaveCount(2);
});

test("DER-42-03: without confirmed data notice Send opens UI-009, the message stays; Cancel sends nothing; after Continue it is sent", async ({
  page,
  project,
}) => {
  await seed(project.dir, { consent: false });
  const sends = recordSends(page);
  await openEmbedding(page);

  await message(page).fill(QUESTION);
  await sendButton(page).click();
  await expect(dataNotice(page)).toBeVisible();
  await expectNoAxeViolations(page);
  await dataNotice(page).getByRole("button", { name: "Cancel" }).click();
  await expect(dataNotice(page)).toBeHidden();
  await expect(message(page)).toHaveValue(QUESTION);
  expect(sends).toEqual([]);

  await sendButton(page).click();
  await dataNotice(page).getByRole("checkbox", { name: "I understand and want to continue" }).check();
  await dataNotice(page).getByRole("button", { name: "Continue" }).click();
  await expect(dataNotice(page)).toBeHidden();
  await expect(chatMessages(page).first()).toContainText(QUESTION);
  await expect(message(page)).toHaveValue("");
  expect(sends).toHaveLength(1);
  await expect(chatMessages(page)).toHaveCount(2);
  await expectNoAxeViolations(page);
});

test.describe("409 consent_required", () => {
  test.use({ expectedConsoleErrors: [/status of 409/] });

  test("DER-42-03: the notice was withdrawn from outside → 409 consent_required opens UI-009, the text stays; after Continue it is sent", async ({
    page,
    project,
  }) => {
    await seed(project.dir);
    const sends = recordSends(page);
    await openEmbedding(page);
    // The window still holds "confirmed"; consent.json is removed from outside (TechSpec 2.11).
    await fsp.rm(path.join(project.dir, ".ramifold", "local", "consent.json"));

    await message(page).fill(QUESTION);
    const rejected = page.waitForResponse((response) => response.url().endsWith("/chat/messages") && response.status() === 409);
    await sendButton(page).click();
    await rejected;
    await expect(dataNotice(page)).toBeVisible();
    await expect(message(page)).toHaveValue(QUESTION);
    await expect(page.getByText("No messages yet.")).toBeVisible();
    await expectNoAxeViolations(page);

    await dataNotice(page).getByRole("checkbox", { name: "I understand and want to continue" }).check();
    await dataNotice(page).getByRole("button", { name: "Continue" }).click();
    await expect(dataNotice(page)).toBeHidden();
    await expect(chatMessages(page).first()).toContainText(QUESTION);
    await expect(message(page)).toHaveValue("");
    expect(sends).toHaveLength(2);
    await expect(chatMessages(page)).toHaveCount(2);
  });
});

test("DER-42-06: changing the node and back while sending, the field follows the inputStore and is empty after 202", async ({ page, project }) => {
  await seed(project.dir);
  await openEmbedding(page);
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/chat/messages", async (route) => {
    await held;
    await route.fallback();
  });

  await message(page).fill(QUESTION);
  await sendButton(page).click();
  await tree(page).getByRole("row", { name: "2.1 Chunking, No result yet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.1 Chunking");
  await tree(page).getByRole("row", { name: "2.2 Embedding-Modell, No result yet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.2 Embedding-Modell");
  await expect(message(page)).toHaveValue(QUESTION);

  const accepted = page.waitForResponse((response) => response.url().endsWith("/chat/messages"));
  release();
  expect((await accepted).status()).toBe(202);
  await expect(message(page)).toHaveValue("");
  await expect(sendButton(page)).toHaveAttribute("aria-disabled", "true");
});

test.describe("errors keep the text", () => {
  test.use({ expectedConsoleErrors: [/status of 500/] });

  test("DER-42-07, DER-42-02: on 500 save_failed (link: ELOOP) the text stays in the field and nothing is shown in the chat", async ({ page, project }) => {
    await seed(project.dir);
    await openEmbedding(page);
    await page.route("**/chat/messages", (route) =>
      route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: { code: "save_failed", details: { cause: "file_system_error" } } }) }),
    );
    await message(page).fill(QUESTION);
    const answered = page.waitForResponse((response) => response.url().endsWith("/chat/messages"));
    await sendButton(page).click();
    await answered;
    await expect(message(page)).toHaveValue(QUESTION);
    await expect(page.getByText("No messages yet.")).toBeVisible();
  });
});

test("DER-42-06: unsent text stays per node across node changes and the project list; a reload asks first and then drops it; without input no question", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openEmbedding(page);
  await message(page).fill("Entwurf für 2.2");

  await tree(page).getByRole("row", { name: "2.1 Chunking, No result yet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.1 Chunking");
  await expect(message(page)).toHaveValue("");
  await message(page).fill("Entwurf für 2.1");
  await tree(page).getByRole("row", { name: "2.2 Embedding-Modell, No result yet", exact: true }).click();
  await expect(message(page)).toHaveValue("Entwurf für 2.2");

  await page.getByRole("banner").getByRole("link", { name: "Projects" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Eigenes produktives RAG" }).click();
  await tree(page).getByRole("row", { name: "2.2 Embedding-Modell, No result yet", exact: true }).click();
  await expect(message(page)).toHaveValue("Entwurf für 2.2");
  await tree(page).getByRole("row", { name: "2.1 Chunking, No result yet", exact: true }).click();
  await expect(message(page)).toHaveValue("Entwurf für 2.1");

  // Reload with a non-empty input: the browser asks (beforeunload); after the reload the input is gone.
  const dialogs: string[] = [];
  page.on("dialog", (dialog) => {
    dialogs.push(dialog.type());
    void dialog.accept();
  });
  await page.reload();
  await expect.poll(() => dialogs).toEqual(["beforeunload"]);
  await expect(tree(page)).toBeVisible();
  await tree(page).getByRole("row", { name: "2.1 Chunking, No result yet", exact: true }).click();
  await expect(message(page)).toHaveValue("");

  // With an empty inputStore no question.
  await message(page).fill("x");
  await message(page).fill("");
  await page.reload();
  await expect(tree(page)).toBeVisible();
  expect(dialogs).toEqual(["beforeunload"]);
});

test.describe("DER-23-03 (rest): a long chat while sending", () => {
  test.use({ ramifoldEnv: async ({ project }, use) => use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO: "parts_5x2s" }) });

  // The chat history scrolls on its own in the chat column (TechSpec 2.19 "Höhe").
  const nodeArea = (page: Page) => page.locator(".workspace__chat-scroll");
  const atEnd = (page: Page) => nodeArea(page).evaluate((e) => e.scrollHeight > e.clientHeight && e.scrollHeight - e.scrollTop - e.clientHeight <= 1);

  test("(1) at the end: question and then answer appear and the history stays at the end", async ({ page, project }) => {
    await seed(project.dir, { history: 6 });
    await openNode(page, "2.2 Embedding-Modell, No result yet", "2.2 Embedding-Modell");
    await expect.poll(() => atEnd(page)).toBe(true);
    await message(page).fill(QUESTION);
    await sendButton(page).click();
    // The question and the running answer with its indicator (task #112).
    await expect(chatMessages(page)).toHaveCount(14);
    await expect(chatMessages(page).nth(12)).toContainText(QUESTION);
    await expect(chatMessages(page).last().getByRole("status")).toHaveText("AI request running in 2.2 Embedding-Modell");
    await expect.poll(() => atEnd(page)).toBe(true);
    await expect(chatMessages(page).last()).toBeInViewport();
    // Hang limit above the central 15 s (TechSpec 4.1 (a)): waits for the end of an AI run of 5 s to 10 s.
    await expect(chatMessages(page).last()).toContainText(DEMO_LINE, { timeout: 20_000 });
    await expect(chatMessages(page)).toHaveCount(14);
    await expect.poll(() => atEnd(page)).toBe(true);
    await expect(chatMessages(page).last()).toBeInViewport();
    await expectNoAxeViolations(page);
  });

  test("(1b) content growing below the end is not scrolling up: the sent question keeps the history at the end (#262)", async ({ page, project }) => {
    await seed(project.dir, { history: 6 });
    await openNode(page, "2.2 Embedding-Modell, No result yet", "2.2 Embedding-Modell");
    await expect.poll(() => atEnd(page)).toBe(true);
    // The race seen in CI: "Stop" (after `202`) grows the running answer by 10 px without a new message, and the scroll
    // event of the previous scroll to the end comes only after that. Here: 20 px more below the end, then the event.
    await nodeArea(page).evaluate((e) => {
      const below = document.createElement("div");
      below.style.height = "20px";
      e.append(below);
      e.dispatchEvent(new Event("scroll"));
    });
    await message(page).fill(QUESTION);
    await sendButton(page).click();
    await expect(chatMessages(page)).toHaveCount(14);
    await expect(chatMessages(page).nth(12)).toContainText(QUESTION);
    await expect.poll(() => atEnd(page)).toBe(true);
    await expect(chatMessages(page).last()).toBeInViewport();
    // Hang limit above the central 15 s (TechSpec 4.1 (a)): waits for the end of an AI run of 5 s to 10 s.
    await expect(chatMessages(page).last()).toContainText(DEMO_LINE, { timeout: 20_000 });
    await expect.poll(() => atEnd(page)).toBe(true);
  });

  test("(2) scrolled up: the arriving answer leaves the scroll position unchanged", async ({ page, project }) => {
    await seed(project.dir, { history: 6 });
    await openNode(page, "2.2 Embedding-Modell, No result yet", "2.2 Embedding-Modell");
    await message(page).fill(QUESTION);
    await sendButton(page).click();
    // The question and the running answer with its indicator (task #112).
    await expect(chatMessages(page).last().getByRole("status")).toBeVisible();
    await expect(chatMessages(page)).toHaveCount(14);
    await nodeArea(page).evaluate((e) => e.scrollTo({ top: 200 }));
    await expect.poll(() => nodeArea(page).evaluate((e) => e.scrollTop)).toBe(200);
    // Hang limit above the central 15 s (TechSpec 4.1 (a)): waits for the end of an AI run of 5 s to 10 s.
    await expect(chatMessages(page).last()).toContainText(DEMO_LINE, { timeout: 20_000 });
    expect(await nodeArea(page).evaluate((e) => e.scrollTop)).toBe(200);
    await expectNoAxeViolations(page);
  });
});
