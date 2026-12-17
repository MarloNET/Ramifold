import fsp from "node:fs/promises";
import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, expectNoAxeViolations, nodeAction, ramifoldTest, suggestionsDialog } from "./fixtures";

// F-BAN-01 (task #373, story #372): the end banners of this window's previous AI request of a node (MSG-007, MSG-009,
// MSG-015, MSG-016) go when a new one is sent, immediately before the POST and not only with its `202`; open suggestions
// and card inputs stay until the `202`. TechSpec 2.6 "Ende-Banner der vorigen eigenen Anfrage", 2.9 "Lebensdauer".
// DER-372-01, DER-372-02.

/** The shipped scenarios of fake-claude as data, written into the scenario file the instance reads per run. */
const { fakeScenarios } = (await import(path.resolve("tools/fake-claude/scenarios.mjs"))) as { fakeScenarios: Record<string, unknown> };
const scenarioFile = (projectDir: string) => path.join(projectDir, "scenario.json");
/**
 * Switches the scenario of the simulated Claude Code; it applies from the next run on. Replaces the file at once, because
 * the version check at the start of Ramifold may read it at the same time.
 */
async function useScenario(projectDir: string, name: string) {
  const next = `${scenarioFile(projectDir)}.next`;
  await fsp.writeFile(next, JSON.stringify(fakeScenarios[name]));
  await fsp.rename(next, scenarioFile(projectDir));
}

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RKP1";
const ROOT = "01JDQ7Z8M3A6Y2W4X5V7T9RKA0";

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    await writeSeedArea(project.dir);
    await writeSeedPlan(project.dir, {
      planId: PLAN_ID,
      createdAt: "2026-11-03T10:00:00.000Z",
      nodes: [
        { id: ROOT, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
        { id: "01JDQ7Z8M3A6Y2W4X5V7T9RKA1", parentId: ROOT, title: "Datenquellen", position: "a0" },
        { id: "01JDQ7Z8M3A6Y2W4X5V7T9RKA2", parentId: ROOT, title: "Retrieval", position: "a1" },
      ],
    });
    await fsp.mkdir(path.join(project.dir, ".ramifold", "local"), { recursive: true });
    await fsp.writeFile(
      path.join(project.dir, ".ramifold", "local", "consent.json"),
      JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
    );
    await useScenario(project.dir, "demo");
    await use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) });
  },
});

const button = (view: Page | Locator, name: string) => view.getByRole("button", { name, exact: true });
const sendAgain = (page: Page) => button(page, "Send again").click();
const suggest = (page: Page) => button(page, "Suggest sub-items").click();
const summarize = (page: Page) => button(page, "Summarize with AI").click();
/** UI-003 stays inert behind the dialog, with the same action and banner. */
const summarizeInDialog = (page: Page) => button(page.getByRole("dialog"), "Summarize with AI").click();
const send = async (page: Page) => {
  await page.getByRole("textbox", { name: "Message" }).fill("Welche Modelle kommen in Frage?");
  await button(page, "Send").click();
};

const MSG_003 = "AI request running in 1 Datenquellen. Your message was not sent.";
const MSG_007 = "The AI answer is incomplete. Cause: The usage limit of the AI provider was reached.";
const MSG_009 = "The AI returned no usable suggestions. The plan is unchanged. Try again.";
const MSG_015 = "The plan is unchanged. Try again.";
const MSG_016 = "Your draft and the saved result are unchanged. Try again.";

async function openNode(page: Page, name: string) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${PLAN_ID}`);
  await consent;
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: `${name}, No result yet`, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
}

/** The only error or warning banner is the one with `text`. */
async function expectOnlyAlert(view: Page | Locator, text: string) {
  await expect(view.getByRole("alert")).toHaveCount(1);
  await expect(view.getByRole("alert")).toContainText(text);
}

/** Holds every POST to `endpoint` before it reaches Ramifold; `arrived` resolves with the first one, `release` lets them through. */
async function holdPost(page: Page, endpoint: string) {
  const arrived = page.waitForRequest((request) => request.url().endsWith(endpoint));
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(`**${endpoint}`, async (route) => {
    await released;
    await route.fallback();
  });
  return { arrived, release };
}

async function attachScreenshot(page: Page, name: string) {
  await test.info().attach(`${name}@1280.png`, { body: await page.screenshot(), contentType: "image/png" });
}

for (const { title, first, before, scenario, again, endpoint, after, editor } of [
  { title: "MSG-007, Send again", first: send, before: MSG_007, scenario: "usage_limit", again: sendAgain, endpoint: "/chat/resend", after: MSG_007 },
  { title: "MSG-007, Send", first: send, before: MSG_007, scenario: "usage_limit", again: send, endpoint: "/chat/messages", after: MSG_007 },
  { title: "MSG-009, Suggest sub-items", first: suggest, before: MSG_009, scenario: "suggest_empty", again: suggest, endpoint: "/suggestions/request", after: MSG_009 },
  { title: "MSG-015, Summarize with AI", first: suggest, before: MSG_015, scenario: "usage_limit", again: summarize, endpoint: "/summary/request", after: MSG_016 },
  { title: "MSG-016, Summarize with AI", first: summarize, before: MSG_016, scenario: "usage_limit", again: summarize, endpoint: "/summary/request", after: MSG_016 },
  { title: "MSG-016, Summarize with AI in UI-004 (edit mode)", first: summarizeInDialog, before: MSG_016, scenario: "usage_limit", again: summarizeInDialog, endpoint: "/summary/request", after: MSG_016, editor: "Edit result" },
  { title: "MSG-016, Summarize with AI in UI-004 (read mode)", first: summarizeInDialog, before: MSG_016, scenario: "usage_limit", again: summarizeInDialog, endpoint: "/summary/request", after: MSG_016, editor: "Open result in large view" },
]) {
  test(`F-BAN-01 DER-372-01, DER-372-02 (${editor ? "UI-004" : "UI-003"}.error, loading): ${title} — the banner goes before the 202; the failed end of the new request shows its own`, async ({
    page,
    project,
  }) => {
    await useScenario(project.dir, scenario);
    await openNode(page, "2 Retrieval");
    if (editor) await button(page, editor).click();
    const view = editor ? page.getByRole("dialog") : page;
    await first(page);
    await expectOnlyAlert(view, before);

    const post = await holdPost(page, endpoint);
    await again(page);
    await post.arrived;
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, `${editor ? "UI-004" : "UI-003"}.submitting-${title.replace(/\W+/g, "-")}`);

    post.release();
    await expectOnlyAlert(view, after);
  });
}

test("F-BAN-01 DER-372-02 (UI-005.default): open suggestions and card inputs stay until the 202 of the new request, MSG-007 goes before", async ({
  page,
  project,
}) => {
  await openNode(page, "2 Retrieval");
  await suggest(page);
  const firstTitle = suggestionsDialog(page).getByRole("group").first().getByRole("textbox", { name: "Title (required)" });
  await firstTitle.fill("Changed title");
  await page.keyboard.press("Escape");
  await useScenario(project.dir, "usage_limit");
  await send(page);
  await expectOnlyAlert(page, MSG_007);

  const post = await holdPost(page, "/suggestions/request");
  await suggest(page);
  await post.arrived;
  await expect(page.getByRole("alert")).toHaveCount(0);
  await button(page, "Show suggestions (3)").click();
  await expect(firstTitle).toHaveValue("Changed title");
  await page.keyboard.press("Escape");

  post.release();
  await expect(button(page, "Show suggestions (3)")).toHaveCount(0);
  await expectOnlyAlert(page, MSG_015);
});

test.describe("failed POST of Send again", () => {
  test.use({ expectedConsoleErrors: [/status of (404|409|500)/] });

  for (const { status, error, text } of [
    { status: 500, error: { code: "save_failed", details: { cause: "disk_full" } }, text: "Your change was not saved. Cause: The disk is full." },
    { status: 409, error: { code: "ai_request_running", details: { nodeNumber: "1", nodeTitle: "Datenquellen" } }, text: MSG_003 },
    { status: 404, error: { code: "node_not_found", details: {} }, text: "This node no longer exists." },
  ]) {
    test(`F-BAN-01 DER-372-02 (UI-003.error): ${error.code} shows its banner instead of MSG-007; the next attempt removes it`, async ({ page, project }) => {
      await useScenario(project.dir, "usage_limit");
      await openNode(page, "2 Retrieval");
      await send(page);
      await expectOnlyAlert(page, MSG_007);

      await page.route("**/chat/resend", (route) => route.fulfill({ status, json: { error: { message: "x", ...error } } }), { times: 1 });
      await sendAgain(page);
      await expectOnlyAlert(page, text);
      await expectNoAxeViolations(page);
      if (status === 404) return;

      const post = await holdPost(page, "/chat/resend");
      await sendAgain(page);
      await post.arrived;
      await expect(page.getByRole("alert")).toHaveCount(0);
      post.release();
      await expectOnlyAlert(page, MSG_007);
    });
  }
});

test("F-BAN-01 DER-372-01 (UI-003.disabled): while an AI request of another node runs, Send again shows MSG-003, sends nothing and MSG-007 stays", async ({
  page,
  context,
  project,
}) => {
  await useScenario(project.dir, "usage_limit");
  await openNode(page, "2 Retrieval");
  await send(page);
  await expectOnlyAlert(page, MSG_007);

  await useScenario(project.dir, "slow_60s");
  const other = await context.newPage();
  await openNode(other, "1 Datenquellen");
  await send(other);
  await expect(button(page, "Send")).toHaveAttribute("aria-disabled", "true");
  await expect(button(page, "Suggest sub-items")).toHaveAttribute("aria-disabled", "true");

  let resends = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/chat/resend")) resends++;
  });
  await sendAgain(page);
  await expect(page.getByRole("alert").filter({ hasText: MSG_003 })).toBeVisible();
  await expect(page.getByRole("alert").filter({ hasText: MSG_007 })).toBeVisible();
  expect(resends).toBe(0);
});

test.describe("read-only", () => {
  test.use({ expectedConsoleErrors: [/status of 409/] });

  test("F-BAN-01 DER-372-01 (UI-003.read-only): once the plan is read-only, Send again sends nothing and MSG-007 stays", async ({ page, project }) => {
    await useScenario(project.dir, "usage_limit");
    await openNode(page, "2 Retrieval");
    await send(page);
    await expectOnlyAlert(page, MSG_007);

    await page.route("**/move", (route) => route.fulfill({ status: 409, json: { error: { code: "plan_read_only", message: "x", details: {} } } }));
    await (await nodeAction(page, "Move up")).click();
    await expect(page.getByRole("alert").filter({ hasText: "was changed outside Ramifold" })).toBeVisible();

    let resends = 0;
    page.on("request", (request) => {
      if (request.url().endsWith("/chat/resend")) resends++;
    });
    // Send again is aria-disabled when read-only (bug #492); Playwright waits for enabled, so the click is forced.
    await expect(button(page, "Send again")).toHaveAttribute("aria-disabled", "true");
    await button(page, "Send again").click({ force: true });
    await expect(page.getByRole("alert").filter({ hasText: MSG_007 })).toBeVisible();
    expect(resends).toBe(0);
  });
});
