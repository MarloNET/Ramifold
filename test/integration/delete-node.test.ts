import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deleteNodeResponseSchema, deletionImpactSchema, planViewSchema, type TreeNodeDto } from "../../src/shared/api-schemas";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { errnoError } from "../helpers/fault-fs";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";

// GET …/deletion-impact and DELETE /api/plans/:planId/nodes/:nodeId (TechSpec 2.4 "Löschfolgen", "Löschen", 2.14;
// AC-REQ-015-01 to -04, DER-28-05) on a real project folder: the subtree is deleted from the leaves, per node all chat
// files with its nodeId, the folder results/<nodeId>/ and then nodes/<nodeId>.json, then the folders are synced.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R8P1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R8A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R8A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R8A2",
  chunking: "01JDQ7Z8M3A6Y2W4X5V7T9R8A3",
  embedding: "01JDQ7Z8M3A6Y2W4X5V7T9R8A4",
  reranking: "01JDQ7Z8M3A6Y2W4X5V7T9R8A5",
  n3: "01JDQ7Z8M3A6Y2W4X5V7T9R8A6",
};
const CHAT = {
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R8C1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R8C2",
  chunking: "01JDQ7Z8M3A6Y2W4X5V7T9R8C3",
  embedding: "01JDQ7Z8M3A6Y2W4X5V7T9R8C4",
  /** A second chat of Embedding-Modell (only possible via Git); ignored when loading, deleted with the node. */
  embeddingOther: "01JDQ7Z8M3A6Y2W4X5V7T9R8C5",
};

const message = (id: string, text: string) => ({ t: "planner_message", id, text, at: "2026-11-04T09:00:00.000Z" });
const chat = (id: string, nodeId: string, events: Record<string, unknown>[], createdAt = "2026-11-04T09:00:00.000Z") => ({
  id,
  nodeId,
  createdAt,
  events,
});

let projectFolder: string;
let t: TestApp | undefined;

/**
 * AC-REQ-015-01: node 2 "Retrieval" with chat messages and three children; Chunking and Embedding-Modell have chat
 * messages, Embedding-Modell a fixed plan (two versions), Reranking only a concept. Node 1 and 3 are not affected.
 */
async function seed() {
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.chunking, parentId: ID.n2, title: "Chunking", position: "a0" },
      { id: ID.embedding, parentId: ID.n2, title: "Embedding-Modell", position: "a1" },
      { id: ID.reranking, parentId: ID.n2, title: "Reranking", position: "a2" },
      { id: ID.n3, parentId: ID.root, title: "Evaluation", position: "a2" },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R8F1", nodeId: ID.n1, status: "fixed", content: "Confluence", createdAt: "2026-11-04T10:00:00.000Z" },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R8F2", nodeId: ID.embedding, status: "concept", content: "e5", createdAt: "2026-11-04T10:00:00.000Z" },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R8F3", nodeId: ID.embedding, status: "fixed", content: "bge-m3", createdAt: "2026-11-04T11:00:00.000Z" },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R8F4", nodeId: ID.reranking, status: "concept", content: "Cross-Encoder", createdAt: "2026-11-04T10:00:00.000Z" },
    ],
    chats: [
      chat(CHAT.n1, ID.n1, [message("01JDQ7Z8M3A6Y2W4X5V7T9R8M1", "Welche Quellen?")]),
      chat(CHAT.n2, ID.n2, [message("01JDQ7Z8M3A6Y2W4X5V7T9R8M2", "Hybride Suche?")]),
      chat(CHAT.chunking, ID.chunking, [message("01JDQ7Z8M3A6Y2W4X5V7T9R8M3", "Wie groß?")]),
      chat(CHAT.embedding, ID.embedding, [message("01JDQ7Z8M3A6Y2W4X5V7T9R8M4", "Welches Modell?")]),
      chat(CHAT.embeddingOther, ID.embedding, [message("01JDQ7Z8M3A6Y2W4X5V7T9R8M5", "Parallel")], "2026-11-05T09:00:00.000Z"),
    ],
  });
}

beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-delete-node-")));
  await writeSeedArea(projectFolder);
  await seed();
});

afterEach(async () => {
  vi.restoreAllMocks();
  await t?.close();
  t = undefined;
  await fsp.rm(projectFolder, { recursive: true, force: true });
});

function headersOf(app: TestApp) {
  const windowId = app.windowHub.open({ write: () => true, on: () => undefined });
  return {
    host: app.host,
    "x-ramifold-instance": TEST_INSTANCE_ID,
    "x-ramifold-window": windowId,
    "content-type": "application/json",
    "x-ramifold-request-id": crypto.randomUUID(),
  };
}

function remove(app: TestApp, nodeId: string, planId = PLAN_ID) {
  return app.app.inject({ method: "DELETE", url: `/api/plans/${planId}/nodes/${nodeId}`, headers: headersOf(app), payload: "{}" });
}

function get(app: TestApp, url: string) {
  const headers: Record<string, string> = headersOf(app);
  delete headers["content-type"];
  delete headers["x-ramifold-request-id"];
  return app.app.inject({ method: "GET", url, headers });
}

const planDir = () => path.join(".ramifold", "plans", PLAN_ID);
const numbered = (tree: TreeNodeDto[]) => tree.map((n) => `${n.number ?? "-"} ${n.title}`);
const loadTree = async (app: TestApp) => planViewSchema.parse((await get(app, `/api/plans/${PLAN_ID}`)).json()).nodes;

/** Paths in the plan folder (relative to the project folder) that belong to the given nodes. */
async function filesOf(nodeIds: string[], chatIds: string[]): Promise<string[]> {
  const all = Object.keys(await checksums(projectFolder));
  return all.filter(
    (file) =>
      nodeIds.some((id) => file === path.join(planDir(), "nodes", `${id}.json`) || file.startsWith(path.join(planDir(), "results", id))) ||
      chatIds.some((id) => file === path.join(planDir(), "chats", `${id}.jsonl`)),
  );
}

describe("GET /api/plans/:planId/nodes/:nodeId/deletion-impact", () => {
  it("AC-REQ-015-01: node 2 with 3 children counts 4 nodes, 3 chats and 1 fixed plan; nothing is deleted", async () => {
    t = await startTestApp({ projectFolder });
    const before = await checksums(projectFolder);
    const res = await get(t, `/api/plans/${PLAN_ID}/nodes/${ID.n2}/deletion-impact`);
    expect(res.statusCode).toBe(200);
    expect(deletionImpactSchema.parse(res.json())).toEqual({ nodeCount: 4, chatCount: 3, fixedPlanCount: 1 });
    expect(await checksums(projectFolder)).toEqual(before);
  });

  it("a leaf counts itself; a chat without messages and a concept count nothing", async () => {
    t = await startTestApp({ projectFolder });
    const res = await get(t, `/api/plans/${PLAN_ID}/nodes/${ID.reranking}/deletion-impact`);
    expect(res.json()).toEqual({ nodeCount: 1, chatCount: 0, fixedPlanCount: 0 });
  });

  it("404 node_not_found for an unknown node, 404 plan_not_found for an unknown plan", async () => {
    t = await startTestApp({ projectFolder });
    const unknownNode = "01JDQ7Z8M3A6Y2W4X5V7T9R8Z9";
    const res = await get(t, `/api/plans/${PLAN_ID}/nodes/${unknownNode}/deletion-impact`);
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: { code: "node_not_found", details: { planId: PLAN_ID, nodeId: unknownNode } } });
    const unknownPlan = await get(t, `/api/plans/01JDQ7Z8M3A6Y2W4X5V7T9R8P9/nodes/${ID.n2}/deletion-impact`);
    expect(unknownPlan.statusCode).toBe(404);
    expect(unknownPlan.json().error.code).toBe("plan_not_found");
  });
});

describe("DELETE /api/plans/:planId/nodes/:nodeId", () => {
  it("AC-REQ-015-03, DER-28-05: removes the 4 nodes with all their chats, results and versions; the rest stays", async () => {
    t = await startTestApp({ projectFolder });
    const subtree = [ID.n2, ID.chunking, ID.embedding, ID.reranking];
    const subtreeChats = [CHAT.n2, CHAT.chunking, CHAT.embedding, CHAT.embeddingOther];
    expect(await filesOf(subtree, subtreeChats)).toHaveLength(13);
    const before = await checksums(projectFolder);

    const res = await remove(t, ID.n2);

    expect(res.statusCode).toBe(200);
    const body = deleteNodeResponseSchema.parse(res.json());
    expect(body.parentId).toBe(ID.root);
    // Numbers anew: Evaluation is now 2.
    expect(numbered(body.tree)).toEqual(["- Eigenes produktives RAG", "1 Datenquellen und Ingestion", "2 Evaluation"]);
    expect(await filesOf(subtree, subtreeChats)).toEqual([]);
    // Everything else is byte-identical, also the result folder and the chat of node 1.
    const after = await checksums(projectFolder);
    const kept = Object.fromEntries(Object.entries(before).filter(([file]) => file in after));
    expect(after).toEqual(kept);
    expect(Object.keys(after)).toContain(path.join(planDir(), "results", ID.n1));
    expect(Object.keys(after)).toContain(path.join(planDir(), "chats", `${CHAT.n1}.jsonl`));
    expect(await loadTree(t)).toEqual(body.tree);
    const deletedNode = await get(t, `/api/plans/${PLAN_ID}/nodes/${ID.embedding}`);
    expect(deletedNode.statusCode).toBe(404);
    expect(t.errorLines).toEqual([]);
  });

  it("AC-REQ-015-03: after a restart the deleted nodes stay away and the plan is readable", async () => {
    t = await startTestApp({ projectFolder });
    await remove(t, ID.n2);
    await t.close();
    t = await startTestApp({ projectFolder });
    expect(numbered(await loadTree(t))).toEqual(["- Eigenes produktives RAG", "1 Datenquellen und Ingestion", "2 Evaluation"]);
  });

  it("deleting a leaf removes only its own files; its stamp is updated so that the next write is accepted", async () => {
    t = await startTestApp({ projectFolder });
    const res = await remove(t, ID.reranking);
    expect(res.statusCode).toBe(200);
    expect(numbered(deleteNodeResponseSchema.parse(res.json()).tree)).toContain("2.2 Embedding-Modell");
    expect(await filesOf([ID.reranking], [])).toEqual([]);
    expect(await filesOf([ID.embedding], [CHAT.embedding])).toHaveLength(5);
    const again = await remove(t, ID.chunking);
    expect(again.statusCode).toBe(200);
  });

  it("AC-REQ-015-04: the root is 409 root_not_deletable; nothing is deleted", async () => {
    t = await startTestApp({ projectFolder });
    const before = await checksums(projectFolder);
    const res = await remove(t, ID.root);
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: { code: "root_not_deletable", details: { planId: PLAN_ID, nodeId: ID.root } } });
    expect(await checksums(projectFolder)).toEqual(before);
    expect(t.errorLines).toEqual([]);
  });

  it("404 node_not_found for an unknown or already deleted node, 404 plan_not_found for an unknown plan", async () => {
    t = await startTestApp({ projectFolder });
    await remove(t, ID.reranking);
    const res = await remove(t, ID.reranking);
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: { code: "node_not_found", details: { planId: PLAN_ID, nodeId: ID.reranking } } });
    const unknownPlan = await remove(t, ID.n2, "01JDQ7Z8M3A6Y2W4X5V7T9R8P9");
    expect(unknownPlan.statusCode).toBe(404);
    expect(unknownPlan.json().error.code).toBe("plan_not_found");
  });

  it("DER-28-05: a fault when removing a node file midway answers 500 save_failed; the leaves are gone, the tree stays loadable", async () => {
    t = await startTestApp({ projectFolder });
    const embeddingFile = path.join(projectFolder, planDir(), "nodes", `${ID.embedding}.json`);
    const unlink = fsp.unlink.bind(fsp);
    vi.spyOn(fsp, "unlink").mockImplementation(async (file) => {
      if (file === embeddingFile) throw errnoError("EACCES");
      return unlink(file);
    });

    const res = await remove(t, ID.n2);

    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: { code: "save_failed", details: { cause: "no_permission" } } });
    // From the leaves: Chunking is gone completely, Embedding-Modell has lost chats and results but not its node file;
    // Reranking and node 2 are untouched.
    expect(await filesOf([ID.chunking], [CHAT.chunking])).toEqual([]);
    expect(await filesOf([ID.embedding], [CHAT.embedding, CHAT.embeddingOther])).toEqual([path.join(planDir(), "nodes", `${ID.embedding}.json`)]);
    expect(await filesOf([ID.reranking, ID.n2], [CHAT.n2])).toHaveLength(5);
    // The loaded plan matches the files: no node without its parent, the numbers follow.
    const expected = [
      "- Eigenes produktives RAG",
      "1 Datenquellen und Ingestion",
      "2 Retrieval",
      "2.1 Embedding-Modell",
      "2.2 Reranking",
      "3 Evaluation",
    ];
    expect(numbered(await loadTree(t))).toEqual(expected);
    const embedding = (await get(t, `/api/plans/${PLAN_ID}/nodes/${ID.embedding}`)).json();
    expect(embedding).toMatchObject({ result: null, chat: { entries: [] } });

    // Retrying after the cause is gone deletes the rest; the own deletions are no change from outside.
    vi.restoreAllMocks();
    const retry = await remove(t, ID.n2);
    expect(retry.statusCode).toBe(200);
    await t.close();
    t = await startTestApp({ projectFolder });
    expect(numbered(await loadTree(t))).toEqual(["- Eigenes produktives RAG", "1 Datenquellen und Ingestion", "2 Evaluation"]);
  });

  it("DER-28-05: after a fault the plan on disk is loadable after a restart (leaves first, no orphan)", async () => {
    t = await startTestApp({ projectFolder });
    const n2File = path.join(projectFolder, planDir(), "nodes", `${ID.n2}.json`);
    const unlink = fsp.unlink.bind(fsp);
    vi.spyOn(fsp, "unlink").mockImplementation(async (file) => {
      if (file === n2File) throw errnoError("ENOSPC");
      return unlink(file);
    });
    const res = await remove(t, ID.n2);
    expect(res.json()).toEqual({ error: { code: "save_failed", details: { cause: "disk_full" } } });
    vi.restoreAllMocks();
    await t.close();
    t = await startTestApp({ projectFolder });
    const plan = await get(t, `/api/plans/${PLAN_ID}`);
    expect(plan.statusCode).toBe(200);
    expect(numbered(planViewSchema.parse(plan.json()).nodes)).toEqual([
      "- Eigenes produktives RAG",
      "1 Datenquellen und Ingestion",
      "2 Retrieval",
      "3 Evaluation",
    ]);
  });
});
