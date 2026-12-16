import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest as test } from "./fixtures";

// Opening a node (task #78): UI-003 node area with node header, objective, result and chat as saved in the files;
// states loading, empty and default. docs/ux/screens/UI-003-workspace/screen.md; TechSpec 2.4, 2.5, 2.7.

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9R6P1",
  title: "Eigenes produktives RAG",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R6A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R6A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R6A2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9R6A3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9R6A4",
  n23: "01JDQ7Z8M3A6Y2W4X5V7T9R6A5",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9R6A6",
};
const SINGLE = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R6P2", title: "Monitoring-Konzept", root: "01JDQ7Z8M3A6Y2W4X5V7T9R6B0" };
const OBJECTIVE = "Welches Embedding-Modell nutzen wir für deutsche Fachtexte? Kriterien: Qualität, Lizenz, Betriebskosten.";
/** Long enough that node area and chat do not fit into 1280 × 800, so the node area scrolls. */
const RESULT = ["Embedding-Modell", "", ...Array.from({ length: 30 }, (_, i) => `- Kandidat ${i + 1}: BAAI/bge-m3`)].join("\n");
const LONG_TITLE = "Betrieb, Monitoring und Kostenkontrolle der Retrieval-Pipeline über alle Umgebungen und Mandanten hinweg";
const MESSAGES = [
  { sender: "You", time: "Nov 24, 10:42", text: "Welche Embedding-Modelle kommen in Frage?" },
  // Shown as a Markdown list (task #89): the numbers are list markers, not text.
  { sender: "AI", time: "Nov 24, 10:42", text: "1. BAAI/bge-m3\n2. intfloat/multilingual-e5-large", shown: "BAAI/bge-m3\nintfloat/multilingual-e5-large" },
  { sender: "You", time: "Nov 24, 10:44", text: "Nur Open Source, bitte." },
  { sender: "AI", time: "Nov 24, 10:44", text: "Alle drei Modelle stehen unter MIT oder Apache 2.0." },
];

/** Node 2.2 with objective, result "Concept" and 4 chat messages (AC-REQ-010-01); 2.3 new; a plan with only its root. */
async function seedPlans(projectFolder: string) {
  const q = (n: number) => `01JDQ7Z8M3A6Y2W4X5V7T9R6Q${n}`;
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: RAG.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: RAG.root, parentId: null, title: RAG.title, position: "a0", objective: "Produktives RAG für interne Dokumente planen" },
      { id: RAG.n1, parentId: RAG.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: RAG.n2, parentId: RAG.root, title: "Retrieval", position: "a1" },
      { id: RAG.n21, parentId: RAG.n2, title: "Chunking", position: "a0" },
      { id: RAG.n22, parentId: RAG.n2, title: "Embedding-Modell", position: "a1", objective: OBJECTIVE },
      { id: RAG.n23, parentId: RAG.n2, title: "Reranking", position: "a2" },
      { id: RAG.n3, parentId: RAG.root, title: LONG_TITLE, position: "a2" },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R6V1", nodeId: RAG.n22, status: "fixed", content: "Alte Fassung", createdAt: "2026-11-23T10:00:00.000Z" },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R6V2", nodeId: RAG.n22, status: "concept", content: RESULT, createdAt: "2026-11-24T10:00:00.000Z" },
    ],
    chats: [
      {
        id: "01JDQ7Z8M3A6Y2W4X5V7T9R6C0",
        nodeId: RAG.n22,
        createdAt: "2026-11-24T09:42:00.000Z",
        events: [
          { t: "planner_message", id: q(1), text: MESSAGES[0]!.text, at: "2026-11-24T09:42:00.000Z" },
          { t: "ai_start", id: q(2), replyTo: q(1), sessionRebuilt: false, at: "2026-11-24T09:42:05.000Z" },
          { t: "ai_text", id: q(2), text: "1. BAAI/bge-m3\n" },
          { t: "ai_text", id: q(2), text: "2. intfloat/multilingual-e5-large" },
          { t: "ai_end", id: q(2), status: "complete", at: "2026-11-24T09:42:20.000Z" },
          { t: "planner_message", id: q(3), text: MESSAGES[2]!.text, at: "2026-11-24T09:44:00.000Z" },
          { t: "ai_start", id: q(4), replyTo: q(3), sessionRebuilt: false, at: "2026-11-24T09:44:03.000Z" },
          { t: "ai_text", id: q(4), text: MESSAGES[3]!.text },
          { t: "ai_end", id: q(4), status: "complete", at: "2026-11-24T09:44:10.000Z" },
        ],
      },
    ],
  });
  await writeSeedPlan(projectFolder, {
    planId: SINGLE.planId,
    createdAt: "2026-11-12T08:00:00.000Z",
    nodes: [{ id: SINGLE.root, parentId: null, title: SINGLE.title }],
  });
}

// Local time of the chat times is Berlin (UTC+1 in November): 09:42Z is shown as 10:42.
test.use({ timezoneId: "Europe/Berlin" });

test.beforeEach(async ({ project }) => {
  await seedPlans(project.dir);
});

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const nodeArea = (page: Page) => page.getByRole("main");

/** axe for UI-003; while a node loads there is no node header yet, so the page has no h1 (only then excepted). */
async function expectNoAxeViolations(page: Page, options: { loading?: boolean } = {}) {
  const builder = new AxeBuilder({ page });
  const axe = await (options.loading ? builder.disableRules(["page-has-heading-one"]) : builder).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

async function openRagNode(page: Page, row: string, heading: string) {
  await page.goto(`/plans/${RAG.planId}`);
  await treeRow(page, row).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
}

test("AC-REQ-010-01, DER-23-04: 2.2 shows number, title, objective, result with Concept and the 4 messages in order", async ({
  page,
}) => {
  await openRagNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
  const main = nodeArea(page);

  // Node header with the objective, then the section Chat; the section Result in the column on the right (TechSpec 2.19).
  const header = main.getByRole("heading", { level: 1, name: "2.2 Embedding-Modell" });
  const objective = main.getByRole("region", { name: "Objective" });
  const result = main.getByRole("region", { name: "Result" });
  const chat = main.getByRole("region", { name: "Chat" });
  await expect(objective).toContainText(OBJECTIVE);
  const tops = await Promise.all([header, objective, chat].map(async (l) => (await l.boundingBox())!.y));
  expect([...tops].sort((a, b) => a - b)).toEqual(tops);
  const chatBox = (await chat.boundingBox())!;
  expect((await result.boundingBox())!.x).toBeGreaterThanOrEqual(chatBox.x + chatBox.width);

  // Result: status pill "Concept" (symbol + word) and the content of the latest version.
  await expect(result.getByRole("heading", { level: 2 })).toHaveText("Result");
  await expect(result.locator(".status-badge")).toHaveText("Concept");
  await expect(result.locator('.status-badge [data-icon="status-concept"]')).toHaveCount(1);
  // The content as Markdown (task #89): a paragraph and the 30 list items.
  await expect(result.locator(".result-content p")).toHaveText("Embedding-Modell");
  await expect(result.locator(".result-content li")).toHaveText(Array.from({ length: 30 }, (_, i) => `Kandidat ${i + 1}: BAAI/bge-m3`));
  await expect(result.getByText("Alte Fassung")).toHaveCount(0);

  // Chat: 4 messages in chat order with sender, local time and text.
  const log = chat.getByRole("log");
  await expect(log).toHaveAttribute("aria-live", "polite");
  const messages = log.locator(".chat-message");
  await expect(messages).toHaveCount(4);
  for (const [index, expected] of MESSAGES.entries()) {
    const message = messages.nth(index);
    await expect(message.locator(".chat-message__sender")).toHaveText(expected.sender);
    await expect(message.locator("time")).toHaveText(expected.time);
    await expect(message.locator(".markdown")).toHaveText(expected.shown ?? expected.text, { useInnerText: true });
  }
  // "AI" with the bot symbol, "You" without symbol; the planner on the right, the AI on the left.
  await expect(messages.nth(1).locator('[data-icon="ai-sender"]')).toHaveCount(1);
  await expect(messages.nth(0).locator("[data-icon]")).toHaveCount(0);
  const logBox = (await log.boundingBox())!;
  const you = (await messages.nth(0).boundingBox())!;
  const ai = (await messages.nth(1).boundingBox())!;
  expect(you.x + you.width).toBeCloseTo(logBox.x + logBox.width, 0);
  expect(ai.x).toBeCloseTo(logBox.x, 0);

  // The chat log is a tab stop of its own.
  await log.focus();
  await expect(log).toBeFocused();
  await expectNoAxeViolations(page);
});

test("DER-23-03: opening scrolls the chat history to the end of the chat; tree and header do not scroll with it (DER-23-04, DER-353-03)", async ({
  page,
}) => {
  // Low enough that the 4 messages overflow the chat column, which no longer shares its height with the result.
  await page.setViewportSize({ width: 1280, height: 600 });
  await openRagNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
  // The chat history scrolls on its own in the chat column (TechSpec 2.19 "Höhe").
  const main = page.locator(".workspace__chat-scroll");
  const atEnd = () => main.evaluate((e) => e.scrollHeight > e.clientHeight && e.scrollHeight - e.scrollTop - e.clientHeight <= 1);
  await expect.poll(atEnd).toBe(true);
  await expect(page.getByRole("log").locator(".chat-message").last()).toBeInViewport();

  // Only the chat history scrolls: the window does not, header and tree keep their place.
  const headerBox = await page.getByRole("banner").boundingBox();
  const treeBox = await tree(page).boundingBox();
  await main.evaluate((e) => e.scrollTo({ top: 0 }));
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(await page.getByRole("banner").boundingBox()).toEqual(headerBox);
  expect(await tree(page).boundingBox()).toEqual(treeBox);

  // Scrolled up by the planner: opening another node and coming back starts again at the end.
  await treeRow(page, "2.1 Chunking, No result yet").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.1 Chunking");
  await treeRow(page, "2.2 Embedding-Modell, Concept").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.2 Embedding-Modell");
  await expect.poll(atEnd).toBe(true);
  await expectNoAxeViolations(page);
});

test("DER-23-04: a long title wraps over several lines in the node header", async ({ page }) => {
  await openRagNode(page, `3 ${LONG_TITLE}, No result yet`, `3 ${LONG_TITLE}`);
  const heading = page.getByRole("heading", { level: 1 });
  const lineHeight = await heading.evaluate((e) => parseFloat(getComputedStyle(e).lineHeight));
  expect((await heading.boundingBox())!.height).toBeGreaterThan(lineHeight * 1.5);
  expect(await heading.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  await expectNoAxeViolations(page);
});

test("AC-REQ-010-02, DER-23-02: a new node shows No result yet., No messages yet. and No objective.", async ({ page }) => {
  await openRagNode(page, "2.3 Reranking, No result yet", "2.3 Reranking");
  const main = nodeArea(page);
  await expect(main.getByRole("region", { name: "Objective" })).toHaveText("ObjectiveNo objective.");
  const result = main.getByRole("region", { name: "Result" });
  await expect(result.locator(".status-badge")).toHaveText("No result yet");
  await expect(result.locator('.status-badge [data-icon="status-none"]')).toHaveCount(1);
  await expect(result.getByText("No result yet.", { exact: true })).toBeVisible();
  const chat = main.getByRole("region", { name: "Chat" });
  await expect(chat.getByText("No messages yet.", { exact: true })).toBeVisible();
  await expect(chat.getByRole("log")).toHaveCount(0);
  // Empty states without symbol (DESIGN.md "Bewusst ohne Symbol").
  // Only the pill, the node actions "Add child" and "More actions" (Design 0.5, task #354), "Edit result" (task #90), "Open result in large view" (task #356),
  // "Summarize with AI" (task #129), "Collapse result" (task #354) and the chat input "Suggest sub-items", "Show
  // context" and "Send" (task #109).
  await expect(main.locator("[data-icon]")).toHaveCount(10);
  await expect(main.locator('[data-icon="add-child"]')).toHaveCount(1);
  await expect(main.locator('[data-icon="more-actions"]')).toHaveCount(1);
  await expect(main.locator('[data-icon="column-right"]')).toHaveCount(1);
  await expect(main.locator('[data-icon="edit-result"]')).toHaveCount(1);
  await expect(main.locator('[data-icon="open-large"]')).toHaveCount(1);
  await expect(main.locator('[data-icon="summarize"]')).toHaveCount(1);
  for (const name of ["suggest", "show-context", "send"]) await expect(main.locator(`[data-icon="${name}"]`)).toHaveCount(1);
  await expectNoAxeViolations(page);
});

test("DER-23-02: a root without children shows only the root in the tree and its empty node", async ({ page }) => {
  await page.goto(`/plans/${SINGLE.planId}`);
  await expect(tree(page).getByRole("row")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(SINGLE.title);
  await expect(nodeArea(page).getByText("No result yet.", { exact: true })).toBeVisible();
  await expect(nodeArea(page).getByText("No messages yet.", { exact: true })).toBeVisible();
  await expect(nodeArea(page).getByText("No objective.", { exact: true })).toBeVisible();
  await expectNoAxeViolations(page);
});

test("DER-23-01: selecting a node shows Loading node… in the node area, then the node", async ({ page }) => {
  await page.goto(`/plans/${RAG.planId}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(RAG.title);

  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**/api/plans/${RAG.planId}/nodes/${RAG.n22}`, async (route) => {
    await released;
    await route.fallback();
  });
  await treeRow(page, "2.2 Embedding-Modell, Concept").click();
  await expect(nodeArea(page)).toHaveText("Loading node…");
  await expect(nodeArea(page).locator("[data-icon]")).toHaveCount(0);
  await expect(treeRow(page, "2.2 Embedding-Modell, Concept")).toHaveAttribute("aria-selected", "true");
  await expectNoAxeViolations(page, { loading: true });

  release();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.2 Embedding-Modell");
  await expect(nodeArea(page).getByText("Loading node…")).toHaveCount(0);
});

test("a late node answer does not replace the node selected meanwhile", async ({ page }) => {
  await page.goto(`/plans/${RAG.planId}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(RAG.title);
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**/api/plans/${RAG.planId}/nodes/${RAG.n22}`, async (route) => {
    await released;
    await route.fallback();
  });
  await treeRow(page, "2.2 Embedding-Modell, Concept").click();
  await expect(nodeArea(page)).toHaveText("Loading node…");
  await treeRow(page, "2.3 Reranking, No result yet").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.3 Reranking");

  const answered = page.waitForResponse(`**/api/plans/${RAG.planId}/nodes/${RAG.n22}`);
  release();
  await answered;
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 0)));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.3 Reranking");
});

test.describe("node area with a German browser language (REQ-068)", () => {
  test.use({ locale: "de-DE" });

  test("all texts and the time format stay English", async ({ page }) => {
    await openRagNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
    const main = nodeArea(page);
    await expect(main.getByRole("heading", { level: 2, name: "Result" })).toBeVisible();
    await expect(main.getByRole("heading", { level: 2, name: "Chat" })).toBeVisible();
    await expect(main.locator(".status-badge")).toHaveText("Concept");
    await expect(main.locator("time").first()).toHaveText("Nov 24, 10:42");
    await expect(main.locator(".chat-message__sender")).toHaveText(["You", "AI", "You", "AI"]);

    await treeRow(page, "2.3 Reranking, No result yet").click();
    await expect(main.getByText("No result yet.", { exact: true })).toBeVisible();
    await expect(main.getByText("No messages yet.", { exact: true })).toBeVisible();
    await expect(main.getByText("No objective.", { exact: true })).toBeVisible();
  });
});
