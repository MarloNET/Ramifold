import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { expect, ramifoldTest } from "./fixtures";

// Planning without Claude Code and the rejection of AI requests (task #98, story #35): MSG-001 in its variants on
// request ("not installed", "too old", "not signed in") in the chat and for suggestions, the mark "not sent" with its
// cause, "Send again" at a "not sent" question (built in #116), MSG-015 for suggestions when not signed in, and node,
// concept and export without Claude Code. AC-REQ-004-02 to -04, DER-35-03 to DER-35-05, DER-35-07.
// docs/ux/uiux-design.md MSG-001, MSG-015, table "Ursachen"; docs/ux/screens/UI-003-workspace/screen.md (Send, Send
// again, Suggest sub-items, error); UI-005-suggestions/screen.md (error); TechSpec 2.6, 2.7, 2.9.

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RNP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RNA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RNA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RNA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RNA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RNA4",
};
const QUESTION = "Welche Embedding-Modelle kommen in Frage?";
const SECOND_QUESTION = "Und welches ist am günstigsten?";
/** Last line of the demo chat answer (tools/fake-claude/scenarios.mjs). */
const DEMO_LAST = "More in the";

const NOT_INSTALLED =
  "Claude Code is not installed. Install Claude Code, then send your message again. If Ramifold still cannot find it, start Ramifold again from a new terminal.";
const TOO_OLD =
  'Claude Code is too old. Ramifold needs version v2.1.248 or newer. Planning without AI still works. To use AI, open a terminal and run "claude update", then send your message again.';
const NOT_SIGNED_IN = 'Claude Code is not signed in. Open a terminal, run "claude" and sign in, then send your message again.';
const START_NOT_FOUND =
  "Claude Code was not found. Install Claude Code, then send your message again. If Ramifold still cannot find it, start Ramifold again from a new terminal. Planning without AI still works.";
const MSG_015_NOT_SIGNED_IN =
  'The AI request failed. Cause: Claude Code is not signed in. The plan is unchanged. Open a terminal, run "claude" and sign in, then try again.';

async function seed(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: RAG.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: RAG.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: RAG.n1, parentId: RAG.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: RAG.n2, parentId: RAG.root, title: "Retrieval", position: "a1" },
      { id: RAG.n21, parentId: RAG.n2, title: "Chunking", position: "a0" },
      { id: RAG.n22, parentId: RAG.n2, title: "Embedding-Modell", position: "a1" },
    ],
  });
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

const planFolder = (projectDir: string) => path.join(projectDir, ".ramifold", "plans", RAG.planId);
const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRows = (page: Page) => tree(page).getByRole("row").allTextContents();
const message = (page: Page) => page.getByRole("textbox", { name: "Message" });
const chatMessages = (page: Page) => page.getByRole("log").locator(".chat-message");
const sendAgain = (page: Page) => page.getByRole("button", { name: "Send again" });
const notSentMark = (page: Page) => page.locator('.status-badge[data-kind="not_sent"]');
const suggestButton = (page: Page) => page.getByRole("button", { name: "Suggest sub-items" });

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

/** The only alert of the window is the error banner MSG-001 with `text` and the symbol circle-x. */
async function expectOnlyBanner(page: Page, text: string) {
  const banner = page.getByRole("alert");
  await expect(banner).toHaveText(text, { timeout: 10_000 });
  await expect(banner).toHaveAttribute("data-variant", "error");
  await expect(banner.locator("[data-icon]")).toHaveAttribute("data-icon", "error");
}

/** Opens node 2.2 and waits until the consent of the window is loaded. */
async function openEmbedding(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
  await tree(page).getByRole("row", { name: "2.2 Embedding-Modell, No result yet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.2 Embedding-Modell");
}

async function send(page: Page, text: string) {
  await message(page).fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}

/** The answer to the next POST of the page to the given endpoint suffix. */
function nextPost(page: Page, suffix: string) {
  return page.waitForResponse((response) => response.request().method() === "POST" && response.url().endsWith(suffix));
}

const recordDir = (projectDir: string) => path.join(projectDir, "record");

/** The stdin of every run of fake-claude, in order (it records every run when RAMIFOLD_FAKE_RECORD_DIR is set). */
async function recordedStdins(projectDir: string): Promise<string[]> {
  const names = (await fsp.readdir(recordDir(projectDir)).catch(() => [] as string[])).filter((name) => /^\d+\.json$/.test(name)).sort();
  return Promise.all(names.map(async (name) => (JSON.parse(await fsp.readFile(path.join(recordDir(projectDir), name), "utf8")) as { stdin: string }).stdin));
}

/** Checks the request is rejected before saving: the message stays in the field, nothing is saved, MSG-001 shows. */
async function expectChatRejected(page: Page, projectDir: string, banner: string) {
  const before = await checksums(planFolder(projectDir));
  const answer = nextPost(page, "/chat/messages");
  await send(page, QUESTION);
  expect((await answer).status()).toBe(409);
  await expectOnlyBanner(page, banner);
  await expect(message(page)).toHaveValue(QUESTION);
  await expect(page.getByText("No messages yet.")).toBeVisible();
  await expect(sendAgain(page)).toHaveCount(0);
  expect(await checksums(planFolder(projectDir))).toEqual(before);
}

/** Checks "Suggest sub-items" is rejected: MSG-001, no panel, the tree byte-equal. */
async function expectSuggestRejected(page: Page, projectDir: string, banner: string) {
  const before = await checksums(planFolder(projectDir));
  const rowsBefore = await treeRows(page);
  const answer = nextPost(page, "/suggestions/request");
  await suggestButton(page).click();
  expect((await answer).status()).toBe(409);
  await expectOnlyBanner(page, banner);
  await expect(page.getByRole("region", { name: "Suggested sub-items" })).toHaveCount(0);
  expect(await treeRows(page)).toEqual(rowsBefore);
  expect(await checksums(planFolder(projectDir))).toEqual(before);
}

const test = ramifoldTest;

test.describe("Claude Code not installed (RAMIFOLD_CLAUDE_CMD=/nicht/vorhanden)", () => {
  test.use({ ramifoldEnv: { RAMIFOLD_CLAUDE_CMD: "/nicht/vorhanden" }, expectedConsoleErrors: [/status of 409/] });

  test("UI-003.error AC-REQ-004-02, DER-35-03: Send is rejected before saving with MSG-001 'not installed'; the message stays in the field", async ({
    page,
    project,
  }) => {
    await seed(project.dir);
    await openEmbedding(page);
    await expectOnlyBanner(page, START_NOT_FOUND);

    await expectChatRejected(page, project.dir, NOT_INSTALLED);
    await expectNoAxeViolations(page);
  });

  test("UI-003.error DER-35-04: Suggest sub-items is rejected with MSG-001 'not installed'; the tree stays byte-equal", async ({ page, project }) => {
    await seed(project.dir);
    await openEmbedding(page);

    await expectSuggestRejected(page, project.dir, NOT_INSTALLED);
    await expectNoAxeViolations(page);
  });

  test("AC-REQ-004-04: adding a node, saving a result as concept and exporting the plan all succeed without Claude Code", async ({
    page,
    project,
  }) => {
    await seed(project.dir);
    await openEmbedding(page);

    await page.getByRole("button", { name: "Add child", exact: true }).click();
    await page.getByRole("dialog").getByRole("textbox", { name: "Title (required)" }).fill("Kandidaten vergleichen");
    await page.getByRole("dialog").getByRole("button", { name: "Add node" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Node added" })).toBeVisible();
    await expect(tree(page).getByRole("row", { name: "2.2.1 Kandidaten vergleichen, No result yet", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.2.1 Kandidaten vergleichen");

    await page.getByRole("button", { name: "Edit result", exact: true }).click();
    await page.getByRole("textbox", { name: "Result (Markdown)" }).fill("Drei Modelle im Vergleich.");
    await page.getByRole("button", { name: "Save as concept" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saved as concept" })).toBeVisible();
    await expect(tree(page).getByRole("row", { name: "2.2.1 Kandidaten vergleichen, Concept", exact: true })).toBeVisible();

    await page.getByRole("banner").getByRole("button", { name: "Export", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Exported to" })).toBeVisible();
    const exported = await fsp.readFile(path.join(planFolder(project.dir), "PLAN.md"), "utf8");
    expect(exported).toContain("Kandidaten vergleichen");
    expect(exported).toContain("Drei Modelle im Vergleich.");
  });
});

test.describe("Claude Code too old (scenario version_old)", () => {
  test.use({ ramifoldEnv: { RAMIFOLD_FAKE_SCENARIO: "version_old" }, expectedConsoleErrors: [/status of 409/] });

  test("UI-003.error DER-35-03, DER-35-04: Send and Suggest sub-items are rejected before saving with MSG-001 'too old'", async ({
    page,
    project,
  }) => {
    await seed(project.dir);
    await openEmbedding(page);

    await expectChatRejected(page, project.dir, TOO_OLD);
    await expectSuggestRejected(page, project.dir, TOO_OLD);
    await expectNoAxeViolations(page);
  });
});


/** The shipped scenarios of fake-claude as data (tools/fake-claude/scenarios.mjs). */
const { fakeScenarios } = (await import(path.resolve("tools/fake-claude/scenarios.mjs"))) as {
  fakeScenarios: Record<string, { default: { actions: unknown[] } }>;
};

/** Instance whose fake-claude answers the first `notSignedInRuns` requests "not signed in", every further one with the demo. */
const notSignedIn = ramifoldTest.extend<{ notSignedInRuns: number }>({
  notSignedInRuns: [1, { option: true }],
  ramifoldEnv: async ({ project, notSignedInRuns }, use) => {
    const scenarioFile = path.join(project.dir, "scenario.json");
    const requests = Array.from({ length: notSignedInRuns }, () => fakeScenarios.not_authenticated!.default);
    await fsp.writeFile(scenarioFile, JSON.stringify({ requests, default: fakeScenarios.demo!.default }));
    await use({ RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile, RAMIFOLD_FAKE_RECORD_DIR: recordDir(project.dir) });
  },
});

notSignedIn.describe("Claude Code not signed in (scenario not_authenticated)", () => {
  notSignedIn(
    "UI-003.error DER-35-03, DER-35-05: the message is saved with the mark 'not sent' and its cause, MSG-001 'not signed in', the field is empty; Send again sends the same message, the mark and the banner go",
    async ({ page, project }) => {
      await seed(project.dir);
      await openEmbedding(page);
      await send(page, QUESTION);

      await expect(notSentMark(page)).toHaveText("not sent – Claude Code is not signed in.", { timeout: 10_000 });
      await expect(notSentMark(page).locator("[data-icon]")).toHaveAttribute("data-icon", "error");
      await expect(chatMessages(page)).toHaveCount(1);
      await expect(chatMessages(page).first()).toContainText(QUESTION);
      await expectOnlyBanner(page, NOT_SIGNED_IN);
      await expect(message(page)).toHaveValue("");
      await expect(chatMessages(page).first().getByRole("button", { name: "Send again" })).toBeVisible();
      await expectNoAxeViolations(page);

      await sendAgain(page).click();
      await expect(chatMessages(page)).toHaveCount(2);
      await expect(chatMessages(page).nth(1)).toContainText(DEMO_LAST, { timeout: 10_000 });
      await expect(chatMessages(page).filter({ hasText: QUESTION })).toHaveCount(1);
      expect(await recordedStdins(project.dir)).toEqual([QUESTION, QUESTION]);
      await expect(notSentMark(page)).toHaveCount(0);
      await expect(sendAgain(page)).toHaveCount(0);
      await expect(page.getByRole("alert")).toHaveCount(0);
    },
  );

  notSignedIn.describe(() => {
    notSignedIn.use({ notSignedInRuns: 2 });
    notSignedIn("UI-003.error DER-35-05: a 'not sent' message that is no longer the latest keeps its mark without Send again", async ({
      page,
      project,
    }) => {
      await seed(project.dir);
      await openEmbedding(page);
      await send(page, QUESTION);
      await expect(notSentMark(page)).toHaveCount(1, { timeout: 10_000 });
      await send(page, SECOND_QUESTION);
      await expect(notSentMark(page)).toHaveCount(2, { timeout: 10_000 });

      await expect(sendAgain(page)).toHaveCount(1);
      await expect(chatMessages(page).nth(1).getByRole("button", { name: "Send again" })).toBeVisible();
      await expect(chatMessages(page).first().locator('.status-badge[data-kind="not_sent"]')).toBeVisible();

      await sendAgain(page).click();
      await expect(chatMessages(page)).toHaveCount(3);
      await expect(chatMessages(page).nth(2)).toContainText(DEMO_LAST, { timeout: 10_000 });
      await expect(chatMessages(page).first().locator('.status-badge[data-kind="not_sent"]')).toHaveText(
        "not sent – Claude Code is not signed in.",
      );
      await expect(chatMessages(page).nth(1).locator(".status-badge")).toHaveCount(0);
      await expect(sendAgain(page)).toHaveCount(0);
    });
  });

  notSignedIn(
    "UI-005.error AC-REQ-004-03, DER-35-04: Suggest sub-items shows MSG-015 with the step to sign in, without Send again; the tree stays byte-equal",
    async ({ page, project }) => {
      await seed(project.dir);
      await openEmbedding(page);
      const before = await checksums(planFolder(project.dir));
      const rowsBefore = await treeRows(page);

      await suggestButton(page).click();
      await expectOnlyBanner(page, MSG_015_NOT_SIGNED_IN);
      await expect(sendAgain(page)).toHaveCount(0);
      await expect(page.getByRole("region", { name: "Suggested sub-items" })).toHaveCount(0);
      expect(await treeRows(page)).toEqual(rowsBefore);
      expect(await checksums(planFolder(project.dir))).toEqual(before);
      await expectNoAxeViolations(page);
    },
  );
});

/**
 * Instance whose Claude Code is a link to fake-claude in the project folder: found and recent enough at the start; the
 * test removes the link, so the next process does not start (`agent_not_found` at the start of the run).
 */
const vanishing = ramifoldTest.extend<{ claudeLink: string }>({
  claudeLink: async ({ project }, use) => {
    const link = path.join(project.dir, "bin", "claude");
    await fsp.mkdir(path.dirname(link), { recursive: true });
    await fsp.symlink(path.resolve("tools/fake-claude/fake-claude.mjs"), link);
    await use(link);
  },
  ramifoldEnv: async ({ claudeLink }, use) => use({ RAMIFOLD_CLAUDE_CMD: claudeLink }),
  expectedConsoleErrors: [/status of 409/],
});

vanishing(
  "UI-003.error DER-35-05, DER-35-07: the process does not start — 'not sent' with its cause and MSG-001 in the requesting window at once; another window shows the finding only after reloading",
  async ({ page, context, project, claudeLink }) => {
    await seed(project.dir);
    const other = await context.newPage();
    await openEmbedding(other);
    await openEmbedding(page);
    await expect(page.getByRole("alert")).toHaveCount(0);

    await fsp.rm(claudeLink);
    await send(page, QUESTION);

    await expect(notSentMark(page)).toHaveText("not sent – Claude Code was not found or could not be started.", { timeout: 10_000 });
    await expectOnlyBanner(page, NOT_INSTALLED);
    await expect(message(page)).toHaveValue("");
    await expect(sendAgain(page)).toBeVisible();
    await expectNoAxeViolations(page);

    // The other window shows nothing of the new finding until it loads the page again (start variant from `connected`).
    await expect(other.getByRole("heading", { level: 1 })).toHaveText("2.2 Embedding-Modell");
    await expect(other.getByRole("alert")).toHaveCount(0);
    await other.reload();
    await expect(other.getByRole("alert")).toHaveText(START_NOT_FOUND);

    // Send again checks Claude Code again before saving: still missing → MSG-001, the message stays "not sent".
    const resend = nextPost(page, "/chat/resend");
    await sendAgain(page).click();
    expect((await resend).status()).toBe(409);
    await expectOnlyBanner(page, NOT_INSTALLED);
    await expect(chatMessages(page)).toHaveCount(1);
    await expect(notSentMark(page)).toHaveCount(1);
  },
);
