import fsp from "node:fs/promises";
import type { Page } from "@playwright/test";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest as test } from "../e2e/fixtures";
import { ANSWER_TIMEOUT_MS, ask, realClaudeVersion } from "./real-claude";

// Proof with the real Claude Code that the AI asks for a new reference when a referenced node has changed, and only
// then (#537). Five AI requests. Never with fake-claude: RAMIFOLD_AGENT and RAMIFOLD_CLAUDE_CMD are removed from the
// environment. The checks are soft, so one failure does not hide the answers to the following questions.

test.use({ ramifoldEnv: { RAMIFOLD_AGENT: undefined, RAMIFOLD_CLAUDE_CMD: undefined } });

let claudeVersion = "";
test.beforeAll(() => {
  claudeVersion = realClaudeVersion();
});

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RSP1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RS00",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RS10",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RS20",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RS21",
};
const AT = "2026-12-30T09:00:00.000Z";
const FIRST = /4[.,\s]?217/;
const SECOND = /5[.,\s]?038/;
const THIRD = /6[.,\s]?112/;
const CHANGED = /geändert|changed/i;

const row = (page: Page, name: string) => page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name, exact: true });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });

/** Saves another concept of node 1 and opens 2.1 again. */
async function changeNode1(page: Page, content: string) {
  await row(page, "1 Datenquellen, Concept").click();
  await expect(heading(page)).toHaveText("1 Datenquellen");
  await page.getByRole("button", { name: "Edit result" }).click();
  await page.getByRole("textbox", { name: "Result (Markdown)" }).fill(content);
  await page.getByRole("button", { name: "Save as concept" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await row(page, "2.1 Chunking, No result yet").click();
  await expect(heading(page)).toHaveText("2.1 Chunking");
}

test("#537 (real AI): the AI asks for a new reference to a changed node, only when it needs the result", async ({ page, project }) => {
  test.setTimeout(5 * ANSWER_TIMEOUT_MS + 60_000);
  await writeSeedArea(project.dir);
  await writeSeedPlan(project.dir, {
    planId: PLAN_ID,
    createdAt: AT,
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes RAG", objective: "Ein RAG für interne Dokumente planen.", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen", objective: "Welche Dokumente kommen ins RAG?", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", objective: "Zerlegung, Einbettung und Suche planen.", position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", objective: "Größe und Überlappung der Textabschnitte festlegen.", position: "a0" },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9RSV1", nodeId: ID.n1, status: "concept", content: "Wir binden 4.217 Tickets aus Zammad ein.", createdAt: AT }],
  });
  const { local, consentJson } = areaPaths(project.dir);
  await fsp.mkdir(local, { recursive: true });
  await fsp.writeFile(consentJson, JSON.stringify({ confirmedAt: AT, noticeVersion: 1 }));

  await page.goto(`/plans/${PLAN_ID}`);
  await expect(page.getByRole("banner").getByText("Simulated AI")).toHaveCount(0);
  await row(page, "2.1 Chunking, No result yet").click();
  await expect(heading(page)).toHaveText("2.1 Chunking");
  const chat = { projectDir: project.dir, planId: PLAN_ID, nodeId: ID.n21, claudeVersion };

  expect.soft(await ask(page, chat, "Wie viele Tickets binden wir laut #1 ein?")).toMatch(FIRST);

  await changeNode1(page, "Wir binden 5.038 Tickets aus Zammad ein.");
  const unrelated = await ask(page, chat, "Nenne mir zwei übliche Größen für Textabschnitte.");
  expect.soft(unrelated).not.toMatch(CHANGED);
  expect.soft(unrelated).not.toContain("Datenquellen");

  const needed = await ask(page, chat, "Wie viele Tickets waren es noch mal?");
  expect.soft(needed).toMatch(CHANGED);
  expect.soft(needed).toMatch(/#1|Datenquellen/);
  expect.soft(needed).not.toMatch(FIRST);
  expect.soft(needed).not.toMatch(SECOND);

  const again = await ask(page, chat, "Und laut #1?");
  expect.soft(again).toMatch(SECOND);
  expect.soft(again).not.toMatch(/bitte verweise|erneut verweisen/i);

  await changeNode1(page, "Wir binden 6.112 Tickets aus Zammad ein.");
  await page.getByRole("button", { name: "Summarize with AI" }).click();
  const result = page.getByRole("textbox", { name: "Result (Markdown)" });
  await expect(result).toBeVisible({ timeout: ANSWER_TIMEOUT_MS });
  const summary = await result.inputValue();
  console.log(`PROTOCOL ${JSON.stringify({ date: new Date().toISOString(), claudeCode: claudeVersion, question: "Summarize with AI", answer: summary }, null, 2)}`);
  expect.soft(summary).not.toMatch(CHANGED);
  expect.soft(summary).not.toMatch(THIRD);
});
