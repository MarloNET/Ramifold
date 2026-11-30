import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { nodeDetailSchema, planListResponseSchema, planViewSchema, updateNodeResponseSchema } from "../../src/shared/api-schemas";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";

// PATCH /api/plans/:planId/nodes/:nodeId with {title} (TechSpec 2.4 "Umbenennen", 2.0 "Prüfreihenfolge";
// AC-REQ-012-01/-02) on a real project folder: only the node file changes; number, chat and result stay.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R7P1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R7A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R7A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R7A2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9R7A3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9R7A4",
};
const OBJECTIVE = "Welches Embedding-Modell nutzen wir für deutsche Fachtexte?";
const q = (n: number) => `01JDQ7Z8M3A6Y2W4X5V7T9R7Q${n}`;

let projectFolder: string;
let t: TestApp | undefined;

/** Node 2.2 "Embedding" with objective, result "Concept" and a chat with 4 messages (AC-REQ-012-01). */
beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-rename-node-")));
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", position: "a0" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding", position: "a1", objective: OBJECTIVE },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R7V1", nodeId: ID.n22, status: "concept", content: "BAAI/bge-m3", createdAt: "2026-11-24T10:00:00.000Z" },
    ],
    chats: [
      {
        id: "01JDQ7Z8M3A6Y2W4X5V7T9R7C0",
        nodeId: ID.n22,
        createdAt: "2026-11-24T09:42:00.000Z",
        events: [
          { t: "planner_message", id: q(1), text: "Welche Modelle kommen in Frage?", at: "2026-11-24T09:42:00.000Z" },
          { t: "ai_start", id: q(2), replyTo: q(1), sessionRebuilt: false, at: "2026-11-24T09:42:05.000Z" },
          { t: "ai_text", id: q(2), text: "BAAI/bge-m3" },
          { t: "ai_end", id: q(2), status: "complete", at: "2026-11-24T09:42:20.000Z" },
          { t: "planner_message", id: q(3), text: "Nur Open Source, bitte.", at: "2026-11-24T09:44:00.000Z" },
          { t: "ai_start", id: q(4), replyTo: q(3), sessionRebuilt: false, at: "2026-11-24T09:44:03.000Z" },
          { t: "ai_text", id: q(4), text: "Steht unter MIT." },
          { t: "ai_end", id: q(4), status: "complete", at: "2026-11-24T09:44:10.000Z" },
        ],
      },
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

function rename(app: TestApp, body: unknown, options: { planId?: string; nodeId?: string; headers?: Record<string, string> } = {}) {
  return app.app.inject({
    method: "PATCH",
    url: `/api/plans/${options.planId ?? PLAN_ID}/nodes/${options.nodeId ?? ID.n22}`,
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

const nodeFile = (nodeId: string) => path.join(".ramifold", "plans", PLAN_ID, "nodes", `${nodeId}.json`);
const readNodeFile = async (nodeId: string) => JSON.parse(await fsp.readFile(path.join(projectFolder, nodeFile(nodeId)), "utf8"));

describe("PATCH /api/plans/:planId/nodes/:nodeId {title}", () => {
  it("AC-REQ-012-01: 2.2 Embedding becomes Embedding-Modell, keeps 2.2; only its node file changes; chat and result unchanged", async () => {
    t = await startTestApp({ projectFolder });
    const detailBefore = nodeDetailSchema.parse((await get(t, `/api/plans/${PLAN_ID}/nodes/${ID.n22}`)).json());
    const fileBefore = await readNodeFile(ID.n22);
    const before = await checksums(projectFolder);

    const res = await rename(t, { title: "Embedding-Modell" });

    expect(res.statusCode).toBe(200);
    const { tree } = updateNodeResponseSchema.parse(res.json());
    expect(tree.map((n) => `${n.number ?? "-"} ${n.title}`)).toEqual([
      "- Eigenes produktives RAG",
      "1 Datenquellen und Ingestion",
      "2 Retrieval",
      "2.1 Chunking",
      "2.2 Embedding-Modell",
    ]);
    expect(tree.find((n) => n.id === ID.n22)).toMatchObject({ resultStatus: "concept" });

    // Only nodes/<n22>.json changed: new title and updatedAt, everything else as before.
    const after = await checksums(projectFolder);
    expect(Object.keys(after).filter((key) => after[key] !== before[key])).toEqual([nodeFile(ID.n22)]);
    expect(Object.keys(after).sort()).toEqual(Object.keys(before).sort());
    const fileAfter = await readNodeFile(ID.n22);
    expect(fileAfter).toEqual({ ...fileBefore, title: "Embedding-Modell", updatedAt: expect.any(String) });
    expect(fileAfter.updatedAt > fileBefore.updatedAt).toBe(true);
    expect(await fsp.readFile(path.join(projectFolder, nodeFile(ID.n22)), "utf8")).toBe(`${JSON.stringify(fileAfter, null, 2)}\n`);

    const detailAfter = nodeDetailSchema.parse((await get(t, `/api/plans/${PLAN_ID}/nodes/${ID.n22}`)).json());
    expect(detailAfter).toEqual({ ...detailBefore, node: { ...detailBefore.node, title: "Embedding-Modell" } });
    expect(detailAfter.chat.entries).toHaveLength(4);
    expect(planViewSchema.parse((await get(t, `/api/plans/${PLAN_ID}`)).json()).nodes).toEqual(tree);
  });

  it("the new title is kept after a restart and unknown fields of the node file stay", async () => {
    const file = path.join(projectFolder, nodeFile(ID.n22));
    await fsp.writeFile(file, `${JSON.stringify({ ...(await readNodeFile(ID.n22)), futureField: [1, 2] }, null, 2)}\n`);
    t = await startTestApp({ projectFolder });
    expect((await rename(t, { title: "  Embedding-Modell  " })).statusCode).toBe(200);
    await t.close();
    t = await startTestApp({ projectFolder });
    const nodes = planViewSchema.parse((await get(t, `/api/plans/${PLAN_ID}`)).json()).nodes;
    expect(nodes.find((n) => n.id === ID.n22)).toMatchObject({ number: "2.2", title: "Embedding-Modell" });
    expect(await readNodeFile(ID.n22)).toMatchObject({ title: "Embedding-Modell", futureField: [1, 2] });
  });

  it("renaming the root renames the plan in the list and when opening", async () => {
    t = await startTestApp({ projectFolder });
    expect((await rename(t, { title: "RAG im Eigenbetrieb" }, { nodeId: ID.root })).statusCode).toBe(200);
    expect(planViewSchema.parse((await get(t, `/api/plans/${PLAN_ID}`)).json()).title).toBe("RAG im Eigenbetrieb");
    expect(planListResponseSchema.parse((await get(t, "/api/plans")).json()).plans[0]!.title).toBe("RAG im Eigenbetrieb");
  });

  it("AC-REQ-012-02: an empty or too long title keeps the old title: 422 validation_failed, files unchanged", async () => {
    t = await startTestApp({ projectFolder });
    const before = await checksums(projectFolder);
    for (const title of ["", "   "]) {
      const res = await rename(t, { title });
      expect(res.statusCode).toBe(422);
      expect(res.json()).toEqual({ error: { code: "validation_failed", details: { fields: [{ field: "title", rule: "required" }] } } });
    }
    const tooLong = await rename(t, { title: "x".repeat(201) });
    expect(tooLong.statusCode).toBe(422);
    expect(tooLong.json().error.details).toEqual({ fields: [{ field: "title", rule: "max_length" }] });
    expect(await checksums(projectFolder)).toEqual(before);
    const detail = nodeDetailSchema.parse((await get(t, `/api/plans/${PLAN_ID}/nodes/${ID.n22}`)).json());
    expect(detail.node).toMatchObject({ number: "2.2", title: "Embedding" });
    expect(t.errorLines).toEqual([]);
  });

  it("404 node_not_found for an unknown node and 404 plan_not_found for an unknown plan; files unchanged", async () => {
    t = await startTestApp({ projectFolder });
    const before = await checksums(projectFolder);
    const unknownNode = "01JDQ7Z8M3A6Y2W4X5V7T9R7Z9";
    const res = await rename(t, { title: "Reranking" }, { nodeId: unknownNode });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: { code: "node_not_found", details: { planId: PLAN_ID, nodeId: unknownNode } } });
    const unknownPlan = await rename(t, { title: "Reranking" }, { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R7P9" });
    expect(unknownPlan.statusCode).toBe(404);
    expect(unknownPlan.json().error.code).toBe("plan_not_found");
    expect(await checksums(projectFolder)).toEqual(before);
    expect(t.errorLines).toEqual([]);
  });

  it("400 bad_request for an empty body or with title and objective (TechSpec 2.4: exactly one)", async () => {
    t = await startTestApp({ projectFolder });
    const before = await checksums(projectFolder);
    for (const body of [{}, { title: "Embedding-Modell", objective: OBJECTIVE }]) {
      const res = await rename(t, body);
      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe("bad_request");
    }
    expect(await checksums(projectFolder)).toEqual(before);
  });

  it("idempotent: the same request id twice repeats the answer; a later repetition does not rename again", async () => {
    t = await startTestApp({ projectFolder });
    const headers = headersOf(t);
    const [first, second] = await Promise.all([
      rename(t, { title: "Embedding-Modell" }, { headers }),
      rename(t, { title: "Embedding-Modell" }, { headers }),
    ]);
    expect(second.statusCode).toBe(200);
    expect(second.json()).toEqual(first.json());

    // Another rename in between: repeating the first request id answers as before and keeps the newer title.
    expect((await rename(t, { title: "Embedding-Verfahren" })).statusCode).toBe(200);
    const repeated = await rename(t, { title: "Embedding-Modell" }, { headers });
    expect(repeated.json()).toEqual(first.json());
    expect(await readNodeFile(ID.n22)).toMatchObject({ title: "Embedding-Verfahren" });
  });
});
