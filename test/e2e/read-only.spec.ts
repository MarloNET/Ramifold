import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page, Request } from "@playwright/test";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { startRamifold } from "../helpers/ramifold-process";
import { createTempProject, type TempProject } from "../helpers/temp-project";
import { addSelectedButton, expect, expectGreyedOutActions, expectMessage, nodeAction, openNodeMenu, ramifoldTest, suggestionsDialog } from "./fixtures";

// The state "read-only" in the window (task #140, story #63): MSG-005 in the banner strip with "Affected: <number>
// <title>", the mark "Read-only" in the header, all changing actions `aria-disabled`, reading and navigating stay
// usable, open dialogs keep their text with MSG-005 and a disabled confirmation. Changes from outside with real git
// (`git pull`, `git checkout`) and by hand. docs/ux/screens/UI-003-workspace/screen.md (read-only, "Dialoge im Zustand
// read-only"), UI-004, UI-005, UI-006, UI-007, UI-010; TechSpec 2.12. AC-REQ-074-01, AC-REQ-074-03, DER-63-01,
// DER-63-02, DER-63-05, DER-63-06.

const SUGGESTIONS = [
  { title: "Hybrid-Suche", objective: "Volltext und Vektoren kombinieren." },
  { title: "Reranking", objective: "Treffer neu ordnen." },
];

const test = ramifoldTest.extend({
  // A Git repository: the changes from outside come from `git pull` and `git checkout`.
  project: async ({ scenario }, use) => {
    const project = await createTempProject({ git: true, scenario });
    await use(project);
    await project.cleanup();
  },
  // fake-claude answers every request with the suggestions (a summary takes the same text as its draft).
  ramifoldEnv: async ({ project }, use) => {
    const text = JSON.stringify({ suggestions: SUGGESTIONS });
    const scenario = { requests: [], default: { actions: [{ type: "init" }, { type: "reply", parts: 1, partMs: 50, text }] } };
    const scenarioFile = path.join(project.dir, "scenario.json");
    await fsp.writeFile(scenarioFile, JSON.stringify(scenario));
    await use({ RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile });
  },
});
// The browser logs every 409 answer as a console error.
test.use({ expectedConsoleErrors: [/status of 409/] });

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RRP1",
  title: "Eigenes produktives RAG",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RRA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RRA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RRA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RRA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RRA4",
};
const MONITORING = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9RRP2", root: "01JDQ7Z8M3A6Y2W4X5V7T9RRB0" };

const MSG_005 =
  '"Eigenes produktives RAG" was changed outside Ramifold. What this window shows may be out of date. Nothing was saved, and this project is read-only until you restart Ramifold. Copy any text you want to keep now: restarting discards everything that is not saved, including the text in this window. Reloading this window is not enough. Then restart Ramifold in the terminal to load the changed version.';

/** Seeds both plans, confirms the data notice and commits the plans. */
async function seed(project: TempProject) {
  await writeSeedArea(project.dir);
  await writeSeedPlan(project.dir, {
    planId: RAG.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: RAG.root, parentId: null, title: RAG.title, position: "a0" },
      { id: RAG.n1, parentId: RAG.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: RAG.n2, parentId: RAG.root, title: "Retrieval", position: "a1", objective: "Retrieval planen" },
      { id: RAG.n21, parentId: RAG.n2, title: "Chunking", position: "a0" },
      { id: RAG.n22, parentId: RAG.n2, title: "Embedding-Modell", position: "a1" },
    ],
  });
  await writeSeedPlan(project.dir, {
    planId: MONITORING.planId,
    createdAt: "2026-11-04T10:00:00.000Z",
    nodes: [{ id: MONITORING.root, parentId: null, title: "Monitoring-Konzept" }],
  });
  const local = areaPaths(project.dir).local;
  await fsp.mkdir(local, { recursive: true });
  await fsp.writeFile(path.join(local, "consent.json"), JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
  await project.git("add", "-A");
  await project.git("commit", "--quiet", "-m", "plans");
}

const planDir = (project: TempProject) => areaPaths(project.dir).planDir(RAG.planId);
const nodeFile = (dir: string, nodeId: string) => path.join(dir, ".ramifold", "plans", RAG.planId, "nodes", `${nodeId}.json`);
const errorLog = (project: TempProject) => fsp.readFile(areaPaths(project.dir).errorsLog, "utf8").catch(() => "");

/** Changes the title of a node file, as an editor or a commit would. */
async function retitle(file: string, title: string) {
  const node = JSON.parse(await fsp.readFile(file, "utf8")) as Record<string, unknown>;
  await fsp.writeFile(file, `${JSON.stringify({ ...node, title }, null, 2)}\n`);
}

/** In a clone of the repository 2.2 becomes "Modell X", is committed, and `git pull` brings it to the project folder. */
async function pullModelX(project: TempProject) {
  const clone = await createTempProject();
  try {
    await clone.git("clone", "--quiet", project.dir, "repo");
    const repo = path.join(clone.dir, "repo");
    await clone.git("-C", repo, "config", "user.email", "test@example.invalid");
    await clone.git("-C", repo, "config", "user.name", "Ramifold Test");
    await retitle(nodeFile(repo, RAG.n22), "Modell X");
    await clone.git("-C", repo, "commit", "--quiet", "-am", "Modell X");
    await project.git("pull", "--quiet", "--no-rebase", repo, "main");
  } finally {
    await clone.cleanup();
  }
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const row = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
/** MSG-005 of the window: in the banner strip above the three columns (TechSpec 2.19 "Aufbau", DER-353-02). */
const windowBanner = (page: Page) => page.locator(".banner-strip > .banner");
const readOnlyMark = (page: Page) => page.getByRole("banner").getByText("Read-only", { exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

async function attachScreenshot(page: Page, state: string) {
  const { width } = page.viewportSize()!;
  await test.info().attach(`${state}@${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
}

/** Changing requests (not GET) the page sends from now on. */
function recordWrites(page: Page): Request[] {
  const writes: Request[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/") && request.method() !== "GET") writes.push(request);
  });
  return writes;
}

async function openPlan(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
  await expect(heading(page)).toHaveText(RAG.title);
}

async function openNode(page: Page, rowName: string, title: string) {
  await row(page, rowName).click();
  await expect(heading(page)).toHaveText(title);
}

/** MSG-005 with the error symbol and, when given, the line "Affected: …". */
async function expectMsg005(banner: ReturnType<Page["locator"]>, affected: string | null) {
  await expect(banner).toHaveAttribute("role", "alert");
  await expect(banner.locator("[data-icon]")).toHaveAttribute("data-icon", "error");
  await expect(banner.locator("p").first()).toHaveText(MSG_005);
  if (affected === null) await expect(banner.locator("p")).toHaveCount(1);
  else await expect(banner.locator("p").nth(1)).toHaveText(`Affected: ${affected}`);
}

test("AC-REQ-074-01, DER-63-05, UI-004 read-only: after git pull, Save as concept saves nothing, names 2 Retrieval, keeps the text in the read-only editor; no terminal line, no error log entry", async ({
  page,
  project,
  ramifold,
}) => {
  await seed(project);
  await openPlan(page);
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
  await button(page, "Edit result").click();
  const field = page.getByRole("textbox", { name: "Result (Markdown)" });
  await field.fill("Hybrid-Suche");

  await pullModelX(project);
  const afterPull = await checksums(planDir(project));
  const stdout = ramifold.stdout();
  const stderr = ramifold.stderr();
  const answer = page.waitForResponse((response) => response.url().endsWith("/results"));
  await button(page, "Save as concept").click();
  expect((await answer).status()).toBe(409);

  await expectMsg005(windowBanner(page), "2 Retrieval");
  await expect(readOnlyMark(page)).toBeVisible();
  await expect(field).toHaveValue("Hybrid-Suche");
  await expect(field).toHaveAttribute("readonly", "");
  // MSG-005 in the dialog as well, because the banner of the window is behind it.
  await expectMsg005(page.getByRole("dialog", { name: "Edit result" }).getByRole("alert"), "2 Retrieval");
  for (const name of ["Save as concept", "Save as fixed plan", "Discard draft"]) {
    await expect(page.getByRole("dialog", { name: "Edit result", exact: true }).getByRole("button", { name, exact: true })).toHaveAttribute("aria-disabled", "true");
  }
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-004.read-only");

  // Neither the disabled buttons nor Ctrl+S send anything; the text stays.
  const writes = recordWrites(page);
  await button(page, "Save as fixed plan").click({ force: true });
  await page.getByRole("dialog", { name: "Edit result", exact: true }).getByRole("button", { name: "Discard draft" }).click({ force: true });
  await field.press("ControlOrMeta+s");
  await expect(field).toHaveValue("Hybrid-Suche");
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  expect(writes.map((request) => request.url())).toEqual([]);

  // "Close" works and keeps the text; the read mode opens, with "Edit" disabled.
  const foot = page.locator(".modal-dialog__foot");
  await foot.getByRole("button", { name: "Close" }).click();
  await expect(page.getByText("You have unsaved changes to this result.")).toBeVisible();
  await button(page, "Open result in large view").click();
  await expectMsg005(page.getByRole("dialog", { name: "Result", exact: true }).getByRole("alert"), "2 Retrieval");
  for (const name of ["Edit", "Summarize with AI"]) await expect(foot.getByRole("button", { name, exact: true })).toHaveAttribute("aria-disabled", "true");
  await expectNoAxeViolations(page);

  expect(await checksums(planDir(project))).toEqual(afterPull);
  expect(ramifold.stdout()).toBe(stdout);
  expect(ramifold.stderr()).toBe(stderr);
  expect(await errorLog(project)).toBe("");
});

test("AC-REQ-074-03, DER-63-06 (UI-006): after git checkout, Add child Hybrid Search under 2 creates nothing; the dialog keeps the text with MSG-005 and a disabled Add node, Cancel stays active", async ({
  page,
  project,
  ramifold,
}) => {
  await seed(project);
  await project.git("checkout", "--quiet", "-b", "other");
  await retitle(nodeFile(project.dir, RAG.n21), "Chunking (Branch)");
  await project.git("commit", "--quiet", "-am", "other state");
  await project.git("checkout", "--quiet", "main");
  await openPlan(page);
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");

  await project.git("checkout", "--quiet", "other");
  const branchState = await checksums(planDir(project));
  const stdout = ramifold.stdout();
  const stderr = ramifold.stderr();
  await button(page, "Add child").click();
  const dialog = page.getByRole("dialog", { name: "Add child to 2 Retrieval" });
  const title = dialog.getByRole("textbox", { name: "Title (required)" });
  await title.fill("Hybrid Search");
  const answer = page.waitForResponse((response) => response.request().method() === "POST" && response.url().endsWith("/nodes"));
  await dialog.getByRole("button", { name: "Add node" }).click();
  expect((await answer).status()).toBe(409);

  await expectMsg005(dialog.getByRole("alert"), "2 Retrieval");
  await expect(dialog.getByRole("button", { name: "Add node" })).toHaveAttribute("aria-disabled", "true");
  await expect(title).toHaveValue("Hybrid Search");
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-006.read-only");

  const writes = recordWrites(page);
  await dialog.getByRole("button", { name: "Add node" }).click({ force: true });
  await title.press("ControlOrMeta+Enter");
  await expect(dialog).toBeVisible();
  expect(writes).toEqual([]);

  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
  await expectMsg005(windowBanner(page), "2 Retrieval");
  await expect(readOnlyMark(page)).toBeVisible();
  await expect(tree(page).getByRole("row").filter({ hasText: "Hybrid Search" })).toHaveCount(0);
  expect(await checksums(planDir(project))).toEqual(branchState);
  expect(ramifold.stdout()).toBe(stdout);
  expect(ramifold.stderr()).toBe(stderr);
  expect(await errorLog(project)).toBe("");
});

test("UI-003.read-only (DER-63-01, DER-63-02, UIP-12-02): found on opening a node, MSG-005 stands in the banner strip and stays on node change, the header says Read-only, every changing action is aria-disabled, reading and navigating stay usable", async ({
  page,
  project,
}) => {
  await seed(project);
  await openPlan(page);
  await expect(windowBanner(page)).toHaveCount(0);
  await expect(readOnlyMark(page)).toHaveCount(0);

  await pullModelX(project);
  await row(page, "2.2 Embedding-Modell, No result yet").click();

  // The loaded state stays: 2.2 keeps its title, nothing is loaded again.
  await expect(heading(page)).toHaveText("2.2 Embedding-Modell");
  await expectMsg005(windowBanner(page), null);
  const bannerBox = (await windowBanner(page).boundingBox())!;
  for (const column of [".workspace__plan", ".workspace__chat", ".workspace__result"]) {
    expect((await page.locator(column).boundingBox())!.y).toBeGreaterThanOrEqual(bannerBox.y + bannerBox.height);
  }
  await expect(readOnlyMark(page)).toBeVisible();
  await expect(readOnlyMark(page).locator("[data-icon]")).toHaveAttribute("data-icon", "locked");
  const disabled = ["Add child", "Suggest sub-items", "Send", "Edit result", "Summarize with AI"];
  for (const name of disabled) await expect(button(page, name)).toHaveAttribute("aria-disabled", "true");
  // Every entry of the ⋯ menu is disabled (TechSpec 2.19 "Knotenkopf").
  const menu = await openNodeMenu(page);
  await expect(menu.getByRole("menuitem")).toHaveText(["Rename", "Edit objective", "Move up", "Move down", "Delete node …"]);
  for (const item of await menu.getByRole("menuitem").all()) await expect(item).toHaveAttribute("aria-disabled", "true");
  for (const item of await menu.getByRole("menuitem").all()) await item.click({ force: true });
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  // The message field keeps its text to copy.
  const message = page.getByRole("textbox", { name: "Message" });
  await message.fill("Welche Modelle sind lokal nutzbar?");
  // UI polish at 1280 px (task #449, UIP-12-02; mockup docs/ux/redesign/UI-003-read-only.png): visibly greyed out.
  await expectGreyedOutActions(page, disabled);
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-003.read-only");

  // Disabled actions do nothing: no dialog, no request.
  const writes = recordWrites(page);
  for (const name of disabled) await button(page, name).click({ force: true });
  await message.press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expectMessage(message, "Welche Modelle sind lokal nutzbar?");
  expect(writes).toEqual([]);

  // Navigating with the keyboard opens 2.1; the banner and the mark stay.
  await row(page, "2.2 Embedding-Modell, No result yet").focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(heading(page)).toHaveText("2.1 Chunking");
  await expectMsg005(windowBanner(page), null);
  await expect(readOnlyMark(page)).toBeVisible();
  await expect(button(page, "Add child")).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByText("Retrieval planen")).toHaveCount(0);
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
  await expect(page.getByText("Retrieval planen")).toBeVisible();

  // "Show context" and "Data notice" stay usable.
  await button(page, "Show context").click();
  await expect(page.getByRole("dialog", { name: "Context for 2 Retrieval" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("banner").getByRole("link", { name: "Data notice" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(writes).toEqual([]);

  // "Projects", opening another plan and creating a plan are not affected (AC-REQ-074-06, UI-002).
  await page.getByRole("link", { name: "Projects" }).click();
  await page.getByRole("link", { name: "Monitoring-Konzept" }).click();
  await expect(heading(page)).toHaveText("Monitoring-Konzept");
  await expect(windowBanner(page)).toHaveCount(0);
  await expect(readOnlyMark(page)).toHaveCount(0);
  await expect(button(page, "Add child")).not.toHaveAttribute("aria-disabled", "true");
  await page.getByRole("link", { name: "Projects" }).click();
  await button(page, "New project").click();
  const create = page.getByRole("dialog", { name: "New project" });
  await create.getByRole("textbox", { name: "Title (required)" }).fill("Neues Vorhaben");
  await expect(create.getByRole("alert")).toHaveCount(0);
  await create.getByRole("button", { name: "Create project" }).click();
  await expect(heading(page)).toHaveText("Neues Vorhaben");
  await expect(windowBanner(page)).toHaveCount(0);
  await expect(readOnlyMark(page)).toHaveCount(0);

  // Back in the changed plan the state is still there.
  await page.getByRole("link", { name: "Projects" }).click();
  await page.getByRole("link", { name: RAG.title }).click();
  await expect(heading(page)).toHaveText(RAG.title);
  await expectMsg005(windowBanner(page), null);
  await expect(readOnlyMark(page)).toBeVisible();
});

test("DER-63-06 (UI-007): Delete permanently after a change from outside deletes nothing; the dialog shows MSG-005 with Affected 2.2, the button is disabled, Cancel stays active", async ({
  page,
  project,
}) => {
  await seed(project);
  await openPlan(page);
  await openNode(page, "2.2 Embedding-Modell, No result yet", "2.2 Embedding-Modell");
  await (await nodeAction(page, "Delete node …")).click();
  const dialog = page.getByRole("alertdialog", { name: "Delete 2.2 Embedding-Modell?" });
  await expect(dialog).toBeVisible();

  await pullModelX(project);
  const afterPull = await checksums(planDir(project));
  const deletePermanently = dialog.getByRole("button", { name: "Delete permanently" });
  const answer = page.waitForResponse((response) => response.request().method() === "DELETE");
  await deletePermanently.click();
  expect((await answer).status()).toBe(409);

  await expectMsg005(dialog.getByRole("alert"), "2.2 Embedding-Modell");
  await expect(deletePermanently).toHaveAttribute("aria-disabled", "true");
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-007.read-only");
  const writes = recordWrites(page);
  await deletePermanently.click({ force: true });
  await expect(dialog).toBeVisible();
  expect(writes).toEqual([]);

  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toHaveCount(0);
  await expectMsg005(windowBanner(page), "2.2 Embedding-Modell");
  await expect(row(page, "2.2 Embedding-Modell, No result yet")).toBeVisible();
  expect(await checksums(planDir(project))).toEqual(afterPull);
});

test("DER-63-06 (UI-005): Add selected after a change from outside creates nothing; the dialog shows MSG-005, Add selected, Discard and Discard all are disabled, Close is not, the cards keep their text", async ({
  page,
  project,
}) => {
  await seed(project);
  await openPlan(page);
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
  await button(page, "Suggest sub-items").click();
  const panel = suggestionsDialog(page);
  const card = panel.getByRole("group", { name: "Suggestion 1", exact: true });
  const title = card.getByRole("textbox", { name: "Title (required)" });
  await expect(title).toHaveValue("Hybrid-Suche");
  await title.fill("Hybrid-Suche (BM25)");

  await retitle(nodeFile(project.dir, RAG.n1), "Datenquellen (von Hand)");
  const afterChange = await checksums(planDir(project));
  const answer = page.waitForResponse((response) => response.url().endsWith("/suggestions/accept"));
  await addSelectedButton(page).click();
  expect((await answer).status()).toBe(409);

  await expectMsg005(panel.getByRole("alert"), "2 Retrieval");
  await expectMsg005(windowBanner(page), "2 Retrieval");
  for (const name of ["Add selected (2)", "Discard all"]) await expect(panel.getByRole("button", { name, exact: true })).toHaveAttribute("aria-disabled", "true");
  for (const each of await panel.getByRole("button", { name: "Discard", exact: true }).all()) await expect(each).toHaveAttribute("aria-disabled", "true");
  await expect(panel.getByRole("group")).toHaveCount(2);
  await expect(title).toHaveValue("Hybrid-Suche (BM25)");
  await expect(panel.getByRole("group", { name: "Suggestion 2", exact: true }).getByRole("textbox", { name: "Title (required)" })).toHaveValue("Reranking");
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-005.read-only");

  const writes = recordWrites(page);
  await addSelectedButton(page).click({ force: true });
  await panel.getByRole("button", { name: "Discard all" }).click({ force: true });
  await card.getByRole("button", { name: "Discard" }).click({ force: true });
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(page.getByRole("dialog", { name: "Discard all suggestions?" })).toHaveCount(0);
  await expect(panel.getByRole("group")).toHaveCount(2);
  await panel.locator(".modal-dialog__foot").getByRole("button", { name: "Close" }).click();
  await expect(panel).toHaveCount(0);
  expect(writes).toEqual([]);
  expect(await checksums(planDir(project))).toEqual(afterChange);
});

test("DER-63-06 (UI-010): found while the replace dialog is open, it stays open with MSG-005, Summarize and replace is disabled and sends nothing, Keep my draft closes it", async ({
  page,
  project,
}) => {
  await seed(project);
  await openPlan(page);
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
  // Node 2 gets an AI draft while the window shows 2.1; back at 2 the info banner of the draft shows.
  await button(page, "Summarize with AI").click();
  await openNode(page, "2.1 Chunking, No result yet", "2.1 Chunking");
  const drafted = row(page, "2 Retrieval, No result yet, Draft");
  await expect(drafted).toBeVisible();
  await openNode(page, "2 Retrieval, No result yet, Draft", "2 Retrieval");
  await expect(button(page, "Summarize with AI")).not.toHaveAttribute("aria-disabled", "true");

  // "Move up" is answered only after the dialog is open; the server then finds the change from outside.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/move", async (route) => {
    await held;
    await route.continue();
  });
  await (await nodeAction(page, "Move up")).click();
  await retitle(nodeFile(project.dir, RAG.n1), "Datenquellen (von Hand)");
  await button(page, "Summarize with AI").click();
  const dialog = page.getByRole("alertdialog", { name: "Replace the unsaved draft?" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  const answer = page.waitForResponse((response) => response.url().endsWith("/move"));
  release();
  expect((await answer).status()).toBe(409);

  await expectMsg005(dialog.getByRole("alert"), "2 Retrieval");
  const replace = dialog.getByRole("button", { name: "Summarize and replace" });
  await expect(replace).toHaveAttribute("aria-disabled", "true");
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-010.read-only");

  const writes = recordWrites(page);
  await replace.click({ force: true });
  await expect(dialog).toBeVisible();
  expect(writes).toEqual([]);
  await dialog.getByRole("button", { name: "Keep my draft" }).click();
  await expect(dialog).toHaveCount(0);
  await expectMsg005(windowBanner(page), "2 Retrieval");
  await expect(button(page, "Summarize with AI")).toHaveAttribute("aria-disabled", "true");
});

// Task #141: after a restart the state on disk counts (AC-REQ-074-02); another plan stays writable (AC-REQ-074-06).

/** In a clone 2.2 gets the fixed plan "Modell X" (AC-REQ-074-01), is committed, and `git pull` brings it to the project folder. */
async function pullFixedPlanModelX(project: TempProject) {
  const clone = await createTempProject();
  try {
    await clone.git("clone", "--quiet", project.dir, "repo");
    const repo = path.join(clone.dir, "repo");
    await clone.git("-C", repo, "config", "user.email", "test@example.invalid");
    await clone.git("-C", repo, "config", "user.name", "Ramifold Test");
    const id = "01JDQ7Z8M3A6Y2W4X5V7T9RRF1";
    const dir = path.join(repo, ".ramifold", "plans", RAG.planId, "results", RAG.n22);
    await fsp.mkdir(dir, { recursive: true });
    const version = { id, nodeId: RAG.n22, status: "fixed", content: "Modell X", createdAt: "2026-11-05T10:00:00.000Z" };
    await fsp.writeFile(path.join(dir, `${id}.json`), `${JSON.stringify(version, null, 2)}\n`);
    await clone.git("-C", repo, "add", "-A");
    await clone.git("-C", repo, "commit", "--quiet", "-m", "Modell X");
    await project.git("pull", "--quiet", "--no-rebase", repo, "main");
  } finally {
    await clone.cleanup();
  }
}

const resultSection = (page: Page) => page.getByRole("region", { name: "Result" });

/** "Edit result", the text, "Save as concept"; resolves with the status of the answer. */
async function saveAsConcept(page: Page, text: string): Promise<number> {
  await button(page, "Edit result").click();
  await page.getByRole("textbox", { name: "Result (Markdown)" }).fill(text);
  const answer = page.waitForResponse((response) => response.url().endsWith("/results"));
  await button(page, "Save as concept").click();
  return (await answer).status();
}

test("AC-REQ-074-02: after the rejection from AC-REQ-074-01, a restart loads the pulled state: 2.2 shows the fixed plan Modell X, and Hybrid-Suche is saved as concept of 2", async ({
  page,
  project,
  ramifold,
}) => {
  await seed(project);
  await openPlan(page);
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
  await pullFixedPlanModelX(project);
  const afterPull = await checksums(planDir(project));
  expect(await saveAsConcept(page, "Hybrid-Suche")).toBe(409);
  await expectMsg005(windowBanner(page), "2 Retrieval");
  expect(await checksums(planDir(project))).toEqual(afterPull);

  await page.goto("about:blank");
  await ramifold.stop();
  const restarted = await startRamifold({ folder: project.dir });
  try {
    await page.goto(`${restarted.url}/plans/${RAG.planId}`);
    await expect(heading(page)).toHaveText(RAG.title);
    await expect(readOnlyMark(page)).toHaveCount(0);

    await openNode(page, "2.2 Embedding-Modell, Fixed plan", "2.2 Embedding-Modell");
    await expect(resultSection(page).getByText("Modell X")).toBeVisible();
    await expect(resultSection(page).locator(".status-badge")).toHaveText("Fixed plan");

    await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
    expect(await saveAsConcept(page, "Hybrid-Suche")).toBe(201);
    await expect(page.locator(".toast").filter({ hasText: "Saved as concept" })).toBeVisible();
    await expect(resultSection(page).getByText("Hybrid-Suche")).toBeVisible();
    await expect(resultSection(page).locator(".status-badge")).toHaveText("Concept");
    await expect(row(page, "2 Retrieval, Concept")).toBeVisible();
    await expect(windowBanner(page)).toHaveCount(0);
    await expect(readOnlyMark(page)).toHaveCount(0);
    await expectNoAxeViolations(page);

    // Before and after: the pulled files stay unchanged; only the new version of 2 is added.
    const after = await checksums(planDir(project));
    expect(Object.fromEntries(Object.keys(afterPull).map((key) => [key, after[key]]))).toEqual(afterPull);
    expect(Object.keys(after).filter((key) => !(key in afterPull)).every((key) => key.startsWith(path.join("results", RAG.n2)))).toBe(true);
    expect(await errorLog(project)).toBe("");
  } finally {
    await page.goto("about:blank");
    await restarted.stop();
  }
});

test("AC-REQ-074-06: a file of Monitoring-Konzept changed by hand while running, saving a result as concept in Eigenes produktives RAG succeeds", async ({
  page,
  project,
}) => {
  await seed(project);
  await page.goto("/");
  await page.getByRole("link", { name: "Monitoring-Konzept" }).click();
  await expect(heading(page)).toHaveText("Monitoring-Konzept");
  const monitoringDir = areaPaths(project.dir).planDir(MONITORING.planId);
  await retitle(path.join(monitoringDir, "nodes", `${MONITORING.root}.json`), "Monitoring-Konzept (von Hand)");
  const monitoringAfterChange = await checksums(monitoringDir);

  // Opening Monitoring-Konzept again finds the change: that plan is read-only.
  await page.getByRole("link", { name: "Projects" }).click();
  await page.getByRole("link", { name: "Monitoring-Konzept" }).click();
  await expect(readOnlyMark(page)).toBeVisible();

  await page.getByRole("link", { name: "Projects" }).click();
  await page.getByRole("link", { name: RAG.title }).click();
  await expect(heading(page)).toHaveText(RAG.title);
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
  expect(await saveAsConcept(page, "Hybrid-Suche")).toBe(201);

  await expect(page.locator(".toast").filter({ hasText: "Saved as concept" })).toBeVisible();
  await expect(resultSection(page).getByText("Hybrid-Suche")).toBeVisible();
  await expect(resultSection(page).locator(".status-badge")).toHaveText("Concept");
  await expect(windowBanner(page)).toHaveCount(0);
  await expect(readOnlyMark(page)).toHaveCount(0);
  expect(await checksums(monitoringDir)).toEqual(monitoringAfterChange);
  expect(await errorLog(project)).toBe("");
});
