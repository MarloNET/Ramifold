import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { areaPaths } from "../../src/server/area/area-paths";
import { loadPlanFromDisk } from "../../src/server/area/plan-loader";
import { buildContext, contextFingerprint } from "../../src/server/context/context-builder";
import { contextNodes } from "../../src/server/plan/chat-service";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest } from "./fixtures";
import { withoutOutline } from "../helpers/plan-outline";

// The session of a chat was lost and rebuilt from the saved chat (task #118, story #48): the system line MSG-008
// "Session was rebuilt from the saved chat history." directly before the new answer, without symbol, as a quiet text
// line; the earlier messages stay unchanged. DER-48-01, AC-REQ-029-01/-02; UI-003 (screen.md "Systemzeile"),
// TechSpec 2.7, 2.16 (AL-01). fake-claude answers the resumed run with session_unknown, the new run with the demo answer.

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) =>
    use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO: "session_unknown_then_ok" }),
});

// Fixed time zone, so that the shown times are known.
test.use({ timezoneId: "Europe/Berlin" });

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RSP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RSA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RSA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RSA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RSA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RSA4",
  chat22: "01JDQ7Z8M3A6Y2W4X5V7T9RSC1",
};
const SESSION_ID = "5f0c2a8e-7d1b-4c3a-9e6f-2b8d4a1c7e91";
const MSG_008 = "Session was rebuilt from the saved chat history.";
/** A line of the chat answer of scenario `demo` (tools/fake-claude/scenarios.mjs). */
const DEMO_LINE = "This answer comes from the simulated Claude Code, not from Claude.";
const QUESTION = "Und für englische Texte?";

type Message = { id: string; sender: "you" | "ai"; text: string; at: string; time: string };

/** The 4 messages of 2.2: question, answer, question, answer. */
const CHAT_22: Message[] = [
  { id: "01JDQ7Z8M3A6Y2W4X5V7T9RSM1", sender: "you", text: "Welche Embedding-Modelle kommen in Frage?", at: "2026-11-24T09:00:00.000Z", time: "Nov 24, 10:00" },
  { id: "01JDQ7Z8M3A6Y2W4X5V7T9RSM2", sender: "ai", text: "Drei Kandidaten: ein offenes, ein gehostetes und ein mehrsprachiges Modell.", at: "2026-11-24T09:01:00.000Z", time: "Nov 24, 10:01" },
  { id: "01JDQ7Z8M3A6Y2W4X5V7T9RSM3", sender: "you", text: "Welches passt für deutsche Texte?", at: "2026-11-24T13:30:00.000Z", time: "Nov 24, 14:30" },
  { id: "01JDQ7Z8M3A6Y2W4X5V7T9RSM4", sender: "ai", text: "Für deutsche Texte das mehrsprachige Modell.", at: "2026-11-25T08:15:00.000Z", time: "Nov 25, 09:15" },
];

function chatEvents(messages: Message[]): Record<string, unknown>[] {
  return messages.flatMap((message, index): Record<string, unknown>[] =>
    message.sender === "you"
      ? [{ t: "planner_message", id: message.id, text: message.text, at: message.at }]
      : [
          { t: "ai_start", id: message.id, replyTo: messages[index - 1]!.id, sessionRebuilt: false, at: message.at },
          { t: "ai_text", id: message.id, text: message.text },
          { t: "ai_end", id: message.id, status: "complete", at: message.at },
        ],
  );
}

/** 2.2 with 4 messages and a session entry that knows them, so the next message resumes it (TechSpec 2.8). */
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
      { id: RAG.n22, parentId: RAG.n2, title: "Embedding-Modell", position: "a1" },
    ],
    chats: [{ id: RAG.chat22, nodeId: RAG.n22, createdAt: CHAT_22[0]!.at, events: chatEvents(CHAT_22) }],
  });
  const paths = areaPaths(projectFolder);
  const loaded = await loadPlanFromDisk(paths, RAG.planId);
  if (!loaded?.readable) throw new Error("plan not readable");
  const baseText = buildContext({ title: loaded.plan.title, nodes: contextNodes(loaded.plan) }, RAG.n22)!;
  await fsp.mkdir(paths.local, { recursive: true });
  await fsp.writeFile(paths.consentJson, JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
  await fsp.writeFile(
    paths.sessionsJson,
    JSON.stringify({
      sessions: {
        [RAG.chat22]: {
          agent: "claude-code",
          sessionId: SESSION_ID,
          contextFingerprint: contextFingerprint(baseText),
          historyThroughMessageId: null,
          knownThroughMessageId: CHAT_22[3]!.id,
          updatedAt: CHAT_22[3]!.at,
        },
      },
    }),
  );
}

const chatLog = (page: Page) => page.getByRole("log");
const chatMessages = (page: Page) => chatLog(page).locator(".chat-message");
const systemLines = (page: Page) => chatLog(page).getByText(MSG_008, { exact: true });

async function openEmbedding(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.2 Embedding-Modell, No result yet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.2 Embedding-Modell");
}

async function expectEarlierMessages(page: Page) {
  for (const [index, message] of CHAT_22.entries()) {
    const shown = chatMessages(page).nth(index);
    await expect(shown).toHaveAttribute("data-sender", message.sender);
    await expect(shown).toContainText(message.text);
    await expect(shown.locator("time")).toHaveText(message.time);
  }
}

async function records(projectFolder: string): Promise<Array<{ stdin: string; context: string; resumeId: string | null }>> {
  const dir = path.join(projectFolder, "record");
  const names = (await fsp.readdir(dir).catch(() => [] as string[])).filter((name) => /^\d+\.json$/.test(name)).sort();
  return Promise.all(names.map(async (name) => JSON.parse(await fsp.readFile(path.join(dir, name), "utf8"))));
}

test("UI-003 MSG-008, UI-008.default, DER-48-01, AC-REQ-029-01/-02, AC-REQ-036-03: after rebuilding, Show context displays the 4 earlier messages", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openEmbedding(page);
  await expect(chatMessages(page)).toHaveCount(4);
  await expectEarlierMessages(page);
  await expect(systemLines(page)).toHaveCount(0);

  await page.getByRole("textbox", { name: "Message" }).fill(QUESTION);
  await page.getByRole("button", { name: "Send", exact: true }).click();

  const answer = chatMessages(page).nth(5);
  await expect(answer).toContainText(DEMO_LINE);
  await expect(answer).toHaveAttribute("data-sender", "ai");
  // Exactly one system line, directly before the new answer, after the question.
  await expect(systemLines(page)).toHaveCount(1);
  const line = systemLines(page);
  await expect(line).toBeVisible();
  expect(await line.evaluate((element) => element.nextElementSibling?.isSameNode(document.querySelectorAll(".chat-message")[5]!) ?? false)).toBe(true);
  expect(await line.evaluate((element) => element.previousElementSibling?.textContent ?? "")).toContain(QUESTION);
  // No symbol: no icon inside, plain text in text-muted (TechSpec 2.16, AL-01).
  await expect(line.locator("svg, [data-icon]")).toHaveCount(0);
  await expect(line).toHaveText(MSG_008);
  await expectEarlierMessages(page);
  await expect(chatMessages(page)).toHaveCount(6);

  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);

  // The agent got a new session with the 4 messages after the resumed one was unknown.
  const runs = await records(project.dir);
  expect(runs.map((run) => run.resumeId)).toEqual([SESSION_ID, null]);
  for (const message of CHAT_22) expect(runs[1]!.context).toContain(message.text);
  expect(withoutOutline(runs[1]!.stdin)).toBe(QUESTION);

  // AC-REQ-036-03: Show context displays the four messages passed into the rebuilt session.
  await page.getByRole("button", { name: "Show context" }).click();
  const contextPanel = page.getByRole("dialog", { name: "Context for 2.2 Embedding-Modell" });
  const contextText = contextPanel.locator(".context-panel__text");
  await expect(contextText).toContainText("<previous-conversation>");
  for (const message of CHAT_22) await expect(contextText).toContainText(message.text);
  expect((await contextText.textContent())?.match(/<message from=/g)).toHaveLength(4);
  const panelAxe = await new AxeBuilder({ page }).analyze();
  expect(panelAxe.violations).toEqual([]);
  await contextPanel.getByRole("button", { name: "Close" }).first().click();

  // Shown again after reloading the page: the line belongs to the saved answer.
  await page.reload();
  await openEmbedding(page);
  await expect(systemLines(page)).toHaveCount(1);
  await expect(chatMessages(page)).toHaveCount(6);
});
