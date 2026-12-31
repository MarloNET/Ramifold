import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type Locator, type Page } from "@playwright/test";
import { SEED_SCENARIOS } from "../../tools/seed/seed-scenarios";
import { startRamifold, type RunningRamifold } from "../helpers/ramifold-process";
import { createTempProject, type TempProject } from "../helpers/temp-project";

// Playwright fixture per test: own project folder (seed scenario), own Ramifold instance on a free port,
// baseURL of that instance. Requests to other hosts than the instance are blocked (no network); a request to a target
// outside 127.0.0.1 and localhost fails the test (REQ-056). Console errors
// (for example CSP violations) fail the test, except the ones a test expects (`expectedConsoleErrors`, for example the
// browser line of a forced error response).

type RamifoldFixtures = {
  scenario: keyof typeof SEED_SCENARIOS;
  /** Environment of the instance on top of startRamifold's (which sets RAMIFOLD_AGENT=fake). */
  ramifoldEnv: Record<string, string | undefined>;
  expectedConsoleErrors: RegExp[];
  project: TempProject;
  ramifold: RunningRamifold;
};

export const ramifoldTest = base.extend<RamifoldFixtures>({
  scenario: ["empty", { option: true }],
  ramifoldEnv: [{}, { option: true }],
  expectedConsoleErrors: [[], { option: true }],
  project: async ({ scenario }, use) => {
    const project = await createTempProject();
    await SEED_SCENARIOS[scenario]!(project.dir);
    await use(project);
    await project.cleanup();
  },
  ramifold: async ({ project, ramifoldEnv }, use) => {
    const ramifold = await startRamifold({ folder: project.dir, env: ramifoldEnv });
    await use(ramifold);
    await ramifold.stop();
  },
  baseURL: async ({ ramifold }, use) => use(ramifold.url),
  context: async ({ context }, use) => {
    // REQ-056 (task #145): a request to any target other than 127.0.0.1 and localhost fails the test.
    const externalRequests: string[] = [];
    await context.route("**/*", (route) => {
      const url = route.request().url();
      const { hostname } = new URL(url);
      if (hostname !== "127.0.0.1" && hostname !== "localhost") externalRequests.push(url);
      return hostname === "127.0.0.1" ? route.fallback() : route.abort();
    });
    await use(context);
    expect(externalRequests, "requests to targets outside 127.0.0.1 and localhost (REQ-056)").toEqual([]);
  },
  page: async ({ page, expectedConsoleErrors }, use) => {
    const consoleErrors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    await use(page);
    expect(consoleErrors.filter((error) => !expectedConsoleErrors.some((expected) => expected.test(error)))).toEqual([]);
  },
});

/** axe scan of the current view: no violation (REQ-062, TechSpec 5: axe in every E2E test). */
export async function expectNoAxeViolations(page: Page, message?: string) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) })), message).toEqual([]);
}

/** The text of the chat field "Message", its lines joined with `\n`; `toHaveValue` only works for native fields (#536). */
export async function messageText(field: Locator): Promise<string> {
  return (await field.locator("p").allTextContents()).join("\n");
}

export async function expectMessage(field: Locator, text: string): Promise<void> {
  await expect.poll(() => messageText(field)).toBe(text);
}

/**
 * Loads all font faces; call it before Ramifold stops while the page stays open. The browser loads each face when text
 * first needs it. A face still loading when Ramifold ends breaks off with ERR_CONNECTION_RESET, one requested afterwards
 * fails with ERR_CONNECTION_REFUSED (bugs #489, #523).
 */
export async function loadFonts(page: Page) {
  await page.evaluate(() => Promise.all([...document.fonts].map((font) => font.load())));
}

/** The tooltip of a button (TechSpec 2.16). `includeHidden`: icon button tooltips lie in an `aria-hidden` layer (#439).
 * Without the tree row tooltip, which opens after TOOLTIP_DELAY_MS wherever the pointer happens to rest on a row. */
export const buttonTooltip = (page: Page) => page.getByRole("tooltip", { includeHidden: true }).and(page.locator(":not(.tree-tooltip)"));

/** Opens the ⋯ menu "More actions" of the node header (TechSpec 2.19 "Knotenkopf") and returns the menu. */
export async function openNodeMenu(page: Page) {
  await page.getByRole("button", { name: "More actions", exact: true }).click();
  const menu = page.getByRole("menu", { name: "More actions" });
  await expect(menu).toBeVisible();
  return menu;
}

/** An entry of the open ⋯ menu: Rename, Edit objective, Move up, Move down, Delete node …. */
export const nodeMenuItem = (page: Page, name: string) => page.getByRole("menuitem", { name, exact: true });

/** Opens the ⋯ menu and returns its entry `name`, for example to click it. */
export async function nodeAction(page: Page, name: string) {
  await openNodeMenu(page);
  return nodeMenuItem(page, name);
}

/** The dialog UI-005 "Suggested sub-items for <Nr> <Titel>" (TechSpec 2.9). */
export const suggestionsDialog = (page: Page) => page.getByRole("dialog", { name: /^Suggested sub-items for / });

/** "Add selected (n)" of UI-005, also while it reads "Adding…". */
export const addSelectedButton = (page: Page) => suggestionsDialog(page).getByRole("button", { name: /^(Add selected \(\d+\)|Adding…)$/ });

/** Selects only suggestion `n` in UI-005 and adds it. */
export async function addOnlySuggestion(page: Page, n: number) {
  const checkboxes = suggestionsDialog(page).getByRole("checkbox", { name: /^Select suggestion \d+$/ });
  for (const [i, checkbox] of (await checkboxes.all()).entries()) await checkbox.setChecked(i + 1 === n);
  await addSelectedButton(page).click();
}

/**
 * The disabled actions of UI-003 look greyed out like in the mockups permission, read-only and server-down (task #449,
 * UIP-12-01 to UIP-12-03): muted (`text-muted`, #4A5561) and faded, without a background of their own ("Send" keeps
 * the grey fill of the primary button); "Edit result" is only the pencil, faded more strongly. `aria-disabled` stays.
 */
export async function expectGreyedOutActions(scope: Page | Locator, names: string[]) {
  for (const name of names) {
    const action = scope.getByRole("button", { name, exact: true });
    await expect(action, name).toHaveAttribute("aria-disabled", "true");
    await expect(action, name).toHaveCSS("color", "rgb(74, 85, 97)");
    if (name === "Edit result") {
      await expect(action).toHaveText("");
      await expect(action.locator('[data-icon="edit-result"]')).toHaveCount(1);
      await expect(action).toHaveCSS("opacity", "0.4");
    } else {
      await expect(action, name).toHaveCSS("opacity", "0.85");
      if (name !== "Send") await expect(action, name).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    }
  }
}

export { expect };
