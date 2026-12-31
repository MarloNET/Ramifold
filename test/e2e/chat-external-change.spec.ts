import fsp from "node:fs/promises";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import type { TempProject } from "../helpers/temp-project";
import { expect, expectMessage, ramifoldTest as test } from "./fixtures";

// The chat at a change from outside (task #142, story #64): sending after a change by hand reaches no agent, shows
// MSG-005 and keeps the message in the field; a change by hand during a running answer shows the answer with the mark
// "not saved" (MSG-012, symbol circle-x) and writes nothing more. fake-claude `slow_10s` (10 parts of 1 s each).
// docs/ux/screens/UI-003-workspace/screen.md (Send, read-only, "Marken an Nachrichten"); TechSpec 2.7, 2.12.
// AC-REQ-074-04, AC-REQ-074-05, DER-64-01, DER-64-02.

test.use({
  ramifoldEnv: async ({ project }, use) => use({ RAMIFOLD_FAKE_RECORD_DIR: path.join(project.dir, "record"), RAMIFOLD_FAKE_SCENARIO: "slow_10s" }),
  // The browser logs the 409 answer of "Send" as a console error.
  expectedConsoleErrors: [/status of 409/],
});

const RAG = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RSP1",
  title: "Eigenes produktives RAG",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RSA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RSA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RSA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RSA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RSA4",
};
const QUESTION = "Welche Modelle sind lokal nutzbar?";
const MSG_005 =
  '"Eigenes produktives RAG" was changed outside Ramifold. What this window shows may be out of date. Nothing was saved, and this project is read-only until you restart Ramifold. Copy any text you want to keep now: restarting discards everything that is not saved, including the text in this window. Reloading this window is not enough. Then restart Ramifold in the terminal to load the changed version.';

async function seed(project: TempProject) {
  await writeSeedArea(project.dir);
  await writeSeedPlan(project.dir, {
    planId: RAG.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: RAG.root, parentId: null, title: RAG.title, position: "a0" },
      { id: RAG.n1, parentId: RAG.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: RAG.n2, parentId: RAG.root, title: "Retrieval", position: "a1" },
      { id: RAG.n21, parentId: RAG.n2, title: "Chunking", position: "a0" },
      { id: RAG.n22, parentId: RAG.n2, title: "Embedding-Modell", position: "a1" },
    ],
  });
  const local = areaPaths(project.dir).local;
  await fsp.mkdir(local, { recursive: true });
  await fsp.writeFile(path.join(local, "consent.json"), JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
}

const planDir = (project: TempProject) => areaPaths(project.dir).planDir(RAG.planId);
const errorLog = (project: TempProject) => fsp.readFile(areaPaths(project.dir).errorsLog, "utf8").catch(() => "");
const agentRequests = async (project: TempProject) =>
  (await fsp.readdir(path.join(project.dir, "record")).catch(() => [] as string[])).filter((name) => /^\d+\.json$/.test(name));

/** Changes the title of 2.1 in its file, as an editor would. */
async function changeByHand(project: TempProject) {
  const file = path.join(planDir(project), "nodes", `${RAG.n21}.json`);
  const node = JSON.parse(await fsp.readFile(file, "utf8")) as Record<string, unknown>;
  await fsp.writeFile(file, `${JSON.stringify({ ...node, title: "Chunking (von Hand)" }, null, 2)}\n`);
}

const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const windowBanner = (page: Page) => page.locator(".banner-strip > .banner");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const message = (page: Page) => page.getByRole("textbox", { name: "Message" });
const chatLog = (page: Page) => page.getByRole("log", { name: "Chat" });

async function openEmbeddingModel(page: Page) {
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${RAG.planId}`);
  await consent;
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.2 Embedding-Modell, No result yet", exact: true }).click();
  await expect(heading(page)).toHaveText("2.2 Embedding-Modell");
}

/** MSG-005 with the error symbol and, when given, the line "Affected: …". */
async function expectMsg005(page: Page, affected: string | null) {
  const banner = windowBanner(page);
  await expect(banner).toHaveAttribute("role", "alert");
  await expect(banner.locator("[data-icon]")).toHaveAttribute("data-icon", "error");
  await expect(banner.locator("p").first()).toHaveText(MSG_005);
  if (affected === null) await expect(banner.locator("p")).toHaveCount(1);
  else await expect(banner.locator("p").nth(1)).toHaveText(`Affected: ${affected}`);
}

async function expectNoAxeViolations(page: Page) {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(" ")) }))).toEqual([]);
}

async function attachScreenshot(page: Page, state: string) {
  const { width } = page.viewportSize()!;
  await test.info().attach(`${state}@${width}.png`, { body: await page.screenshot(), contentType: "image/png" });
}

test("AC-REQ-074-04, DER-64-01 (UI-003 Send, read-only): after a change by hand, Send in 2.2 reaches no agent, MSG-005 names 2.2, the message stays in the field; no error log entry", async ({
  page,
  project,
}) => {
  await seed(project);
  await openEmbeddingModel(page);
  await changeByHand(project);
  const afterChange = await checksums(planDir(project));

  await message(page).fill(QUESTION);
  const answer = page.waitForResponse((response) => response.url().endsWith("/chat/messages"));
  await button(page, "Send").click();
  expect((await answer).status()).toBe(409);

  await expectMsg005(page, "2.2 Embedding-Modell");
  await expectMessage(message(page), QUESTION);
  await expect(button(page, "Send")).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByText("No messages yet.")).toBeVisible();
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-003.read-only-send");

  expect(await agentRequests(project)).toEqual([]);
  expect(await checksums(planDir(project))).toEqual(afterChange);
  expect(await errorLog(project)).toBe("");
});

test("AC-REQ-074-05, DER-64-02 (UI-003 read-only, MSG-012): a change by hand during the 10 s of the answer: the answer shows in full with the mark not saved (circle-x), MSG-005 stands, the checksums match the state after the change; no error log entry", async ({
  page,
  project,
}) => {
  await seed(project);
  await openEmbeddingModel(page);
  await message(page).fill(QUESTION);
  await button(page, "Send").click();
  const log = chatLog(page);
  await expect(log.getByRole("heading", { name: "Simulated answer" })).toBeVisible();
  await expect(log.getByRole("status")).toBeVisible();

  await changeByHand(project);
  const afterChange = await checksums(planDir(project));

  // The answer arrives in full (slow_10s) and the run ends.
  // Hang limit above the central 15 s (TechSpec 4.1 (a)): waits for the end of an AI run of 5 s to 10 s.
  await expect(log.getByRole("status")).toHaveCount(0, { timeout: 20_000 });
  const answer = log.locator('.chat-message[data-sender="ai"]');
  await expect(answer).toHaveCount(1);
  await expect(answer.getByRole("link", { name: "Claude Code docs" })).toBeVisible();
  const mark = answer.locator('.status-badge[data-kind="not_saved"]');
  await expect(mark).toHaveText("not saved – The project was changed outside Ramifold.");
  await expect(mark.locator("[data-icon]")).toHaveAttribute("data-icon", "error");
  await expect(mark.locator("svg")).toHaveClass(/lucide-circle-x/);
  await expect(answer.getByRole("button", { name: "Send again" })).toHaveCount(0);
  await expect(log.locator('.chat-message[data-sender="you"]')).toContainText(QUESTION);
  await expectMsg005(page, null);
  await expect(button(page, "Send")).toHaveAttribute("aria-disabled", "true");
  await expectNoAxeViolations(page);
  await attachScreenshot(page, "UI-003.read-only-msg-012");

  expect(await agentRequests(project)).toHaveLength(1);
  expect(await checksums(planDir(project))).toEqual(afterChange);
  expect(await errorLog(project)).toBe("");
});
