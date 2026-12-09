import fsp from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { startRamifold, type RunningRamifold } from "../helpers/ramifold-process";

// Data integrity on a hard abort (REQ-055 a, TechSpec 5 row REQ-055, 2.14; task #157). 20 runs against the built
// server (`npm run build`), all in the same project folder so that every run starts from the files of the previous
// ones. Each run:
//   1. Start with the simulated agent; ask for suggestions and a summary (each answered quickly), then send a question
//      whose answer streams with the step of scenario `parts_5x2s` (5 parts, one every 2 s).
//   2. While the answer is appended, a writer saves without pause: add a node, save a result, delete a subtree, accept
//      a suggestion, save the result from the summary draft. At a random moment (seeded) the process gets SIGKILL.
//   3. Restart: all plans are readable, every change answered with success before the abort is there, the torn
//      answer is a prefix of the streamed answer. In the same chat a further question is sent or "Send again" chosen.
//   4. Restart again: all plans are readable (0 unreadable), the chat has the new complete answer.
// Seed: RAMIFOLD_CRASH_SEED=<n> repeats the kill moments of all runs; the seed and the kill moment of each run are
// written to the test log. The kill moments are drawn up front from the seed; the choices of the writer and of step 3
// come from a stream per run (seed and run number), so the timing of one run does not shift the kill moments of the
// next. Which writes happen before the abort still depends on the speed of the machine.

const RUNS = 20;
const SEED = Number(process.env.RAMIFOLD_CRASH_SEED ?? Date.now() % 2 ** 31);
/** Kill moment after the `202` of the streamed question; the 5 parts arrive at 2, 4, 6, 8 and 10 s. */
const KILL_WINDOW_MS = [200, 10_500] as const;
const MAX_LIVE_NODES = 40;

const killMoments = (() => {
  const rng = random(SEED);
  return Array.from({ length: RUNS }, () => Math.round(KILL_WINDOW_MS[0] + rng() * (KILL_WINDOW_MS[1] - KILL_WINDOW_MS[0])));
})();

const { fakeScenarios, demoAnswers } = (await import(path.resolve(import.meta.dirname, "../../tools/fake-claude/scenarios.mjs"))) as {
  fakeScenarios: Record<string, { default: unknown }>;
  demoAnswers: { chat: string; summarize: string };
};

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9C0P1";
const OTHER_PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9C0P2";
const ROOT = "01JDQ7Z8M3A6Y2W4X5V7T9C0A0";
const SEED_NODES = [
  { id: ROOT, parentId: null, title: "Crash loop" },
  { id: "01JDQ7Z8M3A6Y2W4X5V7T9C0A1", parentId: ROOT, title: "Ingestion" },
  { id: "01JDQ7Z8M3A6Y2W4X5V7T9C0A2", parentId: ROOT, title: "Retrieval" },
  { id: "01JDQ7Z8M3A6Y2W4X5V7T9C0A3", parentId: "01JDQ7Z8M3A6Y2W4X5V7T9C0A2", title: "Chunking" },
  { id: "01JDQ7Z8M3A6Y2W4X5V7T9C0A4", parentId: "01JDQ7Z8M3A6Y2W4X5V7T9C0A2", title: "Embedding" },
  { id: "01JDQ7Z8M3A6Y2W4X5V7T9C0A5", parentId: ROOT, title: "Evaluation" },
];

/** Deterministic random numbers in [0, 1) (mulberry32). */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

// --- HTTP against the running process ----------------------------------------------------------------------------

type SseEvent = { name: string; data: Record<string, unknown> };
type Client = { url: string; instanceId: string; windowId: string; events: SseEvent[]; close(): void };
type Reply = { status: number; body: Record<string, unknown> };

async function connect(running: RunningRamifold): Promise<Client> {
  const { instanceId } = (await (await fetch(`${running.url}/api/instance`)).json()) as { instanceId: string };
  return new Promise((resolve, reject) => {
    const events: SseEvent[] = [];
    const req = http.get({ host: "127.0.0.1", port: running.port, path: "/api/events" }, (res) => {
      let buffer = "";
      res.on("error", () => undefined);
      res.setEncoding("utf8").on("data", (chunk: string) => {
        buffer += chunk;
        let end;
        while ((end = buffer.indexOf("\n\n")) !== -1) {
          const block = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          const name = /^event: (.*)$/m.exec(block)?.[1];
          const data = /^data: (.*)$/m.exec(block)?.[1];
          if (name === undefined || data === undefined) continue;
          const event = { name, data: JSON.parse(data) as Record<string, unknown> };
          events.push(event);
          if (name === "connected") {
            resolve({ url: running.url, instanceId, windowId: event.data.windowId as string, events, close: () => req.destroy() });
          }
        }
      });
    });
    req.on("error", reject);
  });
}

async function call(client: Client, method: "GET" | "POST" | "DELETE", url: string, body?: unknown): Promise<Reply> {
  const writes = method !== "GET";
  const response = await fetch(`${client.url}${url}`, {
    method,
    headers: {
      "x-ramifold-instance": client.instanceId,
      "x-ramifold-window": client.windowId,
      ...(writes ? { "content-type": "application/json", "x-ramifold-request-id": crypto.randomUUID() } : {}),
    },
    body: writes ? JSON.stringify(body ?? {}) : undefined,
  });
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

async function finished(client: Client, requestId: unknown, timeout = 30_000): Promise<Record<string, unknown>> {
  const deadline = Date.now() + timeout;
  for (;;) {
    const event = client.events.find((e) => e.name === "ai_request_finished" && e.data.requestId === requestId);
    if (event) return event.data;
    if (Date.now() > deadline) throw new Error(`AI request ${String(requestId)} did not finish within ${timeout} ms`);
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

const nodeUrl = (nodeId: string) => `/api/plans/${PLAN_ID}/nodes/${nodeId}`;

type TreeNode = { id: string; parentId: string | null; title: string };
type ChatEntry = {
  kind: "planner" | "ai";
  id: string | null;
  replyTo?: string;
  text: string;
  status: string;
  cause: string | null;
  derived?: boolean;
  resendable: boolean;
};
type NodeDetail = {
  result: { content: string } | null;
  chat: { entries: ChatEntry[] };
  aiDraft: { draftId: string; content: string } | null;
  suggestions: Array<{ suggestionId: string; title: string; objective: string }> | null;
};

async function nodeDetail(client: Client, nodeId: string): Promise<NodeDetail> {
  const reply = await call(client, "GET", nodeUrl(nodeId));
  expect(reply.status, `GET node ${nodeId}`).toBe(200);
  return reply.body as unknown as NodeDetail;
}

/** "Load all plans": the list shows each plan readable, and each plan opens without `plan_unreadable` or read-only. */
async function loadAllPlans(client: Client): Promise<TreeNode[]> {
  const list = await call(client, "GET", "/api/plans");
  expect(list.status).toBe(200);
  const plans = list.body.plans as Array<{ planId: string; readable: boolean; unreadable: unknown }>;
  expect(plans.map((plan) => plan.planId).sort()).toEqual([PLAN_ID, OTHER_PLAN_ID]);
  expect(plans.filter((plan) => !plan.readable || plan.unreadable !== null), "unreadable plans (REQ-072)").toEqual([]);
  let tree: TreeNode[] = [];
  for (const { planId } of plans) {
    const view = await call(client, "GET", `/api/plans/${planId}`);
    expect(view.status, `GET plan ${planId}`).toBe(200);
    expect(view.body.readOnly).toBeNull();
    if (planId === PLAN_ID) tree = view.body.nodes as TreeNode[];
  }
  return tree;
}

// --- Expected state: every change answered with success ------------------------------------------------------------

type Pending =
  | { kind: "add"; parentId: string; title: string }
  | { kind: "save"; nodeId: string; content: string }
  | { kind: "delete"; nodeId: string }
  | { kind: "accept"; parentId: string; title: string };

type Model = { nodes: Map<string, { parentId: string | null; title: string }>; results: Map<string, string> };

function subtree(model: Model, nodeId: string): Set<string> {
  const ids = new Set([nodeId]);
  for (let grown = true; grown; ) {
    grown = false;
    for (const [id, node] of model.nodes) {
      if (node.parentId !== null && ids.has(node.parentId) && !ids.has(id)) {
        ids.add(id);
        grown = true;
      }
    }
  }
  return ids;
}

function ancestorsAndSelf(model: Model, nodeId: string): Set<string> {
  const ids = new Set<string>();
  for (let id: string | null = nodeId; id !== null; id = model.nodes.get(id)?.parentId ?? null) ids.add(id);
  return ids;
}

/**
 * Compares the loaded plan with the model: each node and result answered with success is there, each deleted subtree
 * is gone. Only the one request without answer at the abort (`pending`) may or may not have taken effect, also partly
 * for a deletion (it runs from the leaves, TechSpec 2.4). Afterwards the model follows the files.
 */
async function expectReportedChanges(client: Client, tree: TreeNode[], model: Model, pending: Pending | null, log: string): Promise<void> {
  const loaded = new Map(tree.map((node) => [node.id, node]));
  const maybeGone = pending?.kind === "delete" ? subtree(model, pending.nodeId) : new Set<string>();
  for (const [id, node] of model.nodes) {
    if (maybeGone.has(id) && !loaded.has(id)) continue;
    expect(loaded.get(id), `${log}: node ${id} answered with success is missing`).toMatchObject({ parentId: node.parentId, title: node.title });
  }
  for (const node of tree) {
    if (model.nodes.has(node.id)) continue;
    const fromPending = (pending?.kind === "add" || pending?.kind === "accept") && pending.parentId === node.parentId && pending.title === node.title;
    expect(fromPending, `${log}: unexpected node ${node.id} '${node.title}'`).toBe(true);
  }
  model.nodes = new Map(tree.map((node) => [node.id, { parentId: node.parentId, title: node.title }]));

  for (const id of model.nodes.keys()) {
    const { result } = await nodeDetail(client, id);
    // Per node the deletion removes chats and results before the node file: a node of the open deletion may be left
    // with any of its versions or none.
    if (maybeGone.has(id)) {
      if (result === null) model.results.delete(id);
      else model.results.set(id, result.content);
      continue;
    }
    const allowed = [model.results.get(id) ?? null];
    if (pending?.kind === "save" && pending.nodeId === id) allowed.push(pending.content);
    expect(allowed, `${log}: result of node ${id}`).toContain(result?.content ?? null);
    if (result === null) model.results.delete(id);
    else model.results.set(id, result.content);
  }
  for (const id of model.results.keys()) if (!model.nodes.has(id)) model.results.delete(id);
}

const comparable = (entries: ChatEntry[]) => entries.map(({ kind, id, text, status }) => ({ kind, id, text, status }));

// --- The loop ------------------------------------------------------------------------------------------------------

let projectFolder: string;
let scenarioFile: string;

beforeAll(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-crash-loop-")));
  const paths = areaPaths(projectFolder);
  await writeSeedArea(projectFolder);
  await fsp.mkdir(paths.localTmp, { recursive: true });
  await fsp.writeFile(paths.consentJson, JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
  await writeSeedPlan(projectFolder, { planId: PLAN_ID, createdAt: "2026-11-24T09:00:00.000Z", nodes: SEED_NODES });
  await writeSeedPlan(projectFolder, {
    planId: OTHER_PLAN_ID,
    createdAt: "2026-11-24T09:00:00.000Z",
    nodes: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9C0B0", parentId: null, title: "Untouched plan" }],
  });
  // Requests 1 and 2 of each crash phase (suggestions, summary) answer quickly; request 3 (the question) streams with
  // the step of `parts_5x2s`. The counter lives in a fresh record folder per crash phase.
  const quick = { actions: [{ type: "init" }, { type: "reply", parts: 2, partMs: 50 }] };
  scenarioFile = path.join(projectFolder, "crash-scenario.json");
  await fsp.writeFile(scenarioFile, JSON.stringify({ requests: [quick, quick, fakeScenarios.parts_5x2s!.default], default: quick }));
});

let passed = false;

afterAll(async () => {
  if (passed) await fsp.rm(projectFolder, { recursive: true, force: true });
  else console.log(`[crash-loop] project folder kept for inspection: ${projectFolder}`);
});

describe("REQ-055 a: SIGKILL while saving and while a streamed answer is appended (crash loop)", () => {
  it(`${RUNS} hard aborts: 0 unreadable plans, every change answered with success is there, the same chat goes on`, async () => {
    console.log(`[crash-loop] seed=${SEED} (repeat with RAMIFOLD_CRASH_SEED=${SEED}), kill moments ms: ${killMoments.join(", ")}`);
    let rng = random(SEED);
    const pick = <T>(items: readonly T[]): T => items[Math.floor(rng() * items.length)]!;
    const model: Model = { nodes: new Map(SEED_NODES.map((n) => [n.id, { parentId: n.parentId, title: n.title }])), results: new Map() };
    const chatHistory = new Map<string, ChatEntry[]>();
    const nonRoot = () => [...model.nodes.keys()].filter((id) => id !== ROOT);

    for (let run = 1; run <= RUNS; run++) {
      let log = `run ${run} (seed ${SEED})`;
      const killAfterMs = killMoments[run - 1]!;
      rng = random((SEED ^ Math.imul(run, 0x9e3779b9)) >>> 0);
      const chatNode = pick(nonRoot());
      const suggestNode = pick(nonRoot());
      const summaryNode = pick(nonRoot());

      // 1. Crash phase.
      const recordDir = path.join(projectFolder, `record-${run}`);
      const crashing = await startRamifold({
        folder: projectFolder,
        env: { RAMIFOLD_FAKE_SCENARIO_FILE: scenarioFile, RAMIFOLD_FAKE_RECORD_DIR: recordDir, RAMIFOLD_FAKE_SCENARIO: undefined },
      });
      let pending: Pending | null = null;
      let killed = false;
      let questionId: string;
      let answerSaved = false;
      let ops = 0;
      try {
        const client = await connect(crashing);
        const suggest = await call(client, "POST", `${nodeUrl(suggestNode)}/suggestions/request`, {});
        expect(suggest.status, log).toBe(202);
        expect(await finished(client, suggest.body.requestId), log).toMatchObject({ outcome: "complete" });
        const summary = await call(client, "POST", `${nodeUrl(summaryNode)}/summary/request`, { replaceConfirmed: true });
        expect(summary.status, log).toBe(202);
        expect(await finished(client, summary.body.requestId), log).toMatchObject({ outcome: "complete" });
        const suggestions = [...((await nodeDetail(client, suggestNode)).suggestions ?? [])];
        expect(suggestions.length, log).toBeGreaterThan(0);
        let draft = (await nodeDetail(client, summaryNode)).aiDraft;
        expect(draft?.content, log).toBe(demoAnswers.summarize);

        const asked = await call(client, "POST", `${nodeUrl(chatNode)}/chat/messages`, { text: `Question of run ${run}` });
        expect(asked.status, log).toBe(202);
        questionId = asked.body.messageId as string;
        const answerRequest = asked.body.requestId;
        const timer = setTimeout(() => {
          killed = true;
          crashing.kill("SIGKILL");
        }, killAfterMs);

        // 2. Writer: one request after the other until the abort; the chat node and its ancestors stay.
        const protectedIds = ancestorsAndSelf(model, chatNode);
        while (!killed) {
          answerSaved ||= client.events.some((e) => e.name === "ai_request_finished" && e.data.requestId === answerRequest && e.data.saved === true);
          const deletable = nonRoot().filter((id) => !protectedIds.has(id));
          const choices: Array<() => Promise<void>> = [];
          const add = async () => {
            const op: Pending = { kind: "add", parentId: pick([...model.nodes.keys()]), title: `Node ${run}.${++ops}` };
            pending = op;
            const reply = await call(client, "POST", `/api/plans/${PLAN_ID}/nodes`, { parentId: op.parentId, title: op.title, objective: "" });
            expect(reply.status, `${log}: add`).toBe(201);
            model.nodes.set(reply.body.nodeId as string, { parentId: op.parentId, title: op.title });
          };
          const save = async () => {
            const nodeId = pick([...model.nodes.keys()]);
            const op: Pending = { kind: "save", nodeId, content: `Result ${run}.${++ops}` };
            pending = op;
            const basis = model.results.has(nodeId) ? "saved" : "empty";
            const reply = await call(client, "POST", `${nodeUrl(nodeId)}/results`, { status: pick(["concept", "fixed"]), content: op.content, basis, aiDraftId: null });
            expect(reply.status, `${log}: save`).toBe(201);
            model.results.set(nodeId, op.content);
          };
          const remove = async () => {
            const op: Pending = { kind: "delete", nodeId: pick(deletable) };
            pending = op;
            const reply = await call(client, "DELETE", nodeUrl(op.nodeId), {});
            expect(reply.status, `${log}: delete`).toBe(200);
            for (const id of subtree(model, op.nodeId)) {
              model.nodes.delete(id);
              model.results.delete(id);
            }
          };
          const accept = async () => {
            const item = suggestions.shift()!;
            const op: Pending = { kind: "accept", parentId: suggestNode, title: item.title };
            pending = op;
            const reply = await call(client, "POST", `${nodeUrl(suggestNode)}/suggestions/accept`, { items: [item] });
            expect(reply.status, `${log}: accept`).toBe(201);
            for (const created of reply.body.created as Array<{ nodeId: string; title: string }>) {
              model.nodes.set(created.nodeId, { parentId: suggestNode, title: created.title });
            }
          };
          const saveDraft = async () => {
            const op: Pending = { kind: "save", nodeId: summaryNode, content: `${draft!.content}\n\nEdited in run ${run}` };
            pending = op;
            const reply = await call(client, "POST", `${nodeUrl(summaryNode)}/results`, { status: "concept", content: op.content, basis: "ai_draft", aiDraftId: draft!.draftId });
            expect(reply.status, `${log}: save summary`).toBe(201);
            model.results.set(summaryNode, op.content);
            draft = null;
          };
          if (model.nodes.size < MAX_LIVE_NODES) choices.push(add, add);
          choices.push(save, save);
          if (deletable.length > 0) choices.push(remove);
          if (model.nodes.size >= MAX_LIVE_NODES && deletable.length > 0) choices.push(remove, remove);
          if (suggestions.length > 0 && model.nodes.has(suggestNode)) choices.push(accept);
          if (draft !== null && model.nodes.has(summaryNode)) choices.push(saveDraft);
          try {
            await pick(choices)();
            pending = null;
          } catch (error) {
            if (!killed) throw error;
          }
        }
        clearTimeout(timer);
        client.close();
      } finally {
        if (!killed) crashing.kill("SIGKILL");
        await crashing.exited;
      }
      const open = pending as Pending | null;
      log += `, SIGKILL after ${killAfterMs} ms, ${ops} writes, open: ${open === null ? "none" : JSON.stringify(open)}`;
      console.log(`[crash-loop] ${log}`);
      // Chats of nodes in an open deletion may be gone partly; they no longer count as history.
      if (open?.kind === "delete") for (const id of subtree(model, open.nodeId)) chatHistory.delete(id);

      // 3. First restart: all plans readable, the reported changes are there; the same chat goes on.
      const restarted = await startRamifold({ folder: projectFolder, env: { RAMIFOLD_FAKE_SCENARIO: "demo", RAMIFOLD_FAKE_SCENARIO_FILE: undefined } });
      let expectedEntries: number;
      try {
        const client = await connect(restarted);
        const tree = await loadAllPlans(client);
        await expectReportedChanges(client, tree, model, pending, log);

        const before = chatHistory.get(chatNode) ?? [];
        const entries = (await nodeDetail(client, chatNode)).chat.entries;
        expect(comparable(entries.slice(0, before.length)), `${log}: earlier chat`).toEqual(comparable(before));
        const [question, answer, ...rest] = entries.slice(before.length);
        expect(rest, log).toEqual([]);
        expect(question, log).toMatchObject({ kind: "planner", id: questionId!, status: "sent" });
        expect(answer, log).toMatchObject({ kind: "ai", replyTo: questionId! });
        expect(demoAnswers.chat.startsWith(answer!.text), `${log}: the torn answer is a prefix of the streamed answer`).toBe(true);
        if (answerSaved) expect(answer, log).toMatchObject({ status: "complete", text: demoAnswers.chat });
        else expect(["complete", "incomplete"], log).toContain(answer!.status);

        const resend = answer!.resendable && rng() < 0.5;
        const next = resend
          ? await call(client, "POST", `${nodeUrl(chatNode)}/chat/resend`, { messageId: questionId! })
          : await call(client, "POST", `${nodeUrl(chatNode)}/chat/messages`, { text: `Follow-up of run ${run}` });
        expect(next.status, `${log}: ${resend ? "Send again" : "further question"}`).toBe(202);
        expect(await finished(client, next.body.requestId), log).toMatchObject({ outcome: "complete", saved: true });
        // "Send again" adds an answer; a derived answer without any answer line (abort before `ai_start`) is replaced
        // by it (TechSpec 2.7). A further question adds question and answer.
        expectedEntries = entries.length + (resend ? (answer!.derived ? 0 : 1) : 2);
        client.close();
      } finally {
        await restarted.stop();
      }

      // 4. Second restart: 0 unreadable plans; the chat ends with the new complete answer.
      const again = await startRamifold({ folder: projectFolder, env: { RAMIFOLD_FAKE_SCENARIO: "demo", RAMIFOLD_FAKE_SCENARIO_FILE: undefined } });
      try {
        const client = await connect(again);
        const tree = await loadAllPlans(client);
        await expectReportedChanges(client, tree, model, null, `${log}, second restart`);
        const entries = (await nodeDetail(client, chatNode)).chat.entries;
        expect(entries, log).toHaveLength(expectedEntries);
        expect(entries.at(-1), log).toMatchObject({ kind: "ai", status: "complete", text: demoAnswers.chat });
        for (const id of [...chatHistory.keys()]) if (!model.nodes.has(id)) chatHistory.delete(id);
        chatHistory.set(chatNode, entries);
        client.close();
      } finally {
        await again.stop();
      }
    }
    passed = true;
  }, 30 * 60_000);
});
