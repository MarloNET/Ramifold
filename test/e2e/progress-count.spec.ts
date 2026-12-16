import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Browser, Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { addSelectedButton, expect, expectNoAxeViolations, nodeAction, ramifoldTest, suggestionsDialog } from "./fixtures";

// Progress counter "x of n fixed" in the head of the tree area (UI-003, docs/ux/screens/UI-003-workspace/screen.md
// "Aufbau" and "Annahmen"; mockups docs/ux/redesign/UI-003-default.png, -collapsed.png, -narrow.800.png): TechSpec 2.18,
// F-CNT-01; story #365 (AC-REQ-076-01 to -10, DER-365-01, DER-365-02), task #366.

const SUGGESTIONS = [
  { title: "Cross-Encoder", objective: "Treffer neu sortieren." },
  { title: "Score-Schwelle", objective: "Schwache Treffer verwerfen." },
  { title: "Latenzbudget", objective: "Zeit je Anfrage begrenzen." },
];

// fake-claude answers every request with the three suggestions (an AI draft then carries this text; its content does
// not matter for the counter).
const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    const text = JSON.stringify({ suggestions: SUGGESTIONS });
    const scenario = { requests: [], default: { actions: [{ type: "init" }, { type: "reply", parts: 1, partMs: 50, text }] } };
    const file = path.join(project.dir, "scenario.json");
    await fsp.writeFile(file, JSON.stringify(scenario));
    await use({ RAMIFOLD_FAKE_SCENARIO_FILE: file });
  },
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RNP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RNA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RNA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RNA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RNA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RNA4",
  n23: "01JDQ7Z8M3A6Y2W4X5V7T9RNA5",
};

async function writeConsent(projectFolder: string) {
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

/** Initial state of REQ-076: root (concept), 1 (fixed), 2 (concept), 2.1 (fixed), 2.2 (fixed), 2.3 (no result). */
async function seedRag(projectFolder: string) {
  await writeSeedArea(projectFolder);
  const result = (n: number, nodeId: string, status: "concept" | "fixed") => ({
    id: `01JDQ7Z8M3A6Y2W4X5V7T9RNR${n}`,
    nodeId,
    status,
    content: `Ergebnis ${n}`,
    createdAt: "2026-11-20T10:00:00.000Z",
  });
  await writeSeedPlan(projectFolder, {
    planId: RAG.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: RAG.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: RAG.n1, parentId: RAG.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: RAG.n2, parentId: RAG.root, title: "Retrieval", position: "a1", objective: "Retrieval planen" },
      { id: RAG.n21, parentId: RAG.n2, title: "Chunking", position: "a0" },
      { id: RAG.n22, parentId: RAG.n2, title: "Embedding-Modell", position: "a1" },
      { id: RAG.n23, parentId: RAG.n2, title: "Reranking", position: "a2", objective: "Reranking planen" },
    ],
    results: [result(1, RAG.root, "concept"), result(2, RAG.n1, "fixed"), result(3, RAG.n2, "concept"), result(4, RAG.n21, "fixed"), result(5, RAG.n22, "fixed")],
  });
  await writeConsent(projectFolder);
}

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const row = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
/** The visible counter in the head of the tree area (from 1024 px). */
const headCounter = (page: Page) => page.locator(".workspace__plan-head .workspace__plan-count");
/** Every visible counter text on the page. */
const visibleCounters = (page: Page) => page.getByText(/^\d+ of \d+ fixed$/).filter({ visible: true });

async function openRag(page: Page) {
  await page.goto(`/plans/${RAG.planId}`);
  await expect(row(page, "2.3 Reranking, No result yet")).toBeVisible();
}

async function openNode(page: Page, rowName: string, heading: string) {
  await row(page, rowName).click();
  await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
}

/** Edits the result of the shown node and saves it with `save` ("Save as fixed plan" or "Save as concept"). */
async function saveResult(page: Page, save: string, text?: string) {
  await button(page, "Edit result").click();
  const field = page.getByRole("textbox", { name: "Result (Markdown)" });
  if (text !== undefined) await field.fill(text);
  await page.getByRole("button", { name: save }).click();
  await expect(field).toHaveCount(0);
}

/**
 * REQ-053 measurement: records every DOM state in which the row of `rowTitle` already shows `status` while the head
 * counter does not yet show `counter` (or the other way round). React commits tree and counter in one render, so the
 * list stays empty.
 */
async function watchSameRender(page: Page, rowTitle: string, status: string, counter: string) {
  await page.evaluate(
    ({ rowTitle, status, counter }) => {
      const mismatches: string[] = [];
      (window as unknown as { __counterMismatches: string[] }).__counterMismatches = mismatches;
      const check = () => {
        const rowEl = [...document.querySelectorAll('[role="row"]')].find((el) => el.textContent?.includes(rowTitle));
        const rowDone = rowEl?.querySelector(`.tree-row__status[data-status="${status}"]`) != null;
        const counterDone = document.querySelector(".workspace__plan-head .workspace__plan-count")?.textContent === counter;
        if (rowDone !== counterDone) mismatches.push(`row ${rowDone}, counter ${counterDone}`);
      };
      new MutationObserver(check).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
    },
    { rowTitle, status, counter },
  );
}

const mismatches = (page: Page) => page.evaluate(() => (window as unknown as { __counterMismatches: string[] }).__counterMismatches);

async function attachScreenshot(page: Page, state: string) {
  const { width } = page.viewportSize()!;
  await test.info().attach(`${state}@${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
}

test.describe("at 1440 × 900", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test.beforeEach(async ({ project }) => {
    await seedRag(project.dir);
  });

  test("UI-003.default, AC-REQ-076-01: the head of the tree area shows 3 of 6 fixed next to Collapse plan", async ({ page }) => {
    await openRag(page);
    await expect(headCounter(page)).toHaveText("3 of 6 fixed");
    await expect(visibleCounters(page)).toHaveCount(1);
    await expect(button(page, "Collapse plan")).toBeVisible();
    // The head of the tree area: the counter left, the button right of it in the same row.
    const counterBox = (await headCounter(page).boundingBox())!;
    const buttonBox = (await button(page, "Collapse plan").boundingBox())!;
    expect(counterBox.x).toBeLessThan(buttonBox.x);
    expect(Math.abs(counterBox.y + counterBox.height / 2 - (buttonBox.y + buttonBox.height / 2))).toBeLessThan(4);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.default");
  });

  test("AC-REQ-076-02: saving 2.3 as fixed plan shows 4 of 6 fixed in the same render as the tree row (REQ-053)", async ({ page }) => {
    await openRag(page);
    await openNode(page, "2.3 Reranking, No result yet", "2.3 Reranking");
    await watchSameRender(page, "Reranking", "fixed", "4 of 6 fixed");
    await saveResult(page, "Save as fixed plan", "Cross-Encoder mit 50 Kandidaten");
    await expect(row(page, "2.3 Reranking, Fixed plan")).toBeVisible();
    await expect(headCounter(page)).toHaveText("4 of 6 fixed");
    expect(await mismatches(page)).toEqual([]);
  });

  test("AC-REQ-076-03: saving 2.2 as concept shows 2 of 6 fixed", async ({ page }) => {
    await openRag(page);
    await openNode(page, "2.2 Embedding-Modell, Fixed plan", "2.2 Embedding-Modell");
    await watchSameRender(page, "Embedding-Modell", "concept", "2 of 6 fixed");
    await saveResult(page, "Save as concept");
    await expect(row(page, "2.2 Embedding-Modell, Concept")).toBeVisible();
    await expect(headCounter(page)).toHaveText("2 of 6 fixed");
    expect(await mismatches(page)).toEqual([]);
  });

  test("AC-REQ-076-04: adding Cross-Encoder below 2.3 shows 3 of 7 fixed", async ({ page }) => {
    await openRag(page);
    await openNode(page, "2.3 Reranking, No result yet", "2.3 Reranking");
    await button(page, "Add child").click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("textbox", { name: "Title (required)" }).fill("Cross-Encoder");
    await dialog.getByRole("button", { name: "Add node" }).click();
    await expect(row(page, "2.3.1 Cross-Encoder, No result yet")).toBeVisible();
    await expect(headCounter(page)).toHaveText("3 of 7 fixed");
  });

  test("AC-REQ-076-05: deleting 2 with its subtree after the warning shows 1 of 2 fixed", async ({ page }) => {
    await openRag(page);
    await openNode(page, "2 Retrieval, Concept", "2 Retrieval");
    await (await nodeAction(page, "Delete node …")).click();
    await page.getByRole("button", { name: "Delete permanently" }).click();
    await expect(row(page, "2 Retrieval, Concept")).toHaveCount(0);
    await expect(headCounter(page)).toHaveText("1 of 2 fixed");
  });

  test("AC-REQ-076-06: an AI draft for 2.3, an unsaved result edit of 2, three open suggestions for 2 and 2 collapsed leave 3 of 6 fixed", async ({
    page,
  }) => {
    await openRag(page);
    // AI draft for 2.3.
    await openNode(page, "2.3 Reranking, No result yet", "2.3 Reranking");
    await button(page, "Summarize with AI").click();
    await expect(row(page, "2.3 Reranking, No result yet, Draft")).toBeVisible();
    await expect(page.getByText("AI draft, not saved yet")).toBeVisible();
    await page.keyboard.press("Escape");
    // Three open suggestions for 2.
    await openNode(page, "2 Retrieval, Concept", "2 Retrieval");
    await button(page, "Suggest sub-items").click();
    await expect(suggestionsDialog(page).getByRole("group")).toHaveCount(3);
    await page.keyboard.press("Escape");
    await expect(button(page, "Show suggestions (3)")).toBeVisible();
    // Node 2 collapsed in the tree.
    await row(page, "2 Retrieval, Concept").getByRole("button", { name: "Collapse" }).click();
    await expect(row(page, "2.1 Chunking, Fixed plan")).toHaveCount(0);
    // Unsaved result edit of 2.
    await button(page, "Edit result").click();
    await page.getByRole("textbox", { name: "Result (Markdown)" }).fill("Hybrid-Suche, nicht gespeichert");
    await expect(headCounter(page)).toHaveText("3 of 6 fixed");
  });

  test("AC-REQ-076-07: accepting two of three suggestions for 2.3 shows 3 of 8 fixed", async ({ page }) => {
    await openRag(page);
    await openNode(page, "2.3 Reranking, No result yet", "2.3 Reranking");
    await button(page, "Suggest sub-items").click();
    const panel = suggestionsDialog(page);
    await expect(panel.getByRole("group")).toHaveCount(3);
    await panel.getByRole("checkbox", { name: "Select suggestion 3" }).uncheck();
    await addSelectedButton(page).click();
    await expect(panel.getByRole("group")).toHaveCount(1);
    await page.keyboard.press("Escape");
    for (const [n, title] of [[1, "Cross-Encoder"], [2, "Score-Schwelle"]] as const) {
      await expect(row(page, `2.3.${n} ${title}, No result yet`)).toBeVisible();
    }
    await expect(headCounter(page)).toHaveText("3 of 8 fixed");
  });

  test("DER-365-01, UI-003.collapsed: the collapsed tree shows the counter only in name and tooltip of Expand plan", async ({ page }) => {
    await openRag(page);
    await button(page, "Collapse plan").click();
    const expand = button(page, "Expand plan, 3 of 6 fixed");
    await expect(expand).toHaveAttribute("aria-expanded", "false");
    await expect(visibleCounters(page)).toHaveCount(0);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.collapsed");
    await expand.hover();
    await expect(page.getByRole("tooltip")).toHaveText("Expand plan, 3 of 6 fixed");
    await expand.click();
    await expect(headCounter(page)).toHaveText("3 of 6 fixed");
    await expect(button(page, "Collapse plan")).toBeVisible();
  });

  test("DER-365-01, UI-003.loading: no counter while the tree loads", async ({ page }) => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(`**/api/plans/${RAG.planId}`, async (route) => {
      await held;
      await route.fallback();
    });
    await page.goto(`/plans/${RAG.planId}`);
    await expect(page.getByText("Loading plan…")).toBeVisible();
    await expect(visibleCounters(page)).toHaveCount(0);
    await expect(headCounter(page)).toHaveCount(0);
    await expect(button(page, "Collapse plan")).toBeVisible();
    // The loading state has no heading of level 1 yet (as before this task); every other rule applies.
    const axe = await new AxeBuilder({ page }).disableRules(["page-has-heading-one"]).analyze();
    expect(axe.violations.map((v) => v.id)).toEqual([]);
    await attachScreenshot(page, "UI-003.loading");
    release();
    await expect(headCounter(page)).toHaveText("3 of 6 fixed");
  });

  test("AC-REQ-076-10: the project list shows no counter", async ({ page, project }) => {
    await writeSeedPlan(project.dir, {
      planId: "01JDQ7Z8M3A6Y2W4X5V7T9RNP2",
      createdAt: "2026-11-05T10:00:00.000Z",
      nodes: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9RNB0", parentId: null, title: "Monitoring-Konzept", position: "a0" }],
    });
    await page.goto("/");
    await expect(page.getByText("Eigenes produktives RAG")).toBeVisible();
    await expect(page.getByText("Monitoring-Konzept")).toBeVisible();
    await expect(page.getByText(/of \d+ fixed/)).toHaveCount(0);
  });
});

test.describe("below 1024 px", () => {
  test.use({ viewport: { width: 800, height: 900 } });

  test.beforeEach(async ({ project }) => {
    await seedRag(project.dir);
  });

  // Since task #371 the bar starts closed (B-1) and the counter stands next to the button (mockup UI-003-narrow.800).
  test("DER-365-01, UI-003.default narrow: the counter stands in the bar Show plan / Hide plan and in its name, no second counter", async ({ page }) => {
    await page.goto(`/plans/${RAG.planId}`);
    const bar = page.locator(".workspace__plan-bar");
    const show = button(page, "Show plan, 3 of 6 fixed");
    await expect(show).toHaveAttribute("aria-expanded", "false");
    await expect(bar).toContainText("3 of 6 fixed");
    await expect(visibleCounters(page)).toHaveCount(1);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.default");
    await show.click();
    const hide = button(page, "Hide plan, 3 of 6 fixed");
    await expect(hide).toHaveAttribute("aria-expanded", "true");
    await expect(bar).toContainText("3 of 6 fixed");
    await expect(visibleCounters(page)).toHaveCount(1);
  });
});

test("AC-REQ-076-08: a new plan shows 0 of 1 fixed, after saving the root as fixed plan 1 of 1 fixed", async ({ page, project }) => {
  await writeSeedArea(project.dir);
  await page.goto("/");
  await page.getByRole("button", { name: "New project" }).click();
  const dialog = page.getByRole("dialog", { name: "New project" });
  await dialog.getByRole("textbox", { name: "Title (required)" }).fill("Monitoring-Konzept");
  await dialog.getByRole("button", { name: "Create project" }).click();
  await expect(page).toHaveURL(/\/plans\/[0-9A-HJKMNP-TV-Z]{26}$/);
  await expect(headCounter(page)).toHaveText("0 of 1 fixed");
  await row(page, "Monitoring-Konzept, No result yet").click();
  await expect(page.getByRole("heading", { level: 1, name: "Monitoring-Konzept", exact: true })).toBeVisible();
  await saveResult(page, "Save as fixed plan", "Prometheus und Grafana");
  await expect(headCounter(page)).toHaveText("1 of 1 fixed");
});

/** Window B in its own browser context, with the network rule of the fixture. */
async function secondWindow(browser: Browser, baseURL: string): Promise<Page> {
  const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } });
  await context.route("**/*", (route) => (new URL(route.request().url()).hostname === "127.0.0.1" ? route.fallback() : route.abort()));
  return context.newPage();
}

test.describe("two windows", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("AC-REQ-076-09, DER-365-02: window B shows 4 of 6 fixed after opening 2.3 again and after opening the plan again", async ({
    page,
    browser,
    baseURL,
    project,
  }) => {
    await seedRag(project.dir);
    const b = await secondWindow(browser, baseURL!);
    await openRag(page);
    await openRag(b);
    await expect(headCounter(b)).toHaveText("3 of 6 fixed");

    await openNode(page, "2.3 Reranking, No result yet", "2.3 Reranking");
    await saveResult(page, "Save as fixed plan", "Cross-Encoder mit 50 Kandidaten");
    await expect(headCounter(page)).toHaveText("4 of 6 fixed");
    // No live update in window B.
    await expect(headCounter(b)).toHaveText("3 of 6 fixed");

    // DER-365-02: opening 2.3 in B takes its status from the node detail into the tree row and the counter.
    await openNode(b, "2.3 Reranking, No result yet", "2.3 Reranking");
    await expect(row(b, "2.3 Reranking, Fixed plan")).toBeVisible();
    await expect(headCounter(b)).toHaveText("4 of 6 fixed");

    // AC-REQ-076-09: opening the plan again in B.
    await b.reload();
    await expect(row(b, "2.3 Reranking, Fixed plan")).toBeVisible();
    await expect(headCounter(b)).toHaveText("4 of 6 fixed");
    await b.context().close();
  });
});
