import { test as base, expect } from "@playwright/test";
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

const WEBKIT_SCREENSHOT_STYLE = "Refused to apply a stylesheet because its hash, its nonce, or 'unsafe-inline' does not appear in the style-src directive";

/**
 * Firefox before 163 crashes the tab when an ARIA element reflection property (for example `ariaLabelledByElements`)
 * of one element is read from two JS worlds (Mozilla bug 2090055, Playwright issue 43967): here axe in the page world
 * and getByRole in Playwright's utility world. The app never reads these properties; in the page world of the tests
 * they read as undefined, so axe falls back to the attributes.
 * shortcut: test-only workaround, remove once the Playwright Firefox is version 163 or newer.
 */
const HIDE_ARIA_ELEMENT_REFLECTION = `for (const name of ["ariaActiveDescendantElement", "ariaControlsElements", "ariaDescribedByElements",
  "ariaDetailsElements", "ariaErrorMessageElements", "ariaFlowToElements", "ariaLabelledByElements", "ariaOwnsElements"]) {
  Object.defineProperty(Element.prototype, name, { get: () => undefined, configurable: true });
}`;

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
  context: async ({ context, browserName }, use) => {
    if (browserName === "firefox") await context.addInitScript(HIDE_ARIA_ELEMENT_REFLECTION);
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
  page: async ({ page, expectedConsoleErrors, browserName }, use) => {
    const consoleErrors: string[] = [];
    page.on("console", (message) => {
      // In WebKit, page.screenshot() itself appends a <style> element (Playwright syncs animations that way), which
      // the CSP style-src 'self' refuses. Not the app's: Chromium and Firefox still catch a <style> of the app.
      if (browserName === "webkit" && message.text().startsWith(WEBKIT_SCREENSHOT_STYLE)) return;
      if (message.type() === "error") consoleErrors.push(message.text());
    });
    await use(page);
    expect(consoleErrors.filter((error) => !expectedConsoleErrors.some((expected) => expected.test(error)))).toEqual([]);
  },
});

export { expect };
