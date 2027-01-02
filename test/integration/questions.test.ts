import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths, type AreaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";

// The AI asks the planner a question over MCP (#558): the simulated Claude Code calls the tool in the running server.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9P0P1";
const NODE = "01JDQ7Z8M3A6Y2W4X5V7T9P010";
const AT = "2026-12-30T09:00:00.000Z";
const init = { type: "init" };
const reply = { type: "reply", text: "I need one decision.", parts: 1, partMs: 10 };
const option = (label: string, description: string, recommended = false) => ({ label, description, recommended });
const CAMP = [option("Festes Zeltcamp", "Betten sind vorhanden.", true), option("Eigenes Zelt", "Günstiger.")];
const ask = (question: string, options = CAMP) => ({ type: "ask", questions: [{ question, options }] });
const RECORDED = {
  isError: false,
  text: "Recorded. Ramifold shows the questions below your answer. End your answer now. Do not repeat the questions and do not assume answers.",
};

let projectFolder: string;
let paths: AreaPaths;
let recordDir: string;
let t: TestApp;

/** The actions of fake-claude for the runs 1, 2, … of the test; then the plain answer. */
const scenario = (...runs: unknown[][]) =>
  fsp.writeFile(
    path.join(projectFolder, "scenario.json"),
    JSON.stringify({ requests: runs.map((actions) => ({ actions })), default: { actions: [init, reply] } }),
  );

beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-questions-")));
  paths = areaPaths(projectFolder);
  recordDir = path.join(projectFolder, "record");
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, { planId: PLAN_ID, createdAt: AT, nodes: [{ id: NODE, parentId: null, title: "Übernachtung", position: "a0" }] });
  await fsp.mkdir(paths.localTmp, { recursive: true });
  await fsp.writeFile(paths.consentJson, JSON.stringify({ confirmedAt: AT, noticeVersion: 1 }));
  await scenario();
  vi.stubEnv("RAMIFOLD_FAKE_RECORD_DIR", recordDir);
  vi.stubEnv("RAMIFOLD_FAKE_SCENARIO_FILE", path.join(projectFolder, "scenario.json"));
  t = await startTestApp({ projectFolder });
});

afterEach(async () => {
  await t.close();
  vi.unstubAllEnvs();
  await fsp.rm(projectFolder, { recursive: true, force: true });
});

const nodeUrl = `/api/plans/${PLAN_ID}/nodes/${NODE}`;

const openWindow = () => t.windowHub.open({ write: () => true, on: () => undefined });
async function request(method: "GET" | "POST", url: string, body?: unknown, windowId = openWindow()) {
  const headers = {
    host: t.host,
    "x-ramifold-instance": TEST_INSTANCE_ID,
    "x-ramifold-window": windowId,
    ...(method === "GET" ? {} : { "content-type": "application/json", "x-ramifold-request-id": crypto.randomUUID() }),
  };
  const response = await t.app.inject({ method, url, headers, payload: body === undefined ? undefined : JSON.stringify(body) });
  return { status: response.statusCode, body: response.json() as Record<string, unknown> };
}
/** A request that must succeed; the parsed body. */
async function call(method: "GET" | "POST", url: string, body?: unknown): Promise<Record<string, unknown>> {
  const response = await request(method, url, body);
  expect(response.status, `${method} ${url}: ${JSON.stringify(response.body)}`).toBeLessThan(300);
  return response.body;
}
const ended = () => vi.waitFor(() => expect(t.aiRequestCoordinator.running).toBeNull(), { timeout: 15_000, interval: 20 });
async function send(text: string): Promise<void> {
  await call("POST", `${nodeUrl}/chat/messages`, { text });
  await ended();
}

type Run = { args: string[]; stdin: string; context: string; toolResults?: Array<{ isError: boolean; text: string }> };
const record = async (run: number) => JSON.parse(await fsp.readFile(path.join(recordDir, `${run}.json`), "utf8")) as Run;

describe("the tool ask_questions (#558)", () => {
  it("AC-23: after a rejected call the AI can correct it", async () => {
    await scenario([init, reply, ask("Wie?", CAMP.slice(0, 1)), ask("Wie wollt ihr übernachten?")]);
    await send("Plane die Reise");
    const [rejected, recorded] = (await record(1)).toolResults!;
    expect(rejected).toMatchObject({ isError: true, text: expect.stringMatching(/^Rejected: .*options/) });
    expect(recorded).toEqual(RECORDED);
  });

  it("AC-24: suggestions and summary have the tool, but reject the call and end as usual", async () => {
    const demo = { type: "reply", parts: 1, partMs: 10 };
    const run = [init, ask("Wie wollt ihr übernachten?"), demo];
    await scenario([init, reply], run, run);
    // Before the chat request: its event comes only after `ended`.
    const finished = vi.spyOn(t.windowHub, "aiRequestFinished");
    await send("Hello");
    await call("POST", `${nodeUrl}/suggestions/request`, {});
    await ended();
    await call("POST", `${nodeUrl}/summary/request`, { replaceConfirmed: true });
    await ended();
    await vi.waitFor(() => expect(finished).toHaveBeenCalledTimes(3));
    for (const [event] of finished.mock.calls) expect(event).toMatchObject({ outcome: "complete" });
    for (const number of [2, 3]) {
      expect((await record(number)).toolResults).toEqual([{ isError: true, text: expect.stringContaining("The question was not recorded.") }]);
    }
  });
});
