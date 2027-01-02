import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths, type AreaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { errnoError } from "../helpers/fault-fs";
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

const networkError = { type: "error", message: "Connection error: fetch failed" };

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

type Questions = { id: string; state: string; questions: Array<{ question: string }> };
const entries = async () => ((await call("GET", nodeUrl)) as { chat: { entries: Array<Record<string, unknown>> } }).chat.entries;
/** The questions of the latest answer as the web view gets them. */
const latestQuestions = async () => (await entries()).findLast((entry) => entry.kind === "ai")!.questions as Questions | null;
async function chatLines(): Promise<Array<Record<string, unknown>>> {
  const dir = path.join(paths.planDir(PLAN_ID), "chats");
  const [file] = await fsp.readdir(dir);
  return (await fsp.readFile(path.join(dir, file!), "utf8")).trim().split("\n").map((line) => JSON.parse(line) as Record<string, unknown>);
}
const questionLines = async () => (await chatLines()).filter((line) => line.t === "questions");

describe("the tool ask_questions (#558)", () => {
  it("AC-23: after a rejected call the AI can correct it", async () => {
    await scenario([init, reply, ask("Wie?", CAMP.slice(0, 1)), ask("Wie wollt ihr übernachten?")]);
    await send("Plane die Reise");
    const [rejected, recorded] = (await record(1)).toolResults!;
    expect(rejected).toMatchObject({ isError: true, text: expect.stringMatching(/^Rejected: .*options/) });
    expect(recorded).toEqual(RECORDED);
    expect(await latestQuestions()).toEqual({
      id: expect.stringMatching(/^[0-9A-Z]{26}$/),
      state: "open",
      questions: [{ question: "Wie wollt ihr übernachten?", multiSelect: false, options: CAMP }],
    });
  });

  it("AC-12: of two recorded calls only the last one is shown", async () => {
    await scenario([init, ask("Erste?"), ask("Zweite?"), reply]);
    await send("Plane die Reise");
    expect((await record(1)).toolResults).toEqual([RECORDED, RECORDED]);
    expect(await latestQuestions()).toMatchObject({ questions: [{ question: "Zweite?" }] });
    expect(await questionLines()).toHaveLength(1);
  });

  it("the question is saved in the same write as ai_end, also without a text of the answer", async () => {
    await scenario([init, ask("Wie?"), { ...reply, text: "" }]);
    const append = vi.spyOn(t.areaStore, "appendChat");
    await send("Plane die Reise");
    const end = append.mock.calls.map(([, , lines]) => lines).find((lines) => lines.some((line) => line.t === "ai_end"))!;
    expect(end.slice(-2).map((line) => line.t)).toEqual(["questions", "ai_end"]);
    expect((await entries()).at(-1)).toMatchObject({ text: "", status: "complete", questions: { state: "open" } });
  });

  it("AC-11: after Stop there is no question, although the tool was called", async () => {
    await scenario([init, ask("Wie?"), { type: "hang" }]);
    const { requestId } = await call("POST", `${nodeUrl}/chat/messages`, { text: "Plane die Reise" });
    await vi.waitFor(async () => expect((await record(1)).toolResults).toEqual([RECORDED]), { timeout: 15_000, interval: 20 });
    await call("POST", `/api/ai-requests/${String(requestId)}/abort`, {});
    await ended();
    expect((await chatLines()).at(-1)).toMatchObject({ t: "ai_end", status: "aborted" });
    expect(await questionLines()).toEqual([]);
    expect(await latestQuestions()).toBeNull();
  });

  it("AC-11: after an error and with an answer that could not be saved there is no question, also not with the next one", async () => {
    await scenario([init, ask("Wie?"), networkError], [init, ask("Wie?"), reply]);
    await send("Plane die Reise");
    expect((await chatLines()).at(-1)).toMatchObject({ t: "ai_end", status: "incomplete" });
    const write = t.areaStore.appendChat.bind(t.areaStore);
    const append = vi.spyOn(t.areaStore, "appendChat").mockImplementation(async (...args) => {
      if (args[2].some((line) => line.t === "ai_end")) throw errnoError("EIO");
      return write(...args);
    });
    await send("Noch einmal");
    expect((await record(2)).toolResults).toEqual([RECORDED]);
    append.mockRestore();
    await send("Und jetzt?");
    expect(await questionLines()).toEqual([]);
  });

  it.each([
    ["without a call", [init, reply], null],
    ["with a call", [init, ask("Zweite?"), reply], { questions: [{ question: "Zweite?" }] }],
  ])("after session_unknown only a call of the new run counts: %s", async (_label, secondRun, shown) => {
    await scenario([init, reply], [ask("Erste?"), { type: "session_unknown" }], secondRun);
    await send("Hello");
    await send("Plane die Reise");
    expect((await record(2)).toolResults).toEqual([RECORDED]);
    if (shown === null) expect(await latestQuestions()).toBeNull();
    else expect(await latestQuestions()).toMatchObject(shown);
  });

  it("AC-26: a new session gets the question with its options in the history", async () => {
    await scenario([init, reply, ask("Wie wollt ihr übernachten?")], [{ type: "session_unknown" }]);
    await send("Plane die Reise");
    await send("Wie warm wird es nachts?");
    expect((await record(3)).context).toContain(
      [
        "I need one decision.",
        "<questions>",
        "- Wie wollt ihr übernachten?",
        "  - Festes Zeltcamp (recommended): Betten sind vorhanden.",
        "  - Eigenes Zelt: Günstiger.",
        "</questions></message>",
      ].join("\n"),
    );
    expect((await entries())[1]).toMatchObject({ questions: { state: "closed" } });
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
    expect(await questionLines()).toEqual([]);
  });
});
