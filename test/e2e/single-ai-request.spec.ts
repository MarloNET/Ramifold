import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, nodeAction, ramifoldTest, suggestionsDialog } from "./fixtures";
import { withoutOutline } from "../helpers/plan-outline";

// One AI request at a time in the web-ui (task #106, story #41): AC-REQ-069-01 to -05, DER-41-01 to DER-41-03.
// TechSpec 2.7 "Zustandsabbildung" UI-003.disabled (`windowStore.aiRequest`), 2.10 "Auslösen" step 1, 2.16 MSG-003 as
// `Banner` `warn` (`warning`, triangle-alert, `role="alert"`). Two windows of the same instance; the request runs in
// window A, window B tries. fake-claude records every run, so "the agent gets no request" is the number of records.

const { fakeScenarios } = (await import(path.resolve("tools/fake-claude/scenarios.mjs"))) as { fakeScenarios: Record<string, unknown> };

const scenarioFile = (projectDir: string) => path.join(projectDir, "scenario.json");
const useScenario = (projectDir: string, scenario: unknown) => fsp.writeFile(scenarioFile(projectDir), JSON.stringify(scenario));
const recordDir = (projectDir: string) => path.join(projectDir, "record");

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    await useScenario(project.dir, fakeScenarios.slow_60s);
    await use({ RAMIFOLD_FAKE_RECORD_DIR: recordDir(project.dir), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) });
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
  n31: "01JDQ7Z8M3A6Y2W4X5V7T9RWA6",
};
const QUESTION_22 = "Welche Embedding-Modelle kommen in Frage?";
const QUESTION_31 = "Welche Metriken brauchen wir?";
const DEMO_LINE = "This answer comes from the simulated Claude Code, not from Claude.";
const MSG_003_MESSAGE = "AI request running in 2.2 Embedding-Modell. Your message was not sent.";
const MSG_003_REQUEST = "AI request running in 2.2 Embedding-Modell. Your request was not sent.";
const ROW_22 = "2.2 Embedding-Modell, No result yet";
const ROW_22_RUNNING = "2.2 Embedding-Modell, No result yet, AI running";
const ROW_3 = "3 Evaluation, No result yet";
const ROW_31 = "3.1 Metriken, No result yet";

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
      { id: RAG.n31, parentId: RAG.n3, title: "Metriken", position: "a0", objective: "Wie messen wir die Qualität?" },
    ],
  });
  // Data notice confirmed (TechSpec 2.11), so that the AI actions send at once.
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

async function records(projectFolder: string): Promise<Array<{ stdin: string; context: string }>> {
  const names = (await fsp.readdir(recordDir(projectFolder)).catch(() => [] as string[])).filter((name) => /^\d+\.json$/.test(name)).sort();
  return Promise.all(names.map(async (name) => JSON.parse(await fsp.readFile(path.join(recordDir(projectFolder), name), "utf8"))));
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const message = (page: Page) => page.getByRole("textbox", { name: "Message" });
const sendButton = (page: Page) => page.getByRole("button", { name: "Send", exact: true });
const suggestButton = (page: Page) => page.getByRole("button", { name: "Suggest sub-items" });
const summarizeButton = (page: Page) => page.getByRole("button", { name: "Summarize with AI" });
const chatMessages = (page: Page) => page.getByRole("log").locator(".chat-message");
/** The warning banner MSG-003 (`role="alert"`). */
const msg003 = (page: Page) => page.getByRole("alert").filter({ hasText: /^AI request running in / });

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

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

/** Window A starts a chat request in 2.2; it runs until the scenario ends. */
async function startRequestIn22(page: Page) {
  await openPlan(page);
  await selectNode(page, ROW_22, "2.2 Embedding-Modell");
  const accepted = page.waitForResponse((response) => response.url().endsWith("/chat/messages"));
  await message(page).fill(QUESTION_22);
  await sendButton(page).click();
  expect((await accepted).status()).toBe(202);
  await expect(treeRow(page, ROW_22_RUNNING)).toBeVisible();
}

/** Window B, opened after the start, with node `row` selected. */
async function otherWindow(page: Page, row: string, title: string): Promise<Page> {
  const other = await page.context().newPage();
  await openPlan(other);
  await expect(treeRow(other, ROW_22_RUNNING)).toBeVisible();
  await selectNode(other, row, title);
  return other;
}

/** Every POST of the page to an AI request path (chat, suggestions, summary). */
function recordAiPosts(page: Page): string[] {
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && /\/(chat\/messages|suggestions\/request|summary\/request)$/.test(request.url())) posts.push(request.url());
  });
  return posts;
}

async function expectWarningBanner(page: Page, text: string) {
  await expect(msg003(page)).toHaveText(text);
  await expect(msg003(page)).toHaveAttribute("data-variant", "warn");
  await expect(msg003(page).locator('svg[data-icon="warning"]')).toBeVisible();
}

test("AC-REQ-069-01, DER-41-01 (UI-003.disabled, MSG-003 Chat): a second message in 2.2 is not sent, MSG-003 shows and the message stays", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await startRequestIn22(page);
  const posts = recordAiPosts(page);

  await message(page).fill("Und welche Dimension?");
  await expect(sendButton(page)).toHaveAttribute("aria-disabled", "true");
  // `aria-disabled` keeps the button operable; Playwright waits for enabled buttons unless forced.
  await sendButton(page).click({ force: true });

  await expectWarningBanner(page, MSG_003_MESSAGE);
  await expect(message(page)).toHaveValue("Und welche Dimension?");
  expect(posts).toEqual([]);
  expect(await records(project.dir)).toHaveLength(1);
  await expectNoAxeViolations(page);
});

test("AC-REQ-069-02, DER-41-01, DER-41-03 (UI-003.disabled): in 3.1 of another window Send, Suggest and Summarize are aria-disabled and focusable; Send shows MSG-003 and keeps the message", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await startRequestIn22(page);
  const other = await otherWindow(page, ROW_31, "3.1 Metriken");
  const posts = recordAiPosts(other);

  await message(other).fill(QUESTION_31);
  for (const button of [sendButton(other), suggestButton(other), summarizeButton(other)]) {
    await expect(button).toHaveAttribute("aria-disabled", "true");
    await button.focus();
    await expect(button).toBeFocused();
  }
  await expectNoAxeViolations(other);

  // Activated with the keyboard (Enter in the field and on the button).
  await message(other).press("Enter");
  await expectWarningBanner(other, MSG_003_MESSAGE);
  await sendButton(other).focus();
  await other.keyboard.press("Enter");
  await expectWarningBanner(other, MSG_003_MESSAGE);
  await expect(message(other)).toHaveValue(QUESTION_31);
  expect(posts).toEqual([]);
  const runs = await records(project.dir);
  expect(runs).toHaveLength(1);
  expect(withoutOutline(runs[0]!.stdin)).toBe(QUESTION_22);
  await expectNoAxeViolations(other);
  await other.close();
});

test("AC-REQ-069-03, DER-41-02 (MSG-003 Vorschläge/Zusammenfassung): for node 3 Suggest and Summarize show MSG-003; tree and result stay unchanged", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await startRequestIn22(page);
  const other = await otherWindow(page, ROW_3, "3 Evaluation");
  const posts = recordAiPosts(other);
  const rowsBefore = await tree(other).getByRole("row").allTextContents();

  await suggestButton(other).click({ force: true });
  await expectWarningBanner(other, MSG_003_REQUEST);
  await expectNoAxeViolations(other);

  await summarizeButton(other).click({ force: true });
  await expectWarningBanner(other, MSG_003_REQUEST);
  await expectNoAxeViolations(other);

  expect(posts).toEqual([]);
  expect(await records(project.dir)).toHaveLength(1);
  expect(await tree(other).getByRole("row").allTextContents()).toEqual(rowsBefore);
  await expect(treeRow(other, ROW_3)).toBeVisible();
  await expect(other.getByRole("region", { name: "Result" })).toContainText("No result yet.");
  await expect(suggestionsDialog(other)).toHaveCount(0);
  await other.close();
});

for (const end of ["complete", "error"] as const) {
  test(`AC-REQ-069-04: after the request in 2.2 ends (${end}) the message in 3.1 sent again reaches the agent with the context of 3.1 and its answer shows in 3.1`, async ({
    page,
    project,
  }) => {
    await seed(project.dir);
    // The request in 2.2 ends after about 8 s; the next run answers at once.
    await useScenario(project.dir, {
      requests: [
        {
          actions:
            end === "complete"
              ? [{ type: "init" }, { type: "reply", parts: 8, partMs: 1000 }]
              : [{ type: "init" }, { type: "reply", parts: 8, partMs: 1000, stopAfter: 7 }, { type: "error", message: "Connection error: fetch failed" }],
        },
      ],
      default: { actions: [{ type: "init" }, { type: "reply", parts: 5, partMs: 300 }] },
    });
    await startRequestIn22(page);
    const other = await otherWindow(page, ROW_31, "3.1 Metriken");

    await message(other).fill(QUESTION_31);
    await sendButton(other).click({ force: true });
    await expectWarningBanner(other, MSG_003_MESSAGE);

    // The end: the mark goes in window B, and Send is active again.
    // Hang limit above the central 15 s (TechSpec 4.1 (a)): waits for the end of an AI run of 5 s to 10 s.
    await expect(treeRow(other, ROW_22)).toBeVisible({ timeout: 20_000 });
    await expect(sendButton(other)).not.toHaveAttribute("aria-disabled", "true");
    const accepted = other.waitForResponse((response) => response.url().endsWith("/chat/messages"));
    await sendButton(other).click();
    expect((await accepted).status()).toBe(202);
    await expect(msg003(other)).toHaveCount(0);
    await expect(message(other)).toHaveValue("");

    await expect(chatMessages(other).nth(1)).toContainText(DEMO_LINE);
    await expect(chatMessages(other).first()).toContainText(QUESTION_31);
    const runs = await records(project.dir);
    expect(runs).toHaveLength(2);
    expect(withoutOutline(runs[1]!.stdin)).toBe(QUESTION_31);
    expect(runs[1]!.context).toContain('<current-node number="3.1" title="Metriken">');
    await other.close();
  });
}

test("AC-REQ-069-05, DER-41-03: while 2.2 runs, renaming 3.1, adding a child under 3 and saving the result of 3 as concept succeed; the request goes on", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await startRequestIn22(page);
  const other = await otherWindow(page, ROW_31, "3.1 Metriken");

  // Rename 3.1.
  await (await nodeAction(other, "Rename")).click();
  await other.getByRole("dialog").getByRole("textbox", { name: "Title (required)" }).fill("Qualitätsmetriken");
  await other.getByRole("dialog").getByRole("button", { name: "Save title" }).click();
  await expect(heading(other)).toHaveText("3.1 Qualitätsmetriken");

  // Add a child under 3.
  await selectNode(other, ROW_3, "3 Evaluation");
  await other.getByRole("button", { name: "Add child", exact: true }).click();
  await other.getByRole("dialog").getByRole("textbox", { name: "Title (required)" }).fill("Testdaten");
  await other.getByRole("dialog").getByRole("button", { name: "Add node" }).click();
  await expect(heading(other)).toHaveText("3.2 Testdaten");

  // Save the result of 3 as concept.
  await selectNode(other, ROW_3, "3 Evaluation");
  await other.getByRole("button", { name: "Edit result", exact: true }).click();
  await other.getByRole("textbox", { name: "Result (Markdown)" }).fill("Wir messen Recall@5.");
  await other.getByRole("button", { name: "Save as concept" }).click();
  await expect(other.getByRole("region", { name: "Result" })).toContainText("Wir messen Recall@5.");
  await expect(treeRow(other, "3 Evaluation, Concept")).toBeVisible();

  // The request in 2.2 still runs in both windows.
  await expect(treeRow(other, ROW_22_RUNNING)).toBeVisible();
  await expect(treeRow(page, ROW_22_RUNNING)).toBeVisible();
  expect(await records(project.dir)).toHaveLength(1);
  await other.close();
});

test.describe("409 ai_request_running before the event arrived (TechSpec 2.0, 2.16)", () => {
  test.use({ expectedConsoleErrors: [/409/] });

  test("DER-41-01, DER-41-02: a forced 409 shows MSG-003 with the node of the answer for Send, Suggest and Summarize; the message stays", async ({
    page,
    project,
  }) => {
    await seed(project.dir);
    const details = { planId: RAG.planId, nodeId: RAG.n22, nodeNumber: "2.2", nodeTitle: "Embedding-Modell", kind: "chat" };
    await page.route(/\/(chat\/messages|suggestions\/request|summary\/request)$/, (route) =>
      route.fulfill({
        status: 409,
        contentType: "application/json",
        body: JSON.stringify({ error: { code: "ai_request_running", details } }),
      }),
    );
    await openPlan(page);
    await selectNode(page, ROW_31, "3.1 Metriken");

    await message(page).fill(QUESTION_31);
    await sendButton(page).click();
    await expectWarningBanner(page, MSG_003_MESSAGE);
    await expect(message(page)).toHaveValue(QUESTION_31);

    await suggestButton(page).click();
    await expectWarningBanner(page, MSG_003_REQUEST);
    await summarizeButton(page).click();
    await expectWarningBanner(page, MSG_003_REQUEST);
    await expect(page.getByRole("region", { name: "Result" }).getByRole("alert")).toHaveText(MSG_003_REQUEST);
    expect(await records(project.dir)).toHaveLength(0);
    await expectNoAxeViolations(page);
  });
});
