import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import type { PlanStamp } from "../../src/server/area/plan-stamp";
import type { LoadedPlan } from "../../src/server/area/plan-validator";
import { projectChat } from "../../src/server/plan/chat-projection";
import { NodeNotFoundError, PlanUnreadableError, ValidationFailedError } from "../../src/server/plan/plan-errors";
import { PlanService } from "../../src/server/plan/plan-service";
import { buildTreeDto } from "../../src/server/plan/tree-model";
import { nodeDetailSchema, planViewSchema, type PlanListItemDto } from "../../src/shared/api-schemas";

const unusedTreeEdit = {
  addChild: async () => expect.unreachable(),
  rename: async () => expect.unreachable(),
  changeObjective: async () => expect.unreachable(),
  moveSibling: async () => expect.unreachable(),
  deletionImpact: async () => expect.unreachable(),
  deleteSubtree: async () => expect.unreachable(),
};

const unusedResults = {
  saveResult: async () => expect.unreachable(),
  acquireResultLock: async () => expect.unreachable(),
  resultLock: async () => expect.unreachable(),
  releaseResultLock: async () => expect.unreachable(),
};
/** The window that asks (header `X-Ramifold-Window`). */
const WINDOW = "01JDQ7Z8M3A6Y2W4X5V7T9R1W0";

const unusedConsent = {
  isConfirmed: async () => expect.unreachable(),
  confirm: async () => expect.unreachable(),
};
const unusedCoordinator = { abort: async () => expect.unreachable(), running: null };
const unusedChat = { sendMessage: async () => expect.unreachable(), resendMessage: async () => expect.unreachable(), sendAnswers: async () => expect.unreachable(), chatView: (plan: LoadedPlan, nodeId: string) => projectChat(plan.chats.get(nodeId) ?? null), previewContext: async () => expect.unreachable() };
/** Summary, AI draft and result lock of a node without a summary: no draft, lock `free`; no proposed change is used. */
const noSummary = {
  resultChangeService: { apply: async () => expect.unreachable(), discard: async () => expect.unreachable() },
  summaryService: { requestSummary: async () => expect.unreachable() },
  aiDraftStore: { get: () => null, nodeIdsWithDraft: () => new Set<string>() },
  editLockRegistry: { view: () => "free" as const },
};
const unusedExport = { export: async () => expect.unreachable() };
const noSuggestions = {
  requestSuggestions: async () => expect.unreachable(),
  openSuggestions: () => null,
  accept: async () => expect.unreachable(),
  discard: async () => expect.unreachable(),
};

describe("PlanService.listPlans", () => {
  it("returns the listing of PlanRegistry (TechSpec 2.3)", async () => {
    const plans: PlanListItemDto[] = [
      { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R1P0", title: "C", createdAt: "2026-11-03T10:00:00.000Z", readable: true, unreadable: null },
      {
        planId: "01JDQ7Z8M3A6Y2W4X5V7T9R1P1",
        title: null,
        createdAt: null,
        readable: false,
        unreadable: { cause: "damaged", location: ".ramifold/plans/01JDQ7Z8M3A6Y2W4X5V7T9R1P1/plan.json" },
      },
    ];
    const service = new PlanService({ resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport, treeEditService: unusedTreeEdit, planRegistry: { list: async () => plans, getLoaded: async () => expect.unreachable(), getChecked: async () => expect.unreachable(), create: async () => expect.unreachable() } });
    await expect(service.listPlans()).resolves.toEqual({ plans });
  });
});

describe("PlanService.openPlan", () => {
  const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
  const rootId = "01JDQ7Z8M3A6Y2W4X5V7T9R1N0";
  const childId = "01JDQ7Z8M3A6Y2W4X5V7T9R1N1";
  const at = "2026-11-03T10:00:00.000Z";
  const node = (id: string, parentId: string | null, title: string) => ({
    id,
    parentId,
    position: "a0",
    title,
    objective: "",
    createdAt: at,
    updatedAt: at,
  });

  it("returns the loaded plan as PlanViewDto with the tree from TreeModel (TechSpec 2.3)", async () => {
    const plan = {
      planId,
      title: "Eigenes produktives RAG",
      createdAt: at,
      nodes: [node(childId, rootId, "Datenquellen"), node(rootId, null, "Eigenes produktives RAG")],
      results: new Map(),
      chats: new Map(),
    } as LoadedPlan;
    const getLoaded = async (id: string) => {
      expect(id).toBe(planId);
      return { state: "writable" as const, planId, plan, stamp: {} as PlanStamp, detectedAt: null };
    };
    const service = new PlanService({ resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport, treeEditService: unusedTreeEdit, planRegistry: { list: async () => [], getLoaded: async () => expect.unreachable(), getChecked: getLoaded, create: async () => expect.unreachable() } });

    const view = await service.openPlan(planId);

    expect(planViewSchema.parse(view)).toEqual({
      planId,
      title: "Eigenes produktives RAG",
      createdAt: at,
      readOnly: null,
      nodes: buildTreeDto(plan, new Set()),
    });
    expect(view.nodes.map((n) => [n.number, n.title])).toEqual([
      [null, "Eigenes produktives RAG"],
      ["1", "Datenquellen"],
    ]);
  });

  it("includes the instance AI draft in the tree returned on opening a plan", async () => {
    const plan = {
      planId, title: "Plan", createdAt: at,
      nodes: [node(rootId, null, "Plan"), node(childId, rootId, "Child")],
      results: new Map(), chats: new Map(),
    } as LoadedPlan;
    const service = new PlanService({
      resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator,
      chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport,
      aiDraftStore: { get: () => null, nodeIdsWithDraft: () => new Set([childId]) },
      treeEditService: unusedTreeEdit,
      planRegistry: { list: async () => [], getLoaded: async () => expect.unreachable(), getChecked: async () => ({ state: "writable" as const, planId, plan, stamp: {} as PlanStamp, detectedAt: null }), create: async () => expect.unreachable() },
    });
    expect((await service.openPlan(planId)).nodes.map((item) => item.hasAiDraft)).toEqual([false, true]);
  });

  it("passes on the errors of getChecked (404 plan_not_found, 409 plan_unreadable)", async () => {
    const error = new PlanUnreadableError({ title: "X", cause: "git_conflict", location: "l" });
    const service = new PlanService({
      resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport,
      treeEditService: unusedTreeEdit,
      planRegistry: { list: async () => [], getLoaded: async () => expect.unreachable(), getChecked: async () => Promise.reject(error), create: async () => expect.unreachable() },
    });
    await expect(service.openPlan(planId)).rejects.toBe(error);
  });
});

describe("PlanService.createPlan (TechSpec 2.3)", () => {
  const ids = { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R1P0", rootNodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R1N0" };

  function service() {
    const created: { title: string; objective: string }[] = [];
    const planService = new PlanService({
      resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport,
      treeEditService: unusedTreeEdit,
      planRegistry: {
        list: async () => expect.unreachable(),
        getLoaded: async () => expect.unreachable(),
        getChecked: async () => expect.unreachable(),
        create: async (input) => {
          created.push(input);
          return ids;
        },
      },
    });
    return { planService, created };
  }

  it("creates the plan with the trimmed title and the unchanged objective", async () => {
    const { planService, created } = service();
    await expect(planService.createPlan({ title: "  Eigenes produktives RAG ", objective: "  Produktives RAG\n" })).resolves.toEqual(ids);
    expect(created).toEqual([{ title: "Eigenes produktives RAG", objective: "  Produktives RAG\n" }]);
  });

  it("creates a plan with an empty objective (AC-REQ-005-04)", async () => {
    const { planService, created } = service();
    await planService.createPlan({ title: "Monitoring-Konzept", objective: "" });
    expect(created).toEqual([{ title: "Monitoring-Konzept", objective: "" }]);
  });

  it.each([
    ["", "required"],
    ["   ", "required"],
    ["a".repeat(201), "max_length"],
  ] as const)("rejects the title %j with 422 validation_failed rule %s and creates nothing (AC-REQ-005-02/-03)", async (title, rule) => {
    const { planService, created } = service();
    const error = await planService.createPlan({ title, objective: "x" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ValidationFailedError);
    expect(error).toMatchObject({ code: "validation_failed", details: { fields: [{ field: "title", rule }] } });
    expect(created).toEqual([]);
  });

  it("rejects a body that does not match the schema with a ZodError (400 bad_request)", async () => {
    const { planService, created } = service();
    await expect(planService.createPlan({ title: 5 })).rejects.toBeInstanceOf(ZodError);
    await expect(planService.createPlan(null)).rejects.toBeInstanceOf(ZodError);
    expect(created).toEqual([]);
  });
});

describe("PlanService.openNode", () => {
  const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
  const rootId = "01JDQ7Z8M3A6Y2W4X5V7T9R1N0";
  const childId = "01JDQ7Z8M3A6Y2W4X5V7T9R1N1";
  const grandchildId = "01JDQ7Z8M3A6Y2W4X5V7T9R1N2";
  const chatId = "01JDQ7Z8M3A6Y2W4X5V7T9R1C0";
  const at = "2026-11-03T10:00:00.000Z";
  const node = (id: string, parentId: string | null, title: string, objective = "") => ({
    id,
    parentId,
    position: "a0",
    title,
    objective,
    createdAt: at,
    updatedAt: at,
  });
  const version = (id: string, status: "concept" | "fixed", content: string, createdAt: string) => ({
    id,
    nodeId: grandchildId,
    status,
    content,
    createdAt,
  });
  const plan = {
    planId,
    title: "Eigenes produktives RAG",
    createdAt: at,
    nodes: [
      node(rootId, null, "Eigenes produktives RAG"),
      node(childId, rootId, "Retrieval"),
      node(grandchildId, childId, "Embedding-Modell", "Welches Embedding-Modell?"),
    ],
    results: new Map([
      [
        grandchildId,
        [
          version("01JDQ7Z8M3A6Y2W4X5V7T9R1V2", "concept", "Konzept", "2026-11-24T10:00:00.000Z"),
          version("01JDQ7Z8M3A6Y2W4X5V7T9R1V1", "fixed", "Alt", "2026-11-23T10:00:00.000Z"),
        ],
      ],
    ]),
    chats: new Map([
      [
        grandchildId,
        {
          chatId,
          header: { t: "chat" as const, id: chatId, nodeId: grandchildId, createdAt: at },
          events: [{ t: "planner_message" as const, id: "01JDQ7Z8M3A6Y2W4X5V7T9R1M1", text: "Welche?", at }],
        },
      ],
    ]),
  } as LoadedPlan;
  const service = new PlanService({
      resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport,
      treeEditService: unusedTreeEdit,
    planRegistry: {
      list: async () => [],
      create: async () => expect.unreachable(),
      getLoaded: async () => expect.unreachable(),
      getChecked: async (id: string) => {
        expect(id).toBe(planId);
        return { state: "writable" as const, planId, plan, stamp: {} as PlanStamp, detectedAt: null };
      },
    },
  });

  it("returns number, title, objective, the latest result version and the projected chat (TechSpec 2.5, AC-REQ-010-01)", async () => {
    const detail = nodeDetailSchema.parse(await service.openNode(planId, grandchildId, WINDOW));
    expect(detail.node).toEqual({
      id: grandchildId,
      parentId: childId,
      depth: 2,
      number: "1.1",
      title: "Embedding-Modell",
      objective: "Welches Embedding-Modell?",
    });
    expect(detail.result).toEqual({
      versionId: "01JDQ7Z8M3A6Y2W4X5V7T9R1V2",
      status: "concept",
      content: "Konzept",
      savedAt: "2026-11-24T10:00:00.000Z",
    });
    expect(detail.chat.chatId).toBe(chatId);
    expect(detail.chat.entries.map((e) => [e.kind, e.text])).toEqual([
      ["planner", "Welche?"],
      ["ai", ""],
    ]);
    // A node without children has no backflow note; the others are filled by later tasks.
    expect(detail).toMatchObject({ backflow: [], aiDraft: null, suggestions: null, resultLock: "free", aiRequest: null, readOnly: null });
  });

  it("AC-REQ-046-01, -04: the backflow note of computeBackflow, only at the direct parent (TechSpec 2.5)", async () => {
    // Node 1 "Retrieval" saved its concept before the child 1.1 was fixed (2026-11-23); the root saved too.
    const parentVersion = { ...version("01JDQ7Z8M3A6Y2W4X5V7T9R1V3", "concept", "Eltern", "2026-11-22T10:00:00.000Z"), nodeId: childId };
    const rootVersion = { ...version("01JDQ7Z8M3A6Y2W4X5V7T9R1V4", "concept", "Wurzel", "2026-11-22T10:00:00.000Z"), nodeId: rootId };
    const withParentResult = {
      ...plan,
      results: new Map([...plan.results, [childId, [parentVersion]], [rootId, [rootVersion]]]),
    } as LoadedPlan;
    const backflowService = new PlanService({
      resultService: unusedResults,
      consentService: unusedConsent,
      aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport,
      treeEditService: unusedTreeEdit,
      planRegistry: {
        list: async () => [],
        create: async () => expect.unreachable(),
        getLoaded: async () => expect.unreachable(),
        getChecked: async () => ({ state: "writable" as const, planId, plan: withParentResult, stamp: {} as PlanStamp, detectedAt: null }),
      },
    });
    const parent = nodeDetailSchema.parse(await backflowService.openNode(planId, childId, WINDOW));
    expect(parent.backflow).toEqual([{ nodeId: grandchildId, number: "1.1", title: "Embedding-Modell" }]);
    expect((await backflowService.openNode(planId, rootId, WINDOW)).backflow).toEqual([]);
  });

  it("a new node: no result and an empty chat (AC-REQ-010-02)", async () => {
    const detail = await service.openNode(planId, childId, WINDOW);
    expect(detail.result).toBeNull();
    expect(detail.chat).toEqual({ chatId: null, entries: [] });
    expect(detail.node).toMatchObject({ number: "1", objective: "" });
  });

  it("an unknown node: NodeNotFoundError (404 node_not_found) with planId and nodeId", async () => {
    const unknown = "01JDQ7Z8M3A6Y2W4X5V7T9R1N9";
    const error = await service.openNode(planId, unknown, WINDOW).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NodeNotFoundError);
    expect(error).toMatchObject({ code: "node_not_found", details: { planId, nodeId: unknown } });
  });

  it("passes on the errors of getChecked (404 plan_not_found, 409 plan_unreadable)", async () => {
    const error = new PlanUnreadableError({ title: "X", cause: "git_conflict", location: "l" });
    const failing = new PlanService({
      resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport,
      treeEditService: unusedTreeEdit,
      planRegistry: { list: async () => [], getLoaded: async () => expect.unreachable(), getChecked: async () => Promise.reject(error), create: async () => expect.unreachable() },
    });
    await expect(failing.openNode(planId, rootId, WINDOW)).rejects.toBe(error);
  });
});

describe("PlanService.addNode (TechSpec 2.4)", () => {
  const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
  const unusedRegistry = { list: async () => expect.unreachable(), getLoaded: async () => expect.unreachable(), getChecked: async () => expect.unreachable(), create: async () => expect.unreachable() };

  it("passes the checked body to TreeEditService.addChild and returns its answer", async () => {
    const calls: unknown[] = [];
    const answer = { nodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R1N5", tree: [] };
    const service = new PlanService({
      resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport,
      planRegistry: unusedRegistry,
      treeEditService: { ...unusedTreeEdit, addChild: async (...args) => (calls.push(args), answer) },
    });
    const body = { parentId: "01JDQ7Z8M3A6Y2W4X5V7T9R1N2", title: "Reranking", objective: "" };
    await expect(service.addNode(planId, body)).resolves.toBe(answer);
    expect(calls).toEqual([[planId, body]]);
  });

  it("a body without title, objective or parentId is a schema error (400 bad_request)", async () => {
    const service = new PlanService({ resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport, planRegistry: unusedRegistry, treeEditService: unusedTreeEdit });
    for (const body of [{}, { parentId: "x", title: "T" }, { parentId: "x", objective: "" }, { title: "T", objective: "" }]) {
      await expect(service.addNode(planId, body)).rejects.toBeInstanceOf(ZodError);
    }
  });
});

describe("PlanService.updateNode (TechSpec 2.4)", () => {
  const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
  const nodeId = "01JDQ7Z8M3A6Y2W4X5V7T9R1N4";
  const unusedRegistry = { list: async () => expect.unreachable(), getLoaded: async () => expect.unreachable(), getChecked: async () => expect.unreachable(), create: async () => expect.unreachable() };

  it("passes {title} to TreeEditService.rename and returns its answer", async () => {
    const calls: unknown[] = [];
    const answer = { tree: [] };
    const service = new PlanService({
      resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport,
      planRegistry: unusedRegistry,
      treeEditService: { ...unusedTreeEdit, rename: async (...args) => (calls.push(args), answer) },
    });
    await expect(service.updateNode(planId, nodeId, { title: "Embedding-Modell" })).resolves.toBe(answer);
    expect(calls).toEqual([[planId, nodeId, { title: "Embedding-Modell" }]]);
  });

  it("passes {objective} to TreeEditService.changeObjective and returns its answer", async () => {
    const calls: unknown[] = [];
    const answer = { tree: [] };
    const service = new PlanService({
      resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport,
      planRegistry: unusedRegistry,
      treeEditService: { ...unusedTreeEdit, changeObjective: async (...args) => (calls.push(args), answer) },
    });
    await expect(service.updateNode(planId, nodeId, { objective: "" })).resolves.toBe(answer);
    expect(calls).toEqual([[planId, nodeId, { objective: "" }]]);
  });

  it("not exactly one of title or objective, or another field, is a schema error (400 bad_request)", async () => {
    const service = new PlanService({ resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport, planRegistry: unusedRegistry, treeEditService: unusedTreeEdit });
    const bodies = [{}, { title: 1 }, { objective: null }, { title: "T", objective: "O" }, { title: "T", parentId: "x" }, { objective: "O", parentId: "x" }, null];
    for (const body of bodies) {
      await expect(service.updateNode(planId, nodeId, body)).rejects.toBeInstanceOf(ZodError);
    }
  });
});

describe("PlanService.moveNode (TechSpec 2.4)", () => {
  const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
  const nodeId = "01JDQ7Z8M3A6Y2W4X5V7T9R1N5";
  const unusedRegistry = { list: async () => expect.unreachable(), getLoaded: async () => expect.unreachable(), getChecked: async () => expect.unreachable(), create: async () => expect.unreachable() };

  it("passes the direction to TreeEditService.moveSibling and returns its answer", async () => {
    const calls: unknown[] = [];
    const answer = { tree: [], position: 1 };
    const service = new PlanService({
      resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport,
      planRegistry: unusedRegistry,
      treeEditService: { ...unusedTreeEdit, moveSibling: async (...args) => (calls.push(args), answer) },
    });
    await expect(service.moveNode(planId, nodeId, { direction: "up" })).resolves.toBe(answer);
    await service.moveNode(planId, nodeId, { direction: "down" });
    expect(calls).toEqual([
      [planId, nodeId, "up"],
      [planId, nodeId, "down"],
    ]);
  });

  it("a body without a valid direction is a schema error (400 bad_request), e.g. a new parent instead", async () => {
    const service = new PlanService({ resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport, planRegistry: unusedRegistry, treeEditService: unusedTreeEdit });
    for (const body of [{}, { direction: "left" }, { direction: "UP" }, null, { parentId: "01JDQ7Z8M3A6Y2W4X5V7T9R1N2" }]) {
      await expect(service.moveNode(planId, nodeId, body)).rejects.toBeInstanceOf(ZodError);
    }
  });
});

describe("PlanService.getDeletionImpact and deleteNode (TechSpec 2.4)", () => {
  const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
  const nodeId = "01JDQ7Z8M3A6Y2W4X5V7T9R1N5";
  const unusedRegistry = { list: async () => expect.unreachable(), getLoaded: async () => expect.unreachable(), getChecked: async () => expect.unreachable(), create: async () => expect.unreachable() };

  it("getDeletionImpact passes on to TreeEditService.deletionImpact and returns its answer", async () => {
    const answer = { nodeCount: 4, chatCount: 3, fixedPlanCount: 1 };
    const calls: unknown[] = [];
    const service = new PlanService({
      resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport,
      planRegistry: unusedRegistry,
      treeEditService: { ...unusedTreeEdit, deletionImpact: async (...args) => (calls.push(args), answer) },
    });
    await expect(service.getDeletionImpact(planId, nodeId)).resolves.toBe(answer);
    expect(calls).toEqual([[planId, nodeId]]);
  });

  it("deleteNode checks the body {} and passes on to TreeEditService.deleteSubtree", async () => {
    const answer = { parentId: "01JDQ7Z8M3A6Y2W4X5V7T9R1N0", tree: [] };
    const calls: unknown[] = [];
    const service = new PlanService({
      resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport,
      planRegistry: unusedRegistry,
      treeEditService: { ...unusedTreeEdit, deleteSubtree: async (...args) => (calls.push(args), answer) },
    });
    await expect(service.deleteNode(planId, nodeId, {})).resolves.toBe(answer);
    expect(calls).toEqual([[planId, nodeId]]);
  });

  it("deleteNode: a body other than {} is a schema error (400 bad_request), nothing is deleted", async () => {
    const service = new PlanService({ resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport, planRegistry: unusedRegistry, treeEditService: unusedTreeEdit });
    for (const body of [null, [], { nodeId }, { recursive: false }]) {
      await expect(service.deleteNode(planId, nodeId, body)).rejects.toBeInstanceOf(ZodError);
    }
  });
});

describe("PlanService.saveResult (TechSpec 2.5)", () => {
  const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
  const nodeId = "01JDQ7Z8M3A6Y2W4X5V7T9R1N5";
  const unusedRegistry = { list: async () => expect.unreachable(), getLoaded: async () => expect.unreachable(), getChecked: async () => expect.unreachable(), create: async () => expect.unreachable() };
  const body = { status: "concept", content: "## Ziel\nHybrid-Suche", basis: "empty", aiDraftId: null };

  it("passes the checked body to ResultService.saveResult and returns its answer", async () => {
    const calls: unknown[] = [];
    const answer = { result: { versionId: nodeId, status: "concept" as const, content: "x", savedAt: "2026-11-30T10:00:00.000Z" }, backflow: [], tree: [] };
    const service = new PlanService({
      planRegistry: unusedRegistry,
      treeEditService: unusedTreeEdit,
      consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport,
      resultService: { ...unusedResults, saveResult: async (...args) => (calls.push(args), answer) },
    });
    await expect(service.saveResult(planId, nodeId, WINDOW, body)).resolves.toBe(answer);
    expect(calls).toEqual([[planId, nodeId, WINDOW, body]]);
  });

  it("a body outside the schema is a schema error (400 bad_request) and reaches no service", async () => {
    const service = new PlanService({ resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport, planRegistry: unusedRegistry, treeEditService: unusedTreeEdit });
    for (const invalid of [{}, null, { ...body, status: "open" }, { ...body, basis: "draft" }, { ...body, content: null }, { ...body, aiDraftId: undefined }]) {
      await expect(service.saveResult(planId, nodeId, WINDOW, invalid)).rejects.toBeInstanceOf(ZodError);
    }
  });

  it("POST and GET …/result-lock pass the window to ResultService; POST takes {} as edit or a purpose body (else 400)", async () => {
    const calls: unknown[] = [];
    const service = new PlanService({
      planRegistry: unusedRegistry,
      treeEditService: unusedTreeEdit,
      consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport,
      resultService: {
        ...unusedResults,
        acquireResultLock: async (...args) => (calls.push(["acquire", ...args]), { resultLock: "mine" as const }),
        resultLock: async (...args) => (calls.push(["view", ...args]), { resultLock: "other_window" as const }),
      },
    });
    await expect(service.acquireResultLock(planId, nodeId, WINDOW, {})).resolves.toEqual({ resultLock: "mine" });
    await expect(service.getResultLock(planId, nodeId, WINDOW)).resolves.toEqual({ resultLock: "other_window" });
    expect(calls).toEqual([["acquire", planId, nodeId, WINDOW, { purpose: "edit" }], ["view", planId, nodeId, WINDOW]]);
    const purposes = [
      { purpose: "edit" },
      { purpose: "review_ai_draft", aiDraftId: "d1" },
      { purpose: "adopt", discardAiDraftId: null },
      { purpose: "adopt", discardAiDraftId: "d1" },
    ];
    for (const body of purposes) await service.acquireResultLock(planId, nodeId, WINDOW, body);
    expect(calls.slice(2)).toEqual(purposes.map((body) => ["acquire", planId, nodeId, WINDOW, body]));
    const invalid = [null, { windowId: WINDOW }, { purpose: "adopt" }, { purpose: "review_ai_draft" }, { purpose: "unknown" }, { purpose: "edit", aiDraftId: "d1" }];
    for (const body of invalid) {
      await expect(service.acquireResultLock(planId, nodeId, WINDOW, body)).rejects.toBeInstanceOf(ZodError);
    }
    expect(calls).toHaveLength(6);
  });
});

describe("PlanService consent (TechSpec 2.11)", () => {
  const unusedRegistry = {
    list: async () => expect.unreachable(),
    getLoaded: async () => expect.unreachable(),
    getChecked: async () => expect.unreachable(),
    create: async () => expect.unreachable(),
  };

  it.each([true, false])("getConsent answers GET /api/consent with confirmed: %s from ConsentService", async (confirmed) => {
    const service = new PlanService({
      planRegistry: unusedRegistry,
      treeEditService: unusedTreeEdit,
      resultService: unusedResults,
      consentService: { ...unusedConsent, isConfirmed: async () => confirmed },
      aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport,
    });
    await expect(service.getConsent()).resolves.toEqual({ confirmed });
  });

  it("confirmConsent stores the confirmation and answers {confirmed: true}", async () => {
    let calls = 0;
    const service = new PlanService({
      planRegistry: unusedRegistry,
      treeEditService: unusedTreeEdit,
      resultService: unusedResults,
      consentService: { ...unusedConsent, confirm: async () => void (calls += 1) },
      aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport,
    });
    await expect(service.confirmConsent({ confirmed: true })).resolves.toEqual({ confirmed: true });
    expect(calls).toBe(1);
  });

  it("confirmConsent rejects any other body with a ZodError (400) and stores nothing", async () => {
    const service = new PlanService({ planRegistry: unusedRegistry, treeEditService: unusedTreeEdit, resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport });
    for (const body of [{}, { confirmed: false }, { confirmed: "true" }, { confirmed: true, extra: 1 }, null]) {
      await expect(service.confirmConsent(body)).rejects.toBeInstanceOf(ZodError);
    }
  });
});

describe("PlanService abortAiRequest (TechSpec 2.6)", () => {
  const unusedRegistry = {
    list: async () => expect.unreachable(),
    getLoaded: async () => expect.unreachable(),
    getChecked: async () => expect.unreachable(),
    create: async () => expect.unreachable(),
  };
  const serviceWith = (abort: (requestId: string) => Promise<void>) =>
    new PlanService({
      planRegistry: unusedRegistry,
      treeEditService: unusedTreeEdit,
      resultService: unusedResults,
      consentService: unusedConsent,
      aiRequestCoordinator: { abort, running: null }, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport,
    });

  it("aborts the request at the coordinator and answers {}", async () => {
    const aborted: string[] = [];
    const service = serviceWith(async (requestId) => void aborted.push(requestId));
    await expect(service.abortAiRequest("01JDZ000000000000000REQ001", {})).resolves.toEqual({});
    expect(aborted).toEqual(["01JDZ000000000000000REQ001"]);
  });

  it("rejects a body other than {} with a ZodError (400) and aborts nothing", async () => {
    const service = serviceWith(async () => expect.unreachable());
    for (const body of [{ reason: "x" }, null, []]) {
      await expect(service.abortAiRequest("01JDZ000000000000000REQ001", body)).rejects.toBeInstanceOf(ZodError);
    }
  });
});

describe("PlanService.requestSuggestions (TechSpec 2.9)", () => {
  const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
  const nodeId = "01JDQ7Z8M3A6Y2W4X5V7T9R1N4";
  const windowId = "01JDQ7Z8M3A6Y2W4X5V7T9R1W1";
  const unusedRegistry = { list: async () => expect.unreachable(), getLoaded: async () => expect.unreachable(), getChecked: async () => expect.unreachable(), create: async () => expect.unreachable() };

  it("passes plan, node and window to SuggestionService for the body {}; any other body is a schema error", async () => {
    const calls: unknown[] = [];
    const service = new PlanService({
      resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat,
      suggestionService: { ...noSuggestions, requestSuggestions: async (...args) => (calls.push(args), { requestId: "R" }) },
      ...noSummary, exportService: unusedExport,
      planRegistry: unusedRegistry,
      treeEditService: unusedTreeEdit,
    });
    await expect(service.requestSuggestions(planId, nodeId, windowId, {})).resolves.toEqual({ requestId: "R" });
    expect(calls).toEqual([[planId, nodeId, windowId]]);
    for (const body of [{ force: true }, null, "x"]) {
      await expect(service.requestSuggestions(planId, nodeId, windowId, body)).rejects.toBeInstanceOf(ZodError);
    }
  });
});

describe("PlanService previewContext (TechSpec 2.8)", () => {
  it("passes the context of the next chat message from ChatService through", async () => {
    const preview = {
      text: "<ramifold-context version=\"1\">…</ramifold-context>",
      sessionMode: "new" as const,
      includesHistory: false,
      outline: { text: "<plan-outline>\n…\n</plan-outline>", sent: true },
      currentResult: { text: "<current-result status=\"no result yet\"></current-result>", sent: true },
      references: null,
    };
    const calls: string[][] = [];
    const service = new PlanService({
      planRegistry: { list: async () => expect.unreachable(), getLoaded: async () => expect.unreachable(), getChecked: async () => expect.unreachable(), create: async () => expect.unreachable() },
      treeEditService: unusedTreeEdit,
      resultService: unusedResults,
      consentService: unusedConsent,
      aiRequestCoordinator: unusedCoordinator,
      chatService: { ...unusedChat, previewContext: async (planId: string, nodeId: string) => (calls.push([planId, nodeId]), preview) },
      suggestionService: noSuggestions,
      ...noSummary, exportService: unusedExport,
    });
    await expect(service.previewContext("01JDQ7Z8M3A6Y2W4X5V7T9R9P1", "01JDQ7Z8M3A6Y2W4X5V7T9R9A4")).resolves.toEqual(preview);
    expect(calls).toEqual([["01JDQ7Z8M3A6Y2W4X5V7T9R9P1", "01JDQ7Z8M3A6Y2W4X5V7T9R9A4"]]);
  });
});

describe("PlanService.acceptSuggestions (TechSpec 2.9)", () => {
  const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
  const nodeId = "01JDQ7Z8M3A6Y2W4X5V7T9R1N2";
  const unusedRegistry = { list: async () => expect.unreachable(), getLoaded: async () => expect.unreachable(), getChecked: async () => expect.unreachable(), create: async () => expect.unreachable() };
  const item = { suggestionId: "01JDQ7Z8M3A6Y2W4X5V7T9R1S1", title: "Chunking-Strategie", objective: "" };

  it("passes the checked entries to SuggestionService.accept and returns its answer", async () => {
    const calls: unknown[] = [];
    const answer = { created: [], tree: [], remaining: [] };
    const service = new PlanService({
      resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat,
      suggestionService: { ...noSuggestions, accept: async (...args) => (calls.push(args), answer) },
      ...noSummary, exportService: unusedExport,
      planRegistry: unusedRegistry,
      treeEditService: unusedTreeEdit,
    });
    await expect(service.acceptSuggestions(planId, nodeId, { items: [item] })).resolves.toBe(answer);
    expect(calls).toEqual([[planId, nodeId, [item]]]);
  });

  it("no entry or an entry without title, objective or suggestionId is a schema error (400 bad_request)", async () => {
    const service = new PlanService({ resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport, planRegistry: unusedRegistry, treeEditService: unusedTreeEdit });
    for (const body of [{}, { items: [] }, { items: [{ suggestionId: "x", title: "T" }] }, { items: [{ title: "T", objective: "" }] }]) {
      await expect(service.acceptSuggestions(planId, nodeId, body)).rejects.toBeInstanceOf(ZodError);
    }
  });
});

describe("PlanService.discardSuggestions (TechSpec 2.9)", () => {
  const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R1P1";
  const nodeId = "01JDQ7Z8M3A6Y2W4X5V7T9R1A1";
  const unusedRegistry = { list: async () => expect.unreachable(), getLoaded: async () => expect.unreachable(), getChecked: async () => expect.unreachable(), create: async () => expect.unreachable() };
  const suggestionId = "01JDQ7Z8M3A6Y2W4X5V7T9R1S1";

  it("passes the suggestion ids to SuggestionService.discard and returns its answer", async () => {
    const calls: unknown[] = [];
    const answer = { remaining: [] };
    const service = new PlanService({
      resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat,
      suggestionService: { ...noSuggestions, discard: async (...args) => (calls.push(args), answer) },
      ...noSummary, exportService: unusedExport,
      planRegistry: unusedRegistry,
      treeEditService: unusedTreeEdit,
    });
    await expect(service.discardSuggestions(planId, nodeId, { suggestionIds: [suggestionId] })).resolves.toBe(answer);
    expect(calls).toEqual([[planId, nodeId, [suggestionId]]]);
  });

  it("a body without suggestionIds or with a non-string id is a schema error (400 bad_request)", async () => {
    const service = new PlanService({ resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService: unusedExport, planRegistry: unusedRegistry, treeEditService: unusedTreeEdit });
    for (const body of [{}, { suggestionIds: "x" }, { suggestionIds: [1] }]) {
      await expect(service.discardSuggestions(planId, nodeId, body)).rejects.toBeInstanceOf(ZodError);
    }
  });
});

describe("PlanService.exportPlan (TechSpec 2.13)", () => {
  const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
  const unusedRegistry = { list: async () => expect.unreachable(), getLoaded: async () => expect.unreachable(), getChecked: async () => expect.unreachable(), create: async () => expect.unreachable() };
  const serviceWith = (exportService: { export: (planId: string) => Promise<never> | Promise<{ relativePath: string; exportedAt: string }> }) =>
    new PlanService({ resultService: unusedResults, consentService: unusedConsent, aiRequestCoordinator: unusedCoordinator, chatService: unusedChat, suggestionService: noSuggestions, ...noSummary, exportService, planRegistry: unusedRegistry, treeEditService: unusedTreeEdit });

  it("checks the body {} and passes the export of ExportService through", async () => {
    const calls: string[] = [];
    const answer = { relativePath: `.ramifold/plans/${planId}/PLAN.md`, exportedAt: "2026-11-24T09:42:00.000Z" };
    const service = serviceWith({ export: async (id) => (calls.push(id), answer) });
    await expect(service.exportPlan(planId, {})).resolves.toBe(answer);
    expect(calls).toEqual([planId]);
  });

  it("a body other than {} is a schema error (400 bad_request) before anything is exported", async () => {
    const service = serviceWith(unusedExport);
    for (const body of [{ format: "md" }, null, "x"]) {
      await expect(service.exportPlan(planId, body)).rejects.toBeInstanceOf(ZodError);
    }
  });
});
