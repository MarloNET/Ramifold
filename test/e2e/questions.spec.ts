import fsp from "node:fs/promises";
import path from "node:path";
import type { Browser, Locator, Page } from "@playwright/test";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { startRamifold } from "../helpers/ramifold-process";
import { expect, expectMessage, expectNoAxeViolations, loadFonts, ramifoldTest } from "./fixtures";

// The AI asks a question and the planner answers it with a click in the chat (#558) or in own words (#560), also with
// several options (#562) and without losing what was started (#563): the card below the answer, its states, sending with the checks of "Send", keyboard and focus.
// docs/superpowers/specs/2027-01-02-ki-stellt-rueckfragen-design.md 3, 4, 8.

const scenarioFile = (projectDir: string) => path.join(projectDir, "scenario.json");
const recordDir = (projectDir: string) => path.join(projectDir, "record");
const init = { type: "init" };
const ANSWER = "For the trip I need one decision.";
const reply = { type: "reply", text: ANSWER, parts: 1, partMs: 10 };
const option = (label: string, description: string, recommended = false) => ({ label, description, recommended });
const QUESTION = "Wie wollt ihr übernachten?";
const OPTIONS = [option("Festes Zeltcamp", "Betten sind vorhanden, weniger Gepäck.", true), option("Eigenes Zelt", "Günstiger, aber ihr tragt alles selbst.")];
const ask = { type: "ask", questions: [{ question: QUESTION, multiSelect: false, options: OPTIONS }] };
const ANSWERED = `${QUESTION}\n  → Eigenes Zelt`;
const LONG = Array.from({ length: 60 }, (_, line) => `Line ${line}`).join("\n\n");
const HINT = "Sending a message below closes this question.";
/** The actions of fake-claude for the runs 1, 2, … from now on; then the plain answer. */
async function useScenario(projectDir: string, ...runs: unknown[][]) {
  await fsp.rm(recordDir(projectDir), { recursive: true, force: true });
  const requests = runs.map((actions) => ({ actions: [init, ...actions] }));
  await fsp.writeFile(scenarioFile(projectDir), JSON.stringify({ requests, default: { actions: [init, reply] } }));
}

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    await useScenario(project.dir);
    await use({ RAMIFOLD_FAKE_RECORD_DIR: recordDir(project.dir), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) });
  },
});

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RKP1";
const ROOT = "01JDQ7Z8M3A6Y2W4X5V7T9RKA0";
const NODE = "01JDQ7Z8M3A6Y2W4X5V7T9RKA1";
const OTHER = "01JDQ7Z8M3A6Y2W4X5V7T9RKA2";
const AT = "2027-01-02T09:00:00.000Z";

/** The chat lines of message and answer `n`; with `questions` the answer asks them. */
function exchange(n: number, questions: unknown[] | null = null, text = `Answer ${n}`): Record<string, unknown>[] {
  const id = (kind: string) => `01JDQ7Z8M3A6Y2W4X5V7T9RK${kind}${n}`;
  return [
    { t: "planner_message", id: id("Q"), text: `Message ${n}`, at: AT },
    { t: "ai_start", id: id("M"), replyTo: id("Q"), sessionRebuilt: false, at: AT },
    { t: "ai_text", id: id("M"), text },
    ...(questions === null ? [] : [{ t: "questions", id: id("S"), answerId: id("M"), questions, at: AT }]),
    { t: "ai_end", id: id("M"), status: "complete", at: AT },
  ];
}
const asked = (question = QUESTION, options = OPTIONS) => exchange(1, [{ question, multiSelect: false, options }]);

async function seed(projectFolder: string, { events = asked(), consent = true }: { events?: Record<string, unknown>[]; consent?: boolean } = {}) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: AT,
    nodes: [
      { id: ROOT, parentId: null, title: "Wüstenreise", position: "a0" },
      { id: NODE, parentId: ROOT, title: "Übernachtung", position: "a0" },
      { id: OTHER, parentId: ROOT, title: "Anreise", position: "a1" },
    ],
    chats: events.length === 0 ? [] : [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9RKC1", nodeId: NODE, createdAt: AT, events }],
  });
  if (!consent) return;
  const { local, consentJson } = areaPaths(projectFolder);
  await fsp.mkdir(local, { recursive: true });
  await fsp.writeFile(consentJson, JSON.stringify({ confirmedAt: AT, noticeVersion: 1 }));
}

const row = (page: Page, name: string) => page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name, exact: true });
const log = (page: Page) => page.getByRole("log");
const card = (page: Page, heading: string) => log(page).getByRole("group", { name: heading, exact: true });
const open = (page: Page) => card(page, "Question");
const answered = (page: Page) => card(page, "Questions answered");
const radio = (page: Page, label: string) => open(page).getByRole("radio", { name: label });
const ownAnswer = (page: Page) => open(page).getByRole("textbox", { name: "Your own answer", exact: true });
const sendAnswers = (page: Page) => open(page).getByRole("button", { name: "Send answers", exact: true });
const field = (page: Page) => page.getByRole("textbox", { name: "Message" });
const lastMessage = (page: Page) => page.locator(".chat-message").last();
const ownMessages = (page: Page) => page.locator('.chat-message[data-sender="you"]');

async function openNode(page: Page, baseUrl = "") {
  await page.goto(`${baseUrl}/plans/${PLAN_ID}`);
  await row(page, "1 Übernachtung, No result yet").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("1 Übernachtung");
}
/** The typed answer in a locked card can be selected to copy, but not changed or sent (#563). */
async function expectOnlyReadable(page: Page, own: Locator, text: string) {
  await expect(own).toBeEnabled();
  await expect(own).toHaveAttribute("readonly");
  await expect(own).toHaveValue(text);
  const requests = recordAnswers(page);
  await own.focus();
  await page.keyboard.press("ControlOrMeta+a");
  expect(await own.evaluate((element: HTMLTextAreaElement) => element.value.slice(element.selectionStart, element.selectionEnd))).toBe(text);
  await page.keyboard.type("x");
  await page.keyboard.press("Enter");
  await expect(own).toHaveValue(text);
  expect(requests).toEqual([]);
}
async function send(page: Page, text: string) {
  await field(page).fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}
/** Every `POST …/chat/answers` of the page from now on. */
function recordAnswers(page: Page): string[] {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/chat/answers")) requests.push(request.postData() ?? "");
  });
  return requests;
}

test("AC-01, AC-07: below the complete answer stands the question with its options, one recommended, none chosen, and only Send answers", async ({ page, project }) => {
  await seed(project.dir, { events: [] });
  await useScenario(project.dir, [reply, ask]);
  await openNode(page);
  await send(page, "Plane die Reise");
  await expect(open(page)).toBeVisible();
  await expect(lastMessage(page)).toContainText(ANSWER);
  const group = open(page).getByRole("radiogroup", { name: QUESTION, exact: true });
  await expect(group.getByRole("radio")).toHaveCount(3);
  // Ramifold adds "Own answer" (#560): always last, never recommended or chosen.
  await expect(group.getByRole("radio").last()).toHaveAccessibleName("Own answer");
  await expect(group.getByRole("radio").last()).not.toBeChecked();
  await expect(ownAnswer(page)).toHaveValue("");
  for (const { label, description, recommended } of OPTIONS) {
    const choice = group.getByRole("radio", { name: recommended ? `${label} Recommended` : label, exact: true });
    await expect(choice).toHaveAccessibleDescription(description);
    await expect(choice).not.toBeChecked();
    await expect(group.getByText(description, { exact: true })).toBeVisible();
  }
  await expect(group.getByText("Recommended", { exact: true })).toHaveCount(1);
  await expect(open(page).getByRole("button")).toHaveText(["Send answers"]);
  await expect(sendAnswers(page)).toHaveAttribute("aria-disabled", "true");
  await expect(open(page)).toContainText(HINT);

  const requests = recordAnswers(page);
  await sendAnswers(page).click({ force: true });
  expect(requests).toEqual([]);
});

test("a question without a text of the answer stands there too", async ({ page, project }) => {
  await seed(project.dir, { events: [] });
  await useScenario(project.dir, [ask, { ...reply, text: "" }]);
  await openNode(page);
  await send(page, "Plane die Reise");
  await expect(open(page)).toBeVisible();
});

test("AC-08, AC-10, AC-20: an open question is answered after a restart; the answer is a message below, and the text in the field stays", async ({ page, project, ramifold }) => {
  await seed(project.dir);
  await openNode(page);
  await expect(open(page)).toBeVisible();
  await page.goto("about:blank");
  await ramifold.stop();
  const env = { RAMIFOLD_FAKE_RECORD_DIR: recordDir(project.dir), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) };
  let restarted = await startRamifold({ folder: project.dir, env });
  try {
    await openNode(page, restarted.url);
    await field(page).fill("Half a thought");
    await radio(page, "Festes Zeltcamp").check();
    await radio(page, "Eigenes Zelt").check();
    await expect(radio(page, "Festes Zeltcamp")).not.toBeChecked();
    await sendAnswers(page).click();
    await expect(answered(page)).toBeVisible();
    await expect(answered(page).getByRole("button")).toHaveCount(0);
    await expect(answered(page)).not.toContainText(QUESTION);
    await expect(ownMessages(page)).toHaveCount(2);
    // `innerText` keeps the line break and the indent.
    expect(await ownMessages(page).last().innerText()).toContain(ANSWERED);
    await expect(lastMessage(page)).toContainText(ANSWER);
    await expectMessage(field(page), "Half a thought");

    await page.goto("about:blank");
    await restarted.stop();
    restarted = await startRamifold({ folder: project.dir, env });
    await openNode(page, restarted.url);
    await expect(answered(page)).toBeVisible();
  } finally {
    await page.goto("about:blank");
    await restarted.stop();
  }
});

test("AC-09: a message of the planner closes the question; question and options stay readable", async ({ page, project }) => {
  await seed(project.dir);
  await openNode(page);
  await radio(page, "Eigenes Zelt").check();
  await send(page, "Wie warm wird es nachts?");
  const closed = card(page, "Questions closed");
  await expect(closed).toBeVisible();
  await expect(open(page)).toHaveCount(0);
  await expect(closed).not.toContainText(QUESTION);
  const show = closed.getByRole("button", { name: "Show questions" });
  await expect(show).toHaveAttribute("aria-expanded", "false");
  await show.click();
  await expect(show).toHaveAttribute("aria-expanded", "true");
  for (const text of [QUESTION, ...OPTIONS.flatMap(({ label, description }) => [label, description])]) {
    await expect(closed.getByText(text, { exact: true })).toBeVisible();
  }
  await expect(closed.getByText("Recommended", { exact: true })).toHaveCount(1);
  await expect(closed.getByRole("radio")).toHaveCount(0);
  await expectNoAxeViolations(page);
  await show.click();
  await expect(closed).not.toContainText(QUESTION);
});

test("AC-16: without the confirmed data notice it comes first; Cancel sends nothing, Continue sends the answer", async ({ page, project }) => {
  await seed(project.dir, { consent: false });
  await openNode(page);
  const requests = recordAnswers(page);
  const notice = page.getByRole("dialog");
  await radio(page, "Eigenes Zelt").check();
  await sendAnswers(page).click();
  await notice.getByRole("button", { name: "Cancel" }).click();
  await expect(notice).toHaveCount(0);
  expect(requests).toEqual([]);
  await expect(radio(page, "Eigenes Zelt")).toBeChecked();

  await sendAnswers(page).click();
  await notice.getByRole("checkbox").check();
  await notice.getByRole("button", { name: "Continue" }).click();
  await expect(answered(page)).toBeVisible();
  await expect(field(page)).toBeFocused();
  await expect(ownMessages(page)).toHaveCount(2);
  expect(requests).toHaveLength(1);
});

test.describe("rejected answers", () => {
  // The browser logs every error answer as a console error.
  test.use({ expectedConsoleErrors: [/status of (409|500)/] });

  test("AC-13, AC-15: an open question blocks no other node; while an AI request runs there, MSG-003 shows and the choice stays", async ({ page, project, browser, baseURL }) => {
    await seed(project.dir);
    await useScenario(project.dir, [{ type: "hang" }]);
    await openNode(page);
    await radio(page, "Eigenes Zelt").check();
    const other = await (await browser.newContext({ baseURL })).newPage();
    await other.goto(`/plans/${PLAN_ID}`);
    await row(other, "2 Anreise, No result yet").click();
    await expect(other.getByRole("heading", { level: 1 })).toHaveText("2 Anreise");
    await send(other, "Hallo");
    await expect(other.getByRole("button", { name: "Stop" })).toBeVisible();

    await sendAnswers(page).click();
    const rejection = page.getByText(/2 Anreise.*Your message was not sent/);
    await expect(rejection).toBeVisible();
    await expect(radio(page, "Eigenes Zelt")).toBeChecked();
    await other.getByRole("button", { name: "Stop" }).click();
    await expect(other.getByRole("button", { name: "Stop" })).toHaveCount(0);
    await other.context().close();
    await sendAnswers(page).click();
    await expect(answered(page)).toBeVisible();
    await expect(rejection).toHaveCount(0);
  });

  for (const [name, status, error, message] of [
    ["a failed write", 500, { code: "save_failed", details: { cause: "disk_full" } }, /Your change was not saved\. Cause: The disk is full\./],
    ["a missing Claude Code", 409, { code: "agent_unavailable", details: { cause: "agent_not_found" } }, /Claude Code/],
  ] as const) {
    test(`AC-15: ${name} shows the usual message and the choice stays; the next attempt works`, async ({ page, project }) => {
      await seed(project.dir);
      await openNode(page);
      await page.route("**/chat/answers", (route) => route.fulfill({ status, json: { error } }), { times: 1 });
      await ownAnswer(page).fill("Im Auto");
      await sendAnswers(page).click();
      await expect(page.getByRole("alert").filter({ hasText: message })).toBeVisible();
      await expect(radio(page, "Own answer")).toBeChecked();
      await expect(ownAnswer(page)).toHaveValue("Im Auto");
      await sendAnswers(page).click();
      await expect(answered(page)).toBeVisible();
      await expect(ownMessages(page)).toHaveCount(2);
      await expect(ownMessages(page).last()).toContainText("→ Own answer: Im Auto");
    });
  }

  test("a question that another window has answered loads the node anew", async ({ page, project, browser, baseURL }) => {
    await seed(project.dir);
    await openNode(page);
    const other = await (await browser.newContext({ baseURL })).newPage();
    await openNode(other);
    await radio(other, "Festes Zeltcamp").check();
    await sendAnswers(other).click();
    await expect(answered(other)).toBeVisible();
    await expect(lastMessage(other)).toContainText(ANSWER);
    await other.context().close();

    await radio(page, "Eigenes Zelt").check();
    await sendAnswers(page).click();
    await expect(answered(page)).toBeVisible();
    await expect(ownMessages(page)).toHaveCount(2);
    await expect(ownMessages(page).last()).toContainText("→ Festes Zeltcamp");
  });
});

test("a double click sends one message, also when the second click comes after the answer of Ramifold", async ({ page, project }) => {
  await seed(project.dir);
  await openNode(page);
  const requests = recordAnswers(page);
  await radio(page, "Eigenes Zelt").check();
  await sendAnswers(page).dblclick();
  await expect(answered(page)).toBeVisible();
  await expect(lastMessage(page)).toContainText(ANSWER);
  await expect(ownMessages(page)).toHaveCount(2);
  expect(requests).toHaveLength(1);
});

test("the second click after 202, before the chat is loaded anew, sends nothing and shows no message", async ({ page, project }) => {
  await seed(project.dir);
  await openNode(page);
  const requests = recordAnswers(page);
  let load!: () => void;
  const held = new Promise<void>((resolve) => (load = resolve));
  await page.route(`**/nodes/${NODE}`, async (route) => {
    await held;
    await route.fallback();
  });
  await radio(page, "Eigenes Zelt").check();
  const accepted = page.waitForResponse("**/chat/answers");
  await sendAnswers(page).click();
  await accepted;
  await expect(field(page)).toBeFocused();
  await sendAnswers(page).click();
  await expect(page.getByText(/Your message was not sent/)).toHaveCount(0);
  load();
  await expect(answered(page)).toBeVisible();
  expect(requests).toHaveLength(1);
});

test("AC-21: in a read-only plan nothing can be chosen or sent", async ({ page, project }) => {
  await seed(project.dir);
  await openNode(page);
  await expect(radio(page, "Eigenes Zelt")).toBeEnabled();
  await ownAnswer(page).fill("Im Auto");
  const file = path.join(areaPaths(project.dir).planDir(PLAN_ID), "nodes", `${OTHER}.json`);
  await fsp.writeFile(file, JSON.stringify({ ...JSON.parse(await fsp.readFile(file, "utf8")), title: "Changed outside" }));
  await row(page, "2 Anreise, No result yet").click();
  await row(page, "1 Übernachtung, No result yet").click();
  for (const { label } of OPTIONS) await expect(radio(page, label)).toBeDisabled();
  await expect(radio(page, "Own answer")).toBeDisabled();
  await expect(radio(page, "Own answer")).toBeChecked();
  await expectOnlyReadable(page, ownAnswer(page), "Im Auto");
  await expect(sendAnswers(page)).toHaveAttribute("aria-disabled", "true");
  await expectNoAxeViolations(page);
});

test.describe("Ramifold ended", () => {
  test.use({ expectedConsoleErrors: [/ERR_INCOMPLETE_CHUNKED_ENCODING/] });

  test("AC-21: after the end of Ramifold nothing can be chosen or sent", async ({ page, project, ramifold }) => {
    await seed(project.dir);
    await openNode(page);
    await ownAnswer(page).fill("Im Auto");
    await expect(sendAnswers(page)).not.toHaveAttribute("aria-disabled");
    await loadFonts(page);
    await ramifold.stop();
    for (const { label } of OPTIONS) await expect(radio(page, label)).toBeDisabled();
    await expect(radio(page, "Own answer")).toBeChecked();
    await expectOnlyReadable(page, ownAnswer(page), "Im Auto");
    await expect(sendAnswers(page)).toHaveAttribute("aria-disabled", "true");
    const requests = recordAnswers(page);
    await sendAnswers(page).click({ force: true });
    expect(requests).toEqual([]);
  });
});

test("AC-30: a question is answered with the keyboard only; then the focus is in the field; axe finds nothing", async ({ page, project }) => {
  await seed(project.dir);
  await openNode(page);
  await expectNoAxeViolations(page);
  await expect(page.getByRole("heading", { name: "Question", level: 3, exact: true })).toBeVisible();
  // The live region of the chat announces only heading and question.
  for (const part of [".questions__options", ".questions__foot"]) await expect(open(page).locator(part)).toHaveAttribute("aria-live", "off");

  await log(page).focus();
  const first = radio(page, "Festes Zeltcamp");
  for (let presses = 0; presses < 10 && !(await first.evaluate((element) => element === document.activeElement)); presses++) await page.keyboard.press("Tab");
  await expect(first).toBeFocused();
  await expect(first).not.toBeChecked();
  await page.keyboard.press("ArrowDown");
  await expect(radio(page, "Eigenes Zelt")).toBeChecked();
  await expectNoAxeViolations(page);
  // "Own answer" is reached like every option, without the focus in its field (#560).
  await page.keyboard.press("ArrowDown");
  await expect(radio(page, "Own answer")).toBeChecked();
  await expect(radio(page, "Own answer")).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(radio(page, "Eigenes Zelt")).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(ownAnswer(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(sendAnswers(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(field(page)).toBeFocused();
  await expect(answered(page)).toBeVisible();
  await expect(ownMessages(page).last()).toContainText("→ Eigenes Zelt");
  await expect(lastMessage(page)).toContainText(ANSWER);
  await expectNoAxeViolations(page);
});

test("after the answer the focus does not move into another node that was opened meanwhile", async ({ page, project }) => {
  await seed(project.dir);
  await openNode(page);
  await radio(page, "Eigenes Zelt").check();
  let answer!: () => void;
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route("**/chat/answers", async (route) => {
    await held;
    await route.fallback();
  });
  await sendAnswers(page).click();
  await row(page, "2 Anreise, No result yet").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 Anreise");
  const accepted = page.waitForResponse("**/chat/answers");
  answer();
  await (await accepted).finished();
  // Two frames: the window has handled the answer.
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect(field(page)).not.toBeFocused();
});

test.describe("four questions (#559)", () => {
  const texts = [QUESTION, "Womit reist ihr an?", "Wann wollt ihr reisen?", "Wie hoch ist das Budget?"];
  // The first two have options with the same titles.
  const FOUR = texts.map((question, index) => ({
    question,
    multiSelect: false,
    options: index < 2 ? OPTIONS : [option(`A${index + 1}`, "Die erste Wahl.", true), option(`B${index + 1}`, "Die zweite Wahl.")],
  }));
  const at = (page: Page, number: number) => card(page, `Question ${number} of 4`);
  const button = (page: Page, name: string) => log(page).getByRole("group", { name: /^Question \d of 4$/ }).getByRole("button", { name, exact: true });
  const choice = (page: Page, number: number, index: number) => at(page, number).getByRole("radio").nth(index);
  /** Chooses in every question from the first one on and ends at the last one. */
  async function chooseAll(page: Page, indexes: number[]) {
    for (const [position, index] of indexes.entries()) {
      await choice(page, position + 1, index).check();
      if (position < indexes.length - 1) await button(page, "Next").click();
    }
  }
  const message = (indexes: number[]) => FOUR.map(({ question, options }, position) => `${question}\n  → ${options[indexes[position]!]!.label}`).join("\n");

  test("AC-01, AC-02, AC-03: Next and Back go through the questions and keep each choice; one message has all answers", async ({ page, project }) => {
    await seed(project.dir, { events: [] });
    await useScenario(project.dir, [reply, { type: "ask", questions: FOUR }]);
    await openNode(page);
    await send(page, "Plane die Reise");
    await expect(at(page, 1)).toBeVisible();
    // The card does not take the focus when it appears.
    await expect(at(page, 1).locator("legend")).not.toBeFocused();
    await expect(at(page, 1)).toContainText("Sending a message below closes these questions.");
    await expect(at(page, 1).getByRole("button")).toHaveText(["Skip", "Next"]);
    await expect(button(page, "Next")).toHaveAttribute("aria-disabled", "true");
    await button(page, "Next").click({ force: true });
    await expect(at(page, 1).getByRole("radiogroup", { name: QUESTION, exact: true })).toBeVisible();

    await choice(page, 1, 1).check();
    await button(page, "Next").click();
    await expect(at(page, 2).getByRole("radiogroup", { name: texts[1], exact: true })).toBeVisible();
    await expect(at(page, 2).getByRole("button")).toHaveText(["Back", "Skip", "Next"]);
    // The same titles as in the first question, but a choice of its own.
    for (const index of [0, 1]) await expect(choice(page, 2, index)).not.toBeChecked();
    await expect(button(page, "Next")).toHaveAttribute("aria-disabled", "true");
    await choice(page, 2, 0).check();
    await button(page, "Back").click();
    await expect(choice(page, 1, 1)).toBeChecked();
    await button(page, "Next").click();
    await expect(choice(page, 2, 0)).toBeChecked();
    await button(page, "Next").click();
    await choice(page, 3, 0).check();
    await button(page, "Next").click();
    await expect(at(page, 4).getByRole("button")).toHaveText(["Back", "Skip", "Send answers"]);
    await expect(button(page, "Send answers")).toHaveAttribute("aria-disabled", "true");
    await choice(page, 4, 0).check();

    // A choice that is changed after "Back" is the one that is sent.
    await button(page, "Back").click();
    await choice(page, 3, 1).check();
    await button(page, "Next").click();
    await expect(choice(page, 4, 0)).toBeChecked();
    const requests = recordAnswers(page);
    await button(page, "Send answers").click();
    await expect(answered(page)).toBeVisible();
    await expect(field(page)).toBeFocused();
    await expect(ownMessages(page)).toHaveCount(2);
    expect(await ownMessages(page).last().innerText()).toContain(message([1, 0, 1, 0]));
    await expect(lastMessage(page)).toContainText(ANSWER);
    expect(requests).toHaveLength(1);
    // The message that asked and the one with the answers.
    expect((await fsp.readdir(recordDir(project.dir))).filter((file) => /^\d+\.json$/.test(file))).toHaveLength(2);
  });

  test("a double click on Next before an answered last question does not send", async ({ page, project }) => {
    await seed(project.dir, { events: exchange(1, FOUR) });
    await openNode(page);
    await chooseAll(page, [0, 0, 0, 0]);
    await button(page, "Back").click();
    const requests = recordAnswers(page);
    await button(page, "Next").dblclick();
    await expect(at(page, 4)).toBeVisible();
    await expect(button(page, "Send answers")).not.toHaveAttribute("aria-disabled");
    expect(requests).toEqual([]);
  });

  const ownText = (page: Page, number: number) => at(page, number).getByRole("textbox", { name: "Your own answer", exact: true });

  test("AC-03, AC-05: own answers and options go together; a blank own answer blocks Next; Back keeps the text", async ({ page, project }) => {
    await seed(project.dir, { events: exchange(1, FOUR) });
    await openNode(page);
    const requests = recordAnswers(page);
    await ownText(page, 1).fill("  ");
    await expect(choice(page, 1, 2)).toBeChecked();
    await expect(button(page, "Next")).toHaveAttribute("aria-disabled", "true");
    await button(page, "Next").click({ force: true });
    await ownText(page, 1).press("Enter");
    await expect(at(page, 1)).toBeVisible();

    await ownText(page, 1).fill("Im Auto");
    await ownText(page, 1).press("Shift+Enter");
    await page.keyboard.type("oder gar nicht");
    await page.keyboard.press("Enter");
    await expect(at(page, 2).locator("legend")).toBeFocused();
    await expect(ownText(page, 2)).toHaveValue("");
    await choice(page, 2, 1).check();
    // Enter in the field does nothing while an option is chosen.
    await ownText(page, 2).press("Enter");
    await expect(at(page, 2)).toBeVisible();
    await button(page, "Back").click();
    await expect(choice(page, 1, 2)).toBeChecked();
    await expect(ownText(page, 1)).toHaveValue("Im Auto\noder gar nicht");
    await button(page, "Next").click();
    await expect(choice(page, 2, 1)).toBeChecked();
    await button(page, "Next").click();

    // Typed, but then an option is chosen: only that is sent, and the text stays.
    await ownText(page, 3).fill("Im Mai");
    await choice(page, 3, 0).check();
    await button(page, "Next").click();
    await button(page, "Back").click();
    await expect(ownText(page, 3)).toHaveValue("Im Mai");
    await button(page, "Next").click();
    await ownText(page, 4).fill("300 €");
    expect(requests).toEqual([]);
    await ownText(page, 4).press("Enter");
    await expect(answered(page)).toBeVisible();
    await expect(field(page)).toBeFocused();
    await expect(ownMessages(page)).toHaveCount(2);
    expect(requests).toHaveLength(1);
    expect(await ownMessages(page).last().innerText()).toContain(
      `${texts[0]}\n  → Own answer: Im Auto\n    oder gar nicht\n${texts[1]}\n  → Eigenes Zelt\n${texts[2]}\n  → A3\n${texts[3]}\n  → Own answer: 300 €`,
    );
  });

  test("holding Enter down goes on by one question and never sends", async ({ page, project }) => {
    await seed(project.dir, { events: exchange(1, FOUR) });
    await openNode(page);
    for (const number of [1, 2, 3]) {
      await ownText(page, number).fill(`Text ${number}`);
      await button(page, "Next").click();
    }
    await ownText(page, 4).fill("Text 4");
    await button(page, "Back").click();
    await button(page, "Back").click();
    const requests = recordAnswers(page);
    await ownText(page, 2).focus();
    // Further `down` calls without `up` are key repeats.
    for (let times = 0; times < 5; times += 1) await page.keyboard.down("Enter");
    await expect(at(page, 3).locator("legend")).toBeFocused();
    // The key is still down when the planner moves on to the last field.
    await button(page, "Next").click();
    await ownText(page, 4).focus();
    await page.keyboard.down("Enter");
    await page.keyboard.up("Enter");
    await expect(ownText(page, 4)).toHaveValue("Text 4");
    await expect(at(page, 4)).toBeVisible();
    expect(requests).toEqual([]);
    await page.keyboard.press("Enter");
    await expect(answered(page)).toBeVisible();
    expect(requests).toHaveLength(1);
  });

  test("AC-30: all questions are answered with the keyboard only; the focus is on the shown question; axe finds nothing", async ({ page, project }) => {
    await seed(project.dir, { events: exchange(1, FOUR) });
    await openNode(page);
    await expectNoAxeViolations(page);
    const question = (number: number) => at(page, number).locator("legend");
    const press = async (...keys: string[]) => {
      for (const key of keys) await page.keyboard.press(key);
    };
    await log(page).focus();
    for (let presses = 0; presses < 10 && !(await choice(page, 1, 0).evaluate((element) => element === document.activeElement)); presses++) await press("Tab");
    await expect(choice(page, 1, 0)).toBeFocused();
    // The field of the own answer is a Tab stop between the options and the actions.
    await press("ArrowDown", "Tab", "Tab", "Tab");
    await expect(button(page, "Next")).toBeFocused();
    await press("Enter");
    await expect(question(2)).toBeFocused();
    await expect(question(2)).toHaveText(texts[1]!);
    await press("Tab", "Space", "Tab", "Tab");
    await expect(button(page, "Back")).toBeFocused();
    await press("Enter");
    await expect(question(1)).toBeFocused();
    await press("Tab");
    await expect(choice(page, 1, 1)).toBeFocused();
    await press("Tab", "Tab", "Tab", "Enter");
    await expect(question(2)).toBeFocused();
    await press("Tab", "Tab", "Tab", "Tab", "Tab", "Enter");
    await expect(question(3)).toBeFocused();
    await press("Tab", "Space", "Tab", "Tab", "Tab", "Tab", "Enter");
    await expect(question(4)).toBeFocused();
    await press("Tab", "Space");
    await expectNoAxeViolations(page);
    await press("Tab", "Tab", "Tab", "Tab");
    await expect(button(page, "Send answers")).toBeFocused();
    await press("Enter");
    await expect(field(page)).toBeFocused();
    await expect(answered(page)).toBeVisible();
    expect(await ownMessages(page).last().innerText()).toContain(message([1, 0, 0, 0]));
  });

  test("a much longer question is in view after Next and Back", async ({ page, project }) => {
    const long = (question: string) => ({
      question: question.padEnd(300, " lang"),
      multiSelect: false,
      options: ["A", "B", "C", "D"].map((label, index) => option(label.padEnd(80, " lang"), "Erklärung ".repeat(20).trim(), index === 0)),
    });
    await page.setViewportSize({ width: 640, height: 500 });
    await seed(project.dir, { events: [...exchange(2, null, LONG), ...exchange(1, [FOUR[0], long("Zwei"), long("Drei"), FOUR[3]])] });
    await page.goto(`/plans/${PLAN_ID}`);
    await page.getByRole("button", { name: "Show plan" }).click();
    await row(page, "1 Übernachtung, No result yet").click();
    const inView = async (number: number) => {
      await expect(at(page, number).locator("legend")).toBeFocused();
      await expect(at(page, number).locator("legend")).toBeInViewport({ ratio: 1 });
    };
    await choice(page, 1, 0).check();
    await button(page, "Next").click();
    await inView(2);
    await choice(page, 2, 3).check();
    await button(page, "Next").click();
    await inView(3);
    await button(page, "Back").click();
    await inView(2);
    await button(page, "Back").click();
    await inView(1);
  });

  test.describe("rejected answers", () => {
    // The browser logs every error answer as a console error.
    test.use({ expectedConsoleErrors: [/status of (409|500)/] });

    test("AC-15: after a failed write the card stays at the last question with all answers", async ({ page, project }) => {
      await seed(project.dir, { events: exchange(1, FOUR) });
      await openNode(page);
      await page.route("**/chat/answers", (route) => route.fulfill({ status: 500, json: { error: { code: "save_failed", details: { cause: "disk_full" } } } }), { times: 1 });
      await chooseAll(page, [1, 0, 1, 1]);
      await button(page, "Send answers").click();
      await expect(page.getByRole("alert").filter({ hasText: "Your change was not saved" })).toBeVisible();
      await expect(choice(page, 4, 1)).toBeChecked();
      await button(page, "Send answers").click();
      await expect(answered(page)).toBeVisible();
      await expect(ownMessages(page)).toHaveCount(2);
      expect(await ownMessages(page).last().innerText()).toContain(message([1, 0, 1, 1]));
    });

    test("AC-21: in a read-only plan Next, Back and Skip do nothing", async ({ page, project }) => {
      await seed(project.dir, { events: exchange(1, FOUR) });
      await openNode(page);
      await chooseAll(page, [0, 0]);
      // The change from outside is found with the next write of this window.
      const file = path.join(areaPaths(project.dir).planDir(PLAN_ID), "nodes", `${OTHER}.json`);
      await fsp.writeFile(file, JSON.stringify({ ...JSON.parse(await fsp.readFile(file, "utf8")), title: "Changed outside" }));
      await send(page, "Hallo");
      for (const name of ["Back", "Skip", "Next"]) {
        await expect(button(page, name)).toHaveAttribute("aria-disabled", "true");
        await button(page, name).click({ force: true });
      }
      await expect(at(page, 2)).toBeVisible();
      await expect(choice(page, 2, 0)).toBeChecked();
    });
  });

  test.describe("Skip (#561)", () => {
    const REASON = "Answer at least one question to send.";
    const skipped = (page: Page, number: number) => at(page, number).getByText("Skipped", { exact: true });
    async function start(page: Page, projectDir: string) {
      await seed(projectDir, { events: exchange(1, FOUR) });
      await openNode(page);
    }

    test("AC-06: a skipped question loses its choice and is Skipped in the message; the text of an own answer stays, but is not sent", async ({ page, project }) => {
      await start(page, project.dir);
      await choice(page, 1, 1).check();
      await button(page, "Skip").click();
      await expect(at(page, 2).locator("legend")).toBeFocused();
      await expect(skipped(page, 2)).toHaveCount(0);
      await ownText(page, 2).fill("Im Auto");
      await button(page, "Skip").click();
      await button(page, "Back").click();
      await expect(skipped(page, 2)).toBeVisible();
      await expect(ownText(page, 2)).toHaveValue("Im Auto");
      await expect(choice(page, 2, 2)).not.toBeChecked();
      await button(page, "Back").click();
      await expect(skipped(page, 1)).toBeVisible();
      await expect(at(page, 1).getByRole("radio", { checked: true })).toHaveCount(0);
      // "Next" goes on from a skipped question, which stays skipped.
      await button(page, "Next").click();
      await button(page, "Next").click();
      await choice(page, 3, 0).check();
      await button(page, "Next").click();
      await button(page, "Skip").click();
      await expect(skipped(page, 4)).toBeVisible();
      await expect(at(page, 4)).not.toContainText(REASON);
      await button(page, "Send answers").click();
      await expect(answered(page)).toBeVisible();
      await expect(ownMessages(page)).toHaveCount(2);
      const text = await ownMessages(page).last().innerText();
      expect(text).toContain(`${texts[0]}\n  → Skipped\n${texts[1]}\n  → Skipped\n${texts[2]}\n  → A3\n${texts[3]}\n  → Skipped`);
      for (const gone of ["Eigenes Zelt", "Im Auto"]) expect(text).not.toContain(gone);
    });

    test("AC-06: with every question skipped Send answers is disabled with the reason; one answer after Back is enough", async ({ page, project }) => {
      await start(page, project.dir);
      for (let number = 1; number <= 3; number += 1) {
        await button(page, "Skip").click();
        await expect(at(page, number + 1)).toBeVisible();
      }
      await expect(at(page, 4).getByText(REASON, { exact: true })).toBeVisible();
      await button(page, "Skip").click();
      await expect(skipped(page, 4)).toBeVisible();
      // A chosen but empty own answer is none either.
      await at(page, 4).getByRole("radio", { name: "Own answer", exact: true }).check();
      await expect(at(page, 4).getByText(REASON, { exact: true })).toBeVisible();
      await button(page, "Skip").click();
      await expect(at(page, 4).getByText(REASON, { exact: true })).toBeVisible();
      await expect(button(page, "Send answers")).toHaveAttribute("aria-disabled", "true");
      await expect(button(page, "Send answers")).toHaveAccessibleDescription(REASON);
      const requests = recordAnswers(page);
      await button(page, "Send answers").click({ force: true });

      await button(page, "Back").click();
      await expect(skipped(page, 3)).toBeVisible();
      await ownText(page, 3).fill("Im Mai");
      await expect(skipped(page, 3)).toHaveCount(0);
      await button(page, "Next").click();
      await expect(skipped(page, 4)).toBeVisible();
      await expect(at(page, 4)).not.toContainText(REASON);
      expect(requests).toEqual([]);
      await button(page, "Send answers").click();
      await expect(answered(page)).toBeVisible();
      expect(requests).toHaveLength(1);
      expect(await ownMessages(page).last().innerText()).toContain(
        `${texts[0]}\n  → Skipped\n${texts[1]}\n  → Skipped\n${texts[2]}\n  → Own answer: Im Mai\n${texts[3]}\n  → Skipped`,
      );
    });

    test("an option chosen after Skip answers the question again", async ({ page, project }) => {
      await start(page, project.dir);
      await chooseAll(page, [0, 0, 0, 1]);
      await button(page, "Skip").click();
      await expect(skipped(page, 4)).toBeVisible();
      await choice(page, 4, 1).check();
      await expect(skipped(page, 4)).toHaveCount(0);
      await button(page, "Send answers").click();
      await expect(answered(page)).toBeVisible();
      expect(await ownMessages(page).last().innerText()).toContain(message([0, 0, 0, 1]));
    });

    test("a double click on Skip skips one question and does not send", async ({ page, project }) => {
      await start(page, project.dir);
      const requests = recordAnswers(page);
      await button(page, "Skip").dblclick();
      await expect(at(page, 2)).toBeVisible();
      await expect(skipped(page, 2)).toHaveCount(0);
      for (const number of [2, 3]) {
        await choice(page, number, 0).check();
        await button(page, "Next").click();
      }
      await choice(page, 4, 0).check();
      await button(page, "Back").click();
      // At the last question the wider "Send answers" may stand where "Skip" was.
      await button(page, "Skip").dblclick();
      await expect(at(page, 4)).toBeVisible();
      await expect(choice(page, 4, 0)).toBeChecked();
      await expect(skipped(page, 4)).toHaveCount(0);
      expect(requests).toEqual([]);
    });

    test("AC-30: Skip works with Enter and Space; the focus is on the shown question, also at the last one; axe finds nothing", async ({ page, project }) => {
      await start(page, project.dir);
      for (const [number, key] of [[1, "Enter"], [2, "Space"], [3, "Enter"], [4, "Space"]] as const) {
        await button(page, "Skip").focus();
        await page.keyboard.press(key);
        await expect(at(page, Math.min(number + 1, 4)).locator("legend")).toBeFocused();
      }
      await expect(at(page, 4).locator("legend")).toHaveAccessibleDescription("Skipped");
      await expect(at(page, 4).getByText(REASON, { exact: true })).toBeVisible();
      await expectNoAxeViolations(page);
      await page.keyboard.press("Tab");
      await page.keyboard.press("Space");
      await expect(skipped(page, 4)).toHaveCount(0);
      await expect(at(page, 4).locator("legend")).toHaveAccessibleDescription("");
    });
  });

  test("closed questions can all be read", async ({ page, project }) => {
    await seed(project.dir, { events: exchange(1, FOUR) });
    await openNode(page);
    await send(page, "Wie warm wird es nachts?");
    const closed = card(page, "Questions closed");
    await closed.getByRole("button", { name: "Show questions" }).click();
    for (const text of texts) await expect(closed.getByText(text, { exact: true })).toBeVisible();
    await expect(closed.getByText("Recommended", { exact: true })).toHaveCount(4);
    await expectNoAxeViolations(page);
  });
});

test.describe("several options (#562)", () => {
  const GEAR = {
    question: "Was nehmt ihr mit?",
    multiSelect: true,
    options: [option("Schlafsack", "Nachts wird es kalt.", true), option("Gaskocher", "Warmes Essen."), option("Stirnlampe", "Es gibt kein Licht.", true)],
  };
  const gear = () => exchange(1, [GEAR]);
  const box = (page: Page, label: string) => log(page).getByRole("checkbox", { name: label });
  const own = (page: Page) => log(page).getByRole("textbox", { name: "Your own answer", exact: true });
  const button = (page: Page, name: string) => log(page).getByRole("button", { name, exact: true });
  const sent = (page: Page) => ownMessages(page).last().innerText();

  test("AC-04: several options and an own answer go together, in the order of the card; every recommendation is marked", async ({ page, project }) => {
    await seed(project.dir, { events: [] });
    await useScenario(project.dir, [reply, { type: "ask", questions: [GEAR] }]);
    await openNode(page);
    await send(page, "Plane die Reise");
    const group = open(page).getByRole("group", { name: GEAR.question, exact: true });
    await expect(group.getByRole("checkbox")).toHaveCount(4);
    await expect(open(page).getByRole("radio")).toHaveCount(0);
    for (const checkbox of await group.getByRole("checkbox").all()) await expect(checkbox).not.toBeChecked();
    await expect(group.getByRole("checkbox").last()).toHaveAccessibleName("Own answer");
    for (const { label, description, recommended } of GEAR.options) {
      await expect(group.getByRole("checkbox", { name: recommended ? `${label} Recommended` : label, exact: true })).toHaveAccessibleDescription(description);
    }
    await expect(group.getByText("Recommended", { exact: true })).toHaveCount(2);
    await expect(sendAnswers(page)).toHaveAttribute("aria-disabled", "true");

    await box(page, "Stirnlampe").check();
    await box(page, "Schlafsack").check();
    await own(page).fill("Karte");
    for (const label of ["Schlafsack", "Stirnlampe", "Own answer"]) await expect(box(page, label)).toBeChecked();
    await expect(box(page, "Gaskocher")).not.toBeChecked();
    await sendAnswers(page).click();
    await expect(answered(page)).toBeVisible();
    await expect(ownMessages(page)).toHaveCount(2);
    expect(await sent(page)).toContain(`${GEAR.question}\n  → Schlafsack\n  → Stirnlampe\n  → Own answer: Karte`);
  });

  test("a blank own answer does not count: alone it blocks Send answers, next to an option only that is sent", async ({ page, project }) => {
    await seed(project.dir, { events: gear() });
    await openNode(page);
    await own(page).fill("  ");
    await expect(box(page, "Own answer")).toBeChecked();
    await expect(sendAnswers(page)).toHaveAttribute("aria-disabled", "true");
    await box(page, "Gaskocher").check();
    await expect(box(page, "Own answer")).toBeChecked();
    // Enter in the empty field sends nothing; the message has the option checked after it.
    await own(page).press("Enter");
    await box(page, "Stirnlampe").check();
    await sendAnswers(page).click();
    await expect(answered(page)).toBeVisible();
    await expect(ownMessages(page)).toHaveCount(2);
    for (const label of ["Gaskocher", "Stirnlampe"]) expect(await sent(page)).toContain(`→ ${label}`);
    expect(await sent(page)).not.toContain("Own answer");
  });

  test("an own answer that is unchecked after typing keeps its text, but is not sent", async ({ page, project }) => {
    await seed(project.dir, { events: gear() });
    await openNode(page);
    await own(page).fill("Karte");
    await box(page, "Own answer").uncheck();
    await expect(own(page)).toHaveValue("Karte");
    await expect(sendAnswers(page)).toHaveAttribute("aria-disabled", "true");
    await box(page, "Gaskocher").check();
    // Enter in the field does nothing while its answer is not chosen; the message has the option checked after it.
    await own(page).press("Enter");
    await box(page, "Stirnlampe").check();
    await sendAnswers(page).click();
    await expect(answered(page)).toBeVisible();
    await expect(ownMessages(page)).toHaveCount(2);
    for (const label of ["Gaskocher", "Stirnlampe"]) expect(await sent(page)).toContain(`→ ${label}`);
    expect(await sent(page)).not.toContain("Own answer");
  });

  test("Skip unchecks every option and the own answer; an option checked afterwards answers the question again (#561)", async ({ page, project }) => {
    await seed(project.dir, { events: exchange(1, [GEAR, { question: QUESTION, multiSelect: false, options: OPTIONS }]) });
    await openNode(page);
    await box(page, "Schlafsack").check();
    await box(page, "Stirnlampe").check();
    await own(page).fill("Karte");
    await button(page, "Skip").click();
    await card(page, "Question 2 of 2").getByRole("radio", { name: "Eigenes Zelt" }).check();
    await button(page, "Back").click();
    await expect(card(page, "Question 1 of 2").getByText("Skipped", { exact: true })).toBeVisible();
    await expect(card(page, "Question 1 of 2").getByRole("checkbox", { checked: true })).toHaveCount(0);
    await expect(own(page)).toHaveValue("Karte");
    await box(page, "Gaskocher").check();
    await expect(card(page, "Question 1 of 2").getByText("Skipped", { exact: true })).toHaveCount(0);
    await button(page, "Next").click();
    await button(page, "Send answers").click();
    await expect(answered(page)).toBeVisible();
    expect(await sent(page)).toContain(`${GEAR.question}\n  → Gaskocher\n${QUESTION}\n  → Eigenes Zelt`);
  });

  test("one and several answers on the same card: Next and Back keep each choice", async ({ page, project }) => {
    await seed(project.dir, { events: exchange(1, [GEAR, { question: QUESTION, multiSelect: false, options: OPTIONS }]) });
    await openNode(page);
    const choice = (label: string) => card(page, "Question 2 of 2").getByRole("radio", { name: label });
    await box(page, "Stirnlampe").check();
    await box(page, "Schlafsack").check();
    await own(page).fill("Karte");
    await button(page, "Next").click();
    await own(page).fill("Im Auto");
    await expect(choice("Own answer")).toBeChecked();
    await choice("Eigenes Zelt").check();
    await expect(choice("Own answer")).not.toBeChecked();
    await button(page, "Back").click();
    for (const label of ["Schlafsack", "Stirnlampe", "Own answer"]) await expect(box(page, label)).toBeChecked();
    await expect(own(page)).toHaveValue("Karte");
    await box(page, "Stirnlampe").uncheck();
    await button(page, "Next").click();
    await expect(choice("Eigenes Zelt")).toBeChecked();
    await expect(own(page)).toHaveValue("Im Auto");
    await button(page, "Send answers").click();
    await expect(answered(page)).toBeVisible();
    await expect(ownMessages(page)).toHaveCount(2);
    expect(await sent(page)).toContain(`${GEAR.question}\n  → Schlafsack\n  → Own answer: Karte\n${QUESTION}\n  → Eigenes Zelt`);
  });

  test("AC-30: options are checked and unchecked with Tab and Space; axe finds nothing", async ({ page, project }) => {
    await seed(project.dir, { events: gear() });
    await openNode(page);
    await expectNoAxeViolations(page);
    await log(page).focus();
    const first = box(page, "Schlafsack");
    for (let presses = 0; presses < 10 && !(await first.evaluate((element) => element === document.activeElement)); presses++) await page.keyboard.press("Tab");
    await expect(first).toBeFocused();
    await page.keyboard.press("Space");
    await expect(first).toBeChecked();
    await expect(sendAnswers(page)).not.toHaveAttribute("aria-disabled");
    await page.keyboard.press("Space");
    await expect(first).not.toBeChecked();
    await expect(sendAnswers(page)).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Space");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(box(page, "Stirnlampe")).toBeFocused();
    await page.keyboard.press("Space");
    await page.keyboard.press("Tab");
    await expect(box(page, "Own answer")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(own(page)).toBeFocused();
    await page.keyboard.type("Karte");
    await expectNoAxeViolations(page);
    await page.keyboard.press("Enter");
    await expect(field(page)).toBeFocused();
    await expect(answered(page)).toBeVisible();
    await expect(ownMessages(page)).toHaveCount(2);
    expect(await sent(page)).toContain(`${GEAR.question}\n  → Schlafsack\n  → Stirnlampe\n  → Own answer: Karte`);
  });

  test("AC-21: in a read-only plan nothing can be checked", async ({ page, project }) => {
    await seed(project.dir, { events: gear() });
    await openNode(page);
    await expect(box(page, "Schlafsack")).toBeEnabled();
    const file = path.join(areaPaths(project.dir).planDir(PLAN_ID), "nodes", `${OTHER}.json`);
    await fsp.writeFile(file, JSON.stringify({ ...JSON.parse(await fsp.readFile(file, "utf8")), title: "Changed outside" }));
    await row(page, "2 Anreise, No result yet").click();
    await row(page, "1 Übernachtung, No result yet").click();
    for (const label of ["Schlafsack", "Gaskocher", "Stirnlampe", "Own answer"]) await expect(box(page, label)).toBeDisabled();
    await expectOnlyReadable(page, own(page), "");
    await expect(sendAnswers(page)).toHaveAttribute("aria-disabled", "true");
  });
});

/** An answer that waits for `release` before the AI asks its question. */
const heldAsk = (projectDir: string) => [{ ...reply, parts: 2, holdAfter: 1, releaseFile: path.join(projectDir, "release") }, ask];
const release = (projectDir: string) => fsp.writeFile(path.join(projectDir, "release"), "");

test("AC-31: the question appears while the planner types: the focus stays, and at the end of the chat the whole card is in view", async ({ page, project }) => {
  await seed(project.dir, { events: exchange(1, null, LONG) });
  await useScenario(project.dir, heldAsk(project.dir));
  await openNode(page);
  await send(page, "Plane die Reise");
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  await field(page).pressSequentially("And then");
  await release(project.dir);
  await expect(open(page)).toBeVisible();
  await expect(field(page)).toBeFocused();
  await page.keyboard.type(" more");
  await expectMessage(field(page), "And then more");
  await expect(open(page)).toBeInViewport({ ratio: 1 });
});

test("the question appears while the planner reads further up: the position stays", async ({ page, project }) => {
  await seed(project.dir, { events: exchange(1, null, LONG) });
  await useScenario(project.dir, heldAsk(project.dir));
  await openNode(page);
  await send(page, "Plane die Reise");
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  const scroller = page.locator(".workspace__chat-scroll");
  await scroller.hover();
  await page.mouse.wheel(0, -1500);
  await expect.poll(() => scroller.evaluate((element) => element.scrollHeight - element.scrollTop - element.clientHeight)).toBeGreaterThan(1000);
  const before = await scroller.evaluate((element) => element.scrollTop);
  await release(project.dir);
  await expect(open(page)).toBeAttached();
  await expect(open(page)).not.toBeInViewport();
  expect(await scroller.evaluate((element) => element.scrollTop)).toBe(before);
});

test("AC-27: special characters stand in card and message as they are", async ({ page, project }) => {
  const question = "*Wer* & <b>wo</b>? # mail@x.org [a](http://x.org)";
  await seed(project.dir, { events: asked(question, [option("<i>@README.md</i> **b** &amp;", "# d *e* `f`", true), option("Nein", "g")]) });
  await openNode(page);
  await expect(open(page).getByText(question, { exact: true })).toBeVisible();
  await expect(open(page).getByText("# d *e* `f`", { exact: true })).toBeVisible();
  await open(page).getByRole("radio").first().check();
  await sendAnswers(page).click();
  await expect(answered(page)).toBeVisible();
  expect(await ownMessages(page).last().innerText()).toContain(`${question}\n  → <i>@README.md</i> **b** &amp;`);
  await expect(ownMessages(page).last().locator("a, b, strong, em")).toHaveCount(0);
});

test("AC-05 (#560): typing chooses Own answer; spaces alone are no answer; Enter sends, Shift+Enter adds a line", async ({ page, project }) => {
  await seed(project.dir);
  await openNode(page);
  const requests = recordAnswers(page);
  await radio(page, "Eigenes Zelt").check();
  await ownAnswer(page).focus();
  await expect(radio(page, "Eigenes Zelt")).toBeChecked();
  // An empty field sends nothing, also not the chosen option.
  await page.keyboard.press("Enter");
  await expect(ownAnswer(page)).toHaveValue("");

  await page.keyboard.type("  ");
  await expect(radio(page, "Own answer")).toBeChecked();
  await expect(radio(page, "Eigenes Zelt")).not.toBeChecked();
  await expect(sendAnswers(page)).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Enter");
  await expect(ownAnswer(page)).toHaveValue("  ");

  await page.keyboard.type("Im Auto");
  await expect(sendAnswers(page)).not.toHaveAttribute("aria-disabled");
  // The Enter that ends an IME composition; Safari reports only the key code 229.
  for (const ime of [{ isComposing: true }, { keyCode: 229 }]) await ownAnswer(page).dispatchEvent("keydown", { key: "Enter", ...ime });
  // If one of them had sent, the message would lack this line.
  await page.keyboard.press("Shift+Enter");
  await page.keyboard.type("oder gar nicht");
  await expect(ownAnswer(page)).toHaveValue("  Im Auto\noder gar nicht");
  await expectNoAxeViolations(page);
  await page.keyboard.press("Enter");
  await expect(answered(page)).toBeVisible();
  await expect(field(page)).toBeFocused();
  expect(requests).toHaveLength(1);
  expect(await ownMessages(page).last().innerText()).toContain(`${QUESTION}\n  → Own answer: Im Auto\n    oder gar nicht`);
});

test("an option chosen after typing is sent alone, and the typed text stays in the field (#560)", async ({ page, project }) => {
  await seed(project.dir);
  await openNode(page);
  const requests = recordAnswers(page);
  await ownAnswer(page).fill("Im Auto");
  await radio(page, "Eigenes Zelt").check();
  await expect(ownAnswer(page)).toHaveValue("Im Auto");
  // Enter in the field sends only the own answer, and that is not chosen.
  await ownAnswer(page).press("Enter");
  // If Enter had sent, the message would name the first option.
  await radio(page, "Festes Zeltcamp").check();
  await sendAnswers(page).click();
  await expect(answered(page)).toBeVisible();
  expect(requests).toHaveLength(1);
  expect(await ownMessages(page).last().innerText()).toContain(`${QUESTION}\n  → Festes Zeltcamp`);
  await expect(ownMessages(page).last()).not.toContainText("Im Auto");
});

test("AC-27 (#560): special characters of an own answer stand in the message as they are", async ({ page, project }) => {
  await seed(project.dir);
  await openNode(page);
  const text = "→ *Wer* & <b>wo</b>? # mail@x.org [a](http://x.org) &amp;";
  await ownAnswer(page).fill(text);
  await sendAnswers(page).click();
  await expect(answered(page)).toBeVisible();
  expect(await ownMessages(page).last().innerText()).toContain(`${QUESTION}\n  → Own answer: ${text}`);
  await expect(ownMessages(page).last().locator("a, b, strong, em")).toHaveCount(0);
});

test("long texts wrap in a narrow window", async ({ page, project }) => {
  await page.setViewportSize({ width: 640, height: 700 });
  await seed(project.dir, { events: asked("q".repeat(300), [option("l".repeat(80), "d".repeat(200), true), option("Nein", "g")]) });
  await page.goto(`/plans/${PLAN_ID}`);
  await page.getByRole("button", { name: "Show plan" }).click();
  await row(page, "1 Übernachtung, No result yet").click();
  await expect(open(page)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  const overflow = await page.locator(".workspace__chat-scroll").evaluate((element) => element.scrollWidth - element.clientWidth);
  expect(overflow).toBe(0);
});

test.describe("started answers (#563)", () => {
  const MIXED = [
    { question: QUESTION, multiSelect: false, options: OPTIONS },
    { question: "Was nehmt ihr mit?", multiSelect: true, options: [option("Schlafsack", "Nachts wird es kalt.", true), option("Gaskocher", "Warmes Essen."), option("Stirnlampe", "Es gibt kein Licht.")] },
    { question: "Wann wollt ihr reisen?", multiSelect: false, options: [option("März", "Noch mild.", true), option("Mai", "Schon heiß.")] },
    { question: "Wie hoch ist das Budget?", multiSelect: false, options: [option("300 €", "Knapp.", true), option("600 €", "Bequem.")] },
  ];
  const at = (page: Page, number: number) => card(page, `Question ${number} of 4`);
  const choice = (page: Page, number: number, name: string) => at(page, number).getByLabel(name, { exact: true });
  const own = (page: Page, number: number) => at(page, number).getByRole("textbox", { name: "Your own answer", exact: true });
  const button = (page: Page, name: string) => log(page).getByRole("button", { name, exact: true });
  const SENT = `${QUESTION}\n  → Eigenes Zelt\nWas nehmt ihr mit?\n  → Schlafsack\n  → Own answer: Karte\n    Kompass\nWann wollt ihr reisen?\n  → Skipped\nWie hoch ist das Budget?\n  → 600 €`;
  /** An option, several with an own answer, "Skip", and a typed answer that is not chosen. */
  async function start(page: Page) {
    await at(page, 1).getByRole("radio", { name: "Eigenes Zelt" }).check();
    await button(page, "Next").click();
    await at(page, 2).getByRole("checkbox", { name: "Schlafsack" }).check();
    await own(page, 2).fill("Karte\nKompass");
    await button(page, "Next").click();
    await button(page, "Skip").click();
    await own(page, 4).fill("Mal sehen");
    await at(page, 4).getByRole("radio", { name: "600 €" }).check();
  }
  async function expectStarted(page: Page) {
    await expect(at(page, 4).getByRole("radio", { name: "600 €" })).toBeChecked();
    await expect(own(page, 4)).toHaveValue("Mal sehen");
    await button(page, "Back").click();
    await expect(at(page, 3).getByText("Skipped", { exact: true })).toBeVisible();
    await button(page, "Back").click();
    await expect(at(page, 2).getByRole("checkbox", { name: "Schlafsack" })).toBeChecked();
    await expect(at(page, 2).getByRole("checkbox", { name: "Gaskocher" })).not.toBeChecked();
    await expect(choice(page, 2, "Own answer")).toBeChecked();
    await expect(own(page, 2)).toHaveValue("Karte\nKompass");
    await button(page, "Back").click();
    await expect(at(page, 1).getByRole("radio", { name: "Eigenes Zelt" })).toBeChecked();
    for (let times = 0; times < 3; times += 1) await button(page, "Next").click();
  }
  async function goTo(page: Page, name: "1 Übernachtung" | "2 Anreise") {
    await row(page, `${name}, No result yet`).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
  }
  /** Whether the window asks before unloading, without unloading it. */
  const asks = (page: Page) => page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true })));
  /** Holds every load of the node until the returned function is called. */
  async function holdNode(page: Page) {
    let load!: () => void;
    const held = new Promise<void>((resolve) => (load = resolve));
    await page.route(`**/nodes/${NODE}`, async (route) => {
      await held;
      await route.fallback();
    });
    return load;
  }

  test("AC-14: after another node and after the project list every input is still there and is sent", async ({ page, project }) => {
    await seed(project.dir, { events: exchange(1, MIXED) });
    await openNode(page);
    await start(page);
    await goTo(page, "2 Anreise");
    await goTo(page, "1 Übernachtung");
    await expect(at(page, 4)).toBeVisible();
    await expect(at(page, 4).locator(":focus")).toHaveCount(0);
    await expectStarted(page);

    await page.getByRole("banner").getByRole("link", { name: "Projects" }).click();
    await page.getByRole("link", { name: "Wüstenreise" }).click();
    await goTo(page, "1 Übernachtung");
    await expectStarted(page);

    const requests = recordAnswers(page);
    await button(page, "Send answers").click();
    await expect(answered(page)).toBeVisible();
    expect(await ownMessages(page).last().innerText()).toContain(SENT);
    expect(requests).toHaveLength(1);
    expect(await asks(page)).toBe(false);
  });

  test("the browser asks before a reload only while an answer is started; after the reload it is gone", async ({ page, project }) => {
    await seed(project.dir, { events: exchange(1, MIXED) });
    await openNode(page);
    const dialogs: string[] = [];
    page.on("dialog", (dialog) => {
      dialogs.push(dialog.type());
      void dialog.accept();
    });
    await own(page, 1).fill("Im Auto");
    await page.reload();
    await expect.poll(() => dialogs).toEqual(["beforeunload"]);
    await goTo(page, "1 Übernachtung");
    await expect(own(page, 1)).toHaveValue("");
    await page.reload();
    await goTo(page, "1 Übernachtung");
    expect(dialogs).toEqual(["beforeunload"]);

    // A chosen option and a skipped question are inputs too.
    await at(page, 1).getByRole("radio", { name: "Eigenes Zelt" }).check();
    await button(page, "Next").click();
    expect(await asks(page)).toBe(true);
    await button(page, "Skip").click();
    expect(await asks(page)).toBe(true);
  });

  test("an unchecked option is no input", async ({ page, project }) => {
    await seed(project.dir, { events: exchange(1, [MIXED[1]]) });
    await openNode(page);
    const box = open(page).getByRole("checkbox", { name: "Gaskocher" });
    await box.check();
    expect(await asks(page)).toBe(true);
    await box.uncheck();
    expect(await asks(page)).toBe(false);
  });

  test("from 202 until the chat is loaded anew the card shows what was sent and takes no input", async ({ page, project }) => {
    await seed(project.dir, { events: exchange(1, MIXED) });
    await openNode(page);
    await start(page);
    const load = await holdNode(page);
    await button(page, "Send answers").click();
    await expect(field(page)).toBeFocused();
    expect(await asks(page)).toBe(false);
    await at(page, 4).getByRole("radio", { name: "300 €" }).click();
    await own(page, 4).pressSequentially("x");
    await button(page, "Skip").click();
    await button(page, "Back").click();
    await expect(at(page, 4).getByRole("radio", { name: "600 €" })).toBeChecked();
    await expect(own(page, 4)).toHaveValue("Mal sehen");
    expect(await asks(page)).toBe(false);
    load();
    await expect(answered(page)).toBeVisible();
    expect(await asks(page)).toBe(false);
  });

  test("answers sent after the data notice and answers given up for a message are no inputs any more", async ({ page, project }) => {
    await seed(project.dir, { consent: false });
    await openNode(page);
    await ownAnswer(page).fill("Im Auto");
    await sendAnswers(page).click();
    expect(await asks(page)).toBe(true);
    await page.getByRole("dialog").getByRole("checkbox").check();
    await page.getByRole("dialog").getByRole("button", { name: "Continue" }).click();
    await expect(answered(page)).toBeVisible();
    expect(await asks(page)).toBe(false);

    await useScenario(project.dir, [reply, ask]);
    await expect(lastMessage(page)).toContainText(ANSWER);
    await send(page, "Frag noch einmal");
    await expect(open(page)).toBeVisible();
    // The new card takes nothing over from the answered one.
    await expect(ownAnswer(page)).toHaveValue("");
    await expect(open(page).getByRole("radio", { checked: true })).toHaveCount(0);
    await ownAnswer(page).fill("Im Zelt");
    expect(await asks(page)).toBe(true);
    await send(page, "Egal");
    await expect(card(page, "Questions closed")).toBeVisible();
    expect(await asks(page)).toBe(false);
  });

  test("the cards of two nodes keep their own inputs", async ({ page, project }) => {
    await seed(project.dir);
    await openNode(page);
    await ownAnswer(page).fill("Im Auto");
    await goTo(page, "2 Anreise");
    await useScenario(project.dir, [reply, ask]);
    await send(page, "Frag mich");
    await expect(open(page)).toBeVisible();
    await expect(ownAnswer(page)).toHaveValue("");
    await radio(page, "Eigenes Zelt").check();
    await goTo(page, "1 Übernachtung");
    await expect(ownAnswer(page)).toHaveValue("Im Auto");
    await sendAnswers(page).click();
    await expect(answered(page)).toBeVisible();
    await goTo(page, "2 Anreise");
    await expect(radio(page, "Eigenes Zelt")).toBeChecked();
    await expect(ownAnswer(page)).toHaveValue("");
  });

  const NO_LONGER_OPEN = "These questions are no longer open.";
  const NOT_SENT = "Your answers were not sent:";
  /** A second window in which the node is open. */
  async function otherWindow(browser: Browser, baseURL: string | undefined) {
    const other = await (await browser.newContext({ baseURL })).newPage();
    await openNode(other);
    return other;
  }
  /** Another window answers the single question; its follow-up answer is complete. */
  async function answerElsewhere(browser: Browser, baseURL: string | undefined) {
    const other = await otherWindow(browser, baseURL);
    await radio(other, "Festes Zeltcamp").check();
    await sendAnswers(other).click();
    await expect(answered(other)).toBeVisible();
    await expect(lastMessage(other)).toContainText(ANSWER);
    await other.context().close();
  }

  test.describe("questions answered or closed elsewhere", () => {
    // The browser logs every error answer as a console error.
    test.use({ expectedConsoleErrors: [/status of (409|500)/] });

    test("AC-18: the rejected card says that the questions are no longer open and shows every typed answer as it is, until the node is left", async ({ page, project, browser, baseURL }) => {
      await seed(project.dir, { events: exchange(1, MIXED) });
      await openNode(page);
      await start(page);
      const text = "*Karte* <b>und</b>\n  Kompass &amp; #1";
      await button(page, "Back").click();
      await button(page, "Back").click();
      await own(page, 2).fill(text);
      await button(page, "Next").click();
      await button(page, "Next").click();
      const other = await otherWindow(browser, baseURL);
      await start(other);
      await button(other, "Send answers").click();
      await expect(answered(other)).toBeVisible();
      await expect(lastMessage(other)).toContainText(ANSWER);
      await other.context().close();

      await button(page, "Send answers").click();
      await expect(answered(page).getByText(NO_LONGER_OPEN, { exact: true })).toBeFocused();
      await expect(answered(page).getByText(NOT_SENT, { exact: true })).toBeVisible();
      await expect(answered(page).getByRole("term")).toHaveText([MIXED[1]!.question, MIXED[3]!.question]);
      // Typed, but not chosen: shown too.
      expect(await answered(page).getByRole("definition").allInnerTexts()).toEqual([text, "Mal sehen"]);
      await answered(page).getByRole("definition").first().selectText();
      expect(await page.evaluate(() => getSelection()!.toString())).toBe(text);
      expect(await asks(page)).toBe(false);
      await expect(ownMessages(page)).toHaveCount(2);
      await expectNoAxeViolations(page);

      await goTo(page, "2 Anreise");
      await goTo(page, "1 Übernachtung");
      await expect(answered(page)).toBeVisible();
      await expect(page.getByText(NO_LONGER_OPEN)).toHaveCount(0);
      await expect(page.getByText("Mal sehen")).toHaveCount(0);
    });

    test("AC-18: the same after a message in the other window has closed the question", async ({ page, project, browser, baseURL }) => {
      await seed(project.dir);
      await openNode(page);
      await ownAnswer(page).fill("Im Auto");
      const other = await otherWindow(browser, baseURL);
      await send(other, "Egal");
      await expect(card(other, "Questions closed")).toBeVisible();
      await expect(lastMessage(other)).toContainText(ANSWER);
      await other.context().close();
      await ownAnswer(page).press("Enter");
      const closed = card(page, "Questions closed");
      await expect(closed.getByText(NO_LONGER_OPEN, { exact: true })).toBeFocused();
      await expect(closed.getByRole("definition")).toHaveText("Im Auto");
      await expect(closed.getByRole("button", { name: "Show questions" })).toBeVisible();
      await expectNoAxeViolations(page);
    });

    test("with only an option chosen there is the message without a text", async ({ page, project, browser, baseURL }) => {
      await seed(project.dir);
      await openNode(page);
      await radio(page, "Eigenes Zelt").check();
      await answerElsewhere(browser, baseURL);
      await sendAnswers(page).click();
      await expect(answered(page).getByText(NO_LONGER_OPEN, { exact: true })).toBeVisible();
      await expect(page.getByText(NOT_SENT)).toHaveCount(0);
    });

    test("answered elsewhere while the planner is in another node: back there, message and typed answer stand there without the focus", async ({ page, project, browser, baseURL }) => {
      await seed(project.dir);
      await openNode(page);
      await ownAnswer(page).fill("Im Auto");
      await goTo(page, "2 Anreise");
      // The long answer after it must not hide the message at the end of the chat.
      await useScenario(project.dir, [{ ...reply, text: `${LONG}\n\n${ANSWER}` }]);
      await answerElsewhere(browser, baseURL);
      await goTo(page, "1 Übernachtung");
      const message = answered(page).getByText(NO_LONGER_OPEN, { exact: true });
      await expect(message).toBeInViewport();
      await expect(answered(page).getByRole("definition")).toBeInViewport();
      await expect(message).not.toBeFocused();
      await expect(answered(page).getByRole("definition")).toHaveText("Im Auto");
      expect(await asks(page)).toBe(false);
    });

    test("after an error before anything was saved the typed answer is not lost when another window answers", async ({ page, project, browser, baseURL }) => {
      await seed(project.dir);
      await openNode(page);
      await page.route("**/chat/answers", (route) => route.fulfill({ status: 500, json: { error: { code: "internal_error" } } }));
      await ownAnswer(page).fill("Im Auto");
      const loaded = page.waitForResponse(`**/nodes/${NODE}`);
      await sendAnswers(page).click();
      await (await loaded).finished();
      await expect(ownAnswer(page)).toHaveValue("Im Auto");
      await goTo(page, "2 Anreise");
      await answerElsewhere(browser, baseURL);
      await goTo(page, "1 Übernachtung");
      await expect(answered(page).getByText(NO_LONGER_OPEN, { exact: true })).toBeVisible();
      await expect(answered(page).getByRole("definition")).toHaveText("Im Auto");
    });

    test("own answers never show the message, also if Ramifold reports a failed write after it has saved them", async ({ page, project }) => {
      await seed(project.dir);
      await openNode(page);
      await page.route("**/chat/answers", async (route) => {
        await route.fetch();
        await route.fulfill({ status: 500, json: { error: { code: "save_failed", details: { cause: "disk_full" } } } });
      });
      await ownAnswer(page).fill("Im Auto");
      await sendAnswers(page).click();
      await expect(answered(page)).toBeVisible();
      await expect(ownMessages(page).last()).toContainText("→ Own answer: Im Auto");
      await expect(page.getByText(NO_LONGER_OPEN)).toHaveCount(0);
      expect(await asks(page)).toBe(false);
    });
  });

  test("own answers never show the message, also if the planner is back before the answer of Ramifold", async ({ page, project }) => {
    await seed(project.dir);
    await openNode(page);
    let answer!: () => void;
    const held = new Promise<void>((resolve) => (answer = resolve));
    let wasSaved!: () => void;
    const saved = new Promise<void>((resolve) => (wasSaved = resolve));
    await page.route("**/chat/answers", async (route) => {
      const response = await route.fetch();
      wasSaved();
      await held;
      await route.fulfill({ response });
    });
    await ownAnswer(page).fill("Im Auto");
    await sendAnswers(page).click();
    await saved;
    // While they are on the way, the card shows what was sent.
    await radio(page, "Eigenes Zelt").click();
    await ownAnswer(page).pressSequentially("x");
    await expect(radio(page, "Own answer")).toBeChecked();
    await expect(ownAnswer(page)).toHaveValue("Im Auto");
    await goTo(page, "2 Anreise");
    await goTo(page, "1 Übernachtung");
    await expect(answered(page)).toBeVisible();
    const accepted = page.waitForResponse("**/chat/answers");
    answer();
    await (await accepted).finished();
    await expect.poll(() => asks(page)).toBe(false);
    await expect(page.getByText(NO_LONGER_OPEN)).toHaveCount(0);
  });
});
