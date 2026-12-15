import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest as test } from "./fixtures";

// Markdown in objective, result and chat (task #89, REQ-048, UI-003 "Markdown"): formatted, links in a new tab, tables
// and code blocks scroll horizontally, images as links without a request, incomplete Markdown as raw text.
// docs/ux/screens/UI-003-workspace/screen.md; TechSpec 2.7, 4.3, 5. Sending a chat message belongs to a later task,
// so the AI answer is in the seeded chat file, as written by the AI request of fake-claude.

const PLAN = "01JDQ7Z8M3A6Y2W4X5V7T9R6P1";
const ROOT = "01JDQ7Z8M3A6Y2W4X5V7T9R6A0";
const NODE = "01JDQ7Z8M3A6Y2W4X5V7T9R6A1";
const IMAGE_URL = "https://example.com/architecture.png";
const BLANK_IMAGE_URL = "https://example.com/blank.png";
const LONG_CELL = "x".repeat(400);
const LONG_CODE = `const line = "${"y".repeat(400)}";`;

/** Heading, nested list, table, code block, inline code, link and bold (AC-REQ-048-01, -02). */
const ALL_ELEMENTS = [
  "## Embedding-Modell",
  "",
  "- **BAAI/bge-m3**",
  "  - multilingual",
  "  - dense and sparse",
  "- `intfloat/multilingual-e5-large`",
  "",
  "| Model | License |",
  "|---|---|",
  "| bge-m3 | MIT |",
  "",
  "```ts",
  'const model = "bge-m3";',
  "```",
  "",
  "See [MTEB](https://huggingface.co/spaces/mteb/leaderboard).",
].join("\n");

const IMAGES = `Sketch: ![Architektur](${IMAGE_URL}) and ![](${BLANK_IMAGE_URL})`;
/** Lines of a stream whose image or link destination is not closed yet (DER-34-02). */
const INCOMPLETE = ["Architecture: ![Arch](http", "Architecture: ![Arch](https://example.com/a.p", "See [x](https://a.com"];
const TASKS = ["- [ ] Compare licenses", "- [x] Benchmark bge-m3", "  - on MTEB"].join("\n");
const WIDE = [`| Column | Value |`, `|---|---|`, `| long | ${LONG_CELL} |`, "", "```", LONG_CODE, "```"].join("\n");

async function seedPlan(projectFolder: string, { result, objective, answers }: { result: string; objective: string; answers: string[] }) {
  const q = (n: number) => `01JDQ7Z8M3A6Y2W4X5V7T9R6Q${n}`;
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ROOT, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: NODE, parentId: ROOT, title: "Embedding-Modell", position: "a0", objective },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9R6V1", nodeId: NODE, status: "concept", content: result, createdAt: "2026-11-24T10:00:00.000Z" }],
    chats: [
      {
        id: "01JDQ7Z8M3A6Y2W4X5V7T9R6C0",
        nodeId: NODE,
        createdAt: "2026-11-24T09:42:00.000Z",
        events: answers.flatMap((text, i) => [
          { t: "planner_message", id: q(2 * i), text: `Question ${i + 1}`, at: "2026-11-24T09:42:00.000Z" },
          { t: "ai_start", id: q(2 * i + 1), replyTo: q(2 * i), sessionRebuilt: false, at: "2026-11-24T09:42:05.000Z" },
          { t: "ai_text", id: q(2 * i + 1), text },
          { t: "ai_end", id: q(2 * i + 1), status: "complete", at: "2026-11-24T09:42:20.000Z" },
        ]),
      },
    ],
  });
}

async function openNode(page: Page) {
  await page.goto(`/plans/${PLAN}`);
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "1 Embedding-Modell, Concept", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("1 Embedding-Modell");
  // The objective shows one line until "more" expands it in place (TechSpec 2.19 "Knotenkopf").
  await page.getByRole("button", { name: "more", exact: true }).click();
}

const objective = (page: Page) => page.getByRole("main").getByRole("region", { name: "Objective" });
const result = (page: Page) => page.getByRole("main").getByRole("region", { name: "Result" }).locator(".result-content");
const aiMessages = (page: Page) => page.getByRole("log").locator('.chat-message[data-sender="ai"]');

/** Screenshot of the state for the review, attached to the Playwright report (skill UI verification). */
async function attachScreenshot(page: Page, name: string) {
  await test.info().attach(`${name}@1280.png`, { body: await page.screenshot(), contentType: "image/png" });
}

async function expectNoAxeViolations(page: Page, options: { tooltipOpen?: boolean } = {}) {
  const builder = new AxeBuilder({ page });
  // React Aria portals an open tooltip into document.body, outside every landmark; a tooltip is referenced by
  // aria-describedby of its trigger, so the best-practice rule "region" does not apply to it.
  const axe = await (options.tooltipOpen ? builder.disableRules(["region"]) : builder).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

/** All elements of AC-REQ-048-01 formatted, no Markdown control characters as text. */
async function expectAllElementsFormatted(area: Locator) {
  await expect(area.getByRole("heading", { level: 2, name: "Embedding-Modell" })).toBeVisible();
  const outer = area.locator(".markdown > ul > li");
  await expect(outer).toHaveCount(2);
  await expect(outer.nth(0).locator("strong")).toHaveText("BAAI/bge-m3");
  await expect(outer.nth(0).locator("ul > li")).toHaveText(["multilingual", "dense and sparse"]);
  await expect(outer.nth(1).locator("code")).toHaveText("intfloat/multilingual-e5-large");
  const table = area.getByRole("table");
  await expect(table.getByRole("columnheader")).toHaveText(["Model", "License"]);
  await expect(table.getByRole("cell")).toHaveText(["bge-m3", "MIT"]);
  await expect(area.locator("pre code")).toHaveText('const model = "bge-m3";');
  await expect(area.locator("pre")).toHaveCSS("font-family", /IBM Plex Mono/);
  await expect(area.getByRole("link", { name: "MTEB" })).toHaveAttribute("href", "https://huggingface.co/spaces/mteb/leaderboard");
  const shown = await area.locator(".markdown").innerText();
  for (const control of ["##", "|---|", "**", "```", "](", "`"]) expect(shown).not.toContain(control);
}

test.describe("formatted elements", () => {
  test.beforeEach(async ({ project }) => {
    await seedPlan(project.dir, { result: ALL_ELEMENTS, objective: ALL_ELEMENTS, answers: [ALL_ELEMENTS] });
  });

  test("AC-REQ-048-01: an AI answer with all elements is formatted in the chat", async ({ page }) => {
    await openNode(page);
    await expect(aiMessages(page)).toHaveCount(1);
    await expectAllElementsFormatted(aiMessages(page).first());
    await aiMessages(page).first().scrollIntoViewIfNeeded();
    await attachScreenshot(page, "UI-003.default-markdown-chat");
    await expectNoAxeViolations(page);
  });

  test("AC-REQ-048-02: a result with the same elements is formatted when the node opens; the objective too", async ({ page }) => {
    await openNode(page);
    await expectAllElementsFormatted(result(page));
    await expectAllElementsFormatted(objective(page));
    await page.locator(".workspace__chat-scroll").evaluate((e) => e.scrollTo({ top: 0 }));
    await attachScreenshot(page, "UI-003.default-markdown-objective-result");
    await expectNoAxeViolations(page);
  });
});

test.describe("images", () => {
  test.beforeEach(async ({ project }) => {
    await seedPlan(project.dir, { result: IMAGES, objective: IMAGES, answers: [IMAGES] });
  });

  test("DER-34-01: an image appears as a link with its alt text (or Image) and the tooltip; no request for it", async ({ page }) => {
    const requested: string[] = [];
    page.on("request", (request) => requested.push(request.url()));
    await openNode(page);

    for (const area of [objective(page), result(page), aiMessages(page).first()]) {
      await expect(area.locator("img")).toHaveCount(0);
      const named = area.getByRole("link", { name: "Architektur", exact: true });
      await expect(named).toHaveAttribute("href", IMAGE_URL);
      await expect(named).toHaveAttribute("target", "_blank");
      await expect(named).toHaveAttribute("rel", "noopener noreferrer");
      await expect(named.locator('[data-icon="image-link"]')).toHaveCount(1);
      const blank = area.getByRole("link", { name: "Image", exact: true });
      await expect(blank).toHaveAttribute("href", BLANK_IMAGE_URL);
      await expect(blank.locator('[data-icon="image-link"]')).toHaveCount(1);
    }

    await expectNoAxeViolations(page);

    // Tooltip on hover; with an empty alt text it also names the address.
    const area = result(page);
    await area.getByRole("link", { name: "Architektur", exact: true }).hover();
    await expect(page.getByRole("tooltip")).toHaveText("Images are not loaded. Opens in a new tab.");
    await attachScreenshot(page, "UI-003.default-markdown-image");
    await expectNoAxeViolations(page, { tooltipOpen: true });
    await page.mouse.move(0, 0);
    await expect(page.getByRole("tooltip")).toHaveCount(0);
    await area.getByRole("link", { name: "Image", exact: true }).hover();
    await expect(page.getByRole("tooltip")).toHaveText(`Images are not loaded. Opens in a new tab. ${BLANK_IMAGE_URL}`);

    expect(requested.filter((url) => url.includes("example.com"))).toEqual([]);
  });
});

for (const line of INCOMPLETE) {
  test.describe(`incomplete Markdown ${line}`, () => {
    test.beforeEach(async ({ project }) => {
      await seedPlan(project.dir, { result: line, objective: line, answers: [line] });
    });

    test(`DER-34-02: an incomplete image or link line shows its raw text without error: ${line}`, async ({ page }) => {
      // The fixture fails the test on any console error.
      await openNode(page);
      for (const area of [objective(page), result(page), aiMessages(page).first()]) {
        await expect(area.locator(".markdown")).toHaveText(line);
        await expect(area.getByRole("link")).toHaveCount(0);
      }
      if (line === INCOMPLETE[1]) await attachScreenshot(page, "UI-003.default-markdown-incomplete");
      await expectNoAxeViolations(page);
    });
  });
}

test.describe("task lists", () => {
  test.beforeEach(async ({ project }) => {
    await seedPlan(project.dir, { result: TASKS, objective: TASKS, answers: [TASKS] });
  });

  test("REQ-062: the checkboxes of a task list are named by their item text and not editable", async ({ page }) => {
    await openNode(page);
    for (const area of [objective(page), result(page), aiMessages(page).first()]) {
      const open = area.getByRole("checkbox", { name: "Compare licenses", exact: true });
      const done = area.getByRole("checkbox", { name: "Benchmark bge-m3", exact: true });
      await expect(open).not.toBeChecked();
      await expect(done).toBeChecked();
      for (const box of [open, done]) await expect(box).toBeDisabled();
      await expect(area.locator(".markdown li li")).toHaveText("on MTEB");
    }
    await attachScreenshot(page, "UI-003.default-markdown-task-list");
    await expectNoAxeViolations(page);
  });
});

test.describe("links, wide tables and code blocks", () => {
  test.beforeEach(async ({ project }) => {
    const text = `${WIDE}\n\nMore in the [docs](https://code.claude.com/docs).`;
    await seedPlan(project.dir, { result: text, objective: text, answers: [text] });
  });

  test("DER-34-03: links open in a new tab; tables and code blocks scroll horizontally instead of widening the layout", async ({
    page,
  }) => {
    await openNode(page);
    const main = page.getByRole("main");
    for (const area of [objective(page), result(page), aiMessages(page).first()]) {
      const link = area.getByRole("link", { name: "docs" });
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", "noopener noreferrer");

      const areaWidth = (await area.boundingBox())!.width;
      for (const scroller of [area.locator(".markdown__scroll:has(table)"), area.locator("pre.markdown__scroll")]) {
        await expect(scroller).toHaveCSS("overflow-x", "auto");
        const { scrollWidth, clientWidth } = await scroller.evaluate((e) => ({ scrollWidth: e.scrollWidth, clientWidth: e.clientWidth }));
        expect(scrollWidth).toBeGreaterThan(clientWidth);
        expect((await scroller.boundingBox())!.width).toBeLessThanOrEqual(areaWidth);
        // The scroll area is reachable with the keyboard (REQ-062) and scrolls.
        await scroller.focus();
        await expect(scroller).toBeFocused();
        await scroller.evaluate((e) => e.scrollBy({ left: 200 }));
        expect(await scroller.evaluate((e) => e.scrollLeft)).toBeGreaterThan(0);
      }
    }
    // Neither the node area nor the window scroll sideways.
    expect(await main.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await page.locator(".workspace__chat-scroll").evaluate((e) => e.scrollTo({ top: 0 }));
    await attachScreenshot(page, "UI-003.default-markdown-scroll");
    await expectNoAxeViolations(page);
  });
});
