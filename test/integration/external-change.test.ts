import fsp from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { startRamifold, type RunningRamifold } from "../helpers/ramifold-process";
import { createTempProject, type TempProject } from "../helpers/temp-project";

// Change from outside and the state "read-only" on the server (TechSpec 2.12, ADR-006; task #139): DER-63-03 with the
// built server and real git in temp repos. Opening answers `200` with `readOnly` and the loaded state from memory;
// every writing endpoint is `409 plan_read_only` and changes nothing; no terminal line, no error log entry (REQ-063).
// A change only to PLAN.md does not make the plan read-only. Other plans and creating plans are not affected.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R7P1";
const OTHER_PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R7P2";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R7A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R7A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R7A2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9R7A3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9R7A4",
  otherRoot: "01JDQ7Z8M3A6Y2W4X5V7T9R7B0",
  unknownMessage: "01JDQ7Z8M3A6Y2W4X5V7T9R7M1",
  unknownDraft: "01JDQ7Z8M3A6Y2W4X5V7T9R7D1",
  fixedPlan: "01JDQ7Z8M3A6Y2W4X5V7T9R7F1",
};
const TITLE = "Eigenes produktives RAG";
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

let project: TempProject;
let recordDir: string;
let running: RunningRamifold | undefined;
let windows: Window[] = [];

beforeEach(async () => {
  project = await createTempProject({ git: true });
  recordDir = await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-record-"));
  await writeSeedArea(project.dir);
  await writeSeedPlan(project.dir, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: TITLE },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding-Modell" },
    ],
  });
  await writeSeedPlan(project.dir, {
    planId: OTHER_PLAN_ID,
    createdAt: "2026-11-04T10:00:00.000Z",
    nodes: [{ id: ID.otherRoot, parentId: null, title: "Monitoring-Konzept" }],
  });
  await project.git("add", "-A");
  await project.git("commit", "--quiet", "-m", "plans");
  // The data notice is confirmed on this machine (local/, not versioned), so a chat request would reach the agent.
  const paths = areaPaths(project.dir);
  await fsp.mkdir(paths.local, { recursive: true });
  await fsp.writeFile(paths.consentJson, JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
});

afterEach(async () => {
  for (const window of windows) window.close();
  windows = [];
  await running?.stop();
  running = undefined;
  await project.cleanup();
  await fsp.rm(recordDir, { recursive: true, force: true });
});

type Window = { windowId: string; close(): void; events(name: string): Array<Record<string, unknown>> };
type Client = { request(method: string, url: string, body?: unknown): Promise<{ status: number; body: Record<string, unknown> }> };

let window!: Window;

async function start(scenario = "demo"): Promise<Client> {
  running = await startRamifold({ folder: project.dir, env: { RAMIFOLD_FAKE_SCENARIO: scenario, RAMIFOLD_FAKE_RECORD_DIR: recordDir } });
  const { instanceId } = (await (await fetch(`${running.url}/api/instance`)).json()) as { instanceId: string };
  window = await openWindow(running.port);
  windows.push(window);
  const url = running.url;
  return {
    async request(method, route, body) {
      const changing = method !== "GET";
      const response = await fetch(`${url}${route}`, {
        method,
        headers: {
          "x-ramifold-instance": instanceId,
          "x-ramifold-window": window.windowId,
          ...(changing ? { "content-type": "application/json", "x-ramifold-request-id": crypto.randomUUID() } : {}),
        },
        body: changing ? JSON.stringify(body ?? {}) : undefined,
      });
      return { status: response.status, body: (await response.json()) as Record<string, unknown> };
    },
  };
}

/** A real SSE connection to GET /api/events; resolves after `connected` with the window id and its events. */
function openWindow(port: number): Promise<Window> {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: "127.0.0.1", port, path: "/api/events" }, (res) => {
      let buffer = "";
      const events = (name: string) =>
        [...buffer.matchAll(/event: (\S+)\ndata: (.*)\n\n/g)].filter((match) => match[1] === name).map((match) => JSON.parse(match[2]!) as Record<string, unknown>);
      res.setEncoding("utf8").on("data", (chunk: string) => {
        buffer += chunk;
        const connected = events("connected")[0];
        if (connected !== undefined) resolve({ windowId: connected.windowId as string, close: () => req.destroy(), events });
      });
    });
    req.on("error", reject);
  });
}

const planRoute = (planId = PLAN_ID) => `/api/plans/${planId}`;
const nodeRoute = (nodeId: string) => `${planRoute()}/nodes/${nodeId}`;

/** Every writing endpoint of a plan (TechSpec 2.0 "Prüfreihenfolge", 2.12; Export follows with task #148). */
const WRITING_ACTIONS: Array<[string, string, string, unknown]> = [
  ["add node", "POST", `${planRoute()}/nodes`, { parentId: ID.n2, title: "Hybrid Search", objective: "" }],
  ["rename", "PATCH", nodeRoute(ID.n22), { title: "Modell Y" }],
  ["edit objective", "PATCH", nodeRoute(ID.n22), { objective: "Neu" }],
  ["move", "POST", `${nodeRoute(ID.n22)}/move`, { direction: "up" }],
  ["delete subtree", "DELETE", nodeRoute(ID.n2), {}],
  ["save result", "POST", `${nodeRoute(ID.n2)}/results`, { status: "concept", content: "Hybrid-Suche", basis: "empty", aiDraftId: null }],
  ["take result lock", "POST", `${nodeRoute(ID.n2)}/result-lock`, {}],
  ["release lock with discardAiDraftId", "DELETE", `${nodeRoute(ID.n2)}/result-lock`, { discardAiDraftId: ID.unknownDraft }],
  ["send chat question", "POST", `${nodeRoute(ID.n22)}/chat/messages`, { text: "Welche Modelle sind lokal nutzbar?" }],
  ["send again", "POST", `${nodeRoute(ID.n22)}/chat/resend`, { messageId: ID.unknownMessage }],
  ["request suggestions", "POST", `${nodeRoute(ID.n22)}/suggestions/request`, {}],
  ["accept suggestions", "POST", `${nodeRoute(ID.n22)}/suggestions/accept`, { items: [{ suggestionId: "s1", title: "Lokal", objective: "" }] }],
  ["discard suggestions", "POST", `${nodeRoute(ID.n22)}/suggestions/discard`, { suggestionIds: ["s1"] }],
  ["request summary", "POST", `${nodeRoute(ID.n2)}/summary/request`, { replaceConfirmed: false }],
];

/** `git pull` in the project folder of a commit made in a clone: node 2.2 gets another title. */
async function pullChangeOfNode22(): Promise<void> {
  const clone = await createTempProject();
  try {
    await clone.git("clone", "--quiet", project.dir, "repo");
    const repo = path.join(clone.dir, "repo");
    await clone.git("-C", repo, "config", "user.email", "test@example.invalid");
    await clone.git("-C", repo, "config", "user.name", "Ramifold Test");
    const file = path.join(repo, ".ramifold", "plans", PLAN_ID, "nodes", `${ID.n22}.json`);
    const node = JSON.parse(await fsp.readFile(file, "utf8")) as Record<string, unknown>;
    await fsp.writeFile(file, `${JSON.stringify({ ...node, title: "Modell X" }, null, 2)}\n`);
    await clone.git("-C", repo, "commit", "--quiet", "-am", "Modell X");
    await project.git("pull", "--quiet", "--no-rebase", repo, "main");
  } finally {
    await clone.cleanup();
  }
}

/** `git pull` in the project folder of a commit made in a clone: 2.2 gets the fixed plan "Modell X" (AC-REQ-074-01). */
async function pullFixedPlanOfNode22(): Promise<void> {
  const clone = await createTempProject();
  try {
    await clone.git("clone", "--quiet", project.dir, "repo");
    const repo = path.join(clone.dir, "repo");
    await clone.git("-C", repo, "config", "user.email", "test@example.invalid");
    await clone.git("-C", repo, "config", "user.name", "Ramifold Test");
    const dir = path.join(repo, ".ramifold", "plans", PLAN_ID, "results", ID.n22);
    await fsp.mkdir(dir, { recursive: true });
    const version = { id: ID.fixedPlan, nodeId: ID.n22, status: "fixed", content: "Modell X", createdAt: "2026-11-05T10:00:00.000Z" };
    await fsp.writeFile(path.join(dir, `${ID.fixedPlan}.json`), `${JSON.stringify(version, null, 2)}\n`);
    await clone.git("-C", repo, "add", "-A");
    await clone.git("-C", repo, "commit", "--quiet", "-m", "Modell X");
    await project.git("pull", "--quiet", "--no-rebase", repo, "main");
  } finally {
    await clone.cleanup();
  }
}

const planDir = () => areaPaths(project.dir).planDir(PLAN_ID);

/** Changes the title of a node file by hand, as an editor would. */
async function retitle(nodeId: string, title: string): Promise<void> {
  const file = path.join(planDir(), "nodes", `${nodeId}.json`);
  const node = JSON.parse(await fsp.readFile(file, "utf8")) as Record<string, unknown>;
  await fsp.writeFile(file, `${JSON.stringify({ ...node, title }, null, 2)}\n`);
}
const errorLog = () => fsp.readFile(areaPaths(project.dir).errorsLog, "utf8").catch(() => "");
const agentRequests = async () => (await fsp.readdir(recordDir)).filter((name) => /^\d+\.json$/.test(name));

describe("DER-63-03: a change from outside makes the plan read-only (TechSpec 2.12)", () => {
  it("after git pull, opening the plan and a node answers 200 with readOnly and the loaded state; every writing endpoint is 409 plan_read_only and changes nothing; no terminal line, no error log entry", async () => {
    const client = await start();
    const opened = await client.request("GET", planRoute());
    expect(opened).toMatchObject({ status: 200, body: { readOnly: null } });
    const loadedTree = opened.body.nodes;

    await pullChangeOfNode22();
    const afterPull = await checksums(planDir());
    const stdout = running!.stdout();
    const stderr = running!.stderr();

    const plan = await client.request("GET", planRoute());
    expect(plan.status).toBe(200);
    expect(plan.body.readOnly).toEqual({ cause: "external_change", detectedAt: expect.stringMatching(ISO) });
    // The loaded, possibly outdated state stays: nothing is loaded again.
    expect(plan.body.nodes).toEqual(loadedTree);
    const node = await client.request("GET", nodeRoute(ID.n22));
    expect(node.status).toBe(200);
    expect(node.body).toMatchObject({ node: { title: "Embedding-Modell" }, readOnly: plan.body.readOnly });

    for (const [name, method, route, body] of WRITING_ACTIONS) {
      const response = await client.request(method, route, body);
      expect({ name, ...response }).toEqual({
        name,
        status: 409,
        body: { error: { code: "plan_read_only", details: { planId: PLAN_ID, planTitle: TITLE } } },
      });
    }

    expect(await checksums(planDir())).toEqual(afterPull);
    expect(await agentRequests()).toEqual([]);
    expect(running!.stdout()).toBe(stdout);
    expect(running!.stderr()).toBe(stderr);
    expect(await errorLog()).toBe("");
    // Still read-only with the same detection time, also when the files match the stamp again.
    await project.git("reset", "--quiet", "--hard", "HEAD~1");
    expect((await client.request("GET", planRoute())).body.readOnly).toEqual(plan.body.readOnly);
    expect((await client.request("PATCH", nodeRoute(ID.n22), { title: "Modell Z" })).status).toBe(409);
  });

  it("a change before any opening is found by the comparison before writing: 409 plan_read_only, nothing written, the agent gets no request; afterwards the plan opens read-only", async () => {
    const client = await start();
    // Listing loads the plan with its stamp, without a check.
    expect((await client.request("GET", "/api/plans")).status).toBe(200);
    await project.git("checkout", "--quiet", "-b", "other");
    await retitle(ID.n21, "Chunking (Branch)");
    await project.git("commit", "--quiet", "-am", "other state");
    const branchState = await checksums(planDir());

    const sent = await client.request("POST", `${nodeRoute(ID.n22)}/chat/messages`, { text: "Welche Modelle sind lokal nutzbar?" });
    expect(sent).toEqual({ status: 409, body: { error: { code: "plan_read_only", details: { planId: PLAN_ID, planTitle: TITLE } } } });
    const added = await client.request("POST", `${planRoute()}/nodes`, { parentId: ID.n2, title: "Hybrid Search", objective: "" });
    expect(added.status).toBe(409);

    expect(await checksums(planDir())).toEqual(branchState);
    expect(await agentRequests()).toEqual([]);
    expect(await errorLog()).toBe("");
    expect((await client.request("GET", planRoute())).body.readOnly).toMatchObject({ cause: "external_change" });
  });

  it("AC-REQ-074-06: other plans and creating a plan are not affected", async () => {
    const client = await start();
    expect((await client.request("GET", planRoute())).body.readOnly).toBeNull();
    await retitle(ID.n21, "Chunking (von Hand)");
    expect((await client.request("GET", planRoute())).body.readOnly).not.toBeNull();

    const other = await client.request("GET", planRoute(OTHER_PLAN_ID));
    expect(other).toMatchObject({ status: 200, body: { readOnly: null } });
    const child = await client.request("POST", `${planRoute(OTHER_PLAN_ID)}/nodes`, { parentId: ID.otherRoot, title: "Alerting", objective: "" });
    expect(child.status).toBe(201);
    const created = await client.request("POST", "/api/plans", { title: "Neues Vorhaben", objective: "" });
    expect(created.status).toBe(201);
    expect((await client.request("GET", planRoute(created.body.planId as string))).body.readOnly).toBeNull();
  });

  it("a change only to PLAN.md does not make the plan read-only", async () => {
    const client = await start();
    await fsp.writeFile(path.join(planDir(), "PLAN.md"), "# Eigenes produktives RAG\n\nvon Hand geändert\n");

    expect((await client.request("GET", planRoute())).body.readOnly).toBeNull();
    expect((await client.request("GET", nodeRoute(ID.n22))).body.readOnly).toBeNull();
    const added = await client.request("POST", `${planRoute()}/nodes`, { parentId: ID.n2, title: "Hybrid Search", objective: "" });
    expect(added.status).toBe(201);
    expect((await client.request("GET", planRoute())).body.readOnly).toBeNull();
  });
});

// The acceptance criteria of task #140 at the API: what the window shows comes from these answers.
describe("AC-REQ-074-01, AC-REQ-074-03: rejected writes after git pull and git checkout (task #140)", () => {
  it("AC-REQ-074-01: node 2 is open, after git pull of 2.2 Modell X saving Hybrid-Suche as concept of 2 saves nothing: 409 plan_read_only with the plan, the files match the state after git pull, no terminal line, no error log entry", async () => {
    const client = await start();
    expect((await client.request("GET", nodeRoute(ID.n2))).body.readOnly).toBeNull();

    await pullChangeOfNode22();
    const afterPull = await checksums(planDir());
    const stdout = running!.stdout();
    const stderr = running!.stderr();
    const saved = await client.request("POST", `${nodeRoute(ID.n2)}/results`, { status: "concept", content: "Hybrid-Suche", basis: "empty", aiDraftId: null });

    expect(saved).toEqual({ status: 409, body: { error: { code: "plan_read_only", details: { planId: PLAN_ID, planTitle: TITLE } } } });
    expect(await checksums(planDir())).toEqual(afterPull);
    expect(running!.stdout()).toBe(stdout);
    expect(running!.stderr()).toBe(stderr);
    expect(await errorLog()).toBe("");
    // Opening node 2 again shows the loaded state with readOnly (the window keeps showing MSG-005).
    const node = await client.request("GET", nodeRoute(ID.n2));
    expect(node.body).toMatchObject({ node: { title: "Retrieval" }, result: null, readOnly: { cause: "external_change" } });
  });

  it("AC-REQ-074-03: after git checkout of a branch with another state, adding Hybrid Search under 2 creates no node: 409 plan_read_only, the files match the state of the branch", async () => {
    await project.git("checkout", "--quiet", "-b", "other");
    await retitle(ID.n21, "Chunking (Branch)");
    await project.git("commit", "--quiet", "-am", "other state");
    await project.git("checkout", "--quiet", "main");
    const client = await start();
    expect((await client.request("GET", planRoute())).body.readOnly).toBeNull();

    await project.git("checkout", "--quiet", "other");
    const branchState = await checksums(planDir());
    const added = await client.request("POST", `${planRoute()}/nodes`, { parentId: ID.n2, title: "Hybrid Search", objective: "" });

    expect(added).toEqual({ status: 409, body: { error: { code: "plan_read_only", details: { planId: PLAN_ID, planTitle: TITLE } } } });
    expect(await checksums(planDir())).toEqual(branchState);
    const plan = await client.request("GET", planRoute());
    expect(plan.body.readOnly).toMatchObject({ cause: "external_change" });
    expect((plan.body.nodes as { title: string }[]).map((node) => node.title)).not.toContain("Hybrid Search");
    expect(await errorLog()).toBe("");
  });
});

// The chat at a change from outside (TechSpec 2.7 "Änderung von außen erkannt", 2.12; task #142).
describe("AC-REQ-074-04, AC-REQ-074-05: the chat of 2.2 at a change by hand (task #142)", () => {
  const QUESTION = "Welche Modelle sind lokal nutzbar?";

  it("AC-REQ-074-04: a file changed by hand, then sending in 2.2: 409 plan_read_only, the agent gets no request, nothing written, no error log entry", async () => {
    const client = await start();
    expect((await client.request("GET", nodeRoute(ID.n22))).body.readOnly).toBeNull();
    await retitle(ID.n21, "Chunking (von Hand)");
    const afterChange = await checksums(planDir());

    const sent = await client.request("POST", `${nodeRoute(ID.n22)}/chat/messages`, { text: QUESTION });

    expect(sent).toEqual({ status: 409, body: { error: { code: "plan_read_only", details: { planId: PLAN_ID, planTitle: TITLE } } } });
    expect(await agentRequests()).toEqual([]);
    expect(await checksums(planDir())).toEqual(afterChange);
    expect(await errorLog()).toBe("");
  });

  it("AC-REQ-074-05: an agent answering in 10 s, a file changed by hand during the run: the answer goes on with saved: false, the end is failed external_change, the checksums match the state after the change, no error log entry", async () => {
    const client = await start("slow_10s");
    const sent = await client.request("POST", `${nodeRoute(ID.n22)}/chat/messages`, { text: QUESTION });
    expect(sent.status).toBe(202);
    // The first parts are written (at the latest 1 s after each), then the change by hand.
    await vi.waitFor(async () => expect((await fsp.readdir(path.join(planDir(), "chats"))).length).toBe(1), { timeout: 5000 });
    await vi.waitFor(() => expect(window.events("ai_chunk").length).toBeGreaterThanOrEqual(2), { timeout: 5000 });
    await retitle(ID.n21, "Chunking (von Hand)");
    const afterChange = await checksums(planDir());

    await vi.waitFor(() => expect(window.events("ai_request_finished")).toHaveLength(1), { timeout: 20000, interval: 200 });

    expect(window.events("ai_request_finished")[0]).toMatchObject({ outcome: "failed", cause: "external_change", saved: false, reason: null });
    const chunks = window.events("ai_chunk");
    expect(chunks).toHaveLength(10);
    expect(chunks.at(-1)).toMatchObject({ saved: false });
    expect(await checksums(planDir())).toEqual(afterChange);
    expect(await errorLog()).toBe("");
    expect((await client.request("GET", planRoute())).body.readOnly).toMatchObject({ cause: "external_change" });
  }, 30000);
});

// Task #141: after a restart the state on disk counts; another plan stays writable after a change from outside.
describe("AC-REQ-074-02, AC-REQ-074-06: restart and other plans after a change from outside (task #141)", () => {
  it("AC-REQ-074-02: after the rejection from AC-REQ-074-01 and a restart, 2.2 shows the fixed plan Modell X from git pull and Hybrid-Suche is saved as concept of 2; the pulled files stay untouched", async () => {
    let client = await start();
    expect((await client.request("GET", nodeRoute(ID.n2))).body.readOnly).toBeNull();
    await pullFixedPlanOfNode22();
    const afterPull = await checksums(planDir());
    const save = { status: "concept", content: "Hybrid-Suche", basis: "empty", aiDraftId: null };
    expect((await client.request("POST", `${nodeRoute(ID.n2)}/results`, save)).status).toBe(409);
    expect(await checksums(planDir())).toEqual(afterPull);

    for (const window of windows) window.close();
    windows = [];
    await running!.stop();
    client = await start();

    const plan = await client.request("GET", planRoute());
    expect(plan).toMatchObject({ status: 200, body: { readOnly: null } });
    const node22 = await client.request("GET", nodeRoute(ID.n22));
    expect(node22).toMatchObject({ status: 200, body: { node: { title: "Embedding-Modell" }, result: { versionId: ID.fixedPlan, status: "fixed", content: "Modell X" }, readOnly: null } });

    const saved = await client.request("POST", `${nodeRoute(ID.n2)}/results`, save);
    expect(saved).toMatchObject({ status: 201, body: { result: { status: "concept", content: "Hybrid-Suche" } } });
    const node2 = await client.request("GET", nodeRoute(ID.n2));
    expect(node2).toMatchObject({ status: 200, body: { result: { status: "concept", content: "Hybrid-Suche" }, readOnly: null } });

    // Before and after: every pulled file is unchanged; the only new file is the version of node 2.
    const after = await checksums(planDir());
    const added = Object.keys(after).filter((key) => !(key in afterPull));
    expect(added.sort()).toEqual([path.join("results", ID.n2), path.join("results", ID.n2, `${(saved.body.result as { versionId: string }).versionId}.json`)].sort());
    expect(Object.fromEntries(Object.keys(afterPull).map((key) => [key, after[key]]))).toEqual(afterPull);
    expect(await errorLog()).toBe("");
  });

  it("AC-REQ-074-06: a file of Monitoring-Konzept changed by hand while running, saving a result as concept in Eigenes produktives RAG succeeds", async () => {
    const client = await start();
    expect((await client.request("GET", planRoute())).body.readOnly).toBeNull();
    expect((await client.request("GET", planRoute(OTHER_PLAN_ID))).body.readOnly).toBeNull();
    const otherDir = areaPaths(project.dir).planDir(OTHER_PLAN_ID);
    const file = path.join(otherDir, "nodes", `${ID.otherRoot}.json`);
    const root = JSON.parse(await fsp.readFile(file, "utf8")) as Record<string, unknown>;
    await fsp.writeFile(file, `${JSON.stringify({ ...root, title: "Monitoring-Konzept (von Hand)" }, null, 2)}\n`);
    const otherAfterChange = await checksums(otherDir);
    // Opening Monitoring-Konzept finds the change: that plan is read-only before the save in the other plan.
    expect((await client.request("GET", planRoute(OTHER_PLAN_ID))).body.readOnly).toMatchObject({ cause: "external_change" });
    const before = await checksums(planDir());

    const saved = await client.request("POST", `${nodeRoute(ID.n2)}/results`, { status: "concept", content: "Hybrid-Suche", basis: "empty", aiDraftId: null });

    expect(saved).toMatchObject({ status: 201, body: { result: { status: "concept", content: "Hybrid-Suche" } } });
    expect((await client.request("GET", nodeRoute(ID.n2))).body).toMatchObject({ result: { status: "concept", content: "Hybrid-Suche" }, readOnly: null });
    const after = await checksums(planDir());
    expect(Object.keys(after).filter((key) => !(key in before)).length).toBeGreaterThan(0);
    expect(Object.fromEntries(Object.keys(before).map((key) => [key, after[key]]))).toEqual(before);
    // The changed plan stays read-only and untouched; Ramifold never writes into it.
    expect((await client.request("GET", planRoute(OTHER_PLAN_ID))).body.readOnly).toMatchObject({ cause: "external_change" });
    expect(await checksums(otherDir)).toEqual(otherAfterChange);
    expect(await errorLog()).toBe("");
  });
});
