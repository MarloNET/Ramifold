import fsp from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { DEFAULT_SEED, SEED_SCENARIOS, writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { startRamifold } from "../helpers/ramifold-process";
import { createTempProject } from "../helpers/temp-project";
import { expect, expectNoAxeViolations, loadFonts, ramifoldTest as test } from "./fixtures";

// Layout settings in the browser (TechSpec 2.19 "Layout-Einstellungen", "Trenner", "Layout-Stufen", REQ-077; story
// #367): reading the entry `ramifold.layout` once before the first render, invalid values give the defaults, blocked
// storage stays silent (task #368); changing the width with the splitter (pattern "Window Splitter", ResultSplitter) and
// collapsing the tree and result areas, remembered only in tier `wide` (task #369). F-LAY-01 to F-LAY-04, F-LAY-08 and
// F-LAY-09 of TechSpec 6 (AC-REQ-077-01 to -12), DER-367-01, DER-367-03, DER-367-04. Browser zoom is emulated by the
// CSS width it gives (150 % of 1440 × 900 = 960 × 600, TechSpec 2.19 "Layout-Stufen"); "another browser" is a new
// browser context with its own storage (Firefox and WebKit projects come with T-15).

const RAG = DEFAULT_SEED.rag;
const KEY = "ramifold.layout";

test.use({ scenario: "default", viewport: { width: 1440, height: 900 } });

const width = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!.width;
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const splitter = (page: Page) => page.getByRole("separator", { name: "Resize result", exact: true });
const stored = (page: Page) => page.evaluate((key) => window.localStorage.getItem(key), KEY);
const storedEntry = async (page: Page) => JSON.parse((await stored(page)) ?? "null") as Record<string, unknown> | null;

/** Width of the result area and value of the splitter. */
async function expectResultWidth(page: Page, px: number) {
  await expect.poll(() => width(page, ".workspace__result")).toBe(px);
  await expect(splitter(page)).toHaveAttribute("aria-valuenow", String(px));
}

/** Drags the splitter by `dx` CSS px (positive: to the right, the result gets narrower) and releases it unless `hold`. */
async function dragSplitter(page: Page, dx: number, options: { hold?: boolean } = {}) {
  const box = (await splitter(page).boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y, { steps: 5 });
  if (!options.hold) await page.mouse.up();
}

/** 400 → End 640 → Shift+→ 576 → → 560, with the keyboard. */
async function set560WithKeys(page: Page) {
  await splitter(page).focus();
  await page.keyboard.press("End");
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expectResultWidth(page, 560);
}

async function attachScreenshot(page: Page, state: string) {
  const name = `${state}@${page.viewportSize()!.width}.png`;
  await test.info().attach(name, { body: await page.screenshot({ path: test.info().outputPath(name) }), contentType: "image/png" });
}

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
  // Task #369: the width set holds in this window until it is reloaded.
  await set560WithKeys(page);
  await button(page, "Collapse plan").click();
  await expect.poll(() => width(page, ".workspace__plan")).toBe(52);
  await expect(page.getByRole("alert")).toHaveCount(0);

  await button(page, "Add child").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "Title (required)" }).fill("Modellvergleich");
  await dialog.getByRole("button", { name: "Add node" }).click();
  await expect(page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.2.3 Modellvergleich, No result yet", exact: true })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expectResultWidth(page, 560);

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

test("UI-003.default, F-LAY-02 (AC-REQ-077-02, -03; DER-367-01): 560 px with keyboard and mouse and the collapsed tree survive reload and a restart on the same address", async ({
  page,
  context,
  project,
  ramifold,
}) => {
  await openEmbedding(page);
  await expect(splitter(page)).toHaveAttribute("aria-orientation", "vertical");
  await expect(splitter(page)).toHaveAttribute("aria-valuemin", "320");
  await expect(splitter(page)).toHaveAttribute("aria-valuemax", "640");
  await set560WithKeys(page);
  // Dragging with the mouse as well: 80 px to the right and back.
  await dragSplitter(page, 80);
  await expectResultWidth(page, 480);
  await dragSplitter(page, -80);
  await expectResultWidth(page, 560);
  await button(page, "Collapse plan").click();
  await expect.poll(() => width(page, ".workspace__plan")).toBe(52);
  expect(await storedEntry(page)).toEqual({ resultWidth: 560, planCollapsed: true });
  await attachScreenshot(page, "UI-003.collapsed");

  // Reload.
  await openEmbedding(page);
  await expectResultWidth(page, 560);
  await expect.poll(() => width(page, ".workspace__plan")).toBe(52);
  await expect(page.getByRole("button", { name: /^Expand plan/ })).toHaveAttribute("aria-expanded", "false");
  await expect(button(page, "Collapse result")).toHaveAttribute("aria-expanded", "true");

  // AC-REQ-077-03: browser window closed, Ramifold ended and started again for the same folder on the same port.
  const port = ramifold.port;
  await page.close();
  await ramifold.stop();
  const restarted = await startRamifold({ folder: project.dir, port: String(port) });
  try {
    const again = await context.newPage();
    await openEmbedding(again);
    await expectResultWidth(again, 560);
    await expect.poll(() => width(again, ".workspace__plan")).toBe(52);
  } finally {
    await restarted.stop();
  }
});

test("UI-003.default, F-LAY-03 (AC-REQ-077-04; DER-367-01): limits 640 and 320, steps 16 and 64, Home, End, double click; the drag is written on release", async ({ page }) => {
  await openEmbedding(page);
  await expectResultWidth(page, 400);

  // Trying 700 px, then 300 px.
  await dragSplitter(page, -300, { hold: true });
  await expectResultWidth(page, 640);
  expect(await stored(page), "nothing written while dragging").toBeNull();
  await page.mouse.up();
  expect(await storedEntry(page)).toEqual({ resultWidth: 640 });
  await dragSplitter(page, 340);
  await expectResultWidth(page, 320);
  expect(await storedEntry(page)).toEqual({ resultWidth: 320 });

  // Keyboard, each step written.
  const steps: [string, number][] = [
    ["ArrowLeft", 336],
    ["Shift+ArrowLeft", 400],
    ["ArrowRight", 384],
    ["Shift+ArrowRight", 320],
    ["ArrowRight", 320],
    ["End", 640],
    ["ArrowLeft", 640],
    ["Home", 320],
  ];
  await splitter(page).focus();
  for (const [key, px] of steps) {
    await page.keyboard.press(key);
    await expectResultWidth(page, px);
    expect(await storedEntry(page)).toEqual({ resultWidth: px });
  }
  await expectNoAxeViolations(page);

  await splitter(page).dblclick();
  await expectResultWidth(page, 400);
  expect(await storedEntry(page)).toEqual({ resultWidth: 400 });
  await attachScreenshot(page, "UI-003.default");
});

test("UI-003.default, F-LAY-04 (AC-REQ-077-05, -06): another browser and another address have their own values", async ({ page, browser, ramifold }) => {
  await openEmbedding(page);
  await set560WithKeys(page);
  await button(page, "Collapse plan").click();

  // Another browser: own storage.
  const other = await browser.newContext({ baseURL: ramifold.url, viewport: { width: 1440, height: 900 } });
  try {
    const otherPage = await other.newPage();
    await openEmbedding(otherPage);
    await expectDefaults(otherPage);
  } finally {
    await other.close();
  }

  // A second instance for another folder on another port (address Y) in the same browser, then X again.
  const second = await createTempProject();
  await SEED_SCENARIOS.default!(second.dir);
  const y = await startRamifold({ folder: second.dir });
  try {
    await page.goto(`${y.url}/plans/${RAG.planId}`);
    await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.2 Embedding-Modell, Concept", exact: true }).click();
    await expectDefaults(page);
    expect(await stored(page)).toBeNull();
    // Back to X before Y ends, so that no event stream of Y breaks off.
    await page.goto(ramifold.url);
  } finally {
    await y.stop();
    await second.cleanup();
  }
  await openEmbedding(page);
  await expectResultWidth(page, 560);
  await expect.poll(() => width(page, ".workspace__plan")).toBe(52);
});

test("UI-003.default, F-LAY-04 (AC-REQ-077-07): the collapsed node 2 is not remembered, the width of 480 px is", async ({ page }) => {
  await openEmbedding(page);
  const tree = page.getByRole("treegrid", { name: "Plan" });
  await tree.getByRole("button", { name: /^Collapse 2 Retrieval/ }).click();
  await expect(tree.getByRole("row", { name: /^2\.1 Chunking/ })).toHaveCount(0);
  await splitter(page).focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowLeft");
  await expectResultWidth(page, 480);

  await page.reload();
  await expect.poll(() => width(page, ".workspace__result")).toBe(480);
  await expect(tree.getByRole("button", { name: /^Collapse 2 Retrieval/ })).toBeVisible();
  await expect(tree.getByRole("row", { name: /^2\.1 Chunking/ })).toBeVisible();
  expect(await storedEntry(page)).toEqual({ resultWidth: 480 });
});

test("UI-003.default, F-LAY-08 (AC-REQ-077-11; DER-367-04): at 150 % zoom and back the remembered 560 px and the collapsed tree apply again", async ({ page }) => {
  await openEmbedding(page);
  await set560WithKeys(page);
  await button(page, "Collapse plan").click();
  const entry = await stored(page);

  // 150 % zoom: CSS width 960 (tier narrow), no splitter; "Show plan" only for this window.
  await page.setViewportSize({ width: 960, height: 600 });
  await expect(splitter(page)).toHaveCount(0);
  await page.getByRole("button", { name: /^Show plan/ }).click();
  await expect(page.getByRole("button", { name: /^Hide plan/ })).toHaveAttribute("aria-expanded", "true");

  await page.setViewportSize({ width: 1440, height: 900 });
  await expectResultWidth(page, 560);
  await expect.poll(() => width(page, ".workspace__plan")).toBe(52);
  expect(await stored(page)).toBe(entry);
});

test.describe("tier medium at 1100 × 800 (DER-367-04, AL-20)", () => {
  test.use({ viewport: { width: 1100, height: 800 } });

  test("UI-003 medium: no splitter; collapsing and expanding hold only in this window and leave the remembered values unchanged", async ({ page }) => {
    await remember(page, JSON.stringify({ resultWidth: 480 }));
    await openEmbedding(page);
    await expect(splitter(page)).toHaveCount(0);
    await page.getByRole("button", { name: /^Expand plan/ }).click();
    await expect.poll(() => width(page, ".workspace__plan")).toBe(260);
    await button(page, "Collapse result").click();
    await expect.poll(() => width(page, ".workspace__result")).toBe(44);
    expect(await stored(page)).toBe(JSON.stringify({ resultWidth: 480 }));

    // From 1280 px the remembered values apply; back in medium its window state is still there.
    await page.setViewportSize({ width: 1440, height: 900 });
    await expectResultWidth(page, 480);
    await expect.poll(() => width(page, ".workspace__plan")).toBe(260);
    await page.setViewportSize({ width: 1100, height: 800 });
    await expect.poll(() => width(page, ".workspace__plan")).toBe(260);
    await expect.poll(() => width(page, ".workspace__result")).toBe(44);
    expect(await stored(page)).toBe(JSON.stringify({ resultWidth: 480 }));
  });
});

test.describe("server-down (DER-367-04)", () => {
  // The browser logs the end of the event stream when Ramifold ends.
  test.use({ expectedConsoleErrors: [/ERR_INCOMPLETE_CHUNKED_ENCODING/] });

  test("UI-003.server-down: splitter and collapsing stay usable, not aria-disabled, and are remembered", async ({ page, ramifold }) => {
    await openEmbedding(page);
    await loadFonts(page);
    await ramifold.stop();
    await expect(page.locator(".server-down-banner").getByRole("alert")).toBeVisible();

    await expect(splitter(page)).not.toHaveAttribute("aria-disabled", "true");
    await splitter(page).focus();
    await page.keyboard.press("ArrowLeft");
    await expectResultWidth(page, 416);
    await dragSplitter(page, -64);
    await expectResultWidth(page, 480);
    await expect(button(page, "Collapse plan")).not.toHaveAttribute("aria-disabled", "true");
    await button(page, "Collapse plan").click();
    await expect.poll(() => width(page, ".workspace__plan")).toBe(52);
    await button(page, "Collapse result").click();
    await expect.poll(() => width(page, ".workspace__result")).toBe(44);
    await button(page, "Expand result").click();
    await expectResultWidth(page, 480);
    expect(await storedEntry(page)).toEqual({ resultWidth: 480, planCollapsed: true, resultCollapsed: false });
    await attachScreenshot(page, "UI-003.server-down");
    // The tooltip of the focused "Collapse result" lies outside the landmarks (axe "region"); Esc closes it.
    await page.keyboard.press("Escape");
    await expectNoAxeViolations(page);
  });
});

test("UI-003.default, F-LAY-09 (AC-REQ-077-12): window B takes over the width of window A on reload, and a change in B keeps it", async ({ page, context }) => {
  const b = await context.newPage();
  await openEmbedding(page);
  await openEmbedding(b);

  await splitter(page).focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowLeft");
  await expectResultWidth(page, 480);
  // B still shows what it read when it loaded (no live sync), and its change keeps A's width.
  await expectResultWidth(b, 400);
  await button(b, "Collapse plan").click();
  expect(await storedEntry(b)).toEqual({ resultWidth: 480, planCollapsed: true });

  await b.reload();
  await expect.poll(() => width(b, ".workspace__result")).toBe(480);
  await expect.poll(() => width(b, ".workspace__plan")).toBe(52);
  await page.reload();
  await expect.poll(() => width(page, ".workspace__result")).toBe(480);
  await expect.poll(() => width(page, ".workspace__plan")).toBe(52);
  await b.close();
});

test.describe("F-LAY-09 (AC-REQ-077-08)", () => {
  test.use({ scenario: "empty" });

  const MARKER = "MARKER-LAYOUT-7";
  const P = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9K7P1", root: "01JDQ7Z8M3A6Y2W4X5V7T9K7A0", n2: "01JDQ7Z8M3A6Y2W4X5V7T9K7A2", n22: "01JDQ7Z8M3A6Y2W4X5V7T9K7A4" };

  test.beforeEach(async ({ project }) => {
    await writeSeedArea(project.dir);
    const at = "2026-11-04T09:00:00.000Z";
    await writeSeedPlan(project.dir, {
      planId: P.planId,
      createdAt: "2026-11-03T10:00:00.000Z",
      nodes: [
        { id: P.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
        { id: P.n2, parentId: P.root, title: "Retrieval", position: "a0" },
        { id: P.n22, parentId: P.n2, title: `Embedding ${MARKER}`, objective: `Auftrag ${MARKER}`, position: "a1" },
      ],
      results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9K7F1", nodeId: P.n22, status: "concept", content: `Ergebnis ${MARKER}`, createdAt: at }],
      chats: [
        {
          id: "01JDQ7Z8M3A6Y2W4X5V7T9K7G1",
          nodeId: P.n22,
          createdAt: at,
          events: [
            { t: "planner_message", id: "01JDQ7Z8M3A6Y2W4X5V7T9K7Q1", text: `Frage ${MARKER}`, at },
            // A complete answer for "Use in result" (task #374).
            { t: "ai_start", id: "01JDQ7Z8M3A6Y2W4X5V7T9K7Q2", replyTo: "01JDQ7Z8M3A6Y2W4X5V7T9K7Q1", sessionRebuilt: false, at },
            { t: "ai_text", id: "01JDQ7Z8M3A6Y2W4X5V7T9K7Q2", text: `Antwort ${MARKER}` },
            { t: "ai_end", id: "01JDQ7Z8M3A6Y2W4X5V7T9K7Q2", status: "complete", at },
          ],
        },
      ],
    });
    await project.git("init", "--quiet", "--initial-branch=main");
    await project.git("config", "user.email", "test@example.invalid");
    await project.git("config", "user.name", "Ramifold Test");
    await project.git("config", "commit.gpgsign", "false");
    await project.git("add", "-A");
    await project.git("commit", "--quiet", "-m", "seed");
  });

  // REQ-052 (task #374, TechSpec 5 "REQ-052 Ausnahme"): Use in result, Discard draft and the progress counter leave the
  // project folder unchanged as well.
  test("UI-003.default: the entry holds only the three settings, no marker, no path; checksums and git status unchanged, also after Use in result, Discard draft and with the counter", async ({
    page,
    project,
  }) => {
    const open = async () => {
      await page.goto(`/plans/${P.planId}`);
      await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: /^1\.1 Embedding MARKER-LAYOUT-7/ }).click();
      await expect(page.getByRole("heading", { level: 1, name: `1.1 Embedding ${MARKER}` })).toBeVisible();
    };
    await open();
    const status = await project.git("status", "--porcelain", "--untracked-files=all");
    const sums = await checksums(project.dir);
    const counter = page.locator(".workspace__plan-head .workspace__plan-count");
    await expect(counter).toHaveText("0 of 3 fixed");

    // Use in result: Append as section, then Discard draft.
    const answer = page.getByRole("log").locator(".chat-message").filter({ hasText: `Antwort ${MARKER}` });
    await answer.getByRole("button", { name: "Use in result" }).click();
    await page.getByRole("menu", { name: "Use in result" }).getByRole("menuitem", { name: "Append as section" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("textbox", { name: "Result (Markdown)" })).toHaveValue(`Ergebnis ${MARKER}\n\nAntwort ${MARKER}`);
    await dialog.getByRole("button", { name: "Discard draft" }).click();
    await page.getByRole("alertdialog", { name: "Discard the draft?" }).getByRole("button", { name: "Discard draft" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator(".result-content")).toHaveText(`Ergebnis ${MARKER}`);

    await set560WithKeys(page);
    await dragSplitter(page, 80);
    await button(page, "Collapse plan").click();
    await button(page, "Collapse result").click();
    await button(page, "Expand result").click();
    await page.getByRole("button", { name: /^Expand plan/ }).click();
    await button(page, "Collapse plan").click();
    await button(page, "Collapse result").click();
    await open();
    await expect.poll(() => width(page, ".workspace__result")).toBe(44);
    await expect(page.getByRole("button", { name: "Expand plan, 0 of 3 fixed" })).toBeVisible();

    const storage = await page.evaluate(() => Object.entries(window.localStorage));
    expect(storage.map(([key]) => key)).toEqual([KEY]);
    const raw = storage[0]![1];
    expect(Object.keys(JSON.parse(raw)).sort()).toEqual(["planCollapsed", "resultCollapsed", "resultWidth"]);
    expect(raw).not.toContain(MARKER);
    expect(raw).not.toContain(project.dir);
    expect(raw).not.toContain(path.basename(project.dir));
    expect(await checksums(project.dir)).toEqual(sums);
    expect(await project.git("status", "--porcelain", "--untracked-files=all")).toBe(status);
    expect(status).toBe("");
  });
});
