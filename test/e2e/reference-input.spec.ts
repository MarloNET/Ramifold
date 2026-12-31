import fsp from "node:fs/promises";
import path from "node:path";
import type { Locator, Page } from "@playwright/test";
import { referenceMarker } from "../../src/shared/node-references";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, expectMessage, expectNoAxeViolations, nodeAction, ramifoldTest as test } from "./fixtures";

// References in the message field while writing (#536): a typed `#1` becomes a link to the node, and what "Send" sends.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RNP1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RN00",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RN10",
  n11: "01JDQ7Z8M3A6Y2W4X5V7T9RN11",
  n12: "01JDQ7Z8M3A6Y2W4X5V7T9RN12",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RN20",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RN21",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9RN30",
  n4: "01JDQ7Z8M3A6Y2W4X5V7T9RN40",
};
const OTHER_PLAN = { id: "01JDQ7Z8M3A6Y2W4X5V7T9RNP2", root: "01JDQ7Z8M3A6Y2W4X5V7T9RNB0", n1: "01JDQ7Z8M3A6Y2W4X5V7T9RNB1" };
const AT = "2026-12-01T09:00:00.000Z";
const ONE = referenceMarker("1", ID.n1);
const NODE_DELETED = "Your message was not sent. It refers to a deleted node. Remove the reference and send it again.";

type SeedNodes = Parameters<typeof writeSeedPlan>[1]["nodes"];

const writePlan = (dir: string, moreNodes: SeedNodes = []) =>
  writeSeedPlan(dir, {
    planId: PLAN_ID,
    createdAt: AT,
    nodes: [
      { id: ID.root, parentId: null, title: "RAG", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen", position: "a0" },
      { id: ID.n11, parentId: ID.n1, title: "Wiki", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", position: "a0" },
      { id: ID.n3, parentId: ID.root, title: "<b>*A*</b>", position: "a2" },
      ...moreNodes,
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RNV1", nodeId: ID.n1, status: "concept", content: "Konzept", createdAt: AT },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RNV3", nodeId: ID.n3, status: "fixed", content: "Fester Plan", createdAt: AT },
    ],
  });

test.beforeEach(async ({ project }) => {
  await writeSeedArea(project.dir);
  await writePlan(project.dir);
  await fsp.mkdir(path.join(project.dir, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(path.join(project.dir, ".ramifold", "local", "consent.json"), JSON.stringify({ confirmedAt: AT, noticeVersion: 1 }));
});

const row = (page: Page, name: string) => page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name, exact: true });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const field = (page: Page) => page.getByRole("textbox", { name: "Message" });
const link = (page: Page, name: string) => field(page).getByRole("link", { name, exact: true });
const sendButton = (page: Page) => page.getByRole("button", { name: "Send", exact: true });
const listbox = (page: Page) => page.getByRole("listbox", { name: "Nodes" });
const options = (page: Page) => listbox(page).getByRole("option");
const activeOption = (page: Page) => listbox(page).getByRole("option", { selected: true });
const noMatch = (page: Page) => page.locator(".reference-options").getByText("No matching node", { exact: true });
const announcement = (page: Page) => page.locator(".chat-composer").getByRole("status");
const chatMessages = (page: Page) => page.getByRole("log").locator(".chat-message");

/** Selects a node of the opened plan by its tree row. */
async function selectNode(page: Page, name: string) {
  await row(page, name).click();
  await expect(heading(page)).toHaveText(name.slice(0, name.lastIndexOf(",")));
}

async function openNode(page: Page) {
  await page.goto(`/plans/${PLAN_ID}`);
  await selectNode(page, "2.1 Chunking, No result yet");
}

/** The bodies of the messages the page sends. */
function recordSends(page: Page): unknown[] {
  const sends: unknown[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/chat/messages")) sends.push(request.postDataJSON());
  });
  return sends;
}

/** Waits for the end of the `n`th answer. */
async function answered(page: Page, n = 1) {
  await expect(chatMessages(page)).toHaveCount(2 * n);
  await expect(page.getByText(/^AI request running/)).toHaveCount(0, { timeout: 15_000 });
}

async function deleteNode(page: Page, name: string) {
  await selectNode(page, name);
  await (await nodeAction(page, "Delete node …")).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete permanently" }).click();
  await expect(row(page, name)).toHaveCount(0);
}

/** Puts what another program would copy into the clipboard. */
async function copyElsewhere(page: Page, text: string, html?: string) {
  await page.evaluate(
    ([text, html]) =>
      navigator.clipboard.write([
        new ClipboardItem({
          "text/plain": new Blob([text!], { type: "text/plain" }),
          ...(html !== undefined && { "text/html": new Blob([html], { type: "text/html" }) }),
        }),
      ]),
    [text, html],
  );
}

test("a typed number and a space become a link with symbol, number and title", async ({ page }) => {
  const sends = recordSends(page);
  await openNode(page);
  await field(page).pressSequentially("Passt #1 ");
  await expect(link(page, "Concept, #1 Datenquellen")).toBeVisible();
  await expect(link(page, "Concept, #1 Datenquellen").locator('[data-icon="status-concept"]')).toHaveCount(1);
  await field(page).pressSequentially("gut");
  await expectMessage(field(page), "Passt #1 Datenquellen gut");
  await expectNoAxeViolations(page);
  await test.info().attach("link-in-field.png", { body: await page.screenshot(), contentType: "image/png" });
  await field(page).press("Enter");
  await expect(chatMessages(page).first()).toContainText("Passt");
  expect(sends).toEqual([{ text: `Passt ${ONE} gut`, references: [ID.n1] }]);
  await expectMessage(field(page), "");
});

test("a typed number with punctuation goes along when sent at once", async ({ page }) => {
  const sends = recordSends(page);
  await openNode(page);
  // Behind `#1.` the list would still offer 1.1, so the dot stands behind a node without children.
  for (const [i, text] of ["#1?", "#3."].entries()) {
    await field(page).pressSequentially(text);
    await field(page).press("Enter");
    await answered(page, i + 1);
  }
  expect(sends).toEqual([
    { text: `${ONE}?`, references: [ID.n1] },
    { text: `${referenceMarker("3", ID.n3)}.`, references: [ID.n3] },
  ]);
});

test("a number without a node stays text", async ({ page }) => {
  const sends = recordSends(page);
  await openNode(page);
  await field(page).pressSequentially("Issue #99 offen");
  await field(page).press("Enter");
  await expect(chatMessages(page).first()).toContainText("Issue #99 offen");
  expect(sends).toEqual([{ text: "Issue #99 offen", references: [] }]);
});

test("the title of a node is shown as it is written", async ({ page }) => {
  await openNode(page);
  await field(page).pressSequentially("Siehe #3 ");
  await expect(link(page, "Fixed plan, #3 <b>*A*</b>")).toBeVisible();
  await expectMessage(field(page), "Siehe #3 <b>*A*</b> ");
});

test("Shift+Enter adds a line; blank lines and spaces are sent unchanged", async ({ page }) => {
  const sends = recordSends(page);
  await openNode(page);
  await field(page).pressSequentially("  Zu #1");
  await field(page).press("Shift+Enter");
  await expect(link(page, "Concept, #1 Datenquellen")).toBeVisible();
  await field(page).press("Shift+Enter");
  await field(page).pressSequentially("a  b ");
  await expectMessage(field(page), "  Zu #1 Datenquellen\n\na  b ");
  await field(page).press("Enter");
  await expect(chatMessages(page).first()).toContainText("Zu");
  expect(sends).toEqual([{ text: `  Zu ${ONE}\n\na  b `, references: [ID.n1] }]);
});

test("the draft with its links is there after another node", async ({ page }) => {
  await openNode(page);
  await field(page).pressSequentially("Passt #1 gut");
  await selectNode(page, "2 Retrieval, No result yet");
  await expectMessage(field(page), "");
  await selectNode(page, "2.1 Chunking, No result yet");
  await expectMessage(field(page), "Passt #1 Datenquellen gut");
  await expect(link(page, "Concept, #1 Datenquellen")).toBeVisible();
});

test("the link follows its node: moved, renamed, deleted in this window", async ({ page }) => {
  await openNode(page);
  await field(page).pressSequentially("Passt #1 gut");

  await selectNode(page, "1 Datenquellen, Concept");
  await (await nodeAction(page, "Move down")).click();
  await expect(row(page, "2 Datenquellen, Concept")).toBeVisible();
  await selectNode(page, "1.1 Chunking, No result yet");
  await expect(link(page, "Concept, #2 Datenquellen")).toBeVisible();

  await selectNode(page, "2 Datenquellen, Concept");
  await (await nodeAction(page, "Rename")).click();
  await page.getByRole("textbox", { name: "Title (required)" }).fill("Quellen");
  await page.getByRole("button", { name: "Save title" }).click();
  await expect(row(page, "2 Quellen, Concept")).toBeVisible();
  await selectNode(page, "1.1 Chunking, No result yet");
  await expect(link(page, "Concept, #2 Quellen")).toBeVisible();

  await deleteNode(page, "2 Quellen, Concept");
  await selectNode(page, "1.1 Chunking, No result yet");
  // Number and title are those the link was made with.
  await expect(link(page, "Deleted, #1 Datenquellen")).toBeVisible();
  await expectMessage(field(page), "Passt #1 Datenquellen · deleted gut");
  await expect(field(page).locator(".icon")).toHaveCount(0);
  await expectNoAxeViolations(page);
});

test("a deleted node blocks sending until the link is removed", async ({ page }) => {
  const sends = recordSends(page);
  await openNode(page);
  await field(page).pressSequentially("Passt gut zu #1 ");
  await deleteNode(page, "1 Datenquellen, Concept");
  await selectNode(page, "1.1 Chunking, No result yet");
  await sendButton(page).click();
  await expect(page.getByRole("alert")).toHaveText(NODE_DELETED);
  await expectMessage(field(page), "Passt gut zu #1 Datenquellen · deleted ");
  expect(sends).toEqual([]);

  await field(page).press("Control+End");
  await field(page).press("Backspace");
  await field(page).press("Backspace");
  await expectMessage(field(page), "Passt gut zu ");
  await field(page).press("Enter");
  await expect(chatMessages(page).first()).toContainText("Passt gut zu");
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(sends).toEqual([{ text: "Passt gut zu ", references: [] }]);
});

test.describe("a request that does not end", () => {
  test.use({ ramifoldEnv: { RAMIFOLD_FAKE_SCENARIO: "hang" } });

  test("while an AI request runs, Send keeps text and link", async ({ page }) => {
    const sends = recordSends(page);
    await openNode(page);
    const suggest = page.getByRole("button", { name: "Suggest sub-items" });
    await suggest.click();
    // Not "Send": with an empty field it is disabled anyway.
    await expect(suggest).toHaveAttribute("aria-disabled", "true");
    await field(page).pressSequentially("Passt #1?");
    await field(page).press("Enter");
    await expect(page.getByRole("alert")).toHaveText("AI request running in 2.1 Chunking. Your message was not sent.");
    await expectMessage(field(page), "Passt #1 Datenquellen?");
    expect(sends).toEqual([]);
  });
});

test("changing the node before the 202 arrives empties the draft", async ({ page }) => {
  await openNode(page);
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/chat/messages", async (route) => {
    const response = await route.fetch();
    await released;
    await route.fulfill({ response });
  });
  await field(page).pressSequentially("Passt #1 gut");
  await field(page).press("Enter");
  await selectNode(page, "2 Retrieval, No result yet");
  await selectNode(page, "2.1 Chunking, No result yet");
  await expectMessage(field(page), "Passt #1 Datenquellen gut");
  await field(page).focus();
  release();
  await expectMessage(field(page), "");
  await expect(field(page)).toBeFocused();
});

test("the link is removed with Backspace and Delete, a click only selects it", async ({ page }) => {
  await openNode(page);
  const reference = link(page, "Concept, #1 Datenquellen");
  await field(page).pressSequentially("#1 ");
  await expect(reference).toBeVisible();
  await field(page).press("Backspace");
  await field(page).press("Backspace");
  await expectMessage(field(page), "");

  await field(page).pressSequentially("#1 ");
  await field(page).press("Home");
  await field(page).press("Delete");
  await expectMessage(field(page), " ");

  await field(page).fill("");
  await field(page).pressSequentially("a #1 b");
  await reference.click();
  await expect(field(page).locator(".ProseMirror-selectednode")).toHaveCount(1);
  await expect(field(page)).toBeFocused();
  await expect(heading(page)).toHaveText("2.1 Chunking");
  await field(page).press("Delete");
  await expectMessage(field(page), "a  b");
});

test("the colors in the field are those of the tree", async ({ page }) => {
  await openNode(page);
  await field(page).pressSequentially("#1.1 #1 #3 ");
  const color = (scope: Locator) => scope.locator(".tree-row__status").evaluate((element) => getComputedStyle(element).color);
  for (const [name, treeRow] of [
    ["No result yet, #1.1 Wiki", "1.1 Wiki, No result yet"],
    ["Concept, #1 Datenquellen", "1 Datenquellen, Concept"],
    ["Fixed plan, #3 <b>*A*</b>", "3 <b>*A*</b>, Fixed plan"],
  ] as const) {
    expect(await color(link(page, name))).toBe(await color(row(page, treeRow)));
  }

  await field(page).pressSequentially("#");
  for (const [name, icon, treeRow] of [
    ["#1.1 Wiki", "status-none", "1.1 Wiki, No result yet"],
    ["#1 Datenquellen", "status-concept", "1 Datenquellen, Concept"],
    ["#3 <b>*A*</b>", "status-fixed", "3 <b>*A*</b>, Fixed plan"],
  ] as const) {
    const option = listbox(page).getByRole("option", { name, exact: true });
    await expect(option.locator(`[data-icon="${icon}"]`)).toBeVisible();
    expect(await color(option)).toBe(await color(row(page, treeRow)));
  }
});

test("a non-breaking space after a number counts as a space", async ({ page }) => {
  await openNode(page);
  await field(page).pressSequentially("#1\u00a0");
  await expect(link(page, "Concept, #1 Datenquellen")).toBeVisible();
  await expect(page.locator(".reference-options")).toHaveCount(0);
  await expectMessage(field(page), "#1 Datenquellen\u00a0");
});

test("# opens the nodes at the cursor, Enter picks and does not send", async ({ page }) => {
  const sends = recordSends(page);
  await openNode(page);
  await field(page).pressSequentially("Passt das zu #");
  await expect(options(page)).toHaveText(["#1 Datenquellen", "#1.1 Wiki", "#2 Retrieval", "#2.1 Chunking", "#3 <b>*A*</b>"]);
  const list = (await listbox(page).boundingBox())!;
  const line = (await field(page).locator("p").boundingBox())!;
  // Above the line and right of its text.
  expect(list.y + list.height).toBeLessThanOrEqual(line.y + 1);
  expect(list.y + list.height).toBeGreaterThan(line.y - 20);
  expect(list.x).toBeGreaterThan(line.x + 50);

  await field(page).pressSequentially("Daten");
  await expect(options(page)).toHaveText(["#1 Datenquellen"]);
  await field(page).press("Enter");
  await expect(listbox(page)).toHaveCount(0);
  await expect(link(page, "Concept, #1 Datenquellen")).toBeVisible();
  // The cursor is right behind the link.
  await field(page).pressSequentially("?");
  await expectMessage(field(page), "Passt das zu #1 Datenquellen?");
  expect(sends).toEqual([]);
  await field(page).press("Enter");
  await expect(chatMessages(page).first()).toContainText("Passt das zu");
  expect(sends).toEqual([{ text: `Passt das zu ${ONE}?`, references: [ID.n1] }]);
});

test("arrow keys and mouse pick; the last entry is followed by the first", async ({ page }) => {
  await openNode(page);
  await field(page).pressSequentially("#");
  await expect(activeOption(page)).toHaveText("#1 Datenquellen");
  await field(page).press("ArrowUp");
  await expect(activeOption(page)).toHaveText("#3 <b>*A*</b>");
  await field(page).press("ArrowDown");
  await expect(activeOption(page)).toHaveText("#1 Datenquellen");
  await field(page).press("ArrowDown");
  await field(page).press("Enter");
  await expectMessage(field(page), "#1.1 Wiki");

  await field(page).pressSequentially(" #");
  await options(page).filter({ hasText: "Retrieval" }).click();
  await expect(listbox(page)).toHaveCount(0);
  await expect(field(page)).toBeFocused();
  await field(page).pressSequentially("!");
  await expectMessage(field(page), "#1.1 Wiki #2 Retrieval!");
});

test("a number match comes before a title match", async ({ page, project }) => {
  await writePlan(project.dir, [{ id: ID.n12, parentId: ID.n1, title: "Phase 2", position: "a1" }]);
  await openNode(page);
  await field(page).pressSequentially("#2");
  await expect(options(page)).toHaveText(["#2 Retrieval", "#2.1 Chunking", "#1.2 Phase 2"]);
  await expect(activeOption(page)).toHaveText("#2 Retrieval");
});

test("#12 without node 12 is sent as text although a title contains 12", async ({ page, project }) => {
  await writePlan(project.dir, [{ id: ID.n4, parentId: ID.root, title: "Phase 12", position: "a3" }]);
  const sends = recordSends(page);
  await openNode(page);
  await field(page).pressSequentially("#12");
  await expect(options(page)).toHaveText(["#4 Phase 12"]);
  await expect(activeOption(page)).toHaveCount(0);
  await field(page).press("Enter");
  await answered(page);
  await expect(listbox(page)).toHaveCount(0);
  expect(sends).toEqual([{ text: "#12", references: [] }]);

  await field(page).pressSequentially("#12");
  await field(page).press("ArrowDown");
  await expect(activeOption(page)).toHaveText("#4 Phase 12");
  await field(page).press("Enter");
  await expectMessage(field(page), "#4 Phase 12");
  expect(sends).toHaveLength(1);
});

test("#2. with 2.1: the first Enter makes the link, the second sends it", async ({ page }) => {
  const sends = recordSends(page);
  await openNode(page);
  await field(page).pressSequentially("#2.");
  await expect(options(page)).toHaveText(["#2 Retrieval", "#2.1 Chunking"]);
  await field(page).press("Enter");
  await expectMessage(field(page), "#2 Retrieval.");
  expect(sends).toEqual([]);
  await field(page).press("Enter");
  await expect(chatMessages(page).first()).toContainText("Retrieval");
  expect(sends).toEqual([{ text: `${referenceMarker("2", ID.n2)}.`, references: [ID.n2] }]);
});

test("Escape keeps plain text, also after another node; a later #1 is a link", async ({ page }) => {
  const sends = recordSends(page);
  await openNode(page);
  // Escape with an open list reaches nothing behind the field, without one it does.
  await page.evaluate(() => document.addEventListener("keydown", (event) => event.key === "Escape" && document.body.setAttribute("data-escape", "")));
  await field(page).pressSequentially("Issue #1");
  await expect(listbox(page)).toBeVisible();
  await field(page).press("Escape");
  await expect(listbox(page)).toHaveCount(0);
  await expect(page.locator("body[data-escape]")).toHaveCount(0);
  await field(page).press("Escape");
  await expect(page.locator("body[data-escape]")).toHaveCount(1);
  await expect(field(page)).toBeFocused();
  await field(page).pressSequentially(" und ");
  await expectMessage(field(page), "Issue #1 und ");
  await selectNode(page, "2 Retrieval, No result yet");
  await selectNode(page, "2.1 Chunking, No result yet");
  await expectMessage(field(page), "Issue #1 und ");
  await field(page).press("Control+End");
  await field(page).pressSequentially("#1");
  await expect(listbox(page)).toBeVisible();
  await field(page).press("Enter");
  await field(page).press("Enter");
  await expect(chatMessages(page).first()).toContainText("Issue #1 und");
  expect(sends).toEqual([{ text: `Issue #1 und ${ONE}`, references: [ID.n1] }]);
});

test("no match is shown, writing goes on, Enter sends", async ({ page }) => {
  const sends = recordSends(page);
  await openNode(page);
  await field(page).pressSequentially("#xyz");
  await expect(noMatch(page)).toBeVisible();
  await field(page).press("Enter");
  await expect(noMatch(page)).toHaveCount(0);
  await answered(page);
  await field(page).pressSequentially("#xyz");
  await expect(noMatch(page)).toBeVisible();
  await field(page).pressSequentially(" weiter");
  await expect(noMatch(page)).toHaveCount(0);
  await field(page).press("Enter");
  await answered(page, 2);
  expect(sends).toEqual([
    { text: "#xyz", references: [] },
    { text: "#xyz weiter", references: [] },
  ]);
});

test("a heading is no search", async ({ page }) => {
  const sends = recordSends(page);
  await openNode(page);
  await field(page).pressSequentially("#");
  await expect(listbox(page)).toBeVisible();
  await field(page).pressSequentially(" Titel");
  await expect(listbox(page)).toHaveCount(0);
  await field(page).press("Enter");
  await expect(chatMessages(page).first()).toContainText("Titel");
  expect(sends).toEqual([{ text: "# Titel", references: [] }]);
});

test("Shift+Enter adds a line and closes the list", async ({ page }) => {
  await openNode(page);
  await field(page).pressSequentially("#Daten");
  await expect(listbox(page)).toBeVisible();
  await field(page).press("Shift+Enter");
  await expect(listbox(page)).toHaveCount(0);
  await expectMessage(field(page), "#Daten\n");
});

test("Tab closes the list and moves on; leaving the field closes it", async ({ page }) => {
  await openNode(page);
  await field(page).pressSequentially("#");
  await expect(listbox(page)).toBeVisible();
  await field(page).press("Tab");
  await expect(listbox(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Suggest sub-items" })).toBeFocused();
  await expectMessage(field(page), "#");

  await field(page).focus();
  await expect(listbox(page)).toHaveCount(0);
  await field(page).pressSequentially("1");
  await expect(listbox(page)).toBeVisible();
  await heading(page).click();
  await expect(listbox(page)).toHaveCount(0);
  await expectMessage(field(page), "#1");
});

for (const width of [1440, 800]) {
  test(`the list stays inside the window at ${width} px`, async ({ page, project }) => {
    await writePlan(
      project.dir,
      Array.from({ length: 40 }, (_, i) => {
        const two = String(i).padStart(2, "0");
        return { id: `01JDQ7Z8M3A6Y2W4X5V7T9RM${two}`, parentId: ID.root, title: `Ein langer Titel für den Knoten ${"mit Text ".repeat(6)}${two}`, position: `b${two}` };
      }),
    );
    await openNode(page);
    await page.setViewportSize({ width, height: 800 });
    const inside = async () => {
      const box = (await page.locator(".reference-options").boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(800);
    };
    await field(page).pressSequentially("#");
    await expect(options(page)).toHaveCount(45);
    await inside();
    // The last entry is scrolled into view.
    await field(page).press("ArrowUp");
    await expect(activeOption(page)).toContainText("39");
    await expect(activeOption(page)).toBeInViewport({ ratio: 1 });
    await expectNoAxeViolations(page);
    await test.info().attach(`list-${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
    await field(page).press("Escape");

    // At the right end of a line.
    const right = await field(page).evaluate((element) => element.getBoundingClientRect().right - parseFloat(getComputedStyle(element).paddingRight));
    await field(page).pressSequentially(" ");
    const cursor = () => page.evaluate(() => getSelection()!.getRangeAt(0).getBoundingClientRect().right);
    while ((await cursor()) < right - 40) await field(page).pressSequentially("x");
    await field(page).pressSequentially(" #");
    await expect(listbox(page)).toBeVisible();
    await inside();
    await test.info().attach(`list-right-${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
  });
}

test("names, active entry, announcements and axe", async ({ page }) => {
  await openNode(page);
  await expect(announcement(page)).toHaveAttribute("aria-atomic", "false");
  await expect(field(page)).not.toHaveAttribute("aria-activedescendant");
  await field(page).pressSequentially("#");
  await expect(activeOption(page)).toHaveAttribute("aria-description", "Concept");
  await expect(field(page)).toHaveAttribute("aria-controls", (await listbox(page).getAttribute("id"))!);
  for (const name of ["#1 Datenquellen", "#1.1 Wiki"]) {
    await expect(activeOption(page)).toHaveText(name);
    await expect(field(page)).toHaveAttribute("aria-activedescendant", (await activeOption(page).getAttribute("id"))!);
    await field(page).press("ArrowDown");
  }
  await expectNoAxeViolations(page);

  await field(page).pressSequentially("xyz");
  await expect(announcement(page)).toHaveText("No matching node");
  await expect(field(page)).not.toHaveAttribute("aria-activedescendant");
  await expectNoAxeViolations(page);
  for (let i = 0; i < 3; i++) await field(page).press("Backspace");
  await expect(announcement(page)).toHaveText("");

  await field(page).press("Enter");
  await expect(announcement(page)).toHaveText("Reference Concept, #1 Datenquellen added");
  await expect(field(page)).not.toHaveAttribute("aria-controls");
  await field(page).press("ArrowLeft");
  await expect(announcement(page)).toHaveText("Reference Concept, #1 Datenquellen selected. Delete removes it.");
  await field(page).press("Delete");
  await expect(announcement(page)).toHaveText("Reference Concept, #1 Datenquellen removed");

  await field(page).pressSequentially("#1 ");
  await deleteNode(page, "1 Datenquellen, Concept");
  await selectNode(page, "1.1 Chunking, No result yet");
  await field(page).press("Home");
  await field(page).press("ArrowRight");
  await expect(announcement(page)).toHaveText("Reference Deleted, #1 Datenquellen selected. Delete removes it.");
  await field(page).press("Delete");
  await expect(announcement(page)).toHaveText("Reference Deleted, #1 Datenquellen removed");
});

test("Shift+Enter replaces the whole selected text with a line break", async ({ page }) => {
  await openNode(page);
  await field(page).pressSequentially("a #1 b");
  await field(page).press("Control+a");
  await field(page).press("Shift+Enter");
  await expectMessage(field(page), "\n");
  await field(page).pressSequentially("c");
  await expectMessage(field(page), "\nc");
});

test("a double click selects the link, not the space before it", async ({ page }) => {
  await openNode(page);
  await field(page).pressSequentially("a #1 b");
  await link(page, "Concept, #1 Datenquellen").dblclick();
  await expect(field(page).locator(".ProseMirror-selectednode")).toHaveCount(1);
  await field(page).press("Backspace");
  await expectMessage(field(page), "a  b");
});

test.describe("clipboard", () => {
  test.beforeEach(({ context }) => context.grantPermissions(["clipboard-read", "clipboard-write"]));

  test("copy and cut keep links and rejected places, also into the chat of another node", async ({ page }) => {
    const sends = recordSends(page);
    await openNode(page);
    await field(page).pressSequentially("a  #1 b #2");
    await field(page).press("Escape");
    await field(page).press("Shift+Enter");
    await field(page).press("Shift+Enter");
    await field(page).pressSequentially("c");
    const text = "a  #1 Datenquellen b #2\n\nc";
    await field(page).press("Control+a");
    await field(page).press("Control+c");
    await field(page).press("Control+End");
    await field(page).press("Control+v");
    await expectMessage(field(page), text + text);
    await field(page).press("Control+a");
    await field(page).press("Control+v");
    await expectMessage(field(page), text);
    await field(page).press("Control+a");
    await field(page).press("Control+x");
    await expectMessage(field(page), "");

    await selectNode(page, "2 Retrieval, No result yet");
    await field(page).press("Control+v");
    await expectMessage(field(page), text);
    await expect(link(page, "Concept, #1 Datenquellen")).toBeVisible();
    await expect(listbox(page)).toHaveCount(0);
    await field(page).press("Enter");
    await answered(page);
    expect(sends).toEqual([{ text: `a  ${ONE} b #2\n\nc`, references: [ID.n1] }]);
  });

  test("a selected link alone is copied and pasted", async ({ page }) => {
    await openNode(page);
    await field(page).pressSequentially("a #1");
    await field(page).press("Enter");
    await field(page).press("ArrowLeft");
    await field(page).press("Control+c");
    await field(page).press("Control+End");
    await field(page).press("Control+v");
    await field(page).pressSequentially("!");
    await expectMessage(field(page), "a #1 Datenquellen#1 Datenquellen!");
    await expect(link(page, "Concept, #1 Datenquellen")).toHaveCount(2);
  });

  test("other programs get readable text", async ({ page }) => {
    await openNode(page);
    await field(page).pressSequentially("x #1 y");
    await field(page).press("Shift+Enter");
    await field(page).pressSequentially("z");
    await field(page).press("Control+a");
    await field(page).press("Control+c");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("x #1 Datenquellen y\nz");

    // The formatted content has the number of today, too.
    await selectNode(page, "1 Datenquellen, Concept");
    await (await nodeAction(page, "Move down")).click();
    await selectNode(page, "1.1 Chunking, No result yet");
    await field(page).press("Control+a");
    await field(page).press("Control+c");
    const lines = await page.evaluate(async () => {
      const [item] = await navigator.clipboard.read();
      const html = await (await item!.getType("text/html")).text();
      return [...new DOMParser().parseFromString(html, "text/html").querySelectorAll("p")].map((line) => line.textContent);
    });
    expect(lines).toEqual(["x #2 Datenquellen y", "z"]);
  });

  test("a link to a deleted node, or into another plan, is pasted as plain text", async ({ page, project }) => {
    await writeSeedPlan(project.dir, {
      planId: OTHER_PLAN.id,
      createdAt: AT,
      nodes: [
        { id: OTHER_PLAN.root, parentId: null, title: "Anderes", position: "a0" },
        { id: OTHER_PLAN.n1, parentId: OTHER_PLAN.root, title: "Fremd", position: "a0" },
      ],
    });
    const sends = recordSends(page);
    await openNode(page);
    await field(page).pressSequentially("Zu #1 ja");
    await field(page).press("Control+a");
    await field(page).press("Control+c");
    await deleteNode(page, "1 Datenquellen, Concept");
    // Now "Retrieval" is number 1.
    await selectNode(page, "1 Retrieval, No result yet");
    await field(page).press("Control+v");
    await expectMessage(field(page), "Zu #1 Datenquellen ja");
    await expect(field(page).getByRole("link")).toHaveCount(0);
    await field(page).press("Enter");
    await answered(page);

    await page.goto(`/plans/${OTHER_PLAN.id}`);
    await selectNode(page, "1 Fremd, No result yet");
    await field(page).press("Control+v");
    await expectMessage(field(page), "Zu #1 Datenquellen ja");
    await field(page).press("Enter");
    await answered(page);
    const plain = { text: "Zu #1 Datenquellen ja", references: [] };
    expect(sends).toEqual([plain, plain]);
  });

  test("pasted text with #1 becomes a link at once; one undo makes it text", async ({ page }) => {
    const sends = recordSends(page);
    await openNode(page);
    // Only pasted numbers change, not one that already stands there.
    await field(page).pressSequentially("#2");
    await field(page).press("Tab");
    await field(page).focus();
    await field(page).press("Control+End");
    await copyElsewhere(page, " a #1, `#1`\n\n  #99");
    await field(page).press("Control+v");
    await expectMessage(field(page), "#2 a #1 Datenquellen, `#1`\n\n  #99");
    await expect(listbox(page)).toHaveCount(0);
    await field(page).press("Control+z");
    await expectMessage(field(page), "#2 a #1, `#1`\n\n  #99");
    await field(page).press("Enter");
    await answered(page);
    expect(sends).toEqual([{ text: `${referenceMarker("2", ID.n2)} a #1, \`#1\`\n\n  #99`, references: [ID.n2] }]);
  });

  test("foreign HTML comes in as plain text with its lines", async ({ page }) => {
    await openNode(page);
    await copyElsewhere(page, "eins  <b>\n\nzwei #1", '<ul style="color: red"><li><b>eins</b></li><li><img src="x">zwei</li></ul>');
    await field(page).press("Control+v");
    await expectMessage(field(page), "eins  <b>\n\nzwei #1 Datenquellen");
    await expect(field(page).locator("b, li")).toHaveCount(0);
  });

  test("nothing is pasted or dropped during a composition", async ({ page }) => {
    await openNode(page);
    await field(page).focus();
    const ime = await page.context().newCDPSession(page);
    await ime.send("Input.imeSetComposition", { text: "に", selectionStart: 1, selectionEnd: 1 });
    const prevented = await field(page).evaluate((element) => {
      const data = new DataTransfer();
      data.setData("text/html", '<span data-node-ref="evil">x</span>');
      return [
        new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
        new DragEvent("drop", { dataTransfer: data, bubbles: true, cancelable: true }),
      ].map((event) => !element.dispatchEvent(event));
    });
    expect(prevented).toEqual([true, true]);
    await expectMessage(field(page), "に");
    await expect(field(page).getByRole("link")).toHaveCount(0);
  });

  test("pasting a picture keeps the selected text", async ({ page }) => {
    await openNode(page);
    await field(page).pressSequentially("bleibt");
    await field(page).press("Control+a");
    await field(page).evaluate((element) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/html", '<img src="x">');
      element.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
    });
    await expectMessage(field(page), "bleibt");
  });
});

test("dropped foreign content comes in as plain text at the mouse", async ({ page }) => {
  await openNode(page);
  await field(page).pressSequentially(" Ende");
  const drop = (text: string, html: string) =>
    field(page).evaluate(
      (element, [text, html]) => {
        const dataTransfer = new DataTransfer();
        dataTransfer.setData("text/plain", text!);
        if (html) dataTransfer.setData("text/html", html);
        const { left, top } = element.querySelector("p")!.getBoundingClientRect();
        element.dispatchEvent(new DragEvent("drop", { dataTransfer, clientX: left + 1, clientY: top + 5, bubbles: true, cancelable: true }));
      },
      [text, html],
    );
  await drop("eins  x\n\nzwei #1", '<div style="color: red">eins  x<br><br>zwei #1</div>');
  await expectMessage(field(page), "eins  x\n\nzwei #1 Datenquellen Ende");
  await expect(field(page)).toBeFocused();
  // The same without HTML.
  await drop("#2 ", "");
  await expectMessage(field(page), "#2 Retrieval eins  x\n\nzwei #1 Datenquellen Ende");
});

test("undo and redo of a link; the undone text is sent without a reference", async ({ page }) => {
  const sends = recordSends(page);
  await openNode(page);
  await field(page).pressSequentially("x #1 ");
  await expectMessage(field(page), "x #1 Datenquellen ");
  await field(page).press("Control+z");
  await expectMessage(field(page), "x #1 ");
  await field(page).press("Control+Shift+z");
  await expectMessage(field(page), "x #1 Datenquellen ");
  await field(page).press("Control+z");
  await expectMessage(field(page), "x #1 ");
  await expect(listbox(page)).toHaveCount(0);
  await field(page).press("Enter");
  await answered(page);
  expect(sends).toEqual([{ text: "x #1 ", references: [] }]);
});

test("simulated Japanese input", async ({ page, project }) => {
  await writePlan(project.dir, [{ id: ID.n4, parentId: ID.root, title: "日本語", position: "a3" }]);
  const sends = recordSends(page);
  await openNode(page);
  await field(page).focus();
  const ime = await page.context().newCDPSession(page);
  const compose = (text: string) => ime.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length });
  const commit = (text: string) => ime.send("Input.insertText", { text });
  // The input method marks its keys with keyCode 229, also the Enter that confirms.
  const imeKey = (key: string) => field(page).dispatchEvent("keydown", { key, keyCode: 229, isComposing: true, bubbles: true, cancelable: true });

  await field(page).pressSequentially("#1 ");
  await compose("に");
  await compose("にほん");
  await imeKey("Enter");
  await compose("日本");
  await commit("日本");
  await expectMessage(field(page), "#1 Datenquellen 日本");

  // Full-width characters, and a search by a Japanese title.
  await field(page).press("Shift+Enter");
  await compose("＃");
  await expect(activeOption(page)).toHaveText("#1 Datenquellen");
  for (const key of ["ArrowDown", "Escape", "Enter"]) {
    await imeKey(key);
    await expect(activeOption(page)).toHaveText("#1 Datenquellen");
  }
  expect(sends).toEqual([]);
  await compose("＃日本");
  // Mozc selects the text it converts, which closes the list; the commit then changes only the selection.
  await ime.send("Input.imeSetComposition", { text: "＃日本", selectionStart: 0, selectionEnd: 3 });
  await expect(listbox(page)).toHaveCount(0);
  for (const key of ["ArrowDown", "Escape", "Tab", "Enter"]) await imeKey(key);
  await commit("＃日本");
  await expect(options(page)).toHaveText(["#4 日本語"]);
  await field(page).press("Enter");
  await expectMessage(field(page), "#1 Datenquellen 日本\n#4 日本語");

  await field(page).press("Shift+Enter");
  await commit("＃１");
  await commit("　");
  await expectMessage(field(page), "#1 Datenquellen 日本\n#4 日本語\n#1 Datenquellen　");

  // A space inside the composition changes nothing before the composition ends.
  await commit("＃２");
  await compose("　");
  await expectMessage(field(page), "#1 Datenquellen 日本\n#4 日本語\n#1 Datenquellen　＃２　");
  await commit("　");
  await expectMessage(field(page), "#1 Datenquellen 日本\n#4 日本語\n#1 Datenquellen　#2 Retrieval　");
  expect(sends).toEqual([]);
});

test("the end of a composition does not open the list in a field that was left", async ({ page }) => {
  await openNode(page);
  await field(page).focus();
  const ime = await page.context().newCDPSession(page);
  await ime.send("Input.imeSetComposition", { text: "＃１", selectionStart: 2, selectionEnd: 2 });
  await heading(page).click();
  await expectMessage(field(page), "＃１");
  // Longer than the search waits.
  await page.waitForTimeout(200);
  await expect(listbox(page)).toHaveCount(0);
});

test.describe("the tree changes while the list is open", () => {
  test.use({ expectedConsoleErrors: [/409 \(Conflict\)/] });

  test("a number whose node is gone selects no title match, Enter sends it as text", async ({ page, project }) => {
    await writePlan(project.dir, [{ id: ID.n12, parentId: ID.n1, title: "Phase 3", position: "a1" }]);
    const sends = recordSends(page);
    await openNode(page);
    const other = await page.context().newPage();
    await openNode(other);
    await deleteNode(other, "3 <b>*A*</b>, Fixed plan");
    await other.close();

    // The answer 409 loads the tree anew; it arrives only after the list is open.
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.route(`**/api/plans/${PLAN_ID}`, async (route) => {
      await released;
      await route.fallback();
    });
    await field(page).pressSequentially("#3 ");
    await field(page).press("Enter");
    await expect(page.getByRole("alert")).toContainText("Your message was not sent.");
    await field(page).fill("");
    await field(page).pressSequentially("#3");
    await expect(options(page)).toHaveText(["#3 <b>*A*</b>", "#1.2 Phase 3"]);
    await expect(activeOption(page)).toHaveText("#3 <b>*A*</b>");

    release();
    await expect(options(page)).toHaveText(["#1.2 Phase 3"]);
    await expect(activeOption(page)).toHaveCount(0);
    await field(page).press("Enter");
    await answered(page);
    expect(sends.at(-1)).toEqual({ text: "#3", references: [] });
  });
});
