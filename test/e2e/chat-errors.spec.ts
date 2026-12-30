import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest } from "./fixtures";
import { withoutOutline } from "../helpers/plan-outline";

// Errors and aborts in the chat and "Send again" (task #116, story #47): UI-003.error (mark "incomplete" with the short
// text of the cause, warning banner MSG-007), action "Send again", and UI-009 before "Send again". docs/ux/screens/
// UI-003-workspace/screen.md, UI-009-data-notice/screen.md; TechSpec 2.7, 2.11. AC-REQ-028-01, AC-REQ-028-02,
// DER-47-01 to DER-47-04. The hard abort itself (AC-REQ-028-03) is proven in test/integration/chat.test.ts; here the
// chat it leaves behind (DER-47-03).

/**
 * The first request of the instance runs the step of the shipped scenario `first`; every further request (Send again)
 * gets the demo answer. fake-claude records every run in the project folder (outside `.ramifold/`).
 */
const FIRST_STEPS = {
  network_after_2: [{ type: "init" }, { type: "reply", parts: 5, partMs: 300, stopAfter: 2 }, { type: "error", message: "Connection error: fetch failed" }],
  usage_limit: [{ type: "init" }, { type: "error", message: "Claude usage limit reached. Your limit will reset at 5pm." }],
  provider_error: [{ type: "init" }, { type: "error", message: "API Error: 529 Overloaded" }],
  complete: [{ type: "init" }, { type: "reply", parts: 5, partMs: 100 }],
} as const;

const test = ramifoldTest.extend<{ first: keyof typeof FIRST_STEPS }>({
  first: ["network_after_2", { option: true }],
  ramifoldEnv: async ({ project, first }, use) => {
    const scenarioFile = path.join(project.dir, "scenario.json");
    const demo = { actions: [{ type: "init" }, { type: "reply", parts: 5, partMs: 100 }] };
    await fsp.writeFile(scenarioFile, JSON.stringify({ requests: [{ actions: FIRST_STEPS[first] }], default: demo }));
    await use({ RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile, RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record") });
  },
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RFP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RFA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RFA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RFA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RFA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RFA4",
  chat: "01JDQ7Z8M3A6Y2W4X5V7T9RFC0",
  question: "01JDQ7Z8M3A6Y2W4X5V7T9RFQ1",
  answer: "01JDQ7Z8M3A6Y2W4X5V7T9RFQ2",
};
const QUESTION = "Welche Embedding-Modelle kommen in Frage?";
/** First and last line of the demo chat answer (tools/fake-claude/scenarios.mjs). */
const DEMO_HEADING = "Simulated answer";
const DEMO_LAST = "More in the";
const MSG_007 = (cause: string) => `The AI answer is incomplete. Cause: ${cause} Your message is kept; use "Send again" to ask again.`;

/** The chat of 2.2 after Ramifold was stopped hard during the answer: question, `ai_start` and two parts, no `ai_end`. */
const STOPPED_CHAT = [
  { t: "planner_message", id: RAG.question, text: QUESTION, at: "2026-11-24T09:42:00.000Z" },
  { t: "ai_start", id: RAG.answer, replyTo: RAG.question, sessionRebuilt: false, at: "2026-11-24T09:42:02.000Z" },
  { t: "ai_text", id: RAG.answer, text: "Erster Teil. " },
  { t: "ai_text", id: RAG.answer, text: "Zweiter Teil." },
];

/** Changes the title of 2.1 in its file, as an editor would: the next write of the plan makes it read-only. */
async function changeByHand(projectFolder: string) {
  const file = path.join(areaPaths(projectFolder).planDir(RAG.planId), "nodes", `${RAG.n21}.json`);
  const node = JSON.parse(await fsp.readFile(file, "utf8")) as Record<string, unknown>;
  await fsp.writeFile(file, `${JSON.stringify({ ...node, title: "Chunking (von Hand)" }, null, 2)}\n`);
}

async function seed(projectFolder: string, options: { consent?: boolean; chat?: Record<string, unknown>[] } = {}) {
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
    ],
    chats: options.chat === undefined ? [] : [{ id: RAG.chat, nodeId: RAG.n22, createdAt: "2026-11-24T09:42:00.000Z", events: options.chat }],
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
const chatMessages = (page: Page) => page.getByRole("log").locator(".chat-message");
const sendAgain = (page: Page) => page.getByRole("button", { name: "Send again" });
const warningBanner = (page: Page) => page.locator('.banner[data-variant="warn"]');
const dataNotice = (page: Page) => page.getByRole("dialog", { name: "Your content is sent to the AI provider" });

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

async function attachScreenshot(page: Page, state: string) {
  const { width } = page.viewportSize()!;
  await test.info().attach(`${state}@${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
}

/** Opens 2.2 and waits until its consent is loaded. */
async function openEmbedding(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
  await tree(page).getByRole("row", { name: "2.2 Embedding-Modell, No result yet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.2 Embedding-Modell");
}

async function send(page: Page) {
  await message(page).fill(QUESTION);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}

/** Every POST of the page to …/chat/resend. */
function recordResends(page: Page): string[] {
  const resends: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/chat/resend")) resends.push(request.postData() ?? "");
  });
  return resends;
}

async function records(projectFolder: string): Promise<Array<{ stdin: string; resumeId: string | null }>> {
  const dir = path.join(projectFolder, "record");
  const names = (await fsp.readdir(dir).catch(() => [] as string[])).filter((name) => /^\d+\.json$/.test(name)).sort();
  return Promise.all(names.map(async (name) => JSON.parse(await fsp.readFile(path.join(dir, name), "utf8"))));
}

test("UI-003.error AC-REQ-028-01, DER-47-01: network after 2 of 5 parts — the question stays, the 2 parts stay with the mark incomplete and the cause, MSG-007 as warning banner; Send again is offered", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openEmbedding(page);
  await send(page);

  const answer = chatMessages(page).nth(1);
  const mark = answer.locator('.status-badge[data-kind="incomplete"]');
  await expect(mark).toHaveText("incomplete – There is no connection to the AI provider.");
  await expect(mark.locator('[data-icon="error"]')).toHaveCount(1);
  await expect(chatMessages(page).first()).toContainText(QUESTION);
  await expect(answer.getByRole("heading", { name: DEMO_HEADING })).toBeVisible();
  await expect(answer).not.toContainText(DEMO_LAST);
  await expect(warningBanner(page)).toHaveRole("alert");
  await expect(warningBanner(page)).toHaveText(MSG_007("There is no connection to the AI provider."));
  await expect(warningBanner(page).locator('[data-icon="warning"]')).toHaveCount(1);
  await expect(sendAgain(page)).toHaveCount(1);
  await expect(answer.getByRole("button", { name: "Send again" }).locator('[data-icon="send-again"]')).toHaveCount(1);
  await expectNoAxeViolations(page);
});

for (const [first, cause] of [
  ["usage_limit", "The usage limit of the AI provider was reached."],
  ["provider_error", "The AI provider reported an error."],
] as const) {
  test.describe(() => {
    test.use({ first });
    test(`UI-003.error AC-REQ-028-02, DER-47-01: ${first} before the first part — the question stays, the answer without text body shows the mark with the cause, MSG-007`, async ({
      page,
      project,
    }) => {
      await seed(project.dir);
      await openEmbedding(page);
      await send(page);

      const answer = chatMessages(page).nth(1);
      await expect(answer.locator('.status-badge[data-kind="incomplete"]')).toHaveText(`incomplete – ${cause}`);
      await expect(answer.locator(".markdown")).toHaveCount(0);
      await expect(chatMessages(page).first()).toContainText(QUESTION);
      await expect(warningBanner(page)).toHaveText(MSG_007(cause));
      await expectNoAxeViolations(page);
    });
  });
}

test("UI-003 Send again DER-47-02: the same question again without a copy; the incomplete answer stays, the new answer follows below; Send again and MSG-007 are gone", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openEmbedding(page);
  await send(page);
  await expect(sendAgain(page)).toBeVisible();

  await sendAgain(page).click();
  await expect(chatMessages(page)).toHaveCount(3);
  await expect(chatMessages(page).nth(2)).toContainText(DEMO_LAST);
  await expect(chatMessages(page).filter({ hasText: QUESTION })).toHaveCount(1);
  await expect(chatMessages(page).nth(1).locator('.status-badge[data-kind="incomplete"]')).toBeVisible();
  await expect(chatMessages(page).nth(2).locator(".status-badge")).toHaveCount(0);
  await expect(sendAgain(page)).toHaveCount(0);
  await expect(warningBanner(page)).toHaveCount(0);
  expect((await records(project.dir)).map((run) => withoutOutline(run.stdin))).toEqual([QUESTION, QUESTION]);
  await expectNoAxeViolations(page);

  // A later question makes the incomplete answer no longer the latest: no Send again.
  await message(page).fill("Und welches ist am günstigsten?");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(chatMessages(page)).toHaveCount(5);
  await expect(sendAgain(page)).toHaveCount(0);
});

test("UI-003.error DER-47-03: after Ramifold was stopped hard, the question and the saved parts show as incomplete with 'Ramifold was stopped during the request.' and Send again", async ({
  page,
  project,
}) => {
  await seed(project.dir, { chat: STOPPED_CHAT });
  await openEmbedding(page);

  await expect(chatMessages(page)).toHaveCount(2);
  await expect(chatMessages(page).first()).toContainText(QUESTION);
  const answer = chatMessages(page).nth(1);
  await expect(answer).toContainText("Erster Teil. Zweiter Teil.");
  await expect(answer.locator('.status-badge[data-kind="incomplete"]')).toHaveText("incomplete – Ramifold was stopped during the request.");
  await expect(answer.getByRole("button", { name: "Send again" })).toBeVisible();
  await expectNoAxeViolations(page);
});

test.describe(() => {
  test.use({ first: "usage_limit" });
  test("UI-009 DER-47-04: with the data notice unconfirmed, Send again opens UI-009 first; Cancel and ESC send nothing, Continue sends the question again", async ({
    page,
    project,
  }) => {
    await seed(project.dir, { consent: false, chat: STOPPED_CHAT });
    const resends = recordResends(page);
    await openEmbedding(page);

    await sendAgain(page).click();
    await expect(dataNotice(page)).toBeVisible();
    await expectNoAxeViolations(page);
    await dataNotice(page).getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(dataNotice(page)).toHaveCount(0);

    await sendAgain(page).click();
    await expect(dataNotice(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dataNotice(page)).toHaveCount(0);
    expect(resends).toEqual([]);
    await expect(chatMessages(page)).toHaveCount(2);
    await expect(sendAgain(page)).toBeVisible();

    await sendAgain(page).click();
    await dataNotice(page).getByRole("checkbox", { name: "I understand and want to continue" }).check();
    await dataNotice(page).getByRole("button", { name: "Continue" }).click();
    await expect(dataNotice(page)).toHaveCount(0);
    // The first request of the instance ends with usage_limit: a further incomplete answer below the first one.
    await expect(chatMessages(page)).toHaveCount(3);
    expect(resends).toEqual([JSON.stringify({ messageId: RAG.question })]);
    await expect(chatMessages(page).nth(2).locator('.status-badge[data-kind="incomplete"]')).toHaveText(
      "incomplete – The usage limit of the AI provider was reached.",
    );
    expect((await records(project.dir)).map((run) => withoutOutline(run.stdin))).toEqual([QUESTION]);
  });
});

test.describe(() => {
  // The browser logs the 409 answer of "Send" as a console error.
  test.use({ expectedConsoleErrors: [/status of 409/] });
  test("UI-003.read-only (bug #492): Send again is aria-disabled like Send and sends nothing", async ({ page, project }) => {
    await seed(project.dir, { chat: STOPPED_CHAT });
    const resends = recordResends(page);
    await openEmbedding(page);
    await expect(sendAgain(page)).not.toHaveAttribute("aria-disabled");
    await changeByHand(project.dir);

    // The 409 of "Send" makes the window read-only (MSG-005).
    await send(page);
    await expect(page.getByRole("button", { name: "Send", exact: true })).toHaveAttribute("aria-disabled", "true");
    await expect(sendAgain(page)).toHaveAttribute("aria-disabled", "true");
    await sendAgain(page).click({ force: true });
    await expect(chatMessages(page)).toHaveCount(2);
    expect(resends).toEqual([]);
    expect(await records(project.dir)).toEqual([]);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.read-only-send-again");
  });
});

test.describe(() => {
  test.use({ first: "complete", expectedConsoleErrors: [/status of 409/] });
  test("UI-003 Send again (bug #492): after 409 not_resendable — the question was sent again in another window — the node loads anew and Send again goes", async ({
    page,
    project,
  }) => {
    await seed(project.dir, { chat: STOPPED_CHAT });
    await openEmbedding(page);
    const other = await page.context().newPage();
    await openEmbedding(other);

    await sendAgain(other).click();
    await expect(chatMessages(other)).toHaveCount(3);
    await expect(chatMessages(other).nth(2)).toContainText(DEMO_LAST);
    // This window keeps the chat it loaded: Send again still stands, the run in the other window has ended.
    await expect(page.getByRole("log").getByRole("status")).toHaveCount(0);
    await expect(sendAgain(page)).toBeVisible();

    const answer = page.waitForResponse((response) => response.url().endsWith("/chat/resend"));
    await sendAgain(page).click();
    expect((await answer).status()).toBe(409);
    await expect(sendAgain(page)).toHaveCount(0);
    await expect(chatMessages(page)).toHaveCount(3);
    await expect(chatMessages(page).nth(2)).toContainText(DEMO_LAST);
    expect((await records(project.dir)).map((run) => withoutOutline(run.stdin))).toEqual([QUESTION]);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.not-resendable");
  });
});
