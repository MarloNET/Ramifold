import fsp from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { DEFAULT_SEED } from "../../tools/seed/seed-scenarios";
import { expect, expectNoAxeViolations, ramifoldTest as test } from "./fixtures";

// Layout settings in the browser (TechSpec 2.19 "Layout-Einstellungen", REQ-077; story #367, task #368): reading the
// entry `ramifold.layout` once before the first render, invalid values give the defaults, blocked storage stays silent.
// F-LAY-01 (AC-REQ-077-01) and the reading and blocked-storage parts of F-LAY-09 (AC-REQ-077-09, -10). Changing the
// settings through the splitter and the collapse buttons, and the rest of F-LAY-09, follow with task #369.

const RAG = DEFAULT_SEED.rag;
const KEY = "ramifold.layout";

test.use({ scenario: "default", viewport: { width: 1440, height: 900 } });

const width = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!.width;
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function openEmbedding(page: Page) {
  await page.goto(`/plans/${RAG.planId}`);
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.2 Embedding-Modell, Concept", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "2.2 Embedding-Modell" })).toBeVisible();
}

/** Puts `entry` into the localStorage of the instance before any script of the page runs. */
async function remember(page: Page, entry: string) {
  await page.addInitScript(([key, value]) => window.localStorage.setItem(key!, value!), [KEY, entry]);
}

async function expectDefaults(page: Page) {
  await expect.poll(() => width(page, ".workspace__result")).toBe(400);
  await expect.poll(() => width(page, ".workspace__plan")).toBe(260);
  await expect(button(page, "Collapse plan")).toHaveAttribute("aria-expanded", "true");
  await expect(button(page, "Collapse result")).toHaveAttribute("aria-expanded", "true");
}

test("UI-003.default, F-LAY-01 (AC-REQ-077-01): without remembered settings the result is 400 px and both areas are expanded", async ({ page }) => {
  await openEmbedding(page);
  await expectDefaults(page);
  // Reading writes nothing.
  expect(await page.evaluate((key) => window.localStorage.getItem(key), KEY)).toBeNull();
  await expectNoAxeViolations(page);
});

test("UI-003.default (DER-367-03): valid remembered settings apply from the first render", async ({ page }) => {
  await remember(page, JSON.stringify({ resultWidth: 560, planCollapsed: true, resultCollapsed: false }));
  await openEmbedding(page);
  await expect.poll(() => width(page, ".workspace__result")).toBe(560);
  await expect.poll(() => width(page, ".workspace__plan")).toBe(52);
  await expect(page.getByRole("button", { name: /^Expand plan/ })).toHaveAttribute("aria-expanded", "false");
  await expectNoAxeViolations(page);
});

test("UI-003.default, F-LAY-09 (AC-REQ-077-10): a width of 900 changed by hand gives 400 px", async ({ page }) => {
  await remember(page, JSON.stringify({ resultWidth: 900 }));
  await openEmbedding(page);
  await expectDefaults(page);
});

test("UI-003.default (DER-367-03): an unreadable entry gives all defaults", async ({ page }) => {
  await remember(page, "{resultWidth: 560, planCollapsed: true");
  await openEmbedding(page);
  await expectDefaults(page);
});

test("UI-003.default, F-LAY-09 (AC-REQ-077-09): with blocked storage the defaults apply, adding a node works, no message, no console, terminal or error log entry", async ({
  page,
  project,
  ramifold,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
    });
  });
  const logPath = path.join(project.dir, ".ramifold", "local", "errors.log");
  const log = await fsp.readFile(logPath, "utf8").catch(() => "");
  const stdout = ramifold.stdout();
  const stderr = ramifold.stderr();

  await openEmbedding(page);
  await expectDefaults(page);
  await expect(page.getByRole("alert")).toHaveCount(0);

  await button(page, "Add child").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "Title (required)" }).fill("Modellvergleich");
  await dialog.getByRole("button", { name: "Add node" }).click();
  await expect(page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.2.3 Modellvergleich, No result yet", exact: true })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);

  // Reload: a full new load of the page.
  await openEmbedding(page);
  await expectDefaults(page);
  // Console errors fail the test in the page fixture; terminal and error log stay as they were.
  expect(ramifold.stdout()).toBe(stdout);
  expect(ramifold.stderr()).toBe(stderr);
  expect(await fsp.readFile(logPath, "utf8").catch(() => "")).toBe(log);
  await expectNoAxeViolations(page);
});

test("UI-003.collapsed (DER-367-03): a remembered collapsed result is 44 px wide whatever width is remembered; expanded it has that width", async ({ page }) => {
  await remember(page, JSON.stringify({ resultWidth: 480, resultCollapsed: true }));
  await openEmbedding(page);
  await expect.poll(() => width(page, ".workspace__result")).toBe(44);
  await button(page, "Expand result").click();
  await expect.poll(() => width(page, ".workspace__result")).toBe(480);
});

test.describe("tier medium at 1100 × 800", () => {
  test.use({ viewport: { width: 1100, height: 800 } });

  test("UI-003 medium (TechSpec 2.19): remembered settings do not apply, the result stays 320 px and the tree 52 px", async ({ page }) => {
    await remember(page, JSON.stringify({ resultWidth: 560, planCollapsed: false }));
    await openEmbedding(page);
    await expect.poll(() => width(page, ".workspace__result")).toBe(320);
    await expect.poll(() => width(page, ".workspace__plan")).toBe(52);
  });
});
