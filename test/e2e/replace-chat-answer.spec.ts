import fsp from "node:fs/promises";
import path from "node:path";
import type { Browser, Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, expectNoAxeViolations, nodeAction, ramifoldTest } from "./fixtures";

// UI-010 "Replace with the chat answer?" and the discard of the confirmed AI draft (task #346, story #345; TechSpec 2.17
// steps 2, 3 and 5, 2.5 "Sperre holen nach Zweck", 6 F-ADO-04, F-ADO-05, F-ADO-06, F-LAY-10 (c)). AC-REQ-075-07 to -11,
// AC-REQ-073-11, DER-345-01 to -03. Two browser contexts are two windows of the same instance. AI drafts come from the
// simulated Claude Code: a window starts the summary and leaves the node before it ends, so that no window takes the lock.

const scenarioFile = (projectDir: string) => path.join(projectDir, "scenario.json");
const releaseFile = (projectDir: string) => path.join(projectDir, "release");

/** The summary delivers `text` and holds after its only part until the release file exists. */
const writeScenario = (projectDir: string, text: string) =>
  fsp.writeFile(
    scenarioFile(projectDir),
    JSON.stringify({
      requests: [],
      default: { actions: [{ type: "init" }, { type: "reply", parts: 1, partMs: 100, text, holdAfter: 1, releaseFile: releaseFile(projectDir) }] },
    }),
  );

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    await writeScenario(project.dir, "unused");
    await use({ RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) });
  },
});

// The times of the chat are shown in Europe/Berlin: 09:31Z is 10:31. The browser logs every `409` of the lock requests.
test.use({ timezoneId: "Europe/Berlin", viewport: { width: 1440, height: 900 }, expectedConsoleErrors: [/status of 409/] });

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RZP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RZA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RZA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RZA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RZA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RZA4",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9RZA6",
};
const SAVED = "## Auswahl\nbge-m3 als Kandidat";
const OWN_EDIT = "## Auswahl\nbge-m3 oder e5-large";
const AI_DRAFT = "## Auswahl\nbge-m3, selbst gehostet";
const ANSWER = "## Kosten\nSelbst gehostet ca. 40 € im Monat";
const ANSWER_SHOWN = "Selbst gehostet ca. 40 € im Monat";
const HYBRID = "Hybrid-Suche";
const RERANK = "Reranking mit Cross-Encoder";
const UI_010_TEXT =
  "2.2 Embedding-Modell has unsaved changes or an unsaved AI draft. If you continue, the chat answer replaces them in the editor. Nothing is saved yet.";
const MSG_017 = "This draft was discarded in another window. The node was reloaded. Your text stays here so you can copy it.";
const id = (n: number) => `01JDQ7Z8M3A6Y2W4X5V7T9RZ${n}`;

function exchange(n: number, question: string, answer: string, at: string): Record<string, unknown>[] {
  const [q, a] = [id(n), id(n + 1)];
  return [
    { t: "planner_message", id: q, text: question, at },
    { t: "ai_start", id: a, replyTo: q, sessionRebuilt: false, at },
    { t: "ai_text", id: a, text: answer },
    { t: "ai_end", id: a, status: "complete", at },
  ];
}

/** Starting situation of story #345: 2.2 with the saved concept and the answer of 10:31; 2 with "Hybrid-Suche" and the answer about reranking. */
async function seed(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: RAG.planId,
    createdAt: "2026-12-01T08:00:00.000Z",
    nodes: [
      { id: RAG.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: RAG.n1, parentId: RAG.root, title: "Datenquellen", position: "a0" },
      { id: RAG.n2, parentId: RAG.root, title: "Retrieval", position: "a1" },
      { id: RAG.n21, parentId: RAG.n2, title: "Chunking", position: "a0" },
      { id: RAG.n22, parentId: RAG.n2, title: "Embedding-Modell", position: "a1" },
      { id: RAG.n3, parentId: RAG.root, title: "Evaluation", position: "a2" },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RZV1", nodeId: RAG.n22, status: "concept", content: SAVED, createdAt: "2026-12-14T08:00:00.000Z" },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RZV2", nodeId: RAG.n2, status: "concept", content: HYBRID, createdAt: "2026-12-14T08:00:00.000Z" },
    ],
    chats: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RZC1", nodeId: RAG.n22, createdAt: "2026-12-14T08:00:00.000Z", events: exchange(10, "Was kostet der Betrieb?", ANSWER, "2026-12-14T09:31:00.000Z") },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RZC2", nodeId: RAG.n2, createdAt: "2026-12-14T08:00:00.000Z", events: exchange(20, "Wie ranken wir?", RERANK, "2026-12-14T09:20:00.000Z") },
    ],
  });
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(path.join(projectFolder, ".ramifold", "local", "consent.json"), JSON.stringify({ confirmedAt: "2026-12-01T09:00:00.000Z", noticeVersion: 1 }));
}

/** A second window in its own browser context, with the same network rule as the fixture (only the instance). */
async function secondWindow(browser: Browser, baseURL: string): Promise<Page> {
  const context = await browser.newContext({ baseURL, timezoneId: "Europe/Berlin", viewport: { width: 1440, height: 900 } });
  await context.route("**/*", (route) => (new URL(route.request().url()).hostname === "127.0.0.1" ? route.fallback() : route.abort()));
  return context.newPage();
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const field = (page: Page) => page.getByRole("textbox", { name: "Result (Markdown)" });
const chatMessage = (page: Page, text: string) => page.getByRole("log").locator(".chat-message").filter({ hasText: text });
const useInResult = (page: Page, text: string) => chatMessage(page, text).getByRole("button", { name: "Use in result" });
const question = (page: Page) => page.getByRole("alertdialog", { name: "Replace the unsaved changes?" });
const keep = (page: Page) => question(page).getByRole("button", { name: "Keep my changes" });
const replace = (page: Page) => question(page).getByRole("button", { name: "Replace with chat answer" });
const aiDraftNotice = (page: Page) => page.getByText("There is an unsaved AI draft for this node.", { exact: true });
const draftHint = (page: Page) => page.getByRole("button", { name: "Continue editing" });
const draftGoneBanner = (page: Page) => page.locator(".banner-strip").getByRole("status").filter({ hasText: MSG_017 });
const versionFiles = (projectFolder: string, nodeId: string) => fsp.readdir(path.join(projectFolder, ".ramifold", "plans", RAG.planId, "results", nodeId));
const lockRequests = (page: Page) => {
  const bodies: unknown[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/result-lock")) bodies.push(request.postDataJSON());
  });
  return bodies;
};

async function openNode(page: Page, row: RegExp, heading: string) {
  if (!page.url().includes(`/plans/${RAG.planId}`)) await page.goto(`/plans/${RAG.planId}`);
  await tree(page).getByRole("row", { name: row }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
}
const open22 = (page: Page) => openNode(page, /^2\.2 Embedding-Modell,/, "2.2 Embedding-Modell");
const open2 = (page: Page) => openNode(page, /^2 Retrieval,/, "2 Retrieval");
const open3 = (page: Page) => openNode(page, /^3 Evaluation,/, "3 Evaluation");

/** Opens the menu at the answer and chooses the entry. */
async function adopt(page: Page, answer: string, entry: "Append as section" | "Replace result") {
  await useInResult(page, answer).click();
  await page.getByRole("menu", { name: "Use in result" }).getByRole("menuitem", { name: entry }).click();
}

/** UI-010 open with its wording and the focus on the safe choice. */
async function expectQuestion(page: Page) {
  await expect(question(page)).toBeVisible();
  await expect(question(page)).toContainText(UI_010_TEXT);
  await expect(keep(page)).toBeFocused();
}

/** The simulated Claude Code delivers the AI draft `text` for the node of `openIt`; `page` leaves the node meanwhile. */
async function aiDraft(page: Page, projectFolder: string, text: string, openIt: (page: Page) => Promise<void>) {
  await writeScenario(projectFolder, text);
  await fsp.rm(releaseFile(projectFolder), { force: true });
  await openIt(page);
  await page.getByRole("button", { name: "Summarize with AI" }).click();
  const replaceDraft = page.getByRole("alertdialog", { name: "Replace the unsaved draft?" });
  // A second summary over an existing AI draft asks first (UI-010, variant summary).
  if (await replaceDraft.isVisible().catch(() => false)) await replaceDraft.getByRole("button", { name: "Summarize and replace" }).click();
  await open3(page);
  // The summary runs (every "Summarize with AI" is disabled) until the release file exists.
  const summarize = page.getByRole("button", { name: "Summarize with AI" });
  await expect(summarize).toHaveAttribute("aria-disabled", "true");
  await fsp.writeFile(releaseFile(projectFolder), "");
  await expect(summarize).not.toHaveAttribute("aria-disabled", "true");
  await openIt(page);
  await expect(aiDraftNotice(page)).toBeVisible();
}

async function screenshot(page: Page, state: string) {
  const name = `${state}@${page.viewportSize()!.width}.png`;
  await test.info().attach(name, { body: await page.screenshot({ path: test.info().outputPath(name) }), contentType: "image/png" });
}

/** An own result edit of 2.2 with `text`, kept by "Close" (UI-004 closed, "Draft in this window" in UI-003). */
async function ownEdit(page: Page, text: string) {
  await open22(page);
  await page.getByRole("button", { name: "Edit result" }).click();
  await field(page).fill(text);
  await page.getByRole("button", { name: "Close", exact: true }).last().click();
  await expect(field(page)).toHaveCount(0);
  await expect(draftHint(page)).toBeVisible();
}

test.beforeEach(async ({ project }) => seed(project.dir));

test("F-ADO-04 (AC-REQ-075-08, AC-REQ-075-09, DER-345-01): Replace result over an own edit asks with UI-010; Keep and Esc change nothing, the confirmation gives exactly the answer", async ({
  page,
  project,
}) => {
  await ownEdit(page, OWN_EDIT);
  const bodies = lockRequests(page);

  // DER-345-01: UI-010 after the lock (200), without a further request; focus on Keep my changes.
  await adopt(page, ANSWER_SHOWN, "Replace result");
  await expectQuestion(page);
  await expect(question(page).locator('[data-icon="warning"]')).toHaveCount(1);
  await expect(question(page).getByRole("button")).toHaveText(["Keep my changes", "Replace with chat answer"]);
  await expectNoAxeViolations(page, "UI-010 Replace with the chat answer?");
  await screenshot(page, "UI-010.adopt");
  await keep(page).click();
  await expect(question(page)).toHaveCount(0);
  await expect(useInResult(page, ANSWER_SHOWN)).toBeFocused();
  expect(bodies).toEqual([{ purpose: "adopt", discardAiDraftId: null }]);
  // AC-REQ-075-08: the edit is unchanged.
  await draftHint(page).click();
  await expect(field(page)).toHaveValue(OWN_EDIT);
  await page.getByRole("button", { name: "Close", exact: true }).last().click();

  // Esc: the same as Keep my changes.
  await adopt(page, ANSWER_SHOWN, "Replace result");
  await expectQuestion(page);
  await page.keyboard.press("Escape");
  await expect(question(page)).toHaveCount(0);
  await expect(useInResult(page, ANSWER_SHOWN)).toBeFocused();
  await expect(field(page)).toHaveCount(0);

  // AC-REQ-075-09: confirmed: exactly the answer; the saved concept stays.
  await adopt(page, ANSWER_SHOWN, "Replace result");
  await expectQuestion(page);
  await replace(page).click();
  await expect(question(page)).toHaveCount(0);
  await expect(field(page)).toHaveValue(ANSWER);
  await expect(field(page)).toBeFocused();
  await expect(page.getByText("Started from the message of 10:31", { exact: true })).toBeVisible();
  expect(bodies).toHaveLength(3);
  const files = await versionFiles(project.dir, RAG.n22);
  expect(files).toHaveLength(1);
  expect(JSON.parse(await fsp.readFile(path.join(project.dir, ".ramifold", "plans", RAG.planId, "results", RAG.n22, files[0]!), "utf8"))).toMatchObject({ content: SAVED });
  await expectNoAxeViolations(page);
});

test("F-ADO-04 first part (AC-REQ-075-07): Append as section to an own edit adds the answer without UI-010", async ({ page }) => {
  await ownEdit(page, OWN_EDIT);
  await adopt(page, ANSWER_SHOWN, "Append as section");
  await expect(field(page)).toHaveValue(`${OWN_EDIT}\n\n${ANSWER}`);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expectNoAxeViolations(page);
});

test("F-ADO-05 (AC-REQ-075-10, AC-REQ-075-11, DER-345-03): an unedited AI draft asks after the server's answer; Keep leaves it, the confirmation discards it and starts from the saved result", async ({
  page,
  project,
}) => {
  await aiDraft(page, project.dir, AI_DRAFT, open22);
  const bodies = lockRequests(page);

  // AC-REQ-075-10: rejected: the AI draft stays, no result edit.
  await adopt(page, ANSWER_SHOWN, "Append as section");
  await expectQuestion(page);
  await expectNoAxeViolations(page, "UI-010 after 409 replace_confirmation_required");
  await keep(page).click();
  await expect(question(page)).toHaveCount(0);
  expect(bodies).toEqual([{ purpose: "adopt", discardAiDraftId: null }]);
  await expect(aiDraftNotice(page)).toBeVisible();
  await expect(draftHint(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Review AI draft" }).click();
  await expect(field(page)).toHaveValue(AI_DRAFT);
  await page.getByRole("button", { name: "Close", exact: true }).last().click();
  await expect(field(page)).toHaveCount(0);

  // AC-REQ-075-11: confirmed: saved result, one empty line, the answer; the AI draft is gone after reopening.
  bodies.length = 0;
  await adopt(page, ANSWER_SHOWN, "Append as section");
  await expectQuestion(page);
  await replace(page).click();
  await expect(field(page)).toHaveValue(`${SAVED}\n\n${ANSWER}`);
  expect(bodies).toHaveLength(2);
  expect(bodies[1]).toEqual({ purpose: "adopt", discardAiDraftId: expect.any(String) });
  await page.getByRole("button", { name: "Close", exact: true }).last().click();
  // DER-345-03: the node was loaded anew: no notice of the AI draft.
  await expect(aiDraftNotice(page)).toHaveCount(0);
  await open3(page);
  await open22(page);
  await expect(aiDraftNotice(page)).toHaveCount(0);
  await expect(draftHint(page)).toBeVisible();
  expect(await versionFiles(project.dir, RAG.n22)).toHaveLength(1);
});

test("F-ADO-05 (AC-REQ-073-11): the AI draft edited in A is discarded by the confirmation; B shows it no more after reopening, only read with MSG-011", async ({
  page,
  project,
  browser,
  baseURL,
}) => {
  const b = await secondWindow(browser, baseURL!);
  await aiDraft(page, project.dir, "Hybrid-Suche mit BM25", open2);
  await open2(b);
  await page.getByRole("button", { name: "Review AI draft" }).click();
  await field(page).fill("Hybrid-Suche mit BM25 als Fallback");
  await page.getByRole("button", { name: "Close", exact: true }).last().click();
  await expect(field(page)).toHaveCount(0);

  await adopt(page, RERANK, "Append as section");
  await expect(question(page)).toBeVisible();
  await expect(keep(page)).toBeFocused();
  await replace(page).click();
  await expect(field(page)).toHaveValue(`${HYBRID}\n\n${RERANK}`);

  await open3(b);
  await open2(b);
  await expect(aiDraftNotice(b)).toHaveCount(0);
  await expect(b.locator(".result-content")).toHaveText(HYBRID);
  await expect(b.getByText(/^This result is being edited in another window\./)).toBeVisible();
  await expectNoAxeViolations(b);
  expect(await versionFiles(project.dir, RAG.n2)).toHaveLength(1);
  await b.context().close();
});

test("F-ADO-06 (DER-345-02): the AI draft changed between question and confirmation: UI-010 asks again with the focus on Keep my changes, nothing adopted", async ({
  page,
  project,
  browser,
  baseURL,
}) => {
  const b = await secondWindow(browser, baseURL!);
  await aiDraft(page, project.dir, AI_DRAFT, open22);
  const bodies = lockRequests(page);
  await adopt(page, ANSWER_SHOWN, "Append as section");
  await expectQuestion(page);

  // Window B replaces the AI draft by a new one.
  await aiDraft(b, project.dir, "## Auswahl\ne5-large", open22);

  await replace(page).click();
  await expect.poll(() => bodies.length).toBe(2);
  await expectQuestion(page);
  await expect(field(page)).toHaveCount(0);
  await expectNoAxeViolations(page, "UI-010 asked again");
  await replace(page).click();
  await expect(field(page)).toHaveValue(`${SAVED}\n\n${ANSWER}`);
  expect(bodies).toHaveLength(3);
  expect((bodies[2] as { discardAiDraftId: string }).discardAiDraftId).not.toBe((bodies[1] as { discardAiDraftId: string }).discardAiDraftId);
  await b.context().close();
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 853, height: 533 }]) {
  test(`F-ADO-06 (DER-345-02)${viewport.width === 853 ? ", F-LAY-10 (c)" : ""} at ${viewport.width} × ${viewport.height}: the AI draft was discarded meanwhile: UI-010 closes, MSG-017 in the banner strip, node loaded anew, nothing adopted`, async ({
    page,
    project,
    browser,
    baseURL,
  }) => {
    const b = await secondWindow(browser, baseURL!);
    await aiDraft(b, project.dir, AI_DRAFT, open22);
    await page.setViewportSize(viewport);
    if (viewport.width === 853) {
      await page.goto(`/plans/${RAG.planId}`);
      await page.getByRole("button", { name: /^Show plan/ }).click();
      await open22(page);
      await page.getByRole("button", { name: /^Hide plan/ }).click();
    } else {
      await open22(page);
      await expect(aiDraftNotice(page)).toBeVisible();
    }
    await adopt(page, ANSWER_SHOWN, "Append as section");
    await expectQuestion(page);

    // Window B discards the AI draft.
    await b.getByRole("button", { name: "Review AI draft" }).click();
    await b.getByRole("dialog", { name: "Edit result", exact: true }).getByRole("button", { name: "Discard draft" }).click();
    await b.getByRole("alertdialog", { name: "Discard the draft?" }).getByRole("button", { name: "Discard draft" }).click();
    await expect(aiDraftNotice(b)).toHaveCount(0);

    await replace(page).click();
    await expect(question(page)).toHaveCount(0);
    await expect(draftGoneBanner(page)).toBeVisible();
    await expect(draftGoneBanner(page).locator('[data-icon="info"]')).toHaveCount(1);
    await expect(field(page)).toHaveCount(0);
    await expect(draftHint(page)).toHaveCount(0);
    if (viewport.width === 853) {
      // F-LAY-10 (c): the strip stands above the bar Show plan; the drawer stays closed.
      const showPlan = page.getByRole("button", { name: /^Show plan/ });
      expect((await draftGoneBanner(page).boundingBox())!.y).toBeLessThan((await showPlan.boundingBox())!.y);
      await expect(page.getByRole("dialog", { name: "Result", exact: true })).toHaveCount(0);
      await expect(showPlan).toHaveAttribute("aria-expanded", "false");
    } else {
      // The node was loaded anew: no notice of the AI draft.
      await expect(aiDraftNotice(page)).toHaveCount(0);
    }
    await expectNoAxeViolations(page);
    await screenshot(page, "UI-003.draft-no-longer-available");
    await draftGoneBanner(page).getByRole("button", { name: "Dismiss" }).click();
    await expect(draftGoneBanner(page)).toHaveCount(0);
    await b.context().close();
  });
}

test("UI-010 read-only: the plan becomes read-only while UI-010 is open: MSG-005 in the dialog, Replace with chat answer does nothing, Keep my changes closes", async ({
  page,
  project,
}) => {
  await ownEdit(page, OWN_EDIT);
  // "Move up" reaches the server only after UI-010 is open; the server then finds the change from outside.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/move", async (route) => {
    await held;
    await route.continue();
  });
  await (await nodeAction(page, "Move up")).click();
  await adopt(page, ANSWER_SHOWN, "Replace result");
  await expectQuestion(page);
  const file = path.join(project.dir, ".ramifold", "plans", RAG.planId, "nodes", `${RAG.n21}.json`);
  const node = JSON.parse(await fsp.readFile(file, "utf8")) as Record<string, unknown>;
  await fsp.writeFile(file, `${JSON.stringify({ ...node, title: "Von Hand" }, null, 2)}\n`);
  release();

  await expect(question(page).getByRole("alert").filter({ hasText: /was changed outside Ramifold/ })).toBeVisible();
  await expect(replace(page)).toHaveAttribute("aria-disabled", "true");
  await expectNoAxeViolations(page, "UI-010 read-only");
  await screenshot(page, "UI-010.adopt-read-only");
  await replace(page).click({ force: true });
  await expect(question(page)).toBeVisible();
  await keep(page).click();
  await expect(question(page)).toHaveCount(0);
  await draftHint(page).click();
  await expect(field(page)).toHaveValue(OWN_EDIT);
});

