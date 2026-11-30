import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { addNodeResponseSchema, nodeDetailSchema, planViewSchema } from "../../src/shared/api-schemas";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";

// POST /api/plans/:planId/nodes (TechSpec 2.4, 2.0 "Idempotenz", "Prüfreihenfolge"; AC-REQ-011-01/-02) on a real
// project folder: the new node is one file nodes/<nodeId>.json, last child, status open, empty chat.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R5P1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R5A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R5A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R5A2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9R5A3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9R5A4",
};

let projectFolder: string;
let t: TestApp | undefined;

beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-add-node-")));
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", position: "a0" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding-Modell", position: "a1" },
    ],
  });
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

function addNode(app: TestApp, body: unknown, options: { planId?: string; headers?: Record<string, string> } = {}) {
  return app.app.inject({
    method: "POST",
    url: `/api/plans/${options.planId ?? PLAN_ID}/nodes`,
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

const planDir = () => path.join(projectFolder, ".ramifold", "plans", PLAN_ID);

describe("POST /api/plans/:planId/nodes", () => {
  it("AC-REQ-011-01: 201 {nodeId, tree}; under 2 with 2.1 and 2.2 the node is 2.3, status open, empty chat", async () => {
    t = await startTestApp({ projectFolder });
    const res = await addNode(t, { parentId: ID.n2, title: "Reranking", objective: "Reranking der Treffer bewerten" });

    expect(res.statusCode).toBe(201);
    const { nodeId, tree } = addNodeResponseSchema.parse(res.json());
    expect(tree.map((n) => `${n.number ?? "-"} ${n.title}`)).toEqual([
      "- Eigenes produktives RAG",
      "1 Datenquellen und Ingestion",
      "2 Retrieval",
      "2.1 Chunking",
      "2.2 Embedding-Modell",
      "2.3 Reranking",
    ]);
    expect(tree.find((n) => n.id === nodeId)).toMatchObject({ parentId: ID.n2, resultStatus: "open", childCount: 0 });

    // One file nodes/<nodeId>.json in the format of TechSpec 3.1; no chat file, no result folder.
    const file = JSON.parse(await fsp.readFile(path.join(planDir(), "nodes", `${nodeId}.json`), "utf8"));
    expect(file).toEqual({
      id: nodeId,
      parentId: ID.n2,
      position: "a2",
      title: "Reranking",
      objective: "Reranking der Treffer bewerten",
      createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/),
      updatedAt: file.createdAt,
    });
    expect(await fsp.readFile(path.join(planDir(), "nodes", `${nodeId}.json`), "utf8")).toBe(`${JSON.stringify(file, null, 2)}\n`);
    expect((await fsp.readdir(planDir())).sort()).toEqual(["nodes", "plan.json"]);

    // Opening shows the same tree and the node with empty chat and no result.
    expect(planViewSchema.parse((await get(t, `/api/plans/${PLAN_ID}`)).json()).nodes).toEqual(tree);
    const detail = nodeDetailSchema.parse((await get(t, `/api/plans/${PLAN_ID}/nodes/${nodeId}`)).json());
    expect(detail.node).toMatchObject({ number: "2.3", title: "Reranking", objective: "Reranking der Treffer bewerten" });
    expect(detail.result).toBeNull();
    expect(detail.chat).toEqual({ chatId: null, entries: [] });
  });

  it("the node is kept after a restart (loaded from its file as 2.3)", async () => {
    t = await startTestApp({ projectFolder });
    const { nodeId } = addNodeResponseSchema.parse((await addNode(t, { parentId: ID.n2, title: "Reranking", objective: "" })).json());
    await t.close();
    t = await startTestApp({ projectFolder });
    const nodes = planViewSchema.parse((await get(t, `/api/plans/${PLAN_ID}`)).json()).nodes;
    expect(nodes.find((n) => n.id === nodeId)).toMatchObject({ number: "2.3", title: "Reranking" });
  });

  it("AC-REQ-011-02: an empty title creates no node: 422 validation_failed title/required, files unchanged", async () => {
    t = await startTestApp({ projectFolder });
    const before = await checksums(projectFolder);
    for (const title of ["", "   "]) {
      const res = await addNode(t, { parentId: ID.n2, title, objective: "Reranking der Treffer bewerten" });
      expect(res.statusCode).toBe(422);
      expect(res.json()).toEqual({ error: { code: "validation_failed", details: { fields: [{ field: "title", rule: "required" }] } } });
    }
    const tooLong = await addNode(t, { parentId: ID.n2, title: "x".repeat(201), objective: "" });
    expect(tooLong.statusCode).toBe(422);
    expect(tooLong.json().error.details).toEqual({ fields: [{ field: "title", rule: "max_length" }] });
    expect(await checksums(projectFolder)).toEqual(before);
    expect(t.errorLines).toEqual([]);
  });

  it("404 node_not_found for an unknown parent and 404 plan_not_found for an unknown plan; files unchanged", async () => {
    t = await startTestApp({ projectFolder });
    const before = await checksums(projectFolder);
    const unknownNode = "01JDQ7Z8M3A6Y2W4X5V7T9R5Z9";
    const res = await addNode(t, { parentId: unknownNode, title: "Reranking", objective: "" });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: { code: "node_not_found", details: { planId: PLAN_ID, nodeId: unknownNode } } });
    const unknownPlan = await addNode(t, { parentId: ID.n2, title: "Reranking", objective: "" }, { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R5P9" });
    expect(unknownPlan.statusCode).toBe(404);
    expect(unknownPlan.json().error.code).toBe("plan_not_found");
    expect(await checksums(projectFolder)).toEqual(before);
    expect(t.errorLines).toEqual([]);
  });

  it("400 bad_request for a body without the fields", async () => {
    t = await startTestApp({ projectFolder });
    const res = await addNode(t, { parentId: ID.n2, title: "Reranking" });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe("bad_request");
  });

  it("idempotent: the same request id twice creates one node and repeats the answer", async () => {
    t = await startTestApp({ projectFolder });
    const headers = headersOf(t);
    const body = { parentId: ID.n2, title: "Reranking", objective: "" };
    const [first, second] = await Promise.all([addNode(t, body, { headers }), addNode(t, body, { headers })]);
    expect(second.statusCode).toBe(201);
    expect(second.json()).toEqual(first.json());
    expect(await fsp.readdir(path.join(planDir(), "nodes"))).toHaveLength(6);
  });

  it("two nodes one after another under the same parent become 2.3 and 2.4", async () => {
    t = await startTestApp({ projectFolder });
    await addNode(t, { parentId: ID.n2, title: "Reranking", objective: "" });
    const { tree } = addNodeResponseSchema.parse((await addNode(t, { parentId: ID.n2, title: "Caching", objective: "" })).json());
    expect(tree.filter((n) => n.parentId === ID.n2).map((n) => `${n.number} ${n.title}`)).toEqual([
      "2.1 Chunking",
      "2.2 Embedding-Modell",
      "2.3 Reranking",
      "2.4 Caching",
    ]);
  });
});
