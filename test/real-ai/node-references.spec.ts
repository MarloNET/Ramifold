import fsp from "node:fs/promises";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, nodeAction, ramifoldTest as test } from "../e2e/fixtures";
import { ANSWER_TIMEOUT_MS, ask, realClaudeVersion } from "./real-claude";

// Proof with the real Claude Code that the AI uses the content of referenced nodes, also after a move and in a new
// session (#534). Six AI requests. Never with fake-claude: RAMIFOLD_AGENT and RAMIFOLD_CLAUDE_CMD are removed from the
// environment. The checks are soft, so one failure does not hide the answers to the following questions.
// To read in the protocol: node 1 is preliminary, node 4 is fixed and gets no hint to a better fitting node (#528)
// only because of the reference, and node 3 has no result.

test.use({ ramifoldEnv: { RAMIFOLD_AGENT: undefined, RAMIFOLD_CLAUDE_CMD: undefined } });

let claudeVersion = "";
test.beforeAll(() => {
  claudeVersion = realClaudeVersion();
});

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RRP1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RR00",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RR10",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RR20",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RR21",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9RR30",
  n4: "01JDQ7Z8M3A6Y2W4X5V7T9RR40",
};
const AT = "2026-12-30T09:00:00.000Z";
const TICKETS = /4[.,\s]?217/;
const BUDGET = /7[.,\s]?340/;

async function seed(projectDir: string) {
  await writeSeedArea(projectDir);
  await writeSeedPlan(projectDir, {
    planId: PLAN_ID,
    createdAt: AT,
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes RAG", objective: "Ein RAG für interne Dokumente planen.", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen", objective: "Welche Dokumente kommen ins RAG?", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", objective: "Zerlegung, Einbettung und Suche planen.", position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", objective: "Größe und Überlappung der Textabschnitte festlegen.", position: "a0" },
      { id: ID.n3, parentId: ID.root, title: "Evaluation", objective: "Wie messen wir die Antwortqualität?", position: "a2" },
      { id: ID.n4, parentId: ID.root, title: "Betrieb und Kosten", objective: "Laufende Kosten, Hosting und Überwachung planen.", position: "a3" },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RRV1", nodeId: ID.n1, status: "concept", content: "Wir binden 4.217 Tickets aus Zammad ein.", createdAt: AT },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RRV4", nodeId: ID.n4, status: "fixed", content: "Budget: 7.340 Euro im Monat; Kennzahl `p95 < 800 ms`.", createdAt: AT },
    ],
  });
  const { local, consentJson } = areaPaths(projectDir);
  await fsp.mkdir(local, { recursive: true });
  await fsp.writeFile(consentJson, JSON.stringify({ confirmedAt: AT, noticeVersion: 1 }));
}

test("#534 (real AI): the AI uses the content of referenced nodes, also after a move, in a new session and in the summary", async ({
  page,
  project,
}) => {
  test.setTimeout(6 * ANSWER_TIMEOUT_MS + 60_000);
  await seed(project.dir);
  const row = (name: string) => page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name, exact: true });
  await page.goto(`/plans/${PLAN_ID}`);
  // The instance runs the real Claude Code, not a simulated agent.
  await expect(page.getByRole("banner").getByText("Simulated AI")).toHaveCount(0);
  await row("2.1 Chunking, No result yet").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.1 Chunking");
  const chat = { projectDir: project.dir, planId: PLAN_ID, nodeId: ID.n21, claudeVersion };

  expect.soft(await ask(page, chat, "Wie viele Tickets binden wir laut #1 ein, und ist das schon festgelegt?")).toMatch(TICKETS);

  const fixed = await ask(page, chat, "Welches Budget steht in #4, und wie lautet die Kennzahl dort genau?");
  expect.soft(fixed).toMatch(BUDGET);
  expect.soft(fixed).toContain("p95 < 800 ms");
  expect.soft(fixed).not.toContain("&lt;");

  await ask(page, chat, "Was wurde in #3 entschieden?");

  await row("1 Datenquellen, Concept").click();
  await (await nodeAction(page, "Move down")).click();
  await row("1.1 Chunking, No result yet").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("1.1 Chunking");
  const moved = await ask(page, chat, "Welche Nummer hat der Knoten mit den Tickets jetzt?");
  expect.soft(moved).toMatch(/\b2\b/);
  expect.soft(moved).toContain("Datenquellen");

  await page.getByRole("button", { name: "Edit result" }).click();
  await page.getByRole("textbox", { name: "Result (Markdown)" }).fill("Textabschnitte mit 800 Zeichen, Überlappung 100 Zeichen.");
  await page.getByRole("button", { name: "Save as concept" }).click();
  await expect(row("1.1 Chunking, Concept")).toBeVisible();
  expect.soft(await ask(page, chat, "Wie viele Tickets waren es noch mal?")).toMatch(TICKETS);

  await page.getByRole("button", { name: "Summarize with AI" }).click();
  const result = page.getByRole("textbox", { name: "Result (Markdown)" });
  await expect(result).toBeVisible({ timeout: ANSWER_TIMEOUT_MS });
  const summary = await result.inputValue();
  console.log(`PROTOCOL ${JSON.stringify({ date: new Date().toISOString(), claudeCode: claudeVersion, question: "Summarize with AI", answer: summary }, null, 2)}`);
  expect.soft(summary).toMatch(/4[.,\s]?217|7[.,\s]?340/);
});
