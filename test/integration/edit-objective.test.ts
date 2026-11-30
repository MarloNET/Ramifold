import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { nodeDetailSchema, planViewSchema, updateNodeResponseSchema } from "../../src/shared/api-schemas";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";

// PATCH /api/plans/:planId/nodes/:nodeId with {objective} (TechSpec 2.4 "Auftrag ändern"; AC-REQ-013-02, DER-26-02) on
// a real project folder: only the node file changes; number, chat and result stay, and no result version is created.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R7P1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R7A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R7A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R7A2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9R7A3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9R7A4",
};
const OBJECTIVE = "Welches Embedding-Modell nutzen wir für deutsche Fachtexte?";
const NEW_OBJECTIVE = "Welches **Open-Source**-Embedding-Modell nutzen wir für deutsche Fachtexte?";
const q = (n: number) => `01JDQ7Z8M3A6Y2W4X5V7T9R7Q${n}`;

let projectFolder: string;
let t: TestApp | undefined;

/** Node 2.2 "Embedding" with objective, result "Concept" and a chat with 4 messages (AC-REQ-013-02). */
beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-edit-objective-")));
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

function editObjective(app: TestApp, body: unknown, options: { planId?: string; nodeId?: string; headers?: Record<string, string> } = {}) {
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

describe("PATCH /api/plans/:planId/nodes/:nodeId {objective}", () => {
  it("AC-REQ-013-02, DER-26-02: only the node file of 2.2 changes; number, title, chat and result stay, no new version", async () => {
    t = await startTestApp({ projectFolder });
    const detailBefore = nodeDetailSchema.parse((await get(t, `/api/plans/${PLAN_ID}/nodes/${ID.n22}`)).json());
    const treeBefore = planViewSchema.parse((await get(t, `/api/plans/${PLAN_ID}`)).json()).nodes;
    const fileBefore = await readNodeFile(ID.n22);
    const before = await checksums(projectFolder);

    const res = await editObjective(t, { objective: NEW_OBJECTIVE });

    expect(res.statusCode).toBe(200);
    const { tree } = updateNodeResponseSchema.parse(res.json());
    expect(tree).toEqual(treeBefore);

    // Only nodes/<n22>.json changed: new objective and updatedAt; no file under results/ was added.
    const after = await checksums(projectFolder);
    expect(Object.keys(after).filter((key) => after[key] !== before[key])).toEqual([nodeFile(ID.n22)]);
    expect(Object.keys(after).sort()).toEqual(Object.keys(before).sort());
    const fileAfter = await readNodeFile(ID.n22);
    expect(fileAfter).toEqual({ ...fileBefore, objective: NEW_OBJECTIVE, updatedAt: expect.any(String) });
    expect(fileAfter.updatedAt > fileBefore.updatedAt).toBe(true);

    const detailAfter = nodeDetailSchema.parse((await get(t, `/api/plans/${PLAN_ID}/nodes/${ID.n22}`)).json());
    expect(detailAfter).toEqual({ ...detailBefore, node: { ...detailBefore.node, objective: NEW_OBJECTIVE } });
    expect(detailAfter.result?.versionId).toBe(detailBefore.result?.versionId);
    expect(detailAfter.chat.entries).toHaveLength(4);
  });

  it("the objective is saved unchanged without a length limit, may be empty, and is kept after a restart with unknown fields", async () => {
    const file = path.join(projectFolder, nodeFile(ID.n22));
    await fsp.writeFile(file, `${JSON.stringify({ ...(await readNodeFile(ID.n22)), futureField: [1, 2] }, null, 2)}\n`);
    t = await startTestApp({ projectFolder });
    const long = `  # Ziel\n\n${"Fachtext ".repeat(50_000)}\n`;
    expect((await editObjective(t, { objective: long })).statusCode).toBe(200);
    await t.close();
    t = await startTestApp({ projectFolder });
    expect(nodeDetailSchema.parse((await get(t, `/api/plans/${PLAN_ID}/nodes/${ID.n22}`)).json()).node.objective).toBe(long);
    expect(await readNodeFile(ID.n22)).toMatchObject({ objective: long, futureField: [1, 2] });

    expect((await editObjective(t, { objective: "" })).statusCode).toBe(200);
    expect(nodeDetailSchema.parse((await get(t, `/api/plans/${PLAN_ID}/nodes/${ID.n22}`)).json()).node.objective).toBe("");
  });

  it("404 node_not_found for an unknown node and 404 plan_not_found for an unknown plan; files unchanged", async () => {
    t = await startTestApp({ projectFolder });
    const before = await checksums(projectFolder);
    const unknownNode = "01JDQ7Z8M3A6Y2W4X5V7T9R7Z9";
    const res = await editObjective(t, { objective: NEW_OBJECTIVE }, { nodeId: unknownNode });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: { code: "node_not_found", details: { planId: PLAN_ID, nodeId: unknownNode } } });
    const unknownPlan = await editObjective(t, { objective: NEW_OBJECTIVE }, { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R7P9" });
    expect(unknownPlan.statusCode).toBe(404);
    expect(unknownPlan.json().error.code).toBe("plan_not_found");
    expect(await checksums(projectFolder)).toEqual(before);
    expect(t.errorLines).toEqual([]);
  });

  it("400 bad_request for a non-string objective or objective with another field (TechSpec 2.4: exactly one)", async () => {
    t = await startTestApp({ projectFolder });
    const before = await checksums(projectFolder);
    for (const body of [{ objective: null }, { objective: NEW_OBJECTIVE, parentId: ID.n2 }]) {
      const res = await editObjective(t, body);
      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe("bad_request");
    }
    expect(await checksums(projectFolder)).toEqual(before);
  });
});
