import fsp from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest } from "../e2e/fixtures";

// Response times of the AI feedback (task #108, REQ-054): running indicator ≤ 1 s after sending, handoff to the
// coding agent ≤ 2 s, every delivered part ≤ 1 s after its delivery in the triggering window; 50 requests each.
// TechSpec 4.1 "Testordner und CI-Gate" (N-03, N-04) and 5 (REQ-054): not part of the CI gate; every series prints
// 95th percentile and maximum and fails above its limit, which only matters in the owner's manual run
// (`npm run build && npm run test:perf`) in the reference environment (Requirements section 7).
//
// Measurement: times are ms since epoch, taken with Date.now() in the browser and in fake-claude on the same machine.
// A probe in the page takes the click on "Send", the first appearance of the running indicator, and every change
// of the text of the running answer (DOM mutation, before the next paint). fake-claude with `timestamps` records
// when it received the request (`receivedAt`) and when it delivered each part (`deliveredAt`).

const { fakeScenarios } = (await import(path.resolve("tools/fake-claude/scenarios.mjs"))) as { fakeScenarios: Record<string, object> };

const REQUESTS = 50;
const LIMITS = { indicatorMs: 1_000, handoffMs: 2_000, partMs: 1_000 };

const scenarioFile = (projectDir: string) => path.join(projectDir, "scenario.json");
const recordDir = (projectDir: string) => path.join(projectDir, "record");
/** Switches the scenario of the simulated Claude Code; it applies from the next run on. */
const useScenario = (projectDir: string, scenario: object) => fsp.writeFile(scenarioFile(projectDir), JSON.stringify(scenario));

const test = ramifoldTest.extend({
  ramifoldEnv: async ({ project }, use) => {
    await useScenario(project.dir, fakeScenarios.timestamps!);
    await use({ RAMIFOLD_FAKE_RECORD_DIR: recordDir(project.dir), RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile(project.dir) });
  },
});

const PLAN = {
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RZP1",
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RZA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RZA1",
};
const QUESTION = "Welche Embedding-Modelle kommen in Frage?";
const RUNNING_TEXT = "AI request running in 1 Embedding-Modell";
const ROW_1 = "1 Embedding-Modell, No result yet";

async function seed(projectFolder: string) {
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN.planId,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: PLAN.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: PLAN.n1, parentId: PLAN.root, title: "Embedding-Modell", position: "a0", objective: "Welches Embedding-Modell nutzen wir?" },
    ],
  });
  // Data notice confirmed (TechSpec 2.11), so that Send sends at once.
  await fsp.mkdir(path.join(projectFolder, ".ramifold", "local"), { recursive: true });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "local", "consent.json"),
    JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }),
  );
}

type ProbeReading = { sentAt: number | null; indicatorAt: number | null; partsAt: number[] };
type ProbeWindow = { aiFeedbackProbe: { reset(answerIndex: number): void; read(): ProbeReading } };

/** Runs in the page before the app (addInitScript); self-contained, since Playwright serializes it. */
function installProbe(runningText: string) {
  let answerIndex = 0;
  let lastText = "";
  let reading: ProbeReading = { sentAt: null, indicatorAt: null, partsAt: [] };
  const aiMessages = () => document.querySelectorAll('[role="log"] .chat-message[data-sender="ai"]');
  (window as unknown as ProbeWindow).aiFeedbackProbe = {
    // Before each request: the running answer will be the AI message at `index` (0-based) in the chat.
    reset(index) {
      answerIndex = index;
      lastText = "";
      reading = { sentAt: null, indicatorAt: null, partsAt: [] };
    },
    read: () => reading,
  };
  document.addEventListener(
    "click",
    (event) => {
      if (reading.sentAt === null && event.target instanceof Element && event.target.closest(".chat-composer__send")) reading.sentAt = Date.now();
    },
    true,
  );
  new MutationObserver(() => {
    const now = Date.now();
    const answer = aiMessages()[answerIndex];
    if (reading.sentAt === null || answer === undefined) return;
    if (reading.indicatorAt === null && answer.querySelector('[role="status"]')?.textContent?.includes(runningText)) reading.indicatorAt = now;
    // Every delivered part changes the shown text of the answer once.
    const text = answer.querySelector(".markdown")?.textContent ?? "";
    if (text !== "" && text !== lastText) {
      lastText = text;
      reading.partsAt.push(now);
    }
  }).observe(document, { subtree: true, childList: true, characterData: true });
}

type Timestamps = { receivedAt: number; deliveredAt: number[] };

/** Times of request `n` recorded by fake-claude; written once its run has ended. */
async function recordedTimestamps(projectDir: string, n: number): Promise<Timestamps> {
  let timestamps: Timestamps | undefined;
  await expect
    .poll(async () => {
      const text = await fsp.readFile(path.join(recordDir(projectDir), `${n}.json`), "utf8").catch(() => "{}");
      timestamps = (JSON.parse(text) as { timestamps?: Timestamps }).timestamps;
      return timestamps !== undefined;
    }, { message: `record of request ${n} with timestamps` })
    .toBe(true);
  return timestamps!;
}

const chatLog = (page: Page) => page.getByRole("log");
const runningIndicator = (page: Page) => chatLog(page).getByRole("status").filter({ hasText: RUNNING_TEXT });

async function openNode1(page: Page) {
  await page.addInitScript(installProbe, RUNNING_TEXT);
  const consent = page.waitForResponse((response) => response.url().endsWith("/api/consent"));
  await page.goto(`/plans/${PLAN.planId}`);
  await consent;
  await page.mouse.move(900, 600);
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: ROW_1, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("1 Embedding-Modell");
}

type Measurement = { request: number; sentAt: number; indicatorAt: number; partsAt: number[] } & Timestamps;

/** Sends request `n` in the opened node, waits for its end, and returns the times of the browser and of fake-claude. */
async function sendAndMeasure(page: Page, projectDir: string, n: number, timeoutMs: number): Promise<Measurement> {
  // Each earlier request left one answer in the chat of the node.
  await page.evaluate((index) => (window as unknown as ProbeWindow).aiFeedbackProbe.reset(index), n - 1);
  await page.getByRole("textbox", { name: "Message" }).fill(`${QUESTION} (${n})`);
  const accepted = page.waitForResponse((response) => response.url().endsWith("/chat/messages"));
  await page.getByRole("button", { name: "Send", exact: true }).click();
  expect((await accepted).status(), `request ${n}`).toBe(202);
  const readProbe = () => page.evaluate(() => (window as unknown as ProbeWindow).aiFeedbackProbe.read());
  await expect.poll(async () => (await readProbe()).indicatorAt !== null, { message: `running indicator of request ${n}` }).toBe(true);
  await expect(runningIndicator(page)).toHaveCount(0, { timeout: timeoutMs });
  const timestamps = await recordedTimestamps(projectDir, n);
  const reading = await readProbe();
  return { request: n, sentAt: reading.sentAt!, indicatorAt: reading.indicatorAt!, partsAt: reading.partsAt, ...timestamps };
}

/** Prints 95th percentile and maximum of a series and checks the maximum against its limit. */
function evaluate(series: string, valuesMs: number[], limitMs: number) {
  const sorted = [...valuesMs].sort((a, b) => a - b);
  const p95 = sorted[Math.ceil(0.95 * sorted.length) - 1]!;
  const max = sorted[sorted.length - 1]!;
  const line = `${series}: n=${sorted.length}, p95=${p95} ms, max=${max} ms, limit ${limitMs} ms`;
  console.log(line);
  test.info().annotations.push({ type: "REQ-054", description: line });
  expect.soft(max, `${series}: no measurement above ${limitMs} ms`).toBeLessThanOrEqual(limitMs);
}

async function attachMeasurements(measurements: Measurement[]) {
  await test.info().attach("measurements.json", { body: JSON.stringify(measurements, null, 2), contentType: "application/json" });
}

test("REQ-054 running indicator ≤ 1 s and handoff to the coding agent ≤ 2 s over 50 requests (scenario timestamps)", async ({
  page,
  project,
}) => {
  test.setTimeout(5 * 60_000);
  await seed(project.dir);
  await openNode1(page);

  const measurements: Measurement[] = [];
  for (let n = 1; n <= REQUESTS; n++) measurements.push(await sendAndMeasure(page, project.dir, n, 10_000));
  await attachMeasurements(measurements);

  evaluate("Running indicator (sending → indicator shown)", measurements.map((m) => m.indicatorAt - m.sentAt), LIMITS.indicatorMs);
  evaluate("Handoff (sending → received by the simulated Claude Code)", measurements.map((m) => m.receivedAt - m.sentAt), LIMITS.handoffMs);
});

test("REQ-054 every answer part ≤ 1 s after its delivery in the triggering window over 50 requests (scenario parts_5x2s with timestamps)", async ({
  page,
  project,
}) => {
  test.setTimeout(20 * 60_000);
  await seed(project.dir);
  await useScenario(project.dir, { ...fakeScenarios.parts_5x2s, timestamps: true });
  await openNode1(page);

  const measurements: Measurement[] = [];
  for (let n = 1; n <= REQUESTS; n++) {
    const measurement = await sendAndMeasure(page, project.dir, n, 30_000);
    // The k-th change of the shown answer is the k-th part; otherwise the pairing below would be wrong.
    expect(measurement.partsAt, `request ${n}: one change of the shown answer per delivered part`).toHaveLength(measurement.deliveredAt.length);
    measurements.push(measurement);
  }
  await attachMeasurements(measurements);

  evaluate(
    "Answer parts (delivered → shown)",
    measurements.flatMap((m) => m.deliveredAt.map((deliveredAt, k) => m.partsAt[k]! - deliveredAt)),
    LIMITS.partMs,
  );
});
