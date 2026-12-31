import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { startRamifold } from "../helpers/ramifold-process";
import { expect, expectGreyedOutActions, expectMessage, loadFonts, nodeAction, openNodeMenu, ramifoldTest } from "./fixtures";

// The state "server-down" (task #143, story #65): Ramifold ends in the terminal; the window shows MSG-013 above the
// header in every screen, the page title starts with "Stopped – ", every action that needs Ramifold is `aria-disabled`
// without a message of its own, inputs stay and can be selected and copied, open dialogs show MSG-013 in their banner,
// a running answer shows "incomplete", and the window never reconnects, not even to a new Ramifold on the same port.
// docs/ux/screens/UI-003-workspace/screen.md (server-down, "Zustand server-down in Dialogen"), UI-001 server-down,
// UI-002, UI-004, UI-006; uiux-design.md MSG-013, A-UX-16; TechSpec 2.2. DER-65-01 to DER-65-04.
// The 1 s budget until MSG-013 (DER-65-01) is measured only in test/perf/server-down.spec.ts (TechSpec 4.1, N-30).

const test = ramifoldTest;
// slow_60s: one answer part per second, so the answer still runs when Ramifold ends.
test.use({ ramifoldEnv: { RAMIFOLD_FAKE_SCENARIO: "slow_60s" } });
// The browser logs the end of the event stream when Ramifold ends.
test.use({ expectedConsoleErrors: [/ERR_INCOMPLETE_CHUNKED_ENCODING/] });

const MSG_013 =
  "Ramifold is no longer running. Start it again in the terminal, then reload this window or open the address it shows. This window does not reconnect by itself, even if Ramifold starts again on the same port. Text you typed stays in this window; copy it before you reload or close it.";

const PLAN = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9SDP1",
  title: "Server-down plan",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9SDA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9SDA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9SDA2",
};

async function seed(folder: string) {
  await writeSeedArea(folder);
  await writeSeedPlan(folder, {
    planId: PLAN.planId,
    createdAt: "2026-11-24T09:00:00.000Z",
    nodes: [
      { id: PLAN.root, parentId: null, title: PLAN.title, position: "a0" },
      { id: PLAN.n1, parentId: PLAN.root, title: "Ingestion", position: "a0" },
      { id: PLAN.n2, parentId: PLAN.root, title: "Retrieval", position: "a1" },
    ],
  });
  await fsp.mkdir(path.join(folder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(folder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

const button = (scope: Page | Locator, name: string | RegExp) => scope.getByRole("button", { name, exact: true });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const row = (page: Page, name: string) => page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name, exact: true });
/** MSG-013 of the window: the banner above the header. */
const serverDownBanner = (page: Page) => page.locator(".server-down-banner").getByRole("alert");

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

async function attachScreenshot(page: Page, state: string) {
  const { width } = page.viewportSize()!;
  const name = `${state}@${width}.png`;
  await test.info().attach(name, { body: await page.screenshot({ path: test.info().outputPath(name) }), contentType: "image/png" });
}

/** Every request the page sends from now on. */
function recordRequests(page: Page): string[] {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(`${request.method()} ${request.url()}`));
  return requests;
}

/** Selects the whole text of a field with the keyboard, copies it and returns what the clipboard holds. */
async function copyField(page: Page, field: Locator): Promise<string> {
  await field.focus();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.press("ControlOrMeta+C");
  return page.evaluate(() => navigator.clipboard.readText());
}

/** MSG-013 with the symbol `circle-x`, without a close button, above the header (DER-65-01). */
async function expectWindowBanner(page: Page) {
  const banner = serverDownBanner(page);
  await expect(banner).toHaveText(MSG_013);
  await expect(banner.locator("[data-icon]")).toHaveAttribute("data-icon", "error");
  await expect(banner.getByRole("button")).toHaveCount(0);
  const bannerBox = (await banner.boundingBox())!;
  const headerBox = (await page.locator(".app-header").boundingBox())!;
  expect(bannerBox.y + bannerBox.height).toBeLessThanOrEqual(headerBox.y);
}

test("UI-003.server-down (UIP-12-03): MSG-013, title 'Stopped – ', actions disabled, inputs kept and copyable, running answer incomplete (DER-65-01 to DER-65-03)", async ({ page, context, project, ramifold }) => {
  await seed(project.dir);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(`/plans/${PLAN.planId}`);
  await expect(heading(page)).toHaveText(PLAN.title);
  await row(page, "1 Ingestion, No result yet").click();
  await expect(heading(page)).toHaveText("1 Ingestion");
  await expect(page).toHaveTitle(/^Server-down plan – /);

  // A running answer (DER-65-03) and a typed message.
  const message = page.getByRole("textbox", { name: "Message" });
  await message.fill("What about chunking?");
  await button(page, "Send").click();
  const answer = page.getByRole("log").locator('.chat-message[data-sender="ai"]');
  await expect(answer).toContainText("Simulated answer");
  await message.fill("Keep this text");

  await ramifold.stop();
  await expect(serverDownBanner(page)).toBeVisible();
  const requests = recordRequests(page);

  await expectWindowBanner(page);
  await expect(page).toHaveTitle(/^Stopped – Server-down plan – .* – Ramifold$/);
  // The running answer keeps its text and shows "incomplete" instead of the running indicator; nothing was saved.
  await expect(answer).toContainText("Simulated answer");
  await expect(answer.locator('[data-kind="incomplete"]')).toHaveText("incomplete – Ramifold was stopped during the request.");
  await expect(answer.getByText(/AI request running/)).toHaveCount(0);
  await expect(button(answer, "Stop")).toHaveCount(0);

  // All actions that need Ramifold are aria-disabled and stay focusable (DER-65-02).
  for (const name of ["Send", "Suggest sub-items", "Show context", "Edit result", "Summarize with AI", "Add child", "Export"]) {
    await expect(button(page, name), name).toHaveAttribute("aria-disabled", "true");
  }
  // The entries of the ⋯ menu are disabled (TechSpec 2.19 "Knotenkopf").
  const menu = await openNodeMenu(page);
  for (const item of await menu.getByRole("menuitem").all()) await expect(item).toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Escape");
  // The layout needs no server: collapsing and expanding stay usable (UI-003 server-down, TechSpec 2.19).
  for (const name of ["Collapse plan", "Collapse result"]) await expect(button(page, name)).not.toHaveAttribute("aria-disabled");
  await button(page, "Collapse plan").click();
  await expect(button(page, /^Expand plan, \d+ of \d+ fixed$/)).toHaveAttribute("aria-expanded", "false");
  await button(page, /^Expand plan, \d+ of \d+ fixed$/).click();
  await button(page, "Collapse result").click();
  await button(page, "Expand result").click();
  await expect(button(page, "Collapse result")).toBeVisible();
  await expect(page.getByRole("link", { name: "Projects" })).toHaveAttribute("aria-disabled", "true");
  await expect(row(page, "2 Retrieval, No result yet")).toHaveAttribute("aria-disabled", "true");
  // Opening a node, sending and exporting do nothing and show no message of their own.
  await row(page, "2 Retrieval, No result yet").click({ force: true });
  await button(page, "Send").click({ force: true });
  await button(page, "Export").click({ force: true });
  await button(page, "Summarize with AI").click({ force: true });
  await expect(heading(page)).toHaveText("1 Ingestion");
  await expect(page.getByRole("alert")).toHaveCount(1);
  // The loaded state stays readable, the typed text stays and can be copied.
  await expectMessage(message, "Keep this text");
  expect(await copyField(page, message)).toBe("Keep this text");
  // UI polish at 1280 px (task #449, UIP-12-03; mockup docs/ux/redesign/UI-003-server-down.png): the actions that need
  // Ramifold are visibly greyed out.
  await expectGreyedOutActions(page, ["Add child", "Edit result", "Suggest sub-items", "Send", "Summarize with AI"]);
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-003.server-down");

  // "Rename" is disabled: no dialog opens.
  await (await nodeAction(page, "Rename")).click({ force: true });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(requests).toEqual([]);
});

test("UI-006.server-down: an open dialog shows MSG-013 in its banner, the confirmation is disabled and the input stays copyable (DER-65-02)", async ({ page, context, project, ramifold }) => {
  await seed(project.dir);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(`/plans/${PLAN.planId}`);
  await expect(heading(page)).toHaveText(PLAN.title);
  await (await nodeAction(page, "Rename")).click();
  const dialog = page.getByRole("dialog");
  const title = dialog.getByRole("textbox", { name: "Title (required)" });
  await title.fill("Unsaved new title");

  await loadFonts(page);
  await ramifold.stop();
  await expect(dialog.getByRole("alert")).toHaveText(MSG_013);
  const requests = recordRequests(page);
  await expect(dialog.getByRole("alert").locator("[data-icon]")).toHaveAttribute("data-icon", "error");
  await expect(button(dialog, "Save title")).toHaveAttribute("aria-disabled", "true");
  await button(dialog, "Save title").click({ force: true });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("alert")).toHaveCount(1);
  await expect(title).toHaveValue("Unsaved new title");
  expect(await copyField(page, title)).toBe("Unsaved new title");
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-006.server-down");
  // Cancel stays usable.
  await button(dialog, "Cancel").click();
  await expect(dialog).toHaveCount(0);
  await expectWindowBanner(page);
  expect(requests).toEqual([]);
});

test("UI-008.server-down: the open context panel shows MSG-013 in its banner and Close still works (TechSpec 2.2, N-36)", async ({ page, project, ramifold }) => {
  await seed(project.dir);
  await page.goto(`/plans/${PLAN.planId}`);
  await expect(heading(page)).toHaveText(PLAN.title);
  await button(page, "Show context").click();
  const panel = page.getByRole("dialog", { name: `Context for ${PLAN.title}` });
  await expect(panel).toContainText("<ramifold-context");
  // The context text is the first monospace text: its font loads now and must be complete before Ramifold ends.
  await page.evaluate(() => document.fonts.ready);

  await ramifold.stop();
  await expect(panel.getByRole("alert")).toHaveText(MSG_013);
  await expect(panel).toContainText("<ramifold-context");
  await expectNoAxeViolations(page);
  await panel.locator(".modal-dialog__foot").getByRole("button", { name: "Close" }).click();
  await expect(panel).toHaveCount(0);
});

test("UI-004.server-down: saving is disabled, the result text stays and can be selected and copied (DER-65-02)", async ({ page, context, project, ramifold }) => {
  await seed(project.dir);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(`/plans/${PLAN.planId}`);
  await expect(heading(page)).toHaveText(PLAN.title);
  await button(page, "Edit result").click();
  const field = page.getByRole("textbox", { name: "Result (Markdown)" });
  await field.fill("An unsaved result");

  await loadFonts(page);
  await ramifold.stop();
  await expect(serverDownBanner(page)).toBeVisible();
  const requests = recordRequests(page);
  await expectWindowBanner(page);
  const dialog = page.getByRole("dialog", { name: "Edit result" });
  for (const name of ["Summarize with AI", "Save as concept", "Save as fixed plan", "Discard draft"]) {
    await expect(button(dialog, name), name).toHaveAttribute("aria-disabled", "true");
  }
  await button(page, "Save as fixed plan").click({ force: true });
  await expect(dialog.getByRole("alert")).toHaveCount(1);
  await expect(dialog.getByRole("alert")).toHaveText(MSG_013);
  await expect(field).toHaveValue("An unsaved result");
  expect(await copyField(page, field)).toBe("An unsaved result");
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-004.server-down");

  // Closing keeps the text; the read mode opens with "Edit" disabled.
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await button(page, "Open result in large view").click();
  const reading = page.getByRole("dialog", { name: "Result", exact: true });
  await expect(reading.getByRole("alert")).toHaveText(MSG_013);
  await expect(button(reading, "Edit")).toHaveAttribute("aria-disabled", "true");
  await button(reading, "Continue editing").click();
  await expect(field).toHaveValue("An unsaved result");
  expect(requests).toEqual([]);
});

test("UI-001.server-down and UI-002.server-down: banner above the header, title 'Stopped – Projects – …', New project and opening disabled (DER-65-01, DER-65-02)", async ({ page, context, project, ramifold }) => {
  await seed(project.dir);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await expect(page.getByRole("link", { name: PLAN.title })).toBeVisible();
  await expect(page).toHaveTitle(/^Projects – /);
  await button(page, "New project").click();
  const dialog = page.getByRole("dialog");
  const title = dialog.getByRole("textbox", { name: "Title (required)" });
  await title.fill("Not created yet");

  await loadFonts(page);
  await ramifold.stop();
  await expect(dialog.getByRole("alert")).toHaveText(MSG_013);
  const requests = recordRequests(page);
  await expect(button(dialog, "Create project")).toHaveAttribute("aria-disabled", "true");
  await button(dialog, "Create project").click({ force: true });
  await expect(dialog.getByRole("alert")).toHaveCount(1);
  expect(await copyField(page, title)).toBe("Not created yet");
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-002.server-down");
  await button(dialog, "Cancel").click();

  await expectWindowBanner(page);
  await expect(page).toHaveTitle(/^Stopped – Projects – .* – Ramifold$/);
  await expect(button(page, "New project")).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByRole("link", { name: PLAN.title })).toHaveAttribute("aria-disabled", "true");
  await page.getByRole("link", { name: PLAN.title }).click({ force: true });
  await button(page, "New project").click({ force: true });
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("alert")).toHaveCount(1);
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-001.server-down");
  expect(requests).toEqual([]);
});

test("F-02 restart: after a restart on the same port the window stays server-down and the old instance id gets 409 instance_mismatch (DER-65-04)", async ({ page, project, ramifold }) => {
  await seed(project.dir);
  const instance = (await (await fetch(`${ramifold.url}/api/instance`)).json()) as { instanceId: string };
  await page.goto(`/plans/${PLAN.planId}`);
  await expect(heading(page)).toHaveText(PLAN.title);

  await loadFonts(page);
  await ramifold.stop();
  await expect(serverDownBanner(page)).toBeVisible();
  const requests = recordRequests(page);
  const restarted = await startRamifold({ folder: project.dir, port: String(ramifold.port), env: { RAMIFOLD_FAKE_SCENARIO: "slow_60s" } });
  try {
    expect(restarted.port).toBe(ramifold.port);
    const again = await fetch(`${restarted.url}/api/plans`, {
      headers: { "X-Ramifold-Instance": instance.instanceId, "X-Ramifold-Window": "01JDQ7Z8M3A6Y2W4X5V7T9SDW1" },
    });
    expect(again.status).toBe(409);
    expect(await again.json()).toMatchObject({ error: { code: "instance_mismatch" } });
    // The built-in reconnect of EventSource would come after about 3 s; the window has closed its stream.
    await page.waitForTimeout(4_000);
    expect(requests).toEqual([]);
    await expectWindowBanner(page);
    await expect(page).toHaveTitle(/^Stopped – /);
    await expect(button(page, "Add child")).toHaveAttribute("aria-disabled", "true");
    await expectNoAxeViolations(page);
  } finally {
    await restarted.stop();
  }
});
