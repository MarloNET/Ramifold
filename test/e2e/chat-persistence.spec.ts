import fsp from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { startRamifold, type RunningRamifold } from "../helpers/ramifold-process";
import { expect, expectNoAxeViolations, ramifoldTest } from "./fixtures";

// Chats survive a restart of Ramifold and the loss of the session data of Claude Code, and each node has its own chat
// (task #111, story #43). AC-REQ-018-01 to -03; TechSpec 2.7 (chat, projection), 3.1 (chat file format 1), 3.2
// (`sessions.json`), A-03 (Ramifold keeps every chat itself, independent of the agent's session data).

/**
 * fake-claude records every run in the project folder (outside `.ramifold/`). CLAUDE_CONFIG_DIR stands for the folder
 * in which Claude Code keeps its session data; the test deletes it for AC-REQ-018-02.
 */
const test = ramifoldTest.extend<{ claudeConfigDir: string }>({
  claudeConfigDir: async ({ project }, use) => use(path.join(project.dir, "claude-config")),
  ramifoldEnv: async ({ project, claudeConfigDir }, use) =>
    use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), CLAUDE_CONFIG_DIR: claudeConfigDir }),
});

// Fixed time zone, so that the shown times are known ("Nov 24, 10:00" for 09:00 UTC).
test.use({ timezoneId: "Europe/Berlin" });

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RXP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RXA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RXA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RXA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RXA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RXA4",
  chat21: "01JDQ7Z8M3A6Y2W4X5V7T9RXC1",
  chat22: "01JDQ7Z8M3A6Y2W4X5V7T9RXC2",
};
/** Session of the chat of 2.2 that Ramifold noted in `sessions.json` and that Claude Code kept. */
const SESSION_ID = "5f0c2a8e-7d1b-4c3a-9e6f-2b8d4a1c7e90";

type Message = { id: string; sender: "you" | "ai"; text: string; at: string; time: string };

/** The 4 messages of 2.2 in chat order: question, answer, question, answer. */
const CHAT_22: Message[] = [
  { id: "01JDQ7Z8M3A6Y2W4X5V7T9RXM1", sender: "you", text: "Welche Embedding-Modelle kommen in Frage?", at: "2026-11-24T09:00:00.000Z", time: "Nov 24, 10:00" },
  { id: "01JDQ7Z8M3A6Y2W4X5V7T9RXM2", sender: "ai", text: "Drei Kandidaten: ein offenes, ein gehostetes und ein mehrsprachiges Modell.", at: "2026-11-24T09:01:00.000Z", time: "Nov 24, 10:01" },
  { id: "01JDQ7Z8M3A6Y2W4X5V7T9RXM3", sender: "you", text: "Welches passt für deutsche Texte?", at: "2026-11-24T13:30:00.000Z", time: "Nov 24, 14:30" },
  { id: "01JDQ7Z8M3A6Y2W4X5V7T9RXM4", sender: "ai", text: "Für deutsche Texte das mehrsprachige Modell.", at: "2026-11-25T08:15:00.000Z", time: "Nov 25, 09:15" },
];

/** The 2 messages of 2.1. */
const CHAT_21: Message[] = [
  { id: "01JDQ7Z8M3A6Y2W4X5V7T9RXN1", sender: "you", text: "Wie groß sollen die Chunks sein?", at: "2026-11-23T10:00:00.000Z", time: "Nov 23, 11:00" },
  { id: "01JDQ7Z8M3A6Y2W4X5V7T9RXN2", sender: "ai", text: "Etwa 500 Tokens mit Überlappung.", at: "2026-11-23T10:02:00.000Z", time: "Nov 23, 11:02" },
];

/** Chat file events (TechSpec 3.1) of alternating questions and complete answers. */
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

async function seed(projectFolder: string, claudeConfigDir: string) {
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
    chats: [
      { id: RAG.chat21, nodeId: RAG.n21, createdAt: CHAT_21[0]!.at, events: chatEvents(CHAT_21) },
      { id: RAG.chat22, nodeId: RAG.n22, createdAt: CHAT_22[0]!.at, events: chatEvents(CHAT_22) },
    ],
  });
  // Ramifold noted the session of 2.2 (TechSpec 3.2) …
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "sessions.json"),
    JSON.stringify({
      sessions: {
        [RAG.chat22]: {
          agent: "claude-code",
          sessionId: SESSION_ID,
          contextFingerprint: "0".repeat(64),
          historyThroughMessageId: null,
          knownThroughMessageId: CHAT_22[3]!.id,
          updatedAt: CHAT_22[3]!.at,
        },
      },
    }),
  );
  // … and Claude Code keeps it in its own data folder (layout of Claude Code: projects/<project>/<session>.jsonl).
  const sessionDir = path.join(claudeConfigDir, "projects", "rag");
  await fsp.mkdir(sessionDir, { recursive: true });
  await fsp.writeFile(path.join(sessionDir, `${SESSION_ID}.jsonl`), `${JSON.stringify({ sessionId: SESSION_ID })}\n`);
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const chatMessages = (page: Page) => page.getByRole("log").locator(".chat-message");

async function openNode(page: Page, baseUrl: string, row: string, title: string) {
  await page.goto(`${baseUrl}/plans/${RAG.planId}`);
  await treeRow(page, row).click();
  await expect(heading(page)).toHaveText(title);
}

/** The chat shows exactly these messages, in this order, each with sender, text and time. */
async function expectChat(page: Page, expected: Message[]) {
  await expect(chatMessages(page)).toHaveCount(expected.length);
  for (const [index, message] of expected.entries()) {
    const shown = chatMessages(page).nth(index);
    await expect(shown).toHaveAttribute("data-sender", message.sender);
    await expect(shown).toContainText(message.sender === "you" ? "You" : "AI");
    await expect(shown).toContainText(message.text);
    await expect(shown.locator("time")).toHaveAttribute("datetime", message.at);
    await expect(shown.locator("time")).toHaveText(message.time);
  }
  await expectNoAxeViolations(page);
}

/** Runs of fake-claude so far (one record file per request). */
async function agentRuns(projectFolder: string): Promise<number> {
  const names = await fsp.readdir(path.join(projectFolder, "record")).catch(() => [] as string[]);
  return names.filter((name) => /^\d+\.json$/.test(name)).length;
}

/** Ends an instance; the window leaves it first, so that its event stream does not break off (console error). */
async function stop(page: Page, running: RunningRamifold) {
  await page.goto("about:blank");
  await running.stop();
}

/** Ends the running instance and starts a new one on the same project folder. */
async function restart(page: Page, running: RunningRamifold, projectFolder: string, env: Record<string, string>) {
  await stop(page, running);
  return startRamifold({ folder: projectFolder, env });
}

test("AC-REQ-018-01: after a restart of Ramifold, 2.2 shows its 4 messages with time in the same order", async ({
  page,
  project,
  ramifold,
  claudeConfigDir,
  ramifoldEnv,
}) => {
  await seed(project.dir, claudeConfigDir);
  await openNode(page, ramifold.url, "2.2 Embedding-Modell, No result yet", "2.2 Embedding-Modell");
  await expectChat(page, CHAT_22);

  const restarted = await restart(page, ramifold, project.dir, ramifoldEnv as Record<string, string>);
  try {
    await openNode(page, restarted.url, "2.2 Embedding-Modell, No result yet", "2.2 Embedding-Modell");
    await expectChat(page, CHAT_22);
  } finally {
    await stop(page, restarted);
  }
  expect(await agentRuns(project.dir)).toBe(0);
});

test("AC-REQ-018-02: after all session data of Claude Code is deleted, 2.2 shows its 4 messages completely", async ({
  page,
  project,
  ramifold,
  claudeConfigDir,
  ramifoldEnv,
}) => {
  await seed(project.dir, claudeConfigDir);
  await openNode(page, ramifold.url, "2.2 Embedding-Modell, No result yet", "2.2 Embedding-Modell");
  await expectChat(page, CHAT_22);

  // All session data of Claude Code is gone; Ramifold still notes the session it no longer knows.
  await fsp.rm(claudeConfigDir, { recursive: true, force: true });
  await expect(fsp.access(claudeConfigDir)).rejects.toThrow();

  // Shown both by the running instance and after a restart; opening the chat needs no agent run.
  await openNode(page, ramifold.url, "2.2 Embedding-Modell, No result yet", "2.2 Embedding-Modell");
  await expectChat(page, CHAT_22);
  const restarted = await restart(page, ramifold, project.dir, ramifoldEnv as Record<string, string>);
  try {
    await openNode(page, restarted.url, "2.2 Embedding-Modell, No result yet", "2.2 Embedding-Modell");
    await expectChat(page, CHAT_22);
  } finally {
    await stop(page, restarted);
  }
  expect(await agentRuns(project.dir)).toBe(0);
});

test("AC-REQ-018-03: 2.1 and 2.2 have their own messages; the chat of 2.1 contains no message from 2.2", async ({
  page,
  project,
  ramifold,
  claudeConfigDir,
}) => {
  await seed(project.dir, claudeConfigDir);
  await openNode(page, ramifold.url, "2.1 Chunking, No result yet", "2.1 Chunking");
  await expectChat(page, CHAT_21);
  for (const message of CHAT_22) await expect(page.getByRole("log")).not.toContainText(message.text);

  // Counter-check in the other direction, in the same window.
  await treeRow(page, "2.2 Embedding-Modell, No result yet").click();
  await expect(heading(page)).toHaveText("2.2 Embedding-Modell");
  await expectChat(page, CHAT_22);
  for (const message of CHAT_21) await expect(page.getByRole("log")).not.toContainText(message.text);

  // And back to 2.1: still only its own messages.
  await treeRow(page, "2.1 Chunking, No result yet").click();
  await expect(heading(page)).toHaveText("2.1 Chunking");
  await expectChat(page, CHAT_21);
});
