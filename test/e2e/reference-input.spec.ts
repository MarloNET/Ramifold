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
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RN20",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RN21",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9RN30",
};
const AT = "2026-12-01T09:00:00.000Z";
const ONE = referenceMarker("1", ID.n1);
const NODE_DELETED = "Your message was not sent. It refers to a deleted node. Remove the reference and send it again.";

test.beforeEach(async ({ project }) => {
  await writeSeedArea(project.dir);
  await writeSeedPlan(project.dir, {
    planId: PLAN_ID,
    createdAt: AT,
    nodes: [
      { id: ID.root, parentId: null, title: "RAG", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen", position: "a0" },
      { id: ID.n11, parentId: ID.n1, title: "Wiki", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", position: "a0" },
      { id: ID.n3, parentId: ID.root, title: "<b>*A*</b>", position: "a2" },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RNV1", nodeId: ID.n1, status: "concept", content: "Konzept", createdAt: AT },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RNV3", nodeId: ID.n3, status: "fixed", content: "Fester Plan", createdAt: AT },
    ],
  });
  await fsp.mkdir(path.join(project.dir, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(path.join(project.dir, ".ramifold", "local", "consent.json"), JSON.stringify({ confirmedAt: AT, noticeVersion: 1 }));
});

const row = (page: Page, name: string) => page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name, exact: true });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const field = (page: Page) => page.getByRole("textbox", { name: "Message" });
const link = (page: Page, name: string) => field(page).getByRole("link", { name, exact: true });
const sendButton = (page: Page) => page.getByRole("button", { name: "Send", exact: true });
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
  for (const [i, end] of ["?", "."].entries()) {
    await field(page).pressSequentially(`#1${end}`);
    await field(page).press("Enter");
    await answered(page, i + 1);
  }
  expect(sends).toEqual([
    { text: `${ONE}?`, references: [ID.n1] },
    { text: `${ONE}.`, references: [ID.n1] },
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
    await page.getByRole("button", { name: "Suggest sub-items" }).click();
    await expect(sendButton(page)).toHaveAttribute("aria-disabled", "true");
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
});
