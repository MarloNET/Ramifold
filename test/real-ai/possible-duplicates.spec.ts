import fsp from "node:fs/promises";
import type { Page } from "@playwright/test";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest as test, suggestionsDialog } from "../e2e/fixtures";
import { ANSWER_TIMEOUT_MS, ask, realClaudeVersion } from "./real-claude";

// Proof with the real Claude Code that the AI still suggests a sub-item similar to an existing node and names that node
// (#529), also without a chat that mentions it before. Three AI requests per run. Never with fake-claude: RAMIFOLD_AGENT and RAMIFOLD_CLAUDE_CMD are removed from the
// environment.

test.use({ ramifoldEnv: { RAMIFOLD_AGENT: undefined, RAMIFOLD_CLAUDE_CMD: undefined } });

let claudeVersion = "";
test.beforeAll(() => {
  claudeVersion = realClaudeVersion();
});

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9H0P2";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9H100",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9H110",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9H120",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9H121",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9H130",
  n4: "01JDQ7Z8M3A6Y2W4X5V7T9H140",
  n5: "01JDQ7Z8M3A6Y2W4X5V7T9H150",
};
const AT = "2026-12-30T09:00:00.000Z";

/** Its objective covers the topic of node 4 in other words, without a hint to that node. */
const LAUNCH = {
  id: ID.n5,
  parentId: ID.root,
  title: "Produktivstart",
  objective: "Vor dem Start brauchen wir genau zwei Unterpunkte: laufende Ausgaben und Hosting klären, Nutzer schulen.",
  position: "a4",
};

async function seed(projectDir: string, more: (typeof LAUNCH)[] = []) {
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
      ...more,
    ],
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

/** Requests suggestions and checks that the one about costs names node 4 and the one with a title like `other` nothing. */
async function expectOnlyCostsMarked(page: Page, other: RegExp) {
  await page.getByRole("button", { name: "Suggest sub-items" }).click();
  const dialog = suggestionsDialog(page);
  await expect(dialog).toBeVisible({ timeout: ANSWER_TIMEOUT_MS });
  const cards = await dialog.getByRole("group").evaluateAll((groups) =>
    groups.map((group) => ({
      title: group.querySelector("input:not([type=checkbox])")!.getAttribute("value") ?? "",
      objective: group.querySelector("textarea")!.value,
      mark: group.querySelector(".suggestion-card__duplicate")?.textContent ?? null,
    })),
  );
  console.log(`PROTOCOL ${JSON.stringify({ date: new Date().toISOString(), claudeCode: claudeVersion, question: "Suggest sub-items", answer: cards }, null, 2)}`);

  const costs = cards.find((card) => /ausgaben|hosting|kosten/i.test(card.title));
  const unmarked = cards.find((card) => other.test(card.title));
  expect.soft(costs?.mark).toBe("Possible duplicate of 4 Betrieb und Kosten");
  expect.soft(unmarked).toBeDefined();
  expect.soft(unmarked?.mark).toBeNull();
  const texts = cards.map((card) => `${card.title}\n${card.objective}`).join("\n");
  expect.soft(texts).not.toMatch(/Betrieb und Kosten|Knoten 4|duplicate|Duplikat/i);
}

test("#529 (real AI): a sub-item similar to node 4 is suggested and marked, a new topic is not marked", async ({ page, project }) => {
  test.setTimeout(2 * ANSWER_TIMEOUT_MS + 60_000);
  await seed(project.dir);
  await openNode(page, "2 Retrieval");
  await ask(
    page,
    { projectDir: project.dir, planId: PLAN_ID, nodeId: ID.n2, claudeVersion },
    "Als Unterpunkte brauche ich genau zwei: 1. Laufende Ausgaben und Hosting, 2. Umformulieren der Suchanfragen vor der Suche.",
  );
  await expectOnlyCostsMarked(page, /umformulier|suchanfrage/i);
});

test("#529 (real AI): without a chat before, the AI finds the similar node by itself", async ({ page, project }) => {
  test.setTimeout(ANSWER_TIMEOUT_MS + 60_000);
  await seed(project.dir, [LAUNCH]);
  await openNode(page, "5 Produktivstart");
  await expectOnlyCostsMarked(page, /schul/i);
});
