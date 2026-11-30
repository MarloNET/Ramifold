import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { nodeDetailSchema, planViewSchema, saveResultResponseSchema } from "../../src/shared/api-schemas";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";

// POST /api/plans/:planId/nodes/:nodeId/results as concept or fixed plan (TechSpec 2.5 "Speichern", 3.1;
// AC-REQ-042-01/-02, AC-REQ-043-01, AC-REQ-044-01) on a real project folder: a new version file `results/<nodeId>/<versionId>.json` per save, earlier versions unchanged.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R7P1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R7A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R7A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R7A2",
};
const SAVED_VERSION = "01JDQ7Z8M3A6Y2W4X5V7T9R7V1";
const TEXT = "## Ziel\nHybrid-Suche";

let projectFolder: string;
let t: TestApp | undefined;

/** Node 1 without a result (status open), node 2 with a result "Concept". */
beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-save-result-")));
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Retrieval", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Embedding", position: "a1" },
    ],
    results: [{ id: SAVED_VERSION, nodeId: ID.n2, status: "concept", content: "BAAI/bge-m3", createdAt: "2026-11-24T10:00:00.000Z" }],
    chats: [],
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

function saveResult(app: TestApp, body: unknown, options: { planId?: string; nodeId?: string; headers?: Record<string, string> } = {}) {
  return app.app.inject({
    method: "POST",
    url: `/api/plans/${options.planId ?? PLAN_ID}/nodes/${options.nodeId ?? ID.n1}/results`,
    headers: options.headers ?? headersOf(app),
    payload: JSON.stringify(body),
  });
}

const concept = (content: string, basis: "saved" | "empty" = "empty") => ({ status: "concept", content, basis, aiDraftId: null });
const fixed = (content: string) => ({ status: "fixed", content, basis: "saved", aiDraftId: null });

function get(app: TestApp, url: string) {
  const headers: Record<string, string> = headersOf(app);
  delete headers["content-type"];
  delete headers["x-ramifold-request-id"];
  return app.app.inject({ method: "GET", url, headers });
}

const resultsDir = (nodeId: string) => path.join(projectFolder, ".ramifold", "plans", PLAN_ID, "results", nodeId);

describe("POST /api/plans/:planId/nodes/:nodeId/results", () => {
  it("AC-REQ-042-01: saves the text as concept in a new version file; the node shows it as Concept, also after a restart", async () => {
    t = await startTestApp({ projectFolder });

    const res = await saveResult(t, concept(TEXT));

    expect(res.statusCode).toBe(201);
    const body = saveResultResponseSchema.parse(res.json());
    expect(body.result).toEqual({ versionId: expect.any(String), status: "concept", content: TEXT, savedAt: expect.any(String) });
    expect(body.backflow).toEqual([]);
    expect(body.tree.find((node) => node.id === ID.n1)?.resultStatus).toBe("concept");

    // One new file, named after the version, in the format of TechSpec 3.1 (two spaces, final newline).
    const files = await fsp.readdir(resultsDir(ID.n1));
    expect(files).toEqual([`${body.result.versionId}.json`]);
    const raw = await fsp.readFile(path.join(resultsDir(ID.n1), files[0]!), "utf8");
    const file = { id: body.result.versionId, nodeId: ID.n1, status: "concept", content: TEXT, createdAt: body.result.savedAt };
    expect(raw).toBe(`${JSON.stringify(file, null, 2)}\n`);

    await t.close();
    t = await startTestApp({ projectFolder });
    const detail = nodeDetailSchema.parse((await get(t, `/api/plans/${PLAN_ID}/nodes/${ID.n1}`)).json());
    expect(detail.result).toEqual(body.result);
    const tree = planViewSchema.parse((await get(t, `/api/plans/${PLAN_ID}`)).json()).nodes;
    expect(tree.find((node) => node.id === ID.n1)?.resultStatus).toBe("concept");
    expect(t.errorLines).toEqual([]);
  });

  it("saves the text unchanged (trimmed only for the check) as a further version; earlier versions stay unchanged", async () => {
    t = await startTestApp({ projectFolder });
    const before = await fsp.readFile(path.join(resultsDir(ID.n2), `${SAVED_VERSION}.json`), "utf8");
    const text = "  # Embedding\n\nBAAI/bge-m3 und e5\n\n";

    const res = await saveResult(t, concept(text, "saved"), { nodeId: ID.n2 });

    expect(res.statusCode).toBe(201);
    const { result } = saveResultResponseSchema.parse(res.json());
    expect(result.content).toBe(text);
    expect((await fsp.readdir(resultsDir(ID.n2))).sort()).toEqual([`${SAVED_VERSION}.json`, `${result.versionId}.json`].sort());
    expect(await fsp.readFile(path.join(resultsDir(ID.n2), `${SAVED_VERSION}.json`), "utf8")).toBe(before);
    const detail = nodeDetailSchema.parse((await get(t, `/api/plans/${PLAN_ID}/nodes/${ID.n2}`)).json());
    expect(detail.result).toEqual(result);
  });

  it("AC-REQ-043-01, AC-REQ-044-01: saves as fixed plan with the same version logic; a changed text saved again stays fixed", async () => {
    t = await startTestApp({ projectFolder });

    const first = saveResultResponseSchema.parse((await saveResult(t, fixed("BAAI/bge-m3"), { nodeId: ID.n2 })).json());
    expect(first.result).toEqual({ versionId: expect.any(String), status: "fixed", content: "BAAI/bge-m3", savedAt: expect.any(String) });
    expect(first.tree.find((node) => node.id === ID.n2)?.resultStatus).toBe("fixed");

    const res = await saveResult(t, fixed("BAAI/bge-m3 und e5"), { nodeId: ID.n2 });

    expect(res.statusCode).toBe(201);
    const second = saveResultResponseSchema.parse(res.json());
    expect(second.result).toMatchObject({ status: "fixed", content: "BAAI/bge-m3 und e5" });
    expect(second.tree.find((node) => node.id === ID.n2)?.resultStatus).toBe("fixed");
    // Every save is a further version file; the earlier ones stay.
    const versions = [SAVED_VERSION, first.result.versionId, second.result.versionId].map((id) => `${id}.json`);
    expect((await fsp.readdir(resultsDir(ID.n2))).sort()).toEqual(versions.sort());
    const raw = await fsp.readFile(path.join(resultsDir(ID.n2), `${second.result.versionId}.json`), "utf8");
    expect(JSON.parse(raw)).toMatchObject({ nodeId: ID.n2, status: "fixed", content: "BAAI/bge-m3 und e5" });

    await t.close();
    t = await startTestApp({ projectFolder });
    const detail = nodeDetailSchema.parse((await get(t, `/api/plans/${PLAN_ID}/nodes/${ID.n2}`)).json());
    expect(detail.result).toEqual(second.result);
    const tree = planViewSchema.parse((await get(t, `/api/plans/${PLAN_ID}`)).json()).nodes;
    expect(tree.find((node) => node.id === ID.n2)?.resultStatus).toBe("fixed");
    expect(t.errorLines).toEqual([]);
  });

  it.each(["", "   ", "\n\t \n"])(
    "AC-REQ-042-02: 422 validation_failed {field: content, rule: required} for %j; nothing is written",
    async (content) => {
      t = await startTestApp({ projectFolder });
      const before = await checksums(projectFolder);

      const res = await saveResult(t, concept(content));

      expect(res.statusCode).toBe(422);
      expect(res.json()).toEqual({ error: { code: "validation_failed", details: { fields: [{ field: "content", rule: "required" }] } } });
      expect(await checksums(projectFolder)).toEqual(before);
      const detail = nodeDetailSchema.parse((await get(t, `/api/plans/${PLAN_ID}/nodes/${ID.n1}`)).json());
      expect(detail.result).toBeNull();
      expect(t.errorLines).toEqual([]);
    },
  );

  it("404 node_not_found for an unknown node and 404 plan_not_found for an unknown plan; nothing is written", async () => {
    t = await startTestApp({ projectFolder });
    const before = await checksums(projectFolder);
    const unknownNode = "01JDQ7Z8M3A6Y2W4X5V7T9R7Z9";

    const res = await saveResult(t, concept(TEXT), { nodeId: unknownNode });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: { code: "node_not_found", details: { planId: PLAN_ID, nodeId: unknownNode } } });
    const unknownPlan = await saveResult(t, concept(TEXT), { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R7P9" });
    expect(unknownPlan.statusCode).toBe(404);
    expect(unknownPlan.json().error.code).toBe("plan_not_found");
    expect(await checksums(projectFolder)).toEqual(before);
    expect(t.errorLines).toEqual([]);
  });

  it("400 bad_request for a body outside the schema; nothing is written", async () => {
    t = await startTestApp({ projectFolder });
    const before = await checksums(projectFolder);
    for (const body of [
      {},
      { ...concept(TEXT), status: "open" },
      { ...concept(TEXT), basis: "other" },
      { ...concept(TEXT), content: 42 },
      { status: "concept", content: TEXT, basis: "empty" },
    ]) {
      const res = await saveResult(t, body);
      expect(res.statusCode, JSON.stringify(body)).toBe(400);
      expect(res.json().error.code).toBe("bad_request");
    }
    expect(await checksums(projectFolder)).toEqual(before);
  });

  it("the same X-Ramifold-Request-Id saves only once and answers with the stored response (TechSpec 2.0)", async () => {
    t = await startTestApp({ projectFolder });
    const headers = headersOf(t);

    const first = await saveResult(t, concept(TEXT), { headers });
    const second = await saveResult(t, concept(TEXT), { headers });

    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(201);
    expect(second.json()).toEqual(first.json());
    expect(await fsp.readdir(resultsDir(ID.n1))).toHaveLength(1);
  });
});
