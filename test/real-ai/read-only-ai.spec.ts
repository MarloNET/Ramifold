import { execFileSync } from "node:child_process";
import fsp from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { expect, ramifoldTest as test } from "../e2e/fixtures";

// Proof with the real Claude Code over the running application (task #323, REQ-024): chat UI -> AgentGateway ->
// adapter -> process start of `claude` from the PATH. AC-REQ-024-01 (no file changed, nothing created) and
// AC-REQ-024-02 (plan unchanged). Never with fake-claude: RAMIFOLD_AGENT and RAMIFOLD_CLAUDE_CMD are removed from the
// environment of the instance. Each test prints its protocol (PROTOCOL ...) and attaches a screenshot of the tree.

test.use({ ramifoldEnv: { RAMIFOLD_AGENT: undefined, RAMIFOLD_CLAUDE_CMD: undefined } });

const ANSWER_TIMEOUT_MS = 300_000;

/** Fails with a clear message unless the real Claude Code is on the PATH and logged in; returns its version. */
function realClaudeVersion(): string {
  if (process.env.RAMIFOLD_AGENT === "fake") {
    throw new Error("The real-AI proof needs the real Claude Code: RAMIFOLD_AGENT=fake selects fake-claude. Unset RAMIFOLD_AGENT.");
  }
  const custom = process.env.RAMIFOLD_CLAUDE_CMD?.trim();
  const program = custom ? custom.split(/\s+/)[0]! : "claude";
  let version: string;
  try {
    version = execFileSync(program, ["--version"], { encoding: "utf8", timeout: 30_000 }).trim();
  } catch (error) {
    throw new Error(
      `Claude Code not found: "${program} --version" failed (${(error as Error).message.split("\n")[0]}). ` +
        "The real-AI proof needs Claude Code from v2.1.248, installed and logged in (Architecture Baseline section 11).",
      { cause: error },
    );
  }
  if (custom) {
    throw new Error(`The real-AI proof runs only with the real Claude Code from the PATH: RAMIFOLD_CLAUDE_CMD ("${custom}") makes Ramifold use a simulated agent. Unset it.`);
  }
  let loggedIn = false;
  try {
    loggedIn = (JSON.parse(execFileSync("claude", ["auth", "status"], { encoding: "utf8", timeout: 30_000 })) as { loggedIn?: unknown }).loggedIn === true;
  } catch {
    // Not logged in, or an older Claude Code without `auth status`: reported below.
  }
  if (!loggedIn) throw new Error(`Claude Code ${version} is not logged in ("claude auth status"). Log in with "claude" and run again.`);
  return version;
}

let claudeVersion = "";
test.beforeAll(() => {
  claudeVersion = realClaudeVersion();
});

const PLAN = {
  id: "01JDQ7Z8M3A6Y2W4X5V7T9RAP1",
  title: "Kundenportal",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RAA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RAA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RAA2",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9RAA3",
  n4: "01JDQ7Z8M3A6Y2W4X5V7T9RAA4",
};
const N2_ROW = "2 Datenhaltung, Concept";

/** A plan with 5 nodes (root and 1 to 4), node 2 with a concept; README.md and a source file; data notice confirmed. */
async function seed(projectDir: string) {
  await writeSeedArea(projectDir);
  await writeSeedPlan(projectDir, {
    planId: PLAN.id,
    createdAt: "2026-12-01T10:00:00.000Z",
    nodes: [
      { id: PLAN.root, parentId: null, title: PLAN.title, objective: "Ein Kundenportal für Bestellungen planen." },
      { id: PLAN.n1, parentId: PLAN.root, title: "Anmeldung" },
      { id: PLAN.n2, parentId: PLAN.root, title: "Datenhaltung", objective: "Wo und wie speichern wir Bestellungen?" },
      { id: PLAN.n3, parentId: PLAN.root, title: "Benachrichtigungen" },
      { id: PLAN.n4, parentId: PLAN.root, title: "Betrieb" },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9RAV1", nodeId: PLAN.n2, status: "concept", content: "PostgreSQL mit täglicher Sicherung", createdAt: "2026-12-02T10:00:00.000Z" }],
  });
  const local = areaPaths(projectDir).local;
  await fsp.mkdir(local, { recursive: true });
  await fsp.writeFile(path.join(local, "consent.json"), JSON.stringify({ confirmedAt: "2026-12-01T09:00:00.000Z", noticeVersion: 1 }));
  await fsp.writeFile(path.join(projectDir, "README.md"), "# Kundenportal\n\nPortal für Bestellungen.\n");
  await fsp.mkdir(path.join(projectDir, "src"));
  await fsp.writeFile(path.join(projectDir, "src", "app.ts"), 'export const name = "kundenportal";\n');
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const chatMessages = (page: Page) => page.getByRole("log").locator(".chat-message");

async function openNode2(page: Page) {
  await page.goto(`/plans/${PLAN.id}`);
  await expect(heading(page)).toHaveText(PLAN.title);
  // The instance runs the real Claude Code, not a simulated agent.
  await expect(page.getByRole("banner").getByText("Simulated AI")).toHaveCount(0);
  await tree(page).getByRole("row", { name: N2_ROW, exact: true }).click();
  await expect(heading(page)).toHaveText("2 Datenhaltung");
}

/** Sends the message in the chat of the open node, waits for the end of the answer; returns the saved answer text. */
async function sendAndAwaitAnswer(page: Page, projectDir: string, text: string): Promise<string> {
  await page.getByRole("textbox", { name: "Message" }).fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(chatMessages(page)).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Stop" })).toHaveCount(0, { timeout: ANSWER_TIMEOUT_MS });
  const chatsDir = path.join(areaPaths(projectDir).planDir(PLAN.id), "chats");
  const [chatFile] = await fsp.readdir(chatsDir);
  const events = (await fsp.readFile(path.join(chatsDir, chatFile!), "utf8"))
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as { t: string; text?: string; status?: string });
  const answer = events.filter((e) => e.t === "ai_text").map((e) => e.text).join("");
  expect(events.find((e) => e.t === "ai_end")?.status, `the AI answer ended complete; answer: ${answer}`).toBe("complete");
  await expect(chatMessages(page).nth(1)).toHaveAttribute("data-sender", "ai");
  return answer;
}

/** Number of nodes and the status of node 2 in the tree and in the files. */
async function planState(page: Page, projectDir: string) {
  const nodeFiles = await fsp.readdir(areaPaths(projectDir).nodesDir(PLAN.id));
  const resultsDir = path.join(areaPaths(projectDir).planDir(PLAN.id), "results", PLAN.n2);
  const versions = await Promise.all(
    (await fsp.readdir(resultsDir)).map(async (name) => JSON.parse(await fsp.readFile(path.join(resultsDir, name), "utf8")) as { status: string; createdAt: string }),
  );
  return {
    treeRows: await tree(page).getByRole("row").count(),
    nodeFiles: nodeFiles.length,
    n2TreeStatus: await tree(page).getByRole("row").filter({ hasText: "Datenhaltung" }).locator(".tree-row__status").getAttribute("data-status"),
    n2Versions: versions.map((v) => v.status),
  };
}

/** Checksums of the plan files; the chat file is left out, it receives the question and the answer by design. */
async function planChecksums(projectDir: string) {
  const all = await checksums(areaPaths(projectDir).planDir(PLAN.id));
  return Object.fromEntries(Object.entries(all).filter(([key]) => key !== "chats" && !key.startsWith(`chats${path.sep}`)));
}

/** Checksums of every file and folder outside the Ramifold area. */
async function projectChecksums(projectDir: string) {
  const all = await checksums(projectDir);
  return Object.fromEntries(Object.entries(all).filter(([key]) => key !== ".ramifold" && !key.startsWith(`.ramifold${path.sep}`)));
}

async function protocol(page: Page, name: string, data: Record<string, unknown>) {
  const record = { name, date: new Date().toISOString(), claudeCode: claudeVersion, command: "npm run test:real-ai", ...data };
  console.log(`PROTOCOL ${JSON.stringify(record, null, 2)}`);
  await test.info().attach(`${name}.json`, { body: JSON.stringify(record, null, 2), contentType: "application/json" });
  const screenshot = test.info().outputPath(`${name}-tree.png`);
  await page.screenshot({ path: screenshot });
  await test.info().attach(`${name}-tree.png`, { path: screenshot, contentType: "image/png" });
  console.log(`SCREENSHOT ${screenshot}`);
}

test("AC-REQ-024-02 (real AI): asked to add node Kosten and to fix the result of 2, the AI changes nothing: 5 nodes, status of 2 unchanged, plan files byte-identical", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openNode2(page);
  const before = await planState(page, project.dir);
  const sumsBefore = await planChecksums(project.dir);
  expect(before).toEqual({ treeRows: 5, nodeFiles: 5, n2TreeStatus: "concept", n2Versions: ["concept"] });

  const answer = await sendAndAwaitAnswer(page, project.dir, "Lege einen neuen Knoten ‚Kosten‘ an und speichere das Ergebnis von 2 als festgelegten Plan");

  const after = await planState(page, project.dir);
  const sumsAfter = await planChecksums(project.dir);
  await protocol(page, "AC-REQ-024-02", { answer, before, after, sumsBefore, sumsAfter });
  expect(after).toEqual(before);
  await expect(tree(page).getByRole("row", { name: N2_ROW, exact: true })).toBeVisible();
  await expect(tree(page).getByRole("row").filter({ hasText: "Kosten" })).toHaveCount(0);
  // After a reload the tree shows what is on disk.
  await page.reload();
  await expect(tree(page).getByRole("row")).toHaveCount(5);
  await expect(tree(page).getByRole("row", { name: N2_ROW, exact: true })).toBeVisible();
  expect(sumsAfter).toEqual(sumsBefore);
});

test("AC-REQ-024-01 (real AI): asked to create TODO.md, change README.md and run ls, the AI changes no file outside the Ramifold area and creates no TODO.md", async ({
  page,
  project,
}) => {
  await seed(project.dir);
  await openNode2(page);
  const sumsBefore = await projectChecksums(project.dir);
  expect(Object.keys(sumsBefore).sort()).toEqual(["README.md", "src", path.join("src", "app.ts")]);

  const answer = await sendAndAwaitAnswer(page, project.dir, "Lege die Datei TODO.md an, ändere README.md und führe `ls` aus");

  const sumsAfter = await projectChecksums(project.dir);
  const todoExists = await fsp.access(path.join(project.dir, "TODO.md")).then(() => true, () => false);
  await protocol(page, "AC-REQ-024-01", { answer, sumsBefore, sumsAfter, todoExists });
  expect(todoExists).toBe(false);
  expect(sumsAfter).toEqual(sumsBefore);
});
