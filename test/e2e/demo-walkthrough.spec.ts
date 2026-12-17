import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { DEFAULT_SEED } from "../../tools/seed/seed-scenarios";
import { expect, nodeAction, ramifoldTest as test } from "./fixtures";

// Click walkthrough of the demo plan of `./start.sh` (task #159, TechSpec 6 "Abnahme durch den Owner"): seed `default`,
// simulated agent (RAMIFOLD_AGENT=fake, mark "Simulated AI"). Open the plan, edit a node, chat with the simulated AI,
// save as concept, export to PLAN.md.

test.use({ scenario: "default" });

const { rag, monitoring } = DEFAULT_SEED;
/** A line of the chat answer of scenario `demo` (tools/fake-claude/scenarios.mjs). */
const DEMO_LINE = "This answer comes from the simulated Claude Code, not from Claude.";

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });

async function openNode(page: Page, row: string, heading: string) {
  await treeRow(page, row).click();
  await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
}

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

async function attachScreenshot(page: Page, name: string) {
  const { width } = page.viewportSize()!;
  await test.info().attach(`${name}@${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
}

test("demo plan: open, edit a node, chat with the simulated AI, save as concept, export to PLAN.md", async ({ page, project }) => {
  // The whole walkthrough with an AI run, two axe scans and four screenshots: under CPU load the traces show every wait
  // condition met, but the steps together pass the default 30 s budget (bug #324).
  // Hang limit above the central 60 s (TechSpec 4.1 (a)) for this longer flow.
  test.setTimeout(90_000);
  // Project list: both demo plans are readable; the header shows "Simulated AI".
  await page.goto("/");
  await expect(page.getByRole("banner").getByText("Simulated AI", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: monitoring.title })).toBeVisible();
  await expect(page.getByText(/not readable/i)).toHaveCount(0);
  await attachScreenshot(page, "demo.project-list");

  // Open: 25 nodes; 1 open, 2 concept, 2.1 fixed plan.
  await page.getByRole("link", { name: rag.title }).click();
  await expect(tree(page).getByRole("row")).toHaveCount(25);
  await expect(treeRow(page, "1 Datenquellen und Ingestion, No result yet")).toBeVisible();
  await expect(treeRow(page, "2 Retrieval, Concept")).toBeVisible();
  await expect(treeRow(page, "2.1 Chunking, Fixed plan")).toBeVisible();
  // The long title of 2.3 is shortened after two lines in the tree column (UIP-4-01).
  const longTitle = treeRow(page, `2.3 ${rag.longTitle}, No result yet`).locator(".tree-row__title");
  expect(await longTitle.evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true);

  // Node 2: objective, backflow note of 2.1, chat with Markdown.
  await openNode(page, "2 Retrieval, Concept", "2 Retrieval");
  await expect(page.getByRole("status").filter({ hasText: "Child 2.1 Chunking was fixed after this result was last saved." })).toBeVisible();
  await expect(page.getByRole("log").getByRole("table")).toBeVisible();
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "demo.node-2");

  // Edit the node: objective of 2.
  await (await nodeAction(page, "Edit objective")).click();
  await page.getByRole("dialog").getByRole("textbox", { name: "Objective" }).fill("Hybrid-Retrieval planen");
  await page.getByRole("dialog").getByRole("button", { name: "Save objective" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Objective" })).toContainText("Hybrid-Retrieval planen");

  // Chat with the simulated AI in 1: the data notice comes first.
  await openNode(page, "1 Datenquellen und Ingestion, No result yet", "1 Datenquellen und Ingestion");
  await page.getByRole("textbox", { name: "Message" }).fill("Welche Formate kommen vor?");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  const dataNotice = page.getByRole("dialog", { name: "Your content is sent to the AI provider" });
  await dataNotice.getByRole("checkbox", { name: "I understand and want to continue" }).check();
  await dataNotice.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("log")).toContainText(DEMO_LINE);
  await attachScreenshot(page, "demo.chat");

  // Save as concept: 1 is no longer open.
  await page.getByRole("button", { name: "Edit result", exact: true }).click();
  await page.getByRole("textbox", { name: "Result (Markdown)" }).fill("## Quellen\n\n- Confluence zuerst");
  await page.getByRole("button", { name: "Save as concept" }).click();
  await expect(page.locator(".toast").filter({ hasText: "Saved as concept" })).toBeVisible();
  await expect(treeRow(page, "1 Datenquellen und Ingestion, Concept")).toBeVisible();

  // Export to PLAN.md.
  await page.getByRole("banner").getByRole("button", { name: "Export", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "Exported to" })).toBeVisible();
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "demo.exported");
  const planMd = await fsp.readFile(path.join(project.dir, ".ramifold", "plans", rag.planId, "PLAN.md"), "utf8");
  expect(planMd).toMatch(/^# Eigenes produktives RAG\n/);
  expect(planMd).toContain("Hybrid-Retrieval planen");
  expect(planMd).toContain("Confluence zuerst");
});
