import fsp from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { referenceMarker } from "../../src/shared/node-references";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, nodeAction, ramifoldTest as test } from "./fixtures";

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
const OUTDATED =
  "Your message was not sent. A node you refer to was moved or deleted in another window. The tree is up to date now. Check the numbers in your message and send it again.";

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
    ],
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

test.describe("sending", () => {
  test("sends #1 as a reference; the field shows the typed text until then", async ({ page }) => {
    await openNode(page);
    await field(page).fill("Passt das zu #1?");
    await expect(field(page)).toHaveValue("Passt das zu #1?");
    const request = page.waitForRequest((candidate) => candidate.url().endsWith("/chat/messages"));
    await sendButton(page).click();
    expect((await request).postDataJSON()).toEqual({ text: `Passt das zu ${referenceMarker("1", ID.n1)}?`, references: [ID.n1] });
    await expect(field(page)).toHaveValue("");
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
    await expect(field(page)).toHaveValue("Passt #1? Und noch etwas");
  });
});

test.describe("changed in another window", () => {
  test.use({ expectedConsoleErrors: [/409 \(Conflict\)/] });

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

  for (const change of ["deleted", "moved"] as const) {
    test(`the node was ${change} in another window: nothing is sent, the text stays, banner and new tree`, async ({ page }) => {
      await openNode(page);
      await field(page).fill("Passt das zu #1?");
      await changeInOtherWindow(page, change);
      await sendButton(page).click();
      await expect(page.getByRole("alert")).toHaveText(OUTDATED);
      await expect(field(page)).toHaveValue("Passt das zu #1?");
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
