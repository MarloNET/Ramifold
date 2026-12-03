import { describe, expect, it } from "vitest";
import type { NodeFile, ResultVersionFile } from "../../src/server/area/file-schemas";
import type { LoadedChat, LoadedPlan } from "../../src/server/area/plan-validator";
import {
  MoveNotPossibleError,
  NodeNotFoundError,
  PlanNotFoundError,
  PlanReadOnlyError,
  RootNotDeletableError,
  SaveFailedError,
  ValidationFailedError,
} from "../../src/server/plan/plan-errors";
import type { PlanRegistry } from "../../src/server/plan/plan-registry";
import { TreeEditService } from "../../src/server/plan/tree-edit-service";
import { writeCauseOf } from "../../src/shared/codes";

// TechSpec 2.4 "Verhalten" (Anlegen, REQ-011): a new node is the last child of its parent, with a position key after
// the last sibling, status open (no result version) and an empty chat (no chat file). Validation with `titleRule`.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
const at = "2026-11-27T09:42:00.000Z";
const node = (id: string, parentId: string | null, position: string, title: string): NodeFile => ({
  id,
  parentId,
  position,
  title,
  objective: "",
  createdAt: "2026-11-03T10:00:00.000Z",
  updatedAt: "2026-11-03T10:00:00.000Z",
});
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R1N0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R1N1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R1N2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9R1N3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9R1N4",
};

/** Runtime dependencies without effect, for tests that delete nothing. */
function noRuntime() {
  return {
    aiDraftStore: { nodeIdsWithDraft: () => new Set<string>(), discardNodes: () => undefined },
    suggestionStore: { discardNodes: () => undefined },
    editLockRegistry: { discardNodes: () => undefined },
    aiRequestCoordinator: { endForDeletion: async () => undefined },
    areaStore: { deleteSessionEntries: async () => undefined },
  };
}

function setup() {
  const plan = {
    planId: PLAN_ID,
    title: "Eigenes produktives RAG",
    createdAt: "2026-11-03T10:00:00.000Z",
    // Not in tree order on purpose: the position decides.
    nodes: [
      node(ID.root, null, "a0", "Eigenes produktives RAG"),
      node(ID.n22, ID.n2, "a1", "Embedding-Modell"),
      node(ID.n2, ID.root, "a1", "Retrieval"),
      node(ID.n21, ID.n2, "a0", "Chunking"),
      node(ID.n1, ID.root, "a0", "Datenquellen und Ingestion"),
    ],
    results: new Map(),
    chats: new Map(),
  } as LoadedPlan;
  const written: NodeFile[] = [];
  const planRegistry: Pick<PlanRegistry, "getLoaded" | "writeNode" | "writeNodes" | "deleteNodes"> = {
    getLoaded: async () => expect.unreachable(),
    deleteNodes: async () => expect.unreachable(),
    writeNode: async (planId, _nodeId, build) => {
      if (planId !== PLAN_ID) throw new PlanNotFoundError(planId);
      const built = build(plan);
      written.push(built);
      const index = plan.nodes.findIndex((n) => n.id === built.id);
      if (index === -1) plan.nodes.push(built);
      else plan.nodes[index] = built;
      return plan;
    },
    writeNodes: async () => expect.unreachable(),
  };
  const service = new TreeEditService({ planRegistry, ...noRuntime(), clock: { now: () => new Date(at) } });
  return { service, written, plan };
}

describe("TreeEditService.addChild", () => {
  it("AC-REQ-011-01: a node under 2 with children 2.1 and 2.2 becomes 2.3 with status open; the answer has the tree", async () => {
    const { service, written } = setup();
    const { nodeId, tree } = await service.addChild(PLAN_ID, {
      parentId: ID.n2,
      title: "Reranking",
      objective: "Reranking der Treffer bewerten",
    });

    expect(nodeId).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(written).toEqual([
      {
        id: nodeId,
        parentId: ID.n2,
        position: "a2",
        title: "Reranking",
        objective: "Reranking der Treffer bewerten",
        createdAt: at,
        updatedAt: at,
      },
    ]);
    expect(tree.map((n) => [n.number, n.title])).toEqual([
      [null, "Eigenes produktives RAG"],
      ["1", "Datenquellen und Ingestion"],
      ["2", "Retrieval"],
      ["2.1", "Chunking"],
      ["2.2", "Embedding-Modell"],
      ["2.3", "Reranking"],
    ]);
    expect(tree.find((n) => n.id === nodeId)).toMatchObject({ resultStatus: "open", childCount: 0, depth: 2 });
  });

  it("the first child of a leaf gets the first key; the title is saved trimmed, the objective unchanged", async () => {
    const { service, written } = setup();
    await service.addChild(PLAN_ID, { parentId: ID.n1, title: "  Quellen  ", objective: "  mehrzeilig\n" });
    expect(written[0]).toMatchObject({ parentId: ID.n1, position: "a0", title: "Quellen", objective: "  mehrzeilig\n" });
  });

  it("AC-REQ-011-02: an empty title (also only spaces) creates nothing: ValidationFailedError title/required", async () => {
    const { service, written } = setup();
    for (const title of ["", "   "]) {
      const error = await service.addChild(PLAN_ID, { parentId: ID.n2, title, objective: "x" }).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ValidationFailedError);
      expect((error as ValidationFailedError).details).toEqual({ fields: [{ field: "title", rule: "required" }] });
    }
    expect(written).toEqual([]);
  });

  it("a title over 200 code points creates nothing: max_length; exactly 200 (also emoji) is fine", async () => {
    const { service, written } = setup();
    const error = await service.addChild(PLAN_ID, { parentId: ID.n2, title: "x".repeat(201), objective: "" }).catch((e: unknown) => e);
    expect((error as ValidationFailedError).details).toEqual({ fields: [{ field: "title", rule: "max_length" }] });
    expect(written).toEqual([]);
    await service.addChild(PLAN_ID, { parentId: ID.n2, title: "😀".repeat(200), objective: "" });
    expect(written).toHaveLength(1);
  });

  it("an unknown parent: NodeNotFoundError with planId and nodeId, nothing written", async () => {
    const { service, written } = setup();
    const unknown = "01JDQ7Z8M3A6Y2W4X5V7T9R1Z9";
    const error = await service.addChild(PLAN_ID, { parentId: unknown, title: "Reranking", objective: "" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NodeNotFoundError);
    expect((error as NodeNotFoundError).details).toEqual({ planId: PLAN_ID, nodeId: unknown });
    expect(written).toEqual([]);
  });

  it("two nodes one after another under the same parent get ascending keys", async () => {
    const { service, written } = setup();
    await service.addChild(PLAN_ID, { parentId: ID.n2, title: "Reranking", objective: "" });
    await service.addChild(PLAN_ID, { parentId: ID.n2, title: "Caching", objective: "" });
    expect(written.map((n) => n.position)).toEqual(["a2", "a3"]);
  });
});

// TechSpec 2.4 "Verhalten" (Umbenennen, REQ-012): only the node file changes (title and updatedAt); number, position,
// objective and unknown fields stay. Validation with `titleRule`.
describe("TreeEditService.rename", () => {
  function renameSetup() {
    const ctx = setup();
    const plan = ctx.plan;
    // An unknown field of a newer version stays when the file is written again (TechSpec 3.1).
    const target = plan.nodes.find((n) => n.id === ID.n22)!;
    Object.assign(target, { title: "Embedding", objective: "Modell für Embeddings wählen", futureField: { keep: true } });
    return ctx;
  }

  it("AC-REQ-012-01: 2.2 Embedding renamed to Embedding-Modell keeps number 2.2; only title and updatedAt change", async () => {
    const { service, written } = renameSetup();
    const { tree } = await service.rename(PLAN_ID, ID.n22, { title: "Embedding-Modell" });

    expect(written).toEqual([
      {
        id: ID.n22,
        parentId: ID.n2,
        position: "a1",
        title: "Embedding-Modell",
        objective: "Modell für Embeddings wählen",
        createdAt: "2026-11-03T10:00:00.000Z",
        updatedAt: at,
        futureField: { keep: true },
      },
    ]);
    expect(tree.map((n) => [n.number, n.title])).toEqual([
      [null, "Eigenes produktives RAG"],
      ["1", "Datenquellen und Ingestion"],
      ["2", "Retrieval"],
      ["2.1", "Chunking"],
      ["2.2", "Embedding-Modell"],
    ]);
  });

  it("the title is saved trimmed", async () => {
    const { service, written } = renameSetup();
    await service.rename(PLAN_ID, ID.n22, { title: "  Embedding-Modell  " });
    expect(written[0]).toMatchObject({ title: "Embedding-Modell" });
  });

  it("AC-REQ-012-02: an empty title (also only spaces) or over 200 code points changes nothing: ValidationFailedError", async () => {
    const { service, written } = renameSetup();
    for (const [title, rule] of [["", "required"], ["   ", "required"], ["x".repeat(201), "max_length"]] as const) {
      const error = await service.rename(PLAN_ID, ID.n22, { title }).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ValidationFailedError);
      expect((error as ValidationFailedError).details).toEqual({ fields: [{ field: "title", rule }] });
    }
    expect(written).toEqual([]);
  });

  it("an unknown node: NodeNotFoundError with planId and nodeId, nothing written", async () => {
    const { service, written } = renameSetup();
    const unknown = "01JDQ7Z8M3A6Y2W4X5V7T9R1Z9";
    const error = await service.rename(PLAN_ID, unknown, { title: "Reranking" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NodeNotFoundError);
    expect((error as NodeNotFoundError).details).toEqual({ planId: PLAN_ID, nodeId: unknown });
    expect(written).toEqual([]);
  });
});

// TechSpec 2.4 "Verschieben unter Geschwistern" (REQ-014): the moved node swaps with its neighbour by a new key for the
// moved node only; with equal neighbour keys all siblings get new keys, written in one job of the WriteQueue.

const SIB = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R2N0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R2N1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R2N2",
  chunking: "01JDQ7Z8M3A6Y2W4X5V7T9R2N3",
  embedding: "01JDQ7Z8M3A6Y2W4X5V7T9R2N4",
  reranking: "01JDQ7Z8M3A6Y2W4X5V7T9R2N5",
};

function setupMove(childPositions: [string, string, string] = ["a0", "a1", "a2"]) {
  const plan = {
    planId: PLAN_ID,
    title: "Eigenes produktives RAG",
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      node(SIB.root, null, "a0", "Eigenes produktives RAG"),
      node(SIB.n1, SIB.root, "a0", "Datenquellen und Ingestion"),
      node(SIB.n2, SIB.root, "a1", "Retrieval"),
      { ...node(SIB.chunking, SIB.n2, childPositions[0], "Chunking"), extra: "kept" },
      node(SIB.embedding, SIB.n2, childPositions[1], "Embedding-Modell"),
      node(SIB.reranking, SIB.n2, childPositions[2], "Reranking"),
    ],
    results: new Map(),
    chats: new Map(),
  } as LoadedPlan;
  /** One entry per write job (one call of writeNodes), with the nodes written in it. */
  const jobs: NodeFile[][] = [];
  const planRegistry: Pick<PlanRegistry, "getLoaded" | "writeNode" | "writeNodes" | "deleteNodes"> = {
    getLoaded: async () => expect.unreachable(),
    deleteNodes: async () => expect.unreachable(),
    writeNode: async () => expect.unreachable(),
    writeNodes: async (planId, _nodeId, build) => {
      if (planId !== PLAN_ID) throw new PlanNotFoundError(planId);
      const built = build(plan);
      jobs.push(built);
      for (const written of built) plan.nodes[plan.nodes.findIndex((n) => n.id === written.id)] = written;
      return plan;
    },
  };
  const service = new TreeEditService({ planRegistry, ...noRuntime(), clock: { now: () => new Date(at) } });
  return { service, jobs, plan };
}

const childrenOf2 = (tree: { parentId: string | null; number: string | null; title: string }[]) =>
  tree.filter((n) => n.parentId === SIB.n2).map((n) => `${n.number} ${n.title}`);

describe("TreeEditService.moveSibling", () => {
  it("AC-REQ-014-01: Reranking moved up twice is 2.1; only its node file changes, only in its position", async () => {
    const { service, jobs, plan } = setupMove();
    const before = plan.nodes.find((n) => n.id === SIB.reranking);

    const first = await service.moveSibling(PLAN_ID, SIB.reranking, "up");
    expect(first.position).toBe(2);
    expect(childrenOf2(first.tree)).toEqual(["2.1 Chunking", "2.2 Reranking", "2.3 Embedding-Modell"]);

    const second = await service.moveSibling(PLAN_ID, SIB.reranking, "up");
    expect(second.position).toBe(1);
    expect(childrenOf2(second.tree)).toEqual(["2.1 Reranking", "2.2 Chunking", "2.3 Embedding-Modell"]);

    expect(jobs).toHaveLength(2);
    for (const job of jobs) {
      expect(job).toHaveLength(1);
      expect(job[0]).toEqual({ ...before, position: job[0]!.position });
    }
    expect(jobs[1]![0]!.position < "a0").toBe(true);
  });

  it("moving down swaps with the next sibling; at the end it gets a key after the last sibling", async () => {
    const { service, jobs } = setupMove();
    const middle = await service.moveSibling(PLAN_ID, SIB.chunking, "down");
    expect(middle.position).toBe(2);
    expect(childrenOf2(middle.tree)).toEqual(["2.1 Embedding-Modell", "2.2 Chunking", "2.3 Reranking"]);
    const end = await service.moveSibling(PLAN_ID, SIB.chunking, "down");
    expect(end.position).toBe(3);
    expect(childrenOf2(end.tree)).toEqual(["2.1 Embedding-Modell", "2.2 Reranking", "2.3 Chunking"]);
    expect(jobs.map((job) => job.map((n) => n.id))).toEqual([[SIB.chunking], [SIB.chunking]]);
    // Unknown fields of the file stay (TechSpec 3.1).
    expect(jobs[1]![0]).toMatchObject({ extra: "kept" });
  });

  it("equal neighbour keys (parallel creation): all siblings get different ascending keys in the wanted order, in one job", async () => {
    // Chunking and Embedding-Modell have the same key; the id decides their order (2.1 Chunking, 2.2 Embedding-Modell).
    const { service, jobs } = setupMove(["a1", "a1", "a2"]);

    const { tree, position } = await service.moveSibling(PLAN_ID, SIB.reranking, "up");

    expect(position).toBe(2);
    expect(childrenOf2(tree)).toEqual(["2.1 Chunking", "2.2 Reranking", "2.3 Embedding-Modell"]);
    expect(jobs).toHaveLength(1);
    const keys = new Map(jobs[0]!.map((n) => [n.id, n.position]));
    expect([...keys.keys()].sort()).toEqual([SIB.chunking, SIB.embedding, SIB.reranking].sort());
    const ordered = [keys.get(SIB.chunking)!, keys.get(SIB.reranking)!, keys.get(SIB.embedding)!];
    expect(new Set(ordered).size).toBe(3);
    expect([...ordered].sort()).toEqual(ordered);
    for (const key of ordered) expect(key).toMatch(/^[0-9A-Za-z]+$/);
  });

  it("equal neighbour keys when moving down: new keys for all siblings as well", async () => {
    const { service, jobs } = setupMove(["a0", "a1", "a1"]);
    const { tree, position } = await service.moveSibling(PLAN_ID, SIB.chunking, "down");
    expect(position).toBe(2);
    expect(childrenOf2(tree)).toEqual(["2.1 Embedding-Modell", "2.2 Chunking", "2.3 Reranking"]);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toHaveLength(3);
  });

  it("a node with the same key as its neighbour swaps with a single new key when the neighbours of the target differ", async () => {
    const { service, jobs } = setupMove(["a1", "a1", "a2"]);
    const { tree } = await service.moveSibling(PLAN_ID, SIB.embedding, "up");
    expect(childrenOf2(tree)).toEqual(["2.1 Embedding-Modell", "2.2 Chunking", "2.3 Reranking"]);
    expect(jobs.map((job) => job.map((n) => n.id))).toEqual([[SIB.embedding]]);
  });

  it("not possible: the first child up, the last child down and the root (MoveNotPossibleError, nothing written)", async () => {
    const { service, jobs } = setupMove();
    for (const [nodeId, direction] of [
      [SIB.chunking, "up"],
      [SIB.reranking, "down"],
      [SIB.root, "up"],
      [SIB.root, "down"],
    ] as const) {
      const error = await service.moveSibling(PLAN_ID, nodeId, direction).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(MoveNotPossibleError);
      expect((error as MoveNotPossibleError).code).toBe("move_not_possible");
    }
    expect(jobs.flat()).toEqual([]);
  });

  it("an unknown node: NodeNotFoundError, nothing written", async () => {
    const { service, jobs } = setupMove();
    const unknown = "01JDQ7Z8M3A6Y2W4X5V7T9R2Z9";
    const error = await service.moveSibling(PLAN_ID, unknown, "up").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NodeNotFoundError);
    expect((error as NodeNotFoundError).details).toEqual({ planId: PLAN_ID, nodeId: unknown });
    expect(jobs.flat()).toEqual([]);
  });

  it("AC-REQ-014-02: a move never changes the parent", async () => {
    const { service, jobs } = setupMove();
    await service.moveSibling(PLAN_ID, SIB.n2, "up");
    expect(jobs[0]![0]!.parentId).toBe(SIB.root);
  });
});

describe("TreeEditService.changeObjective", () => {
  function objectiveSetup() {
    const ctx = setup();
    const target = ctx.plan.nodes.find((n) => n.id === ID.n22)!;
    Object.assign(target, { objective: "Modell für Embeddings wählen", futureField: { keep: true } });
    return ctx;
  }

  it("AC-REQ-013-02: only objective and updatedAt of the node file change; number and the other fields stay", async () => {
    const { service, written } = objectiveSetup();
    const { tree } = await service.changeObjective(PLAN_ID, ID.n22, { objective: "Open-Source-Modell für deutsche Fachtexte wählen" });

    expect(written).toEqual([
      {
        id: ID.n22,
        parentId: ID.n2,
        position: "a1",
        title: "Embedding-Modell",
        objective: "Open-Source-Modell für deutsche Fachtexte wählen",
        createdAt: "2026-11-03T10:00:00.000Z",
        updatedAt: at,
        futureField: { keep: true },
      },
    ]);
    expect(tree.find((n) => n.id === ID.n22)).toMatchObject({ number: "2.2", title: "Embedding-Modell" });
  });

  it("the objective is saved unchanged, without a length limit, and may be empty", async () => {
    const { service, written } = objectiveSetup();
    const long = `  # Ziel\n\n${"x".repeat(100_000)}\n`;
    await service.changeObjective(PLAN_ID, ID.n22, { objective: long });
    await service.changeObjective(PLAN_ID, ID.n22, { objective: "" });
    expect(written.map((n) => n.objective)).toEqual([long, ""]);
  });

  it("an unknown node: NodeNotFoundError with planId and nodeId, nothing written", async () => {
    const { service, written } = objectiveSetup();
    const unknown = "01JDQ7Z8M3A6Y2W4X5V7T9R1Z9";
    const error = await service.changeObjective(PLAN_ID, unknown, { objective: "Reranking" }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NodeNotFoundError);
    expect((error as NodeNotFoundError).details).toEqual({ planId: PLAN_ID, nodeId: unknown });
    expect(written).toEqual([]);
  });
});

// TechSpec 2.4 "Löschfolgen" and "Löschen" (REQ-015): counting the subtree, deleting it from the leaves.

const DEL = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R3N0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R3N1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R3N2",
  chunking: "01JDQ7Z8M3A6Y2W4X5V7T9R3N3",
  embedding: "01JDQ7Z8M3A6Y2W4X5V7T9R3N4",
  quantization: "01JDQ7Z8M3A6Y2W4X5V7T9R3N5",
  reranking: "01JDQ7Z8M3A6Y2W4X5V7T9R3N6",
};

const version = (id: string, nodeId: string, status: "concept" | "fixed", createdAt: string): ResultVersionFile =>
  ({ id, nodeId, status, content: "x", createdAt }) as ResultVersionFile;
const chatOf = (nodeId: string, events: LoadedChat["events"]): LoadedChat =>
  ({ chatId: `C${nodeId.slice(1)}`, header: { t: "chat", id: `C${nodeId.slice(1)}`, nodeId, createdAt: at }, events }) as LoadedChat;
const question = { t: "planner_message", id: "01JDQ7Z8M3A6Y2W4X5V7T9R3M1", text: "Frage", at } as LoadedChat["events"][number];
const answerStart = {
  t: "ai_start",
  id: "01JDQ7Z8M3A6Y2W4X5V7T9R3M2",
  replyTo: "01JDQ7Z8M3A6Y2W4X5V7T9R3M1",
  sessionRebuilt: false,
  at,
} as LoadedChat["events"][number];
const otherLine = { t: "future_line", id: "01JDQ7Z8M3A6Y2W4X5V7T9R3M3" } as unknown as LoadedChat["events"][number];

/**
 * Runtime dependencies of the deletion (TechSpec 2.4 "Löschen" (1) and (3)) that record their calls in `log`, in the
 * order they happen; `endForDeletion` waits for `deleted` before it reports the request as ended.
 */
function recordingRuntime() {
  const log: string[] = [];
  const ended: { nodeIds: string[] }[] = [];
  const deps = {
    aiDraftStore: {
      nodeIdsWithDraft: () => new Set<string>(),
      discardNodes: (planId: string, nodeIds: Iterable<string>) => void log.push(`drafts ${planId} ${[...nodeIds].join(",")}`),
    },
    suggestionStore: {
      discardNodes: (planId: string, nodeIds: Iterable<string>) => void log.push(`suggestions ${planId} ${[...nodeIds].join(",")}`),
    },
    editLockRegistry: {
      discardNodes: (planId: string, nodeIds: Iterable<string>) => void log.push(`locks ${planId} ${[...nodeIds].join(",")}`),
    },
    aiRequestCoordinator: {
      endForDeletion: async (planId: string, nodeIds: ReadonlySet<string>, deleted: Promise<unknown>) => {
        ended.push({ nodeIds: [...nodeIds] });
        log.push(`end request ${planId}`);
        await deleted;
        log.push("request ended");
      },
    },
    areaStore: {
      deleteSessionEntries: async (chatIds: readonly string[]) => void log.push(`sessions ${chatIds.join(",")}`),
    },
  };
  return { deps, log, ended };
}

function setupDelete(options: { fail?: { afterNodes: number; errno: string } | Error; state?: "writable" | "read_only" } = {}) {
  const plan = {
    planId: PLAN_ID,
    title: "Eigenes produktives RAG",
    createdAt: "2026-11-03T10:00:00.000Z",
    // Not in tree order on purpose: the position decides the order of the siblings.
    nodes: [
      node(DEL.root, null, "a0", "Eigenes produktives RAG"),
      node(DEL.reranking, DEL.n2, "a2", "Reranking"),
      node(DEL.quantization, DEL.embedding, "a0", "Quantisierung"),
      node(DEL.embedding, DEL.n2, "a1", "Embedding-Modell"),
      node(DEL.n2, DEL.root, "a1", "Retrieval"),
      node(DEL.chunking, DEL.n2, "a0", "Chunking"),
      node(DEL.n1, DEL.root, "a0", "Datenquellen und Ingestion"),
    ],
    results: new Map([
      // The current version decides: Embedding-Modell is fixed, Reranking was fixed and is a concept again.
      [DEL.embedding, [version("01JDQ7Z8M3A6Y2W4X5V7T9R3V1", DEL.embedding, "concept", "2026-11-04T10:00:00.000Z"), version("01JDQ7Z8M3A6Y2W4X5V7T9R3V2", DEL.embedding, "fixed", "2026-11-04T11:00:00.000Z")]],
      [DEL.reranking, [version("01JDQ7Z8M3A6Y2W4X5V7T9R3V3", DEL.reranking, "fixed", "2026-11-04T10:00:00.000Z"), version("01JDQ7Z8M3A6Y2W4X5V7T9R3V4", DEL.reranking, "concept", "2026-11-04T11:00:00.000Z")]],
      [DEL.n1, [version("01JDQ7Z8M3A6Y2W4X5V7T9R3V5", DEL.n1, "fixed", "2026-11-04T10:00:00.000Z")]],
    ]),
    chats: new Map([
      [DEL.n2, chatOf(DEL.n2, [question])],
      [DEL.chunking, chatOf(DEL.chunking, [answerStart])],
      [DEL.embedding, chatOf(DEL.embedding, [otherLine])],
      [DEL.n1, chatOf(DEL.n1, [question])],
    ]),
  } as LoadedPlan;
  const deleted: string[] = [];
  const runtime = recordingRuntime();
  const planRegistry: Pick<PlanRegistry, "getLoaded" | "writeNode" | "writeNodes" | "deleteNodes"> = {
    getLoaded: async (planId) => {
      if (planId !== PLAN_ID) throw new PlanNotFoundError(planId);
      return { state: options.state ?? "writable", planId, plan, stamp: {} } as Awaited<ReturnType<PlanRegistry["getLoaded"]>>;
    },
    writeNode: async () => expect.unreachable(),
    writeNodes: async () => expect.unreachable(),
    deleteNodes: async (planId, _nodeId, select, onDeleted) => {
      if (planId !== PLAN_ID) throw new PlanNotFoundError(planId);
      // A read-only plan rejects the write job before anything is deleted (TechSpec 2.12).
      if (options.state === "read_only") throw new PlanReadOnlyError(planId, plan.title);
      const fail = options.fail;
      if (fail instanceof Error) throw fail;
      for (const id of select(plan)) {
        if (fail !== undefined && deleted.length === fail.afterNodes) throw new SaveFailedError(writeCauseOf(fail.errno));
        deleted.push(id);
        runtime.log.push(`deleted ${id}`);
        const chat = plan.chats.get(id);
        plan.chats.delete(id);
        plan.nodes = plan.nodes.filter((n) => n.id !== id);
        onDeleted?.(id, chat === undefined ? [] : [chat.chatId]);
      }
      return plan;
    },
  };
  return { service: new TreeEditService({ planRegistry, ...runtime.deps, clock: { now: () => new Date(at) } }), deleted, plan, runtime };
}

describe("TreeEditService.deletionImpact", () => {
  it("AC-REQ-015-01: counts the node and all descendants, chats with a question or an answer, current fixed plans", async () => {
    const { service, deleted } = setupDelete();
    await expect(service.deletionImpact(PLAN_ID, DEL.n2)).resolves.toEqual({ nodeCount: 5, chatCount: 2, fixedPlanCount: 1 });
    expect(deleted).toEqual([]);
  });

  it("a leaf without chat and result counts only itself; the root counts the whole plan", async () => {
    const { service } = setupDelete();
    await expect(service.deletionImpact(PLAN_ID, DEL.quantization)).resolves.toEqual({ nodeCount: 1, chatCount: 0, fixedPlanCount: 0 });
    await expect(service.deletionImpact(PLAN_ID, DEL.root)).resolves.toEqual({ nodeCount: 7, chatCount: 3, fixedPlanCount: 2 });
  });

  it("an unknown node is NodeNotFoundError, an unknown plan PlanNotFoundError", async () => {
    const { service } = setupDelete();
    await expect(service.deletionImpact(PLAN_ID, "01JDQ7Z8M3A6Y2W4X5V7T9R3Z9")).rejects.toBeInstanceOf(NodeNotFoundError);
    await expect(service.deletionImpact("01JDQ7Z8M3A6Y2W4X5V7T9R3P9", DEL.n2)).rejects.toBeInstanceOf(PlanNotFoundError);
  });
});

describe("TreeEditService.deleteSubtree", () => {
  it("DER-28-05: deletes from the leaves, siblings in tree order; answers with the parent and the new tree", async () => {
    const { service, deleted } = setupDelete();
    const { parentId, tree } = await service.deleteSubtree(PLAN_ID, DEL.n2);
    expect(deleted).toEqual([DEL.chunking, DEL.quantization, DEL.embedding, DEL.reranking, DEL.n2]);
    expect(parentId).toBe(DEL.root);
    expect(tree.map((n) => `${n.number} ${n.title}`)).toEqual(["null Eigenes produktives RAG", "1 Datenquellen und Ingestion"]);
  });

  it("AC-REQ-015-04: the root is RootNotDeletableError; nothing is deleted", async () => {
    const { service, deleted } = setupDelete();
    const error = await service.deleteSubtree(PLAN_ID, DEL.root).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RootNotDeletableError);
    expect((error as RootNotDeletableError).details).toEqual({ planId: PLAN_ID, nodeId: DEL.root });
    expect(deleted).toEqual([]);
  });

  it("an unknown node is NodeNotFoundError; nothing is deleted", async () => {
    const { service, deleted } = setupDelete();
    await expect(service.deleteSubtree(PLAN_ID, "01JDQ7Z8M3A6Y2W4X5V7T9R3Z9")).rejects.toBeInstanceOf(NodeNotFoundError);
    expect(deleted).toEqual([]);
  });

  it.each([
    ["EACCES", "no_permission"],
    ["EPERM", "no_permission"],
    ["EROFS", "read_only_file_system"],
    ["ENOSPC", "disk_full"],
    ["EDQUOT", "disk_full"],
    ["EIO", "file_system_error"],
    ["ELOOP", "file_system_error"],
  ])("DER-28-05: a failure midway with %s is SaveFailedError with cause %s; the leaves deleted before stay deleted", async (errno, cause) => {
    const { service, deleted, plan } = setupDelete({ fail: { afterNodes: 2, errno } });
    const error = await service.deleteSubtree(PLAN_ID, DEL.n2).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SaveFailedError);
    expect((error as SaveFailedError).details).toEqual({ cause });
    expect(deleted).toEqual([DEL.chunking, DEL.quantization]);
    // Leaves first: every remaining node still has its parent.
    const ids = new Set(plan.nodes.map((n) => n.id));
    expect(plan.nodes.filter((n) => n.parentId !== null && !ids.has(n.parentId))).toEqual([]);
  });

  it("an error without errno code is passed on unchanged (500 internal_error)", async () => {
    const unexpected = new TypeError("boom");
    const { service } = setupDelete({ fail: unexpected });
    await expect(service.deleteSubtree(PLAN_ID, DEL.n2)).rejects.toBe(unexpected);
  });

  it("AC-REQ-015-05: a request in the subtree is ended first; it ends only after the files are deleted", async () => {
    const { service, runtime } = setupDelete();
    await service.deleteSubtree(PLAN_ID, DEL.n2);
    expect(runtime.ended).toEqual([{ nodeIds: [DEL.chunking, DEL.quantization, DEL.embedding, DEL.reranking, DEL.n2] }]);
    const log = runtime.log;
    expect(log[0]).toBe(`end request ${PLAN_ID}`);
    expect(log.indexOf("request ended")).toBe(log.indexOf(`deleted ${DEL.n2}`) + 1);
  });

  it("DER-28-06: drops drafts, suggestions, locks and session entries of all deleted nodes, after the request has ended", async () => {
    const { service, runtime } = setupDelete();
    await service.deleteSubtree(PLAN_ID, DEL.n2);
    const nodes = [DEL.chunking, DEL.quantization, DEL.embedding, DEL.reranking, DEL.n2].join(",");
    expect(runtime.log.slice(runtime.log.indexOf("request ended"))).toEqual([
      "request ended",
      `drafts ${PLAN_ID} ${nodes}`,
      `suggestions ${PLAN_ID} ${nodes}`,
      `locks ${PLAN_ID} ${nodes}`,
      // Only nodes with a chat have session entries; node 1 keeps its chat and entry.
      `sessions ${[DEL.chunking, DEL.embedding, DEL.n2].map((id) => `C${id.slice(1)}`).join(",")}`,
    ]);
  });

  it("DER-28-06: after a failure midway only the runtime data of the nodes deleted before is dropped", async () => {
    const { service, runtime } = setupDelete({ fail: { afterNodes: 2, errno: "EIO" } });
    await expect(service.deleteSubtree(PLAN_ID, DEL.n2)).rejects.toBeInstanceOf(SaveFailedError);
    expect(runtime.log).toContain("request ended");
    expect(runtime.log).toContain(`drafts ${PLAN_ID} ${DEL.chunking},${DEL.quantization}`);
    expect(runtime.log).toContain(`sessions C${DEL.chunking.slice(1)}`);
  });

  it.each([
    ["the root", DEL.root, {}],
    ["an unknown node", "01JDQ7Z8M3A6Y2W4X5V7T9R3Z9", {}],
    ["a read-only plan", DEL.n2, { state: "read_only" as const }],
  ])("%s ends no request and drops no runtime data", async (_name, nodeId, options) => {
    const { service, runtime } = setupDelete(options);
    await service.deleteSubtree(PLAN_ID, nodeId).catch(() => undefined);
    expect(runtime.ended).toEqual([{ nodeIds: [] }]);
    expect(runtime.log.filter((line) => /^(drafts|suggestions|locks|sessions) /.test(line))).toEqual([]);
  });
});

// TechSpec 2.9 "Übernehmen" (REQ-038, REQ-039): accepted suggestions become nodes behind the existing children, in one
// write job, with keys from one `generateNKeysBetween`; a failed write after k nodes keeps these k nodes.

function setupAddChildren(options: { fail?: { afterNodes: number; errno: string } } = {}) {
  const { plan } = setup();
  const written: NodeFile[] = [];
  let jobs = 0;
  const planRegistry: Pick<PlanRegistry, "getLoaded" | "writeNode" | "writeNodes" | "deleteNodes"> = {
    getLoaded: async (planId) => {
      if (planId !== PLAN_ID) throw new PlanNotFoundError(planId);
      return { state: "writable", planId, plan, stamp: {} } as Awaited<ReturnType<PlanRegistry["getLoaded"]>>;
    },
    writeNode: async () => expect.unreachable(),
    deleteNodes: async () => expect.unreachable(),
    writeNodes: async (planId, _nodeId, build) => {
      if (planId !== PLAN_ID) throw new PlanNotFoundError(planId);
      jobs++;
      for (const built of build(plan)) {
        if (options.fail !== undefined && written.length === options.fail.afterNodes) {
          throw new SaveFailedError(writeCauseOf(options.fail.errno));
        }
        written.push(built);
        plan.nodes.push(built);
      }
      return plan;
    },
  };
  const service = new TreeEditService({ planRegistry, ...noRuntime(), clock: { now: () => new Date(at) } });
  return { service, written, plan, jobs: () => jobs };
}

describe("TreeEditService.addChildren", () => {
  it("creates the nodes as last children in the order given, in one write job; the answer has number and title per node", async () => {
    const { service, written, jobs } = setupAddChildren();
    const { created, tree } = await service.addChildren(PLAN_ID, ID.n2, [
      { title: "Chunking-Strategie", objective: "Chunk-Größe festlegen" },
      { title: "Reranking", objective: "" },
    ]);
    expect(jobs()).toBe(1);
    expect(created).toEqual([
      { nodeId: written[0]!.id, number: "2.3", title: "Chunking-Strategie" },
      { nodeId: written[1]!.id, number: "2.4", title: "Reranking" },
    ]);
    expect(written.map((n) => ({ parentId: n.parentId, title: n.title, objective: n.objective, createdAt: n.createdAt, updatedAt: n.updatedAt }))).toEqual([
      { parentId: ID.n2, title: "Chunking-Strategie", objective: "Chunk-Größe festlegen", createdAt: at, updatedAt: at },
      { parentId: ID.n2, title: "Reranking", objective: "", createdAt: at, updatedAt: at },
    ]);
    // Keys after the last child "a1", ascending.
    expect(written[0]!.position > "a1").toBe(true);
    expect(written[1]!.position > written[0]!.position).toBe(true);
    // Status open (no result) and empty chat (no chat file) in the tree.
    expect(tree.filter((n) => n.parentId === ID.n2).map((n) => [n.number, n.title, n.resultStatus])).toEqual([
      ["2.1", "Chunking", "open"],
      ["2.2", "Embedding-Modell", "open"],
      ["2.3", "Chunking-Strategie", "open"],
      ["2.4", "Reranking", "open"],
    ]);
  });

  it("the first children of a leaf get keys from the start", async () => {
    const { service, written } = setupAddChildren();
    const { created } = await service.addChildren(PLAN_ID, ID.n1, [{ title: "Quellen", objective: "" }]);
    expect(created.map((c) => c.number)).toEqual(["1.1"]);
    expect(written[0]!.position).toBe("a0");
  });

  it("an unknown parent: NodeNotFoundError, nothing written; the check runs inside the write job before anything is written", async () => {
    const { service, written } = setupAddChildren();
    const unknown = "01JDQ7Z8M3A6Y2W4X5V7T9R1N9";
    const error = await service.addChildren(PLAN_ID, unknown, [{ title: "A", objective: "" }]).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NodeNotFoundError);
    expect(written).toEqual([]);

    const checked: string[] = [];
    const refused = new Error("refused");
    const failure = await service
      .addChildren(PLAN_ID, ID.n2, [{ title: "A", objective: "" }], (plan) => {
        checked.push(plan.planId);
        throw refused;
      })
      .catch((e: unknown) => e);
    expect(failure).toBe(refused);
    expect(checked).toEqual([PLAN_ID]);
    expect(written).toEqual([]);
  });

  it("a failed write after k nodes: SaveFailedError with its cause and createdCount k; the k nodes stay", async () => {
    const { service, written, plan } = setupAddChildren({ fail: { afterNodes: 1, errno: "ENOSPC" } });
    const error = await service
      .addChildren(PLAN_ID, ID.n2, [
        { title: "A", objective: "" },
        { title: "B", objective: "" },
        { title: "C", objective: "" },
      ])
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SaveFailedError);
    expect((error as SaveFailedError).details).toEqual({ cause: "disk_full", createdCount: 1 });
    expect(written.map((n) => n.title)).toEqual(["A"]);
    expect(plan.nodes.some((n) => n.title === "A")).toBe(true);
  });

  it("a failed first write: createdCount 0", async () => {
    const { service } = setupAddChildren({ fail: { afterNodes: 0, errno: "EACCES" } });
    const error = await service.addChildren(PLAN_ID, ID.n2, [{ title: "A", objective: "" }]).catch((e: unknown) => e);
    expect((error as SaveFailedError).details).toEqual({ cause: "no_permission", createdCount: 0 });
  });
});
