import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { buttonTooltip, expect, expectNoAxeViolations, nodeMenuItem, openNodeMenu, ramifoldTest as test } from "./fixtures";

// UI-003 in three columns (Design 0.5, docs/ux/screens/UI-003-workspace/screen.md "Aufbau", "Knotenkopf"; mockups
// docs/ux/redesign/UI-003-default.png, -more-menu.png, -collapsed.png): TechSpec 2.19 ("Aufbau", "Layout-Stufen" row
// `wide`, "Eingeklappt", "Knotenkopf", "Höhe"), F-LAY-01; story #353 (DER-353-01, DER-353-03, DER-353-04), task #354.
// The banner strip (DER-353-02) is checked where each message is caused (agent-finding, read-only, result-lock,
// deleted-node-rejection, export, save-failed, move-siblings).

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9S1P1", title: "Eigenes produktives RAG" };
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9S1A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9S1A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9S1A2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9S1A3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9S1A4",
  n23: "01JDQ7Z8M3A6Y2W4X5V7T9S1A5",
};
const OBJECTIVE =
  "Welches Embedding-Modell nutzen wir für deutsche Fachtexte? Kriterien: Qualität, Lizenz, Betriebskosten. " +
  "Zusätzlich zählt, ob sich das Modell lokal betreiben lässt und wie groß der Index wird.\n\n- **Qualität** zuerst";
const LONG_RESULT = Array.from({ length: 40 }, (_, i) => `Absatz ${i + 1}: Für den initialen Prototypen evaluieren wir drei Modelle.`).join("\n\n");

/** 2.2 Embedding-Modell with a long objective, a long result and a long chat; 2.1 and 2.3 as siblings. */
async function seedPlan(projectFolder: string) {
  await writeSeedArea(projectFolder);
  const chatEvents: Record<string, unknown>[] = [];
  for (let i = 0; i < 12; i++) {
    const q = `01JDQ7Z8M3A6Y2W4X5V7T9S2${String(i).padStart(2, "0")}`;
    const a = `01JDQ7Z8M3A6Y2W4X5V7T9S3${String(i).padStart(2, "0")}`;
    const at = `2026-11-04T09:${String(i).padStart(2, "0")}:00.000Z`;
    chatEvents.push(
      { t: "planner_message", id: q, text: `Frage ${i + 1} zum Modell?`, at },
      { t: "planner_status", id: q, status: "sent", at },
      { t: "ai_start", id: a, replyTo: q, sessionRebuilt: false, at },
      { t: "ai_text", id: a, text: `Antwort ${i + 1}: bge-m3 deckt dichte und spärliche Vektoren ab.\n\nZweiter Absatz der Antwort ${i + 1}.` },
      { t: "ai_end", id: a, status: "complete", at },
    );
  }
  await writeSeedPlan(projectFolder, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: PLAN.title, position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", position: "a0" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding-Modell", position: "a1", objective: OBJECTIVE },
      { id: ID.n23, parentId: ID.n2, title: "Reranking mit Cross-Encoder und einer sehr langen Beschreibung", position: "a2" },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9S1F1", nodeId: ID.n22, status: "concept", content: LONG_RESULT, createdAt: "2026-11-04T10:00:00.000Z" },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9S1F2", nodeId: ID.n21, status: "fixed", content: "512 Tokens", createdAt: "2026-11-04T10:00:00.000Z" },
    ],
    chats: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9S1G1", nodeId: ID.n22, createdAt: "2026-11-04T09:00:00.000Z", events: chatEvents }],
  });
}

test.beforeEach(async ({ project }) => {
  await seedPlan(project.dir);
});

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true });
// Polled: a change of the tier reaches React with the change event of the media query, after the new viewport.
const width = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!.width;

async function openEmbedding(page: Page) {
  await page.goto(`/plans/${PLAN.planId}`);
  await treeRow(page, "2.2 Embedding-Modell, Concept").click();
  await expect(page.getByRole("heading", { level: 1, name: "2.2 Embedding-Modell" })).toBeVisible();
}

test.describe("at 1440 × 900", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("UI-003.default, F-LAY-01 (DER-353-01): tree 260 px, chat, result 400 px side by side; title once, objective in one line with more/less", async ({
    page,
  }) => {
    await openEmbedding(page);

    await expect.poll(() => width(page, ".workspace__plan")).toBe(260);
    await expect.poll(() => width(page, ".workspace__result")).toBe(400);
    const plan = (await page.locator(".workspace__plan").boundingBox())!;
    const chat = (await page.locator(".workspace__chat").boundingBox())!;
    const result = (await page.locator(".workspace__result").boundingBox())!;
    expect(chat.x).toBe(plan.x + plan.width);
    expect(result.x).toBe(chat.x + chat.width);
    expect(plan.y).toBe(chat.y);
    expect(result.y).toBe(chat.y);
    await expect(button(page, "Collapse plan")).toHaveAttribute("aria-expanded", "true");
    await expect(button(page, "Collapse result")).toHaveAttribute("aria-expanded", "true");
    // The node header has the side padding of the work area (32 px) and does not touch the tree area.
    expect((await page.getByRole("heading", { level: 1 }).boundingBox())!.x).toBe(chat.x + 32);

    // The title exactly once on the screen, with the full title as tooltip.
    await expect(page.getByText("Embedding-Modell", { exact: true })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveAttribute("title", "2.2 Embedding-Modell");
    // Objective in one line, then expanded in place with less.
    const objective = page.locator(".objective__text");
    const lineHeight = await objective.evaluate((element) => parseFloat(getComputedStyle(element).lineHeight));
    expect((await objective.boundingBox())!.height).toBeLessThanOrEqual(lineHeight + 1);
    const more = button(page, "more");
    await expect(more).toHaveAttribute("aria-expanded", "false");
    await more.click();
    await expect(button(page, "less")).toHaveAttribute("aria-expanded", "true");
    expect((await objective.boundingBox())!.height).toBeGreaterThan(lineHeight * 2);
    await expect(page.getByText("Qualität", { exact: true })).toBeVisible();
    await button(page, "less").click();
    await expect(button(page, "more")).toBeVisible();

    // Add child (text) and More actions (icon) right of the title.
    await expect(button(page, "Add child")).toHaveText("Add child");
    await expect(button(page, "More actions")).toHaveAttribute("aria-haspopup", "true");
    await expectNoAxeViolations(page);
  });

  test("UI-003.empty (DER-353-01): No objective. without more", async ({ page }) => {
    await page.goto(`/plans/${PLAN.planId}`);
    await treeRow(page, "2.1 Chunking, Fixed plan").click();
    await expect(page.getByRole("heading", { level: 1, name: "2.1 Chunking" })).toBeVisible();
    await expect(page.getByText("No objective.")).toBeVisible();
    await expect(button(page, "more")).toHaveCount(0);
    await expectNoAxeViolations(page);
  });

  test("UI-003 height (DER-353-03): the frame fills the window, every column scrolls on its own, header on top, input at the bottom", async ({
    page,
  }) => {
    await openEmbedding(page);
    // No scrolling of the whole page.
    expect(await page.evaluate(() => document.scrollingElement!.scrollHeight)).toBeLessThanOrEqual(900);
    for (const selector of [".workspace__chat-scroll", ".workspace__result"]) {
      const { scrollHeight, clientHeight } = await page.locator(selector).evaluate((e) => ({ scrollHeight: e.scrollHeight, clientHeight: e.clientHeight }));
      expect(scrollHeight).toBeGreaterThan(clientHeight);
    }
    const header = (await page.locator(".node-header").boundingBox())!;
    const composer = (await page.locator(".chat-composer").boundingBox())!;
    expect(header.y).toBe(48);
    expect(composer.y + composer.height).toBeGreaterThan(880);
    // Scrolling the chat moves neither the header nor the input.
    await page.locator(".workspace__chat-scroll").evaluate((element) => element.scrollTo(0, 0));
    expect((await page.locator(".node-header").boundingBox())!.y).toBe(48);
    expect((await page.locator(".chat-composer").boundingBox())!.y).toBe(composer.y);

    // The input grows up to 6 lines and then scrolls.
    const field = page.getByRole("textbox", { name: "Message" });
    const oneLine = (await field.boundingBox())!.height;
    await field.fill("1\n2\n3\n4");
    const fourLines = (await field.boundingBox())!.height;
    expect(fourLines).toBeGreaterThan(oneLine);
    await field.fill("1\n2\n3\n4\n5\n6\n7\n8\n9\n10");
    const tenLines = await field.evaluate((e) => ({ height: e.getBoundingClientRect().height, scrollHeight: e.scrollHeight, clientHeight: e.clientHeight }));
    expect(tenLines.scrollHeight).toBeGreaterThan(tenLines.clientHeight);
    const lineHeight = await field.evaluate((element) => parseFloat(getComputedStyle(element).lineHeight));
    expect(tenLines.height).toBeLessThan(lineHeight * 7 + 30);
    await expectNoAxeViolations(page);
  });

  test("UI-003.collapsed (DER-353-04): tree 52 px with status symbols and full row names, result 44 px; both expand again", async ({ page }) => {
    await openEmbedding(page);
    await button(page, "Collapse plan").click();
    await expect.poll(() => width(page, ".workspace__plan")).toBe(52);
    await expect(button(page, /^Expand plan, \d+ of \d+ fixed$/)).toHaveAttribute("aria-expanded", "false");
    await expect(button(page, /^Expand plan, \d+ of \d+ fixed$/)).toBeFocused();
    // Rows stay rows with full name and keyboard use; only the status symbol shows.
    await expect(treeRow(page, "2.2 Embedding-Modell, Concept")).toHaveAttribute("aria-selected", "true");
    await expect(tree(page).locator(".tree-row__title").first()).toBeHidden();
    await expect(tree(page).locator(".tree-row__status").first()).toBeVisible();
    await treeRow(page, "2.2 Embedding-Modell, Concept").focus();
    await page.keyboard.press("ArrowUp");
    await expect(treeRow(page, "2.1 Chunking, Fixed plan")).toBeFocused();
    await expect(page.getByRole("tooltip", { includeHidden: true })).toHaveText("2.1 Chunking · Fixed plan");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { level: 1, name: "2.1 Chunking" })).toBeVisible();
    await expectNoAxeViolations(page);

    await button(page, "Collapse result").click();
    await expect.poll(() => width(page, ".workspace__result")).toBe(44);
    await expect(button(page, "Expand result")).toBeFocused();
    await expect(page.locator(".workspace__result-status")).toHaveAttribute("data-status", "fixed");
    await expect(page.locator(".workspace__result-status")).toContainText("Fixed plan");
    await expect(page.getByRole("heading", { level: 2, name: "Result" })).toHaveCount(0);
    // The state stays when the node changes.
    await treeRow(page, "2.2 Embedding-Modell, Concept").click();
    await expect(page.getByRole("heading", { level: 1, name: "2.2 Embedding-Modell" })).toBeVisible();
    await expect.poll(() => width(page, ".workspace__result")).toBe(44);
    await expect.poll(() => width(page, ".workspace__plan")).toBe(52);
    await expectNoAxeViolations(page);

    await button(page, "Expand result").click();
    await expect.poll(() => width(page, ".workspace__result")).toBe(400);
    await expect(button(page, "Collapse result")).toBeFocused();
    await button(page, /^Expand plan, \d+ of \d+ fixed$/).click();
    await expect.poll(() => width(page, ".workspace__plan")).toBe(260);
    await expect(button(page, "Collapse plan")).toBeFocused();
  });
});

test("UI-003 ⋯ menu (DER-353-01): entries with Delete node … in red after a separator; Move up disabled at the first child; not at the root", async ({
  page,
}) => {
  await page.goto(`/plans/${PLAN.planId}`);
  await treeRow(page, "2.1 Chunking, Fixed plan").click();
  await expect(page.getByRole("heading", { level: 1, name: "2.1 Chunking" })).toBeVisible();

  const menu = await openNodeMenu(page);
  await expect(menu.getByRole("menuitem")).toHaveText(["Rename", "Edit objective", "Move up", "Move down", "Delete node …"]);
  await expect(menu.getByRole("separator")).toHaveCount(1);
  await expect(nodeMenuItem(page, "Move up")).toHaveAttribute("aria-disabled", "true");
  await expect(nodeMenuItem(page, "Move down")).not.toHaveAttribute("aria-disabled");
  await expect(nodeMenuItem(page, "Delete node …").locator('[data-icon="delete"]')).toHaveCount(1);
  const red = await nodeMenuItem(page, "Delete node …").evaluate((element) => getComputedStyle(element).color);
  const normal = await nodeMenuItem(page, "Rename").evaluate((element) => getComputedStyle(element).color);
  expect(red).not.toBe(normal);
  await expectNoAxeViolations(page);
  // Esc closes and returns the focus to More actions.
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(button(page, "More actions")).toBeFocused();

  // At the root: no Delete node …, Move up and Move down disabled.
  await treeRow(page, `${PLAN.title}, No result yet`).click();
  await expect(page.getByRole("heading", { level: 1, name: PLAN.title })).toBeVisible();
  const rootMenu = await openNodeMenu(page);
  await expect(rootMenu.getByRole("menuitem")).toHaveText(["Rename", "Edit objective", "Move up", "Move down"]);
  await expect(rootMenu.getByRole("separator")).toHaveCount(0);
  await expect(nodeMenuItem(page, "Move up")).toHaveAttribute("aria-disabled", "true");
  await expect(nodeMenuItem(page, "Move down")).toHaveAttribute("aria-disabled", "true");
});

test("UI-003 ⋯ menu with the keyboard (DER-353-01): Move down closes the menu, the focus goes to More actions, status Moved to position <n>", async ({
  page,
}) => {
  await page.goto(`/plans/${PLAN.planId}`);
  await treeRow(page, "2.1 Chunking, Fixed plan").click();
  await expect(page.getByRole("heading", { level: 1, name: "2.1 Chunking" })).toBeVisible();

  await button(page, "Add child").focus();
  await page.keyboard.press("Tab");
  await expect(button(page, "More actions")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await expect(nodeMenuItem(page, "Rename")).toBeFocused();
  // Arrow keys skip the disabled Move up.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(nodeMenuItem(page, "Move down")).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page.getByRole("heading", { level: 1, name: "2.2 Chunking" })).toBeVisible();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(button(page, "More actions")).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "Moved to position 2" })).toBeVisible();
  await expect(treeRow(page, "2.1 Embedding-Modell, Concept")).toBeVisible();
});

// UI polish of UI-003 default and empty (task #448; mockups docs/ux/redesign/UI-003-default.png, -empty.png):
// UIP-4-01 to UIP-4-05 and UIP-5-01 at 1280, 1366 and 1440 px.
for (const viewport of [
  { width: 1280, height: 800 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
]) {
  test.describe(`at ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport });

    test(`UI-003.default@${viewport.width} (UIP-4-01, UIP-4-02, UIP-4-04, UIP-4-05, UIP-5-01): two-line tree title, hidden Chat heading, Send in the field, grey result column, framed More actions`, async ({
      page,
    }) => {
      await openEmbedding(page);

      // UIP-4-01: the long title breaks onto a second line and is shortened there; the tooltip names number and full title.
      const longRow = treeRow(page, "2.3 Reranking mit Cross-Encoder und einer sehr langen Beschreibung, No result yet");
      const title = longRow.locator(".tree-row__title");
      const lines = await title.evaluate((e) => ({
        height: e.clientHeight,
        scrollHeight: e.scrollHeight,
        lineHeight: parseFloat(getComputedStyle(e).lineHeight),
      }));
      expect(lines.height).toBeGreaterThan(lines.lineHeight * 1.5);
      expect(lines.height).toBeLessThanOrEqual(lines.lineHeight * 2 + 1);
      expect(lines.scrollHeight).toBeGreaterThan(lines.height);
      await longRow.hover();
      await expect(page.getByRole("tooltip", { includeHidden: true })).toHaveText(
        "2.3 Reranking mit Cross-Encoder und einer sehr langen Beschreibung · No result yet",
      );
      // A short title stays on one line with the row height of 30 px.
      expect((await treeRow(page, "2.1 Chunking, Fixed plan").boundingBox())!.height).toBe(30);

      // UIP-4-02: no visible heading "Chat"; the history keeps its name.
      const chatHeading = page.getByRole("heading", { level: 2, name: "Chat" });
      await expect(chatHeading).toHaveCount(1);
      expect((await chatHeading.boundingBox())!.width).toBeLessThanOrEqual(1);
      await expect(page.getByRole("log", { name: "Chat" })).toBeVisible();

      // UIP-4-04: Send at the bottom right inside the field; the tab order stays.
      const field = (await page.getByRole("textbox", { name: "Message" }).boundingBox())!;
      const send = (await button(page, "Send").boundingBox())!;
      expect(send.x).toBeGreaterThan(field.x);
      expect(send.x + send.width).toBeLessThan(field.x + field.width);
      expect(send.y).toBeGreaterThan(field.y);
      expect(send.y + send.height).toBeLessThan(field.y + field.height);
      expect(field.x + field.width - (send.x + send.width)).toBeLessThan(16);
      expect(field.y + field.height - (send.y + send.height)).toBeLessThan(16);
      await page.getByRole("textbox", { name: "Message" }).focus();
      for (const next of ["Suggest sub-items", "Show context", "Send"]) {
        await page.keyboard.press("Tab");
        await expect(button(page, next)).toBeFocused();
      }

      // UIP-4-05: the result column on `surface` (#F3F5F7).
      await expect(page.locator(".workspace__result")).toHaveCSS("background-color", "rgb(243, 245, 247)");

      // UIP-5-01: More actions with the border of Add child (`border`, #66727F).
      const addChildBorder = await button(page, "Add child").evaluate((e) => getComputedStyle(e).borderTopColor);
      expect(addChildBorder).toBe("rgb(102, 114, 127)");
      await expect(button(page, "More actions")).toHaveCSS("border-top-color", addChildBorder);
      await expectNoAxeViolations(page);
    });

    test(`UI-003.empty@${viewport.width} (UIP-4-03): No messages yet. centred in the chat column`, async ({ page }) => {
      await page.goto(`/plans/${PLAN.planId}`);
      await treeRow(page, "2.1 Chunking, Fixed plan").click();
      await expect(page.getByRole("heading", { level: 1, name: "2.1 Chunking" })).toBeVisible();

      const empty = page.getByText("No messages yet.", { exact: true });
      await expect(empty).toBeVisible();
      const text = await empty.evaluate((e) => {
        const range = document.createRange();
        range.selectNodeContents(e);
        const { left, width } = range.getBoundingClientRect();
        return { center: left + width / 2 };
      });
      const column = (await page.locator(".workspace__chat-scroll").boundingBox())!;
      expect(Math.abs(text.center - (column.x + column.width / 2))).toBeLessThanOrEqual(2);
      await expectNoAxeViolations(page);
    });
  });
}

// Layout tiers `medium` and `narrow` (TechSpec 2.19 "Layout-Stufen", "Höhe", AL-20, B-1, B-2; F-LAY-05, F-LAY-06;
// screen.md UI-003 "Responsive und Barrierefreiheit"; mockups UI-003-narrow.800.png, -narrow.800-drawer.png,
// -narrow.640x400.png, -narrow.640x400-scrolled.png); story #370 (DER-370-01 to -03), task #371. Zoom levels by viewport:
// 125 % → 1024, 150 % → 853, 200 % → 640 at a window 1280 px wide.

const separators = (page: Page) => page.getByRole("separator");
const showPlan = (page: Page) => button(page, /^Show plan, \d+ of \d+ fixed$/);
const hidePlan = (page: Page) => button(page, /^Hide plan, \d+ of \d+ fixed$/);
const resultButton = (page: Page) => button(page, /^Result, /);
const drawer = (page: Page) => page.getByRole("dialog", { name: "Result", exact: true });
const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;
const scrollY = (page: Page) => page.evaluate(() => window.scrollY);

for (const viewport of [{ width: 1100, height: 800 }, { width: 1024, height: 640 }]) {
  test.describe(`tier medium at ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport });

    test("UI-003 medium, F-LAY-05 (DER-370-01): tree 52 px, Expand plan shows 260 px, result 320 px with Collapse/Expand result, no splitter, state only in the window", async ({
      page,
    }) => {
      await openEmbedding(page);
      await expect.poll(() => width(page, ".workspace__plan")).toBe(52);
      await expect.poll(() => width(page, ".workspace__result")).toBe(320);
      await expect(separators(page)).toHaveCount(0);
      const expandPlan = button(page, "Expand plan, 1 of 6 fixed");
      await expect(expandPlan).toHaveAttribute("aria-expanded", "false");
      await expect(button(page, /^(Show|Hide) plan/)).toBeHidden();
      await expectNoAxeViolations(page, "UI-003 medium");

      await expandPlan.click();
      await expect.poll(() => width(page, ".workspace__plan")).toBe(260);
      await expect(button(page, "Collapse plan")).toBeFocused();
      await button(page, "Collapse result").click();
      await expect.poll(() => width(page, ".workspace__result")).toBe(44);
      await expect(button(page, "Expand result")).toBeFocused();
      // The state stays when the node changes.
      await treeRow(page, "2.1 Chunking, Fixed plan").click();
      await expect(page.getByRole("heading", { level: 1, name: "2.1 Chunking" })).toBeVisible();
      await expect.poll(() => width(page, ".workspace__plan")).toBe(260);
      await expect.poll(() => width(page, ".workspace__result")).toBe(44);
      await expectNoAxeViolations(page, "UI-003 medium, tree open, result collapsed");

      // Zoom to 100 % (1440 px): the values of `wide` apply, unchanged by the window state of `medium` (AL-20).
      await page.setViewportSize({ width: 1440, height: 900 });
      await expect.poll(() => width(page, ".workspace__plan")).toBe(260);
      await expect.poll(() => width(page, ".workspace__result")).toBe(400);
      await button(page, "Collapse plan").click();
      await expect.poll(() => width(page, ".workspace__plan")).toBe(52);
      // Back to the zoom level: the state of `medium` is still there.
      await page.setViewportSize(viewport);
      await expect.poll(() => width(page, ".workspace__plan")).toBe(260);
      await expect.poll(() => width(page, ".workspace__result")).toBe(44);
      await button(page, "Expand result").click();
      await expect.poll(() => width(page, ".workspace__result")).toBe(320);
      await expect(separators(page)).toHaveCount(0);
    });
  });
}

for (const viewport of [{ width: 853, height: 533 }, { width: 640, height: 400 }]) {
  test.describe(`tier narrow at ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport });

    test("UI-003 narrow, F-LAY-06 (DER-370-02): bar Show plan with the counter next to it, tree closed, open at most 40 % of the height", async ({
      page,
    }) => {
      await page.goto(`/plans/${PLAN.planId}`);
      await expect(page.getByRole("heading", { level: 1, name: PLAN.title })).toBeVisible();
      const show = showPlan(page);
      await expect(show).toHaveAttribute("aria-expanded", "false");
      await expect(show).toHaveText("Show plan");
      await expect(show.locator('[data-icon="expand"]')).toHaveCount(1);
      await expect(tree(page)).toBeHidden();
      // The counter stands visibly next to the button (mockup UI-003-narrow.800), in the size of a mark (0.8rem).
      const counter = page.locator(".workspace__plan-bar .workspace__plan-count");
      await expect(counter).toBeVisible();
      await expect(counter).toHaveText("1 of 6 fixed");
      await expect(counter).toHaveCSS("font-size", "12.8px");
      expect((await counter.boundingBox())!.x).toBeGreaterThan((await show.boundingBox())!.x + (await show.boundingBox())!.width);
      await expect(page.getByText(/of \d+ fixed/).filter({ visible: true })).toHaveCount(1);
      // The bar stands above the node header, the node header above the chat.
      expect((await show.boundingBox())!.y).toBeLessThan((await box(page, ".node-header")).y);
      await expect(separators(page)).toHaveCount(0);
      await expect(page.getByRole("heading", { level: 2, name: "Result" })).toBeHidden();
      await expectNoAxeViolations(page, "UI-003 narrow");

      await show.click();
      await expect(hidePlan(page)).toHaveAttribute("aria-expanded", "true");
      await expect(hidePlan(page)).toHaveText("Hide plan");
      await expect(tree(page)).toBeVisible();
      const area = await box(page, ".workspace__tree");
      expect(area.height).toBeLessThanOrEqual(Math.max(viewport.height * 0.4, 120) + 0.5);
      // No second counter in the open area (A-UX-32).
      await expect(page.getByText(/of \d+ fixed/).filter({ visible: true })).toHaveCount(1);
      await treeRow(page, "2.2 Embedding-Modell, Concept").click();
      await expect(page.getByRole("heading", { level: 1, name: "2.2 Embedding-Modell" })).toBeVisible();
      // The state stays when the node changes.
      await expect(hidePlan(page)).toHaveAttribute("aria-expanded", "true");
      await expectNoAxeViolations(page, "UI-003 narrow, plan shown");
    });

    test("UI-003 narrow drawer, F-LAY-06 (DER-370-02): Result opens the result as a drawer from the right; x and Esc close it, the focus returns to Result", async ({
      page,
    }) => {
      await page.goto(`/plans/${PLAN.planId}`);
      await showPlan(page).click();
      await treeRow(page, "2.2 Embedding-Modell, Concept").click();
      await expect(page.getByRole("heading", { level: 1, name: "2.2 Embedding-Modell" })).toBeVisible();

      const result = resultButton(page);
      await expect(result).toHaveAccessibleName("Result, Concept");
      await expect(result.locator('[data-icon="status-concept"]')).toHaveCount(1);
      // Result stands before Add child in the node header.
      expect((await result.boundingBox())!.x).toBeLessThan((await button(page, "Add child").boundingBox())!.x);
      await result.click();
      const panel = drawer(page);
      await expect(panel).toBeVisible();
      await expect(panel).toHaveAttribute("aria-modal", "true");
      await expect(panel.getByRole("heading", { level: 2, name: "Result" })).toBeVisible();
      await expect(panel.getByText("Absatz 1:")).toBeVisible();
      await expect(panel.getByRole("button", { name: "Edit result", exact: true })).toBeVisible();
      await expect(panel.getByRole("button", { name: "Collapse result", exact: true })).toHaveCount(0);
      await expect(separators(page)).toHaveCount(0);
      // From the right, 420 px or 92 % of the width.
      const drawerBox = (await page.locator(".workspace__drawer").boundingBox())!;
      expect(drawerBox.width).toBeCloseTo(Math.min(420, viewport.width * 0.92), 0);
      expect(drawerBox.x + drawerBox.width).toBeCloseTo(viewport.width, 0);
      // The focus is in the dialog.
      expect(await panel.evaluate((element) => element.contains(document.activeElement))).toBe(true);
      await expectNoAxeViolations(page, "UI-003 narrow, drawer open");

      await page.keyboard.press("Escape");
      await expect(panel).toHaveCount(0);
      await expect(result).toBeFocused();

      await page.keyboard.press("Enter");
      await expect(panel).toBeVisible();
      await panel.getByRole("button", { name: "Close", exact: true }).click();
      await expect(panel).toHaveCount(0);
      await expect(result).toBeFocused();
      // The pointer still rests where x was, above "Export" of the header; its hover tooltip (portalled outside the
      // landmarks, TechSpec 2.16) would open after TOOLTIP_DELAY_MS, during axe on a loaded host (#491). Move it to the
      // plain header background first.
      await page.mouse.move(0, 0);
      await expect(buttonTooltip(page)).toHaveCount(0);
      await expectNoAxeViolations(page, "UI-003 narrow, drawer closed");
    });

    test("UI-004 closed in the narrow tier (DER-370-02, REQ-062): the focus returns to Edit result in the drawer, or to Result while the drawer is closed", async ({
      page,
    }) => {
      await page.goto(`/plans/${PLAN.planId}`);
      await showPlan(page).click();
      await treeRow(page, "2.2 Embedding-Modell, Concept").click();
      const editor = page.getByRole("textbox", { name: "Result (Markdown)" });
      const editResult = button(page, "Edit result");

      // Opened in the drawer: the drawer shows again.
      await resultButton(page).click();
      await editResult.click();
      await expect(editor).toBeFocused();
      await page.getByRole("dialog", { name: "Edit result", exact: true }).getByRole("button", { name: "Discard draft" }).click();
      await expect(drawer(page)).toBeVisible();
      await expect(editResult).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(drawer(page)).toHaveCount(0);

      // Opened from 1024 px, then zoomed: "Edit result" is behind the closed drawer.
      await page.setViewportSize({ width: 1280, height: 800 });
      await editResult.click();
      await expect(editor).toBeFocused();
      await page.setViewportSize(viewport);
      await expect(showPlan(page).or(hidePlan(page))).toBeVisible();
      await page.getByRole("dialog", { name: "Edit result", exact: true }).getByRole("button", { name: "Discard draft" }).click();
      await expect(editor).toHaveCount(0);
      await expect(drawer(page)).toHaveCount(0);
      await expect(resultButton(page)).toBeFocused();
    });

    test("UI-003 narrow height, B-2 (DER-370-03): the page scrolls as a whole, chat history at least 160 px scrolling in itself, input at the end of the page, banner strip scrolls with it", async ({
      page,
    }) => {
      await page.goto(`/plans/${PLAN.planId}`);
      await showPlan(page).click();
      await treeRow(page, "2.2 Embedding-Modell, Concept").click();
      await expect(page.getByRole("heading", { level: 1, name: "2.2 Embedding-Modell" })).toBeVisible();
      await showPlan(page).or(hidePlan(page)).click();
      await expect(showPlan(page)).toBeVisible();
      // Opening the node scrolls the history to its end, not the page (QA finding of #366 at 640 × 400).
      await expect.poll(() => page.locator(".workspace__chat-scroll").evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
      expect(await scrollY(page)).toBe(0);

      const history = page.locator(".workspace__chat-scroll");
      const sizes = await history.evaluate((e) => ({ height: e.getBoundingClientRect().height, scrollHeight: e.scrollHeight, clientHeight: e.clientHeight }));
      expect(sizes.height).toBeGreaterThanOrEqual(160);
      expect(sizes.scrollHeight).toBeGreaterThan(sizes.clientHeight);
      // The input stands at the end of the page, not fixed.
      const composer = page.locator(".chat-composer");
      await expect(composer).toHaveCSS("position", "static");
      const pageHeight = await page.evaluate(() => document.scrollingElement!.scrollHeight);
      const composerBottom = await composer.evaluate((e) => e.getBoundingClientRect().bottom + window.scrollY);
      expect(pageHeight - composerBottom).toBeLessThanOrEqual(1);
      if (pageHeight <= viewport.height) {
        // Everything fits: the input at the bottom of the window, the chat fills the rest.
        expect(composerBottom).toBeGreaterThanOrEqual(viewport.height - 1);
      }

      // A message of the banner strip is part of the scrolling page.
      await page.getByRole("banner").getByRole("button", { name: "Export", exact: true }).click();
      const banner = page.locator(".banner-strip").getByRole("status").filter({ hasText: "Exported to" });
      await expect(banner).toBeVisible();
      const message = page.getByRole("textbox", { name: "Message" });
      await message.focus();
      await expect(message).toBeInViewport();
      const pageHeightWithBanner = await page.evaluate(() => document.scrollingElement!.scrollHeight);
      if (pageHeightWithBanner > viewport.height) {
        await page.evaluate(() => window.scrollTo(0, 0));
        const top = (await banner.boundingBox())!.y;
        await page.evaluate(() => window.scrollTo(0, document.scrollingElement!.scrollHeight));
        const scrolled = await scrollY(page);
        expect(scrolled).toBeGreaterThan(0);
        expect((await banner.boundingBox())!.y).toBeCloseTo(top - scrolled, 0);
      }
      await expect(page.locator(".banner-strip")).toHaveCSS("position", "static");
      await expectNoAxeViolations(page, "UI-003 narrow with MSG-010");
    });
  });
}

// F-LAY-12 (TechSpec v0.35 N-36, 2.2, 2.19 "server-down"; screen.md UI-003 "Zustand server-down in Dialogen"; REQ-062):
// the drawer is a dialog and shows MSG-013 in its own area while Ramifold is stopped; bug #444 (CR-413-02).
const MSG_013_START = "Ramifold is no longer running.";
test.describe("tier narrow at 853 × 533, server-down", () => {
  test.use({ viewport: { width: 853, height: 533 } });
  // The browser logs the end of the event stream when Ramifold ends.
  test.use({ expectedConsoleErrors: [/ERR_INCOMPLETE_CHUNKED_ENCODING/] });

  test("UI-003.server-down drawer, F-LAY-12: MSG-013 once in the drawer and above the header; x and Esc close it, Result opens it again with MSG-013", async ({
    page,
    ramifold,
  }) => {
    await page.goto(`/plans/${PLAN.planId}`);
    await showPlan(page).click();
    await treeRow(page, "2.2 Embedding-Modell, Concept").click();
    await expect(page.getByRole("heading", { level: 1, name: "2.2 Embedding-Modell" })).toBeVisible();
    await resultButton(page).click();
    const panel = drawer(page);
    await expect(panel.getByText("Absatz 1:")).toBeVisible();
    // Fonts must be complete before Ramifold ends (font race of the server-down tests).
    await page.evaluate(() => document.fonts.ready);

    await ramifold.stop();
    const inDrawer = panel.getByRole("alert").filter({ hasText: MSG_013_START });
    await expect(inDrawer).toHaveCount(1);
    // Above the header too; React Aria hides it for assistive technology while the drawer is open.
    await expect(page.locator(".server-down-banner .banner")).toHaveCount(1);
    await expect(page.locator(".server-down-banner .banner")).toContainText(MSG_013_START);
    // The first element, above the content of the column.
    const bannerBottom = (await inDrawer.boundingBox())!;
    expect(bannerBottom.y + bannerBottom.height).toBeLessThanOrEqual((await panel.getByRole("heading", { level: 2, name: "Result" }).boundingBox())!.y);
    for (const name of ["Edit result", "Summarize with AI"]) {
      await expect(panel.getByRole("button", { name, exact: true })).toHaveAttribute("aria-disabled", "true");
    }
    await expectNoAxeViolations(page, "UI-003.server-down, drawer open");
    await page.screenshot({ path: test.info().outputPath("UI-003.server-down-drawer@853.png") });

    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    await expect(resultButton(page)).toBeFocused();
    await resultButton(page).click();
    await expect(panel.getByRole("alert").filter({ hasText: MSG_013_START })).toHaveCount(1);
    await panel.getByRole("button", { name: "Close", exact: true }).click();
    await expect(panel).toHaveCount(0);
    await expect(resultButton(page)).toBeFocused();
  });
});

// Bug #439 (REQ-062; TechSpec 2.16 "Icon-Buttons", 6 axe per state): at 800 px (tier `narrow`) the tooltip of "More
// actions" opens at once with keyboard focus; axe must not report it while it is shown.
test.describe("tier narrow at 800 × 600", () => {
  test.use({ viewport: { width: 800, height: 600 } });

  test("UI-003 narrow (#439, REQ-062): with keyboard focus on More actions its tooltip is shown and axe finds no violation", async ({
    page,
  }) => {
    await page.goto(`/plans/${PLAN.planId}`);
    await showPlan(page).click();
    await treeRow(page, "2.2 Embedding-Modell, Concept").click();
    await expect(page.getByRole("heading", { level: 1, name: "2.2 Embedding-Modell" })).toBeVisible();
    await page.mouse.move(0, 0);
    await button(page, "Add child").focus();
    await page.keyboard.press("Tab");
    await expect(button(page, "More actions")).toBeFocused();
    // The tooltip only repeats the name and lies in an aria-hidden layer, like the tree row tooltip (TechSpec 2.16).
    const tooltip = buttonTooltip(page);
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toHaveText("More actions");
    await expectNoAxeViolations(page, "UI-003 narrow, tooltip of More actions");
  });
});
