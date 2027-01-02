import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths, type AreaPaths } from "../../src/server/area/area-paths";
import { applyResultChangeResponseSchema, discardResultChangeResponseSchema } from "../../src/shared/api-schemas";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { errnoError } from "../helpers/fault-fs";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";

// The AI proposes a change of the result over MCP (#547): the simulated Claude Code calls the tool in the running
// server; the last recorded call is saved with a complete answer and never changes the result itself. The planner
// applies or discards it.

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
const detail = async () => (await call("GET", nodeUrl)) as unknown as NodeDetail;
const save = (content: string, status: "concept" | "fixed" = "concept") =>
  call("POST", `${nodeUrl}/results`, { status, content, basis: "empty", aiDraftId: null });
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
    expect(t.ramifoldTools.accepts(token)).toBe(true);
    await release();
    await ended();
    expect(await toolResults(1)).toEqual([RECORDED]);
    await vi.waitFor(async () => expect(await fsp.readdir(paths.localTmp)).toEqual([]));
    expect(t.ramifoldTools.accepts(token)).toBe(false);
    await vi.waitFor(() => expect(t.errorLines).toHaveLength(1));
    const log = await vi.waitFor(() => fsp.readFile(paths.errorsLog, "utf8"));
    for (const text of [JSON.stringify(await record(1)), t.errorLines.join("\n"), log, JSON.stringify(await chatLines())]) expect(text).not.toContain(token);
  });

  it("AC-25: suggestions and summary have the tools of the chat, but their calls are rejected and the request ends as usual", async () => {
    // Without a text of their own the replies are the demo answers for the task.
    const demo = { type: "reply", parts: 1, partMs: 10 };
    const run = [init, { type: "propose", content: "New" }, demo];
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

describe("Apply and Discard of a proposed change (#547)", () => {
  type Change = { id: string; state: string; before: string | null; after: string };
  const UNKNOWN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9P0ZZ";
  const changeUrl = (id: string, action: "apply" | "discard") => `${nodeUrl}/result-changes/${id}/${action}`;
  const apply = (id: string, windowId?: string) => request("POST", changeUrl(id, "apply"), {}, windowId);
  const discard = (id: string, windowId?: string) => request("POST", changeUrl(id, "discard"), {}, windowId);
  const error = (code: string, details?: unknown) => ({ status: 409, body: { error: details === undefined ? { code } : { code, details } } });
  const notOpen = error("result_change_not_open");
  const locked = (reason: string) => error("result_locked", { reason });

  /** The proposed changes of the chat in their order, as the web view gets them. */
  const proposals = async () => (await detail()).chat.entries.flatMap((entry) => (entry.resultChange ? [entry.resultChange as Change] : []));
  const states = async () => (await proposals()).map(({ state }) => state);
  /** An answer that proposes `content`; the id of the proposal. */
  async function propose(content = "Cost: 50"): Promise<string> {
    await scenario(...Array.from({ length: 9 }, () => [init, { type: "propose", content }, reply]));
    await send("Change it");
    return (await proposals()).at(-1)!.id;
  }
  async function versions(): Promise<Array<Record<string, unknown>>> {
    const dir = path.join(paths.planDir(PLAN_ID), "results", NODE);
    const files = (await fsp.readdir(dir)).sort();
    return Promise.all(files.map(async (file) => JSON.parse(await fsp.readFile(path.join(dir, file), "utf8")) as Record<string, unknown>));
  }
  async function restart(): Promise<void> {
    await t.close();
    t = await startTestApp({ projectFolder });
  }
  const files = async () => ({ versions: await versions(), chat: await chatLines() });
  /** The action is refused with exactly this answer and changes no file. */
  async function refused(action: () => ReturnType<typeof request>, answer: unknown): Promise<void> {
    const before = await files();
    expect(await action()).toEqual(answer);
    expect(await files()).toEqual(before);
  }

  it("Apply saves exactly one new version as concept with the proposed text; applied also after a restart; the AI draft stays", async () => {
    const id = await propose("Cost: $& 50");
    const draft = { draftId: "01JDQ7Z8M3A6Y2W4X5V7T9P0D1", content: "Draft", createdAt: AT };
    t.aiDraftStore.set(PLAN_ID, NODE, draft);
    const windowId = openWindow();
    const chat = await chatLines();

    const { status, body } = await apply(id, windowId);

    expect(status).toBe(200);
    expect(applyResultChangeResponseSchema.strict().parse(body)).toEqual(body);
    const saved = await versions();
    expect(saved).toHaveLength(2);
    expect(saved[1]).toEqual({ id: expect.any(String), nodeId: NODE, status: "concept", content: "Cost: $& 50", createdAt: expect.any(String), change: { id, kind: "apply" } });
    const node = await detail();
    expect(body).toEqual({
      result: { versionId: saved[1]!.id, status: "concept", content: "Cost: $& 50", savedAt: saved[1]!.createdAt },
      backflow: [],
      tree: [expect.objectContaining({ id: NODE, resultStatus: "concept", hasAiDraft: true })],
      chat: node.chat,
    });
    expect(node.result).toEqual(body.result);
    expect(await proposals()).toEqual([expect.objectContaining({ id, state: "applied", before: "Cost: 40", after: "Cost: $& 50" })]);
    expect(await chatLines()).toEqual(chat);
    expect(t.aiDraftStore.get(PLAN_ID, NODE)).toEqual(draft);
    expect(t.editLockRegistry.view(PLAN_ID, NODE, windowId)).toBe("free");

    await restart();
    expect(await states()).toEqual(["applied"]);
    expect((await detail()).result).toEqual(body.result);
  });

  it("Apply creates the first result of a node", async () => {
    await fsp.rm(path.join(paths.planDir(PLAN_ID), "results"), { recursive: true });
    const id = await propose();
    expect(await apply(id)).toMatchObject({ status: 200, body: { result: { status: "concept", content: "Cost: 50" } } });
    expect(await versions()).toHaveLength(1);
  });

  it("two Apply at the same time: one is 200, the other 409, and there is one new version", async () => {
    const id = await propose();
    const answers = await Promise.all([apply(id), apply(id)]);
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(answers.find(({ status }) => status === 409)).toEqual(notOpen);
    expect(await versions()).toHaveLength(2);
  });

  it("AC-16: an outdated proposal cannot be applied; with the old text again it can", async () => {
    const id = await propose();
    await save("Cost: 45");
    expect(await states()).toEqual(["outdated"]);
    await refused(() => apply(id), notOpen);
    await save("Cost: 40");
    expect(await apply(id)).toMatchObject({ status: 200 });
  });

  it("AC-19: a replaced proposal can neither be applied nor discarded; the newer one can", async () => {
    const first = await propose();
    const second = await propose("Cost: 60");
    expect(await states()).toEqual(["replaced", "open"]);
    await refused(() => apply(first), notOpen);
    await refused(() => discard(first), notOpen);
    expect(await apply(second)).toMatchObject({ status: 200, body: { result: { content: "Cost: 60" } } });
  });

  it("an applied, a discarded and an unknown proposal can neither be applied nor discarded", async () => {
    const applied = await propose();
    expect((await apply(applied)).status).toBe(200);
    const discarded = await propose("Cost: 60");
    expect((await discard(discarded)).status).toBe(200);
    for (const id of [applied, discarded, UNKNOWN_ID]) {
      await refused(() => apply(id), notOpen);
      await refused(() => discard(id), notOpen);
    }
  });

  it("a fixed plan is not changed without confirmation, fixed before or after the proposal; Discard goes", async () => {
    const before = await propose();
    await save("Cost: 40", "fixed");
    expect(await states()).toEqual(["open"]);
    await refused(() => apply(before), error("fixed_confirmation_required"));
    const after = await propose("Cost: 60");
    await refused(() => apply(after), error("fixed_confirmation_required"));
    expect((await discard(after)).status).toBe(200);
    expect((await detail()).result).toMatchObject({ status: "fixed", content: "Cost: 40" });
  });

  it("while a window edits the result or a summary runs, Apply is result_locked and the lock stays; Discard goes", async () => {
    const id = await propose();
    const [holder, other] = [openWindow(), openWindow()];
    t.editLockRegistry.acquire(PLAN_ID, NODE, holder);
    await refused(() => apply(id, holder), locked("this_window"));
    await refused(() => apply(id, other), locked("other_window"));
    t.editLockRegistry.setSummaryRunning(PLAN_ID, NODE);
    await refused(() => apply(id, holder), locked("summary_running"));
    t.editLockRegistry.clearSummaryRunning(PLAN_ID, NODE);
    expect(t.editLockRegistry.view(PLAN_ID, NODE, holder)).toBe("mine");
    expect((await discard(id, other)).status).toBe(200);
    expect(t.editLockRegistry.view(PLAN_ID, NODE, holder)).toBe("mine");
  });

  it("the state comes before the lock, the lock before the fixed plan", async () => {
    const id = await propose();
    await save("Cost: 40", "fixed");
    const windowId = openWindow();
    t.editLockRegistry.acquire(PLAN_ID, NODE, windowId);
    await refused(() => apply(UNKNOWN_ID, windowId), notOpen);
    await refused(() => apply(id, windowId), locked("this_window"));
  });

  it.each([
    ["the planner saves another text", () => {}, "Cost: 45", "concept", notOpen],
    ["the plan becomes fixed", () => {}, "Cost: 40", "fixed", error("fixed_confirmation_required")],
    ["a window takes the lock", () => t.editLockRegistry.acquire(PLAN_ID, NODE, openWindow()), "Cost: 40", "concept", locked("other_window")],
  ] as const)("checks in the write job: %s while Apply waits for it", async (_label, meanwhile, content, status, answer) => {
    const id = await propose();
    const write = t.areaStore.writeResultVersion.bind(t.areaStore);
    let go = () => undefined as void;
    const gate = new Promise<void>((resolve) => (go = resolve));
    const written = vi.spyOn(t.areaStore, "writeResultVersion").mockImplementation(async (...args) => {
      await gate;
      return write(...args);
    });
    const saving = save(content, status);
    await vi.waitFor(() => expect(written).toHaveBeenCalledTimes(1));
    const queued = vi.spyOn(t.planRegistry, "writeResultVersion");
    const applying = apply(id);
    await vi.waitFor(() => expect(queued).toHaveBeenCalledTimes(1));
    meanwhile();
    go();
    await saving;
    expect(await applying).toEqual(answer);
    expect(written).toHaveBeenCalledTimes(1);
  });

  it.each(["apply", "discard"] as const)("%s waiting for the deletion of its node is 404", async (action) => {
    const child = "01JDQ7Z8M3A6Y2W4X5V7T9P011";
    await t.close();
    const node = JSON.parse(await fsp.readFile(path.join(paths.planDir(PLAN_ID), "nodes", `${NODE}.json`), "utf8")) as object;
    await fsp.writeFile(path.join(paths.planDir(PLAN_ID), "nodes", `${child}.json`), JSON.stringify({ ...node, id: child, parentId: NODE }));
    t = await startTestApp({ projectFolder });
    const remove = t.areaStore.chatFilesByNode.bind(t.areaStore);
    let go = () => undefined as void;
    const gate = new Promise<void>((resolve) => (go = resolve));
    const removing = vi.spyOn(t.areaStore, "chatFilesByNode").mockImplementation(async (...args) => {
      await gate;
      return remove(...args);
    });
    const childUrl = `/api/plans/${PLAN_ID}/nodes/${child}`;
    const deletion = t.planRegistry.deleteNodes(PLAN_ID, child, () => [child]);
    await vi.waitFor(() => expect(removing).toHaveBeenCalledTimes(1));
    const loaded = vi.spyOn(t.planRegistry, "getLoaded");
    const answer = request("POST", `${childUrl}/result-changes/${UNKNOWN_ID}/${action}`, {});
    // The check before the job and the job itself.
    await vi.waitFor(() => expect(loaded).toHaveBeenCalledTimes(2));
    go();
    await deletion;
    expect(await answer).toMatchObject({ status: 404, body: { error: { code: "node_not_found" } } });
  });

  it("a read-only plan refuses both, also for a proposal that is not open; an unknown node is 404 before", async () => {
    const id = await propose();
    const file = path.join(paths.planDir(PLAN_ID), "nodes", `${NODE}.json`);
    await fsp.writeFile(file, (await fsp.readFile(file, "utf8")).replace("RAG", "RAG by hand"));
    const readOnly = error("plan_read_only", { planId: PLAN_ID, planTitle: "RAG" });
    // The first action finds the change from outside itself.
    for (const proposal of [id, UNKNOWN_ID]) {
      await refused(() => discard(proposal), readOnly);
      await refused(() => apply(proposal), readOnly);
    }
    for (const action of ["apply", "discard"]) {
      const answer = await request("POST", `/api/plans/${PLAN_ID}/nodes/${UNKNOWN_ID}/result-changes/${id}/${action}`, {});
      expect(answer).toMatchObject({ status: 404, body: { error: { code: "node_not_found" } } });
    }
  });

  it.each(["open", "outdated"])("Discard of an %s proposal writes result_change_end; discarded also after a restart", async (state) => {
    const id = await propose();
    if (state === "outdated") await save("Cost: 45");
    expect(await states()).toEqual([state]);
    const before = await files();

    const { status, body } = await discard(id);

    expect(status).toBe(200);
    expect(discardResultChangeResponseSchema.strict().parse(body)).toEqual(body);
    expect(body).toEqual({ chat: (await detail()).chat });
    expect(await files()).toEqual({ ...before, chat: [...before.chat, { t: "result_change_end", id, status: "discarded", at: expect.any(String) }] });
    expect(await states()).toEqual(["discarded"]);
    await restart();
    expect(await states()).toEqual(["discarded"]);
  });

  it("AC-21: after a failed write both are 500 save_failed and the proposal stays open", async () => {
    const id = await propose();
    const failed = { status: 500, body: { error: { code: "save_failed", details: { cause: "disk_full" } } } };
    const write = vi.spyOn(t.areaStore, "writeResultVersion").mockRejectedValue(errnoError("ENOSPC"));
    const append = vi.spyOn(t.areaStore, "appendChat").mockRejectedValue(errnoError("ENOSPC"));
    await refused(() => apply(id), failed);
    await refused(() => discard(id), failed);
    write.mockRestore();
    append.mockRestore();
    expect(await states()).toEqual(["open"]);
    expect((await apply(id)).status).toBe(200);
  });

  it.each(["apply", "discard"] as const)("%s goes while a chat request of the node runs", async (action) => {
    const id = await propose();
    await scenario([init, reply], [init, held()]);
    await post("And now?");
    await vi.waitFor(async () => expect((await chatLines()).at(-1)).toMatchObject({ t: "ai_text" }), { timeout: 15_000, interval: 20 });
    const { status, body } = await request("POST", changeUrl(id, action), {});
    expect(status).toBe(200);
    expect((body as { chat: NodeDetail["chat"] }).chat.entries.at(-1)).toMatchObject({ status: "running", text: "" });
    await release();
    await ended();
    expect(await states()).toEqual([action === "apply" ? "applied" : "discarded"]);
    expect((await detail()).chat.entries.at(-1)).toMatchObject({ status: "complete", text: reply.text });
  });

  it("accepts only the body {}", async () => {
    const id = await propose();
    for (const action of ["apply", "discard"] as const) {
      for (const body of [{ fixedConfirmed: true }, null, []]) {
        expect(await request("POST", changeUrl(id, action), body)).toMatchObject({ status: 400, body: { error: { code: "bad_request" } } });
      }
    }
    expect(await states()).toEqual(["open"]);
  });
});
