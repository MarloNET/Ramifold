import { execFile } from "node:child_process";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { withoutOutline } from "../helpers/plan-outline";
import { startRamifold, type RunningRamifold } from "../helpers/ramifold-process";
import { createTempProject, type TempProject } from "../helpers/temp-project";
import { expect, ramifoldTest } from "./fixtures";

// Proof of the data notice before the first AI request (task #104, story #40): AC-REQ-030-01 to -04, -06 and -07.
// UI-009 (docs/ux/screens/UI-009-data-notice/screen.md) opens before the first "Send" of a project folder; the message
// stays in the field of UI-003 until it is sent. TechSpec 2.11: the confirmation lives in `.ramifold/local/consent.json`
// and never goes with Git, also not with included chats (REQ-050, REQ-051). The mechanics come from #103, #105, #109.
//
// "Nothing sent" is checked three ways: no POST …/chat/messages of the page, no request recorded by fake-claude
// (RAMIFOLD_FAKE_RECORD_DIR outside the project folder, so `git add -A` never sees it) and no chat file.

const run = promisify(execFile);

const test = ramifoldTest.extend<{ recordDir: string }>({
  // eslint-disable-next-line no-empty-pattern -- Playwright fixtures without dependencies take an empty pattern.
  recordDir: async ({}, use) => {
    const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-record-"));
    await use(dir);
    await fsp.rm(dir, { recursive: true, force: true });
  },
  ramifoldEnv: async ({ recordDir }, use) => use({ RAMIFOLD_FAKE_RECORD_DIR: recordDir }),
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RCP1",
  title: "Eigenes produktives RAG",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RCA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RCA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RCA2",
};
const QUESTION = "Welche Datenquellen binden wir zuerst an?";
const SECOND_QUESTION = "Und wie oft aktualisieren wir sie?";
const NODE_ROW = "1 Datenquellen und Ingestion, No result yet";
const NODE_HEADING = "1 Datenquellen und Ingestion";
const CONFIRMED_TEXT = "You confirmed this notice for this project folder.";

async function seed(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: RAG.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: RAG.root, parentId: null, title: RAG.title },
      { id: RAG.n1, parentId: RAG.root, title: "Datenquellen und Ingestion" },
      { id: RAG.n2, parentId: RAG.root, title: "Retrieval" },
    ],
  });
}

const consentFile = (projectFolder: string) => path.join(projectFolder, ".ramifold", "local", "consent.json");
const chatsDir = (projectFolder: string) => path.join(projectFolder, ".ramifold", "plans", RAG.planId, "chats");
const message = (page: Page) => page.getByRole("textbox", { name: "Message" });
const sendButton = (page: Page) => page.getByRole("button", { name: "Send", exact: true });
const chatMessages = (page: Page) => page.getByRole("log").locator(".chat-message");
const dataNotice = (page: Page) => page.getByRole("dialog", { name: "Your content is sent to the AI provider" });
const checkbox = (page: Page) => dataNotice(page).getByRole("checkbox", { name: "I understand and want to continue" });
const dataNoticeLink = (page: Page) => page.getByRole("banner").getByRole("link", { name: "Data notice" });

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

/** Opens the plan of the instance at `baseUrl` and node 1, and waits until the consent of the window is loaded. */
async function openNode(page: Page, baseUrl: string) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`${baseUrl}/plans/${RAG.planId}`);
  await consent;
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: NODE_ROW, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(NODE_HEADING);
}

/** Every POST of the page to …/chat/messages. */
function recordSends(page: Page): string[] {
  const sends: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/chat/messages")) sends.push(request.postData() ?? "");
  });
  return sends;
}

/** The message of every request fake-claude received, without the plan outline, in order. */
async function agentRequests(recordDir: string): Promise<string[]> {
  const names = (await fsp.readdir(recordDir)).filter((name) => /^\d+\.json$/.test(name)).sort((a, b) => parseInt(a) - parseInt(b));
  return Promise.all(names.map(async (name) => withoutOutline((JSON.parse(await fsp.readFile(path.join(recordDir, name), "utf8")) as { stdin: string }).stdin)));
}

const chatFiles = (projectFolder: string) => fsp.readdir(chatsDir(projectFolder)).catch(() => [] as string[]);
const exists = (file: string) =>
  fsp.access(file).then(
    () => true,
    () => false,
  );

/** Fills the message and presses Send; UI-009 must open and the message must stay in the field (UI-003). */
async function sendAndExpectNotice(page: Page, text: string) {
  await message(page).fill(text);
  await sendButton(page).click();
  await expect(dataNotice(page)).toBeVisible();
  await expect(checkbox(page)).not.toBeChecked();
  await expect(dataNotice(page).getByText(CONFIRMED_TEXT)).toHaveCount(0);
  await expect(message(page)).toHaveValue(text);
}

/** Confirms the open UI-009; the remembered message is then sent and answered by fake-claude. */
async function confirmAndExpectSent(page: Page, text: string) {
  await checkbox(page).check();
  await dataNotice(page).getByRole("button", { name: "Continue" }).click();
  await expect(dataNotice(page)).toBeHidden();
  await expect(chatMessages(page).first()).toContainText(text);
  await expect(message(page)).toHaveValue("");
  await expect(chatMessages(page)).toHaveCount(2);
}

/** Sends a message that must go out at once, without UI-009. */
async function sendWithoutNotice(page: Page, text: string, before: number) {
  await message(page).fill(text);
  await sendButton(page).click();
  await expect(chatMessages(page).nth(before)).toContainText(text);
  await expect(dataNotice(page)).toHaveCount(0);
  await expect(chatMessages(page)).toHaveCount(before + 2);
}

test.beforeEach(async ({ project }) => seed(project.dir));

test("AC-REQ-030-01, AC-REQ-030-02: the first message opens UI-009; unconfirmed nothing is sent and the message stays; only after Continue it reaches the agent", async ({
  page,
  project,
  ramifold,
  recordDir,
}) => {
  const sends = recordSends(page);
  await openNode(page, ramifold.url);

  await sendAndExpectNotice(page, QUESTION);
  await expectNoAxeViolations(page);
  // AC-REQ-030-02: the notice stays open without confirmation; nothing leaves Ramifold.
  await page.waitForTimeout(500);
  expect(sends).toEqual([]);
  expect(await agentRequests(recordDir)).toEqual([]);

  // Cancel and ESC do not confirm either; the message stays in the field.
  await dataNotice(page).getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dataNotice(page)).toBeHidden();
  await expect(message(page)).toHaveValue(QUESTION);
  await sendButton(page).click();
  await expect(dataNotice(page)).toBeVisible();
  await checkbox(page).check();
  await page.keyboard.press("Escape");
  await expect(dataNotice(page)).toBeHidden();
  await expect(message(page)).toHaveValue(QUESTION);
  await expect(page.getByText("No messages yet.")).toBeVisible();
  await page.waitForTimeout(500);
  expect(sends).toEqual([]);
  expect(await agentRequests(recordDir)).toEqual([]);
  expect(await chatFiles(project.dir)).toEqual([]);
  expect(await exists(consentFile(project.dir))).toBe(false);

  // AC-REQ-030-01: after the confirmation the message is sent, exactly once.
  await sendButton(page).click();
  await expect(dataNotice(page)).toBeVisible();
  await confirmAndExpectSent(page, QUESTION);
  expect(sends).toEqual([JSON.stringify({ text: QUESTION, references: [] })]);
  await expect.poll(() => agentRequests(recordDir)).toEqual([QUESTION]);
  expect(await exists(consentFile(project.dir))).toBe(true);
});

test("AC-REQ-030-03: after the confirmation and a restart a message is sent without the notice; Data notice still shows it", async ({
  page,
  project,
  ramifold,
  recordDir,
}) => {
  await openNode(page, ramifold.url);
  await sendAndExpectNotice(page, QUESTION);
  await confirmAndExpectSent(page, QUESTION);

  // Leave the page first so that the event stream of the stopped instance does not break off in the browser.
  await page.goto("about:blank");
  await ramifold.stop();
  const restarted = await startRamifold({ folder: project.dir, env: { RAMIFOLD_FAKE_RECORD_DIR: recordDir } });
  try {
    await openNode(page, restarted.url);
    await expect(chatMessages(page)).toHaveCount(2);
    await sendWithoutNotice(page, SECOND_QUESTION, 2);
    await expect.poll(() => agentRequests(recordDir)).toEqual([QUESTION, SECOND_QUESTION]);

    // "jederzeit aufrufbar": Data notice opens the notice in the view mode.
    await dataNoticeLink(page).click();
    await expect(dataNotice(page).getByText(CONFIRMED_TEXT)).toBeVisible();
    await expect(dataNotice(page).getByRole("checkbox")).toHaveCount(0);
    await expectNoAxeViolations(page);
    await dataNotice(page).getByRole("button", { name: "Close" }).click();
    await expect(dataNotice(page)).toHaveCount(0);
  } finally {
    await page.goto("about:blank");
    await restarted.stop();
  }
});

test("AC-REQ-030-04: confirmed in project folder A, a second instance for project folder B shows the notice before its first message", async ({
  page,
  project,
  ramifold,
  recordDir,
}) => {
  // Project folder A: confirmed by sending the first message.
  await openNode(page, ramifold.url);
  await sendAndExpectNotice(page, QUESTION);
  await confirmAndExpectSent(page, QUESTION);
  await page.goto("about:blank");

  // Project folder B with the same plan, in a second instance next to the running one of A.
  const folderB = await createTempProject();
  const recordB = await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-record-"));
  let instanceB: RunningRamifold | undefined;
  try {
    await seed(folderB.dir);
    instanceB = await startRamifold({ folder: folderB.dir, env: { RAMIFOLD_FAKE_RECORD_DIR: recordB } });
    const sends = recordSends(page);
    await openNode(page, instanceB.url);
    await sendAndExpectNotice(page, SECOND_QUESTION);
    await page.waitForTimeout(500);
    expect(sends).toEqual([]);
    expect(await agentRequests(recordB)).toEqual([]);

    await confirmAndExpectSent(page, SECOND_QUESTION);
    await expect.poll(() => agentRequests(recordB)).toEqual([SECOND_QUESTION]);
    // A is unchanged: one request, its confirmation still there.
    await expect.poll(() => agentRequests(recordDir)).toEqual([QUESTION]);
    expect(await exists(consentFile(project.dir))).toBe(true);
  } finally {
    await page.goto("about:blank");
    await instanceB?.stop();
    await folderB.cleanup();
    await fsp.rm(recordB, { recursive: true, force: true });
  }
});

test.describe("Git clone of a versioned project folder", () => {
  // The fixture's project folder is the Git repository the planner versions; its instance confirms the notice.
  test.use({
    project: async ({ scenario }, use) => {
      const project = await createTempProject({ git: true, scenario });
      await use(project);
      await project.cleanup();
    },
  });

  async function cloneAndExpectNotice(page: Page, origin: TempProject, options: { chatsIncluded: boolean }) {
    // Precondition: confirmed in the repository, everything versioned with `git add -A` and `git commit`.
    if (options.chatsIncluded) {
      // README "Include chats in Git": delete the line `plans/*/chats/` from `.ramifold/.gitignore` and commit.
      const gitignore = path.join(origin.dir, ".ramifold", ".gitignore");
      const lines = (await fsp.readFile(gitignore, "utf8")).split("\n");
      await fsp.writeFile(gitignore, lines.filter((line) => line !== "plans/*/chats/").join("\n"));
    }
    await origin.git("add", "-A");
    await origin.git("commit", "--quiet", "-m", "Plan Eigenes produktives RAG");
    const versioned = (await origin.git("ls-files")).split("\n").filter(Boolean);
    expect(versioned).toContain(`.ramifold/plans/${RAG.planId}/plan.json`);
    expect(versioned.filter((file) => file.startsWith(".ramifold/local/"))).toEqual([]);
    const [chatFile] = await chatFiles(origin.dir);
    expect(chatFile).toBeDefined();
    expect(versioned.includes(`.ramifold/plans/${RAG.planId}/chats/${chatFile}`)).toBe(options.chatsIncluded);

    const parent = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-clone-")));
    const clone = path.join(parent, "clone");
    const recordClone = path.join(parent, "record");
    let instance: RunningRamifold | undefined;
    try {
      await run("git", ["clone", "--quiet", origin.dir, clone]);
      await fsp.mkdir(recordClone);
      expect(await exists(consentFile(clone))).toBe(false);
      instance = await startRamifold({ folder: clone, env: { RAMIFOLD_FAKE_RECORD_DIR: recordClone } });

      const sends = recordSends(page);
      await openNode(page, instance.url);
      // With included chats the clone shows the chat of the repository.
      const answers = chatMessages(page).and(page.locator('[data-sender="ai"]'));
      const before = options.chatsIncluded ? 1 : 0;
      await expect(chatMessages(page).filter({ hasText: QUESTION })).toHaveCount(before);
      await expect(answers).toHaveCount(before);
      await sendAndExpectNotice(page, SECOND_QUESTION);
      await expectNoAxeViolations(page);
      await page.waitForTimeout(500);
      expect(sends).toEqual([]);
      expect(await agentRequests(recordClone)).toEqual([]);

      await checkbox(page).check();
      await dataNotice(page).getByRole("button", { name: "Continue" }).click();
      await expect(dataNotice(page)).toBeHidden();
      await expect(chatMessages(page).filter({ hasText: SECOND_QUESTION })).toHaveCount(1);
      await expect(answers).toHaveCount(before + 1);
      expect(sends).toEqual([JSON.stringify({ text: SECOND_QUESTION, references: [] })]);
      await expect.poll(() => agentRequests(recordClone)).toEqual([SECOND_QUESTION]);
      // The confirmation of the clone stays local as well.
      expect(await exists(consentFile(clone))).toBe(true);
      expect((await run("git", ["status", "--porcelain", "--untracked-files=all", "--ignored=no"], { cwd: clone })).stdout).not.toContain(
        "consent.json",
      );
    } finally {
      await page.goto("about:blank");
      await instance?.stop();
      await fsp.rm(parent, { recursive: true, force: true });
    }
  }

  /** Confirms the notice in the repository by sending the first message, then stops its instance. */
  async function confirmInRepository(page: Page, ramifold: RunningRamifold, project: TempProject) {
    await openNode(page, ramifold.url);
    await sendAndExpectNotice(page, QUESTION);
    await confirmAndExpectSent(page, QUESTION);
    expect(await exists(consentFile(project.dir))).toBe(true);
    await page.goto("about:blank");
    await ramifold.stop();
  }

  test("AC-REQ-030-06: a clone of the repository with the confirmed notice shows UI-009 before its first message; sent only after Continue", async ({
    page,
    project,
    ramifold,
  }) => {
    await confirmInRepository(page, ramifold, project);
    await cloneAndExpectNotice(page, project, { chatsIncluded: false });
  });

  test("AC-REQ-030-07: with included chats (REQ-051) a clone still shows UI-009 before its first message", async ({
    page,
    project,
    ramifold,
  }) => {
    await confirmInRepository(page, ramifold, project);
    await cloneAndExpectNotice(page, project, { chatsIncluded: true });
  });
});
