import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest } from "./fixtures";

// Deleting a subtree while an AI request runs in it (task #87, story #28): AC-REQ-015-05. TechSpec 2.4 "Löschen" (1),
// 2.6 "Ende jeder Anfrage", 2.7 "Knoten gelöscht"; fake-claude `slow_10s` (10 parts of 1 s each).

const { fakeScenarios } = (await import(path.resolve("tools/fake-claude/scenarios.mjs"))) as { fakeScenarios: Record<string, unknown> };

const scenarioFile = (projectDir: string) => path.join(projectDir, "scenario.json");

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    await fsp.writeFile(scenarioFile(project.dir), JSON.stringify(fakeScenarios.slow_10s));
    await use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) });
  },
});

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9RXP1", title: "Eigenes produktives RAG" };
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RXA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RXA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RXA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RXA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RXA4",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9RXA5",
};
const QUESTION = "Wie groß sollen die Chunks sein?";
/** Start of the chat answer of fake-claude (tools/fake-claude/scenarios.mjs, `demoAnswers.chat`). */
const ANSWER_TEXT = "Simulated answer";
const ROW_21 = "2.1 Chunking, No result yet";
const ROW_2 = "2 Retrieval, No result yet";

async function seed(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: PLAN.title, position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", position: "a0" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding-Modell", position: "a1" },
      { id: ID.n3, parentId: ID.root, title: "Evaluation", position: "a2" },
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
const chatLog = (page: Page) => page.getByRole("log");
const dialog = (page: Page) => page.getByRole("alertdialog");

async function selectNode(page: Page, row: string, title: string) {
  // Away from the tree first: the tooltip of a hovered row covers the row below it.
  await page.mouse.move(900, 600);
  await treeRow(page, row).click();
  await expect(heading(page)).toHaveText(title);
}

async function rowNames(page: Page) {
  return tree(page).getByRole("row").evaluateAll((elements) => elements.map((e) => e.getAttribute("aria-label")));
}

test("AC-REQ-015-05: a chat answer running in 2.1 ends when 2 is deleted and confirmed; the answer appears in no node and no chat file", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${PLAN.planId}`);
  await consent;
  await selectNode(page, ROW_21, "2.1 Chunking");

  const accepted = page.waitForResponse((response) => response.url().endsWith("/chat/messages"));
  await page.getByRole("textbox", { name: "Message" }).fill(QUESTION);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  expect((await accepted).status()).toBe(202);
  // The answer is running: its first parts show in the requesting window.
  await expect(chatLog(page)).toContainText(ANSWER_TEXT, { timeout: 5_000 });
  await expect(treeRow(page, `${ROW_21}, AI running`)).toBeVisible();

  await selectNode(page, ROW_2, "2 Retrieval");
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(dialog(page)).toBeVisible();
  const deleted = page.waitForResponse((response) => response.request().method() === "DELETE");
  const confirmedAt = Date.now();
  await dialog(page).locator(".button--danger").click();
  expect((await deleted).status()).toBe(200);
  // The request was ended, not waited for (slow_10s would run 10 s).
  expect(Date.now() - confirmedAt).toBeLessThan(5_000);
  await expect(page.getByRole("status").filter({ hasText: "Node deleted" })).toBeVisible();

  // No node shows the running request any more; the subtree is gone.
  await expect(tree(page).locator(".tree-row__ai-running")).toHaveCount(0);
  expect(await rowNames(page)).toEqual([`${PLAN.title}, No result yet`, "1 Datenquellen und Ingestion, No result yet", "2 Evaluation, No result yet"]);

  // Past the 10 s of slow_10s: the answer appears in no node (each opened anew) and in no chat file.
  await page.waitForTimeout(Math.max(0, confirmedAt + 11_000 - Date.now()));
  for (const [row, title] of [
    [`${PLAN.title}, No result yet`, PLAN.title],
    ["1 Datenquellen und Ingestion, No result yet", "1 Datenquellen und Ingestion"],
    ["2 Evaluation, No result yet", "2 Evaluation"],
  ] as const) {
    await selectNode(page, row, title);
    await expect(page.getByText("No messages yet.")).toBeVisible();
    await expect(page.getByText(ANSWER_TEXT)).toHaveCount(0);
  }
  const chatsDir = path.join(project.dir, ".ramifold", "plans", PLAN.planId, "chats");
  for (const name of await fsp.readdir(chatsDir).catch(() => [] as string[])) {
    expect(await fsp.readFile(path.join(chatsDir, name), "utf8")).not.toContain(ANSWER_TEXT);
  }
  // No session entry and no run files stay (TechSpec 2.4 "Löschen" (3), 2.6 "Ende jeder Anfrage").
  await expect(fsp.access(path.join(project.dir, ".ramifold", "local", "sessions.json"))).rejects.toMatchObject({ code: "ENOENT" });
  expect(await fsp.readdir(path.join(project.dir, ".ramifold", "local", "tmp"))).toEqual([]);

  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
});
