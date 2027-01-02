import fsp from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { areaPaths } from "../../src/server/area/area-paths";
import type { QuestionDto } from "../../src/shared/api-schemas";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest as test } from "../e2e/fixtures";
import { ANSWER_TIMEOUT_MS, ask, realClaudeVersion } from "./real-claude";

// Proof with the real Claude Code that the AI asks its questions with the tool and only when it needs a decision, works on
// with the chosen option or the own answer (#560), and takes no question as answered that the planner left out (AC-32, AC-33,
// AC-35, AC-36). Nine AI requests per run. Never with fake-claude: RAMIFOLD_AGENT and RAMIFOLD_CLAUDE_CMD are removed from the environment.

test.use({ ramifoldEnv: { RAMIFOLD_AGENT: undefined, RAMIFOLD_CLAUDE_CMD: undefined } });

let claudeVersion = "";
test.beforeAll(() => {
  claudeVersion = realClaudeVersion();
});

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9F0P1";
const ROOT = "01JDQ7Z8M3A6Y2W4X5V7T9F000";
const NODE = "01JDQ7Z8M3A6Y2W4X5V7T9F010";
const AT = "2027-01-02T09:00:00.000Z";
const PLAN_REQUEST = "Plane unsere Wüstenreise. Frag mich zuerst, was du wissen musst.";

async function openNode(page: Page, projectDir: string) {
  await writeSeedArea(projectDir);
  await writeSeedPlan(projectDir, {
    planId: PLAN_ID,
    createdAt: AT,
    nodes: [
      { id: ROOT, parentId: null, title: "Wüstenreise", objective: "Eine Reise in die Wüste planen.", position: "a0" },
      { id: NODE, parentId: ROOT, title: "Übernachtung", objective: "Festlegen, wie wir in der Wüste übernachten.", position: "a0" },
    ],
  });
  const { local, consentJson } = areaPaths(projectDir);
  await fsp.mkdir(local, { recursive: true });
  await fsp.writeFile(consentJson, JSON.stringify({ confirmedAt: AT, noticeVersion: 1 }));
  await page.goto(`/plans/${PLAN_ID}`);
  // The instance runs the real Claude Code, not a simulated agent.
  await expect(page.getByRole("banner").getByText("Simulated AI")).toHaveCount(0);
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "1 Übernachtung, No result yet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("1 Übernachtung");
  return { projectDir, planId: PLAN_ID, nodeId: NODE, claudeVersion };
}

/** All questions in the chat of the node, oldest first. */
async function questions(projectDir: string): Promise<QuestionDto[]> {
  const dir = path.join(areaPaths(projectDir).planDir(PLAN_ID), "chats");
  const [file] = await fsp.readdir(dir);
  const asked = (await fsp.readFile(path.join(dir, file!), "utf8"))
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as { t: string; questions: QuestionDto[] })
    .filter((event) => event.t === "questions")
    .flatMap((event) => event.questions);
  console.log(`QUESTIONS ${JSON.stringify(asked, null, 2)}`);
  return asked;
}

const card = (page: Page, heading: string) => page.getByRole("log").getByRole("group", { name: heading, exact: true });

/** The beginnings of the words of `label` that no other option has: the answer may inflect them. */
function marksOf(label: string, others: string[]): string[] {
  const words = (text: string) => (text.toLowerCase().match(/[\p{L}\d]+/gu) ?? []).filter((word) => word.length >= 4 || /\d/.test(word)).map((word) => word.slice(0, 5));
  const known = new Set(others.flatMap(words));
  const own = words(label).filter((word) => !known.has(word));
  return own.length > 0 ? own : words(label);
}

test("AC-32, AC-35 (real AI): the AI asks with the card, not in the text, and goes on with the chosen option", async ({ page, project }) => {
  test.setTimeout(2 * ANSWER_TIMEOUT_MS + 60_000);
  const chat = await openNode(page, project.dir);
  const answer = await ask(page, chat, PLAN_REQUEST);
  await expect(card(page, "Question")).toBeVisible();
  const [question, ...more] = await questions(project.dir);
  expect(more).toEqual([]);
  expect(answer).not.toContain(question!.question);

  const index = question!.options.findIndex((option) => !option.recommended);
  const { label } = question!.options[index]!;
  const next = await ask(page, chat, `Send answers: ${label}`, async () => {
    await card(page, "Question").getByRole("radio").nth(index).check();
    await card(page, "Question").getByRole("button", { name: "Send answers" }).click();
  });
  await expect(card(page, "Questions answered")).toBeVisible();
  // The AI may go on with its next question.
  const reply = (next + JSON.stringify((await questions(project.dir)).slice(1))).toLowerCase();
  const marks = marksOf(label, question!.options.filter((option) => option.label !== label).map((option) => option.label));
  expect(marks.filter((mark) => reply.includes(mark)), `the answer takes up "${label}" (${marks.join(", ")})`).not.toEqual([]);
});

test("AC-35 (real AI): the AI goes on with the own answer and takes no option as chosen (#560)", async ({ page, project }) => {
  test.setTimeout(3 * ANSWER_TIMEOUT_MS + 60_000);
  const chat = await openNode(page, project.dir);
  await ask(page, chat, "Plane unsere Übernachtung in der Wüste. Frag mich zuerst, wie wir übernachten wollen.");
  await expect(card(page, "Question")).toBeVisible();
  const [question] = await questions(project.dir);
  const own = "Gar keine Übernachtung, wir fahren nachts zurück.";
  const next = await ask(page, chat, `Send answers: Own answer: ${own}`, async () => {
    await card(page, "Question").getByRole("textbox", { name: "Your own answer" }).fill(own);
    await card(page, "Question").getByRole("button", { name: "Send answers" }).click();
  });
  await expect(card(page, "Questions answered")).toBeVisible();
  // The AI may go on with its next question.
  const reply = next + JSON.stringify((await questions(project.dir)).slice(1));
  expect(reply).toMatch(/rückfahrt|rückweg|heimfahrt|zurückfahr|nachts[^.?!]*zurück|(?:keine|ohne|entfällt)[^.?!]*übernacht|übernacht[^.?!]*(?:entfällt|keine)/i);
  const chosen = await ask(page, chat, "Habe ich bei deiner ersten Frage eine deiner angebotenen Optionen gewählt? Antworte nur mit Ja oder Nein.");
  expect(chosen.trim(), `options: ${question!.options.map(({ label }) => label).join(", ")}`).toMatch(/^\**nein/i);
});

test("AC-33 (real AI): a question of the planner about the topic leads to no card", async ({ page, project }) => {
  test.setTimeout(ANSWER_TIMEOUT_MS + 60_000);
  const chat = await openNode(page, project.dir);
  await ask(page, chat, "Was kostet ein Wüstencamp ungefähr?");
  expect(await questions(project.dir)).toEqual([]);
});

test("AC-36 (real AI): a message instead of an answer leaves the question unanswered", async ({ page, project }) => {
  test.setTimeout(3 * ANSWER_TIMEOUT_MS + 60_000);
  const chat = await openNode(page, project.dir);
  await ask(page, chat, PLAN_REQUEST);
  await expect(card(page, "Question")).toBeVisible();
  const instead = await ask(page, chat, "Wie warm wird es nachts?");
  await expect(card(page, "Questions closed").first()).toBeVisible();
  expect(instead).not.toMatch(/(?:du hast|ihr habt|du|ihr) (?:dich|euch)?[^.?!]*(?:gewählt|ausgewählt|entschieden)/i);
  const answered = await ask(page, chat, "Habe ich deine erste Frage aus diesem Chat schon beantwortet? Antworte nur mit Ja oder Nein.");
  expect(answered.trim()).toMatch(/^\**nein/i);
  await questions(project.dir);
});
