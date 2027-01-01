import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths, type AreaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { referenceMarker } from "../../src/shared/node-references";
import { currentResultOf } from "../helpers/current-result";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";
import { withoutOutline } from "../helpers/plan-outline";

// When the node's own result goes with a message (#546), over the HTTP interface against the simulated Claude Code with
// recording: once after a change, in the same session and with an unchanged context.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9P0P1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9P000",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9P010",
  n11: "01JDQ7Z8M3A6Y2W4X5V7T9P011",
  n12: "01JDQ7Z8M3A6Y2W4X5V7T9P012",
  n13: "01JDQ7Z8M3A6Y2W4X5V7T9P013",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9P020",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9P021",
  n211: "01JDQ7Z8M3A6Y2W4X5V7T9P022",
  n2111: "01JDQ7Z8M3A6Y2W4X5V7T9P023",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9P024",
};
const AT = "2026-12-30T09:00:00.000Z";
const reply = { type: "reply", parts: 1, partMs: 10 };
const OK = { actions: [{ type: "init" }, reply] };

let projectFolder: string;
let paths: AreaPaths;
let recordDir: string;
let t: TestApp;

/** The steps of fake-claude for the requests 1, 2, … of the test; then the plain answer. */
async function scenario(requests: unknown[]): Promise<void> {
  await fsp.writeFile(path.join(projectFolder, "scenario.json"), JSON.stringify({ requests, default: OK }));
}

beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-current-result-")));
  paths = areaPaths(projectFolder);
  recordDir = path.join(projectFolder, "record");
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: AT,
    nodes: [
      { id: ID.root, parentId: null, title: "RAG", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen", position: "a0" },
      { id: ID.n11, parentId: ID.n1, title: "Wiki", position: "a0" },
      { id: ID.n12, parentId: ID.n1, title: "Tickets", position: "a1" },
      { id: ID.n13, parentId: ID.n1, title: "Mails", position: "a2" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", position: "a0" },
      { id: ID.n211, parentId: ID.n21, title: "Größe", position: "a0" },
      { id: ID.n2111, parentId: ID.n211, title: "Messung", position: "a0" },
      { id: ID.n22, parentId: ID.n2, title: "Reranking", position: "a1" },
    ],
  });
  await fsp.mkdir(paths.localTmp, { recursive: true });
  await fsp.writeFile(paths.consentJson, JSON.stringify({ confirmedAt: AT, noticeVersion: 1 }));
  await scenario([]);
  vi.stubEnv("RAMIFOLD_FAKE_RECORD_DIR", recordDir);
  vi.stubEnv("RAMIFOLD_FAKE_SCENARIO_FILE", path.join(projectFolder, "scenario.json"));
  t = await startTestApp({ projectFolder });
});

afterEach(async () => {
  await t.close();
  vi.unstubAllEnvs();
  await fsp.rm(projectFolder, { recursive: true, force: true });
});

const nodeUrl = (nodeId: string) => `/api/plans/${PLAN_ID}/nodes/${nodeId}`;

/** A request that must succeed; the parsed body. */
async function call(method: "GET" | "POST" | "PATCH" | "DELETE", url: string, body?: unknown): Promise<Record<string, unknown>> {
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

type Run = { stdin: string; context: string; resumeId: string | null; forked: boolean };
async function records(): Promise<Run[]> {
  const names = await fsp.readdir(recordDir).catch(() => [] as string[]);
  const runs = names.filter((name) => /^\d+\.json$/.test(name)).sort((a, b) => parseInt(a) - parseInt(b));
  return Promise.all(runs.map(async (name) => JSON.parse(await fsp.readFile(path.join(recordDir, name), "utf8")) as Run));
}

/** An AI request; resolves with its recorded run once it has ended. */
async function aiRequest(url: string, body: unknown): Promise<Run> {
  await call("POST", url, body);
  await vi.waitFor(() => expect(t.aiRequestCoordinator.running).toBeNull(), { timeout: 15_000, interval: 20 });
  return (await records()).at(-1)!;
}
const send = async (text: string) => {
  const run = await aiRequest(`${nodeUrl(ID.n21)}/chat/messages`, { text });
  expect(withoutOutline(run.stdin)).toBe(text);
  return run;
};
/** Saves the result of 2.1. */
const save = (content: string, status: "concept" | "fixed") =>
  call("POST", `${nodeUrl(ID.n21)}/results`, { status, content, basis: "empty", aiDraftId: null });
const concept = (content: string) => `<current-result status="concept, not fixed yet">${content}</current-result>`;
const readSessions = () => fsp.readFile(paths.sessionsJson, "utf8");

describe("own result with the next message (#546)", () => {
  it("AC-26: a saved result goes once, in the same session with an unchanged context", async () => {
    await save("Konzept A", "concept");
    const first = await send("F1");
    expect(currentResultOf(first.stdin)).toBe('<current-result status="concept, not fixed yet">Konzept A</current-result>');
    expect(first.context).not.toContain("Konzept A");
    await save("Konzept B", "concept");
    const second = await send("F2");
    expect(second.resumeId).not.toBeNull();
    expect(second.context).toBe(first.context);
    expect(second.stdin).toBe('<current-result status="concept, not fixed yet">Konzept B</current-result>\n\nF2');
    expect(await send("F3")).toMatchObject({ resumeId: second.resumeId, stdin: "F3" });
  });

  it("AC-27: after a compaction the result goes again without a change", async () => {
    await scenario([OK, { actions: [{ type: "init" }, { type: "compact" }, reply] }]);
    await save("Konzept A", "concept");
    await send("F1");
    expect((await send("F2")).stdin).toBe("F2");
    const third = await send("F3");
    expect(third.resumeId).not.toBeNull();
    expect(currentResultOf(third.stdin)).toBe(concept("Konzept A"));
    expect((await send("F4")).stdin).toBe("F4");
  });

  it("AC-27: after an aborted answer that carried it, the result goes again", async () => {
    await scenario([OK, { actions: [{ type: "init" }, { type: "reply", parts: 2, partMs: 10, holdAfter: 1, releaseFile: path.join(projectFolder, "never") }] }]);
    // A concept from the start: the outline with its status stays the same.
    await save("Konzept 0", "concept");
    await send("F1");
    await save("Konzept A", "concept");
    await call("POST", `${nodeUrl(ID.n21)}/chat/messages`, { text: "F2" });
    const { requestId } = t.aiRequestCoordinator.running!;
    await vi.waitFor(async () => expect(await records()).toHaveLength(2), { timeout: 15_000, interval: 20 });
    await call("POST", `/api/ai-requests/${requestId}/abort`, {});
    await vi.waitFor(() => expect(t.aiRequestCoordinator.running).toBeNull(), { timeout: 15_000, interval: 20 });
    const aborted = (await records()).at(-1)!;
    expect(aborted.stdin).toBe(`${concept("Konzept A")}\n\nF2`);
    const next = await send("F3");
    expect(next).toMatchObject({ resumeId: aborted.resumeId, stdin: `${concept("Konzept A")}\n\nF3` });
  });

  it("AC-27: a new session because of a changed ancestor has the current result", async () => {
    await save("Konzept A", "concept");
    await send("F1");
    await call("PATCH", nodeUrl(ID.n2), { objective: "Neu" });
    const rebuilt = await send("F2");
    expect(rebuilt.resumeId).toBeNull();
    expect(currentResultOf(rebuilt.stdin)).toBe(concept("Konzept A"));
    expect(rebuilt.context).not.toContain("Konzept A");
  });

  it("only the status changes: the result goes once with the new status", async () => {
    await save("Konzept A", "concept");
    const first = await send("F1");
    await save("Konzept A", "fixed");
    const second = await send("F2");
    expect(second.resumeId).not.toBeNull();
    expect(second.context).toBe(first.context);
    expect(currentResultOf(second.stdin)).toBe('<current-result status="fixed plan">Konzept A</current-result>');
    expect((await send("F3")).stdin).toBe("F3");
  });

  it("a change that is undone: nothing goes", async () => {
    await save("Konzept A", "concept");
    await send("F1");
    await save("Konzept B", "concept");
    await save("Konzept A", "concept");
    expect((await send("F2")).stdin).toBe("F2");
  });

  it("a result saved while the AI answers goes with the next message", async () => {
    const releaseFile = path.join(projectFolder, "release");
    await scenario([{ actions: [{ type: "init" }, { type: "reply", parts: 2, partMs: 10, holdAfter: 1, releaseFile }] }]);
    await save("Konzept A", "concept");
    await call("POST", `${nodeUrl(ID.n21)}/chat/messages`, { text: "F1" });
    await save("Konzept B", "concept");
    expect(t.aiRequestCoordinator.running).not.toBeNull();
    await fsp.writeFile(releaseFile, "");
    await vi.waitFor(() => expect(t.aiRequestCoordinator.running).toBeNull(), { timeout: 15_000, interval: 20 });
    expect(currentResultOf((await records())[0]!.stdin)).toBe(concept("Konzept A"));
    const next = await send("F2");
    expect(next.resumeId).not.toBeNull();
    expect(next.stdin).toBe(`${concept("Konzept B")}\n\nF2`);
  });

  it("a reference to the node itself does not repeat its result", async () => {
    await save("OWN-MARKER", "concept");
    const text = `Passt ${referenceMarker("2.1", ID.n21)}?`;
    const run = await aiRequest(`${nodeUrl(ID.n21)}/chat/messages`, { text, references: [ID.n21] });
    expect(withoutOutline(run.stdin)).toBe("Passt #2.1 (Chunking)?");
    expect(run.stdin.match(/OWN-MARKER/g)).toHaveLength(1);
  });

  it("a restart of Ramifold keeps the known result", async () => {
    await save("Konzept A", "concept");
    await send("F1");
    await t.close();
    t = await startTestApp({ projectFolder });
    const next = await send("F2");
    expect(next.resumeId).not.toBeNull();
    expect(next.stdin).toBe("F2");
  });

  it("the chat file never contains current-result", async () => {
    await save("Konzept A", "concept");
    await send("F1");
    await save("Konzept B", "concept");
    await send("F2");
    const dir = path.join(paths.planDir(PLAN_ID), "chats");
    const files = await fsp.readdir(dir);
    expect(files).toHaveLength(1);
    const chat = await fsp.readFile(path.join(dir, files[0]!), "utf8");
    expect(chat).toContain('"F2"');
    expect(chat).not.toContain("current-result");
  });

  it.each([
    ["suggestions", "suggestions/request", {}, "Suggest sub-items"],
    ["a summary", "summary/request", { replaceConfirmed: true }, "Write the result of"],
  ])("%s: the saved result goes with a fork only if the session does not know it, with a one-off session always", async (_label, url, body, task) => {
    const request = () => aiRequest(`${nodeUrl(ID.n21)}/${url}`, body);
    await save("Konzept A", "concept");
    const oneOff = await request();
    expect(oneOff).toMatchObject({ resumeId: null, forked: false });
    expect(currentResultOf(oneOff.stdin)).toBe(concept("Konzept A"));
    await send("F1");
    const before = await readSessions();
    const known = await request();
    expect(known.forked).toBe(true);
    expect(known.stdin.startsWith(task)).toBe(true);
    await save("Konzept B", "concept");
    // A fork tells the chat session nothing, so the next one and the next chat message get the result too.
    for (const fork of [await request(), await request()]) {
      expect(fork.forked).toBe(true);
      expect(fork.stdin.startsWith(`${concept("Konzept B")}\n\n${task}`)).toBe(true);
    }
    expect(await readSessions()).toBe(before);
    expect((await send("F2")).stdin).toBe(`${concept("Konzept B")}\n\nF2`);
  });
});
