import fsp from "node:fs/promises";
import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, expectNoAxeViolations, ramifoldTest } from "./fixtures";

// UI-003 tree row on deep levels at 1280 px (bug #544): there is no maximum depth, and from level 4 on a
// row shows only the last three parts of its number. The title stays readable and the status symbol inside the 260 px
// tree column on every level, also with the marks "+n", "Draft" and "AI running"; the tooltip names the full number.

const { fakeScenarios } = (await import(path.resolve("tools/fake-claude/scenarios.mjs"))) as { fakeScenarios: Record<string, unknown> };

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    const scenarioFile = path.join(project.dir, "scenario.json");
    await fsp.writeFile(scenarioFile, JSON.stringify(fakeScenarios.slow_10s));
    await use({ RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile });
  },
});

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9DTP1";
const LONG_TITLE = "Verbundene Zellen in mehrseitigen Tabellen mit wiederholten Kopfzeilen erkennen";
/** The title of each level; level 0 is the root. */
const TITLES = [
  "Eigenes RAG", "Retrieval", "Chunking", "Kopfzeilen", "Kopfzeilen", "Mehrzeilige", "Sonderfall", "Anforderungen",
  "Kopfzeilen", LONG_TITLE, "Trennzeichen", "Kopfzeilen", LONG_TITLE, "Kopfzeilen", "Kopfzeilen",
];
const nodeId = (level: number) => `01JDQ7Z8M3A6Y2W4X5V7T9DT${String(level).padStart(2, "0")}`;
/** 1.1.1.1.10.1.1…: the node on level 5 has nine siblings before it. */
const number = (level: number) => Array.from({ length: level }, (_, i) => (i === 4 ? "10" : "1")).join(".");
const SIBLINGS = Array.from({ length: 9 }, (_, i) => ({ id: nodeId(50 + i), parentId: nodeId(4), title: `Spalte ${i + 1}`, position: `a${i}` }));

test.beforeEach(async ({ project }) => {
  await writeSeedArea(project.dir);
  await writeSeedPlan(project.dir, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      ...TITLES.map((title, level) => ({ id: nodeId(level), parentId: level === 0 ? null : nodeId(level - 1), title, position: "a9" })),
      ...SIBLINGS,
    ],
  });
  // Data notice confirmed (TechSpec 2.11), so that Send sends at once.
  await fsp.mkdir(path.join(project.dir, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(project.dir, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
});

const rows = (page: Page) => page.getByRole("treegrid", { name: "Plan" }).getByRole("row");
/** The row on `level` of the deep branch; its name has the full number. */
const rowOn = (page: Page, level: number) => rows(page).and(page.locator(`[data-key="${nodeId(level)}"]`));

/** What the planner sees of a row, measured: words broken inside, title lines, parts that overlap or leave the column. */
const measure = (row: Locator) =>
  row.evaluate((element) => {
    const title = element.querySelector(".tree-row__title")!;
    const text = title.firstChild!;
    const brokenWords = [...text.textContent!.matchAll(/\S+/g)].filter((word) => {
      const range = document.createRange();
      range.setStart(text, word.index);
      range.setEnd(text, word.index + word[0].length);
      return new Set([...range.getClientRects()].map((rect) => rect.top)).size > 1;
    });
    const row = element.getBoundingClientRect();
    const column = document.querySelector(".workspace__plan")!.getBoundingClientRect();
    const parts = [...element.querySelectorAll("[class^='tree-row__']")].filter((part) => part.getBoundingClientRect().width > 0);
    const rects = parts.map((part) => ({ name: part.className, rect: part.getBoundingClientRect() }));
    return {
      brokenWords: brokenWords.map((word) => word[0]),
      besideNumber: title.getBoundingClientRect().top === element.querySelector(".tree-row__number")?.getBoundingClientRect().top,
      lines: Math.round(title.clientHeight / parseFloat(getComputedStyle(title).lineHeight)),
      shortened: title.scrollHeight > title.clientHeight,
      outside: rects.filter(({ rect }) => rect.left < column.left || rect.right > column.right).map(({ name }) => name),
      overlapping: rects.flatMap(({ name, rect }, i) =>
        rects
          .slice(i + 1)
          .filter((other) => rect.left < other.rect.right && other.rect.left < rect.right && rect.top < other.rect.bottom && other.rect.top < rect.bottom)
          .map((other) => `${name} / ${other.name}`),
      ),
      // At the right end of the first line.
      statusInPlace: rects.some(({ name, rect }) => name === "tree-row__status" && row.right - rect.right === 8 && rect.top - row.top < 10),
    };
  });

const READABLE = { brokenWords: [], outside: [], overlapping: [], statusInPlace: true };

test("UI-003 deep tree (#544): on every level whole words, at most two title lines and the status symbol in the column", async ({ page }) => {
  await page.goto(`/plans/${PLAN_ID}`);
  await expect(rows(page)).toHaveCount(TITLES.length + SIBLINGS.length);

  for (const [level, title] of TITLES.entries()) {
    const long = title === LONG_TITLE;
    expect.soft(await measure(rowOn(page, level)), `level ${level}`).toMatchObject({ ...READABLE, lines: long ? 2 : 1, shortened: long });
  }
  // Below the number only where the longest word has no room beside it.
  for (const level of [1, 2, 3, 4, 8, 11, 13]) expect.soft((await measure(rowOn(page, level))).besideNumber, `level ${level}`).toBe(true);
  await expectNoAxeViolations(page);
});

test("UI-003 deep tree (#544): the last three parts of the number from level 4 on, the full number in name and tooltip", async ({ page }) => {
  await page.goto(`/plans/${PLAN_ID}`);
  for (const [level, shown] of [[3, "1.1.1"], [4, "…1.1.1"], [6, "…1.10.1"], [13, "…1.1.1"]] as const) {
    const row = rowOn(page, level);
    await expect(row.locator(".tree-row__number")).toHaveText(shown);
    await expect(row).toHaveAccessibleName(`${number(level)} ${TITLES[level]}, No result yet`);
    await row.hover();
    await expect(page.getByRole("tooltip", { includeHidden: true })).toHaveText(`${number(level)} ${TITLES[level]} · No result yet`);
    await page.mouse.move(700, 400);
    await expect(page.getByRole("tooltip", { includeHidden: true })).toHaveCount(0);
  }
});

for (const level of [1, 3, 4, 7, 11]) {
  test(`UI-003 deep tree (#544): level ${level} with +n, Draft and AI running keeps a readable title`, async ({ page }) => {
    await page.goto(`/plans/${PLAN_ID}`);
    const row = rowOn(page, level);
    await row.click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${number(level)} ${TITLES[level]}`);
    await page.getByRole("button", { name: "Edit result", exact: true }).click();
    const editor = page.getByRole("dialog", { name: "Edit result", exact: true });
    await editor.getByRole("textbox").fill("Entwurf");
    await page.keyboard.press("Escape");
    await expect(row.locator(".tree-row__draft")).toBeVisible();
    expect.soft(await measure(row), "Draft").toMatchObject(READABLE);

    await row.getByRole("button").click();
    await expect(row.locator(".tree-row__hidden")).toBeVisible();
    expect.soft(await measure(row), "Draft and +n").toMatchObject(READABLE);

    await page.getByRole("textbox", { name: "Message" }).fill("Frage");
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await expect(row.locator(".tree-row__ai-running")).toBeVisible();
    expect.soft(await measure(row), "Draft, +n and AI running").toMatchObject(READABLE);
    await expect(row).toHaveAccessibleName(
      `${number(level)} ${TITLES[level]}, No result yet, Draft, +${TITLES.length - 1 - level + (level < 5 ? SIBLINGS.length : 0)}, AI running`,
    );
  });
}
