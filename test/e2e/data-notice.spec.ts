import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page, Route } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest as test } from "./fixtures";

// UI-009 data notice (docs/ux/screens/UI-009-data-notice/screen.md), opened via "Data notice" in the header; TechSpec
// 2.11; story #40 (AC-REQ-030-05, DER-40-01 to -04), task #103. Opening it from the chat with a remembered request
// follows with task #109, the lock of an AI request without confirmation with #105; here "Data notice" opens the
// mode "confirm" without a remembered request, so "Continue" sends nothing but the confirmation. Shortened text with
// the details as disclosure: story #362 (AC-REQ-030-05 again, DER-362-03), task #364.

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R9P1", title: "Eigenes produktives RAG" };
const TITLE = "Your content is sent to the AI provider";
/** Always visible, also with closed details (AC-REQ-030-05, DER-362-03). */
const SENTENCE =
  "Ramifold passes your objectives, results, chat messages, plan context and the project files the AI reads to Claude Code, which sends them to its AI provider (Anthropic). Ramifold itself sends nothing anywhere else and has no cloud.";
const DETAIL_LINES = [
  "Claude Code keeps session logs of your conversations in your home folder (~/.claude/) on this computer.",
  "The AI can search the web and open web pages while it answers.",
];
const LIST = [
  "Objectives, results and chat messages",
  "Context built from your plan",
  "Files from your project folder that the AI reads",
];
const CONFIRMED_TEXT = "You confirmed this notice for this project folder.";

test.beforeEach(async ({ project }) => {
  await writeSeedArea(project.dir);
  await writeSeedPlan(project.dir, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R9A0", parentId: null, title: PLAN.title },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R9A1", parentId: "01JDQ7Z8M3A6Y2W4X5V7T9R9A0", title: "Retrieval" },
    ],
  });
});

const consentFile = (projectFolder: string) => path.join(projectFolder, ".ramifold", "local", "consent.json");
const dataNoticeLink = (page: Page) => page.getByRole("banner").getByRole("link", { name: "Data notice" });
const dialog = (page: Page) => page.getByRole("dialog", { name: TITLE });
const checkbox = (page: Page) => dialog(page).getByRole("checkbox", { name: "I understand and want to continue" });
const continueButton = (page: Page) => dialog(page).getByRole("button", { name: /^(Continue|Saving…)$/ });
const detailsButton = (page: Page) => dialog(page).getByRole("button", { name: "What exactly is sent", exact: true });
const cancelButton = (page: Page) => dialog(page).getByRole("button", { name: "Cancel", exact: true });

/** Runs a navigation and waits until the window has loaded GET /api/consent after `connected`. */
async function withConsentLoaded(page: Page, navigation: () => Promise<unknown>) {
  const loaded = page.waitForResponse((response) => response.url().endsWith("/api/consent") && response.request().method() === "GET");
  await navigation();
  await loaded;
}

/** Opens the plan in UI-003 and waits for its tree and the consent of the window. */
async function openPlan(page: Page) {
  await withConsentLoaded(page, () => page.goto(`/plans/${PLAN.planId}`));
  await expect(page.getByRole("treegrid", { name: "Plan" })).toBeVisible();
}

/** Opens the project list UI-001 and waits for the consent of the window. */
async function openProjectList(page: Page) {
  await withConsentLoaded(page, () => page.goto("/"));
}

/** Opens UI-009 via "Data notice" in the header. */
async function openDataNotice(page: Page) {
  await dataNoticeLink(page).click();
  await expect(dialog(page)).toBeVisible();
}

/** Records every request of the page that is not a GET (a changing request or an AI request). */
function recordChangingRequests(page: Page): string[] {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") requests.push(`${request.method()} ${new URL(request.url()).pathname}`);
  });
  return requests;
}

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

/** The notice text of both modes with the details closed as at the opening (AC-REQ-030-05, DER-362-03). */
async function expectNoticeText(notice: Locator) {
  await expect(notice.getByRole("heading", { level: 2, name: TITLE })).toBeVisible();
  await expect(notice.getByText(SENTENCE, { exact: true })).toBeVisible();
  await expect(notice.getByRole("button", { name: "What exactly is sent" })).toHaveAttribute("aria-expanded", "false");
  await expect(notice.getByRole("listitem")).toHaveCount(0);
  for (const text of [...LIST, ...DETAIL_LINES]) await expect(notice.getByText(text, { exact: true })).toBeHidden();
}

/** Opens the details by keyboard, checks list and lines, and closes them again; the sentence stays visible. */
async function expectDetails(page: Page) {
  const notice = dialog(page);
  await detailsButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(detailsButton(page)).toHaveAttribute("aria-expanded", "true");
  await expect(notice.getByRole("listitem")).toHaveText(LIST);
  for (const text of [...LIST, ...DETAIL_LINES]) await expect(notice.getByText(text, { exact: true })).toBeVisible();
  await expect(notice.getByText(SENTENCE, { exact: true })).toBeVisible();
  await expectNoAxeViolations(page);
  await page.keyboard.press("Space");
  await expectNoticeText(notice);
}

const exists = (file: string) =>
  fsp.access(file).then(
    () => true,
    () => false,
  );

test("UI-009.default (AC-REQ-030-05, DER-40-01): the unconfirmed notice names the content and the AI provider; checkbox empty, Continue aria-disabled", async ({
  page,
  project,
}) => {
  const changing = recordChangingRequests(page);
  await openPlan(page);
  await openDataNotice(page);

  const notice = dialog(page);
  await expect(notice).toHaveAttribute("aria-modal", "true");
  // Initial focus on the title.
  await expect(notice.getByRole("heading", { level: 2, name: TITLE })).toBeFocused();
  // AC-REQ-030-05: objectives, results, chat messages, context and files read by the AI as content, the AI provider
  // of Claude Code as receiver.
  await expectNoticeText(notice);
  // No head symbol and no close symbol.
  await expect(notice.locator(".modal-dialog__head [data-icon]")).toHaveCount(0);
  await expect(notice.getByRole("button", { name: "Close" })).toHaveCount(0);
  await expect(notice.getByText(CONFIRMED_TEXT)).toHaveCount(0);

  await expect(checkbox(page)).not.toBeChecked();
  await expect(continueButton(page)).toHaveText("Continue");
  await expect(continueButton(page)).toHaveAttribute("aria-disabled", "true");
  const checkboxId = await checkbox(page).getAttribute("id");
  expect(checkboxId).toBeTruthy();
  await expect(continueButton(page)).toHaveAttribute("aria-describedby", checkboxId!);
  await expect(continueButton(page)).toHaveAccessibleDescription("I understand and want to continue");
  await expect(cancelButton(page)).toBeVisible();
  await expectNoAxeViolations(page);

  // Focus trap: Tab runs through the details, checkbox, Cancel, Continue (focusable although disabled) and stays in the dialog.
  await page.keyboard.press("Tab");
  await expect(detailsButton(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(checkbox(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(cancelButton(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(continueButton(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(detailsButton(page)).toBeFocused();

  // Continue without the checkbox does nothing.
  await continueButton(page).focus();
  await page.keyboard.press("Enter");
  // Playwright treats `aria-disabled` as not clickable; the click still reaches the button.
  await continueButton(page).click({ force: true });
  await expect(notice).toBeVisible();
  expect(changing).toEqual([]);
  expect(await exists(consentFile(project.dir))).toBe(false);
});

test("UI-009.default details (AC-REQ-030-05, DER-362-03): What exactly is sent opens and closes the details, opening neither confirms nor sends", async ({
  page,
  project,
}) => {
  const changing = recordChangingRequests(page);
  await openPlan(page);
  await openDataNotice(page);
  await expectDetails(page);
  await detailsButton(page).click();
  await expect(dialog(page).getByRole("listitem")).toHaveText(LIST);
  await expect(continueButton(page)).toHaveAttribute("aria-disabled", "true");

  // Every opening starts with closed details.
  await cancelButton(page).click();
  await openDataNotice(page);
  await expectNoticeText(dialog(page));
  expect(changing).toEqual([]);
  expect(await exists(consentFile(project.dir))).toBe(false);
});

test("UI-009.loading (DER-40-02): with the checkbox, Continue shows Saving…, stores the confirmation and closes; nothing else is sent", async ({
  page,
  project,
}) => {
  const changing = recordChangingRequests(page);
  await openPlan(page);
  await openDataNotice(page);

  await checkbox(page).check();
  await expect(continueButton(page)).not.toHaveAttribute("aria-disabled");

  // Hold the PUT until the loading state is checked.
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/consent", async (route: Route) => {
    if (route.request().method() !== "PUT") return route.fallback();
    await released;
    await route.fallback();
  });

  await continueButton(page).click();
  await expect(continueButton(page)).toHaveText("Saving…");
  await expect(continueButton(page)).toHaveAttribute("aria-disabled", "true");
  await expect(continueButton(page)).toHaveAttribute("aria-busy", "true");
  // ESC and Cancel are ignored while the confirmation is saved.
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toBeVisible();
  await expectNoAxeViolations(page);

  release();
  await expect(dialog(page)).toHaveCount(0);
  expect(changing).toEqual(["PUT /api/consent"]);
  const consent = JSON.parse(await fsp.readFile(consentFile(project.dir), "utf8")) as Record<string, unknown>;
  expect(consent).toMatchObject({ noticeVersion: 1 });
  expect(typeof consent.confirmedAt).toBe("string");

  // The confirmation stays for this project folder: after a reload "Data notice" shows the view mode.
  await page.unroute("**/api/consent");
  await withConsentLoaded(page, () => page.reload());
  await openDataNotice(page);
  await expect(dialog(page).getByText(CONFIRMED_TEXT)).toBeVisible();
});

test.describe("UI-009.error", () => {
  test.use({ expectedConsoleErrors: [/status of 500/] });
  test.skip(process.getuid?.() === 0, "root can write to a read-only folder");

  test("DER-40-02: a failed save shows MSG-002 with circle-x in the dialog; nothing is confirmed and Continue can be tried again", async ({
    page,
    project,
  }) => {
    const local = path.join(project.dir, ".ramifold", "local");
    await openPlan(page);
    await openDataNotice(page);
    await checkbox(page).check();
    await fsp.chmod(local, 0o555);
    try {
      await continueButton(page).click();

      const banner = dialog(page).getByRole("alert");
      await expect(banner).toHaveText(
        "Your change was not saved. Cause: Ramifold has no permission to write to the project folder. Your input is still here; you can try again.",
      );
      await expect(banner.locator('[data-icon="error"]')).toHaveCount(1);
      await expect(dialog(page)).toBeVisible();
      await expect(dialog(page).getByRole("heading", { level: 2, name: TITLE })).toBeVisible();
      await expect(checkbox(page)).toBeChecked();
      await expect(continueButton(page)).toHaveText("Continue");
      await expect(continueButton(page)).not.toHaveAttribute("aria-disabled");
      expect(await exists(consentFile(project.dir))).toBe(false);
      await expectNoAxeViolations(page);
    } finally {
      await fsp.chmod(local, 0o755);
    }

    // Trying again after the cause is gone succeeds.
    await continueButton(page).click();
    await expect(dialog(page)).toHaveCount(0);
    expect(await exists(consentFile(project.dir))).toBe(true);
  });
});

test("UI-009 actions (DER-40-03): Cancel and ESC close without confirmation; nothing is sent and focus returns to Data notice", async ({
  page,
  project,
}) => {
  const changing = recordChangingRequests(page);
  await openPlan(page);
  await openDataNotice(page);
  await expectNoAxeViolations(page);

  await checkbox(page).check();
  await cancelButton(page).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(dataNoticeLink(page)).toBeFocused();

  // Still unconfirmed: the dialog opens again in mode "confirm" with an empty checkbox.
  await dataNoticeLink(page).click();
  await expect(checkbox(page)).not.toBeChecked();
  await checkbox(page).check();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await expect(dataNoticeLink(page)).toBeFocused();

  expect(changing).toEqual([]);
  expect(await exists(consentFile(project.dir))).toBe(false);
});

test("UI-009 view mode (DER-40-04): after the confirmation Data notice shows the same text without checkbox and Cancel, with Close", async ({
  page,
  project,
}) => {
  await fsp.writeFile(consentFile(project.dir), `${JSON.stringify({ confirmedAt: "2026-11-30T08:00:00.000Z", noticeVersion: 1 }, null, 2)}\n`);
  const changing = recordChangingRequests(page);
  await openPlan(page);
  await openDataNotice(page);

  const notice = dialog(page);
  await expect(notice.getByRole("heading", { level: 2, name: TITLE })).toBeFocused();
  await expectNoticeText(notice);
  await expect(notice.getByText(CONFIRMED_TEXT)).toBeVisible();
  await expect(notice.getByRole("checkbox")).toHaveCount(0);
  await expect(notice.getByRole("button")).toHaveText(["What exactly is sent", "Close"]);
  await expectNoAxeViolations(page);
  await expectDetails(page);

  await notice.getByRole("button", { name: "Close" }).click();
  await expect(notice).toHaveCount(0);
  await expect(dataNoticeLink(page)).toBeFocused();

  // ESC closes the view mode as well.
  await dataNoticeLink(page).click();
  await expect(notice.getByText(CONFIRMED_TEXT)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(notice).toHaveCount(0);

  // The project list UI-001 has the same link and dialog.
  await openProjectList(page);
  await openDataNotice(page);
  await expect(dialog(page).getByText(CONFIRMED_TEXT)).toBeVisible();
  expect(changing).toEqual([]);
});

test("DER-40-04: before the confirmation Data notice in UI-001 opens the mode confirm without a triggering request", async ({ page, project }) => {
  const changing = recordChangingRequests(page);
  await openProjectList(page);
  await openDataNotice(page);
  await expect(checkbox(page)).not.toBeChecked();
  await expect(dialog(page).getByText(CONFIRMED_TEXT)).toHaveCount(0);

  await checkbox(page).check();
  await continueButton(page).click();
  await expect(dialog(page)).toHaveCount(0);
  // Only the confirmation is sent, no AI request.
  expect(changing).toEqual(["PUT /api/consent"]);
  expect(await exists(consentFile(project.dir))).toBe(true);

  // The window knows the confirmation at once: Data notice now shows the view mode.
  await dataNoticeLink(page).click();
  await expect(dialog(page).getByText(CONFIRMED_TEXT)).toBeVisible();
});
