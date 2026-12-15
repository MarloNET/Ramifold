import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { startRamifold } from "../helpers/ramifold-process";
import { expect, nodeAction, ramifoldTest as test } from "./fixtures";

// MSG-002 after a failed write (docs/ux/uiux-design.md MSG-002, "Ursachen beim Speichern", KL-01, KL-04; TechSpec 2.0,
// 2.14) in the dialogs UI-002, UI-006, UI-007, at the top of UI-004 and at its place in UI-003 (TechSpec 2.19): the input stays,
// the dialog or editor stays open, and sending again is the retry with a new request id. Story #67 (AC-REQ-003-01 to
// -03, DER-67-01, DER-67-04, DER-67-06), task #151. The project's Ramifold area is made read-only after the start
// (every folder under `.ramifold/` without write permission; files and their stamps stay unchanged).

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9RF01", title: "Eigenes produktives RAG" };
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RFA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RFA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RFA2",
};
const ROOT_ROW = `${PLAN.title}, No result yet`;
const OBJECTIVE = "Wie messen wir die Qualität der Antworten?";

const MSG_002 = (shortText: string) => `Your change was not saved. Cause: ${shortText} Your input is still here; you can try again.`;
const NO_PERMISSION = MSG_002("Ramifold has no permission to write to the project folder.");
const DISK_FULL = MSG_002("The disk is full.");
const UNKNOWN = MSG_002("An unknown error occurred. Details are in the terminal and the error log.");

async function seedPlan(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: PLAN.title, position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
    ],
  });
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

/** Every folder under `.ramifold/` (and the folder itself). */
async function areaFolders(projectFolder: string): Promise<string[]> {
  const root = path.join(projectFolder, ".ramifold");
  const entries = await fsp.readdir(root, { recursive: true, withFileTypes: true });
  return [root, ...entries.filter((entry) => entry.isDirectory()).map((entry) => path.join(entry.parentPath, entry.name))];
}

/** Makes the Ramifold area read-only; the returned function removes the write protection again. */
async function protectArea(projectFolder: string): Promise<() => Promise<void>> {
  const folders = await areaFolders(projectFolder);
  for (const folder of folders) await fsp.chmod(folder, 0o555);
  return async () => {
    for (const folder of folders) await fsp.chmod(folder, 0o755);
  };
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const workspace = (page: Page) => page.locator(".workspace-screen");
const toast = (page: Page, text: string) => page.getByRole("status").filter({ hasText: text });

async function openNode(page: Page, row: string, heading: string) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${PLAN.planId}`);
  await consent;
  await treeRow(page, row).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
}

/** MSG-002 as error banner: `role="alert"`, the symbol `circle-x` (`error`) and exactly the text. */
async function expectMsg002(banner: Locator, text: string) {
  await expect(banner).toHaveText(text);
  await expect(banner).toHaveAttribute("data-variant", "error");
  await expect(banner.locator("[data-icon]")).toHaveAttribute("data-icon", "error");
}

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

/** The request ids of the changing requests to `pathname` (each sending is a new request, TechSpec 2.0). */
function requestIds(page: Page, method: string, pathname: string | RegExp): string[] {
  const ids: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url()).pathname;
    if (request.method() === method && (typeof pathname === "string" ? url === pathname : pathname.test(url))) {
      ids.push(request.headers()["x-ramifold-request-id"] ?? "");
    }
  });
  return ids;
}

/** Answers the next request to `url` with `method` with the given error; later requests pass. */
async function failOnce(page: Page, url: string, method: string, status: number, error: Record<string, unknown>) {
  let failed = false;
  await page.route(url, async (route) => {
    if (failed || route.request().method() !== method) return route.fallback();
    failed = true;
    await route.fulfill({ status, contentType: "application/json", body: JSON.stringify({ error }) });
  });
}

// The browser logs the failed answers as console errors.
test.use({ expectedConsoleErrors: [/status of (500|413|409)/] });

test.beforeEach(async ({ project }) => {
  await seedPlan(project.dir);
});

test("AC-REQ-003-01, AC-REQ-003-02, UI-006.error (DER-67-01, DER-67-04): Evaluation in the read-only area → MSG-002 in the dialog, title and objective stay; after the protection is removed the retry saves it, also after a restart", async ({
  page,
  project,
  ramifold,
}) => {
  await openNode(page, ROOT_ROW, PLAN.title);
  const ids = requestIds(page, "POST", `/api/plans/${PLAN.planId}/nodes`);
  const dialog = page.getByRole("dialog", { name: `Add child to ${PLAN.title}` });
  await page.getByRole("button", { name: "Add child", exact: true }).click();
  await dialog.getByRole("textbox", { name: "Title (required)" }).fill("Evaluation");
  await dialog.getByRole("textbox", { name: "Objective" }).fill(OBJECTIVE);

  const unprotect = await protectArea(project.dir);
  try {
    await dialog.getByRole("button", { name: "Add node" }).click();
    await expectMsg002(dialog.getByRole("alert"), NO_PERMISSION);
    // The banner is below the head of the dialog; the dialog stays open with the inputs.
    await expect(dialog.locator(".modal-dialog__head + .banner")).toHaveCount(1);
    await expect(dialog.getByRole("textbox", { name: "Title (required)" })).toHaveValue("Evaluation");
    await expect(dialog.getByRole("textbox", { name: "Objective" })).toHaveValue(OBJECTIVE);
    await expect(dialog.getByRole("textbox", { name: "Title (required)" })).toBeEditable();
    await expect(dialog.getByRole("button", { name: "Add node" })).not.toHaveAttribute("aria-disabled");
    await expect(treeRow(page, "3 Evaluation, No result yet")).toHaveCount(0);
    await expectNoAxeViolations(page);
  } finally {
    await unprotect();
  }

  // Retry in the open dialog: a new request (new id), which the IdempotencyCache does not answer with the failure.
  await dialog.getByRole("button", { name: "Add node" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(toast(page, "Node added")).toBeVisible();
  await expect(treeRow(page, "3 Evaluation, No result yet")).toBeVisible();
  expect(ids).toHaveLength(2);
  expect(new Set(ids).size).toBe(2);

  await page.goto("about:blank");
  await ramifold.stop();
  const restarted = await startRamifold({ folder: project.dir });
  try {
    await page.goto(`${restarted.url}/plans/${PLAN.planId}`);
    await treeRow(page, "3 Evaluation, No result yet").click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("3 Evaluation");
    await expect(page.getByRole("region", { name: "Objective" })).toContainText(OBJECTIVE);
  } finally {
    await page.goto("about:blank");
    await restarted.stop();
  }
});

test("AC-REQ-003-03, UI-004.error (DER-67-01, DER-67-04): a draft of 2 000 characters, Save as concept in the read-only area → MSG-002 at the top of the editor, the text stays editable; the retry saves it", async ({
  page,
  project,
}) => {
  const draft = "Recall@10 und Antwortqualität messen. ".repeat(60).slice(0, 2000);
  expect(draft).toHaveLength(2000);
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
  const ids = requestIds(page, "POST", `/api/plans/${PLAN.planId}/nodes/${ID.n2}/results`);
  await page.getByRole("button", { name: "Edit result", exact: true }).click();
  const field = page.getByRole("textbox", { name: "Result (Markdown)" });
  await field.fill(draft);

  const unprotect = await protectArea(project.dir);
  try {
    await page.getByRole("button", { name: "Save as concept" }).click();
    const editor = page.locator(".result-editor");
    await expectMsg002(editor.locator(":scope > .banner").first(), NO_PERMISSION);
    // At the top of the work area, above the node head of the editor.
    await expect(editor.locator(":scope > :first-child")).toHaveAttribute("role", "alert");
    await expect(field).toHaveValue(draft);
    await expect(field).toBeEditable();
    await expect(page.getByRole("button", { name: "Save as concept" })).not.toHaveAttribute("aria-disabled");
    await expectNoAxeViolations(page);
    // Still editable: typing changes the text.
    await field.press("Control+End");
    await field.pressSequentially("!");
    await expect(field).toHaveValue(`${draft}!`);
    await field.press("Backspace");
    await expect(field).toHaveValue(draft);
  } finally {
    await unprotect();
  }

  await page.getByRole("button", { name: "Save as concept" }).click();
  await expect(toast(page, "Saved as concept")).toBeVisible();
  await expect(treeRow(page, "2 Retrieval, Concept")).toBeVisible();
  expect(ids).toHaveLength(2);
  expect(new Set(ids).size).toBe(2);
});

test.describe("UI-002.error", () => {
  test.use({ scenario: "empty" });

  test("UI-002.error (DER-67-01, DER-67-04): New project in the read-only area → MSG-002 in the dialog, title and objective stay; the retry creates it", async ({
    page,
    project,
  }) => {
    await page.goto("/");
    const dialog = page.getByRole("dialog", { name: "New project" });
    await page.getByRole("button", { name: "New project" }).click();
    await dialog.getByRole("textbox", { name: "Title (required)" }).fill("Evaluation");
    await dialog.getByRole("textbox", { name: "Objective" }).fill(OBJECTIVE);

    const unprotect = await protectArea(project.dir);
    try {
      await dialog.getByRole("button", { name: "Create project" }).click();
      await expectMsg002(dialog.getByRole("alert"), NO_PERMISSION);
      await expect(dialog.locator(".modal-dialog__head + .banner")).toHaveCount(1);
      await expect(dialog.getByRole("textbox", { name: "Title (required)" })).toHaveValue("Evaluation");
      await expect(dialog.getByRole("textbox", { name: "Objective" })).toHaveValue(OBJECTIVE);
      await expectNoAxeViolations(page);
    } finally {
      await unprotect();
    }

    await dialog.getByRole("button", { name: "Create project" }).click();
    await expect(toast(page, "Project created")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Evaluation");
  });
});

test("UI-006.error (DER-67-06): Rename with 500 internal_error and Edit objective with 413 → MSG-002 with the cause unknown, the inputs stay; the retry saves", async ({
  page,
}) => {
  const nodeUrl = `**/api/plans/${PLAN.planId}/nodes/${ID.n2}`;
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");

  await failOnce(page, nodeUrl, "PATCH", 500, { code: "internal_error" });
  await (await nodeAction(page, "Rename")).click();
  const rename = page.getByRole("dialog", { name: "Rename 2 Retrieval" });
  await rename.getByRole("textbox", { name: "Title (required)" }).fill("Retrieval und Ranking");
  await rename.getByRole("button", { name: "Save title" }).click();
  await expectMsg002(rename.getByRole("alert"), UNKNOWN);
  await expect(rename.getByRole("textbox", { name: "Title (required)" })).toHaveValue("Retrieval und Ranking");
  await expectNoAxeViolations(page);
  await rename.getByRole("button", { name: "Save title" }).click();
  await expect(rename).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 Retrieval und Ranking");

  await page.unrouteAll();
  await failOnce(page, nodeUrl, "PATCH", 413, { code: "payload_too_large", details: { limitBytes: 10485760 } });
  await (await nodeAction(page, "Edit objective")).click();
  const objective = page.getByRole("dialog", { name: "Edit objective of 2 Retrieval und Ranking" });
  await objective.getByRole("textbox", { name: "Objective" }).fill(OBJECTIVE);
  await objective.getByRole("button", { name: "Save objective" }).click();
  await expectMsg002(objective.getByRole("alert"), UNKNOWN);
  await expect(objective.getByRole("textbox", { name: "Objective" })).toHaveValue(OBJECTIVE);
  await expectNoAxeViolations(page);
  await objective.getByRole("button", { name: "Save objective" }).click();
  await expect(objective).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Objective" })).toContainText(OBJECTIVE);
});

test("UI-007.error (DER-67-01, DER-67-04): Delete permanently in the read-only area → MSG-002 in the dialog, the node stays; the retry deletes it", async ({
  page,
  project,
}) => {
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
  await (await nodeAction(page, "Delete node …")).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();

  const unprotect = await protectArea(project.dir);
  try {
    await dialog.getByRole("button", { name: "Delete permanently" }).click();
    await expectMsg002(dialog.getByRole("alert"), NO_PERMISSION);
    await expect(dialog.getByRole("heading", { level: 2 })).toHaveText("Delete 2 Retrieval?");
    await expect(treeRow(page, "2 Retrieval, No result yet")).toBeVisible();
    await expectNoAxeViolations(page);
  } finally {
    await unprotect();
  }

  await dialog.getByRole("button", { name: "Delete permanently" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(toast(page, "Node deleted")).toBeVisible();
  await expect(treeRow(page, "2 Retrieval, No result yet")).toHaveCount(0);
});

test("UI-007.error (DER-67-06): Delete permanently with 500 internal_error → MSG-002 with the cause unknown; 409 plan_read_only shows MSG-005 instead of MSG-002", async ({
  page,
}) => {
  const nodeUrl = `**/api/plans/${PLAN.planId}/nodes/${ID.n2}`;
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
  await (await nodeAction(page, "Delete node …")).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  const deletePermanently = dialog.getByRole("button", { name: "Delete permanently" });

  await failOnce(page, nodeUrl, "DELETE", 500, { code: "internal_error" });
  await deletePermanently.click();
  await expectMsg002(dialog.getByRole("alert"), UNKNOWN);
  await expect(treeRow(page, "2 Retrieval, No result yet")).toBeVisible();
  await expectNoAxeViolations(page);

  // A read-only plan shows MSG-005 (task #140); MSG-002 must not stand in for it (TechSpec 2.0).
  await page.unrouteAll();
  await failOnce(page, nodeUrl, "DELETE", 409, { code: "plan_read_only" });
  const answer = page.waitForResponse((response) => response.request().method() === "DELETE");
  await deletePermanently.click();
  expect((await answer).status()).toBe(409);
  await expect(deletePermanently).not.toHaveAttribute("aria-busy", "true");
  await expect(dialog.getByRole("alert")).toContainText("was changed outside Ramifold.");
  await expect(dialog.getByRole("alert")).not.toContainText("Your change was not saved.");
  await expect(treeRow(page, "2 Retrieval, No result yet")).toBeVisible();
});

test("UI-003.error (DER-67-01, DER-67-04): Move up in the read-only area → MSG-002 in the banner strip; the retry moves the node and the banner goes", async ({
  page,
  project,
}) => {
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");

  const unprotect = await protectArea(project.dir);
  try {
    await (await nodeAction(page, "Move up")).click();
    // In the banner strip above the three columns (TechSpec 2.19 "Aufbau", DER-353-02).
    const banner = page.locator(".banner-strip > .banner");
    await expectMsg002(banner, NO_PERMISSION);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("2 Retrieval");
    await expectNoAxeViolations(page);
  } finally {
    await unprotect();
  }

  await (await nodeAction(page, "Move up")).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("1 Retrieval");
  await expect(workspace(page).getByRole("alert")).toHaveCount(0);
});

test("UI-003.error (DER-67-01, DER-67-06): Send with 500 save_failed and Suggest sub-items with 500 internal_error → MSG-002 in the chat column above its actions, the message stays; another node hides it", async ({
  page,
}) => {
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
  const message = page.getByRole("textbox", { name: "Message" });
  // In the banner slot of the chat column above "Suggest sub-items" (TechSpec 2.19 "Aufbau", K-02, DER-353-02).
  const banner = page.locator(".chat-composer__banners > .banner");

  await failOnce(page, "**/chat/messages", "POST", 500, { code: "save_failed", details: { cause: "disk_full" } });
  await message.fill("Hybride Suche mit BM25?");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expectMsg002(banner, DISK_FULL);
  const shown = (await banner.boundingBox())!;
  expect(shown.y + shown.height).toBeLessThanOrEqual((await page.locator(".chat-composer__tools").boundingBox())!.y);
  await expect(message).toHaveValue("Hybride Suche mit BM25?");
  await expectNoAxeViolations(page);

  await failOnce(page, "**/suggestions/request", "POST", 500, { code: "internal_error" });
  await page.getByRole("button", { name: "Suggest sub-items" }).click();
  await expectMsg002(banner, UNKNOWN);
  await expect(message).toHaveValue("Hybride Suche mit BM25?");

  await treeRow(page, "1 Datenquellen und Ingestion, No result yet").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("1 Datenquellen und Ingestion");
  await expect(workspace(page).getByRole("alert")).toHaveCount(0);
});

test("UI-003.error (DER-67-06): Summarize with AI with 413 → MSG-002 with the cause unknown in the result column", async ({ page }) => {
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
  await failOnce(page, "**/summary/request", "POST", 413, { code: "payload_too_large", details: { limitBytes: 10485760 } });
  await page.getByRole("button", { name: "Summarize with AI" }).click();
  await expectMsg002(page.locator(".result-section > .banner"), UNKNOWN);
  await expectNoAxeViolations(page);
});

test("UI-003.error (CR-383-07, TechSpec 2.6): MSG-002 of a summary goes immediately before the next POST, also if the retry fails with 409 agent_unavailable", async ({
  page,
}) => {
  await openNode(page, "2 Retrieval, No result yet", "2 Retrieval");
  await failOnce(page, "**/summary/request", "POST", 413, { code: "payload_too_large", details: { limitBytes: 10485760 } });
  await page.getByRole("button", { name: "Summarize with AI" }).click();
  await expectMsg002(page.locator(".result-section > .banner"), UNKNOWN);

  await failOnce(page, "**/summary/request", "POST", 409, { code: "agent_unavailable", details: { cause: "agent_not_found" } });
  const answer = page.waitForResponse((response) => response.url().endsWith("/summary/request"));
  await page.getByRole("button", { name: "Summarize with AI" }).click();
  expect((await answer).status()).toBe(409);
  await expect(page.getByText("Your change was not saved.")).toHaveCount(0);
});
