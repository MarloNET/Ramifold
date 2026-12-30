import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page, Request } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Markdown from "react-markdown";
import { writeSeedArea, writeSeedPlan, type SeedChat } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { expect, loadFonts, ramifoldTest as test } from "./fixtures";

// "Export" in the header of UI-003 (docs/ux/screens/UI-003-workspace/screen.md: action Export, states success,
// read-only, server-down; MSG-010; FLOW-006), TechSpec 2.13; task #148, story #66. AC-REQ-049-01 to -03, DER-66-01,
// DER-66-02, DER-66-04.

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R9P1", title: "Eigenes produktives RAG" };
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R9A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R9A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R9A2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9R9A3",
};
const RELATIVE_PATH = `.ramifold/plans/${PLAN.planId}/PLAN.md`;
const MSG_010 = `Exported to ${RELATIVE_PATH}. Each export overwrites this file.`;

function chatOf(nodeId: string, index: number): SeedChat {
  const question = `01JDQ7Z8M3A6Y2W4X5V7T9R9M${index}`;
  const answer = `01JDQ7Z8M3A6Y2W4X5V7T9R9N${index}`;
  return {
    id: `01JDQ7Z8M3A6Y2W4X5V7T9R9C${index}`,
    nodeId,
    createdAt: "2026-11-24T09:42:00.000Z",
    events: [
      { t: "planner_message", id: question, text: `Chatfrage im Knoten ${index}.`, at: "2026-11-24T09:42:00.000Z" },
      { t: "ai_start", id: answer, replyTo: question, sessionRebuilt: false, at: "2026-11-24T09:42:05.000Z" },
      { t: "ai_text", id: answer, text: `Chatantwort im Knoten ${index}.` },
      { t: "ai_end", id: answer, status: "complete", at: "2026-11-24T09:42:20.000Z" },
    ],
  };
}

/** The fixture of AC-REQ-049-01: 1 open, 2 concept, 2.1 fixed plan, chat messages in all nodes. */
test.beforeEach(async ({ project }) => {
  await writeSeedArea(project.dir);
  await writeSeedPlan(project.dir, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: PLAN.title, objective: "Produktives RAG für interne Dokumente planen" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", objective: "Retrieval planen" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking" },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R9V2", nodeId: ID.n2, status: "concept", content: "Hybrid-Suche.\n\n## Ziel\n\nGute Treffer.", createdAt: "2026-11-24T10:00:00.000Z" },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R9V3", nodeId: ID.n21, status: "fixed", content: "Absätze, höchstens 512 Tokens.", createdAt: "2026-11-24T10:00:00.000Z" },
    ],
    chats: [chatOf(ID.root, 0), chatOf(ID.n1, 1), chatOf(ID.n2, 2), chatOf(ID.n21, 3)],
  });
});

const tree = (page: Page) => page.getByRole("treegrid", { name: "Plan" });
const treeRow = (page: Page, name: string) => tree(page).getByRole("row", { name, exact: true });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const exportButton = (page: Page) => page.getByRole("banner").getByRole("button", { name: "Export", exact: true });
const exportedBanner = (page: Page) => page.getByRole("status").filter({ hasText: "Exported to" });
const planFile = (projectFolder: string) => path.join(projectFolder, RELATIVE_PATH);

async function openPlan(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${PLAN.planId}`);
  await consent;
  await expect(heading(page)).toHaveText(PLAN.title);
}

async function exportNow(page: Page) {
  const answer = page.waitForResponse((response) => response.url().endsWith("/export"));
  await exportButton(page).click();
  expect((await answer).status()).toBe(200);
}

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

async function attachScreenshot(page: Page, state: string) {
  const { width } = page.viewportSize()!;
  await test.info().attach(`${state}@${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
}

/** Changing requests (not GET) the page sends from now on. */
function recordWrites(page: Page): Request[] {
  const writes: Request[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/") && request.method() !== "GET") writes.push(request);
  });
  return writes;
}

test("UI-003.success, AC-REQ-049-01, DER-66-01: Export writes PLAN.md and shows MSG-010 with the path, role status, no symbol, Dismiss", async ({
  page,
  project,
}) => {
  await openPlan(page);
  await expect(exportButton(page).locator('[data-icon="export"]')).toHaveCount(1);
  await expect(exportedBanner(page)).toHaveCount(0);

  await exportNow(page);

  const banner = exportedBanner(page);
  await expect(banner).toBeVisible();
  await expect(banner.locator(".banner__text span")).toHaveText(MSG_010);
  // In the banner strip above the three columns (TechSpec 2.19 "Aufbau", DER-353-02).
  await expect(page.locator(".banner-strip").getByRole("status").filter({ hasText: "Exported to" })).toBeVisible();
  await expect(banner).toHaveAttribute("data-variant", "success");
  await expect(banner.locator("[data-icon]")).toHaveCount(0);
  await expect(banner.getByRole("button", { name: "Dismiss" })).toBeVisible();
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-003.success");

  const markdown = await fsp.readFile(planFile(project.dir), "utf8");
  expect(markdown.split("\n").filter((line) => line.startsWith("#"))).toEqual([
    "# Eigenes produktives RAG",
    "## 1 Datenquellen und Ingestion",
    "## 2 Retrieval",
    "#### Ziel",
    "### 2.1 Chunking",
  ]);
  expect(markdown).toMatch(/^# Eigenes produktives RAG\n\nExported by Ramifold on \d{4}-\d{2}-\d{2} \d{2}:\d{2} \(UTC[+-]\d{2}:\d{2}\)\. Each export overwrites this file\.\n\n\*\*Objective\*\*\n\nProduktives RAG für interne Dokumente planen\n/);
  expect(markdown).toContain("## 1 Datenquellen und Ingestion\n\n**Objective**\n\nNo objective.\n\n**Result: No result yet**\n\n## 2 Retrieval");
  expect(markdown).toContain("**Result: Concept**\n\nHybrid-Suche.");
  expect(markdown).toContain("**Result: Fixed plan**\n\nAbsätze, höchstens 512 Tokens.\n");
  expect(markdown).not.toMatch(/Chatfrage|Chatantwort/);
});

test("UI-003.success: Dismiss closes MSG-010; it stays while another node is selected until then", async ({ page }) => {
  await openPlan(page);
  await exportNow(page);
  await treeRow(page, "2 Retrieval, Concept").click();
  await expect(heading(page)).toHaveText("2 Retrieval");
  await expect(exportedBanner(page)).toBeVisible();

  await exportedBanner(page).getByRole("button", { name: "Dismiss" }).click();

  await expect(exportedBanner(page)).toHaveCount(0);
});

test("AC-REQ-049-02: after 1 is saved as fixed plan and exported again there is still exactly one export document, with the fixed plan of 1", async ({
  page,
  project,
}) => {
  await openPlan(page);
  await exportNow(page);
  await treeRow(page, "1 Datenquellen und Ingestion, No result yet").click();
  await expect(heading(page)).toHaveText("1 Datenquellen und Ingestion");
  await page.getByRole("button", { name: "Edit result", exact: true }).click();
  await page.getByRole("textbox", { name: "Result (Markdown)" }).fill("Confluence und Git als Quellen.");
  await page.getByRole("button", { name: "Save as fixed plan" }).click();
  await expect(treeRow(page, "1 Datenquellen und Ingestion, Fixed plan")).toBeVisible();

  await exportNow(page);

  await expect(exportedBanner(page)).toHaveCount(1);
  const planDir = path.dirname(planFile(project.dir));
  expect((await fsp.readdir(planDir)).filter((name) => !["nodes", "results", "chats", "plan.json"].includes(name))).toEqual(["PLAN.md"]);
  expect(await fsp.readFile(planFile(project.dir), "utf8")).toContain(
    "## 1 Datenquellen und Ingestion\n\n**Objective**\n\nNo objective.\n\n**Result: Fixed plan**\n\nConfluence und Git als Quellen.\n",
  );
});

test("AC-REQ-049-03: in a Markdown viewer 2.1 is a subsection of 2", async ({ page, project }) => {
  await openPlan(page);
  await exportNow(page);

  // Rendered with react-markdown, the declared Markdown renderer of the app (TechSpec 4.7).
  const html = renderToStaticMarkup(createElement(Markdown, null, await fsp.readFile(planFile(project.dir), "utf8")));
  const headings = [...html.matchAll(/<h([1-6])>(.*?)<\/h\1>/g)].map((match) => ({ depth: Number(match[1]), text: match[2] }));
  const retrieval = headings.findIndex((h) => h.text === "2 Retrieval");
  const chunking = headings.findIndex((h) => h.text === "2.1 Chunking");
  expect(chunking).toBeGreaterThan(retrieval);
  expect(headings[chunking]!.depth).toBe(headings[retrieval]!.depth + 1);
  // No heading between 2 and 2.1 closes the section of 2.
  expect(headings.slice(retrieval + 1, chunking).every((h) => h.depth > headings[retrieval]!.depth)).toBe(true);
});

test("DER-66-02: a PLAN.md changed by hand is replaced completely without asking; no other file changes and the plan stays writable", async ({
  page,
  project,
}) => {
  await openPlan(page);
  await exportNow(page);
  await fsp.appendFile(planFile(project.dir), "\nHandnotiz, die der nächste Export ersetzt.\n");
  const before = await checksums(path.join(project.dir, ".ramifold"));
  const dialogs: string[] = [];
  page.on("dialog", (dialog) => void dialogs.push(dialog.message()));

  await exportNow(page);

  expect(dialogs).toEqual([]);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await fsp.readFile(planFile(project.dir), "utf8")).not.toContain("Handnotiz");
  const after = await checksums(path.join(project.dir, ".ramifold"));
  const exportKey = path.join("plans", PLAN.planId, "PLAN.md");
  expect(after[exportKey]).not.toBe(before[exportKey]);
  delete after[exportKey];
  delete before[exportKey];
  expect(after).toEqual(before);
  await expect(exportedBanner(page)).toHaveCount(1);
  await expect(page.getByRole("banner").getByText("Read-only", { exact: true })).toHaveCount(0);
  await expect(exportButton(page)).not.toHaveAttribute("aria-disabled");
});

test("UI-003.read-only, DER-66-04: after a change from outside Export is aria-disabled and triggers nothing", async ({ page, project }) => {
  await openPlan(page);
  const nodeFile = path.join(project.dir, ".ramifold", "plans", PLAN.planId, "nodes", `${ID.n1}.json`);
  await fsp.writeFile(nodeFile, (await fsp.readFile(nodeFile, "utf8")).replace("Datenquellen", "Quellen"));
  // Opening a node compares the stamp and finds the change.
  await treeRow(page, "2 Retrieval, Concept").click();
  await expect(page.getByRole("banner").getByText("Read-only", { exact: true })).toBeVisible();
  const before = await checksums(project.dir);
  const writes = recordWrites(page);

  await expect(exportButton(page)).toHaveAttribute("aria-disabled", "true");
  await exportButton(page).focus();
  await expect(exportButton(page)).toBeFocused();
  await exportButton(page).click({ force: true });
  await page.keyboard.press("Enter");

  await page.waitForTimeout(300);
  expect(writes).toEqual([]);
  await expect(exportedBanner(page)).toHaveCount(0);
  expect(await checksums(project.dir)).toEqual(before);
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-003.read-only");
});

test.describe("server-down", () => {
  // The event stream of the stopped instance breaks off; the browser logs that as a console error.
  test.use({ expectedConsoleErrors: [/ERR_INCOMPLETE_CHUNKED_ENCODING/] });

  test("UI-003.server-down, DER-66-04: when Ramifold no longer runs Export is aria-disabled and triggers nothing", async ({ page, ramifold }) => {
    await openPlan(page);
    await expect(exportButton(page)).not.toHaveAttribute("aria-disabled");
    const writes = recordWrites(page);

    await loadFonts(page);
    await ramifold.stop();

    await expect(exportButton(page)).toHaveAttribute("aria-disabled", "true");
    await exportButton(page).click({ force: true });
    await page.waitForTimeout(300);
    expect(writes).toEqual([]);
    await expect(exportedBanner(page)).toHaveCount(0);
    await expectNoAxeViolations(page);
    await attachScreenshot(page, "UI-003.server-down");
  });
});

test.describe("export errors (task #149)", () => {
  // The browser logs the failed answers of the export as console errors.
  test.use({ expectedConsoleErrors: [/status of (500|409)/] });

  const MSG_002_NO_PERMISSION =
    "Your change was not saved. Cause: Ramifold has no permission to write to the project folder. Your input is still here; you can try again.";
  const bannerStrip = (page: Page) => page.locator(".banner-strip");
  const errorLog = (projectFolder: string) => fsp.readFile(path.join(projectFolder, ".ramifold", "local", "errors.log"), "utf8").catch(() => "");

  /** Makes every folder of the Ramifold area read-only; the returned function removes the write protection again. */
  async function protectArea(projectFolder: string): Promise<() => Promise<void>> {
    const root = path.join(projectFolder, ".ramifold");
    const entries = await fsp.readdir(root, { recursive: true, withFileTypes: true });
    const folders = [root, ...entries.filter((e) => e.isDirectory()).map((e) => path.join(e.parentPath, e.name))];
    for (const folder of folders) await fsp.chmod(folder, 0o555);
    return async () => {
      for (const folder of folders) await fsp.chmod(folder, 0o755);
    };
  }

  test("UI-003.error, AC-REQ-049-04, DER-66-03: Export into a read-only Ramifold area shows MSG-002 with its cause in the banner strip; the existing PLAN.md stays byte-identical", async ({
    page,
    project,
  }) => {
    await openPlan(page);
    await exportNow(page);
    await exportedBanner(page).getByRole("button", { name: "Dismiss" }).click();
    const before = await fsp.readFile(planFile(project.dir));
    const planDir = path.dirname(planFile(project.dir));
    const filesBefore = (await fsp.readdir(planDir)).sort();

    const unprotect = await protectArea(project.dir);
    try {
      const answer = page.waitForResponse((response) => response.url().endsWith("/export"));
      await exportButton(page).click();
      expect((await answer).status()).toBe(500);

      const banner = bannerStrip(page).getByRole("alert");
      await expect(banner).toHaveText(MSG_002_NO_PERMISSION);
      await expect(banner).toHaveAttribute("data-variant", "error");
      await expect(banner.locator("[data-icon]")).toHaveAttribute("data-icon", "error");
      // In the banner strip (TechSpec 2.19 "Aufbau", DER-353-02): before the heading of the node.
      await expect(heading(page)).toHaveText(PLAN.title);
      expect(await banner.evaluate((el) => Boolean(el.compareDocumentPosition(document.querySelector("h1")!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
      await expect(exportedBanner(page)).toHaveCount(0);
      expect(Buffer.compare(await fsp.readFile(planFile(project.dir)), before)).toBe(0);
      expect((await fsp.readdir(planDir)).sort()).toEqual(filesBefore);
      await expectNoAxeViolations(page);
      await attachScreenshot(page, "UI-003.error");
    } finally {
      await unprotect();
    }

    // Exporting again after the protection is removed is the retry: MSG-002 goes, MSG-010 comes.
    await exportNow(page);
    await expect(bannerStrip(page).getByRole("alert")).toHaveCount(0);
    await expect(exportedBanner(page)).toBeVisible();
  });

  test("UI-003.read-only, DER-66-03: Export after an unnoticed change from outside is rejected with 409 plan_read_only and MSG-005; PLAN.md stays byte-identical, no error log entry", async ({
    page,
    project,
  }) => {
    await openPlan(page);
    await exportNow(page);
    await exportedBanner(page).getByRole("button", { name: "Dismiss" }).click();
    const before = await fsp.readFile(planFile(project.dir));
    const nodeFile = path.join(project.dir, ".ramifold", "plans", PLAN.planId, "nodes", `${ID.n1}.json`);
    await fsp.writeFile(nodeFile, (await fsp.readFile(nodeFile, "utf8")).replace("Datenquellen", "Quellen"));

    const answer = page.waitForResponse((response) => response.url().endsWith("/export"));
    await exportButton(page).click();
    expect((await answer).status()).toBe(409);

    const banner = bannerStrip(page).getByRole("alert");
    await expect(banner).toContainText(`"${PLAN.title}" was changed outside Ramifold.`);
    await expect(banner).not.toContainText("Affected:");
    await expect(banner).not.toContainText("Your change was not saved.");
    await expect(page.getByRole("banner").getByText("Read-only", { exact: true })).toBeVisible();
    await expect(exportButton(page)).toHaveAttribute("aria-disabled", "true");
    await expect(exportedBanner(page)).toHaveCount(0);
    expect(Buffer.compare(await fsp.readFile(planFile(project.dir)), before)).toBe(0);
    expect(await errorLog(project.dir)).toBe("");
    await expectNoAxeViolations(page);
  });
});
