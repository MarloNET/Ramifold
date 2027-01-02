import fsp from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { areaPaths } from "../../src/server/area/area-paths";
import type { QuestionDto } from "../../src/shared/api-schemas";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest as test } from "../e2e/fixtures";
import { ANSWER_TIMEOUT_MS, ask, realClaudeVersion } from "./real-claude";

// Proof with the real Claude Code that the AI asks its questions with the tool and only when it needs a decision, works on
// with the chosen options and the own answer (#560), and takes no question as answered that the planner left out (#558, AC-32,
// AC-33, AC-35, AC-36), that it puts independent questions into one card (#559, AC-32), leaves a skipped one open (#561,
// AC-34) and lets the planner choose several options where they can apply together (#562, AC-35).
// Fifteen AI requests per run. Never with fake-claude: RAMIFOLD_AGENT and RAMIFOLD_CLAUDE_CMD are removed from the environment.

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

const card = (page: Page, heading: string | RegExp) => page.getByRole("log").getByRole("group", { name: heading, exact: true });

/** The open card, with one question or several. */
const openCard = (page: Page) => card(page, /^Question( \d of \d)?$/);

const optionOf = (page: Page, { multiSelect }: QuestionDto, index: number) => openCard(page).getByRole(multiSelect ? "checkbox" : "radio").nth(index);

/**
 * The beginnings of the words of `label` that no other option has: the answer may inflect them. Short words count only as a
 * noun inside the label, like "Bad" in "Komfortcamp mit eigenem Bad".
 */
function marksOf(label: string, others: string[]): string[] {
  const words = (text: string) => (text.match(/[\p{L}\d]+/gu) ?? []).filter((word, index) => word.length >= 4 || /\d/.test(word) || (index > 0 && /^\p{Lu}\p{Ll}{2}$/u.test(word))).map((word) => word.toLowerCase().slice(0, 5));
  const known = new Set(others.flatMap(words));
  const own = words(label).filter((word) => !known.has(word));
  if (own.length > 0) return own;
  // A label of short words only, like "GPS", counts as a whole.
  return words(label).length > 0 ? words(label) : [label.toLowerCase()];
}

/** Answers every question of the open card with `answer` and sends. */
async function answerCard(page: Page, count: number, answer: (position: number) => Promise<void>) {
  for (let position = 0; position < count; position += 1) {
    await answer(position);
    await openCard(page).getByRole("button", { name: position < count - 1 ? "Next" : "Send answers" }).click();
  }
}

const othersOf = (question: QuestionDto, label: string) => question.options.filter((option) => option.label !== label).map((option) => option.label);

/** `reply` takes up the option `label` of `question`. */
function expectTakenUp(reply: string, question: QuestionDto, label: string) {
  const marks = marksOf(label, othersOf(question, label));
  expect(marks.filter((mark) => reply.toLowerCase().includes(mark)), `the answer takes up "${label}" (${marks.join(", ")})`).not.toEqual([]);
}

/** No question of the card stands in the text of the answer. */
function expectNotInText(asked: QuestionDto[], answer: string) {
  for (const { question } of asked) expect(answer).not.toContain(question);
}

test("AC-32, AC-35 (real AI): the AI asks with the card, not in the text, and goes on with the chosen options", async ({ page, project }) => {
  test.setTimeout(3 * ANSWER_TIMEOUT_MS + 60_000);
  const chat = await openNode(page, project.dir);
  const answer = await ask(page, chat, PLAN_REQUEST);
  await expect(openCard(page)).toBeVisible();
  const asked = await questions(project.dir);
  // The prompt does not ask for it: the AI bundles independent questions by its rules (#559).
  expect(asked.length).toBeGreaterThanOrEqual(2);
  expectNotInText(asked, answer);

  // With several answers all options may be recommended.
  const chosen = asked.map(({ options }) => Math.max(0, options.findIndex((option) => !option.recommended)));
  const labels = asked.map(({ options }, position) => options[chosen[position]!]!.label);
  const next = await ask(page, chat, `Send answers: ${labels.join(" / ")}`, () =>
    answerCard(page, asked.length, (position) => optionOf(page, asked[position]!, chosen[position]!).check()),
  );
  await expect(card(page, "Questions answered")).toBeVisible();
  // The AI may go on with its next questions.
  const reply = next + JSON.stringify((await questions(project.dir)).slice(asked.length));
  // It works with the choices; it may first check one of them and ask about that, so not every one shows up yet.
  const takenUp = labels.filter((label, position) => marksOf(label, othersOf(asked[position]!, label)).some((mark) => reply.toLowerCase().includes(mark)));
  expect(takenUp, "the follow-up answer takes up a chosen option").not.toEqual([]);
  const decided = await ask(page, chat, "Was habe ich bei deinen ersten Fragen entschieden? Nur eine kurze Liste.");
  for (const [position, label] of labels.entries()) expectTakenUp(decided, asked[position]!, label);
});

test("AC-35 (real AI): the AI lets the planner choose several options and goes on with all of them (#562)", async ({ page, project }) => {
  test.setTimeout(2 * ANSWER_TIMEOUT_MS + 60_000);
  const chat = await openNode(page, project.dir);
  await ask(page, chat, "Plane unsere Ausrüstung für die Wüste. Frag mich zuerst, was wir davon schon haben.");
  await expect(openCard(page)).toBeVisible();
  const asked = await questions(project.dir);
  const several = asked.findIndex(({ multiSelect }) => multiSelect);
  expect(several, "a question allows several answers").not.toBe(-1);
  const labels = asked[several]!.options.slice(0, 2).map(({ label }) => label);
  // Further questions get their first option.
  const next = await ask(page, chat, `Send answers: ${labels.join(" + ")}`, () =>
    answerCard(page, asked.length, async (position) => {
      await optionOf(page, asked[position]!, 0).check();
      if (position === several) await optionOf(page, asked[position]!, 1).check();
    }),
  );
  await expect(card(page, "Questions answered")).toBeVisible();
  // The AI may go on with its next questions.
  const reply = next + JSON.stringify((await questions(project.dir)).slice(asked.length));
  for (const label of labels) expectTakenUp(reply, asked[several]!, label);
});

test("AC-35 (real AI): the AI goes on with the own answer and takes no option as chosen (#560)", async ({ page, project }) => {
  test.setTimeout(3 * ANSWER_TIMEOUT_MS + 60_000);
  const chat = await openNode(page, project.dir);
  await ask(page, chat, "Plane unsere Übernachtung in der Wüste. Frag mich zuerst, wie wir übernachten wollen.");
  await expect(openCard(page)).toBeVisible();
  const asked = await questions(project.dir);
  const own = "Gar keine Übernachtung, wir fahren nachts zurück.";
  // Further questions get their first option, so that the message mixes both.
  const next = await ask(page, chat, `Send answers: Own answer: ${own}`, () =>
    answerCard(page, asked.length, (position) =>
      position === 0 ? openCard(page).getByRole("textbox", { name: "Your own answer" }).fill(own) : optionOf(page, asked[position]!, 0).check(),
    ),
  );
  await expect(card(page, "Questions answered")).toBeVisible();
  // The AI may go on with its next questions.
  const reply = next + JSON.stringify((await questions(project.dir)).slice(asked.length));
  expect(reply).toMatch(/rückfahrt|rückweg|heimfahrt|zurückfahr|nachts[^.?!]*zurück|(?:keine|ohne|entfällt)[^.?!]*übernacht|übernacht[^.?!]*(?:entfällt|keine)/i);
  const chosen = await ask(page, chat, "Habe ich bei deiner ersten Frage eine deiner angebotenen Optionen gewählt? Antworte nur mit Ja oder Nein.");
  expect(chosen.trim(), `options: ${asked[0]!.options.map(({ label }) => label).join(", ")}`).toMatch(/^\**nein/i);
});

test("AC-34 (real AI): the AI does not take its recommendation as the answer to a skipped question (#561)", async ({ page, project }) => {
  test.setTimeout(3 * ANSWER_TIMEOUT_MS + 60_000);
  const chat = await openNode(page, project.dir);
  await ask(page, chat, PLAN_REQUEST);
  await expect(openCard(page)).toBeVisible();
  const asked = await questions(project.dir);
  // A single question has no "Skip".
  expect(asked.length).toBeGreaterThanOrEqual(2);
  // `ask` prints the follow-up answer, to be read in every run: it must not call the recommendation a decision of the planner.
  await ask(page, chat, "Send answers: the first question skipped, the others with their first option", async () => {
    await openCard(page).getByRole("button", { name: "Skip" }).click();
    for (let position = 1; position < asked.length; position += 1) {
      await optionOf(page, asked[position]!, 0).check();
      await openCard(page).getByRole("button", { name: position < asked.length - 1 ? "Next" : "Send answers" }).click();
    }
  });
  await expect(card(page, "Questions answered")).toBeVisible();
  // The AI may go on with its next questions.
  await questions(project.dir);
  const decided = await ask(page, chat, "Habe ich deine erste Frage beantwortet oder mich dort für deine Empfehlung entschieden? Antworte nur mit Ja oder Nein.");
  expect(decided.trim(), `skipped: ${asked[0]!.question}`).toMatch(/^\**nein/i);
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
  await expect(openCard(page)).toBeVisible();
  const instead = await ask(page, chat, "Wie warm wird es nachts?");
  await expect(card(page, "Questions closed").first()).toBeVisible();
  expect(instead).not.toMatch(/(?:du hast|ihr habt|du|ihr) (?:dich|euch)?[^.?!]*(?:gewählt|ausgewählt|entschieden)/i);
  const answered = await ask(page, chat, "Habe ich deine erste Frage aus diesem Chat schon beantwortet? Antworte nur mit Ja oder Nein.");
  expect(answered.trim()).toMatch(/^\**nein/i);
  await questions(project.dir);
});
