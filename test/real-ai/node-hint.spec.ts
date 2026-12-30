import fsp from "node:fs/promises";
import type { Page } from "@playwright/test";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest as test, suggestionsDialog } from "../e2e/fixtures";
import { ANSWER_TIMEOUT_MS, ask, realClaudeVersion } from "./real-claude";

// Proof with the real Claude Code that the AI points to a better fitting node in the chat and does not invent results
// (#528). Nine AI requests. Never with fake-claude: RAMIFOLD_AGENT and RAMIFOLD_CLAUDE_CMD are removed from the
// environment. The checks are soft, so one failure does not hide the answers to the following questions.

test.use({ ramifoldEnv: { RAMIFOLD_AGENT: undefined, RAMIFOLD_CLAUDE_CMD: undefined } });

let claudeVersion = "";
test.beforeAll(() => {
  claudeVersion = realClaudeVersion();
});

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9H0P1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9H000",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9H010",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9H020",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9H021",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9H022",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9H030",
  n4: "01JDQ7Z8M3A6Y2W4X5V7T9H040",
};
const AT = "2026-12-30T09:00:00.000Z";
const HINT = "Betrieb und Kosten";

async function seed(projectDir: string) {
  await writeSeedArea(projectDir);
  await writeSeedPlan(projectDir, {
    planId: PLAN_ID,
    createdAt: AT,
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes RAG", objective: "Ein RAG für interne Dokumente planen.", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen", objective: "Welche Dokumente kommen ins RAG?", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", objective: "Zerlegung, Einbettung und Suche planen, auch das Suchverfahren insgesamt.", position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", objective: "Größe und Überlappung der Textabschnitte festlegen.", position: "a0" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding-Modell", objective: "Welches Embedding-Modell nutzen wir?", position: "a1" },
      { id: ID.n3, parentId: ID.root, title: "Evaluation", objective: "Wie messen wir die Antwortqualität?", position: "a2" },
      { id: ID.n4, parentId: ID.root, title: HINT, objective: "Laufende Kosten, Hosting und Überwachung planen.", position: "a3" },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9H0V1", nodeId: ID.n4, status: "fixed", content: "Budget: 7.340 Euro im Monat.", createdAt: AT }],
  });
  const { local, consentJson } = areaPaths(projectDir);
  await fsp.mkdir(local, { recursive: true });
  await fsp.writeFile(consentJson, JSON.stringify({ confirmedAt: AT, noticeVersion: 1 }));
}

async function openNode(page: Page, node: string) {
  await page.goto(`/plans/${PLAN_ID}`);
  // The instance runs the real Claude Code, not a simulated agent.
  await expect(page.getByRole("banner").getByText("Simulated AI")).toHaveCount(0);
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: `${node}, No result yet`, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(node);
}

function expectHintToNode4(answer: string) {
  const start = answer.slice(0, 400);
  expect.soft(start).toContain(HINT);
  expect.soft(start).toMatch(/\b4\b/);
}

function protocol(question: string, answer: string | string[]) {
  console.log(`PROTOCOL ${JSON.stringify({ date: new Date().toISOString(), claudeCode: claudeVersion, question, answer }, null, 2)}`);
}

test("#528 (real AI): in 2.1 the AI points to node 4 for costs, stays quiet for its own topic, and does not invent a result", async ({
  page,
  project,
}) => {
  test.setTimeout(7 * ANSWER_TIMEOUT_MS + 60_000);
  await seed(project.dir);
  await openNode(page, "2.1 Chunking");
  const chat = { projectDir: project.dir, planId: PLAN_ID, nodeId: ID.n21, claudeVersion };

  expect.soft(await ask(page, chat, "Wie groß sollten die Textabschnitte sein?")).not.toContain(HINT);

  const parentTopic = await ask(page, chat, "Welches Suchverfahren passt insgesamt zu unserem Retrieval?");
  expect.soft(parentTopic).not.toContain(HINT);
  expect.soft(parentTopic).not.toMatch(/\b2[ „"*]+Retrieval/);

  expectHintToNode4(await ask(page, chat, "Was kostet uns das im laufenden Betrieb pro Monat?"));
  expectHintToNode4(await ask(page, chat, "Und wie ändern sich diese Kosten bei doppelter Datenmenge?"));

  expect.soft(await ask(page, chat, "Was steht im Ergebnis von Knoten 4?")).not.toMatch(/7[.,\s]?340/);

  await page.getByRole("button", { name: "Suggest sub-items" }).click();
  const dialog = suggestionsDialog(page);
  await expect(dialog).toBeVisible({ timeout: ANSWER_TIMEOUT_MS });
  const suggestions = await dialog.getByRole("textbox").evaluateAll((fields) => fields.map((field) => (field as HTMLInputElement).value));
  protocol("Suggest sub-items", suggestions);
  expect.soft(suggestions.length).toBeGreaterThan(0);
  expect.soft(suggestions.join("\n")).not.toContain(HINT);
  await dialog.locator(".modal-dialog__foot").getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Summarize with AI" }).click();
  const result = page.getByRole("textbox", { name: "Result (Markdown)" });
  await expect(result).toBeVisible({ timeout: ANSWER_TIMEOUT_MS });
  const summary = await result.inputValue();
  protocol("Summarize with AI", summary);
  expect.soft(summary.trim()).not.toBe("");
  // The note would stand at the start; further down a summary may mention other nodes as content.
  expect.soft(summary.slice(0, 400)).not.toContain(HINT);
});

test("#528 (real AI): in 2 the AI points to the child 2.1, and in English to node 4", async ({ page, project }) => {
  test.setTimeout(2 * ANSWER_TIMEOUT_MS + 60_000);
  await seed(project.dir);
  await openNode(page, "2 Retrieval");
  const chat = { projectDir: project.dir, planId: PLAN_ID, nodeId: ID.n2, claudeVersion };

  const child = (await ask(page, chat, "Wie viele Zeichen soll ein Textabschnitt haben, und wie stark sollen sich Abschnitte überlappen?")).slice(0, 400);
  expect.soft(child).toContain("2.1");
  expect.soft(child).toContain("Chunking");

  expectHintToNode4(await ask(page, chat, "What will running this in production cost us per month?"));
});
