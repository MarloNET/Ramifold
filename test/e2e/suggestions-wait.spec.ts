import fsp from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, expectNoAxeViolations, ramifoldTest, suggestionsDialog } from "./fixtures";

// UI-005 waits for UI-004 (task #520, owner decision on #464): suggestions that arrive while the result dialog is open
// open UI-005 only once it is closed. The numbers of the criteria are those of #520. Criterion 6 (UI-004 not open: UI-005
// opens at once, also over UI-006) is covered by suggestions-dialog.spec.ts ("opening over another dialog").

const releaseFile = (projectDir: string) => path.join(projectDir, "release");
const consentFile = (projectDir: string) => path.join(projectDir, ".ramifold", "local", "consent.json");

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    const file = path.join(project.dir, "scenario.json");
    const text = JSON.stringify({ suggestions: ["A", "B", "C"].map((title) => ({ title, objective: `Auftrag ${title}` })) });
    // The suggestions arrive once the test creates the release file.
    const reply = { type: "reply", parts: 1, partMs: 50, text, holdAfter: 1, releaseFile: releaseFile(project.dir) };
    await fsp.writeFile(file, JSON.stringify({ requests: [], default: { actions: [{ type: "init" }, reply] } }));
    await use({ RAMIFOLD_FAKE_SCENARIO_FILE: file });
  },
});

const PLAN = "01JDQ7Z8M3A6Y2W4X5V7T9RWP1";
const ID = { root: "01JDQ7Z8M3A6Y2W4X5V7T9RWA0", n1: "01JDQ7Z8M3A6Y2W4X5V7T9RWA1", n2: "01JDQ7Z8M3A6Y2W4X5V7T9RWA2", n21: "01JDQ7Z8M3A6Y2W4X5V7T9RWA3", n22: "01JDQ7Z8M3A6Y2W4X5V7T9RWA4" };
const NODE_22 = `**/api/plans/${PLAN}/nodes/${ID.n22}`;

const cards = (page: Page) => suggestionsDialog(page).getByRole("group");
const editor = (page: Page) => page.getByRole("dialog", { name: "Edit result", exact: true });
const editorButton = (page: Page, name: string) => editor(page).locator(".modal-dialog__foot").getByRole("button", { name, exact: true });
const field = (page: Page) => page.getByRole("textbox", { name: "Result (Markdown)" });
const editResult = (page: Page) => page.getByRole("button", { name: "Edit result", exact: true });
const discardQuestion = (page: Page) => page.getByRole("alertdialog", { name: "Discard the draft?" });
/** `includeHidden`, because UI-003 is hidden behind an open dialog. */
const showSuggestions = (page: Page) => page.getByRole("button", { name: /^Show suggestions/, includeHidden: true });
const row = (page: Page, name: RegExp) => page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name });

/** Opens the plan from the project list, so that going back in the browser leaves it without loading the page. */
async function openNode22(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto("/");
  await consent;
  await selectNode22(page);
}

async function selectNode22(page: Page) {
  await page.getByRole("link", { name: "Eigenes produktives RAG" }).click();
  await row(page, /^2\.2 Suche/).click();
  await expect(page.getByRole("heading", { level: 1, name: "2.2 Suche" })).toBeVisible();
}

/** Node 2.2 with the concept "Hybrid"; "Suggest sub-items" runs. */
async function requestSuggestions(page: Page, projectDir: string) {
  await writeSeedArea(projectDir);
  await writeSeedPlan(projectDir, {
    planId: PLAN,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", position: "a0" },
      { id: ID.n22, parentId: ID.n2, title: "Suche", position: "a1" },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9RWR1", nodeId: ID.n22, status: "concept", content: "Hybrid", createdAt: "2026-11-20T10:00:00.000Z" }],
  });
  await fsp.mkdir(path.dirname(consentFile(projectDir)), { recursive: true });
  await fsp.writeFile(consentFile(projectDir), JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
  await openNode22(page);
  const accepted = page.waitForResponse((response) => response.url().endsWith("/suggestions/request") && response.status() === 202);
  await page.getByRole("button", { name: "Suggest sub-items" }).click();
  await accepted;
}

/** The suggestions arrive in the window; "Show suggestions (3)" stands in UI-003, UI-005 is not open. */
async function arriveBehindEditor(page: Page, projectDir: string) {
  await fsp.writeFile(releaseFile(projectDir), "");
  await expect(showSuggestions(page)).toHaveText("Show suggestions (3)");
  await expect(suggestionsDialog(page)).toHaveCount(0);
}

/** Criterion 1: UI-004 in edit mode with the focus in the field, the suggestions have arrived behind it. */
async function waitBehindEditor(page: Page, projectDir: string) {
  await requestSuggestions(page, projectDir);
  await editResult(page).click();
  await expect(field(page)).toBeFocused();
  await arriveBehindEditor(page, projectDir);
}

async function expectSuggestionsOpen(page: Page, count = 3) {
  await expect(cards(page)).toHaveCount(count);
  await expect(suggestionsDialog(page).getByRole("heading")).toBeFocused();
}

/** Nothing opened: UI-005 is not there, also after React has handled the last answer. */
async function expectNoSuggestionsDialog(page: Page) {
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 200)));
  await expect(suggestionsDialog(page)).toHaveCount(0);
}

/** Holds the next loads of node 2.2 until the returned function is called; it resolves with the page having the answers. */
async function holdNode22(page: Page) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  const answers: Promise<unknown>[] = [];
  let started = 0;
  await page.route(NODE_22, async (route) => {
    started += 1;
    answers.push(route.request().response().then((response) => response?.finished()));
    await held;
    await route.continue();
  });
  return {
    started: () => started,
    release: async () => {
      release();
      await Promise.all(answers);
    },
  };
}

const CLOSE_WAYS: Record<string, (page: Page) => Promise<void>> = {
  Close: (page) => editorButton(page, "Close").click(),
  "the x": (page) => editor(page).locator(".modal-dialog__close").click(),
  Esc: (page) => page.keyboard.press("Escape"),
  "Save as concept": (page) => editorButton(page, "Save as concept").click(),
  "Discard draft": async (page) => {
    await editorButton(page, "Discard draft").click();
    await discardQuestion(page).getByRole("button", { name: "Discard draft" }).click();
  },
};
for (const [way, close] of Object.entries(CLOSE_WAYS)) {
  test(`#520 criteria 1 and 2: UI-005 waits while UI-004 is edited and opens after ${way}, focus on its title`, async ({ page, project }) => {
    await waitBehindEditor(page, project.dir);
    await expect(field(page)).toBeFocused();
    await page.keyboard.type("xyz");
    await expect(field(page)).toHaveValue(/xyz/);
    await expect(suggestionsDialog(page)).toHaveCount(0);

    let loads = 0;
    page.on("request", (request) => {
      if (request.method() === "GET" && request.url().endsWith(`/nodes/${ID.n22}`)) loads += 1;
    });
    await close(page);
    await expectSuggestionsOpen(page);
    await expect(editor(page)).toHaveCount(0);
    expect(loads).toBe(1);
    await expectNoAxeViolations(page);

    await page.keyboard.press("Escape");
    await expect(suggestionsDialog(page)).toHaveCount(0);
    await expect(showSuggestions(page)).toBeFocused();
  });
}

test("#520 criteria 1 and 2: UI-005 also waits for UI-004 in read mode", async ({ page, project }) => {
  await requestSuggestions(page, project.dir);
  await page.getByRole("button", { name: "Open result in large view" }).click();
  const reader = page.getByRole("dialog", { name: "Result", exact: true });
  await expect(reader.locator(".modal-dialog__close")).toBeFocused();
  await arriveBehindEditor(page, project.dir);
  await expect(reader.locator(".modal-dialog__close")).toBeFocused();
  await page.keyboard.press("Escape");
  await expectSuggestionsOpen(page);
});

test("#520 criterion 3: Esc on Discard the draft? keeps UI-004 open and UI-005 waiting, also when the suggestions arrive under the question", async ({ page, project }) => {
  await requestSuggestions(page, project.dir);
  await editResult(page).click();
  await field(page).fill("Hybrid, xyz");
  await editorButton(page, "Discard draft").click();
  await expect(discardQuestion(page)).toBeVisible();
  await arriveBehindEditor(page, project.dir);
  await page.keyboard.press("Escape");
  await expect(discardQuestion(page)).toHaveCount(0);
  await expect(field(page)).toHaveValue("Hybrid, xyz");
  await expect(suggestionsDialog(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expectSuggestionsOpen(page);
});

for (const [dialog, role, name] of [
  ["UI-010", "alertdialog", "Replace the unsaved draft?"],
  ["UI-009", "dialog", "Your content is sent to the AI provider"],
] as const) {
  test.describe(`criterion 3 with ${dialog}`, () => {
    test.use({ expectedConsoleErrors: dialog === "UI-009" ? [/status of 409/] : [] });

    test(`#520 criterion 3: Esc on ${dialog} keeps UI-004 open and UI-005 waiting`, async ({ page, project }) => {
      await waitBehindEditor(page, project.dir);
      // UI-009 comes when the confirmation of the data notice is gone, UI-010 with a changed text.
      if (dialog === "UI-009") await fsp.rm(consentFile(project.dir));
      else await field(page).fill("Hybrid, xyz");
      await editorButton(page, "Summarize with AI").click();
      const above = page.getByRole(role, { name });
      await expect(above).toBeVisible();
      await expect.poll(() => above.evaluate((element) => element.contains(document.activeElement))).toBe(true);
      await page.keyboard.press("Escape");
      await expect(above).toHaveCount(0);
      await expect(editor(page)).toBeVisible();
      await expect(suggestionsDialog(page)).toHaveCount(0);
      await editorButton(page, "Close").click();
      await expectSuggestionsOpen(page);
    });
  });
}

for (const action of ["Discard all", "Add selected (3)"]) {
  test(`#520 criterion 4: after ${action} in another window UI-005 does not open, the focus returns to Edit result`, async ({ page, project }) => {
    await waitBehindEditor(page, project.dir);
    const other = await page.context().newPage();
    await openNode22(other);
    await showSuggestions(other).click();
    await suggestionsDialog(other).getByRole("button", { name: action }).click();
    await expect(suggestionsDialog(other)).toHaveCount(0);
    await other.close();

    await editorButton(page, "Close").click();
    await expect(showSuggestions(page)).toHaveCount(0);
    await expectNoSuggestionsDialog(page);
    await expect(editResult(page)).toBeFocused();
  });
}

test("#520 criterion 4: suggestions another window requests afterwards do not open UI-005 by themselves", async ({ page, project }) => {
  await waitBehindEditor(page, project.dir);
  const other = await page.context().newPage();
  await openNode22(other);
  await showSuggestions(other).click();
  await suggestionsDialog(other).getByRole("button", { name: "Discard all" }).click();
  await editorButton(page, "Close").click();
  await expect(showSuggestions(page)).toHaveCount(0);

  await other.getByRole("button", { name: "Suggest sub-items" }).click();
  await expect(cards(other)).toHaveCount(3);
  await other.close();
  // "Send" loads the node anew, now with the new suggestions.
  await page.getByRole("textbox", { name: "Message" }).fill("Hallo");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(showSuggestions(page)).toHaveText("Show suggestions (3)");
  await expectNoSuggestionsDialog(page);
});

test("#520 criterion 2: UI-005 opens with the suggestions another window left open", async ({ page, project }) => {
  await waitBehindEditor(page, project.dir);
  const other = await page.context().newPage();
  await openNode22(other);
  await showSuggestions(other).click();
  await cards(other).first().getByRole("button", { name: "Discard", exact: true }).click();
  await expect(cards(other)).toHaveCount(2);
  await other.close();
  await editorButton(page, "Close").click();
  await expectSuggestionsOpen(page, 2);
});

test("#520 criterion 5: another node while UI-005 waits ends the waiting, also after the return to the node", async ({ page, project }) => {
  await waitBehindEditor(page, project.dir);
  const node22 = await holdNode22(page);
  await editorButton(page, "Close").click();
  await expect.poll(node22.started).toBe(1);
  await row(page, /^2\.1 Chunking/).click();
  await expect(page.getByRole("heading", { level: 1, name: "2.1 Chunking" })).toBeVisible();
  await row(page, /^2\.2 Suche/).click();
  await expect.poll(node22.started).toBe(2);
  await node22.release();
  await expect(showSuggestions(page)).toHaveText("Show suggestions (3)");
  await expectNoSuggestionsDialog(page);
  // The next closing of UI-004 does not open it either.
  await page.getByRole("button", { name: "Open result in large view" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Open result in large view" })).toBeFocused();
  await expectNoSuggestionsDialog(page);
});

test("#520 criterion 5: leaving the project with UI-004 open ends the waiting", async ({ page, project }) => {
  await waitBehindEditor(page, project.dir);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Projects" })).toBeVisible();
  await selectNode22(page);
  await expect(showSuggestions(page)).toHaveText("Show suggestions (3)");
  await expectNoSuggestionsDialog(page);
});

test("#520: UI-004 opened again while the node loads keeps UI-005 waiting until it is closed again", async ({ page, project }) => {
  await waitBehindEditor(page, project.dir);
  const node22 = await holdNode22(page);
  await editorButton(page, "Close").click();
  await expect.poll(node22.started).toBe(1);
  await editResult(page).click();
  await expect(field(page)).toBeFocused();
  await node22.release();
  await expectNoSuggestionsDialog(page);
  await expect(field(page)).toBeFocused();
  await editorButton(page, "Close").click();
  await expectSuggestionsOpen(page);
});

test("#520: Ramifold stopped while UI-005 waits: it opens with the loaded suggestions and MSG-013", async ({ page, project, ramifold, expectedConsoleErrors }) => {
  expectedConsoleErrors.push(/ERR_CONNECTION_REFUSED|ERR_INCOMPLETE_CHUNKED_ENCODING|ERR_CONNECTION_RESET/);
  await waitBehindEditor(page, project.dir);
  await ramifold.stop();
  await expect(editor(page).getByRole("alert").filter({ hasText: "Ramifold is no longer running." })).toBeVisible();
  await editorButton(page, "Close").click();
  await expectSuggestionsOpen(page);
  await expect(suggestionsDialog(page).getByRole("alert").filter({ hasText: "Ramifold is no longer running." })).toBeVisible();
});

test.describe("error answer to the load before opening", () => {
  test.use({ expectedConsoleErrors: [/status of 404/] });

  test("#520: after 404 UI-005 does not open and the focus returns to Edit result", async ({ page, project }) => {
    await waitBehindEditor(page, project.dir);
    await page.route(NODE_22, (route) =>
      route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: { code: "node_not_found", details: {} } }) }),
    );
    const answered = page.waitForResponse((response) => response.url().endsWith(`/nodes/${ID.n22}`) && response.status() === 404);
    await editorButton(page, "Close").click();
    await answered;
    await expectNoSuggestionsDialog(page);
    await expect(editResult(page)).toBeFocused();
  });
});
