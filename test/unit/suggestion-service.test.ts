import { describe, expect, it } from "vitest";
import type { AgentRunResult, AgentRunSpec } from "../../src/server/agent/agent-port";
import type { ChatEventLine, NodeFile, SessionEntry } from "../../src/server/area/file-schemas";
import type { LoadedPlan } from "../../src/server/area/plan-validator";
import { contextFingerprint } from "../../src/server/context/context-builder";
import type { ErrorReport } from "../../src/server/observability/error-reporter";
import { AiRequestCoordinator } from "../../src/server/plan/ai-request-coordinator";
import {
  NodeNotFoundError,
  PlanReadOnlyError,
  SaveFailedError,
  SuggestionNotFoundError,
  ValidationFailedError,
} from "../../src/server/plan/plan-errors";
import type { TreeEditService } from "../../src/server/plan/tree-edit-service";
import { ResultChangeTool } from "../../src/server/plan/result-change-tool";
import { SuggestionService } from "../../src/server/plan/suggestion-service";
import { type OpenSuggestion, SuggestionStore } from "../../src/server/plan/suggestion-store";
import type { AiRequestFinishedEvent } from "../../src/shared/sse-events";
import { withoutOutline } from "../helpers/plan-outline";

// SuggestionService with test doubles (TechSpec 2.8, 2.9): request with fork or new one-off session, task only on
// stdin, open suggestions discarded on acceptance, the answer checked by parseSuggestions and kept in SuggestionStore;
// chat and session entry stay unchanged. Against fake-claude: integration test suggestions.test.ts.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R9P1";
const ROOT = "01JDQ7Z8M3A6Y2W4X5V7T9R9A0";
const NODE = "01JDQ7Z8M3A6Y2W4X5V7T9R9A2";
const WINDOW = "01JDQ7Z8M3A6Y2W4X5V7T9R9W1";
const CHAT = "01JDQ7Z8M3A6Y2W4X5V7T9R9C1";
const Q1 = "01JDQ7Z8M3A6Y2W4X5V7T9R9Q1";
const A1 = "01JDQ7Z8M3A6Y2W4X5V7T9R9B1";
const AT = "2026-11-24T09:42:00.000Z";
const SESSION = "4b1c7a8e-0f5d-4b8e-9a51-2a3c9d3e7f10";
const THREE = JSON.stringify({
  suggestions: [
    { title: "Kandidaten vergleichen", objective: "Drei Modelle gegenüberstellen." },
    { title: "Lizenz prüfen", objective: "Lizenzbedingungen klären." },
    { title: "Evaluation festlegen" },
  ],
});

const node = (id: string, parentId: string | null, title: string): NodeFile => ({
  id,
  parentId,
  position: "a0",
  title,
  objective: `objective of ${title}`,
  createdAt: AT,
  updatedAt: AT,
});

const chatEvents: ChatEventLine[] = [
  { t: "planner_message", id: Q1, text: "Welche Modelle?", at: AT },
  { t: "ai_start", id: A1, replyTo: Q1, sessionRebuilt: false, at: AT },
  { t: "ai_text", id: A1, text: "Drei Kandidaten." },
  { t: "ai_end", id: A1, status: "complete", at: AT },
];

function setup(options: { withChat?: boolean; sessionEntry?: SessionEntry | null; canForkSession?: boolean } = {}) {
  const plan: LoadedPlan = {
    planId: PLAN_ID,
    createdAt: AT,
    title: "RAG",
    nodes: [node(ROOT, null, "RAG"), node(NODE, ROOT, "Retrieval")],
    results: new Map(),
    chats: new Map(),
  };
  if (options.withChat) {
    plan.chats.set(NODE, { chatId: CHAT, header: { t: "chat", id: CHAT, nodeId: NODE, createdAt: AT }, events: [...chatEvents] });
  }
  const reports: ErrorReport[] = [];
  const finished: AiRequestFinishedEvent[] = [];
  const specs: AgentRunSpec[] = [];
  const ends: Array<(result: AgentRunResult) => void> = [];
  const planRegistry = { getLoaded: async () => ({ state: "writable" as const, planId: PLAN_ID, plan, stamp: null as never, detectedAt: null }) };
  const coordinator = new AiRequestCoordinator({
    projectFolder: "/work/project",
    resultTool: new ResultChangeTool({ planRegistry, port: () => 4100 }),
    planRegistry,
    consentService: { assertConfirmed: async () => undefined },
    agentGateway: {
      ensureAvailable: async () => ({ status: "ok", version: null }),
      runFiles: () => [],
      run: (spec) => {
        specs.push(spec);
        return { done: new Promise<AgentRunResult>((resolve) => ends.push(resolve)), abort: () => undefined };
      },
    },
    areaStore: { writeRunFiles: async () => undefined, deleteRunFiles: async () => undefined },
    windowHub: { aiRequestStarted: () => undefined, aiRequestFinished: (event) => void finished.push(event) },
    errorReporter: { report: async (report) => void reports.push(report) },
  });
  const store = new SuggestionStore();
  const service = new SuggestionService({
    planRegistry,
    areaStore: { readSessionEntry: async () => options.sessionEntry ?? null },
    aiRequestCoordinator: coordinator,
    suggestionStore: store,
    treeEditService: { addChildren: async () => expect.unreachable() },
    agent: { kind: "claude-code", capabilities: { canForkSession: options.canForkSession ?? true } },
  });
  const request = () => service.requestSuggestions(PLAN_ID, NODE, WINDOW);
  const settle = async () => {
    for (let i = 0; i < 5; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
  };
  /** Ends the latest run and waits for the end of the request (or the start of the fallback run). */
  const endRun = async (result: AgentRunResult) => {
    ends.at(-1)!(result);
    await settle();
  };
  return { service, coordinator, store, plan, specs, finished, reports, request, endRun };
}

/** The session entry a chat run in node 2 would have saved: same fingerprint, knows the chat up to A1. */
async function matchingEntry(): Promise<SessionEntry> {
  const probe = setup({ withChat: true });
  await probe.request();
  const base = probe.specs[0]!.context.replace(/\n<previous-conversation>[\s\S]*<\/previous-conversation>/, "");
  return {
    agent: "claude-code",
    sessionId: SESSION,
    contextFingerprint: contextFingerprint(base),
    historyThroughMessageId: null,
    knownThroughMessageId: A1,
    updatedAt: AT,
  };
}

describe("SuggestionService.requestSuggestions", () => {
  it("AC-REQ-037-01: the task goes only over stdin; three suggestions with title and objective in the order of the AI", async () => {
    const t = setup();
    const { requestId } = await t.request();
    expect(requestId).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(withoutOutline(t.specs[0]!.message)).toBe(
      'Suggest sub-items for the current node 1 Retrieval. Base them on the context and the previous conversation. Reply only with a JSON object in this form, without any other text:\n{"suggestions":[{"title":"...","objective":"...","similarTo":""}]}\nSuggest at least one sub-item. Each title has at most 200 characters.\nCompare each sub-item with all nodes of the latest plan outline, in every branch. If an existing node plans essentially the same topic, even in other words, set similarTo to the number of that node, for example "4"; if several fit, use the most similar one. Otherwise leave similarTo empty. A node that is only related, broader, or covers the topic in part does not count. Never leave out a sub-item because a similar node exists, and never mention the similar node in title or objective.',
    );
    expect(t.specs[0]!.context).not.toContain("Suggest sub-items");
    expect(t.specs[0]!.session).toEqual({ mode: "new" });
    await t.endRun({ outcome: "complete", sessionId: "fork-session", resultText: THREE });
    expect(t.finished).toEqual([expect.objectContaining({ requestId, kind: "suggest", outcome: "complete", cause: null })]);
    expect(t.service.openSuggestions(t.plan, NODE)!.map(({ title, objective }) => ({ title, objective }))).toEqual([
      { title: "Kandidaten vergleichen", objective: "Drei Modelle gegenüberstellen." },
      { title: "Lizenz prüfen", objective: "Lizenzbedingungen klären." },
      { title: "Evaluation festlegen", objective: "" },
    ]);
  });

  it("AC-REQ-037-01: with a matching chat session the request forks it with the context of the next chat message", async () => {
    const t = setup({ withChat: true, sessionEntry: await matchingEntry() });
    await t.request();
    expect(t.specs[0]!.session).toEqual({ mode: "fork", sessionId: SESSION });
    expect(t.specs[0]!.context).not.toContain("<previous-conversation>");
  });

  it("without a fork the one-off session gets the whole chat as history", async () => {
    const t = setup({ withChat: true, sessionEntry: await matchingEntry(), canForkSession: false });
    await t.request();
    expect(t.specs[0]!.session).toEqual({ mode: "new" });
    expect(t.specs[0]!.context).toContain("<previous-conversation>");
    expect(t.specs[0]!.context).toContain("Drei Kandidaten.");
  });

  it("session_unknown of the fork: one new run with the whole chat and the same task; its suggestions are kept", async () => {
    const t = setup({ withChat: true, sessionEntry: await matchingEntry() });
    await t.request();
    await t.endRun({ outcome: "failed", cause: "session_unknown", sessionId: null, exitCode: 1, signal: null });
    expect(t.specs).toHaveLength(2);
    expect(t.specs[1]!.session).toEqual({ mode: "new" });
    expect(withoutOutline(t.specs[1]!.message)).toBe(withoutOutline(t.specs[0]!.message));
    expect(t.specs[1]!.context).toContain("<previous-conversation>");
    await t.endRun({ outcome: "complete", sessionId: null, resultText: THREE });
    expect(t.service.openSuggestions(t.plan, NODE)).toHaveLength(3);
    expect(t.reports).toEqual([]);
  });

  it("the own result stands between outline and task; a fork that knows it gets it only in the fallback run (#546)", async () => {
    const block = '<current-result status="no result yet"></current-result>';
    const sessionEntry = { ...(await matchingEntry()), resultFingerprint: contextFingerprint(block) };
    const t = setup({ withChat: true, sessionEntry });
    await t.request();
    expect(t.specs[0]!.session).toEqual({ mode: "fork", sessionId: SESSION });
    expect(t.specs[0]!.message).not.toContain("<current-result");
    await t.endRun({ outcome: "failed", cause: "session_unknown", sessionId: null, exitCode: 1, signal: null });
    expect(t.specs[1]!.message).toContain(`</plan-outline>\n\n${block}\n\nSuggest sub-items`);
  });

  it("AC-REQ-037-02: no usable list ends as failed unusable_result; nothing is kept and a new request is possible", async () => {
    const t = setup();
    await t.request();
    await t.endRun({ outcome: "complete", sessionId: null, resultText: JSON.stringify({ suggestions: [] }) });
    expect(t.finished).toEqual([expect.objectContaining({ outcome: "failed", cause: "unusable_result" })]);
    expect(t.service.openSuggestions(t.plan, NODE)).toBeNull();
    expect(t.coordinator.running).toBeNull();
    await expect(t.request()).resolves.toMatchObject({ requestId: expect.any(String) });
  });

  it("another cause ends as failed with that cause; Stop ends as aborted", async () => {
    const t = setup();
    await t.request();
    await t.endRun({ outcome: "failed", cause: "not_authenticated", sessionId: null, exitCode: 1, signal: null });
    expect(t.finished.at(-1)).toMatchObject({ outcome: "failed", cause: "not_authenticated" });
    await t.request();
    await t.endRun({ outcome: "aborted", cause: "aborted_by_planner", sessionId: null });
    expect(t.finished.at(-1)).toMatchObject({ outcome: "aborted", cause: "aborted_by_planner" });
  });

  it("KL-05: open suggestions are discarded as soon as the server accepts a new request; the new list replaces them", async () => {
    const t = setup();
    await t.request();
    await t.endRun({ outcome: "complete", sessionId: null, resultText: THREE });
    expect(t.service.openSuggestions(t.plan, NODE)).toHaveLength(3);
    await t.request();
    expect(t.service.openSuggestions(t.plan, NODE)).toBeNull();
    await t.endRun({ outcome: "complete", sessionId: null, resultText: JSON.stringify({ suggestions: [{ title: "Neu" }] }) });
    expect(t.service.openSuggestions(t.plan, NODE)!.map((suggestion) => suggestion.title)).toEqual(["Neu"]);
  });

  it("a rejected request keeps the open suggestions", async () => {
    const t = setup();
    await t.request();
    await t.endRun({ outcome: "complete", sessionId: null, resultText: THREE });
    // A chat request in the root holds the slot.
    await t.coordinator.start({
      kind: "chat",
      planId: PLAN_ID,
      nodeId: ROOT,
      windowId: WINDOW,
      prepare: async () => ({ context: "c", message: "m", session: { mode: "new" } }),
    });
    await expect(t.request()).rejects.toMatchObject({ code: "ai_request_running" });
    expect(t.service.openSuggestions(t.plan, NODE)).toHaveLength(3);
  });

  it("the chat of the node stays unchanged", async () => {
    const t = setup({ withChat: true });
    await t.request();
    await t.endRun({ outcome: "complete", sessionId: "fork-session", resultText: THREE });
    expect(t.plan.chats.get(NODE)!.events).toEqual(chatEvents);
  });

  it("a node deleted while running gets no suggestions (reason node_deleted)", async () => {
    const t = setup();
    await t.request();
    t.plan.nodes = t.plan.nodes.filter((candidate) => candidate.id !== NODE);
    await t.endRun({ outcome: "complete", sessionId: null, resultText: THREE });
    expect(t.finished).toEqual([expect.objectContaining({ outcome: "failed", reason: "node_deleted" })]);
    expect(t.store.list(PLAN_ID, NODE)).toEqual([]);
  });
});

// Accepting suggestions (TechSpec 2.9 "Übernehmen", REQ-038, REQ-039): all titles checked first, then the nodes in one
// write job of TreeEditService; accepted suggestions leave the store.

/** The stored suggestion as the windows get it, without a similar node. */
const unmarked = ({ suggestionId, title, objective }: OpenSuggestion) => ({ suggestionId, title, objective, similarNode: null });

function setupAccept(options: { state?: "writable" | "read_only"; fail?: Error } = {}) {
  const plan: LoadedPlan = {
    planId: PLAN_ID,
    createdAt: AT,
    title: "RAG",
    nodes: [node(ROOT, null, "RAG"), node(NODE, ROOT, "Retrieval")],
    results: new Map(),
    chats: new Map(),
  };
  const planRegistry = { getLoaded: async () => ({ state: options.state ?? "writable", planId: PLAN_ID, plan, stamp: null as never, detectedAt: null }) };
  const store = new SuggestionStore();
  store.replace(PLAN_ID, NODE, [
    { title: "Chunking", objective: "Chunks bilden" },
    { title: "Reranking", objective: "" },
    { title: "Caching", objective: "" },
  ]);
  const calls: Array<{ parentId: string; children: readonly { title: string; objective: string }[] }> = [];
  // The first write job fails with `options.fail`, the ones after it succeed.
  let fail = options.fail;
  // One write job after the other, like the WriteQueue: the caller goes on only after the queue moved to the next job;
  // after a failed job it first reads the loaded plan for `createdCount`, like TreeEditService.addChildren.
  let queue: Promise<unknown> = Promise.resolve();
  const treeEditService: Pick<TreeEditService, "addChildren"> = {
    addChildren: async (planId, parentId, children, check = () => undefined) => {
      const job = queue.then(() => {
        if (parentId !== NODE) throw new NodeNotFoundError(planId, parentId);
        check(plan);
        calls.push({ parentId, children });
        const failure = fail;
        fail = undefined;
        if (failure !== undefined) throw failure;
      });
      queue = job.catch(() => undefined);
      try {
        await job;
      } catch (error) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        throw error;
      }
      return {
        created: children.map((child, i) => ({ nodeId: `01JDQ7Z8M3A6Y2W4X5V7T9R9N${i}`, number: `1.${i + 1}`, title: child.title })),
        tree: [],
      };
    },
  };
  const service = new SuggestionService({
    planRegistry,
    areaStore: { readSessionEntry: async () => expect.unreachable() },
    aiRequestCoordinator: { start: async () => expect.unreachable() },
    suggestionStore: store,
    treeEditService,
    agent: { kind: "claude-code", capabilities: { canForkSession: true } },
  });
  const [chunking, reranking, caching] = store.list(PLAN_ID, NODE);
  return { service, store, plan, calls, chunking: chunking!, reranking: reranking!, caching: caching! };
}

describe("SuggestionService: similar nodes (#529)", () => {
  const COSTS = "01JDQ7Z8M3A6Y2W4X5V7T9R9A9";
  const SIMILAR = JSON.stringify({
    suggestions: [
      { title: "Laufende Ausgaben", objective: "", similarTo: "2" },
      { title: "Neu", objective: "", similarTo: "" },
      { title: "Unbekannt", objective: "", similarTo: "9.9" },
    ],
  });
  const COMPLETE: AgentRunResult = { outcome: "complete", sessionId: null, resultText: SIMILAR };
  const setupSimilar = () => {
    const t = setup();
    const costs = { ...node(COSTS, ROOT, "Betrieb und Kosten"), position: "a1" };
    t.plan.nodes.push(costs);
    const similarNodes = () => t.service.openSuggestions(t.plan, NODE)!.map((suggestion) => suggestion.similarNode);
    return { ...t, costs, similarNodes };
  };

  it("a similar node is named with number and title; an empty or unknown number gives no mark", async () => {
    const t = setupSimilar();
    await t.request();
    await t.endRun(COMPLETE);
    expect(t.similarNodes()).toEqual([{ number: "2", title: "Betrieb und Kosten" }, null, null]);
  });

  it("the number counts as of the start of the request", async () => {
    const t = setupSimilar();
    await t.request();
    t.plan.nodes.push({ ...node("01JDQ7Z8M3A6Y2W4X5V7T9R9A8", ROOT, "Dazwischen"), position: "a0V" });
    await t.endRun(COMPLETE);
    expect(t.similarNodes()).toEqual([{ number: "3", title: "Betrieb und Kosten" }, null, null]);
  });

  it("the mark follows renaming and moving, and goes when the node is deleted", async () => {
    const t = setupSimilar();
    await t.request();
    await t.endRun(COMPLETE);
    Object.assign(t.costs, { title: "Betrieb", position: "Zz" });
    expect(t.similarNodes()[0]).toEqual({ number: "1", title: "Betrieb" });
    t.plan.nodes.splice(t.plan.nodes.indexOf(t.costs), 1);
    expect(t.similarNodes()).toEqual([null, null, null]);
  });
});

describe("SuggestionService.accept", () => {
  it("AC-REQ-038-01: the changed title and objective become the node; the suggestion leaves the store, the rest stays in order", async () => {
    const { service, store, calls, chunking, reranking, caching } = setupAccept();
    const accepted = await service.accept(PLAN_ID, NODE, [
      { suggestionId: chunking.suggestionId, title: "  Chunking-Strategie ", objective: "Chunk-Größe und Überlappung festlegen" },
    ]);
    expect(calls).toEqual([{ parentId: NODE, children: [{ title: "Chunking-Strategie", objective: "Chunk-Größe und Überlappung festlegen" }] }]);
    expect(accepted.created).toEqual([{ nodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R9N0", number: "1.1", title: "Chunking-Strategie" }]);
    expect(accepted.remaining).toEqual([unmarked(reranking), unmarked(caching)]);
    expect(store.list(PLAN_ID, NODE)).toEqual([reranking, caching]);
  });

  it("AC-REQ-038-02: an empty title (also only spaces) or one over 200 characters creates nothing: 422 with items[<i>].title", async () => {
    const { service, store, calls, chunking, reranking } = setupAccept();
    const before = store.list(PLAN_ID, NODE);
    const error = await service
      .accept(PLAN_ID, NODE, [
        { suggestionId: chunking.suggestionId, title: "Chunking", objective: "" },
        { suggestionId: reranking.suggestionId, title: "   ", objective: "" },
      ])
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ValidationFailedError);
    expect((error as ValidationFailedError).details).toEqual({ fields: [{ field: "items[1].title", rule: "required" }] });
    const tooLong = await service
      .accept(PLAN_ID, NODE, [{ suggestionId: chunking.suggestionId, title: "x".repeat(201), objective: "y".repeat(5000) }])
      .catch((e: unknown) => e);
    expect((tooLong as ValidationFailedError).details).toEqual({ fields: [{ field: "items[0].title", rule: "max_length" }] });
    expect(calls).toEqual([]);
    expect(store.list(PLAN_ID, NODE)).toEqual(before);
  });

  it("a suggestion accepted or discarded already: 404 suggestion_not_found, checked inside the write job, nothing created", async () => {
    const { service, store, calls, chunking, reranking } = setupAccept();
    await service.accept(PLAN_ID, NODE, [{ suggestionId: chunking.suggestionId, title: "Chunking", objective: "" }]);
    const error = await service
      .accept(PLAN_ID, NODE, [
        { suggestionId: reranking.suggestionId, title: "Reranking", objective: "" },
        { suggestionId: chunking.suggestionId, title: "Chunking", objective: "" },
      ])
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SuggestionNotFoundError);
    expect(calls).toHaveLength(1);
    expect(store.list(PLAN_ID, NODE).map((s) => s.title)).toEqual(["Reranking", "Caching"]);
  });

  it("CR-225-01: two parallel accepts of the same suggestion create one node; the one checked second gets 404", async () => {
    const { service, store, calls, chunking, reranking, caching } = setupAccept();
    const item = { suggestionId: chunking.suggestionId, title: "Chunking", objective: "" };
    const results = await Promise.allSettled([service.accept(PLAN_ID, NODE, [item]), service.accept(PLAN_ID, NODE, [item])]);
    expect(results.map((result) => result.status)).toEqual(["fulfilled", "rejected"]);
    expect((results[1] as PromiseRejectedResult).reason).toBeInstanceOf(SuggestionNotFoundError);
    expect(calls).toHaveLength(1);
    expect(store.list(PLAN_ID, NODE)).toEqual([reranking, caching]);
  });

  it("CR-225-01: parallel accepts, the first fails with createdCount 0: the second sees the suggestion open and creates it", async () => {
    const { service, store, calls, chunking, reranking, caching } = setupAccept({ fail: new SaveFailedError("disk_full", { createdCount: 0 }) });
    const item = { suggestionId: chunking.suggestionId, title: "Chunking", objective: "" };
    const results = await Promise.allSettled([service.accept(PLAN_ID, NODE, [item]), service.accept(PLAN_ID, NODE, [item])]);
    expect(results.map((result) => result.status)).toEqual(["rejected", "fulfilled"]);
    expect((results[0] as PromiseRejectedResult).reason).toBeInstanceOf(SaveFailedError);
    expect(calls).toHaveLength(2);
    expect(store.list(PLAN_ID, NODE)).toEqual([reranking, caching]);
  });

  it("CR-225-01: parallel accepts, the first fails after creating the node (createdCount 1): the second gets 404", async () => {
    const { service, store, calls, chunking, reranking, caching } = setupAccept({ fail: new SaveFailedError("disk_full", { createdCount: 1 }) });
    const item = { suggestionId: chunking.suggestionId, title: "Chunking", objective: "" };
    const results = await Promise.allSettled([service.accept(PLAN_ID, NODE, [item]), service.accept(PLAN_ID, NODE, [item])]);
    expect(results.map((result) => result.status)).toEqual(["rejected", "rejected"]);
    expect((results[0] as PromiseRejectedResult).reason).toBeInstanceOf(SaveFailedError);
    expect((results[1] as PromiseRejectedResult).reason).toBeInstanceOf(SuggestionNotFoundError);
    expect(calls).toHaveLength(1);
    expect(store.list(PLAN_ID, NODE)).toEqual([reranking, caching]);
  });

  it("CR-225-02: the same suggestion twice in one request: 404 suggestion_not_found before writing, the store unchanged", async () => {
    const { service, store, calls, chunking } = setupAccept();
    const before = store.list(PLAN_ID, NODE);
    const item = { suggestionId: chunking.suggestionId, title: "Chunking", objective: "" };
    const error = await service.accept(PLAN_ID, NODE, [item, { ...item, title: "Chunking 2" }]).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SuggestionNotFoundError);
    expect(calls).toEqual([]);
    expect(store.list(PLAN_ID, NODE)).toEqual(before);
  });

  it("a failed write releases the claim: the suggestion can be accepted afterwards", async () => {
    const t = setupAccept({ fail: new SaveFailedError("disk_full", { createdCount: 0 }) });
    const item = { suggestionId: t.chunking.suggestionId, title: "Chunking", objective: "" };
    await expect(t.service.accept(PLAN_ID, NODE, [item])).rejects.toBeInstanceOf(SaveFailedError);
    await expect(t.service.accept(PLAN_ID, NODE, [item])).resolves.toMatchObject({ remaining: [unmarked(t.reranking), unmarked(t.caching)] });
  });

  it("an unknown node: 404 node_not_found; a read-only plan: 409 plan_read_only; nothing created, the store unchanged", async () => {
    const unknown = setupAccept();
    const notFound = await unknown.service
      .accept(PLAN_ID, ROOT, [{ suggestionId: unknown.chunking.suggestionId, title: "Chunking", objective: "" }])
      .catch((e: unknown) => e);
    expect(notFound).toBeInstanceOf(NodeNotFoundError);

    const readOnly = setupAccept({ state: "read_only" });
    const error = await readOnly.service
      .accept(PLAN_ID, NODE, [{ suggestionId: readOnly.chunking.suggestionId, title: "Chunking", objective: "" }])
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PlanReadOnlyError);
    expect((error as PlanReadOnlyError).details).toEqual({ planId: PLAN_ID, planTitle: "RAG" });
    expect(readOnly.calls).toEqual([]);
    expect(readOnly.store.list(PLAN_ID, NODE)).toHaveLength(3);
  });

  it("save_failed after k nodes: the suggestions of the k created nodes leave the store, the others stay; the error is passed on", async () => {
    const failure = new SaveFailedError("disk_full", { createdCount: 1 });
    const { service, store, chunking, reranking, caching } = setupAccept({ fail: failure });
    const error = await service
      .accept(PLAN_ID, NODE, [
        { suggestionId: reranking.suggestionId, title: "Reranking", objective: "" },
        { suggestionId: chunking.suggestionId, title: "Chunking", objective: "" },
      ])
      .catch((e: unknown) => e);
    expect(error).toBe(failure);
    expect(store.list(PLAN_ID, NODE)).toEqual([chunking, caching]);
  });
});

describe("SuggestionService.discard", () => {
  it("AC-REQ-040-01: discarding B leaves A and C open in order; no write job runs, so the tree stays unchanged", async () => {
    const { service, store, calls, chunking, reranking, caching } = setupAccept();
    const discarded = await service.discard(PLAN_ID, NODE, [reranking.suggestionId]);
    expect(discarded).toEqual({ remaining: [unmarked(chunking), unmarked(caching)] });
    expect(store.list(PLAN_ID, NODE)).toEqual([chunking, caching]);
    expect(calls).toEqual([]);
  });

  it("AC-REQ-040-02: discarding all leaves no open suggestion; the tree stays unchanged", async () => {
    const { service, plan, calls, chunking, reranking, caching } = setupAccept();
    const ids = [chunking.suggestionId, reranking.suggestionId, caching.suggestionId];
    expect(await service.discard(PLAN_ID, NODE, ids)).toEqual({ remaining: [] });
    expect(service.openSuggestions(plan, NODE)).toBeNull();
    expect(calls).toEqual([]);
  });

  it("a suggestion gone meanwhile (accepted or discarded in another window) is ignored; the rest is answered", async () => {
    const { service, chunking, reranking, caching } = setupAccept();
    await service.discard(PLAN_ID, NODE, [chunking.suggestionId]);
    expect(await service.discard(PLAN_ID, NODE, [chunking.suggestionId, "01JDQ7Z8M3A6Y2W4X5V7T9R9ZZ"])).toEqual({
      remaining: [unmarked(reranking), unmarked(caching)],
    });
  });

  it("a read-only plan: 409 plan_read_only, the store unchanged", async () => {
    const { service, store, chunking } = setupAccept({ state: "read_only" });
    const before = store.list(PLAN_ID, NODE);
    const error = await service.discard(PLAN_ID, NODE, [chunking.suggestionId]).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PlanReadOnlyError);
    expect((error as PlanReadOnlyError).details).toEqual({ planId: PLAN_ID, planTitle: "RAG" });
    expect(store.list(PLAN_ID, NODE)).toEqual(before);
  });
});
