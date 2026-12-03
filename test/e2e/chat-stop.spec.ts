import { execFile } from "node:child_process";
import fsp from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import AxeBuilder from "@axe-core/playwright";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest } from "./fixtures";

// AC-REQ-021-01, DER-46-01: UI-003 running and aborted states (TechSpec 2.7).
const test = ramifoldTest;
test.use({ ramifoldEnv: { RAMIFOLD_FAKE_SCENARIO: "parts_5x2s" } });

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RSP1";
const NODE_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RSA0";

async function seed(folder: string) {
  await writeSeedArea(folder);
  await writeSeedPlan(folder, {
    planId: PLAN_ID,
    createdAt: "2026-11-24T09:00:00.000Z",
    nodes: [{ id: NODE_ID, parentId: null, title: "Stop test", position: "a0" }],
  });
  await fsp.mkdir(path.join(folder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(folder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

async function open(page: import("@playwright/test").Page) {
  await page.goto(`/plans/${PLAN_ID}`);
  await expect(page.getByRole("heading", { level: 1, name: "Stop test" })).toBeVisible();
}

async function expectAccessible(page: import("@playwright/test").Page) {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
}

async function processesWith(requestId: string): Promise<string[]> {
  const { stdout } = await promisify(execFile)("ps", ["-eo", "pid=,args="]);
  return stdout.split("\n").filter((line) => line.includes(requestId) && !line.includes("ps -eo"));
}

test("UI-003.running and UI-003.aborted: Stop keeps the shown part, marks it aborted, frees Send and is local to the requesting window", async ({ page, context, project }, testInfo) => {
  await seed(project.dir);
  const other = await context.newPage();
  await open(page);
  await open(other);

  await page.getByRole("textbox", { name: "Message" }).fill("First question");
  const firstStarted = page.waitForResponse((response) => response.url().endsWith("/chat/messages") && response.status() === 202);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  const { requestId } = await (await firstStarted).json() as { requestId: string };
  const answer = page.getByRole("log").locator('.chat-message[data-sender="ai"]');
  await expect(answer).toContainText("AI request running in Stop test");
  await expect(answer).toContainText("Simulated answer", { timeout: 8_000 });
  await expect(answer.getByRole("button", { name: "Stop" })).toBeVisible();
  await expect(other.getByRole("button", { name: "Stop" })).toHaveCount(0);
  await expectAccessible(page);
  await page.screenshot({ path: testInfo.outputPath("UI-003.running@1280.png") });

  const shownPart = await answer.locator(".markdown").textContent();
  expect(await processesWith(requestId)).toHaveLength(1);
  await answer.getByRole("button", { name: "Stop" }).click();
  await expect(answer).toContainText("aborted");
  await expect(answer.locator('[data-kind="aborted"]')).toContainText("You stopped the request.");
  await expect(answer.locator('[data-icon="aborted"]')).toBeVisible();
  await expect(answer).toContainText(shownPart!);
  await expect(answer.getByRole("button", { name: "Stop" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Send again" })).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expectAccessible(page);
  await page.screenshot({ path: testInfo.outputPath("UI-003.aborted@1280.png") });
  expect(await processesWith(requestId)).toEqual([]);

  const files = await fsp.readdir(path.join(project.dir, ".ramifold", "plans", PLAN_ID, "chats"));
  const chat = await fsp.readFile(path.join(project.dir, ".ramifold", "plans", PLAN_ID, "chats", files[0]!), "utf8");
  const end = chat.split("\n").filter(Boolean).map((line) => JSON.parse(line) as Record<string, unknown>).find((line) => line.t === "ai_end");
  expect(end).toMatchObject({ status: "aborted", cause: "aborted_by_planner" });
  const sessions = JSON.parse(await fsp.readFile(path.join(project.dir, ".ramifold", "local", "sessions.json"), "utf8"));
  expect(Object.values(sessions.sessions)[0]).toMatchObject({ knownThroughMessageId: end!.id });

  await page.getByRole("textbox", { name: "Message" }).fill("Next question");
  await expect(page.getByRole("button", { name: "Send", exact: true })).not.toHaveAttribute("aria-disabled", "true");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByRole("log")).toContainText("Next question");
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  await page.getByRole("button", { name: "Stop" }).click();
  await other.close();
});

test.describe("hang", () => {
  test.use({ ramifoldEnv: { RAMIFOLD_FAKE_SCENARIO: "hang" } });

  test("UI-003.running: Stop is available before the first text part and frees the request", async ({ page, project }) => {
    await seed(project.dir);
    await open(page);
    await page.getByRole("textbox", { name: "Message" }).fill("Hanging question");
    const started = page.waitForResponse((response) => response.url().endsWith("/chat/messages") && response.status() === 202);
    await page.getByRole("button", { name: "Send", exact: true }).click();
    const { requestId } = await (await started).json() as { requestId: string };
    await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
    expect(await processesWith(requestId)).toHaveLength(1);
    await expectAccessible(page);
    await page.getByRole("button", { name: "Stop" }).click();
    await expect(page.getByRole("log")).toContainText("aborted");
    expect(await processesWith(requestId)).toEqual([]);
    await expect(page.getByRole("button", { name: "Send", exact: true })).toHaveAttribute("aria-disabled", "true");
    await expectAccessible(page);
  });
});
