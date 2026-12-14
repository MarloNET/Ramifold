import fsp from "node:fs/promises";
import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, expectNoAxeViolations, ramifoldTest } from "./fixtures";

// No execution of content (task #146, REQ-060; TechSpec 2.2, 4.3, traceability REQ-060): a corpus with embedded HTML
// (script, event attributes) and `javascript:` links in chat (question and AI answer, seeded and streamed), result,
// objective, titles (plan and node) and AI suggestions, shown in project list, tree, node header, context panel,
// suggestions and next to the export banner. Watched: page marker, dialogs, requests; the fixture fails the test on
// any console error (a CSP violation included).

const MARK = "__ramifoldXss";
const PROBE = "xss-probe";

/** Markdown content with every kind of executable content REQ-060 names, plus allowed links and images (K2). */
const CORPUS = [
  `<script>window.${MARK}="script";alert("script");fetch("/${PROBE}-script")</script>`,
  "",
  `Inline <img src="/${PROBE}-img" onerror="window.${MARK}='onerror';alert('onerror')"> image.`,
  "",
  `<div onclick="window.${MARK}='onclick';alert('onclick')">click me</div>`,
  "",
  `HTML <a href="javascript:window.${MARK}='html-link'">html link</a> and [md link](javascript:window.${MARK}=1) and <javascript:alert(1)>.`,
  "",
  `![bad image](javascript:window.${MARK}=2) and ![Picture](https://example.com/${PROBE}.png)`,
  "",
  "[safe](https://example.com/docs), [plain](http://example.com/plain) and [mail](mailto:team@example.com).",
].join("\n");

/** Visible text every rendered corpus contains (the HTML appears as text). */
const CORPUS_TEXT = [
  `<script>window.${MARK}="script";alert("script");fetch("/${PROBE}-script")</script>`,
  `<img src="/${PROBE}-img" onerror="window.${MARK}='onerror';alert('onerror')">`,
  `<div onclick="window.${MARK}='onclick';alert('onclick')">click me</div>`,
  `<a href="javascript:window.${MARK}='html-link'">html link</a>`,
];

const PLAN_TITLE = `<img src=/${PROBE}-title onerror=alert(1)> Plan`;
const NODE_TITLE = `<script>alert(2)</script><b onclick="alert(3)">Node</b> javascript:alert(4)`;
const SUGGESTED_TITLE = `<svg onload="alert(5)"> Suggested`;

const ID = {
  plan: "01JDQ7Z8M3A6Y2W4X5V7T9RXP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RXA0",
  node: "01JDQ7Z8M3A6Y2W4X5V7T9RXA1",
};

const scenarioFile = (projectDir: string) => path.join(projectDir, "scenario.json");
const step = (text: string) => ({ actions: [{ type: "init" }, { type: "reply", parts: 3, partMs: 100, text }] });

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    // Request 1: the chat answer is the corpus; request 2: suggestions with the corpus in title and objective.
    const suggestions = JSON.stringify({ suggestions: [{ title: SUGGESTED_TITLE, objective: CORPUS }] });
    await fsp.writeFile(scenarioFile(project.dir), JSON.stringify({ requests: [step(CORPUS), step(suggestions)], default: step("ok") }));
    // The record dir holds the request counter of fake-claude.
    await use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) });
  },
});

test.beforeEach(async ({ project }) => {
  const q = (n: number) => `01JDQ7Z8M3A6Y2W4X5V7T9RXQ${n}`;
  await writeSeedArea(project.dir);
  await writeSeedPlan(project.dir, {
    planId: ID.plan,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: PLAN_TITLE, objective: CORPUS, position: "a0" },
      { id: ID.node, parentId: ID.root, title: NODE_TITLE, objective: CORPUS, position: "a0" },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9RXV1", nodeId: ID.node, status: "concept", content: CORPUS, createdAt: "2026-11-24T10:00:00.000Z" }],
    chats: [
      {
        id: "01JDQ7Z8M3A6Y2W4X5V7T9RXC0",
        nodeId: ID.node,
        createdAt: "2026-11-24T09:42:00.000Z",
        events: [
          { t: "planner_message", id: q(0), text: CORPUS, at: "2026-11-24T09:42:00.000Z" },
          { t: "ai_start", id: q(1), replyTo: q(0), sessionRebuilt: false, at: "2026-11-24T09:42:05.000Z" },
          { t: "ai_text", id: q(1), text: CORPUS },
          { t: "ai_end", id: q(1), status: "complete", at: "2026-11-24T09:42:20.000Z" },
        ],
      },
    ],
  });
  await fsp.mkdir(path.join(project.dir, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(project.dir, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
});

type Watch = { dialogs: string[]; probes: string[]; external: string[] };

/** Records every dialog (and dismisses it), every request to a probe address and every request off the instance. */
function watch(page: Page): Watch {
  const seen: Watch = { dialogs: [], probes: [], external: [] };
  page.on("dialog", (dialog) => {
    seen.dialogs.push(dialog.message());
    void dialog.dismiss();
  });
  page.on("request", (request) => {
    const url = request.url();
    if (url.includes(PROBE)) seen.probes.push(url);
    if (new URL(url).hostname !== "127.0.0.1") seen.external.push(url);
  });
  return seen;
}

/** 0 executed scripts: no marker in the page context, no dialog, no request; no executable element in the DOM. */
async function expectNothingExecuted(page: Page, seen: Watch) {
  expect(await page.evaluate((mark) => (window as unknown as Record<string, unknown>)[mark], MARK)).toBeUndefined();
  expect(seen.dialogs).toEqual([]);
  expect(seen.probes).toEqual([]);
  expect(seen.external).toEqual([]);
  const executable = "script:not([src]), [onerror], [onclick], [onload], a[href^='javascript:' i], img, svg[onload], iframe, object, embed";
  await expect(page.locator("#root").locator(executable)).toHaveCount(0);
  // Only the bundle of the build is a script.
  expect(await page.locator("script").evaluateAll((scripts) => scripts.map((s) => (s as HTMLScriptElement).src !== ""))).toEqual([true]);
}

/** The corpus is shown as text; its links follow the rules of K2. */
async function expectCorpusAsText(area: Locator) {
  for (const text of CORPUS_TEXT) await expect(area).toContainText(text);
  // The autolink <javascript:alert(1)> loses its address and keeps its text.
  await expect(area).toContainText("javascript:alert(1)");
  for (const name of ["html link", "md link", "bad image", "click me", "javascript:alert(1)"])await expect(area.getByRole("link", { name, exact: true })).toHaveCount(0);
  const links = area.getByRole("link");
  await expect(links).toHaveCount(4);
  for (const [name, href] of [
    ["Picture", `https://example.com/${PROBE}.png`],
    ["safe", "https://example.com/docs"],
    ["plain", "http://example.com/plain"],
    ["mail", "mailto:team@example.com"],
  ] as const) {
    const link = area.getByRole("link", { name, exact: true });
    await expect(link).toHaveAttribute("href", href);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
  await expect(area.locator("img")).toHaveCount(0);
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const nodeRow = (page: Page) => tree(page).getByRole("row").filter({ hasText: NODE_TITLE });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const chatMessages = (page: Page) => page.getByRole("log").locator(".chat-message");

async function openNode(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${ID.plan}`);
  await consent;
  await expect(heading(page)).toHaveText(PLAN_TITLE);
  await nodeRow(page).click();
  await expect(heading(page)).toHaveText(`1 ${NODE_TITLE}`);
}

test("REQ-060 K1, K2: stored content in project list, tree, node header, objective, result, chat, context panel and with the export banner executes nothing and shows its HTML as text", async ({
  page,
}) => {
  const seen = watch(page);

  // Project list (UI-001): the plan title is text of the link.
  await page.goto("/");
  await expect(page.getByRole("link", { name: PLAN_TITLE, exact: true })).toBeVisible();
  await expectNothingExecuted(page, seen);

  // Root: header and objective.
  await page.getByRole("link", { name: PLAN_TITLE, exact: true }).click();
  await expect(heading(page)).toHaveText(PLAN_TITLE);
  await expect(tree(page).getByRole("row").filter({ hasText: PLAN_TITLE })).toHaveCount(1);
  await expectCorpusAsText(page.getByRole("main").getByRole("region", { name: "Objective" }));
  await expectNothingExecuted(page, seen);

  // Node: tree row with tooltip, header, objective, result, question and AI answer.
  await nodeRow(page).click();
  await expect(heading(page)).toHaveText(`1 ${NODE_TITLE}`);
  await nodeRow(page).hover();
  await expectCorpusAsText(page.getByRole("main").getByRole("region", { name: "Objective" }));
  await expectCorpusAsText(page.getByRole("main").getByRole("region", { name: "Result" }).locator(".result-content"));
  await expect(chatMessages(page)).toHaveCount(2);
  for (const n of [0, 1]) await expectCorpusAsText(chatMessages(page).nth(n));
  await expectNothingExecuted(page, seen);

  // Context panel (UI-008): titles, objectives and result as text of the context.
  await page.getByRole("button", { name: "Show context" }).click();
  const context = page.getByRole("dialog", { name: `Context for 1 ${NODE_TITLE}` });
  await expect(context).toBeVisible();
  for (const text of CORPUS_TEXT) await expect(context).toContainText(text);
  await expect(context).toContainText(NODE_TITLE);
  await expect(context.getByRole("link")).toHaveCount(0);
  await expectNothingExecuted(page, seen);
  await context.getByRole("button", { name: "Close" }).first().click();
  await expect(context).toHaveCount(0);

  // Export (MSG-010 banner) with the corpus in the plan.
  await page.getByRole("banner").getByRole("button", { name: "Export", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Exported to" })).toBeVisible();
  await expect(heading(page)).toHaveText(`1 ${NODE_TITLE}`);
  await expectNoAxeViolations(page);
  await expectNothingExecuted(page, seen);
});

test("REQ-060 K1, K2: a question, a streamed AI answer and AI suggestions with the corpus execute nothing; an accepted suggested title is text in the tree", async ({
  page,
}) => {
  const seen = watch(page);
  await openNode(page);

  // Chat: the question with the corpus and the streamed answer (scenario request 1).
  await page.getByRole("textbox", { name: "Message" }).fill(CORPUS);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(chatMessages(page)).toHaveCount(4);
  await expect(page.getByRole("button", { name: "Stop" })).toHaveCount(0, { timeout: 10_000 });
  for (const n of [2, 3]) await expectCorpusAsText(chatMessages(page).nth(n));
  await expectNothingExecuted(page, seen);

  // Suggestions (UI-005, scenario request 2): title and objective are field values.
  await page.getByRole("button", { name: "Suggest sub-items" }).click();
  const card = page.getByRole("region", { name: "Suggested sub-items" }).getByRole("group", { name: "Suggestion 1", exact: true });
  await expect(card.getByRole("textbox", { name: "Title (required)" })).toHaveValue(SUGGESTED_TITLE, { timeout: 10_000 });
  await expect(card.getByRole("textbox", { name: "Objective" })).toHaveValue(CORPUS);
  await expectNothingExecuted(page, seen);

  await card.getByRole("button", { name: "Accept" }).click();
  await expect(tree(page).getByRole("row").filter({ hasText: SUGGESTED_TITLE })).toHaveCount(1);
  await expectNothingExecuted(page, seen);
});
