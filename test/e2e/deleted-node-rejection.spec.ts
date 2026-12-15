import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { expect, ramifoldTest as test } from "./fixtures";

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R9P1";
const NODE_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R9A5";
const MESSAGE = "This node no longer exists. It was deleted in another window. Your text stays here so you can copy it.";

// Every test starts an instance and two browser windows and runs an axe scan. Under CPU load the traces show every wait
// condition met, but the sum of these steps (server start, navigations, axe scans of up to 8 s) passes the default
// 30 s budget (bug #324); the budget is set for that work, not for a wait.
// Hang limit above the central 60 s (TechSpec 4.1 (a)) for this longer flow.
test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ project }) => {
  await writeSeedArea(project.dir);
  await writeSeedPlan(project.dir, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R9A0", parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R9A2", parentId: "01JDQ7Z8M3A6Y2W4X5V7T9R9A0", title: "Datenquellen", position: "a0" },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R9A1", parentId: "01JDQ7Z8M3A6Y2W4X5V7T9R9A0", title: "Retrieval", position: "a1" },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R9A3", parentId: "01JDQ7Z8M3A6Y2W4X5V7T9R9A1", title: "Chunking", position: "a0" },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R9A4", parentId: "01JDQ7Z8M3A6Y2W4X5V7T9R9A1", title: "Embedding", position: "a1" },
      { id: NODE_ID, parentId: "01JDQ7Z8M3A6Y2W4X5V7T9R9A1", title: "Reranking", position: "a2" },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R9A6", parentId: "01JDQ7Z8M3A6Y2W4X5V7T9R9A1", title: "Evaluation", position: "a3" },
    ],
  });
  await fsp.writeFile(path.join(project.dir, ".ramifold", "local", "consent.json"), JSON.stringify({
    confirmedAt: "2026-11-24T09:00:00.000Z",
    noticeVersion: 1,
  }));
});

async function openReranking(page: Page) {
  await page.goto(`/plans/${PLAN_ID}`);
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.3 Reranking, No result yet" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "2.3 Reranking" })).toBeVisible();
}

async function deleteReranking(page: Page) {
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete permanently" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Node deleted" })).toBeVisible();
}

test("UI-004.error (AC-REQ-071-02): saving a result after deletion in another window keeps the text and writes nothing", async ({ browser, page, project, ramifold }) => {
  const otherContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await otherContext.route("**/*", (route) => new URL(route.request().url()).hostname === "127.0.0.1" ? route.fallback() : route.abort());
  const other = await otherContext.newPage();
  try {
    await openReranking(page);
    await openReranking(other);
    await other.getByRole("button", { name: "Edit result" }).click();
    const field = other.getByRole("textbox", { name: "Result (Markdown)" });
    await field.fill("Cross-Encoder verwenden");

    await deleteReranking(page);
    const before = await checksums(project.dir);
    const stdout = ramifold.stdout();
    const stderr = ramifold.stderr();
    const logPath = path.join(project.dir, ".ramifold", "local", "errors.log");
    const log = await fsp.readFile(logPath, "utf8").catch(() => "");

    await other.getByRole("button", { name: "Save as concept" }).click();
    const banner = other.getByRole("alert").filter({ hasText: MESSAGE });
    await expect(banner).toBeVisible();
    await expect(banner.locator('[data-icon="error"]')).toHaveCount(1);
    await expect(field).toHaveValue("Cross-Encoder verwenden");
    expect(await checksums(project.dir)).toEqual(before);
    await expect.poll(() => ramifold.stdout()).toBe(stdout);
    expect(ramifold.stderr()).toBe(stderr);
    expect(await fsp.readFile(logPath, "utf8").catch(() => "")).toBe(log);
    await expect(fsp.stat(path.join(project.dir, ".ramifold", "plans", PLAN_ID, "nodes", `${NODE_ID}.json`)).catch(() => null)).resolves.toBeNull();
    const axe = await new AxeBuilder({ page: other }).analyze();
    expect(axe.violations.map((violation) => violation.id)).toEqual([]);
    await test.info().attach("UI-004.error@1280.png", { body: await other.screenshot(), contentType: "image/png" });
  } finally {
    await otherContext.close();
  }
});

test("UI-006.error (DER-61-02): renaming a deleted node shows MSG-004 and keeps the entered title", async ({ browser, page, project, ramifold }) => {
  const otherContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await otherContext.route("**/*", (route) => new URL(route.request().url()).hostname === "127.0.0.1" ? route.fallback() : route.abort());
  const other = await otherContext.newPage();
  try {
    await openReranking(page);
    await openReranking(other);
    await other.getByRole("button", { name: "Rename", exact: true }).click();
    const dialog = other.getByRole("dialog", { name: "Rename 2.3 Reranking" });
    const field = dialog.getByRole("textbox", { name: "Title (required)" });
    await field.fill("Cross-Encoder verwenden");
    await deleteReranking(page);
    const before = await checksums(project.dir);
    const stdout = ramifold.stdout();
    const stderr = ramifold.stderr();
    const logPath = path.join(project.dir, ".ramifold", "local", "errors.log");
    const log = await fsp.readFile(logPath, "utf8").catch(() => "");

    await dialog.getByRole("button", { name: "Save title" }).click();
    const banner = dialog.getByRole("alert").filter({ hasText: MESSAGE });
    await expect(banner).toBeVisible();
    await expect(banner.locator('[data-icon="error"]')).toHaveCount(1);
    await expect(field).toHaveValue("Cross-Encoder verwenden");
    expect(await checksums(project.dir)).toEqual(before);
    expect(ramifold.stdout()).toBe(stdout);
    expect(ramifold.stderr()).toBe(stderr);
    expect(await fsp.readFile(logPath, "utf8").catch(() => "")).toBe(log);
    const axe = await new AxeBuilder({ page: other }).analyze();
    expect(axe.violations.map((violation) => violation.id)).toEqual([]);
    await test.info().attach("UI-006.error@1280.png", { body: await other.screenshot(), contentType: "image/png" });
  } finally {
    await otherContext.close();
  }
});

test("UI-007.error (DER-61-02): confirming deletion again shows MSG-004 without another write", async ({ browser, page, project, ramifold }) => {
  const otherContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await otherContext.route("**/*", (route) => new URL(route.request().url()).hostname === "127.0.0.1" ? route.fallback() : route.abort());
  const other = await otherContext.newPage();
  try {
    await openReranking(page);
    await openReranking(other);
    await other.getByRole("button", { name: "Delete", exact: true }).click();
    const dialog = other.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    await deleteReranking(page);
    const before = await checksums(project.dir);
    const stdout = ramifold.stdout();
    const stderr = ramifold.stderr();
    const logPath = path.join(project.dir, ".ramifold", "local", "errors.log");
    const log = await fsp.readFile(logPath, "utf8").catch(() => "");

    await dialog.getByRole("button", { name: "Delete permanently" }).click();
    const banner = dialog.getByRole("alert").filter({ hasText: MESSAGE });
    await expect(banner).toBeVisible();
    await expect(banner.locator('[data-icon="error"]')).toHaveCount(1);
    expect(await checksums(project.dir)).toEqual(before);
    expect(ramifold.stdout()).toBe(stdout);
    expect(ramifold.stderr()).toBe(stderr);
    expect(await fsp.readFile(logPath, "utf8").catch(() => "")).toBe(log);
    const axe = await new AxeBuilder({ page: other }).analyze();
    expect(axe.violations.map((violation) => violation.id)).toEqual([]);
    await test.info().attach("UI-007.error@1280.png", { body: await other.screenshot(), contentType: "image/png" });
  } finally {
    await otherContext.close();
  }
});

test("UI-003.error (DER-61-02): sending to a deleted node shows MSG-004 and keeps the message", async ({ browser, page, project, ramifold }) => {
  const otherContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await otherContext.route("**/*", (route) => new URL(route.request().url()).hostname === "127.0.0.1" ? route.fallback() : route.abort());
  const other = await otherContext.newPage();
  try {
    await openReranking(page);
    await openReranking(other);
    const message = other.getByRole("textbox", { name: "Message" });
    await message.fill("Cross-Encoder verwenden");
    await deleteReranking(page);
    const before = await checksums(project.dir);
    const stdout = ramifold.stdout();
    const stderr = ramifold.stderr();
    const logPath = path.join(project.dir, ".ramifold", "local", "errors.log");
    const log = await fsp.readFile(logPath, "utf8").catch(() => "");

    await other.getByRole("button", { name: "Send", exact: true }).click();
    const banner = other.locator(".workspace__node > .banner").filter({ hasText: MESSAGE });
    await expect(banner).toBeVisible();
    await expect(banner).toHaveAttribute("role", "alert");
    await expect(message).toHaveValue("Cross-Encoder verwenden");
    await expect(other.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.3 Reranking, No result yet" })).toBeVisible();
    expect(await checksums(project.dir)).toEqual(before);
    expect(ramifold.stdout()).toBe(stdout);
    expect(ramifold.stderr()).toBe(stderr);
    expect(await fsp.readFile(logPath, "utf8").catch(() => "")).toBe(log);
    const axe = await new AxeBuilder({ page: other }).analyze();
    expect(axe.violations.map((violation) => violation.id)).toEqual([]);
    await test.info().attach("UI-003.error@1280.png", { body: await other.screenshot(), contentType: "image/png" });
  } finally {
    await otherContext.close();
  }
});

test("UI-003.error (DER-61-03): opening a deleted node shows MSG-004 and refreshes the tree", async ({ browser, page, project, ramifold }) => {
  const otherContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await otherContext.route("**/*", (route) => new URL(route.request().url()).hostname === "127.0.0.1" ? route.fallback() : route.abort());
  const other = await otherContext.newPage();
  try {
    await openReranking(page);
    await other.goto(`/plans/${PLAN_ID}`);
    const row = other.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.3 Reranking, No result yet" });
    await expect(row).toBeVisible();
    await deleteReranking(page);
    const before = await checksums(project.dir);
    const stdout = ramifold.stdout();
    const stderr = ramifold.stderr();
    const logPath = path.join(project.dir, ".ramifold", "local", "errors.log");
    const log = await fsp.readFile(logPath, "utf8").catch(() => "");

    await row.click();
    const banner = other.locator(".workspace__node > .banner").filter({ hasText: MESSAGE });
    await expect(banner).toBeVisible();
    await expect(row).toHaveCount(0);
    expect(await checksums(project.dir)).toEqual(before);
    expect(ramifold.stdout()).toBe(stdout);
    expect(ramifold.stderr()).toBe(stderr);
    expect(await fsp.readFile(logPath, "utf8").catch(() => "")).toBe(log);
    const axe = await new AxeBuilder({ page: other }).analyze();
    expect(axe.violations.map((violation) => violation.id)).toEqual([]);
    await test.info().attach("UI-003.error-open@1280.png", { body: await other.screenshot(), contentType: "image/png" });
  } finally {
    await otherContext.close();
  }
});

for (const action of ["Move up", "Move down", "Delete"] as const) {
  test(`UI-003.error (DER-61-02): ${action} on a deleted node shows MSG-004 and refreshes the tree`, async ({ browser, page, project, ramifold }) => {
    const otherContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await otherContext.route("**/*", (route) => new URL(route.request().url()).hostname === "127.0.0.1" ? route.fallback() : route.abort());
    const other = await otherContext.newPage();
    try {
      await openReranking(page);
      await openReranking(other);
      await deleteReranking(page);
      const before = await checksums(project.dir);
      const stdout = ramifold.stdout();
      const stderr = ramifold.stderr();
      const logPath = path.join(project.dir, ".ramifold", "local", "errors.log");
      const log = await fsp.readFile(logPath, "utf8").catch(() => "");

      await other.getByRole("button", { name: action, exact: true }).click();
      const banner = other.locator(".workspace__node > .banner").filter({ hasText: MESSAGE });
      await expect(banner).toBeVisible();
      await expect(other.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.3 Reranking, No result yet" })).toHaveCount(0);
      await expect(other.getByRole("alertdialog")).toHaveCount(0);
      expect(await checksums(project.dir)).toEqual(before);
      expect(ramifold.stdout()).toBe(stdout);
      expect(ramifold.stderr()).toBe(stderr);
      expect(await fsp.readFile(logPath, "utf8").catch(() => "")).toBe(log);
      const axe = await new AxeBuilder({ page: other }).analyze();
      expect(axe.violations.map((violation) => violation.id)).toEqual([]);
      await test.info().attach(`UI-003.error-${action.toLowerCase().replace(" ", "-")}@1280.png`, { body: await other.screenshot(), contentType: "image/png" });
    } finally {
      await otherContext.close();
    }
  });
}

test("UI-003.error (DER-61-02): Suggest sub-items on a deleted node shows MSG-004 without reloading the tree", async ({ browser, page, project, ramifold }) => {
  const otherContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await otherContext.route("**/*", (route) => new URL(route.request().url()).hostname === "127.0.0.1" ? route.fallback() : route.abort());
  const other = await otherContext.newPage();
  try {
    await openReranking(page);
    await openReranking(other);
    await deleteReranking(page);
    const before = await checksums(project.dir);
    const stdout = ramifold.stdout();
    const stderr = ramifold.stderr();
    const logPath = path.join(project.dir, ".ramifold", "local", "errors.log");
    const log = await fsp.readFile(logPath, "utf8").catch(() => "");

    await other.getByRole("button", { name: "Suggest sub-items" }).click();
    await expect(other.locator(".workspace__node > .banner").filter({ hasText: MESSAGE })).toBeVisible();
    await expect(other.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.3 Reranking, No result yet" })).toBeVisible();
    expect(await checksums(project.dir)).toEqual(before);
    expect(ramifold.stdout()).toBe(stdout);
    expect(ramifold.stderr()).toBe(stderr);
    expect(await fsp.readFile(logPath, "utf8").catch(() => "")).toBe(log);
    const axe = await new AxeBuilder({ page: other }).analyze();
    expect(axe.violations.map((violation) => violation.id)).toEqual([]);
    await test.info().attach("UI-003.error-suggest@1280.png", { body: await other.screenshot(), contentType: "image/png" });
  } finally {
    await otherContext.close();
  }
});

test.describe("with scenario slow_10s", () => {
  test.use({ ramifoldEnv: { RAMIFOLD_FAKE_SCENARIO: "slow_10s" } });

  test("UI-003.error (DER-61-02): Move up after an own summary ended on the deleted node shows MSG-004 only once", async ({ browser, page }) => {
    const otherContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await otherContext.route("**/*", (route) => new URL(route.request().url()).hostname === "127.0.0.1" ? route.fallback() : route.abort());
    const other = await otherContext.newPage();
    try {
      await openReranking(page);
      await openReranking(other);
      await other.getByRole("button", { name: "Summarize with AI" }).click();
      await expect(other.getByRole("status").filter({ hasText: "AI request running in 2.3 Reranking" })).toBeVisible();
      await deleteReranking(page);
      const banner = other.locator(".workspace__node > .banner").filter({ hasText: MESSAGE });
      await expect(banner).toHaveCount(1);

      await other.getByRole("button", { name: "Move up", exact: true }).click();
      await expect(other.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.3 Reranking, No result yet" })).toHaveCount(0);
      await expect(banner).toHaveCount(1);
      const axe = await new AxeBuilder({ page: other }).analyze();
      expect(axe.violations.map((violation) => violation.id)).toEqual([]);
    } finally {
      await otherContext.close();
    }
  });

  test("UI-003.error (DER-61-04): a chat request that ends because its node was deleted shows MSG-004", async ({ browser, page }) => {
    const otherContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await otherContext.route("**/*", (route) => new URL(route.request().url()).hostname === "127.0.0.1" ? route.fallback() : route.abort());
    const other = await otherContext.newPage();
    try {
      await openReranking(page);
      await openReranking(other);
      await other.getByRole("textbox", { name: "Message" }).fill("Cross-Encoder verwenden?");
      await other.getByRole("button", { name: "Send", exact: true }).click();
      await expect(other.getByRole("status").filter({ hasText: "AI request running in 2.3 Reranking" })).toBeVisible();
      await deleteReranking(page);

      await expect(other.getByRole("status").filter({ hasText: "AI request running in 2.3 Reranking" })).toHaveCount(0);
      const banner = other.locator(".workspace__node > .banner").filter({ hasText: MESSAGE });
      await expect(banner).toHaveCount(1);
      await expect(banner).toHaveAttribute("role", "alert");
      await expect(banner.locator('[data-icon="error"]')).toHaveCount(1);
      await expect(other.getByRole("heading", { level: 1, name: "2.3 Reranking" })).toBeVisible();
      const axe = await new AxeBuilder({ page: other }).analyze();
      expect(axe.violations.map((violation) => violation.id)).toEqual([]);
      await other.screenshot({ path: test.info().outputPath("UI-003.error-chat-end@1280.png") });
    } finally {
      await otherContext.close();
    }
  });

  test("UI-003.error (DER-61-04): a chat request on a deleted node that is no longer shown ends without a message", async ({ browser, page }) => {
    const otherContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await otherContext.route("**/*", (route) => new URL(route.request().url()).hostname === "127.0.0.1" ? route.fallback() : route.abort());
    const other = await otherContext.newPage();
    try {
      await openReranking(page);
      await openReranking(other);
      await other.getByRole("textbox", { name: "Message" }).fill("Cross-Encoder verwenden?");
      await other.getByRole("button", { name: "Send", exact: true }).click();
      await expect(other.getByRole("status").filter({ hasText: "AI request running in 2.3 Reranking" })).toBeVisible();
      await other.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.4 Evaluation, No result yet" }).click();
      await expect(other.getByRole("heading", { level: 1, name: "2.4 Evaluation" })).toBeVisible();
      await deleteReranking(page);

      await expect(other.getByRole("status").filter({ hasText: "AI request running in 2.3 Reranking" })).toHaveCount(0);
      await expect(other.getByRole("heading", { level: 1, name: /Evaluation$/ })).toBeVisible();
      await expect(other.getByRole("alert").filter({ hasText: MESSAGE })).toHaveCount(0);
      const axe = await new AxeBuilder({ page: other }).analyze();
      expect(axe.violations.map((violation) => violation.id)).toEqual([]);
    } finally {
      await otherContext.close();
    }
  });
});
