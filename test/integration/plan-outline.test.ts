import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths, type AreaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";
import { outlineOf, withoutOutline } from "../helpers/plan-outline";

// When the outline of the whole plan goes with a message (#527), over the HTTP interface against the simulated Claude
// Code with recording: once after a change that is not in the context of the node (another branch, a sibling, a child
// without a fixed plan), in the same session and with an unchanged context.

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
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-plan-outline-")));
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
const send = async (text: string, nodeId = ID.n21) => {
  const run = await aiRequest(`${nodeUrl(nodeId)}/chat/messages`, { text });
  expect(withoutOutline(run.stdin)).toBe(text);
  return run;
};
const sessions = async () => JSON.parse(await fsp.readFile(paths.sessionsJson, "utf8")) as { sessions: Record<string, { sessionId: string }> };

const rename = (nodeId: string, title: string) => call("PATCH", nodeUrl(nodeId), { title });
const saveResult = (nodeId: string, status: "concept" | "fixed") =>
  call("POST", `${nodeUrl(nodeId)}/results`, { status, content: "Ergebnis", basis: "empty", aiDraftId: null });

describe("plan outline with the next message (#527)", () => {
  it.each<[string, () => Promise<unknown>, string[], string?]>([
    [
      "adding a node",
      () => call("POST", `/api/plans/${PLAN_ID}/nodes`, { parentId: ID.n1, title: "Handbuch", objective: "PDF" }),
      ['<node number="1.4" title="Handbuch" status="no result yet">PDF</node>'],
    ],
    ["renaming a node", () => rename(ID.n11, "Confluence"), ['<node number="1.1" title="Confluence"']],
    [
      "changing a description",
      () => call("PATCH", nodeUrl(ID.n11), { objective: "Welche Bereiche?" }),
      ['<node number="1.1" title="Wiki" status="no result yet">Welche Bereiche?</node>'],
    ],
    [
      "sorting nodes",
      () => call("POST", `${nodeUrl(ID.n12)}/move`, { direction: "up" }),
      ['<node number="1.1" title="Tickets"', '<node number="1.2" title="Wiki"'],
    ],
    ["deleting a node", () => call("DELETE", nodeUrl(ID.n11), {}), ['<node number="1.1" title="Tickets"', '<node number="1.2" title="Mails"'], "Wiki"],
    ["saving a concept", () => saveResult(ID.n11, "concept"), ['<node number="1.1" title="Wiki" status="concept, not fixed yet">']],
    ["fixing a plan", () => saveResult(ID.n11, "fixed"), ['<node number="1.1" title="Wiki" status="fixed plan">']],
    ["renaming a sibling", () => rename(ID.n22, "Ranking"), ['<node number="2.2" title="Ranking"'], "Reranking"],
    [
      "describing a sibling",
      () => call("PATCH", nodeUrl(ID.n22), { objective: "Lohnt es sich?" }),
      ['<node number="2.2" title="Reranking" status="no result yet">Lohnt es sich?</node>'],
    ],
    ["deleting a sibling", () => call("DELETE", nodeUrl(ID.n22), {}), [], "Reranking"],
    [
      "adding a child",
      () => call("POST", `/api/plans/${PLAN_ID}/nodes`, { parentId: ID.n21, title: "Überlappung", objective: "" }),
      ['<node number="2.1.2" title="Überlappung"'],
    ],
    ["renaming a child", () => rename(ID.n211, "Länge"), ['<node number="2.1.1" title="Länge"'], "Größe"],
    ["deleting a child", () => call("DELETE", nodeUrl(ID.n211), {}), [], "Größe"],
    ["saving a concept of a child", () => saveResult(ID.n211, "concept"), ['<node number="2.1.1" title="Größe" status="concept, not fixed yet">']],
  ])("%s: same session, unchanged context, the outline shows it once", async (_label, change, shown, gone) => {
    const first = await send("F1");
    const { sessionId } = Object.values((await sessions()).sessions)[0]!;
    await change();
    const next = await send("F2");
    expect(next).toMatchObject({ resumeId: sessionId, forked: false, context: first.context });
    const outline = outlineOf(next.stdin);
    for (const line of shown) {
      expect(outlineOf(first.stdin)).not.toContain(line);
      expect(outline).toContain(line);
    }
    expect(outline).not.toBeNull();
    if (gone !== undefined) {
      expect(outlineOf(first.stdin)).toContain(`title="${gone}"`);
      expect(outline).not.toContain(`title="${gone}"`);
    }
    expect(await send("F3")).toMatchObject({ resumeId: sessionId, stdin: "F3" });
  });

  it("a child gets a fixed plan: a new session with number, title and plan of the child in the context; its description stays in the outline", async () => {
    await call("PATCH", nodeUrl(ID.n211), { objective: "Wie lang?" });
    const first = await send("F1");
    expect(first.context).not.toContain("<child");
    await saveResult(ID.n211, "fixed");
    const fixed = await send("F2");
    expect(fixed.resumeId).toBeNull();
    expect(fixed.context).toContain('<child number="2.1.1" title="Größe">\n<result status="fixed plan">Ergebnis</result>\n</child>');
    expect(fixed.context).not.toContain("Wie lang?");
    expect(outlineOf(fixed.stdin)).toContain('<node number="2.1.1" title="Größe" status="fixed plan">Wie lang?</node>');
    // The description of the child is only in the outline, its title also in the context.
    await call("PATCH", nodeUrl(ID.n211), { objective: "Wie kurz?" });
    const described = await send("F3");
    expect(described.resumeId).not.toBeNull();
    expect(outlineOf(described.stdin)).toContain("Wie kurz?");
    await rename(ID.n211, "Länge");
    expect((await send("F4")).resumeId).toBeNull();
  });

  it("plan changes alone start no request and leave sessions.json unchanged", async () => {
    await send("F1");
    const before = await fsp.readFile(paths.sessionsJson, "utf8");
    await rename(ID.n11, "Confluence");
    await saveResult(ID.n12, "concept");
    await call("DELETE", nodeUrl(ID.n13), {});
    expect(t.aiRequestCoordinator.running).toBeNull();
    expect(await records()).toHaveLength(1);
    expect(await fsp.readFile(paths.sessionsJson, "utf8")).toBe(before);
  });

  it("three changes, then two messages: only the first has the outline, in the latest state", async () => {
    await send("F1");
    await rename(ID.n11, "Confluence");
    await rename(ID.n11, "SharePoint");
    await saveResult(ID.n12, "fixed");
    const outline = outlineOf((await send("F2")).stdin);
    expect(outline).toContain('title="SharePoint"');
    expect(outline).toContain('title="Tickets" status="fixed plan"');
    expect(outline).not.toContain("Confluence");
    expect((await send("F3")).stdin).toBe("F3");
  });

  it("a change that is undone: no outline", async () => {
    await send("F1");
    await rename(ID.n11, "Confluence");
    await rename(ID.n11, "Wiki");
    expect((await send("F2")).stdin).toBe("F2");
  });

  it("a node with a fixed plan is used again after a change: the outline goes once, in the same session", async () => {
    await send("F1");
    await saveResult(ID.n21, "fixed");
    expect((await send("F2")).resumeId).not.toBeNull();
    await rename(ID.n11, "Confluence");
    const third = await send("F3");
    const fourth = await send("F4");
    expect(third.resumeId).not.toBeNull();
    expect(outlineOf(third.stdin)).toContain('title="Confluence"');
    expect(outlineOf(third.stdin)).toContain('title="Chunking" status="fixed plan" current="true"');
    expect(fourth).toMatchObject({ resumeId: third.resumeId, stdin: "F4" });
  });

  it("open suggestions and AI drafts are not in the outline", async () => {
    await aiRequest(`${nodeUrl(ID.n1)}/suggestions/request`, {});
    await aiRequest(`${nodeUrl(ID.n1)}/summary/request`, { replaceConfirmed: false });
    const detail = await call("GET", nodeUrl(ID.n1));
    expect(detail.suggestions).toHaveLength(3);
    expect(detail.aiDraft).not.toBeNull();
    const outline = outlineOf((await send("F1")).stdin);
    expect(outline).not.toContain("Clarify requirements");
    expect(outline).toContain('<node number="1" title="Datenquellen" status="no result yet">');
  });

  it("a compacted chat gets the outline again without a change", async () => {
    await scenario([OK, { actions: [{ type: "init" }, { type: "compact" }, reply] }]);
    const first = await send("F1");
    expect((await send("F2")).stdin).toBe("F2");
    const third = await send("F3");
    expect(third.resumeId).not.toBeNull();
    expect(outlineOf(third.stdin)).toBe(outlineOf(first.stdin));
    expect((await send("F4")).stdin).toBe("F4");
  });

  it("the chat file has no outline, so neither has the history of a new session", async () => {
    await send("F1");
    await rename(ID.n11, "Confluence");
    await send("F2");
    const dir = path.join(paths.planDir(PLAN_ID), "chats");
    const files = await fsp.readdir(dir);
    expect(files).toHaveLength(1);
    for (const file of files) expect(await fsp.readFile(path.join(dir, file), "utf8")).not.toContain("plan-outline");
    // The ancestor 2 is in the context, so its change starts a new session.
    await call("PATCH", nodeUrl(ID.n2), { objective: "Neu" });
    const rebuilt = await send("F3");
    expect(rebuilt.resumeId).toBeNull();
    expect(outlineOf(rebuilt.stdin)).not.toBeNull();
    const history = /<previous-conversation>[\s\S]*<\/previous-conversation>/.exec(rebuilt.context)![0];
    expect(history).toContain(">F2</message>");
    expect(history).not.toContain("plan-outline");
  });

  it("a restart of Ramifold keeps the known outline", async () => {
    await send("F1");
    await t.close();
    t = await startTestApp({ projectFolder });
    const next = await send("F2");
    expect(next.resumeId).not.toBeNull();
    expect(next.stdin).toBe("F2");
  });

  it("every node knows its own state", async () => {
    await send("F1");
    await send("G1", ID.n11);
    // 2.1.1.1 is in the context of neither node.
    await rename(ID.n2111, "Benchmark");
    const inChunking = await send("F2");
    const inWiki = await send("G2", ID.n11);
    for (const run of [inChunking, inWiki]) {
      expect(run.resumeId).not.toBeNull();
      expect(outlineOf(run.stdin)).toContain('<node number="2.1.1.1" title="Benchmark"');
      expect(run.stdin.match(/current="true"/g)).toHaveLength(1);
    }
    expect(outlineOf(inChunking.stdin)).toContain('title="Chunking" status="no result yet" current="true"');
    expect(outlineOf(inWiki.stdin)).toContain('title="Wiki" status="no result yet" current="true"');
    expect((await send("F3")).stdin).toBe("F3");
    expect((await send("G3", ID.n11)).stdin).toBe("G3");
  });

  it("accepting suggestions in the node itself: the same session, the outline once with the new children", async () => {
    await send("F1");
    await aiRequest(`${nodeUrl(ID.n21)}/suggestions/request`, {});
    const { suggestions } = (await call("GET", nodeUrl(ID.n21))) as { suggestions: Array<{ suggestionId: string; title: string; objective: string }> };
    await call("POST", `${nodeUrl(ID.n21)}/suggestions/accept`, { items: suggestions });
    const next = await send("F2");
    expect(next.resumeId).not.toBeNull();
    expect(outlineOf(next.stdin)).toContain('<node number="2.1.2" title="Clarify requirements"');
    const last = await send("F3");
    expect(last).toMatchObject({ resumeId: next.resumeId, stdin: "F3" });
  });
});
