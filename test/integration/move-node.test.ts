import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { moveNodeResponseSchema, nodeDetailSchema, planViewSchema, type TreeNodeDto } from "../../src/shared/api-schemas";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";

// POST /api/plans/:planId/nodes/:nodeId/move (TechSpec 2.4 "Verschieben unter Geschwistern"; AC-REQ-014-01 to -03) on
// a real project folder: normally only the node file of the moved node changes; numbers follow from the position.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R6P1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R6A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R6A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R6A2",
  chunking: "01JDQ7Z8M3A6Y2W4X5V7T9R6A3",
  embedding: "01JDQ7Z8M3A6Y2W4X5V7T9R6A4",
  reranking: "01JDQ7Z8M3A6Y2W4X5V7T9R6A5",
  n11: "01JDQ7Z8M3A6Y2W4X5V7T9R6A6",
};

let projectFolder: string;
let t: TestApp | undefined;

async function seed(childPositions: [string, string, string] = ["a0", "a1", "a2"]) {
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: ID.n11, parentId: ID.n1, title: "Quellen", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.chunking, parentId: ID.n2, title: "Chunking", position: childPositions[0] },
      { id: ID.embedding, parentId: ID.n2, title: "Embedding-Modell", position: childPositions[1] },
      { id: ID.reranking, parentId: ID.n2, title: "Reranking", position: childPositions[2] },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R6F1", nodeId: ID.reranking, status: "concept", content: "Cross-Encoder", createdAt: "2026-11-04T10:00:00.000Z" },
    ],
    chats: [
      {
        id: "01JDQ7Z8M3A6Y2W4X5V7T9R6G1",
        nodeId: ID.reranking,
        createdAt: "2026-11-04T09:00:00.000Z",
        events: [{ t: "planner_message", id: "01JDQ7Z8M3A6Y2W4X5V7T9R6G2", text: "Welches Modell?", at: "2026-11-04T09:00:00.000Z" }],
      },
    ],
  });
}

beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-move-node-")));
  await writeSeedArea(projectFolder);
});

afterEach(async () => {
  await t?.close();
  t = undefined;
  await fsp.rm(projectFolder, { recursive: true, force: true });
});

function headersOf(app: TestApp, requestId: string = crypto.randomUUID()) {
  const windowId = app.windowHub.open({ write: () => true, on: () => undefined });
  return {
    host: app.host,
    "x-ramifold-instance": TEST_INSTANCE_ID,
    "x-ramifold-window": windowId,
    "content-type": "application/json",
    "x-ramifold-request-id": requestId,
  };
}

function move(app: TestApp, nodeId: string, body: unknown, options: { planId?: string; headers?: Record<string, string> } = {}) {
  return app.app.inject({
    method: "POST",
    url: `/api/plans/${options.planId ?? PLAN_ID}/nodes/${nodeId}/move`,
    headers: options.headers ?? headersOf(app),
    payload: JSON.stringify(body),
  });
}

function get(app: TestApp, url: string) {
  const headers: Record<string, string> = headersOf(app);
  delete headers["content-type"];
  delete headers["x-ramifold-request-id"];
  return app.app.inject({ method: "GET", url, headers });
}

const nodesDir = () => path.join(projectFolder, ".ramifold", "plans", PLAN_ID, "nodes");
const readNode = async (nodeId: string) => JSON.parse(await fsp.readFile(path.join(nodesDir(), `${nodeId}.json`), "utf8"));
const childrenOf2 = (tree: TreeNodeDto[]) => tree.filter((n) => n.parentId === ID.n2).map((n) => `${n.number} ${n.title}`);

describe("POST /api/plans/:planId/nodes/:nodeId/move", () => {
  it("AC-REQ-014-01: Reranking to the first place is 2.1 before 2.2 Chunking, 2.3 Embedding-Modell; chat and result stay", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const before = await checksums(projectFolder);
    const rerankingBefore = await readNode(ID.reranking);

    const first = await move(t, ID.reranking, { direction: "up" });
    expect(first.statusCode).toBe(200);
    expect(moveNodeResponseSchema.parse(first.json()).position).toBe(2);
    const second = moveNodeResponseSchema.parse((await move(t, ID.reranking, { direction: "up" })).json());

    expect(second.position).toBe(1);
    expect(childrenOf2(second.tree)).toEqual(["2.1 Reranking", "2.2 Chunking", "2.3 Embedding-Modell"]);
    // Only the file of the moved node changed, and in it only the position.
    const after = await checksums(projectFolder);
    const changed = Object.keys(after).filter((file) => after[file] !== before[file]);
    expect(changed).toEqual([path.join(".ramifold", "plans", PLAN_ID, "nodes", `${ID.reranking}.json`)]);
    const rerankingAfter = await readNode(ID.reranking);
    expect(rerankingAfter).toEqual({ ...rerankingBefore, position: rerankingAfter.position });

    const detail = nodeDetailSchema.parse((await get(t, `/api/plans/${PLAN_ID}/nodes/${ID.reranking}`)).json());
    expect(detail.node.number).toBe("2.1");
    expect(detail.result).toMatchObject({ content: "Cross-Encoder", status: "concept" });
    expect(detail.chat.entries[0]).toMatchObject({ kind: "planner", text: "Welches Modell?" });
    expect(planViewSchema.parse((await get(t, `/api/plans/${PLAN_ID}`)).json()).nodes).toEqual(second.tree);
  });

  it("AC-REQ-014-03: the new order is kept after a restart", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    await move(t, ID.reranking, { direction: "up" });
    await move(t, ID.reranking, { direction: "up" });
    await t.close();
    t = await startTestApp({ projectFolder });
    const nodes = planViewSchema.parse((await get(t, `/api/plans/${PLAN_ID}`)).json()).nodes;
    expect(childrenOf2(nodes)).toEqual(["2.1 Reranking", "2.2 Chunking", "2.3 Embedding-Modell"]);
  });

  it("equal neighbour keys: new keys for all siblings, the plan stays readable and keeps the order after a restart", async () => {
    await seed(["a1", "a1", "a2"]);
    t = await startTestApp({ projectFolder });
    const res = moveNodeResponseSchema.parse((await move(t, ID.reranking, { direction: "up" })).json());
    expect(res.position).toBe(2);
    expect(childrenOf2(res.tree)).toEqual(["2.1 Chunking", "2.2 Reranking", "2.3 Embedding-Modell"]);
    const keys = await Promise.all([ID.chunking, ID.reranking, ID.embedding].map(async (id) => (await readNode(id)).position as string));
    expect(new Set(keys).size).toBe(3);
    expect([...keys].sort()).toEqual(keys);
    await t.close();
    t = await startTestApp({ projectFolder });
    const nodes = planViewSchema.parse((await get(t, `/api/plans/${PLAN_ID}`)).json()).nodes;
    expect(childrenOf2(nodes)).toEqual(["2.1 Chunking", "2.2 Reranking", "2.3 Embedding-Modell"]);
  });

  it("409 move_not_possible for the root, the first child up and the last child down; files unchanged", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const before = await checksums(projectFolder);
    for (const [nodeId, direction] of [
      [ID.root, "up"],
      [ID.root, "down"],
      [ID.chunking, "up"],
      [ID.reranking, "down"],
      [ID.n11, "up"],
    ] as const) {
      const res = await move(t, nodeId, { direction });
      expect(res.statusCode).toBe(409);
      expect(res.json()).toEqual({ error: { code: "move_not_possible", details: { planId: PLAN_ID, nodeId } } });
    }
    expect(await checksums(projectFolder)).toEqual(before);
    expect(t.errorLines).toEqual([]);
  });

  it("AC-REQ-014-02: no parent change: a body with another parent is 400, the tree stays unchanged", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const before = await checksums(projectFolder);
    for (const body of [{ parentId: ID.n2 }, { direction: "into" }, {}]) {
      const res = await move(t, ID.n11, body);
      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe("bad_request");
    }
    expect(await checksums(projectFolder)).toEqual(before);
  });

  it("404 node_not_found for an unknown node, 404 plan_not_found for an unknown plan", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const unknownNode = "01JDQ7Z8M3A6Y2W4X5V7T9R6Z9";
    const res = await move(t, unknownNode, { direction: "up" });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: { code: "node_not_found", details: { planId: PLAN_ID, nodeId: unknownNode } } });
    const unknownPlan = await move(t, ID.reranking, { direction: "up" }, { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R6P9" });
    expect(unknownPlan.statusCode).toBe(404);
    expect(unknownPlan.json().error.code).toBe("plan_not_found");
  });

  it("idempotent: the same request id twice moves once and repeats the answer", async () => {
    await seed();
    t = await startTestApp({ projectFolder });
    const headers = headersOf(t);
    const [first, second] = await Promise.all([
      move(t, ID.reranking, { direction: "up" }, { headers }),
      move(t, ID.reranking, { direction: "up" }, { headers }),
    ]);
    expect(second.json()).toEqual(first.json());
    expect(moveNodeResponseSchema.parse(first.json()).position).toBe(2);
  });
});
