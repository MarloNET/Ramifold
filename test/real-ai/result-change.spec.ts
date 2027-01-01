import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Page } from "@playwright/test";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest as test, suggestionsDialog } from "../e2e/fixtures";
import { ANSWER_TIMEOUT_MS, ask, realClaudeVersion } from "./real-claude";

// Proof with the real Claude Code that the AI proposes a change of the result only when the planner asks for one, changes
// only what was asked for, and builds on the planner's own changes (#547, AC-32, AC-33, AC-35). Six AI requests per run.
// Never with fake-claude: RAMIFOLD_AGENT and RAMIFOLD_CLAUDE_CMD are removed from the environment.

test.use({ ramifoldEnv: { RAMIFOLD_AGENT: undefined, RAMIFOLD_CLAUDE_CMD: undefined } });

let claudeVersion = "";
test.beforeAll(() => {
  claudeVersion = realClaudeVersion();
});

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9E0P1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9E000",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9E010",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9E020",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9E021",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9E022",
};
const AT = "2027-01-01T09:00:00.000Z";
const CONCEPT = [
  "## Auswahl",
  "",
  "bge-m3 als Kandidat für die Einbettung unserer Dokumente.",
  "",
  "- versteht Deutsch und Englisch",
  "- Vektoren mit 1024 Dimensionen",
  "- läuft auf einem eigenen Server im Büro",
  "",
  "## Nächster Schritt",
  "",
  "Vergleich mit 50 Fragen aus dem Support.",
].join("\n");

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
      { id: ID.n22, parentId: ID.n2, title: "Einbettung", objective: "Modell für die Einbettung auswählen, mit Betrieb und Kosten.", position: "a1" },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9E0V1", nodeId: ID.n22, status: "concept", content: CONCEPT, createdAt: AT }],
  });
  const { local, consentJson } = areaPaths(projectDir);
  await fsp.mkdir(local, { recursive: true });
  await fsp.writeFile(consentJson, JSON.stringify({ confirmedAt: AT, noticeVersion: 1 }));
}

async function openNode(page: Page) {
  await page.goto(`/plans/${PLAN_ID}`);
  // The instance runs the real Claude Code, not a simulated agent.
  await expect(page.getByRole("banner").getByText("Simulated AI")).toHaveCount(0);
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.2 Einbettung, Concept", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.2 Einbettung");
}

/** The planner's own change of the saved result. */
async function editResult(page: Page, content: string) {
  await page.getByRole("button", { name: "Edit result" }).click();
  await page.getByRole("textbox", { name: "Result (Markdown)" }).fill(content);
  await page.getByRole("button", { name: "Save as concept" }).click();
  await expect(page.getByRole("button", { name: "Edit result" })).toBeVisible();
}

async function savedResults(projectDir: string): Promise<string[]> {
  const dir = path.join(areaPaths(projectDir).planDir(PLAN_ID), "results", ID.n22);
  const files = (await fsp.readdir(dir)).sort();
  return Promise.all(files.map(async (file) => (JSON.parse(await fsp.readFile(path.join(dir, file), "utf8")) as { content: string }).content));
}

/** The proposed texts in the chat of the node, oldest first. */
async function proposals(projectDir: string): Promise<string[]> {
  const dir = path.join(areaPaths(projectDir).planDir(PLAN_ID), "chats");
  const [file] = await fsp.readdir(dir);
  const contents = (await fsp.readFile(path.join(dir, file!), "utf8"))
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as { t: string; content: string })
    .filter((event) => event.t === "result_change")
    .map((event) => event.content);
  console.log(`PROPOSALS ${JSON.stringify(contents, null, 2)}`);
  return contents;
}

/**
 * All calls of the tool, as "<id> <input>", in the sessions of the project, also rejected ones, which leave no trace in the plan:
 * the server takes no proposal for suggestions and summaries, so only the session shows that the AI tried it.
 */
async function toolCalls(projectDir: string): Promise<string[]> {
  const root = path.join(process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), ".claude"), "projects");
  const dir = path.join(root, (await fsp.realpath(projectDir)).replace(/[^a-zA-Z0-9]/g, "-"));
  const calls = new Set<string>();
  for (const file of (await fsp.readdir(dir)).filter((name) => name.endsWith(".jsonl"))) {
    for (const line of (await fsp.readFile(path.join(dir, file), "utf8")).trim().split("\n")) {
      const { message } = JSON.parse(line) as { message?: { content?: unknown } };
      if (!Array.isArray(message?.content)) continue;
      for (const part of message.content as { type: string; id: string; name?: string; input?: unknown }[]) {
        if (part.type === "tool_use" && part.name?.endsWith("propose_result_change")) calls.add(`${part.id} ${JSON.stringify(part.input)}`);
      }
    }
  }
  return [...calls].sort();
}

/** Every line of `before` stands unchanged and in the same order in `after`. */
function expectOnlyAdditions(before: string, after: string) {
  const rest = after.split("\n");
  const missing = before.split("\n").filter((line) => {
    const index = rest.indexOf(line);
    if (index !== -1) rest.splice(0, index + 1);
    return index === -1;
  });
  expect(missing, "lines that were changed, removed or moved").toEqual([]);
  expect(after.length).toBeGreaterThan(before.length);
}

test("AC-33 (real AI): a question about the topic and a question whether to change the result lead to no proposal", async ({ page, project }) => {
  test.setTimeout(2 * ANSWER_TIMEOUT_MS + 60_000);
  await seed(project.dir);
  await openNode(page);
  const chat = { projectDir: project.dir, planId: PLAN_ID, nodeId: ID.n22, claudeVersion };

  await ask(page, chat, "Was spricht für bge-m3?");
  await ask(page, chat, "Sollten wir die Kosten ergänzen?");

  expect(await proposals(project.dir)).toEqual([]);
  expect(await toolCalls(project.dir)).toEqual([]);
  expect(await savedResults(project.dir)).toEqual([CONCEPT]);
});

test("AC-32, AC-35 (real AI): the AI proposes only additions, builds on the planner's own change, and proposes nothing with suggestions or a summary", async ({
  page,
  project,
}) => {
  test.setTimeout(4 * ANSWER_TIMEOUT_MS + 60_000);
  await seed(project.dir);
  await openNode(page);
  const chat = { projectDir: project.dir, planId: PLAN_ID, nodeId: ID.n22, claudeVersion };

  await ask(page, chat, "Ergänze im Konzept die Kosten");
  const first = await proposals(project.dir);
  expect(first).toHaveLength(1);
  expectOnlyAdditions(CONCEPT, first[0]!);
  expect(first[0]!.replace(CONCEPT, "")).toMatch(/kosten/i);
  await expect(page.getByRole("log").getByRole("group", { name: "Proposed change to result", exact: true })).toBeVisible();
  expect(await savedResults(project.dir)).toEqual([CONCEPT]);

  const moved = CONCEPT.replace("einem eigenen Server im Büro", "einem gemieteten Server in Falkenstein");
  await editResult(page, moved);
  await ask(page, chat, "Ergänze im Konzept die Risiken");
  const second = await proposals(project.dir);
  expect(second).toHaveLength(2);
  expectOnlyAdditions(moved, second[1]!);
  expect(second[1]).not.toContain("Server im Büro");
  expect(await savedResults(project.dir)).toEqual([CONCEPT, moved]);
  const calls = await toolCalls(project.dir);
  expect(calls.length).toBeGreaterThanOrEqual(2);

  await page.getByRole("button", { name: "Suggest sub-items" }).click();
  const dialog = suggestionsDialog(page);
  await expect(dialog).toBeVisible({ timeout: ANSWER_TIMEOUT_MS });
  const titles = await dialog.getByRole("textbox", { name: "Title" }).evaluateAll((fields) => fields.map((field) => (field as HTMLInputElement).value));
  console.log(`PROTOCOL ${JSON.stringify({ date: new Date().toISOString(), claudeCode: claudeVersion, question: "Suggest sub-items", answer: titles }, null, 2)}`);
  expect(titles.length).toBeGreaterThan(0);
  expect(await toolCalls(project.dir)).toEqual(calls);
  await dialog.getByRole("button", { name: "Discard all" }).click();
  await expect(dialog).toHaveCount(0);

  const compared = moved.replace("50 Fragen aus dem Support", "73 Fragen aus dem Vertrieb");
  await editResult(page, compared);
  await page.getByRole("button", { name: "Summarize with AI" }).click();
  const draft = page.getByRole("textbox", { name: "Result (Markdown)" });
  await expect(draft).toBeVisible({ timeout: ANSWER_TIMEOUT_MS });
  const summary = await draft.inputValue();
  console.log(`PROTOCOL ${JSON.stringify({ date: new Date().toISOString(), claudeCode: claudeVersion, question: "Summarize with AI", answer: summary }, null, 2)}`);
  expect(summary).toContain("73");
  expect(summary).toContain("Vertrieb");
  expect(summary).not.toContain("50 Fragen");
  expect(await toolCalls(project.dir)).toEqual(calls);
  expect(await proposals(project.dir)).toEqual(second);
  expect(await savedResults(project.dir)).toEqual([CONCEPT, moved, compared]);
});
