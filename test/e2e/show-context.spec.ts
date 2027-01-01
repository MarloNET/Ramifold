import AxeBuilder from "@axe-core/playwright";
import type { Page, Route } from "@playwright/test";
import fsp from "node:fs/promises";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest as test } from "./fixtures";

// Side panel UI-008 "Show context" (docs/ux/screens/UI-008-context/screen.md, states default, loading, error, actions)
// and the button "Show context" of UI-003 below the message field; TechSpec 2.8, 2.16; story #51 (DER-51-01 to
// DER-51-04), task #121. Modal over the result area, chat visible but not usable (TechSpec 2.19 "Dialoge", F-LAY-11 part
// UI-008; DER-362-04) and the focus ring of the title beside the "x" (UIP-9-01): task #364.

const PLAN = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R9P1", title: "Eigenes produktives RAG" };
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R9A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R9A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R9A2",
  chunking: "01JDQ7Z8M3A6Y2W4X5V7T9R9A3",
  embedding: "01JDQ7Z8M3A6Y2W4X5V7T9R9A4",
  reranking: "01JDQ7Z8M3A6Y2W4X5V7T9R9A5",
};
const HINT =
  "This is what Ramifold gives the AI for the next AI request of this node. Claude Code may add its own instructions, which are not shown here.";
const CONTEXT_URL = `**/api/plans/${PLAN.planId}/nodes/${ID.embedding}/context`;

test.beforeEach(async ({ project }) => {
  await writeSeedArea(project.dir);
  await writeSeedPlan(project.dir, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: PLAN.title, objective: "Ein lokales RAG-System für interne Fachtexte planen.", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", objective: "Wie finden wir die passenden Textstellen?", position: "a1" },
      { id: ID.chunking, parentId: ID.n2, title: "Chunking", position: "a0" },
      { id: ID.embedding, parentId: ID.n2, title: "Embedding-Modell", objective: "Welches Embedding-Modell nutzen wir für deutsche Fachtexte?", position: "a1" },
      { id: ID.reranking, parentId: ID.n2, title: "Reranking", position: "a2" },
    ],
  });
});

const showContext = (page: Page) => page.getByRole("button", { name: "Show context" });
const panel = (page: Page) => page.getByRole("dialog", { name: "Context for 2.2 Embedding-Modell" });
const textArea = (page: Page) => panel(page).getByRole("region", { name: "Context for 2.2 Embedding-Modell" });
const resultArea = (page: Page) => panel(page).getByRole("region", { name: "Result of this node" });

async function openPanel(page: Page) {
  await page.goto(`/plans/${PLAN.planId}`);
  // Below 1024 px the tree is closed at first (TechSpec 2.19, B-1).
  if (page.viewportSize()!.width < 1024) await page.getByRole("button", { name: /^Show plan/ }).click();
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.2 Embedding-Modell, No result yet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "2.2 Embedding-Modell" })).toBeVisible();
  await showContext(page).click();
  await expect(panel(page)).toBeVisible();
}

/** The sentence below a heading: whether the part goes with the next request. */
const sentence = (page: Page, heading: string) => panel(page).locator(`h3:text-is("${heading}") + p`);
const SENT = "Sent with the next AI request of this node.";
const KNOWN = "Already known to the AI. Not sent again with the next request.";

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);
}

test("UI-008.default (DER-51-01): side panel at the right, 640 px, as dialog with title, hint and the read-only context text; no copy button", async ({ page }) => {
  await openPanel(page);
  await expect(panel(page).getByRole("heading", { level: 2 })).toHaveText("Context for 2.2 Embedding-Modell");
  await expect(panel(page)).toHaveAttribute("aria-modal", "true");
  await expect(panel(page).getByText(HINT)).toBeVisible();

  await expect(textArea(page)).toContainText('<current-node number="2.2" title="Embedding-Modell">');
  await expect(panel(page).getByRole("region", { name: "Plan outline" })).toContainText('<node number="2.1" title="Chunking"');
  await expect(textArea(page)).toHaveAttribute("tabindex", "0");
  expect(await textArea(page).evaluate((element) => getComputedStyle(element).fontFamily)).toContain("IBM Plex Mono");
  // Read-only: no input, no editable content.
  expect(await textArea(page).evaluate((element) => (element as HTMLElement).isContentEditable)).toBe(false);
  await expect(panel(page).getByRole("textbox")).toHaveCount(0);
  await expect(panel(page).getByRole("button")).toHaveText(["Close", ""]);
  await expect(panel(page).getByRole("button", { name: /copy/i })).toHaveCount(0);

  // Right edge, full height, 640 px wide at 1280 px.
  const box = (await panel(page).boundingBox())!;
  expect(Math.round(box.width)).toBe(640);
  expect(Math.round(box.x + box.width)).toBe(1280);
  expect(Math.round(box.height)).toBe(800);

  // Keyboard-focusable and scrollable.
  await textArea(page).focus();
  await expect(textArea(page)).toBeFocused();
  expect(await textArea(page).evaluate((element) => getComputedStyle(element).overflowY)).toBe("auto");
  await expectNoAxeViolations(page);
});

test("UI-008.default (DER-51-01): below 1024 px the panel fills the width", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 800 });
  await openPanel(page);
  await expect(textArea(page)).toContainText("<ramifold-context");
  const box = (await panel(page).boundingBox())!;
  expect(Math.round(box.x)).toBe(0);
  expect(Math.round(box.width)).toBe(900);
  await expectNoAxeViolations(page);
});

/** UIP-9-01: the focused title with its focus ring (2 px, offset 2 px) does not reach the "x". */
async function expectTitleRingBesideClose(page: Page) {
  const title = panel(page).getByRole("heading", { level: 2 });
  await expect(title).toBeFocused();
  const [titleBox, closeBox] = await Promise.all([title.boundingBox(), panel(page).locator(".modal-dialog__close").boundingBox()]);
  expect(titleBox!.x + titleBox!.width + 4).toBeLessThanOrEqual(closeBox!.x);
}

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 1100, height: 800 },
  { width: 800, height: 700 },
]) {
  test.describe(`F-LAY-11 at ${viewport.width} px`, () => {
    test.use({ viewport });

    test("UI-008 (DER-362-04): modal over the result area (below 1024 px the full width), the chat is visible but not usable, the focus returns to Show context", async ({ page }) => {
      await openPanel(page);
      await expect(textArea(page)).toContainText("<ramifold-context");
      await expect(panel(page).getByRole("heading", { level: 2 })).toBeFocused();
      const box = (await panel(page).boundingBox())!;
      expect(Math.round(box.x + box.width)).toBe(viewport.width);
      expect(Math.round(box.height)).toBe(viewport.height);

      const chat = (await page.locator(".workspace__chat").boundingBox())!;
      if (viewport.width < 1024) {
        expect(Math.round(box.x)).toBe(0);
      } else {
        // Covers the whole result area; the left part of the chat column stays in view.
        const result = (await page.locator(".workspace__result").boundingBox())!;
        expect(box.x).toBeLessThanOrEqual(result.x);
        expect(box.x).toBeGreaterThan(chat.x);
        // A click on the chat field reaches the overlay, not the field.
        const field = (await page.getByRole("textbox", { name: "Message", includeHidden: true }).boundingBox())!;
        await page.mouse.click(field.x + 10, field.y + 10);
        await expect(page.getByRole("textbox", { name: "Message", includeHidden: true })).not.toBeFocused();
        await expect(panel(page)).toBeVisible();
      }
      // The page behind is inert (not focusable, hidden from assistive technology), and the focus stays in the panel.
      expect(await page.locator(".workspace__chat").evaluate((element) => element.closest("[inert]") !== null)).toBe(true);
      for (let i = 0; i < 4; i++) {
        await page.keyboard.press("Tab");
        expect(await panel(page).evaluate((element) => element.contains(document.activeElement))).toBe(true);
      }
      await expectNoAxeViolations(page);

      await page.keyboard.press("Escape");
      await expect(panel(page)).toHaveCount(0);
      await expect(showContext(page)).toBeFocused();
      await showContext(page).press("Enter");
      await panel(page).locator(".modal-dialog__foot").getByRole("button", { name: "Close" }).click();
      await expect(panel(page)).toHaveCount(0);
      await expect(showContext(page)).toBeFocused();
    });
  });
}

test("#527: Show context shows the outline of the whole plan and whether it goes with the next request", async ({ page, project }) => {
  await fsp.writeFile(areaPaths(project.dir).consentJson, JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
  const outline = panel(page).getByRole("region", { name: "Plan outline" });
  await openPanel(page);
  await expect(panel(page).getByRole("heading", { level: 3 })).toHaveText(["Plan outline", "Result of this node", "Context"]);
  await expect(sentence(page, "Plan outline")).toHaveText(SENT);
  const text = (await outline.textContent())!;
  expect([...text.matchAll(/<node number="([^"]*)" title="([^"]*)"/g)].map(([, number, title]) => [number, title])).toEqual([
    ["", PLAN.title],
    ["1", "Datenquellen und Ingestion"],
    ["2", "Retrieval"],
    ["2.1", "Chunking"],
    ["2.2", "Embedding-Modell"],
    ["2.3", "Reranking"],
  ]);
  expect(text.match(/current="true"/g)).toHaveLength(1);
  expect(text).toContain('<node number="2.2" title="Embedding-Modell" status="no result yet" current="true">');
  // All areas are reached with the keyboard.
  await outline.focus();
  await page.keyboard.press("Tab");
  await expect(resultArea(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(textArea(page)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(outline).toBeFocused();
  await expectNoAxeViolations(page);
  await page.keyboard.press("Escape");

  await page.getByRole("textbox", { name: "Message" }).fill("Welche Modelle kommen in Frage?");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  // The last part of the answer; Stop goes once the request has ended and the session entry is saved.
  await expect(page.getByRole("log").locator(".chat-message").nth(1)).toContainText("More in the");
  await expect(page.getByRole("button", { name: "Stop", exact: true })).toHaveCount(0);
  await showContext(page).click();
  await expect(sentence(page, "Plan outline")).toHaveText(KNOWN);
  await expect(outline).toHaveText(text);
  await expectNoAxeViolations(page);
});

test("#546: Show context shows the own result of the node and whether it goes with the next request", async ({ page, project }) => {
  await fsp.writeFile(areaPaths(project.dir).consentJson, JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
  await openPanel(page);
  await expect(resultArea(page)).toHaveText('<current-result status="no result yet"></current-result>');
  await expect(sentence(page, "Result of this node")).toHaveText(SENT);
  await page.keyboard.press("Escape");

  await page.getByRole("textbox", { name: "Message" }).fill("Welche Modelle kommen in Frage?");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByRole("log").locator(".chat-message").nth(1)).toContainText("More in the");
  await expect(page.getByRole("button", { name: "Stop", exact: true })).toHaveCount(0);
  await showContext(page).click();
  await expect(sentence(page, "Result of this node")).toHaveText(KNOWN);
  await page.keyboard.press("Escape");

  // A long concept: the area grows with its content only up to 120 px and scrolls; the panel still does not.
  const concept = Array.from({ length: 30 }, (_, i) => `Zeile ${i + 1}`).join("\n");
  await page.getByRole("button", { name: "Edit result" }).click();
  await page.getByRole("textbox", { name: "Result (Markdown)" }).fill(concept);
  await page.getByRole("button", { name: "Save as concept" }).click();
  await expect(page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.2 Embedding-Modell, Concept", exact: true })).toBeVisible();
  await showContext(page).click();
  await expect(resultArea(page)).toHaveText(`<current-result status="concept, not fixed yet">${concept}</current-result>`, { useInnerText: true });
  await expect(sentence(page, "Result of this node")).toHaveText(SENT);
  expect(await panel(page).evaluate((element) => element.scrollHeight - element.clientHeight)).toBe(0);
  expect(await resultArea(page).evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  expect(Math.round((await resultArea(page).boundingBox())!.height)).toBe(120);
  await expectNoAxeViolations(page);
});

for (const height of [400, 360]) {
  // 1280 px wide windows of 800 and 720 px at 200 % zoom.
  test(`#527: at 640 × ${height} px both areas stay readable, the panel scrolls to the context and to Close`, async ({ page }) => {
    await page.setViewportSize({ width: 640, height });
    await openPanel(page);
    const outline = panel(page).getByRole("region", { name: "Plan outline" });
    await expect(outline).toBeVisible();
    const heights = await Promise.all([outline, textArea(page)].map((area) => area.evaluate((element) => element.clientHeight)));
    for (const areaHeight of heights) expect(areaHeight).toBeGreaterThanOrEqual(150);
    // With the keyboard: the whole context area, then the button at the end.
    await outline.focus();
    await page.keyboard.press("Tab");
    await expect(resultArea(page)).toBeFocused();
    await expect(resultArea(page)).toBeInViewport({ ratio: 0.95 });
    await page.keyboard.press("Tab");
    await expect(textArea(page)).toBeFocused();
    // Focusing may leave a pixel of the border outside.
    await expect(textArea(page)).toBeInViewport({ ratio: 0.95 });
    await page.keyboard.press("Tab");
    const close = panel(page).locator(".modal-dialog__foot").getByRole("button", { name: "Close" });
    await expect(close).toBeFocused();
    await expect(close).toBeInViewport({ ratio: 1 });
    await expectNoAxeViolations(page);
    await page.keyboard.press("Enter");
    await expect(panel(page)).toHaveCount(0);
  });
}

test("#527: at 1280 × 800 px the areas fill the panel, the panel itself does not scroll", async ({ page }) => {
  await openPanel(page);
  await expect(textArea(page)).toContainText("<ramifold-context");
  expect(await panel(page).evaluate((element) => element.scrollHeight - element.clientHeight)).toBe(0);
});

for (const width of [1366, 1000]) {
  test(`UI-008.default (UIP-9-01) at ${width} px: the focus ring of the title does not overlap the x`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openPanel(page);
    await expect(textArea(page)).toContainText("<ramifold-context");
    await expectTitleRingBesideClose(page);
  });
}

test("UI-008.loading (DER-51-02): while the request runs, 'Loading context…' stands in the text area", async ({ page }) => {
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(CONTEXT_URL, async (route: Route) => {
    await released;
    await route.fallback();
  });
  await openPanel(page);
  await expect(textArea(page)).toHaveText("Loading context…");
  await expect(textArea(page)).toHaveAttribute("aria-busy", "true");
  await expectNoAxeViolations(page);
  release();
  await expect(textArea(page)).toContainText("<ramifold-context");
  await expect(textArea(page)).not.toHaveAttribute("aria-busy");
});

test.describe("UI-008.error", () => {
  // The browser logs the forced error response.
  test.use({ expectedConsoleErrors: [/status of 404/] });

  test("UI-008.error (DER-51-03): a failed request shows the error text with the symbol circle-x in the error colour in the text area, no banner", async ({ page }) => {
    await page.route(CONTEXT_URL, (route: Route) =>
      route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: { code: "node_not_found" } }) }),
    );
    await openPanel(page);
    const error = textArea(page).getByText("The context could not be loaded. Close this panel and try again.");
    await expect(error).toBeVisible();
    await expect(textArea(page).locator("svg.lucide-circle-x")).toBeVisible();
    const colours = await textArea(page).locator(".context-panel__error").evaluate((element) => {
      const svg = element.querySelector("svg")!;
      return { text: getComputedStyle(element).color, icon: getComputedStyle(svg).color };
    });
    // Token `error` (#b42318).
    expect(colours).toEqual({ text: "rgb(180, 35, 24)", icon: "rgb(180, 35, 24)" });
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expectNoAxeViolations(page);
  });

  for (const width of [1366, 1000]) {
    test(`UI-008.error (UIP-9-01) at ${width} px: the focus ring of the title does not overlap the x`, async ({ page }) => {
      await page.route(CONTEXT_URL, (route: Route) =>
        route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: { code: "node_not_found" } }) }),
      );
      await page.setViewportSize({ width, height: 800 });
      await openPanel(page);
      await expect(textArea(page)).toHaveAttribute("data-state", "error");
      await expectTitleRingBesideClose(page);
    });
  }
});

test("UI-008 actions (DER-51-04): Close, x and ESC close the panel and return the focus to 'Show context'; every opening builds the context anew", async ({ page }) => {
  let requests = 0;
  await page.route(CONTEXT_URL, async (route: Route) => {
    requests += 1;
    await route.fallback();
  });
  await openPanel(page);
  await expect(textArea(page)).toContainText("<ramifold-context");
  await expectNoAxeViolations(page);

  await panel(page).getByRole("button", { name: "Close" }).first().click();
  await expect(panel(page)).toBeHidden();
  await expect(showContext(page)).toBeFocused();

  await showContext(page).press("Enter");
  await expect(panel(page)).toBeVisible();
  await panel(page).locator(".modal-dialog__close").click();
  await expect(panel(page)).toBeHidden();
  await expect(showContext(page)).toBeFocused();

  // The objective of 2 changes meanwhile (another window); the next opening shows it.
  const changed = await page.evaluate(
    async ({ planId, nodeId }) => {
      const { instanceId } = (await (await fetch("/api/instance")).json()) as { instanceId: string };
      const events = new EventSource("/api/events");
      const windowId = await new Promise<string>((resolve) =>
        events.addEventListener("connected", (event) => resolve((JSON.parse((event as MessageEvent).data) as { windowId: string }).windowId)),
      );
      const response = await fetch(`/api/plans/${planId}/nodes/${nodeId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", "x-ramifold-instance": instanceId, "x-ramifold-window": windowId, "x-ramifold-request-id": crypto.randomUUID() },
        body: JSON.stringify({ objective: "Hybride Suche mit BM25 und Vektoren" }),
      });
      events.close();
      return response.status;
    },
    { planId: PLAN.planId, nodeId: ID.n2 },
  );
  expect(changed).toBe(200);

  await showContext(page).press("Enter");
  await expect(panel(page)).toBeVisible();
  await expect(textArea(page)).toContainText("<objective>Hybride Suche mit BM25 und Vektoren</objective>");
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect(showContext(page)).toBeFocused();
  expect(requests).toBe(3);
});

test("UI-003: 'Show context' follows 'Suggest sub-items' in the tab order below the message field", async ({ page }) => {
  await page.goto(`/plans/${PLAN.planId}`);
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.2 Embedding-Modell, No result yet", exact: true }).click();
  await page.getByRole("button", { name: "Suggest sub-items" }).focus();
  await page.keyboard.press("Tab");
  await expect(showContext(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Send" })).toBeFocused();
});
