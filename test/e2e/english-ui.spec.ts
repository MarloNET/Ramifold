import fsp from "node:fs/promises";
import path from "node:path";
import type { Browser, Page } from "@playwright/test";
import { DEFAULT_SEED } from "../../tools/seed/seed-scenarios";
import { runRamifoldToExit, startRamifold } from "../helpers/ramifold-process";
import { createTempProject } from "../helpers/temp-project";
import { areaContents, fakeAiContents, foreignTerminalLines, foreignTexts, messageSource } from "../helpers/ui-language";
import { expect, nodeAction, ramifoldTest } from "./fixtures";

// REQ-068 (task #164): with German browser language (`locale: "de-DE"`) and German system language
// (`LANG=de_DE.UTF-8` for the Ramifold process) every text of the web-ui comes from `messages` and every terminal line
// from `TerminalOutput`; contents of the planner and of the AI are excepted. Views and provoked messages of REQ-002,
// REQ-003, REQ-004, REQ-028 to REQ-030, REQ-063, REQ-069 to REQ-074. Collected per view: every text node of the page
// (also visually hidden ones), the attributes aria-label, title, placeholder, alt and the page title. Not collected:
// the context text of UI-008 (the text sent to the AI, TechSpec 2.8).

const GERMAN_SYSTEM = { LANG: "de_DE.UTF-8", LC_ALL: "de_DE.UTF-8", LANGUAGE: "de_DE:de" };
const GERMAN_BROWSER = { locale: "de-DE", timezoneId: "Europe/Berlin" };

/** Texts the test types itself; they are contents of the planner. */
const TYPED = {
  project: "Neues Vorhaben",
  message: "Welche Formate kommen vor?",
  result: "Konzept für die Quellen",
  title: "Umbenannt von außen",
  rename: "Modell",
  suggestion: "Anforderungen klären",
  followUp: "Und für englische Texte?",
};

type CollectFixtures = {
  texts: string[];
  collect: (page: Page) => Promise<void>;
  /** Contents of the area before the test: a node deleted or changed during the test stays content. */
  initialContents: string[];
};

const test = ramifoldTest.extend<CollectFixtures>({
  // eslint-disable-next-line no-empty-pattern -- Playwright fixtures without dependencies take an empty pattern.
  texts: async ({}, use) => use([]),
  initialContents: async ({ project }, use) => use(await areaContents(project.dir)),
  collect: async ({ texts }, use) =>
    use(async (page) => {
      texts.push(...(await page.evaluate(collectPageTexts)));
    }),
});
test.use({ ...GERMAN_BROWSER, ramifoldEnv: GERMAN_SYSTEM });

/** Runs in the browser: every text of the page. */
function collectPageTexts(): string[] {
  const texts = [document.title];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (node.parentElement?.closest("script, style, .context-panel__text")) continue;
    texts.push(node.textContent ?? "");
  }
  for (const element of document.body.querySelectorAll("*")) {
    for (const name of ["aria-label", "title", "placeholder", "alt", "aria-valuetext", "aria-roledescription"]) {
      const value = element.getAttribute(name);
      if (value !== null) texts.push(value);
    }
  }
  return texts;
}

/** The comparison at the end of each test: texts of the web-ui and lines of the terminal. */
async function expectOnlyEnglish(texts: string[], projectDir: string, terminal: string, initialContents: string[]) {
  expect(texts.length).toBeGreaterThan(0);
  const contents = [...initialContents, ...(await areaContents(projectDir)), ...fakeAiContents(), ...Object.values(TYPED)];
  expect(foreignTexts(texts, messageSource(), contents), "texts of the web-ui not from messages").toEqual([]);
  expect(foreignTerminalLines(terminal), "terminal lines not from TerminalOutput").toEqual([]);
}

const { rag } = DEFAULT_SEED;
/** A line of the chat answer of scenario `demo` (tools/fake-claude/scenarios.mjs). */
const DEMO_LINE = "This answer comes from the simulated Claude Code, not from Claude.";
const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function openNode(page: Page, row: string, heading: string) {
  await tree(page).getByRole("row", { name: row, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
}

async function confirmDataNotice(page: Page) {
  const notice = page.getByRole("dialog", { name: "Your content is sent to the AI provider" });
  await notice.getByRole("checkbox", { name: "I understand and want to continue" }).check();
  await notice.getByRole("button", { name: "Continue" }).click();
  await expect(notice).toHaveCount(0);
}

async function germanWindow(browser: Browser, baseURL: string): Promise<Page> {
  const context = await browser.newContext({ ...GERMAN_BROWSER, baseURL, viewport: { width: 1280, height: 800 } });
  await context.route("**/*", (route) => (new URL(route.request().url()).hostname === "127.0.0.1" ? route.fallback() : route.abort()));
  return context.newPage();
}

test.describe("views and dialogs", () => {
  test.use({ scenario: "default" });

  test("UI-001 to UI-010 with the simulated AI: every text is English and from messages", async ({ page, project, ramifold, texts, collect, initialContents }) => {
    test.setTimeout(120_000);
    await page.goto("/");
    expect(await page.evaluate(() => [navigator.language, Intl.DateTimeFormat().resolvedOptions().locale])).toEqual(["de-DE", "de-DE"]);

    // UI-001 and UI-002 with validation; the new project opens in UI-003.empty.
    await expect(page.getByRole("link", { name: rag.title })).toBeVisible();
    await collect(page);
    await button(page, "New project").click();
    await page.getByRole("dialog").getByRole("button", { name: "Create project" }).click();
    await expect(page.getByRole("dialog")).toContainText("A title is required.");
    await collect(page);
    await page.getByRole("dialog").getByRole("textbox", { name: "Title (required)" }).fill(TYPED.project);
    await page.getByRole("dialog").getByRole("button", { name: "Create project" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(TYPED.project);
    await collect(page);

    // UI-003 with backflow note, UI-006 with validation, UI-007, UI-008.
    await page.goto(`/plans/${rag.planId}`);
    await openNode(page, "2 Retrieval, Concept", "2 Retrieval");
    await collect(page);
    await button(page, "Add child").click();
    await page.getByRole("dialog").getByRole("button", { name: "Add node" }).click();
    await expect(page.getByRole("dialog")).toContainText("A title is required.");
    await collect(page);
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
    await (await nodeAction(page, "Delete node …")).click();
    await expect(page.getByRole("alertdialog")).toBeVisible();
    await collect(page);
    await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
    await button(page, "Show context").click();
    await expect(page.locator(".context-panel__text")).toContainText("<ramifold-context");
    await collect(page);
    await page.getByRole("button", { name: "Close" }).first().click();

    // UI-009 before the first AI request, the chat answer of the simulated AI.
    await openNode(page, "1 Datenquellen und Ingestion, No result yet", "1 Datenquellen und Ingestion");
    await page.getByRole("textbox", { name: "Message" }).fill(TYPED.message);
    await button(page, "Send").click();
    await expect(page.getByRole("dialog", { name: "Your content is sent to the AI provider" })).toBeVisible();
    await collect(page);
    await confirmDataNotice(page);
    await expect(page.getByRole("log")).toContainText("This answer comes from the simulated Claude Code", { timeout: 15_000 });
    await expect(button(page, "Stop")).toHaveCount(0, { timeout: 15_000 });
    await collect(page);

    // UI-005: suggestions, accepting one, the confirmation of "Discard all".
    await button(page, "Suggest sub-items").click();
    await expect(page.getByRole("heading", { name: "Suggested sub-items" })).toBeVisible({ timeout: 15_000 });
    await collect(page);
    await page.getByRole("group", { name: "Suggestion 1" }).getByRole("button", { name: "Accept" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Added" })).toBeVisible();
    await collect(page);
    // With a changed card "Discard all" asks first.
    await page.getByRole("group", { name: /^Suggestion / }).first().getByRole("textbox", { name: "Title (required)" }).fill(TYPED.suggestion);
    await button(page, "Discard all").click();
    await expect(page.getByRole("dialog", { name: "Discard all suggestions?" })).toBeVisible();
    await collect(page);
    await page.getByRole("dialog", { name: "Discard all suggestions?" }).getByRole("button", { name: "Discard", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Suggested sub-items" })).toHaveCount(0);
    await collect(page);

    // The AI draft arrives while another node is open (draft notice), UI-010 when summarizing again, UI-004 with the AI
    // draft, saving as concept.
    await button(page, "Summarize with AI").click();
    await openNode(page, "2 Retrieval, Concept", "2 Retrieval");
    const drafted = tree(page).getByRole("row", { name: "1 Datenquellen und Ingestion, No result yet, Draft", exact: true });
    await expect(drafted).toBeVisible({ timeout: 20_000 });
    await drafted.click();
    await expect(page.getByText("There is an unsaved AI draft for this node.")).toBeVisible();
    await collect(page);
    await button(page, "Summarize with AI").click();
    await expect(page.getByRole("alertdialog", { name: "Replace the unsaved draft?" })).toBeVisible();
    await collect(page);
    await button(page, "Keep my draft").click();
    await button(page, "Review AI draft").click();
    await expect(page.getByRole("textbox", { name: "Result (Markdown)" })).toHaveValue(/Simulated draft of the result/);
    await collect(page);
    await page.getByRole("textbox", { name: "Result (Markdown)" }).fill(TYPED.result);
    await button(page, "Save as concept").click();
    await expect(page.getByRole("status").filter({ hasText: "Saved as concept" })).toBeVisible();
    await collect(page);

    // Export (MSG-010) and the confirmed data notice from the header.
    await page.getByRole("banner").getByRole("button", { name: "Export", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Exported to" })).toBeVisible();
    await collect(page);
    await page.getByRole("banner").getByRole("link", { name: "Data notice" }).click();
    await expect(page.getByRole("dialog")).toContainText("You confirmed this notice for this project folder.");
    await collect(page);

    await expectOnlyEnglish(texts, project.dir, ramifold.stdout() + ramifold.stderr(), initialContents);
  });
});

test.describe("provoked messages", () => {
  // The browser logs the rejected and failed requests as console errors.
  test.use({ scenario: "default", expectedConsoleErrors: [/status of (404|409|500)/] });

  test("MSG-005 read-only after a change from outside (REQ-074)", async ({ page, project, ramifold, texts, collect, initialContents }) => {
    await page.goto(`/plans/${rag.planId}`);
    await openNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
    const file = path.join(project.dir, ".ramifold", "plans", rag.planId, "nodes", `${rag.n22}.json`);
    const node = JSON.parse(await fsp.readFile(file, "utf8")) as Record<string, unknown>;
    await fsp.writeFile(file, `${JSON.stringify({ ...node, title: TYPED.title }, null, 2)}\n`);
    await (await nodeAction(page, "Rename")).click();
    await page.getByRole("dialog").getByRole("textbox", { name: "Title (required)" }).fill(TYPED.rename);
    await page.getByRole("dialog").getByRole("button", { name: "Save title" }).click();
    await expect(page.getByRole("dialog")).toContainText("was changed outside Ramifold");
    await collect(page);
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("banner").getByText("Read-only", { exact: true })).toBeVisible();
    await collect(page);
    await expectOnlyEnglish(texts, project.dir, ramifold.stdout() + ramifold.stderr(), initialContents);
  });

  test("MSG-002 after a failed write and the error line in the terminal (REQ-003, REQ-063)", async ({ page, project, ramifold, texts, collect, initialContents }) => {
    await page.goto(`/plans/${rag.planId}`);
    await openNode(page, "2 Retrieval, Concept", "2 Retrieval");
    const area = path.join(project.dir, ".ramifold");
    const entries = await fsp.readdir(area, { recursive: true, withFileTypes: true });
    const folders = [area, ...entries.filter((e) => e.isDirectory()).map((e) => path.join(e.parentPath, e.name))];
    for (const folder of folders) await fsp.chmod(folder, 0o555);
    try {
      await button(page, "Add child").click();
      await page.getByRole("dialog").getByRole("textbox", { name: "Title (required)" }).fill(TYPED.title);
      await page.getByRole("dialog").getByRole("button", { name: "Add node" }).click();
      await expect(page.getByRole("dialog")).toContainText("Your change was not saved.");
      await collect(page);
    } finally {
      for (const folder of folders) await fsp.chmod(folder, 0o755);
    }
    await expect.poll(() => ramifold.stderr()).toContain("[ramifold]");
    await expectOnlyEnglish(texts, project.dir, ramifold.stdout() + ramifold.stderr(), initialContents);
  });

  test("MSG-011 and MSG-004 with a second window (REQ-071)", async ({ page, browser, baseURL, project, ramifold, texts, collect, initialContents }) => {
    const other = await germanWindow(browser, baseURL!);
    try {
      for (const window of [page, other]) {
        await window.goto(`/plans/${rag.planId}`);
        await openNode(window, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
      }
      await button(other, "Edit result").click();
      await expect(other.getByRole("textbox", { name: "Result (Markdown)" })).toBeVisible();
      await openNode(page, "2.1 Chunking, Fixed plan", "2.1 Chunking");
      await openNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
      await expect(page.getByText("being edited in another window").first()).toBeVisible();
      await collect(page);
      await collect(other);

      await (await nodeAction(page, "Delete node …")).click();
      await page.getByRole("alertdialog").getByRole("button", { name: "Delete permanently" }).click();
      await expect(page.getByRole("status").filter({ hasText: "Node deleted" })).toBeVisible();
      await collect(page);
      await button(other, "Save as concept").click();
      await expect(other.getByRole("alert").filter({ hasText: "This node no longer exists." })).toBeVisible();
      await collect(other);
    } finally {
      await other.context().close();
    }
    await expectOnlyEnglish(texts, project.dir, ramifold.stdout() + ramifold.stderr(), initialContents);
  });

  test.describe("server down", () => {
    // The browser logs the broken event stream as a console error.
    test.use({ expectedConsoleErrors: [/ERR_INCOMPLETE_CHUNKED_ENCODING/] });

    test("MSG-013 after Ramifold stopped", async ({ page, project, ramifold, texts, collect, initialContents }) => {
      await page.goto(`/plans/${rag.planId}`);
      await expect(tree(page)).toBeVisible();
      await ramifold.stop();
      await expect(page.getByRole("alert").filter({ hasText: "Ramifold is no longer running." })).toBeVisible({ timeout: 15_000 });
      await expect(page).toHaveTitle(/^Stopped – /);
      await collect(page);
      await expectOnlyEnglish(texts, project.dir, ramifold.stdout() + ramifold.stderr(), initialContents);
    });
  });
});

test.describe("AI requests", () => {
  test.use({ scenario: "default" });

  test.describe("a running request", () => {
    test.use({ ramifoldEnv: { ...GERMAN_SYSTEM, RAMIFOLD_FAKE_SCENARIO: "slow_10s" }, expectedConsoleErrors: [/status of 409/] });

    test("MSG-003 for a second request and the stopped answer (REQ-069)", async ({ page, project, ramifold, texts, collect, initialContents }) => {
      await page.goto(`/plans/${rag.planId}`);
      await openNode(page, "1 Datenquellen und Ingestion, No result yet", "1 Datenquellen und Ingestion");
      await page.getByRole("textbox", { name: "Message" }).fill(TYPED.message);
      await button(page, "Send").click();
      await confirmDataNotice(page);
      await expect(button(page, "Stop")).toBeVisible();
      await collect(page);
      await openNode(page, "2 Retrieval, Concept", "2 Retrieval");
      await button(page, "Suggest sub-items").click({ force: true });
      await expect(page.getByRole("alert").filter({ hasText: "Your request was not sent." })).toBeVisible();
      await collect(page);
      await openNode(page, "1 Datenquellen und Ingestion, No result yet, AI running", "1 Datenquellen und Ingestion");
      await button(page, "Stop").click();
      await expect(page.getByRole("log")).toContainText("You stopped the request.");
      await collect(page);
      await expectOnlyEnglish(texts, project.dir, ramifold.stdout() + ramifold.stderr(), initialContents);
    });
  });

  test.describe("a failing request", () => {
    test.use({ ramifoldEnv: { ...GERMAN_SYSTEM, RAMIFOLD_FAKE_SCENARIO: "usage_limit" } });

    test("MSG-007, MSG-015 and MSG-016 after the AI failed (REQ-028, REQ-063)", async ({ page, project, ramifold, texts, collect, initialContents }) => {
      await page.goto(`/plans/${rag.planId}`);
      await openNode(page, "1 Datenquellen und Ingestion, No result yet", "1 Datenquellen und Ingestion");
      await page.getByRole("textbox", { name: "Message" }).fill(TYPED.message);
      await button(page, "Send").click();
      await confirmDataNotice(page);
      await expect(page.getByRole("log")).toContainText("The usage limit of the AI provider was reached.", { timeout: 15_000 });
      await collect(page);
      await button(page, "Suggest sub-items").click();
      await expect(page.getByRole("alert").filter({ hasText: "The AI request failed." })).toBeVisible({ timeout: 15_000 });
      await collect(page);
      await button(page, "Summarize with AI").click();
      await expect(page.getByRole("alert").filter({ hasText: "Your draft and the saved result are unchanged." })).toBeVisible({ timeout: 15_000 });
      await collect(page);
      await expectOnlyEnglish(texts, project.dir, ramifold.stdout() + ramifold.stderr(), initialContents);
    });
  });

  test.describe("a lost session", () => {
    // Request 1 starts the session of 2.2, request 2 resumes it and Claude Code no longer knows it, request 3 is the one
    // new session with the earlier messages (TechSpec 2.7, 2.8).
    test.use({
      ramifoldEnv: async ({ project }, use) => {
        const scenarioFile = path.join(project.dir, "scenario.json");
        const demo = { actions: [{ type: "init" }, { type: "reply", parts: 5, partMs: 100 }] };
        await fsp.writeFile(scenarioFile, JSON.stringify({ requests: [demo, { actions: [{ type: "session_unknown" }] }], default: demo }));
        await use({ ...GERMAN_SYSTEM, RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile, RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record") });
      },
    });

    test("MSG-008 after the session was rebuilt (REQ-029)", async ({ page, project, ramifold, texts, collect, initialContents }) => {
      await page.goto(`/plans/${rag.planId}`);
      await openNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
      const answers = page.getByRole("log").locator('.chat-message[data-sender="ai"]').filter({ hasText: DEMO_LINE });
      for (const [index, message] of [TYPED.message, TYPED.followUp].entries()) {
        await page.getByRole("textbox", { name: "Message" }).fill(message);
        await button(page, "Send").click();
        if (index === 0) await confirmDataNotice(page);
        // End of this message's run: first its answer, then no "Stop". "Stop" alone is also absent before the run started.
        await expect(answers).toHaveCount(index + 1, { timeout: 15_000 });
        await expect(button(page, "Stop")).toHaveCount(0, { timeout: 15_000 });
      }
      // Hang limit (TechSpec 4.1 N-30 (a)): MSG-008 comes with the answer of the node reloaded after the end; the answer
      // loaded while the run started may not carry `sessionRebuilt` yet.
      await expect(page.getByRole("log").getByText("Session was rebuilt from the saved chat history.", { exact: true })).toBeVisible({ timeout: 15_000 });
      await collect(page);
      await expectOnlyEnglish(texts, project.dir, ramifold.stdout() + ramifold.stderr(), initialContents);
    });
  });

  test.describe("an interrupted answer", () => {
    test.use({ ramifoldEnv: { ...GERMAN_SYSTEM, RAMIFOLD_FAKE_SCENARIO: "network_after_2" } });

    test("the mark incomplete after a broken connection (REQ-028)", async ({ page, project, ramifold, texts, collect, initialContents }) => {
      await page.goto(`/plans/${rag.planId}`);
      await openNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
      await page.getByRole("textbox", { name: "Message" }).fill(TYPED.message);
      await button(page, "Send").click();
      await confirmDataNotice(page);
      await expect(page.getByRole("log")).toContainText("incomplete – There is no connection to the AI provider.", { timeout: 15_000 });
      await collect(page);
      await expectOnlyEnglish(texts, project.dir, ramifold.stdout() + ramifold.stderr(), initialContents);
    });
  });

  test.describe("Claude Code not signed in", () => {
    test.use({ ramifoldEnv: { ...GERMAN_SYSTEM, RAMIFOLD_FAKE_SCENARIO: "not_authenticated" } });

    test("MSG-001 and MSG-015 when Claude Code is not signed in (REQ-004)", async ({ page, project, ramifold, texts, collect, initialContents }) => {
      await page.goto(`/plans/${rag.planId}`);
      await openNode(page, "2.2 Embedding-Modell, Concept", "2.2 Embedding-Modell");
      await page.getByRole("textbox", { name: "Message" }).fill(TYPED.message);
      await button(page, "Send").click();
      await confirmDataNotice(page);
      await expect(page.getByRole("log")).toContainText("Claude Code is not signed in.", { timeout: 15_000 });
      await collect(page);
      await button(page, "Suggest sub-items").click();
      await expect(page.getByRole("alert").filter({ hasText: "The AI request failed. Cause: Claude Code is not signed in." })).toBeVisible({ timeout: 15_000 });
      await collect(page);
      await expectOnlyEnglish(texts, project.dir, ramifold.stdout() + ramifold.stderr(), initialContents);
    });
  });

  test.describe("Claude Code not found", () => {
    test.use({ ramifoldEnv: { ...GERMAN_SYSTEM, RAMIFOLD_CLAUDE_CMD: "/nicht/vorhanden" }, expectedConsoleErrors: [/status of 409/] });

    test("MSG-001 and TERM-004 (REQ-004)", async ({ page, project, ramifold, texts, collect, initialContents }) => {
      await page.goto("/");
      await expect(page.getByRole("alert")).toContainText("Claude Code was not found.");
      await collect(page);
      await page.goto(`/plans/${rag.planId}`);
      await openNode(page, "1 Datenquellen und Ingestion, No result yet", "1 Datenquellen und Ingestion");
      await page.getByRole("textbox", { name: "Message" }).fill(TYPED.message);
      await button(page, "Send").click();
      await confirmDataNotice(page);
      await expect(page.getByRole("alert").filter({ hasText: "Claude Code is not installed." })).toBeVisible();
      await collect(page);
      expect(ramifold.stderr()).toContain("Warning: Claude Code was not found.");
      await expectOnlyEnglish(texts, project.dir, ramifold.stdout() + ramifold.stderr(), initialContents);
    });
  });
});

test.describe("unreadable project", () => {
  test.use({ scenario: "unreadable" });

  test("UI-011 with its causes (REQ-072)", async ({ page, project, ramifold, texts, collect, initialContents }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Details" }).first()).toBeVisible();
    await collect(page);
    const details = page.getByRole("button", { name: "Details" });
    for (let i = 0; i < (await details.count()); i++) {
      await details.nth(i).click();
      await expect(page.getByRole("alertdialog")).toBeVisible();
      await collect(page);
      await page.getByRole("alertdialog").getByRole("button", { name: "Close" }).click();
    }
    await expectOnlyEnglish(texts, project.dir, ramifold.stdout() + ramifold.stderr(), initialContents);
  });
});

test("terminal output of the start and of rejected starts (REQ-001, REQ-002, REQ-070)", async ({ project, ramifold }) => {
  const other = await createTempProject();
  try {
    const file = path.join(other.dir, "datei.txt");
    await fsp.writeFile(file, "");
    const readOnly = path.join(other.dir, "schreibgeschuetzt");
    await fsp.mkdir(readOnly, { mode: 0o555 });
    const runs = [
      await runRamifoldToExit({ folder: path.join(other.dir, "gibt-es-nicht"), env: GERMAN_SYSTEM }),
      await runRamifoldToExit({ folder: file, env: GERMAN_SYSTEM }),
      await runRamifoldToExit({ folder: readOnly, env: GERMAN_SYSTEM }),
      await runRamifoldToExit({ folder: other.dir, port: "abc", env: GERMAN_SYSTEM }),
      await runRamifoldToExit({ folder: other.dir, port: String(ramifold.port), env: GERMAN_SYSTEM }),
      await runRamifoldToExit({ folder: project.dir, env: GERMAN_SYSTEM }),
    ];
    for (const run of runs) expect(run.code).toBe(1);
    const output = [ramifold.stdout(), ramifold.stderr(), ...runs.flatMap((run) => [run.stdout, run.stderr])].join("\n");
    expect(output).toContain("Cannot start:");
    expect(output).toContain("Ramifold is already running for");
    expect(foreignTerminalLines(output)).toEqual([]);

    // A start with the simulated AI also names the simulated mode (TERM-012).
    const simulated = await startRamifold({ folder: other.dir, env: GERMAN_SYSTEM });
    await simulated.stop();
    expect(simulated.stdout()).toContain("Simulated mode:");
    expect(foreignTerminalLines(simulated.stdout() + simulated.stderr())).toEqual([]);
  } finally {
    await other.cleanup();
  }
});
