import fsp from "node:fs/promises";
import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import { DEFAULT_SEED, UNREADABLE_SEED } from "../../tools/seed/seed-scenarios";
import { expect, expectNoAxeViolations, ramifoldTest, suggestionsDialog } from "./fixtures";

// Proof of the selected WCAG 2.2 AA criteria of REQ-062 (task #162, TechSpec 2.16 and 5): every flow of Requirements
// 5.2 driven only with the keyboard (2.1.1), with visible focus at every stop (2.4.7) in reading order (2.4.3), an axe
// scan of every view and state on the way (4.1.2, 1.4.3 and the rest of axe), the same walkthroughs at 640 × 400 as
// the 200 % zoom of a 1280 × 800 window (1.4.4), and the symbols of the messages and marks via `data-icon`. The colour
// pairs of DESIGN.md are checked in test/unit/tokens.test.ts. The manual run in Chrome and Firefox is the owner's.

const { fakeScenarios } = (await import(path.resolve("tools/fake-claude/scenarios.mjs"))) as {
  fakeScenarios: Record<string, { requests: unknown[]; default: unknown }>;
};
const scenarioFile = (projectDir: string) => path.join(projectDir, "scenario.json");
const writeScenario = (projectDir: string, scenario: unknown) => fsp.writeFile(scenarioFile(projectDir), JSON.stringify(scenario));

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    await writeScenario(project.dir, fakeScenarios.demo);
    await use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) });
  },
});

/** 1280 × 800 at 100 % zoom is the smallest supported window (REQ-067); 1024 × 640, 853 × 533 and 640 × 400 are the
 * same window at 125 %, 150 % and 200 % zoom (REQ-062, 1.4.4; TechSpec 2.19 "Layout-Stufen", 5). */
const VIEWPORTS = [
  { width: 1280, height: 800 },
  { width: 1024, height: 640 },
  { width: 853, height: 533 },
  { width: 640, height: 400 },
];

/** A line of the chat answer of scenario `demo` (tools/fake-claude/scenarios.mjs). */
const DEMO_LINE = "This answer comes from the simulated Claude Code, not from Claude.";
const MSG_008 = "Session was rebuilt from the saved chat history.";

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name, exact: true });
const button = (scope: Page | Locator, name: string | RegExp) => scope.getByRole("button", { name, exact: true });
const dialog = (page: Page) => page.getByRole("dialog");
const message = (page: Page) => page.getByRole("textbox", { name: "Message" });
const exportButton = (page: Page) => page.getByRole("banner").getByRole("button", { name: "Export", exact: true });

/** Records pointer presses and wheel events of the page; the keyboard walkthroughs must not cause any. (Chromium sends
 * its own mousemove after layout changes, so moves are not counted.) */
async function recordPointerEvents(page: Page) {
  await page.addInitScript(() => {
    const counter = window as unknown as { pointerEvents: string[] };
    counter.pointerEvents = [];
    for (const type of ["pointerdown", "pointerup", "mousedown", "mouseup", "wheel"])
      window.addEventListener(type, (e) => counter.pointerEvents.push(`${e.type} on ${(e.target as Element).tagName}`), true);
  });
  return () => page.evaluate(() => (window as unknown as { pointerEvents: string[] }).pointerEvents);
}

/** 2.4.7: the focused element shows the 2 px focus ring and lies in the viewport (not hidden by scrolling or zoom).
 * React Aria focuses a tree row without scrolling and scrolls it into view in the next animation frame, so the check
 * waits until the focus has settled in the viewport. */
async function expectFocusVisible(page: Page) {
  const readFocus = () => page.evaluate(() => {
    const element = document.activeElement;
    if (!element || element === document.body) return null;
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const inViewport = rect.bottom > 0 && rect.right > 0 && rect.top < window.innerHeight && rect.left < window.innerWidth;
    const name = element.getAttribute("aria-label") ?? (element.textContent ?? "").trim().slice(0, 40);
    return { element: `${element.tagName} "${name}"`, outline: style.outlineStyle, width: parseFloat(style.outlineWidth), inViewport };
  });
  await expect.poll(async () => (await readFocus()) ?? { inViewport: true }, { message: "focused element in the viewport" }).toMatchObject({ inViewport: true });
  const focus = await readFocus();
  if (!focus) return;
  expect(focus, `focus ring of ${focus.element}`).toMatchObject({ outline: "solid", inViewport: true });
  expect(focus.width, `focus ring width of ${focus.element}`).toBeGreaterThanOrEqual(2);
}

/** Opens the demo plan and waits until its root is shown: below 1024 px the document is the scroller of the chat, and
 * opening a node scrolls it to the end of the chat (UI-003 "bei Öffnen Scroll ans Ende"), which must not race the Tab. */
async function openPlan(page: Page) {
  await page.goto(`/plans/${DEFAULT_SEED.rag.planId}`);
  await expect(heading(page, DEFAULT_SEED.rag.title)).toBeVisible();
}

const isFocused = (target: Locator) => target.evaluateAll((elements) => elements.some((e) => e === document.activeElement));

/** Presses Tab (or Shift+Tab) until the target has the focus, checking the visible focus at every stop. */
async function tabTo(page: Page, target: Locator, key: "Tab" | "Shift+Tab" = "Tab") {
  await expect(target.first()).toBeAttached();
  for (let presses = 0; presses < 60; presses++) {
    if (await isFocused(target)) return;
    await page.keyboard.press(key);
    await expectFocusVisible(page);
  }
  throw new Error(`${target} not reached with ${key}`);
}

/** Tabs to "More actions" of the node header, opens the ⋯ menu with Enter, moves to the entry with the arrow keys and
 * presses Enter (TechSpec 2.19 "Knotenkopf"). */
async function openNodeMenuItem(page: Page, name: string) {
  await tabTo(page, button(page, "More actions"));
  await page.keyboard.press("Enter");
  const item = page.getByRole("menuitem", { name, exact: true });
  for (let presses = 0; presses < 6 && !(await isFocused(item)); presses++) await page.keyboard.press("ArrowDown");
  await expect(item).toBeFocused();
  await page.keyboard.press("Enter");
}

/** Below 1024 px (tier `narrow`, TechSpec 2.19) the tree starts closed and the result is a drawer. */
const narrow = (page: Page) => page.viewportSize()!.width < 1024;
/** From 1024 to below 1280 px (tier `medium`) the tree area starts collapsed to 52 px and there is no splitter. */
const medium = (page: Page) => !narrow(page) && page.viewportSize()!.width < 1280;
const showPlan = (page: Page) => button(page, /^Show plan, \d+ of \d+ fixed$/);
const resultDrawer = (page: Page) => page.getByRole("dialog", { name: "Result", exact: true });

/** Below 1024 px: opens the drawer of the result with "Result" in the node header. */
async function openResultDrawer(page: Page) {
  if (!narrow(page)) return;
  await tabTo(page, button(page, /^Result, /), "Shift+Tab");
  await page.keyboard.press("Enter");
  await expect(resultDrawer(page)).toBeVisible();
}

/** Below 1024 px: closes the drawer of the result with Esc if it is open. */
async function closeResultDrawer(page: Page) {
  if (!narrow(page) || !(await resultDrawer(page).isVisible())) return;
  await page.keyboard.press("Escape");
  await expect(resultDrawer(page)).toHaveCount(0);
}

/** Moves the focus in the tree with the arrow keys to the row and opens it with Enter; below 1024 px first opens the
 * tree with "Show plan" if it is closed. */
async function openWithKeyboard(page: Page, row: string, title: string, key: "ArrowDown" | "ArrowUp" = "ArrowDown") {
  if (narrow(page) && (await showPlan(page).count()) > 0) {
    await tabTo(page, showPlan(page), "Shift+Tab");
    await page.keyboard.press("Enter");
    await expect(tree(page)).toBeVisible();
  }
  await tabTo(page, tree(page).getByRole("row"));
  for (let presses = 0; presses < 40 && !(await isFocused(treeRow(page, row))); presses++) {
    await page.keyboard.press(key);
    await expectFocusVisible(page);
  }
  await expect(treeRow(page, row)).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(heading(page, title)).toBeVisible();
}

/** Checks a view: no axe violation (4.1.2, 1.4.3 and the other axe rules) and nothing beyond the window width (1.4.4). */
async function checkView(page: Page, view: string) {
  await expectNoAxeViolations(page, view);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow, `${view}: horizontal overflow of the page`).toBeLessThanOrEqual(0);
  const { width } = page.viewportSize()!;
  const name = `${view}@${width}.png`;
  await test.info().attach(name, { body: await page.screenshot({ path: test.info().outputPath(name) }), contentType: "image/png" });
}

for (const viewport of VIEWPORTS) {
  test.describe(`keyboard only at ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport });

    test.describe("project folder without plans", () => {
      test.use({ scenario: "empty" });

      test("flows 1 and 2 of 5.2: create and open a project, add, rename, edit, move, collapse and delete nodes", async ({ page }) => {
        // Hang limit above the central 60 s (TechSpec 4.1 (a)): one test walks through many screens with axe scans and AI runs.
        test.setTimeout(120_000);
        const pointerEvents = await recordPointerEvents(page);
        await page.goto("/");
        await expect(page.getByText("No project in this folder yet.")).toBeVisible();
        await checkView(page, "UI-001.empty");

        // UI-002: create the project.
        await tabTo(page, button(page, "New project"));
        await page.keyboard.press("Enter");
        await expect(dialog(page).getByRole("textbox", { name: "Title (required)" })).toBeFocused();
        await page.keyboard.type("Eigenes produktives RAG");
        await checkView(page, "UI-002.default");
        await tabTo(page, dialog(page).getByRole("textbox", { name: "Objective" }));
        await page.keyboard.type("Ein produktives RAG planen.");
        await tabTo(page, button(dialog(page), "Create project"));
        await page.keyboard.press("Enter");
        await expect(heading(page, "Eigenes produktives RAG")).toBeVisible();
        await checkView(page, "UI-003.default (root)");

        // UI-006: add two children of the root and one child of the second.
        for (const title of ["Retrieval", "Datenquellen"]) {
          await tabTo(page, button(page, "Add child"));
          await page.keyboard.press("Enter");
          await tabTo(page, dialog(page).getByRole("textbox", { name: "Title (required)" }));
          await page.keyboard.type(title);
          if (title === "Retrieval") await checkView(page, "UI-006.default (add child)");
          await tabTo(page, button(dialog(page), "Add node"));
          await page.keyboard.press("Enter");
          await expect(dialog(page)).toHaveCount(0);
          await openWithKeyboard(page, "Eigenes produktives RAG, No result yet", "Eigenes produktives RAG", "ArrowUp");
        }
        await openWithKeyboard(page, "2 Datenquellen, No result yet", "2 Datenquellen");
        await tabTo(page, button(page, "Add child"));
        await page.keyboard.press("Enter");
        await tabTo(page, dialog(page).getByRole("textbox", { name: "Title (required)" }));
        await page.keyboard.type("Quellen");
        await tabTo(page, button(dialog(page), "Add node"));
        await page.keyboard.press("Enter");
        await expect(treeRow(page, "2.1 Quellen, No result yet")).toBeVisible();

        // Rename and edit the objective of 2.1.
        await openWithKeyboard(page, "2.1 Quellen, No result yet", "2.1 Quellen");
        await openNodeMenuItem(page, "Rename");
        await tabTo(page, dialog(page).getByRole("textbox", { name: "Title (required)" }));
        await page.keyboard.press("ControlOrMeta+a");
        await page.keyboard.type("Quellen inventarisieren");
        await checkView(page, "UI-006.default (rename)");
        await tabTo(page, button(dialog(page), "Save title"));
        await page.keyboard.press("Enter");
        await expect(heading(page, "2.1 Quellen inventarisieren")).toBeVisible();
        await openNodeMenuItem(page, "Edit objective");
        await tabTo(page, dialog(page).getByRole("textbox", { name: "Objective" }));
        await page.keyboard.type("Alle Quellen auflisten.");
        await tabTo(page, button(dialog(page), "Save objective"));
        await page.keyboard.press("Enter");
        await expect(page.getByRole("region", { name: "Objective" })).toContainText("Alle Quellen auflisten.");

        // Move 2 Datenquellen up; the focus goes to More actions.
        await openWithKeyboard(page, "2 Datenquellen, No result yet", "2 Datenquellen", "ArrowUp");
        await openNodeMenuItem(page, "Move up");
        await expect(page.getByRole("status").filter({ hasText: "Moved to position 1" })).toBeVisible();
        await expect(heading(page, "1 Datenquellen")).toBeVisible();
        await expect(button(page, "More actions")).toBeFocused();
        // axe runs while the focused icon button shows its tooltip (#439).
        await expect(page.getByRole("tooltip", { includeHidden: true })).toHaveText("More actions");
        await checkView(page, "UI-003.disabled (Move up at the first child)");

        // Collapse and expand 1 Datenquellen with ← and →.
        await tabTo(page, tree(page).getByRole("row"), "Shift+Tab");
        await expect(treeRow(page, "1 Datenquellen, No result yet")).toBeFocused();
        await page.keyboard.press("ArrowLeft");
        await expect(treeRow(page, "1 Datenquellen, No result yet, +1")).toBeFocused();
        await expect(treeRow(page, "1.1 Quellen inventarisieren, No result yet")).toHaveCount(0);
        await page.keyboard.press("ArrowRight");
        await expect(treeRow(page, "1.1 Quellen inventarisieren, No result yet")).toBeVisible();

        // UI-007: delete 1 Datenquellen with its child after the warning.
        await openNodeMenuItem(page, "Delete node …");
        const warning = page.getByRole("alertdialog");
        await expect(button(warning, "Cancel")).toBeFocused();
        await checkView(page, "UI-007.default");
        await tabTo(page, warning.locator(".button--danger"));
        await page.keyboard.press("Enter");
        await expect(page.getByRole("status").filter({ hasText: "Node deleted" })).toBeVisible();
        await expect(treeRow(page, "1 Retrieval, No result yet")).toBeVisible();
        await expect(tree(page).getByRole("row")).toHaveCount(2);

        // Back to the project list and open the project again.
        await tabTo(page, page.getByRole("link", { name: "Projects" }), "Shift+Tab");
        await page.keyboard.press("Enter");
        await tabTo(page, page.getByRole("link", { name: "Eigenes produktives RAG" }));
        await checkView(page, "UI-001.default");
        await page.keyboard.press("Enter");
        await expect(narrow(page) ? showPlan(page) : tree(page)).toBeVisible();
        expect(await pointerEvents()).toEqual([]);
      });
    });

    test.describe("demo plan", () => {
      test.use({ scenario: "default" });

      test("flows 3 to 7 of 5.2: chat, context, suggestions, result and summary, Markdown and export", async ({ page }) => {
        // Hang limit above the central 60 s (TechSpec 4.1 (a)): one test walks through many screens with axe scans and AI runs.
        test.setTimeout(120_000);
        const pointerEvents = await recordPointerEvents(page);
        await page.goto("/");
        await tabTo(page, page.getByRole("link", { name: DEFAULT_SEED.rag.title }));
        await page.keyboard.press("Enter");
        await expect(heading(page, DEFAULT_SEED.rag.title)).toBeVisible();

        // Flow 7 (view): node 2 with the backflow note and Markdown with a table in the chat.
        await openWithKeyboard(page, "2 Retrieval, Concept", "2 Retrieval");
        await expect(page.getByRole("log").getByRole("table")).toBeVisible();
        await checkView(page, "UI-003.default (Markdown, backflow note)");

        // Flow 3: chat in 1 with the data notice before the first request.
        await openWithKeyboard(page, "1 Datenquellen und Ingestion, No result yet", "1 Datenquellen und Ingestion", "ArrowUp");
        await tabTo(page, message(page));
        await page.keyboard.type("Welche Formate kommen vor?");
        await page.keyboard.press("Enter");
        const notice = page.getByRole("dialog", { name: "Your content is sent to the AI provider" });
        await expect(notice).toBeVisible();
        await checkView(page, "UI-009.default");
        await tabTo(page, notice.getByRole("checkbox", { name: "I understand and want to continue" }));
        await page.keyboard.press("Space");
        await tabTo(page, button(notice, "Continue"));
        await page.keyboard.press("Enter");
        await expect(page.getByRole("log")).toContainText(DEMO_LINE);
        await checkView(page, "UI-003.default (chat answer)");

        // Flow 4: show the context; ESC returns the focus to the action.
        await tabTo(page, button(page, "Show context"));
        await page.keyboard.press("Enter");
        await expect(page.getByRole("dialog", { name: "Context for 1 Datenquellen und Ingestion" })).toContainText("Datenquellen");
        await checkView(page, "UI-008.default");
        await page.keyboard.press("Escape");
        await expect(button(page, "Show context")).toBeFocused();

        // Flow 5: suggest sub-items; change a card and add it, discard a card, Discard all with its question.
        await tabTo(page, button(page, "Suggest sub-items"), "Shift+Tab");
        await page.keyboard.press("Enter");
        const suggestions = suggestionsDialog(page);
        const cards = suggestions.getByRole("group");
        const card = (n: number) => suggestions.getByRole("group", { name: `Suggestion ${n}`, exact: true });
        await expect(cards).toHaveCount(3);
        await checkView(page, "UI-005.default");
        await tabTo(page, card(1).getByRole("textbox", { name: "Title (required)" }));
        await page.keyboard.press("ControlOrMeta+a");
        await page.keyboard.type("Anforderungen klären");
        await checkView(page, "UI-005.default (card changed)");
        for (const n of [2, 3]) {
          await tabTo(page, card(n).getByRole("checkbox"));
          await page.keyboard.press("Space");
        }
        await checkView(page, "UI-005.default (part selected)");
        await page.keyboard.press("ControlOrMeta+Enter");
        await expect(cards).toHaveCount(2);
        await expect(card(1).getByRole("textbox", { name: "Title (required)" })).toBeFocused();
        await tabTo(page, button(card(1), "Discard"));
        await page.keyboard.press("Enter");
        await expect(cards).toHaveCount(1);
        await expect(card(1).getByRole("textbox", { name: "Title (required)" })).toHaveValue("Plan verification");
        await tabTo(page, card(1).getByRole("textbox", { name: "Objective" }));
        await page.keyboard.press("End");
        await page.keyboard.type(" Mit Testfällen.");
        await tabTo(page, button(suggestions, "Discard all"));
        await page.keyboard.press("Enter");
        const question = page.getByRole("dialog", { name: "Discard all suggestions?" });
        await expect(button(question, "Keep")).toBeFocused();
        await checkView(page, "UI-005.default (Discard all question)");
        await page.keyboard.press("Enter");
        await expect(question).toHaveCount(0);
        await expect(cards).toHaveCount(1);
        await expect(button(suggestions, "Discard all")).toBeFocused();
        await page.keyboard.press("Enter");
        await tabTo(page, button(question, "Discard all"));
        await page.keyboard.press("Enter");
        await expect(page.getByRole("status").filter({ hasText: "No suggestions left" })).toBeVisible();
        await expect(suggestions).toHaveCount(0);
        await expect(treeRow(page, "1.4 Anforderungen klären, No result yet")).toBeVisible();

        // Flow 5: suggest again and add them all.
        await expect(button(page, "Suggest sub-items")).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(cards).toHaveCount(3);
        await tabTo(page, button(suggestions, "Add selected (3)"));
        await page.keyboard.press("Enter");
        await expect(treeRow(page, "1.5 Clarify requirements, No result yet")).toBeVisible();
        await expect(treeRow(page, "1.7 Plan verification, No result yet")).toBeVisible();

        // Flow 6: write the result of 1 and save it as fixed plan.
        await openResultDrawer(page);
        await tabTo(page, button(page, "Edit result"));
        await page.keyboard.press("Enter");
        await tabTo(page, page.getByRole("textbox", { name: "Result (Markdown)" }));
        await page.keyboard.type("## Quellen\n\n- Confluence zuerst");
        await checkView(page, "UI-004.default");
        await tabTo(page, button(page, "Save as fixed plan"));
        await page.keyboard.press("Enter");
        await expect(treeRow(page, "1 Datenquellen und Ingestion, Fixed plan")).toBeVisible();
        await closeResultDrawer(page);

        // Flow 6: summarize 2 with the AI and save the draft as concept.
        await openWithKeyboard(page, "2 Retrieval, Concept", "2 Retrieval");
        await openResultDrawer(page);
        await tabTo(page, button(page, "Summarize with AI"));
        await page.keyboard.press("Enter");
        await expect(page.getByText("AI draft, not saved yet")).toBeVisible();
        await checkView(page, "UI-004.default (AI draft)");
        await tabTo(page, button(page, "Save as concept"));
        await page.keyboard.press("Enter");
        await expect(page.locator(".toast").filter({ hasText: "Saved as concept" })).toBeVisible();
        await expect(button(page, "Edit result")).toBeVisible();
        await closeResultDrawer(page);

        // Flow 7: export.
        await tabTo(page, exportButton(page), "Shift+Tab");
        await page.keyboard.press("Enter");
        await expect(page.getByRole("status").filter({ hasText: "Exported to" })).toBeVisible();
        await checkView(page, "UI-003.success");
        expect(await pointerEvents()).toEqual([]);
      });

      test("2.4.3: in UI-003 the focus follows the reading order of the design", async ({ page }) => {
        await openPlan(page);
        await openWithKeyboard(page, "2 Retrieval, Concept", "2 Retrieval");
        // From the last stop the focus wraps to the start of the page: "Summarize with AI", below 1024 px "Send" (the
        // result is a drawer behind "Result").
        await tabTo(page, button(page, narrow(page) ? "Send" : "Summarize with AI"));
        await page.keyboard.press("Tab");

        const log = page.getByRole("log");
        // Order of screen.md UI-003 "Responsive und Barrierefreiheit" (Design 0.5): header, head of the tree area
        // (Collapse plan; below 1024 px "Hide plan" instead), tree, node head (more, below 1024 px Result, Add child,
        // More actions), chat history with "Use in result" of each complete answer in reading order (TechSpec 2.17),
        // message, Suggest sub-items, Show context, Send, splitter (from 1280 px, task #369), head of the result column.
        const expected: Locator[] = [
          page.getByRole("link", { name: "Projects" }),
          page.getByRole("banner").getByRole("link", { name: "Data notice" }),
          exportButton(page),
          button(page, narrow(page) ? /^Hide plan, \d+ of \d+ fixed$/ : medium(page) ? /^Expand plan, \d+ of \d+ fixed$/ : "Collapse plan"),
          treeRow(page, "2 Retrieval, Concept"),
          button(page, "more"),
          ...(narrow(page) ? [button(page, /^Result, /)] : []),
          ...["Add child", "More actions"].map((name) => button(page, name)),
          log,
          log.locator(".markdown__scroll"),
          ...[0, 1].map((n) => log.getByRole("button", { name: "Use in result" }).nth(n)),
          message(page),
          ...["Suggest sub-items", "Show context", "Send"].map((name) => button(page, name)),
          ...(page.viewportSize()!.width >= 1280 ? [page.getByRole("separator", { name: "Resize result" })] : []),
          ...(narrow(page) ? [] : ["Edit result", "Open result in large view", "Collapse result", "Summarize with AI"].map((name) => button(page, name))),
        ];
        let previous = -1;
        for (const element of expected) {
          await page.keyboard.press("Tab");
          await expect(element).toBeFocused();
          await expectFocusVisible(page);
          const index = await page.evaluate(() => Array.from(document.querySelectorAll("*")).indexOf(document.activeElement!));
          expect(index, "the focus moves forward in the document").toBeGreaterThan(previous);
          previous = index;
        }
      });

      test("1.4.4: at 150 % and 200 % zoom the plan column is a collapsible area operable with the keyboard, initially closed (DER-19-07, DER-370-02)", async ({ page }) => {
        test.skip(viewport.width >= 1024, "only below 1024 px");
        await openPlan(page);
        const show = showPlan(page);
        await tabTo(page, show);
        await expect(show).toHaveAttribute("aria-expanded", "false");
        await expect(tree(page)).toBeHidden();
        await checkView(page, "UI-003.default (plan hidden)");
        await page.keyboard.press("Tab");
        await expect(button(page, "more")).toBeFocused();
        await page.keyboard.press("Shift+Tab");
        await page.keyboard.press("Enter");
        const hide = button(page, /^Hide plan, \d+ of \d+ fixed$/);
        await expect(hide).toBeFocused();
        await expect(hide).toHaveAttribute("aria-expanded", "true");
        await expect(tree(page)).toBeVisible();
        await checkView(page, "UI-003.default (plan shown)");
        await page.keyboard.press("Space");
        await expect(tree(page)).toBeHidden();
      });

      test("REQ-062 (task #375): menus, UI-004, UI-010, splitter, drawer and tree area with the keyboard and without axe finding", async ({ page }) => {
        test.setTimeout(120_000);
        const pointerEvents = await recordPointerEvents(page);
        if (viewport.width === 1280) {
          // REQ-067: the smallest supported window is measured at 100 % zoom.
          expect(await page.evaluate(() => ({ width: window.innerWidth, ratio: window.devicePixelRatio }))).toEqual({ width: 1280, ratio: 1 });
        }
        await openPlan(page);
        await openWithKeyboard(page, "2 Retrieval, Concept", "2 Retrieval");

        // ⋯ menu of the node header: opened with Enter, axe, Esc returns the focus.
        await tabTo(page, button(page, "More actions"));
        await page.keyboard.press("Enter");
        await expect(page.getByRole("menuitem", { name: "Rename", exact: true })).toBeFocused();
        await checkView(page, "UI-003.more-menu");
        await page.keyboard.press("Escape");
        await expect(button(page, "More actions")).toBeFocused();

        // "Use in result" at the latest answer (TechSpec 2.17): menu, "Append as section" opens UI-004 with the answer.
        const log = page.getByRole("log");
        const useInResult = log.getByRole("button", { name: "Use in result" }).last();
        const chooseInMenu = async (name: string) => {
          await tabTo(page, useInResult);
          await page.keyboard.press("Enter");
          const item = page.getByRole("menu", { name: "Use in result" }).getByRole("menuitem", { name: new RegExp(`^${name} `) });
          for (let presses = 0; presses < 4 && !(await isFocused(item)); presses++) await page.keyboard.press("ArrowDown");
          await expect(item).toBeFocused();
          if (name === "Append as section") await checkView(page, "UI-003.use-in-result-menu");
          await page.keyboard.press("Enter");
        };
        await chooseInMenu("Append as section");
        const editor = page.getByRole("dialog", { name: "Edit result", exact: true });
        await expect(editor.getByRole("textbox", { name: "Result (Markdown)" })).toBeVisible();
        await checkView(page, "UI-004.edit (from the chat)");
        // "Close" keeps the edit in this window ("Draft in this window").
        await tabTo(page, button(editor, "Close").last());
        await page.keyboard.press("Enter");
        await expect(editor).toHaveCount(0);

        // "Replace result" over the own edit asks with UI-010; the focus is on the safe choice, Esc returns it.
        await chooseInMenu("Replace result");
        const question = page.getByRole("alertdialog", { name: "Replace the unsaved changes?" });
        await expect(button(question, "Keep my changes")).toBeFocused();
        await checkView(page, "UI-010.adopt");
        await page.keyboard.press("Escape");
        await expect(question).toHaveCount(0);
        await expect(useInResult).toBeFocused();

        if (viewport.width >= 1280) {
          // Splitter (REQ-077 with the keyboard): 320, 640 and 480 px.
          const splitter = page.getByRole("separator", { name: "Resize result" });
          await tabTo(page, splitter);
          await page.keyboard.press("Home");
          await expect(splitter).toHaveAttribute("aria-valuenow", "320");
          await page.keyboard.press("End");
          await expect(splitter).toHaveAttribute("aria-valuenow", "640");
          for (const key of ["Shift+ArrowRight", "Shift+ArrowRight", "ArrowRight", "ArrowRight"]) await page.keyboard.press(key);
          await expect(splitter).toHaveAttribute("aria-valuenow", "480");
          await checkView(page, "UI-003.default (splitter 480)");
        } else if (medium(page)) {
          // Tier medium: no splitter; "Expand plan" shows the tree area in this window, "Collapse plan" closes it.
          await expect(page.getByRole("separator")).toHaveCount(0);
          await tabTo(page, button(page, /^Expand plan, \d+ of \d+ fixed$/), "Shift+Tab");
          await page.keyboard.press("Enter");
          await expect(button(page, "Collapse plan")).toBeFocused();
          await checkView(page, "UI-003.default (plan expanded at 1024)");
          await page.keyboard.press("Enter");
          await expect(button(page, /^Expand plan, \d+ of \d+ fixed$/)).toBeFocused();
        } else {
          // Tier narrow: the result drawer opens with "Result", Esc closes it and returns the focus.
          await openResultDrawer(page);
          await expect(button(resultDrawer(page), "Continue editing")).toBeVisible();
          await checkView(page, "UI-003.default (result drawer)");
          await page.keyboard.press("Escape");
          await expect(resultDrawer(page)).toHaveCount(0);
          await expect(button(page, /^Result, /)).toBeFocused();
        }
        expect(await pointerEvents()).toEqual([]);
      });
    });
  });
}

test.describe("symbols of messages and marks via data-icon (TechSpec 2.16)", () => {
  test.describe("unreadable plan", () => {
    test.use({ scenario: "unreadable" });

    test("the mark Not readable carries warning", async ({ page }) => {
      await page.goto("/");
      const row = page.getByRole("row").filter({ has: page.getByRole("cell", { name: UNREADABLE_SEED.rag.title }) });
      await expect(row.getByText("Not readable").locator("[data-icon]")).toHaveAttribute("data-icon", "warning");
    });
  });

  test.describe("demo plan", () => {
    test.use({ scenario: "default", expectedConsoleErrors: [/409/] });

    test("Save as fixed plan carries status-fixed; MSG-010 and MSG-008 have no symbol; a forced 409 shows MSG-003 with warning", async ({ page, project }) => {
      // Run 1 answers, run 2 (resuming the session of 1) does not know the session, run 3 rebuilds it (MSG-008). Run 1
      // shows MSG-008 as well: the seeded chat has messages but no session (TechSpec 2.8), so it starts with history.
      const demo = fakeScenarios.demo!.default;
      await writeScenario(project.dir, { requests: [demo, fakeScenarios.session_unknown_then_ok!.requests[0]], default: demo });
      await page.goto(`/plans/${DEFAULT_SEED.rag.planId}`);
      await treeRow(page, "1 Datenquellen und Ingestion, No result yet").click();
      await expect(heading(page, "1 Datenquellen und Ingestion")).toBeVisible();

      await message(page).fill("Welche Formate kommen vor?");
      await button(page, "Send").click();
      const notice = page.getByRole("dialog", { name: "Your content is sent to the AI provider" });
      await notice.getByRole("checkbox", { name: "I understand and want to continue" }).check();
      await button(notice, "Continue").click();
      await expect(page.getByRole("log")).toContainText(DEMO_LINE);
      await message(page).fill("Und welche Größen?");
      await button(page, "Send").click();
      // The field is emptied on the `202`: until then "Send" would do nothing (one request at a time).
      await expect(message(page)).toHaveValue("");
      // The line of run 3 is the second one; it is written while run 3 runs, so "Send" is disabled until run 3 ends.
      const systemLines = page.getByRole("log").getByText(MSG_008, { exact: true });
      await expect(systemLines).toHaveCount(2);
      await expect(systemLines.locator("[data-icon]")).toHaveCount(0);

      await page.route(/\/chat\/messages$/, (route) =>
        route.fulfill({
          status: 409,
          contentType: "application/json",
          body: JSON.stringify({
            error: { code: "ai_request_running", details: { planId: DEFAULT_SEED.rag.planId, nodeId: DEFAULT_SEED.rag.n22, nodeNumber: "2.2", nodeTitle: "Embedding-Modell", kind: "chat" } },
          }),
        }),
      );
      await message(page).fill("Noch eine Frage");
      // A running answer is shown only while its request runs, so after the second line this is the end of run 3.
      await expect(button(page, "Send")).not.toHaveAttribute("aria-disabled", "true");
      await button(page, "Send").click();
      const msg003 = page.getByRole("alert").filter({ hasText: "AI request running in 2.2 Embedding-Modell. Your message was not sent." });
      await expect(msg003.locator("[data-icon]")).toHaveAttribute("data-icon", "warning");
      await page.unroute(/\/chat\/messages$/);

      await button(page, "Edit result").click();
      await expect(button(page, "Save as fixed plan").locator("[data-icon]")).toHaveAttribute("data-icon", "status-fixed");
      await page.getByRole("dialog", { name: "Edit result", exact: true }).getByRole("button", { name: "Discard draft" }).click();

      await exportButton(page).click();
      const msg010 = page.getByRole("status").filter({ hasText: "Exported to" });
      await expect(msg010).toBeVisible();
      await expect(msg010.locator("[data-icon]")).toHaveCount(0);
    });
  });
});
