import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest } from "./fixtures";
import { withoutOutline } from "../helpers/plan-outline";

// The planner keeps working in other nodes while an AI request runs, and the answer appears in the chat of the asking
// node (task #110, story #42). AC-REQ-017-04; TechSpec 2.7 (chat), 2.4 (add node), 6 (fake-claude `slow_10s`).

/** fake-claude answers in 10 parts of 1 s each and records every run in the project folder (outside `.ramifold/`). */
const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) =>
    use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO: "slow_10s" }),
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RWP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RWA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RWA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RWA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RWA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RWA4",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9RWA5",
};
const QUESTION = "Welche Embedding-Modelle kommen in Frage?";
/** A line of the chat answer of fake-claude (tools/fake-claude/scenarios.mjs, `demoAnswers.chat`). */
const DEMO_LINE = "This answer comes from the simulated Claude Code, not from Claude.";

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
      { id: RAG.n3, parentId: RAG.root, title: "Generierung", position: "a2" },
    ],
  });
  // Data notice confirmed (TechSpec 2.11), so that Send sends at once.
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const message = (page: Page) => page.getByRole("textbox", { name: "Message" });
const sendButton = (page: Page) => page.getByRole("button", { name: "Send", exact: true });
const chatMessages = (page: Page) => page.getByRole("log").locator(".chat-message");

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

/** Opens the plan and waits until its consent is loaded. */
async function openPlan(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
}

async function selectNode(page: Page, row: string, title: string) {
  await treeRow(page, row).click();
  await expect(heading(page)).toHaveText(title);
}

/** The events of all chat files of the plan, in file order. */
async function chatEvents(projectFolder: string): Promise<Array<{ t: string; status?: string }>> {
  const dir = path.join(projectFolder, ".ramifold", "plans", RAG.planId, "chats");
  const names = (await fsp.readdir(dir).catch(() => [] as string[])).filter((name) => name.endsWith(".jsonl"));
  const lines = (await Promise.all(names.map((name) => fsp.readFile(path.join(dir, name), "utf8"))))
    .flatMap((text) => text.split("\n"))
    .filter((line) => line.startsWith("{"));
  return lines.map((line) => JSON.parse(line)).filter((event) => typeof event.t === "string");
}

const answerEnd = async (projectFolder: string) => (await chatEvents(projectFolder)).find((event) => event.t === "ai_end")?.status ?? null;

test("AC-REQ-017-04: while the request of 2.2 runs, the planner opens 3 and adds a child there; the answer then appears in the chat of 2.2", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openPlan(page);
  await selectNode(page, "2.2 Embedding-Modell, No result yet", "2.2 Embedding-Modell");

  // Request in 2.2.
  const accepted = page.waitForResponse((response) => response.url().endsWith("/chat/messages"));
  await message(page).fill(QUESTION);
  await sendButton(page).click();
  expect((await accepted).status()).toBe(202);
  await expect(chatMessages(page).first()).toContainText(QUESTION);

  // Meanwhile: open node 3 and add a child there (UI-006 "Add child").
  await selectNode(page, "3 Generierung, No result yet", "3 Generierung");
  await expect(page.getByText("No messages yet.")).toBeVisible();
  await page.getByRole("button", { name: "Add child", exact: true }).click();
  const form = page.getByRole("dialog", { name: "Add child to 3 Generierung" });
  await form.getByRole("textbox", { name: "Title (required)" }).fill("Prompt-Vorlage");
  await form.getByRole("button", { name: "Add node" }).click();

  // It succeeds: 3.1 is created and selected, toast "Node added", its chat is empty.
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(treeRow(page, "3.1 Prompt-Vorlage, No result yet")).toHaveAttribute("aria-selected", "true");
  await expect(heading(page)).toHaveText("3.1 Prompt-Vorlage");
  await expect(page.getByRole("status").filter({ hasText: "Node added" })).toBeVisible();
  await expect(page.getByText("No messages yet.")).toBeVisible();
  const nodeFiles = await fsp.readdir(path.join(project.dir, ".ramifold", "plans", RAG.planId, "nodes"));
  expect(nodeFiles).toHaveLength(7);
  // … while the request of 2.2 still runs (no ai_end saved yet).
  expect(await answerEnd(project.dir)).toBeNull();
  await expectNoAxeViolations(page);

  // The answer arrives (fake-claude `slow_10s`) and is saved as complete.
  // Hang limit above the central 15 s (TechSpec 4.1 (a)): waits for the end of an AI run of 5 s to 10 s.
  await expect.poll(() => answerEnd(project.dir), { timeout: 20_000 }).toBe("complete");
  // The window of 3.1 still shows only the chat of 3.1.
  await expect(heading(page)).toHaveText("3.1 Prompt-Vorlage");
  await expect(page.getByText("No messages yet.")).toBeVisible();

  // Reopening 2.2 shows question and answer.
  await selectNode(page, "2.2 Embedding-Modell, No result yet", "2.2 Embedding-Modell");
  await expect(chatMessages(page)).toHaveCount(2);
  await expect(chatMessages(page).first()).toContainText(QUESTION);
  await expect(chatMessages(page).nth(1)).toHaveAttribute("data-sender", "ai");
  await expect(chatMessages(page).nth(1)).toContainText(DEMO_LINE);
  await expectNoAxeViolations(page);

  // Saved state: after a reload the chat of 2.2 is the same, and 3 and 3.1 have no messages.
  await page.reload();
  await expect(tree(page)).toBeVisible();
  await selectNode(page, "2.2 Embedding-Modell, No result yet", "2.2 Embedding-Modell");
  await expect(chatMessages(page)).toHaveCount(2);
  await expect(chatMessages(page).first()).toContainText(QUESTION);
  await expect(chatMessages(page).nth(1)).toContainText(DEMO_LINE);
  for (const [row, title] of [
    ["3 Generierung, No result yet", "3 Generierung"],
    ["3.1 Prompt-Vorlage, No result yet", "3.1 Prompt-Vorlage"],
  ]) {
    await selectNode(page, row!, title!);
    await expect(page.getByText("No messages yet.")).toBeVisible();
  }

  // One run only, with the context of 2.2.
  const records = (await fsp.readdir(path.join(project.dir, "record"))).filter((name) => /^\d+\.json$/.test(name));
  expect(records).toHaveLength(1);
  const run = JSON.parse(await fsp.readFile(path.join(project.dir, "record", records[0]!), "utf8"));
  expect(withoutOutline(run.stdin)).toBe(QUESTION);
  expect(run.context).toContain('<current-node number="2.2" title="Embedding-Modell">');
});
