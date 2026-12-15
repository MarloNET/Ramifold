import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest } from "./fixtures";

// Show answer parts step by step (task #113, story #45): AC-REQ-020-01. TechSpec 2.7 "Während des Laufs" and
// "Zustandsabbildung" (UI-003 Laufanzeige, auslösendes Fenster: running entry + live parts from `ai_chunk`);
// fake-claude `parts_5x2s` (5 parts, 2 s apart) with the delivery times in its record file.

const { fakeScenarios } = (await import(path.resolve("tools/fake-claude/scenarios.mjs"))) as { fakeScenarios: Record<string, object> };

const scenarioFile = (projectDir: string) => path.join(projectDir, "scenario.json");
const recordDir = (projectDir: string) => path.join(projectDir, "record");

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    // `timestamps`: the record file of the run gets the delivery time of every part (ms since epoch).
    await fsp.writeFile(scenarioFile(project.dir), JSON.stringify({ ...fakeScenarios.parts_5x2s, timestamps: true }));
    await use({ RAMIFOLD_FAKE_RECORD_DIR: recordDir(project.dir), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) });
  },
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RXP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RXA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RXA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RXA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RXA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RXA4",
};
const QUESTION = "Welche Embedding-Modelle kommen in Frage?";
const RUNNING_TEXT = "AI request running in 2.2 Embedding-Modell";
const ROW_22 = "2.2 Embedding-Modell, No result yet";
/** The first part of the demo answer (tools/fake-claude/scenarios.mjs `demoAnswers.chat`) starts with this heading. */
const FIRST_PART_HEADING = "Simulated answer";
/** The link at the end of the demo answer; only the last part completes it. */
const LAST_PART_LINK = "Claude Code docs";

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
    ],
  });
  // Data notice confirmed (TechSpec 2.11), so that Send sends at once.
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

const chatLog = (page: Page) => page.getByRole("log");
const chatMessages = (page: Page) => chatLog(page).locator(".chat-message");
const runningIndicator = (page: Page) => chatLog(page).getByRole("status").filter({ hasText: RUNNING_TEXT });

async function openNode22(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
  await page.mouse.move(900, 600);
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: ROW_22, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.2 Embedding-Modell");
}

/** Delivery times of the parts of the first run, written by fake-claude once the run has ended. */
async function deliveredAt(projectDir: string): Promise<number[]> {
  const record = JSON.parse(await fsp.readFile(path.join(recordDir(projectDir), "1.json"), "utf8")) as { timestamps: { deliveredAt: number[] } };
  return record.timestamps.deliveredAt;
}

test("AC-REQ-020-01 (UI-003 Laufanzeige, auslösendes Fenster): with 5 parts 2 s apart, the first part is visible before the last one is delivered", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openNode22(page);

  const accepted = page.waitForResponse((response) => response.url().endsWith("/chat/messages"));
  await page.getByRole("textbox", { name: "Message" }).fill(QUESTION);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  expect((await accepted).status()).toBe(202);

  // The first part shows in the running answer, above the running indicator, while the request still runs.
  const answer = chatMessages(page).nth(1);
  await expect(answer.getByRole("heading", { name: FIRST_PART_HEADING })).toBeVisible();
  const firstVisibleAt = Date.now();
  await expect(runningIndicator(page)).toBeVisible();
  await expect(answer.locator(".markdown + .chat-message__running")).toHaveCount(1);
  await expect(answer.getByText(LAST_PART_LINK)).toHaveCount(0);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);

  // After the end: the whole answer, no indicator.
  // Hang limit above the central 15 s (TechSpec 4.1 (a)): waits for the end of an AI run of 5 s to 10 s.
  await expect(runningIndicator(page)).toHaveCount(0, { timeout: 20_000 });
  await expect(chatMessages(page).nth(1).getByRole("link", { name: LAST_PART_LINK })).toBeVisible();

  // The first part was visible before fake-claude delivered the last part.
  const delivered = await deliveredAt(project.dir);
  expect(delivered).toHaveLength(5);
  expect(firstVisibleAt).toBeLessThan(delivered[4]!);
});
