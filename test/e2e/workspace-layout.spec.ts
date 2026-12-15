import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, expectNoAxeViolations, nodeMenuItem, openNodeMenu, ramifoldTest as test } from "./fixtures";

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

    expect(await width(page, ".workspace__plan")).toBe(260);
    expect(await width(page, ".workspace__result")).toBe(400);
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
    expect(await width(page, ".workspace__plan")).toBe(52);
    await expect(button(page, /^Expand plan, \d+ of \d+ fixed$/)).toHaveAttribute("aria-expanded", "false");
    await expect(button(page, /^Expand plan, \d+ of \d+ fixed$/)).toBeFocused();
    // Rows stay rows with full name and keyboard use; only the status symbol shows.
    await expect(treeRow(page, "2.2 Embedding-Modell, Concept")).toHaveAttribute("aria-selected", "true");
    await expect(tree(page).locator(".tree-row__title").first()).toBeHidden();
    await expect(tree(page).locator(".tree-row__status").first()).toBeVisible();
    await treeRow(page, "2.2 Embedding-Modell, Concept").focus();
    await page.keyboard.press("ArrowUp");
    await expect(treeRow(page, "2.1 Chunking, Fixed plan")).toBeFocused();
    await expect(page.getByRole("tooltip", { includeHidden: true })).toHaveText("Chunking · Fixed plan");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { level: 1, name: "2.1 Chunking" })).toBeVisible();
    await expectNoAxeViolations(page);

    await button(page, "Collapse result").click();
    expect(await width(page, ".workspace__result")).toBe(44);
    await expect(button(page, "Expand result")).toBeFocused();
    await expect(page.locator(".workspace__result-status")).toHaveAttribute("data-status", "fixed");
    await expect(page.locator(".workspace__result-status")).toContainText("Fixed plan");
    await expect(page.getByRole("heading", { level: 2, name: "Result" })).toHaveCount(0);
    // The state stays when the node changes.
    await treeRow(page, "2.2 Embedding-Modell, Concept").click();
    await expect(page.getByRole("heading", { level: 1, name: "2.2 Embedding-Modell" })).toBeVisible();
    expect(await width(page, ".workspace__result")).toBe(44);
    expect(await width(page, ".workspace__plan")).toBe(52);
    await expectNoAxeViolations(page);

    await button(page, "Expand result").click();
    expect(await width(page, ".workspace__result")).toBe(400);
    await expect(button(page, "Collapse result")).toBeFocused();
    await button(page, /^Expand plan, \d+ of \d+ fixed$/).click();
    expect(await width(page, ".workspace__plan")).toBe(260);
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
