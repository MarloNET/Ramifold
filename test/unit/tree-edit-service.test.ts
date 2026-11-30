import { describe, expect, it } from "vitest";
import type { NodeFile } from "../../src/server/area/file-schemas";
import type { LoadedPlan } from "../../src/server/area/plan-validator";
import { MoveNotPossibleError, NodeNotFoundError, PlanNotFoundError, ValidationFailedError } from "../../src/server/plan/plan-errors";
import type { PlanRegistry } from "../../src/server/plan/plan-registry";
import { TreeEditService } from "../../src/server/plan/tree-edit-service";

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
  const planRegistry: Pick<PlanRegistry, "writeNode" | "writeNodes"> = {
    writeNode: async (planId, build) => {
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
  const service = new TreeEditService({ planRegistry, clock: { now: () => new Date(at) } });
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
  const planRegistry: Pick<PlanRegistry, "writeNode" | "writeNodes"> = {
    writeNode: async () => expect.unreachable(),
    writeNodes: async (planId, build) => {
      if (planId !== PLAN_ID) throw new PlanNotFoundError(planId);
      const built = build(plan);
      jobs.push(built);
      for (const written of built) plan.nodes[plan.nodes.findIndex((n) => n.id === written.id)] = written;
      return plan;
    },
  };
  const service = new TreeEditService({ planRegistry, clock: { now: () => new Date(at) } });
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
