import fsp from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { addSelectedButton, expect, expectNoAxeViolations, nodeAction, ramifoldTest, suggestionsDialog as dialog } from "./fixtures";

// UI-005 as a dialog with selection (task #359, story #358; TechSpec 2.9, 6 F-UI5-01, F-LAY-11 part UI-005):
// AC-REQ-039-03, DER-358-01, DER-358-02. docs/ux/screens/UI-005-suggestions/screen.md,
// docs/ux/redesign/UI-005-suggestions-dialog.png. Closing and keeping: keep-suggestions.spec.ts; discarding:
// discard-suggestions.spec.ts; MSG-002: accept-suggestion.spec.ts.

const SUGGESTIONS = ["A", "B", "C", "D"].map((title) => ({ title, objective: `Auftrag ${title}` }));

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    const file = path.join(project.dir, "scenario.json");
    const text = JSON.stringify({ suggestions: SUGGESTIONS });
    await fsp.writeFile(file, JSON.stringify({ requests: [], default: { actions: [{ type: "init" }, { type: "reply", parts: 1, partMs: 50, text }] } }));
    await use({ RAMIFOLD_FAKE_SCENARIO_FILE: file });
  },
});

const PLAN = "01JDQ7Z8M3A6Y2W4X5V7T9RFP1";
const ID = { root: "01JDQ7Z8M3A6Y2W4X5V7T9RFA0", n1: "01JDQ7Z8M3A6Y2W4X5V7T9RFA1", n2: "01JDQ7Z8M3A6Y2W4X5V7T9RFA2", n21: "01JDQ7Z8M3A6Y2W4X5V7T9RFA3" };

const card = (page: Page, n: number) => dialog(page).getByRole("group", { name: `Suggestion ${n}`, exact: true });
const cards = (page: Page) => dialog(page).getByRole("group");
const checkbox = (page: Page, n: number) => card(page, n).getByRole("checkbox", { name: `Select suggestion ${n}` });
const titleField = (page: Page, n: number) => card(page, n).getByRole("textbox", { name: "Title (required)" });
const selectAll = (page: Page) => dialog(page).getByRole("checkbox", { name: /^Select all/ });
const toast = (page: Page, text: string) => page.locator(".toast").filter({ hasText: text });
/** Names of the rows below node 2; `includeHidden`, because the tree is inert behind the dialog. */
const childrenOf2 = (page: Page) => page.getByRole("row", { name: /^2\.\d/, includeHidden: true });

/** Node 2 "Retrieval" (or `title`) with child 2.1 and the open suggestions A, B, C, D; the dialog is open. */
async function openDialog(page: Page, projectDir: string, title = "Retrieval") {
  await writeSeedArea(projectDir);
  await writeSeedPlan(projectDir, {
    planId: PLAN,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen", position: "a0" },
      { id: ID.n2, parentId: ID.root, title, position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", position: "a0" },
    ],
  });
  await fsp.mkdir(path.join(projectDir, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(path.join(projectDir, ".ramifold", "local", "consent.json"), JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${PLAN}`);
  await consent;
  // Below 1024 px the tree starts closed (TechSpec 2.19).
  if (page.viewportSize()!.width < 1024) await page.getByRole("button", { name: "Show plan" }).click();
  await page.getByRole("row", { name: `2 ${title}, No result yet`, exact: true, includeHidden: true }).click();
  await page.getByRole("button", { name: "Suggest sub-items" }).click();
  await expect(cards(page)).toHaveCount(4);
}

function recordAccepts(page: Page) {
  const titles: string[][] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().endsWith("/suggestions/accept")) {
      titles.push((request.postDataJSON() as { items: { title: string }[] }).items.map((item) => item.title));
    }
  });
  return titles;
}

const attach = async (page: Page, name: string) =>
  test.info().attach(`${name}@${page.viewportSize()!.width}.png`, { body: await page.screenshot(), contentType: "image/png" });

test("AC-REQ-039-03, DER-358-02 (F-UI5-01, UI-005.success): adding A, C and D creates 2.2 A, 2.3 C and 2.4 D; B stays an open suggestion", async ({ page, project }) => {
  await openDialog(page, project.dir);
  const accepts = recordAccepts(page);
  await checkbox(page, 2).uncheck();
  await addSelectedButton(page).click();

  await expect(toast(page, "Added 3 sub-items")).toBeVisible();
  await expect(dialog(page).getByRole("status")).toHaveText("Added 3 sub-items");
  await expect(cards(page)).toHaveCount(1);
  await expect(titleField(page, 1)).toHaveValue("B");
  await expect(checkbox(page, 1)).not.toBeChecked();
  expect(accepts).toEqual([["A", "C", "D"]]);
  await expect(childrenOf2(page)).toHaveCount(4);
  await expectNoAxeViolations(page);
  await attach(page, "UI-005.success");

  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Show suggestions (1)" })).toBeFocused();
  for (const name of ["2.2 A", "2.3 C", "2.4 D"]) {
    await page.getByRole("row", { name: `${name}, No result yet`, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    await expect(page.getByText("No messages yet.")).toBeVisible();
    await expect(page.getByText("No result yet.")).toBeVisible();
  }

  // UI-005.empty: adding the last one closes the dialog.
  await page.getByRole("row", { name: "2 Retrieval, No result yet", exact: true }).click();
  await page.getByRole("button", { name: "Show suggestions (1)" }).click();
  await addSelectedButton(page).click();
  await expect(page.getByRole("status").filter({ hasText: "No suggestions left" })).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByRole("row", { name: "2.5 B, No result yet", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Suggest sub-items" })).toBeFocused();
  await attach(page, "UI-005.empty");
});

test("DER-358-01 (UI-005.default): all cards are selected on opening; Select all is mixed with a part selected and selects all or none; with none Add selected is disabled", async ({
  page,
  project,
}) => {
  await openDialog(page, project.dir);
  const accepts = recordAccepts(page);
  const foot = dialog(page).locator(".modal-dialog__foot");
  for (const n of [1, 2, 3, 4]) await expect(checkbox(page, n)).toBeChecked();
  await expect(selectAll(page)).toBeChecked();
  await expect(foot).toContainText("4 of 4 selected");
  await expect(foot.getByRole("button")).toHaveText(["Discard all", "Close", "Add selected (4)"]);
  await expect(addSelectedButton(page)).toHaveClass(/button--primary/);
  await expect(card(page, 1).getByRole("button", { name: "Discard", exact: true }).locator('[data-icon="discard"]')).toHaveCount(1);

  await checkbox(page, 3).uncheck();
  await expect(selectAll(page)).toHaveAttribute("aria-checked", "mixed");
  await expect(selectAll(page)).toBeChecked({ indeterminate: true });
  await expect(foot).toContainText("3 of 4 selected");
  await expect(addSelectedButton(page)).toHaveText("Add selected (3)");
  await expectNoAxeViolations(page);

  // A click in the mixed state selects all, the next one none.
  await selectAll(page).click();
  await expect(foot).toContainText("4 of 4 selected");
  await selectAll(page).click();
  await expect(foot).toContainText("0 of 4 selected");
  await expect(addSelectedButton(page)).toHaveText("Add selected (0)");
  await expect(addSelectedButton(page)).toHaveAttribute("aria-disabled", "true");
  await addSelectedButton(page).click({ force: true });
  await page.keyboard.press("ControlOrMeta+Enter");
  await expectNoAxeViolations(page);
  expect(accepts).toEqual([]);
});

for (const from of ["title of the dialog", "Title", "Objective", "Discard", "close button", "Close"] as const) {
  test(`DER-358-01 (F-UI5-01): Ctrl/Cmd+Enter adds the selection with the focus on: ${from}; Enter in Title does nothing`, async ({ page, project }) => {
    await openDialog(page, project.dir);
    const accepts = recordAccepts(page);
    await titleField(page, 1).press("Enter");
    await expect(titleField(page, 1)).toHaveValue("A");
    await expect(cards(page)).toHaveCount(4);
    expect(accepts).toEqual([]);

    if (from === "title of the dialog") await dialog(page).getByRole("heading").focus();
    else if (from === "Title") await titleField(page, 2).focus();
    else if (from === "Objective") await card(page, 2).getByRole("textbox", { name: "Objective" }).focus();
    else if (from === "Discard") await card(page, 2).getByRole("button", { name: "Discard", exact: true }).focus();
    else if (from === "close button") await dialog(page).locator(".modal-dialog__close").focus();
    else await dialog(page).locator(".modal-dialog__foot").getByRole("button", { name: "Close" }).focus();
    await page.keyboard.press("ControlOrMeta+Enter");
    await expect(dialog(page)).toHaveCount(0);
    expect(accepts).toEqual([["A", "B", "C", "D"]]);
  });
}

test("UI-005.default: opening over another dialog puts the focus on the title; Space changes no selection", async ({ page, project }) => {
  await openDialog(page, project.dir);
  await page.keyboard.press("Escape");
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  // Holds the node with the new suggestions back until the other dialog is open.
  await page.route(`**/nodes/${ID.n2}`, async (route) => {
    await held;
    await route.continue();
  });
  await page.getByRole("button", { name: "Suggest sub-items" }).click();
  await (await nodeAction(page, "Rename")).click();
  await expect(page.getByRole("textbox", { name: "Title (required)" })).toBeFocused();
  release();
  await expect(cards(page)).toHaveCount(4);
  await expect(dialog(page).getByRole("heading")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(checkbox(page, 1)).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(checkbox(page, 1)).toBeFocused();
});

test("DER-358-02 (UI-005.validation): an invalid title counts only on a selected card; with one selected nothing is added", async ({ page, project }) => {
  await openDialog(page, project.dir);
  const accepts = recordAccepts(page);
  const message = dialog(page).getByRole("alert").filter({ hasText: "Fix the titles marked above to add the selection." });
  await titleField(page, 2).fill(" ");
  await titleField(page, 3).fill("x".repeat(201));
  await checkbox(page, 2).uncheck();
  await addSelectedButton(page).click();
  await expect(message).toBeVisible();
  await expect(titleField(page, 3)).toBeFocused();
  await expect(card(page, 3).getByRole("alert")).toHaveText("The title can be at most 200 characters.");
  await expect(card(page, 2).getByRole("alert")).toHaveCount(0);
  expect(accepts).toEqual([]);
  await expectNoAxeViolations(page);
  await attach(page, "UI-005.validation");

  await checkbox(page, 3).uncheck();
  await expect(message).toHaveCount(0);
  await addSelectedButton(page).click();
  await expect(cards(page)).toHaveCount(2);
  expect(accepts).toEqual([["A", "D"]]);
});

test.describe("UI-005.error: adding fails with the list scrolled down", () => {
  test.use({ expectedConsoleErrors: [/status of 500/] });

  test("MSG-002 comes into view; nothing is added", async ({ page, project }) => {
    await openDialog(page, project.dir);
    await page.route("**/suggestions/accept", (route) =>
      route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: { code: "save_failed", details: { cause: "disk_full" } } }) }),
    );
    await card(page, 4).getByRole("textbox", { name: "Objective" }).focus();
    await addSelectedButton(page).click();
    await expect(dialog(page).getByRole("alert")).toContainText("Your change was not saved. Cause: The disk is full.");
    await expect(dialog(page).getByRole("alert")).toBeInViewport();
    await expect(cards(page)).toHaveCount(4);
    await attach(page, "UI-005.error");
  });
});

test.describe("UI-005.error: a selected suggestion is gone", () => {
  test.use({ expectedConsoleErrors: [/status of 404/] });

  test("404 suggestion_not_found adds nothing and shows the open suggestions of the instance", async ({ page, project }) => {
    await openDialog(page, project.dir);
    const other = await page.context().newPage();
    await other.goto(`/plans/${PLAN}`);
    await other.getByRole("row", { name: "2 Retrieval, No result yet", exact: true }).click();
    await other.getByRole("button", { name: "Show suggestions (4)" }).click();
    await card(other, 1).getByRole("button", { name: "Discard", exact: true }).click();
    await expect(cards(other)).toHaveCount(3);
    await other.close();

    await addSelectedButton(page).click();
    await expect(cards(page)).toHaveCount(3);
    await expect(titleField(page, 1)).toHaveValue("B");
    await expect(childrenOf2(page)).toHaveCount(1);
    await expect(addSelectedButton(page)).toHaveText("Add selected (3)");
  });
});

test("UI-005 server-down: the cards stay, the actions are disabled, Close works", async ({ page, project, ramifold, expectedConsoleErrors }) => {
  expectedConsoleErrors.push(/ERR_CONNECTION_REFUSED|ERR_INCOMPLETE_CHUNKED_ENCODING|ERR_CONNECTION_RESET/);
  await openDialog(page, project.dir);
  await ramifold.stop();
  for (const name of ["Discard all", "Add selected (4)"]) {
    await expect(dialog(page).getByRole("button", { name })).toHaveAttribute("aria-disabled", "true");
  }
  await expect(titleField(page, 1)).toHaveValue("A");
  await dialog(page).locator(".modal-dialog__foot").getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("button", { name: "Show suggestions (4)" })).toBeVisible();
});

for (const [viewport, width] of [
  [{ width: 1440, height: 900 }, 640],
  [{ width: 1100, height: 800 }, 1012],
  [{ width: 800, height: 700 }, 784],
  [{ width: 400, height: 700 }, 384],
] as const) {
  test.describe(`at ${viewport.width} px`, () => {
    test.use({ viewport });

    test("F-LAY-11 UI-005.default: size m, focus on the title, Close left of Add selected at the right end; nothing is cut off at the side", async ({ page, project }) => {
      await openDialog(page, project.dir);
      const box = await page.locator(".modal").boundingBox();
      expect(box!.width).toBeCloseTo(width, 0);
      expect(box!.height).toBeLessThanOrEqual(viewport.height * 0.9 + 1);
      await expect(dialog(page).getByRole("heading")).toBeFocused();
      expect(await page.locator(".modal-dialog").evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
      // The foot is in view and never covers the focused field.
      await expect(addSelectedButton(page)).toBeInViewport({ ratio: 1 });
      await expectNoAxeViolations(page);
      await attach(page, "UI-005.default");
      const foot = dialog(page).locator(".modal-dialog__foot");
      if (viewport.width >= 800) {
        const [footBox, closeBox, addBox] = [
          (await foot.boundingBox())!,
          (await foot.getByRole("button", { name: "Close" }).boundingBox())!,
          (await addSelectedButton(page).boundingBox())!,
        ];
        expect(closeBox.x + closeBox.width).toBeLessThan(addBox.x);
        expect(Math.abs(closeBox.y - addBox.y)).toBeLessThanOrEqual(1);
        expect(addBox.x + addBox.width).toBeCloseTo(footBox.x + footBox.width, 0);
      }
      for (const n of [1, 2, 3, 4]) {
        const field = card(page, n).getByRole("textbox", { name: "Objective" });
        await field.focus();
        const [fieldBox, footBox] = [(await field.boundingBox())!, (await foot.boundingBox())!];
        expect(fieldBox.y + fieldBox.height).toBeLessThanOrEqual(footBox.y);
        // No text of the list below the foot.
        expect(footBox.y + footBox.height).toBeGreaterThanOrEqual(box!.y + box!.height - 2);
      }
      await expect(addSelectedButton(page)).toBeInViewport({ ratio: 1 });
    });
  });
}

// #495 (REQ-062, CR-453-01): the focused title with its focus ring (2 px, offset 2 px) and a long title that wraps end
// before the close "x", as in UI-008 (UIP-9-01, show-context.spec.ts).
const LONG_TITLE = "Retrieval mit hybrider Suche über alle Quellen, Reranking und Auswertung der Trefferqualität je Quelle";
for (const width of [1280, 1000]) {
  for (const title of ["Retrieval", LONG_TITLE]) {
    test(`UI-005.default (#495) at ${width} px, ${title === LONG_TITLE ? "long" : "short"} title: the focus ring of the title does not overlap the x`, async ({ page, project }) => {
      await page.setViewportSize({ width, height: 800 });
      await openDialog(page, project.dir, title);
      const heading = dialog(page).getByRole("heading", { level: 2 });
      await expect(heading).toBeFocused();
      await expect(heading).toHaveText(`Suggested sub-items for 2 ${title}`);
      const [titleBox, closeBox] = await Promise.all([heading.boundingBox(), dialog(page).locator(".modal-dialog__close").boundingBox()]);
      expect(titleBox!.x + titleBox!.width + 4).toBeLessThanOrEqual(closeBox!.x);
      await expectNoAxeViolations(page);
      await attach(page, title === LONG_TITLE ? "UI-005.default-long-title" : "UI-005.default");
    });
  }
}
