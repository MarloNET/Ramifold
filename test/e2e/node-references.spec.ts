import fsp from "node:fs/promises";
import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import { referenceMarker } from "../../src/shared/node-references";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, expectMessage, expectNoAxeViolations, nodeAction, ramifoldTest as test } from "./fixtures";

// References to other nodes in the chat (#534): `#1` in the message field, the link in the chat, a node changed in
// another window, and "Referenced nodes" in "Show context".

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RNP1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RN00",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RN10",
  n11: "01JDQ7Z8M3A6Y2W4X5V7T9RN11",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RN20",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RN21",
};
const AT = "2026-12-01T09:00:00.000Z";
const NODES = [
  { id: ID.root, parentId: null, title: "RAG", position: "a0" },
  { id: ID.n1, parentId: ID.root, title: "Datenquellen", position: "a0" },
  { id: ID.n11, parentId: ID.n1, title: "Wiki", position: "a0" },
  { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
  { id: ID.n21, parentId: ID.n2, title: "Chunking", position: "a0" },
];
const OUTDATED =
  "Your message was not sent. A node you refer to was moved or deleted in another window. The tree is up to date now. Check the references in your message and send it again.";

test.beforeEach(async ({ project }) => {
  await writeSeedArea(project.dir);
  await writeSeedPlan(project.dir, {
    planId: PLAN_ID,
    createdAt: AT,
    nodes: NODES,
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9RNV1", nodeId: ID.n1, status: "concept", content: "V1-MARKER", createdAt: AT }],
  });
  await fsp.mkdir(path.join(project.dir, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(path.join(project.dir, ".ramifold", "local", "consent.json"), JSON.stringify({ confirmedAt: AT, noticeVersion: 1 }));
});

const row = (page: Page, name: string) => page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name, exact: true });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const field = (page: Page) => page.getByRole("textbox", { name: "Message" });
const sendButton = (page: Page) => page.getByRole("button", { name: "Send", exact: true });
const chatMessages = (page: Page) => page.getByRole("log").locator(".chat-message");

/** Opens the plan and a node by its tree row. */
async function openNode(page: Page, name = "2.1 Chunking, No result yet") {
  await page.goto(`/plans/${PLAN_ID}`);
  await row(page, name).click();
  await expect(heading(page)).toHaveText(name.slice(0, name.lastIndexOf(",")));
}

/** Sends a message and waits for the end of the `n`th answer. */
async function send(page: Page, text: string, n = 1) {
  await field(page).fill(text);
  await sendButton(page).click();
  await expect(chatMessages(page)).toHaveCount(2 * n);
  await expect(page.getByText(/^AI request running/)).toHaveCount(0, { timeout: 15_000 });
}

/** Deletes or moves node 1 in a second window of the plan. */
async function changeInOtherWindow(page: Page, change: "deleted" | "moved") {
  const other = await page.context().newPage();
  await openNode(other, "1 Datenquellen, Concept");
  if (change === "deleted") {
    await (await nodeAction(other, "Delete node …")).click();
    await other.getByRole("alertdialog").getByRole("button", { name: "Delete permanently" }).click();
    await expect(row(other, "1 Retrieval, No result yet")).toBeVisible();
  } else {
    await (await nodeAction(other, "Move down")).click();
    await expect(row(other, "2 Datenquellen, Concept")).toBeVisible();
  }
  await other.close();
}

test.describe("sending", () => {
  test("sends #1 as a reference; the field shows the typed text until then", async ({ page }) => {
    await openNode(page);
    await field(page).fill("Passt das zu #1?");
    await expectMessage(field(page), "Passt das zu #1?");
    const request = page.waitForRequest((candidate) => candidate.url().endsWith("/chat/messages"));
    await sendButton(page).click();
    expect((await request).postDataJSON()).toEqual({ text: `Passt das zu ${referenceMarker("1", ID.n1)}?`, references: [ID.n1] });
    await expectMessage(field(page), "");
  });

  test("an unknown number stays text", async ({ page }) => {
    await openNode(page);
    const request = page.waitForRequest((candidate) => candidate.url().endsWith("/chat/messages"));
    await send(page, "Was ist mit #99?");
    expect((await request).postDataJSON()).toEqual({ text: "Was ist mit #99?", references: [] });
    await expect(chatMessages(page).first()).toContainText("Was ist mit #99?");
  });

  test("text typed while the message is being sent stays", async ({ page }) => {
    await openNode(page);
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/chat/messages", async (route) => {
      await released;
      await route.fallback();
    });
    await field(page).fill("Passt #1?");
    await sendButton(page).click();
    await field(page).fill("Passt #1? Und noch etwas");
    release();
    await expect(chatMessages(page).first()).toContainText("Passt");
    await expectMessage(field(page), "Passt #1? Und noch etwas");
  });
});

test.describe("changed in another window", () => {
  test.use({ expectedConsoleErrors: [/409 \(Conflict\)/] });

  for (const change of ["deleted", "moved"] as const) {
    test(`the node was ${change} in another window: nothing is sent, the text stays, banner and new tree`, async ({ page }) => {
      await openNode(page);
      await field(page).fill("Passt das zu #1?");
      await changeInOtherWindow(page, change);
      await sendButton(page).click();
      await expect(page.getByRole("alert")).toHaveText(OUTDATED);
      await expectMessage(field(page), change === "moved" ? "Passt das zu #2 Datenquellen?" : "Passt das zu #1 Datenquellen · deleted?");
      await expect(row(page, "1 Retrieval, No result yet")).toBeVisible();
      await expect(row(page, "2 Datenquellen, Concept")).toHaveCount(change === "deleted" ? 0 : 1);
      await expect(heading(page)).toHaveText("1.1 Chunking");
      await expect(page.getByText("No messages yet.")).toBeVisible();
    });
  }

  test("the banner goes with the next AI action", async ({ page }) => {
    await openNode(page);
    await field(page).fill("Passt das zu #1?");
    await changeInOtherWindow(page, "moved");
    await sendButton(page).click();
    await expect(page.getByRole("alert")).toHaveText(OUTDATED);
    await send(page, "Passt das zu #2?");
    await expect(page.getByRole("alert")).toHaveCount(0);
  });
});

test.describe("the link in the chat", () => {
  const link = (page: Page, name: string) => page.getByRole("link", { name, exact: true });

  test('the chat shows symbol, number and title; the link has the name "Concept, #1 Datenquellen"', async ({ page }) => {
    await openNode(page);
    await send(page, "Passt das zu #1?");
    const reference = link(page, "Concept, #1 Datenquellen");
    await expect(reference).toBeVisible();
    await expect(chatMessages(page).first()).toContainText(/Passt das zu .*#1 Datenquellen\?/);
    const color = (scope: Locator) => scope.locator(".tree-row__status").evaluate((element) => getComputedStyle(element).color);
    expect(await color(reference)).toBe(await color(row(page, "1 Datenquellen, Concept")));
    await expect(reference.locator('[data-icon="status-concept"]')).toHaveCount(1);
    await expectNoAxeViolations(page);
  });

  test("status, title and number in the link are today's", async ({ page }) => {
    await openNode(page);
    await send(page, "Passt das zu #1?");
    await link(page, "Concept, #1 Datenquellen").click();
    await expect(heading(page)).toHaveText("1 Datenquellen");
    await (await nodeAction(page, "Rename")).click();
    await page.getByRole("textbox", { name: "Title (required)" }).fill("Quellen");
    await page.getByRole("button", { name: "Save title" }).click();
    await expect(row(page, "1 Quellen, Concept")).toBeVisible();
    await (await nodeAction(page, "Move down")).click();
    await row(page, "1.1 Chunking, No result yet").click();
    // Another number and title are no change of the result (#537), another status is.
    await link(page, "Concept, #2 Quellen").click();
    await expect(heading(page)).toHaveText("2 Quellen");
    await page.getByRole("button", { name: "Edit result" }).click();
    await page.getByRole("button", { name: "Save as fixed plan" }).click();
    await expect(row(page, "2 Quellen, Fixed plan")).toBeVisible();
    await row(page, "1.1 Chunking, No result yet").click();
    await expect(link(page, "Fixed plan, #2 Quellen, changed since")).toBeVisible();
  });

  test("click and Enter open the node, also in a collapsed branch", async ({ page }) => {
    await openNode(page);
    await send(page, "Passt das zu #1.1?");
    for (const open of ["click", "Enter"]) {
      await row(page, "1 Datenquellen, Concept").focus();
      await page.keyboard.press("ArrowLeft");
      await expect(row(page, "1.1 Wiki, No result yet")).toHaveCount(0);
      const reference = link(page, "No result yet, #1.1 Wiki");
      if (open === "click") await reference.click();
      else await reference.press("Enter");
      await expect(heading(page)).toHaveText("1.1 Wiki");
      await expect(row(page, "1.1 Wiki, No result yet")).toBeVisible();
      await expect(row(page, "1.1 Wiki, No result yet")).toHaveAttribute("aria-selected", "true");
      await row(page, "2.1 Chunking, No result yet").click();
      await expect(heading(page)).toHaveText("2.1 Chunking");
    }
  });

  test("a link to the open node changes nothing", async ({ page }) => {
    await openNode(page);
    await send(page, "Hier in #2.1 geht es um Text.");
    const loads: string[] = [];
    page.on("request", (request) => loads.push(request.url()));
    await link(page, "No result yet, #2.1 Chunking").click();
    await expect(heading(page)).toHaveText("2.1 Chunking");
    await expect(chatMessages(page)).toHaveCount(2);
    expect(loads).toEqual([]);
  });

  /** Saves a concept of the open node. */
  async function saveConcept(page: Page, text: string) {
    await page.getByRole("button", { name: "Edit result" }).click();
    await page.getByRole("textbox", { name: "Result (Markdown)" }).fill(text);
    await page.getByRole("button", { name: "Save as concept" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }

  test("a changed node is marked, a new reference is not (#537)", async ({ page }) => {
    await openNode(page);
    await send(page, "Passt das zu #1?");
    await link(page, "Concept, #1 Datenquellen").click();
    await expect(heading(page)).toHaveText("1 Datenquellen");
    await saveConcept(page, "V2-MARKER");
    await row(page, "2.1 Chunking, No result yet").click();
    const changed = link(page, "Concept, #1 Datenquellen, changed since");
    await expect(changed).toBeVisible();
    await expectNoAxeViolations(page);
    await test.info().attach("changed-since.png", { body: await page.screenshot(), contentType: "image/png" });
    await changed.press("Enter");
    await expect(heading(page)).toHaveText("1 Datenquellen");
    await row(page, "2.1 Chunking, No result yet").click();
    await expect(changed).toBeVisible();
    await send(page, "Und jetzt zu #1?", 2);
    await expect(link(page, "Concept, #1 Datenquellen")).toHaveCount(1);
    await expect(changed).toHaveCount(1);
  });

  test("the first concept of a node counts as a change (#537)", async ({ page }) => {
    await openNode(page);
    await send(page, "Passt das zu #1.1?");
    await link(page, "No result yet, #1.1 Wiki").click();
    await expect(heading(page)).toHaveText("1.1 Wiki");
    await saveConcept(page, "Erstes Konzept");
    await row(page, "2.1 Chunking, No result yet").click();
    await expect(link(page, "Concept, #1.1 Wiki, changed since")).toBeVisible();
  });

  test("a deleted node is marked and opens nothing (#537)", async ({ page }) => {
    await openNode(page);
    await send(page, "Passt das zu #1?");
    await row(page, "1 Datenquellen, Concept").click();
    await (await nodeAction(page, "Delete node …")).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete permanently" }).click();
    await row(page, "1.1 Chunking, No result yet").click();
    await expect(chatMessages(page).first()).toContainText("Passt das zu #1 Datenquellen · deleted?");
    await expect(chatMessages(page).first().getByRole("link")).toHaveCount(0);
    await expectNoAxeViolations(page);
  });

  test.describe("deleted in another window", () => {
    test.use({ expectedConsoleErrors: [/404 \(Not Found\)/] });

    test("the node was deleted in another window: the click shows MSG-004", async ({ page }) => {
      await openNode(page);
      await send(page, "Passt das zu #1?");
      await changeInOtherWindow(page, "deleted");
      await link(page, "Concept, #1 Datenquellen").click();
      await expect(page.getByRole("alert")).toContainText("This node no longer exists. It was deleted in another window.");
      await expect(row(page, "1 Retrieval, No result yet")).toBeVisible();
    });
  });
});

test.describe("the focus after opening a node through a reference", () => {
  const TARGET = "3.40 Schritt 40, No result yet";
  const reference = (page: Page) => page.getByRole("link", { name: "No result yet, #3.40 Schritt 40", exact: true });

  test.beforeEach(async ({ project }) => {
    // Node 3 with 40 children: longer than the tree area.
    const n3 = "01JDQ7Z8M3A6Y2W4X5V7T9RN30";
    const steps = Array.from({ length: 40 }, (_, i) => ({ id: `01JDQ7Z8M3A6Y2W4X5V7T9R3${i + 10}`, parentId: n3, title: `Schritt ${i + 1}`, position: `a${10 + i}V` }));
    await writeSeedPlan(project.dir, { planId: PLAN_ID, createdAt: AT, nodes: [...NODES, { id: n3, parentId: ID.root, title: "Betrieb", position: "a2" }, ...steps] });
  });

  async function collapseNode3(page: Page) {
    await row(page, "3 Betrieb, No result yet").focus();
    await page.keyboard.press("ArrowLeft");
    await expect(row(page, TARGET)).toHaveCount(0);
  }

  async function expectFocusOnTarget(page: Page) {
    await expect(row(page, TARGET)).toBeFocused();
    await expect(row(page, TARGET)).toBeInViewport({ ratio: 1 });
  }

  for (const width of [1280, 1100]) {
    test(`${width} px: Enter and click move it to the row, scrolled into view, also in a collapsed branch`, async ({ page }) => {
      await openNode(page);
      await send(page, "Passt das zu #3.40?");
      await page.setViewportSize({ width, height: 800 });
      for (const open of ["Enter", "click"]) {
        await collapseNode3(page);
        if (open === "click") await reference(page).click();
        else await reference(page).press("Enter");
        await expect(heading(page)).toHaveText("3.40 Schritt 40");
        await expectFocusOnTarget(page);
        // The arrow keys go on from this row.
        await page.keyboard.press("ArrowUp");
        await expect(row(page, "3.39 Schritt 39, No result yet")).toBeFocused();
        await row(page, "2.1 Chunking, No result yet").click();
        await expect(heading(page)).toHaveText("2.1 Chunking");
      }
    });
  }

  test("the node is already open: the same, without loading it again", async ({ page }) => {
    await openNode(page, TARGET);
    await send(page, "Hier in #3.40 geht es um Betrieb.");
    const loads: string[] = [];
    page.on("request", (request) => loads.push(request.url()));
    for (const open of ["Enter", "click"]) {
      await collapseNode3(page);
      if (open === "click") await reference(page).click();
      else await reference(page).press("Enter");
      await expectFocusOnTarget(page);
    }
    expect(loads).toEqual([]);
  });

  test("below 1024 px the plan stays closed and the focus goes to Result of the opened node; with the plan open to the row", async ({ page }) => {
    const result = page.getByRole("button", { name: "Result, No result yet", exact: true });
    const showPlan = page.getByRole("button", { name: /^Show plan/ });
    await openNode(page);
    await send(page, "Passt das zu #3.40?");
    await page.setViewportSize({ width: 800, height: 800 });
    await reference(page).press("Enter");
    await expect(heading(page)).toHaveText("3.40 Schritt 40");
    await expect(result).toBeFocused();
    await expect(showPlan).toBeVisible();

    // Already open.
    await send(page, "Hier in #3.40 geht es um Betrieb.");
    await reference(page).press("Enter");
    await expect(result).toBeFocused();

    await showPlan.click();
    await row(page, "2.1 Chunking, No result yet").click();
    await reference(page).press("Enter");
    await expect(heading(page)).toHaveText("3.40 Schritt 40");
    await expectFocusOnTarget(page);
  });

  test("it moves once: a later answer in the opened node leaves it in the message field", async ({ page }) => {
    await openNode(page);
    await send(page, "Passt das zu #3.40?");
    await reference(page).press("Enter");
    await expectFocusOnTarget(page);
    await field(page).fill("Und jetzt?");
    await page.keyboard.press("Enter");
    await expect(chatMessages(page)).toHaveCount(2);
    await expect(page.getByText(/^AI request running/)).toHaveCount(0, { timeout: 15_000 });
    await expect(field(page)).toBeFocused();
  });
});

test("Show context lists referenced nodes only when they go with the next request", async ({ page }) => {
  const panel = page.getByRole("dialog", { name: "Context for 2.1 Chunking" });
  const area = panel.getByRole("region", { name: "Referenced nodes" });
  await openNode(page);
  await send(page, "Passt das zu #1?");
  await page.getByRole("button", { name: "Show context" }).click();
  await expect(panel.getByRole("region", { name: "Plan outline" })).toBeVisible();
  await expect(area).toHaveCount(0);
  await panel.locator(".modal-dialog__foot").getByRole("button", { name: "Close" }).click();

  // A concept of the ancestor changes the context of the node, so the next message starts a new session.
  await row(page, "2 Retrieval, No result yet").click();
  await expect(heading(page)).toHaveText("2 Retrieval");
  await page.getByRole("button", { name: "Edit result" }).click();
  await page.getByRole("textbox", { name: "Result (Markdown)" }).fill("Neues Konzept");
  await page.getByRole("button", { name: "Save as concept" }).click();
  await expect(row(page, "2 Retrieval, Concept")).toBeVisible();
  await row(page, "2.1 Chunking, No result yet").click();
  await expect(heading(page)).toHaveText("2.1 Chunking");
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.getByRole("button", { name: "Show context" }).click();
  await expect(area).toContainText("<result>V1-MARKER</result>");
  await expect(panel.getByRole("heading", { level: 3 })).toHaveText(["Plan outline", "Result of this node", "Referenced nodes", "Context"]);
  await expect(panel.getByText("Sent with the next AI request of this node.")).toHaveCount(3);
  await expectNoAxeViolations(page);

  // On a low window every area stays readable and is reached by keyboard.
  await panel.getByRole("region", { name: "Plan outline" }).focus();
  await page.keyboard.press("Tab");
  const ownResult = panel.getByRole("region", { name: "Result of this node" });
  await expect(ownResult).toBeFocused();
  await expect(ownResult).toBeInViewport({ ratio: 0.95 });
  for (const region of [area, panel.getByRole("region", { name: "Context for 2.1 Chunking" })]) {
    await page.keyboard.press("Tab");
    await expect(region).toBeFocused();
    await expect(region).toBeInViewport({ ratio: 0.95 });
    expect(await region.evaluate((element) => element.clientHeight)).toBeGreaterThanOrEqual(150);
  }
  await test.info().attach("referenced-nodes@600.png", { body: await page.screenshot(), contentType: "image/png" });
});
