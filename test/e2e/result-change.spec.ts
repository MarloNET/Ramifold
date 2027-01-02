import fsp from "node:fs/promises";
import path from "node:path";
import type { Browser, Page, Request } from "@playwright/test";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan, type SeedPlan } from "../../tools/seed/seed-scenarios";
import { startRamifold } from "../helpers/ramifold-process";
import { expect, expectNoAxeViolations, loadFonts, ramifoldTest } from "./fixtures";

// The AI proposes a change of the result and the planner applies or discards it in the chat (#547): before and after
// below the answer, "Apply" and "Discard", the states of a proposal, and why "Apply" is not available.
// docs/superpowers/specs/2027-01-01-ki-aendert-auf-zuruf-design.md 3.2, 3.5, 3.6, 4; AC-01 to AC-03, AC-05, AC-30, AC-31.

const scenarioFile = (projectDir: string) => path.join(projectDir, "scenario.json");
const init = { type: "init" };
const ANSWER = "I proposed a section about the costs.";
const reply = { type: "reply", text: ANSWER, parts: 1, partMs: 10 };
const useScenario = (projectDir: string, ...actions: unknown[]) =>
  fsp.writeFile(scenarioFile(projectDir), JSON.stringify({ requests: [], default: { actions: [init, ...actions] } }));

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    await useScenario(project.dir, reply);
    await use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) });
  },
});

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RKP1";
const ROOT = "01JDQ7Z8M3A6Y2W4X5V7T9RKA0";
const NODE = "01JDQ7Z8M3A6Y2W4X5V7T9RKA1";
const OTHER = "01JDQ7Z8M3A6Y2W4X5V7T9RKA2";
const V1 = "01JDQ7Z8M3A6Y2W4X5V7T9RKV1";
const AT = "2026-12-30T09:00:00.000Z";
const BEFORE = ["## Model", "", "We need German texts.", "", "## Choice", "", "- bge-m3 as a candidate", "- runs on our server"].join("\n");
const AFTER = BEFORE.replace("bge-m3 as a candidate", "bge-m3, hosted by us") + "\n\nCosts: about 40 € a month";

/** The chat lines of question and answer `n` whose answer proposes `content` on the version `base`. */
function proposal(n: number, content: string, base: string | null = V1): Record<string, unknown>[] {
  const id = (kind: string) => `01JDQ7Z8M3A6Y2W4X5V7T9RK${kind}${n}`;
  return [
    { t: "planner_message", id: id("Q"), text: `Question ${n}`, at: AT },
    { t: "ai_start", id: id("M"), replyTo: id("Q"), sessionRebuilt: false, at: AT },
    { t: "ai_text", id: id("M"), text: `Answer ${n}` },
    { t: "ai_end", id: id("M"), status: "complete", at: AT },
    { t: "result_change", id: id("X"), answerId: id("M"), mode: "review", baseVersionId: base, content, at: AT },
  ];
}

type Saved = { content: string; status: "concept" | "fixed" } | null;
async function seed(projectFolder: string, options: { saved?: Saved; events?: Record<string, unknown>[] } = {}) {
  const { saved = { content: BEFORE, status: "concept" }, events = [] } = options;
  await writeSeedArea(projectFolder);
  const plan: SeedPlan = {
    planId: PLAN_ID,
    createdAt: AT,
    nodes: [
      { id: ROOT, parentId: null, title: "RAG", position: "a0" },
      { id: NODE, parentId: ROOT, title: "Embedding", position: "a0" },
      { id: OTHER, parentId: ROOT, title: "Chunking", position: "a1" },
    ],
    results: saved === null ? [] : [{ id: V1, nodeId: NODE, ...saved, createdAt: AT }],
    chats: events.length === 0 ? [] : [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9RKC1", nodeId: NODE, createdAt: AT, events }],
  };
  await writeSeedPlan(projectFolder, plan);
  const { local, consentJson } = areaPaths(projectFolder);
  await fsp.mkdir(local, { recursive: true });
  await fsp.writeFile(consentJson, JSON.stringify({ confirmedAt: AT, noticeVersion: 1 }));
}

const row = (page: Page, name: string) => page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name, exact: true });
const resultSection = (page: Page) => page.getByRole("region", { name: "Result" });
const card = (page: Page, heading: string) => page.getByRole("log").getByRole("group", { name: heading, exact: true });
const proposed = (page: Page) => card(page, "Proposed change to result");
const button = (page: Page, name: string) => page.getByRole("log").getByRole("button", { name, exact: true });
const apply = (page: Page) => button(page, "Apply");
const discard = (page: Page) => button(page, "Discard");
const OUTDATED = "The result has changed since. Ask the AI again.";
/** Sign and text of the visible lines of the change. */
const lines = (page: Page) =>
  page.locator(".result-change__line").evaluateAll((elements) =>
    elements.map((line) => `${line.querySelector(".result-change__sign")!.textContent}${line.querySelector(".result-change__text")!.textContent}`),
  );

async function openNode(page: Page, status = "Concept", baseUrl = "") {
  await page.goto(`${baseUrl}/plans/${PLAN_ID}`);
  await row(page, `1 Embedding, ${status}`).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("1 Embedding");
}

async function send(page: Page, text: string) {
  await page.getByRole("textbox", { name: "Message" }).fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}

/** Every request of the page to this node from now on, as "<method> <path after the node>". */
function recordNodeRequests(page: Page): string[] {
  const requests: string[] = [];
  page.on("request", (request: Request) => {
    const [, rest] = new URL(request.url()).pathname.split(`/nodes/${NODE}`);
    if (rest !== undefined) requests.push(`${request.method()} ${rest}`);
  });
  return requests;
}

async function expectUnavailable(page: Page, name: "Apply" | "Discard", reason: string) {
  await expect(button(page, name)).toHaveAttribute("aria-disabled", "true");
  await expect(button(page, name)).toHaveAccessibleDescription(reason);
  await expect(page.getByRole("log").getByText(reason, { exact: true })).toBeVisible();
}
async function expectAvailable(page: Page, name: "Apply" | "Discard") {
  await expect(button(page, name)).not.toHaveAttribute("aria-disabled");
  await expect(button(page, name)).toHaveAccessibleDescription("");
}

/** A second window of the same Ramifold that shows the node. */
async function secondWindow(browser: Browser, baseURL: string): Promise<Page> {
  const page = await (await browser.newContext({ baseURL })).newPage();
  await openNode(page);
  return page;
}

test("AC-01, AC-02: the answer shows before and after, the result stays; Apply saves the proposal as concept without loading anything anew", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await useScenario(
    project.dir,
    {
      type: "propose",
      edits: [
        { oldText: "bge-m3 as a candidate", newText: "bge-m3, hosted by us" },
        { oldText: "- runs on our server", newText: "- runs on our server\n\nCosts: about 40 € a month" },
      ],
    },
    reply,
  );
  await openNode(page);
  await send(page, "Add the costs.");
  await expect(proposed(page)).toBeVisible();
  await expect(page.locator(".chat-message").last()).toContainText(ANSWER);
  // At the end of the chat, so the new card is in view.
  await expect(apply(page)).toBeInViewport();
  expect(await lines(page)).toEqual([
    "\u00a0",
    "\u00a0## Choice",
    "\u00a0",
    "−- bge-m3 as a candidate",
    "+- bge-m3, hosted by us",
    "\u00a0- runs on our server",
    "+",
    "+Costs: about 40 € a month",
  ]);
  await expect(proposed(page).locator('[data-kind="removed"] mark')).toHaveText(["as", "a", "candidate"]);
  await expect(proposed(page).locator(".result-change__counts")).toContainText("+3 −1");
  await expect(resultSection(page)).toContainText("bge-m3 as a candidate");
  await expect(resultSection(page)).not.toContainText("Costs");

  const requests = recordNodeRequests(page);
  await apply(page).click();
  await expect(card(page, "Applied as concept")).toBeVisible();
  await expect(card(page, "Applied as concept")).toBeFocused();
  await expect(apply(page)).toHaveCount(0);
  await expect(discard(page)).toHaveCount(0);
  await expect(resultSection(page)).toContainText("bge-m3, hosted by us");
  await expect(resultSection(page)).toContainText("Costs: about 40 € a month");
  await expect(row(page, "1 Embedding, Concept")).toBeVisible();
  // The change stays readable.
  expect(await lines(page)).toContain("+Costs: about 40 € a month");
  expect(requests).toEqual([expect.stringMatching(/^POST \/result-changes\/[0-9A-Z]{26}\/apply$/)]);
});

test("AC-03: Discard leaves the result as it is; the proposal stays as Discarded, also after a restart of Ramifold", async ({ page, project, ramifold }) => {
  await seed(project.dir, { events: proposal(1, AFTER) });
  await openNode(page);
  await discard(page).click();
  await expect(card(page, "Discarded")).toBeVisible();
  await expect(card(page, "Discarded")).toBeFocused();
  await expect(resultSection(page)).not.toContainText("Costs");
  await expect(apply(page)).toHaveCount(0);

  await page.goto("about:blank");
  await ramifold.stop();
  const restarted = await startRamifold({ folder: project.dir });
  try {
    await openNode(page, "Concept", restarted.url);
    await expect(card(page, "Discarded")).toBeVisible();
    expect(await lines(page)).toContain("+Costs: about 40 € a month");
    await expect(resultSection(page)).not.toContainText("Costs");
  } finally {
    await page.goto("about:blank");
    await restarted.stop();
  }
});

test("AC-05: without a result there are only added lines, and Apply makes the first concept", async ({ page, project }) => {
  await seed(project.dir, { saved: null, events: proposal(1, "## Choice\n\n<b>bge-m3</b>", null) });
  await openNode(page, "No result yet");
  expect(await lines(page)).toEqual(["+## Choice", "+", "+<b>bge-m3</b>"]);
  await expect(proposed(page).locator(".result-change__counts")).toContainText("+3 −0");
  await apply(page).click();
  await expect(card(page, "Applied as concept")).toBeVisible();
  await expect(row(page, "1 Embedding, Concept")).toBeVisible();
  await expect(resultSection(page)).toContainText("<b>bge-m3</b>");
});

test("only the newest proposal is open; an older one shows its lines with Show changes", async ({ page, project }) => {
  await seed(project.dir, { events: [...proposal(1, `${BEFORE}\nold idea`), ...proposal(2, AFTER)] });
  await openNode(page);
  const older = card(page, "Replaced by a newer change");
  await expect(older).toBeVisible();
  await expect(older.locator(".result-change__line")).toHaveCount(0);
  await expect(proposed(page).getByRole("button", { name: "Show changes" })).toHaveCount(0);
  await expect(older.getByRole("button", { name: "Apply" })).toHaveCount(0);

  const show = older.getByRole("button", { name: "Show changes" });
  await expect(show).toHaveAttribute("aria-expanded", "false");
  await show.click();
  await expect(show).toHaveAttribute("aria-expanded", "true");
  await expect(older.locator('[data-kind="added"]')).toHaveText(/old idea/);

  // Lines far from every change.
  const unchanged = older.getByRole("button", { name: "5 unchanged lines" });
  await expect(older).not.toContainText("We need German texts.");
  await unchanged.click();
  await expect(older).toContainText("We need German texts.");
  await expect(unchanged).toBeFocused();
  await show.click();
  await expect(older.locator(".result-change__line")).toHaveCount(0);
});

test("an outdated proposal says so and can only be discarded", async ({ page, project }) => {
  await seed(project.dir, { saved: { content: "Something else", status: "concept" }, events: proposal(1, AFTER, null) });
  await openNode(page);
  await expect(proposed(page)).toContainText(OUTDATED);
  await expect(apply(page)).toHaveCount(0);
  await discard(page).click();
  await expect(card(page, "Discarded")).toBeFocused();
  await expect(card(page, "Discarded")).not.toContainText(OUTDATED);
});

test("a proposal whose text before is unknown shows only the new text", async ({ page, project }) => {
  await seed(project.dir, { events: proposal(1, AFTER, "01JDQ7Z8M3A6Y2W4X5V7T9RKV9") });
  await openNode(page);
  await expect(proposed(page)).toContainText("Costs: about 40 € a month");
  await expect(proposed(page).locator(".result-change__line, .result-change__counts")).toHaveCount(0);
});

test("saving an own text makes the open proposal outdated at once", async ({ page, project }) => {
  await seed(project.dir, { events: proposal(1, AFTER) });
  await openNode(page);
  await expectAvailable(page, "Apply");
  await resultSection(page).getByRole("button", { name: "Edit result" }).click();
  await page.getByRole("textbox", { name: "Result (Markdown)" }).fill("My own text");
  await page.getByRole("button", { name: "Save as concept" }).click();
  await expect(proposed(page)).toContainText(OUTDATED);
  await expect(apply(page)).toHaveCount(0);
});

test("Apply is not available for a fixed plan, Discard is", async ({ page, project }) => {
  await seed(project.dir, { saved: { content: BEFORE, status: "fixed" }, events: proposal(1, AFTER) });
  await openNode(page, "Fixed plan");
  await expectUnavailable(page, "Apply", "Not available: the saved result is a fixed plan");
  const requests = recordNodeRequests(page);
  await apply(page).click({ force: true });
  expect(requests).toEqual([]);
  await expectAvailable(page, "Discard");
  await discard(page).click();
  await expect(card(page, "Discarded")).toBeVisible();
});

test("Apply is not available while this window has an unsaved edit, also while it is closed", async ({ page, project }) => {
  await seed(project.dir, { events: proposal(1, AFTER) });
  await openNode(page);
  await resultSection(page).getByRole("button", { name: "Edit result" }).click();
  await page.getByRole("textbox", { name: "Result (Markdown)" }).fill("My own text");
  await page.keyboard.press("Escape");
  await expectUnavailable(page, "Apply", "Not available: you have unsaved changes to this result");
  await expectAvailable(page, "Discard");
  await resultSection(page).getByRole("button", { name: "Discard draft" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Discard draft" }).click();
  await expectAvailable(page, "Apply");
});

test.describe("rejected requests", () => {
  // The browser logs every error answer as a console error.
  test.use({ expectedConsoleErrors: [/status of (409|500)/] });

  test("Apply is not available while another window edits the result, also if this window learns it only from Apply", async ({
    page,
    project,
    browser,
    baseURL,
  }) => {
    await seed(project.dir, { events: proposal(1, AFTER) });
    await openNode(page);
    const other = await secondWindow(browser, baseURL!);
    await resultSection(other).getByRole("button", { name: "Edit result" }).click();
    await expect(other.getByRole("textbox", { name: "Result (Markdown)" })).toBeVisible();

    await apply(page).click();
    await expectUnavailable(page, "Apply", "Not available: this result is being edited in another window");
    await expect(apply(page)).toBeFocused();
    await expectAvailable(page, "Discard");
    await expect(resultSection(page)).not.toContainText("Costs");
    await other.context().close();
  });

  test("409: the node loads anew and the chat shows the proposal as it is now", async ({ page, project, browser, baseURL }) => {
    await seed(project.dir, { events: proposal(1, AFTER) });
    await openNode(page);
    const other = await secondWindow(browser, baseURL!);
    await apply(other).click();
    await expect(card(other, "Applied as concept")).toBeVisible();
    await other.context().close();

    await discard(page).click();
    await expect(card(page, "Applied as concept")).toBeFocused();
    await expect(resultSection(page)).toContainText("Costs: about 40 € a month");
  });

  test("a failed write shows MSG-002 and the proposal stays open; the next attempt works", async ({ page, project }) => {
    await seed(project.dir, { events: proposal(1, AFTER) });
    await openNode(page);
    await page.route("**/apply", (route) =>
      route.fulfill({ status: 500, json: { error: { code: "save_failed", message: "", details: { cause: "disk_full" } } } }), { times: 1 });
    await apply(page).click();
    const failure = page.getByRole("alert").filter({ hasText: "Your change was not saved. Cause: The disk is full." });
    await expect(failure).toBeVisible();
    await apply(page).click();
    await expect(card(page, "Applied as concept")).toBeVisible();
    await expect(failure).toHaveCount(0);
  });
});

test("Apply is not available while a summary of the node runs", async ({ page, project }) => {
  await seed(project.dir, { events: proposal(1, AFTER) });
  await useScenario(project.dir, { type: "hang" });
  await openNode(page);
  await resultSection(page).getByRole("button", { name: "Summarize with AI" }).click();
  await expectUnavailable(page, "Apply", "Not available: a summary is running for this node");
  await expectAvailable(page, "Discard");
  await resultSection(page).getByRole("button", { name: "Stop" }).click();
  await expectAvailable(page, "Apply");
});

test("AC-30: added and removed are signs and words, everything works with the keyboard, axe finds nothing", async ({ page, project }) => {
  await seed(project.dir, { events: [...proposal(1, `${BEFORE}\nold idea`), ...proposal(2, AFTER)] });
  await openNode(page);
  await expect(proposed(page)).toBeVisible();
  const added = proposed(page).locator('[data-kind="added"]').first();
  const removed = proposed(page).locator('[data-kind="removed"]');
  await expect(added.locator(".result-change__sign")).toHaveText("+");
  await expect(added.locator(".visually-hidden")).toHaveText("added");
  await expect(removed.locator(".result-change__sign")).toHaveText("−");
  await expect(removed.locator(".visually-hidden")).toHaveText("removed");
  // The live region of the chat announces only the heading.
  for (const part of [".result-change__counts", ".result-change__body"]) {
    await expect(proposed(page).locator(part)).toHaveAttribute("aria-live", "off");
  }
  await expect(page.getByRole("heading", { name: "Proposed change to result", level: 3 })).toBeVisible();
  await expectNoAxeViolations(page);

  const show = button(page, "Show changes");
  await show.focus();
  await page.keyboard.press("Enter");
  await expect(show).toHaveAttribute("aria-expanded", "true");
  await show.press("Space");
  await expect(show).toHaveAttribute("aria-expanded", "false");
  // From there to "Discard" and "Apply" with Tab only.
  const focused = page.locator(":focus");
  for (let presses = 0; presses < 10 && (await focused.textContent()) !== "Discard"; presses++) await page.keyboard.press("Tab");
  await expect(discard(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(apply(page)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(card(page, "Applied as concept")).toBeFocused();
  await expectNoAxeViolations(page);
});

test("AC-31: in a read-only plan Apply and Discard are not available", async ({ page, project }) => {
  await seed(project.dir, { events: proposal(1, AFTER) });
  await openNode(page);
  await expectAvailable(page, "Apply");
  const file = path.join(areaPaths(project.dir).planDir(PLAN_ID), "nodes", `${OTHER}.json`);
  await fsp.writeFile(file, JSON.stringify({ ...JSON.parse(await fsp.readFile(file, "utf8")), title: "Changed outside" }));
  await row(page, "2 Chunking, No result yet").click();
  await row(page, "1 Embedding, Concept").click();
  for (const name of ["Apply", "Discard"] as const) {
    await expectUnavailable(page, name, "Not available: this project is read-only until you restart Ramifold");
  }
  await expectNoAxeViolations(page);
});

test.describe("Ramifold ended", () => {
  test.use({ expectedConsoleErrors: [/ERR_INCOMPLETE_CHUNKED_ENCODING/] });

  test("AC-31: after the end of Ramifold Apply and Discard are not available", async ({ page, project, ramifold }) => {
    await seed(project.dir, { events: proposal(1, AFTER) });
    await openNode(page);
    await expectAvailable(page, "Apply");
    await loadFonts(page);
    await ramifold.stop();
    for (const name of ["Apply", "Discard"] as const) {
      await expectUnavailable(page, name, "Not available: Ramifold is no longer running");
    }
    const requests = recordNodeRequests(page);
    await apply(page).click({ force: true });
    await discard(page).click({ force: true });
    expect(requests).toEqual([]);
  });
});

test("long lines wrap in a narrow window", async ({ page, project }) => {
  await page.setViewportSize({ width: 640, height: 700 });
  await seed(project.dir, { events: proposal(1, `${BEFORE}\n${"verylongword".repeat(40)}`) });
  await page.goto(`/plans/${PLAN_ID}`);
  await page.getByRole("button", { name: "Show plan" }).click();
  await row(page, "1 Embedding, Concept").click();
  await expect(proposed(page)).toBeVisible();
  const overflow = await page.locator(".workspace__chat-scroll").evaluate((element) => element.scrollWidth - element.clientWidth);
  expect(overflow).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
