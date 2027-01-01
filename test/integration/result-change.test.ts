import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths, type AreaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { errnoError } from "../helpers/fault-fs";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";

// The AI proposes a change of the result over MCP (#547): the simulated Claude Code calls the tool in the running
// server; the last recorded call is saved with a complete answer and never changes the result itself.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9P0P1";
const NODE = "01JDQ7Z8M3A6Y2W4X5V7T9P010";
const V1 = "01JDQ7Z8M3A6Y2W4X5V7T9P0V1";
const AT = "2026-12-30T09:00:00.000Z";
const init = { type: "init" };
const reply = { type: "reply", text: "I propose 50.", parts: 1, partMs: 10 };
const edit = (oldText: string, newText: string) => ({ type: "propose", edits: [{ oldText, newText }] });
const RECORDED = { isError: false, text: "Recorded. Ramifold shows it to the planner after your answer. Do not say that it is saved." };
const networkError = { type: "error", message: "Connection error: fetch failed" };

let projectFolder: string;
let paths: AreaPaths;
let recordDir: string;
let releaseFile: string;
let t: TestApp;

/** The actions of fake-claude for the runs 1, 2, … of the test; then the plain answer. */
const scenario = (...runs: unknown[][]) =>
  fsp.writeFile(
    path.join(projectFolder, "scenario.json"),
    JSON.stringify({ requests: runs.map((actions) => ({ actions })), default: { actions: [init, reply] } }),
  );
/** An answer that waits after its first part until `release`. */
const held = () => ({ ...reply, parts: 2, holdAfter: 1, releaseFile });
const release = () => fsp.writeFile(releaseFile, "");

beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-result-change-")));
  paths = areaPaths(projectFolder);
  recordDir = path.join(projectFolder, "record");
  releaseFile = path.join(projectFolder, "release");
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: AT,
    nodes: [{ id: NODE, parentId: null, title: "RAG", position: "a0" }],
    results: [{ id: V1, nodeId: NODE, status: "concept", content: "Cost: 40", createdAt: AT }],
  });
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
type NodeDetail = { result: { versionId: string; content: string } | null; chat: { entries: Array<Record<string, unknown>> } };

/** A request that must succeed; the parsed body. */
async function call(method: "GET" | "POST", url: string, body?: unknown): Promise<Record<string, unknown>> {
  const headers = {
    host: t.host,
    "x-ramifold-instance": TEST_INSTANCE_ID,
    "x-ramifold-window": t.windowHub.open({ write: () => true, on: () => undefined }),
    ...(method === "GET" ? {} : { "content-type": "application/json", "x-ramifold-request-id": crypto.randomUUID() }),
  };
  const response = await t.app.inject({ method, url, headers, payload: body === undefined ? undefined : JSON.stringify(body) });
  expect(response.statusCode, `${method} ${url}: ${response.body}`).toBeLessThan(300);
  return response.json();
}
const detail = async () => (await call("GET", nodeUrl)) as unknown as NodeDetail;
const save = (content: string) => call("POST", `${nodeUrl}/results`, { status: "concept", content, basis: "empty", aiDraftId: null });
const post = (text: string) => call("POST", `${nodeUrl}/chat/messages`, { text });
const ended = () => vi.waitFor(() => expect(t.aiRequestCoordinator.running).toBeNull(), { timeout: 15_000, interval: 20 });
async function send(text: string): Promise<void> {
  await post(text);
  await ended();
}

type Run = { args: string[]; toolResults?: Array<{ isError: boolean; text: string }> };
const record = async (run: number) => JSON.parse(await fsp.readFile(path.join(recordDir, `${run}.json`), "utf8")) as Run;
const toolResults = async (run: number) => (await record(run)).toolResults;
const waitForToolResult = (run: number) =>
  vi.waitFor(async () => expect(await toolResults(run)).toHaveLength(1), { timeout: 15_000, interval: 20 });
async function chatLines(): Promise<Array<Record<string, unknown>>> {
  const dir = path.join(paths.planDir(PLAN_ID), "chats");
  const [file] = await fsp.readdir(dir);
  return (await fsp.readFile(path.join(dir, file!), "utf8")).trim().split("\n").map((line) => JSON.parse(line) as Record<string, unknown>);
}
const changes = async () => (await chatLines()).filter((line) => line.t === "result_change");

describe("a proposed change of the result (#547)", () => {
  it("is saved in the same write as ai_end; the result stays as it is", async () => {
    await scenario([init, edit("40", "45"), edit("40", "50"), reply]);
    const create = vi.spyOn(t.areaStore, "appendChat");
    await send("Make it 50");
    expect(await toolResults(1)).toEqual([RECORDED, RECORDED]);
    const end = create.mock.calls.map(([, , lines]) => lines).find((lines) => lines.some((line) => line.t === "ai_end"))!;
    const answerId = (end.find((line) => line.t === "ai_end") as { id: string }).id;
    expect(end.at(-1)).toEqual({
      t: "result_change",
      id: expect.stringMatching(/^[0-9A-Z]{26}$/),
      answerId,
      mode: "review",
      baseVersionId: V1,
      content: "Cost: 50",
      at: expect.any(String),
    });
    expect(await changes()).toHaveLength(1);
    const { result, chat } = await detail();
    expect(result).toMatchObject({ versionId: V1, content: "Cost: 40" });
    expect(chat.entries.at(-1)).toMatchObject({ resultChange: { mode: "review", state: "open", before: "Cost: 40", after: "Cost: 50" } });
  });

  it("an answer without a call proposes nothing", async () => {
    await send("What does it cost?");
    expect(await changes()).toEqual([]);
  });

  it("AC-17: after Stop there is no proposal, although the tool was called", async () => {
    await scenario([init, edit("40", "50"), held()]);
    const { requestId } = await post("Make it 50");
    await waitForToolResult(1);
    await call("POST", `/api/ai-requests/${String(requestId)}/abort`, {});
    await ended();
    expect(await toolResults(1)).toEqual([RECORDED]);
    expect((await chatLines()).at(-1)).toMatchObject({ t: "ai_end", status: "aborted" });
    expect(await changes()).toEqual([]);
  });

  it("AC-17: after an error there is no proposal", async () => {
    await scenario([init, edit("40", "50"), networkError]);
    await send("Make it 50");
    expect(await toolResults(1)).toEqual([RECORDED]);
    expect((await chatLines()).at(-1)).toMatchObject({ t: "ai_end", status: "incomplete" });
    expect(await changes()).toEqual([]);
  });

  it("AC-17: with an answer that could not be saved there is no proposal, also not with the next one", async () => {
    await scenario([init, edit("40", "50"), reply]);
    const append = vi.spyOn(t.areaStore, "appendChat").mockRejectedValue(errnoError("EIO"));
    await send("Make it 50");
    expect(await toolResults(1)).toEqual([RECORDED]);
    append.mockRestore();
    await send("And now?");
    expect(await changes()).toEqual([]);
  });

  it.each([
    ["edits", edit("Cost", "Price"), "Price: 45"],
    ["content", { type: "propose", content: "Price: 60" }, "Price: 60"],
  ])("AC-36: after the planner saved during the answer, the first call with %s is rejected and the new text stays", async (_label, propose, content) => {
    await scenario([init, held(), propose, propose]);
    await post("Rename it");
    await vi.waitFor(async () => expect(await record(1)).toBeDefined(), { timeout: 15_000, interval: 20 });
    await save("Cost: 45");
    await release();
    await ended();
    const [first, second] = (await toolResults(1))!;
    expect(first).toMatchObject({ isError: true });
    expect(first!.text).toMatch(/Cost: 45$/);
    expect(second).toEqual(RECORDED);
    const { result } = await detail();
    expect(result!.content).toBe("Cost: 45");
    expect(await changes()).toEqual([expect.objectContaining({ baseVersionId: result!.versionId, content })]);
  });

  it.each([
    ["without a call", [init, reply], undefined, []],
    ["with a call", [init, edit("40", "60"), reply], [RECORDED], ["Cost: 60"]],
  ])("after session_unknown only a call of the new run counts: %s", async (_label, secondRun, results, contents) => {
    await scenario([init, reply], [edit("40", "50"), { type: "session_unknown" }], secondRun);
    await send("Hello");
    await send("Change it");
    expect(await toolResults(2)).toEqual([RECORDED]);
    expect(await toolResults(3)).toEqual(results);
    expect((await changes()).map((line) => line.content)).toEqual(contents);
  });

  it('AC-37: a result with & " < > @ can be changed, and no escaped character is saved', async () => {
    await save('R&D "a" <b> me@x.org: 40');
    await scenario([init, edit("me&#64;x.org: 40", "you&#64;x.org: 50"), reply]);
    await send("Change it");
    expect(await changes()).toEqual([expect.objectContaining({ content: 'R&D "a" <b> you@x.org: 50' })]);
  });

  it("AC-23: the file with the token has mode 0600 and is gone after the request; the token is in no argument, line or log", async () => {
    await scenario([init, held(), edit("40", "50"), networkError]);
    const { requestId } = await post("Make it 50");
    const file = path.join(paths.localTmp, `${String(requestId)}.mcp.json`);
    expect((await fsp.stat(file)).mode & 0o777).toBe(0o600);
    const config = JSON.parse(await fsp.readFile(file, "utf8")) as { mcpServers: { ramifold: { url: string; headers: { Authorization: string } } } };
    expect(config.mcpServers.ramifold.url).toBe(`http://${t.host}/mcp`);
    const token = config.mcpServers.ramifold.headers.Authorization.replace("Bearer ", "");
    expect(t.resultTool.accepts(token)).toBe(true);
    await release();
    await ended();
    expect(await toolResults(1)).toEqual([RECORDED]);
    await vi.waitFor(async () => expect(await fsp.readdir(paths.localTmp)).toEqual([]));
    expect(t.resultTool.accepts(token)).toBe(false);
    await vi.waitFor(() => expect(t.errorLines).toHaveLength(1));
    const log = await vi.waitFor(() => fsp.readFile(paths.errorsLog, "utf8"));
    for (const text of [JSON.stringify(await record(1)), t.errorLines.join("\n"), log, JSON.stringify(await chatLines())]) expect(text).not.toContain(token);
  });

  it("AC-25: suggestions and summary have the tools of the chat, but their calls are rejected and the request ends as usual", async () => {
    // Without a text of their own the replies are the demo answers for the task.
    const demo = { type: "reply", parts: 1, partMs: 10 };
    const run = [init, { type: "propose", content: "New" }, demo];
    await scenario([init, reply], run, run);
    await send("Hello");
    const finished = vi.spyOn(t.windowHub, "aiRequestFinished");
    await call("POST", `${nodeUrl}/suggestions/request`, {});
    await ended();
    await call("POST", `${nodeUrl}/summary/request`, { replaceConfirmed: true });
    await ended();
    await vi.waitFor(() => expect(finished).toHaveBeenCalledTimes(2));
    for (const [event] of finished.mock.calls) expect(event).toMatchObject({ outcome: "complete" });
    const option = (run: Run, name: string) => run.args[run.args.indexOf(name) + 1];
    const chat = await record(1);
    for (const number of [2, 3]) {
      const other = await record(number);
      for (const name of ["--tools", "--allowedTools"]) expect(option(other, name)).toBe(option(chat, name));
      expect(other.toolResults).toEqual([expect.objectContaining({ isError: true })]);
    }
    expect((await detail()).result!.content).toBe("Cost: 40");
    expect(await changes()).toEqual([]);
  });
});
