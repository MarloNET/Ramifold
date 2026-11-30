import fsp from "node:fs/promises";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createPlanResponseSchema, planListResponseSchema, planViewSchema } from "../../src/shared/api-schemas";
import { checksums } from "../helpers/checksums";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";

// POST /api/plans (TechSpec 2.3, 2.0 "Idempotenz"; AC-REQ-005-01 to -04) on a real project folder.

let t: TestApp | undefined;
afterEach(async () => {
  await t?.close();
  t = undefined;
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

function create(app: TestApp, body: unknown, headers = headersOf(app)) {
  return app.app.inject({ method: "POST", url: "/api/plans", headers, payload: JSON.stringify(body) });
}

async function planFolders(app: TestApp): Promise<string[]> {
  return fsp.readdir(path.join(app.projectFolder, ".ramifold", "plans")).catch(() => []);
}

describe("POST /api/plans", () => {
  it("201 {planId, rootNodeId}; the tree has the root with title, objective and status open (AC-REQ-005-01)", async () => {
    t = await startTestApp();
    const res = await create(t, { title: "Eigenes produktives RAG", objective: "Produktives RAG für interne Dokumente planen" });
    expect(res.statusCode).toBe(201);
    const { planId, rootNodeId } = createPlanResponseSchema.parse(res.json());

    const planDir = path.join(t.projectFolder, ".ramifold", "plans", planId);
    const root = JSON.parse(await fsp.readFile(path.join(planDir, "nodes", `${rootNodeId}.json`), "utf8"));
    expect(root).toMatchObject({
      id: rootNodeId,
      parentId: null,
      position: "a0",
      title: "Eigenes produktives RAG",
      objective: "Produktives RAG für interne Dokumente planen",
    });
    expect(JSON.parse(await fsp.readFile(path.join(planDir, "plan.json"), "utf8"))).toMatchObject({
      format: 1,
      id: planId,
      profile: "software",
    });
    expect(await fsp.readdir(planDir)).toEqual(expect.arrayContaining(["nodes", "plan.json"]));
    expect(await fsp.readdir(planDir)).toHaveLength(2);

    const opened = await t.app.inject({ url: `/api/plans/${planId}`, headers: headersOf(t) });
    expect(opened.statusCode).toBe(200);
    const view = planViewSchema.parse(opened.json());
    expect(view).toMatchObject({ planId, title: "Eigenes produktives RAG", readOnly: null });
    expect(view.nodes).toEqual([
      expect.objectContaining({ id: rootNodeId, parentId: null, number: null, title: "Eigenes produktives RAG", resultStatus: "open", childCount: 0 }),
    ]);
    expect(t.errorLines).toEqual([]);
  });

  it.each([
    ["empty", "", "required"],
    ["blank", "     ", "required"],
    ["201 characters", "a".repeat(201), "max_length"],
  ] as const)("422 validation_failed for a %s title, nothing is created (AC-REQ-005-02/-03)", async (_case, title, rule) => {
    t = await startTestApp();
    const before = await checksums(t.projectFolder);
    const res = await create(t, { title, objective: "Produktives RAG" });
    expect(res.statusCode).toBe(422);
    expect(res.json()).toEqual({ error: { code: "validation_failed", details: { fields: [{ field: "title", rule }] } } });
    expect(await checksums(t.projectFolder)).toEqual(before);
    expect(t.errorLines).toEqual([]);
  });

  it("creates a plan with an empty objective (AC-REQ-005-04) and allows the same title twice", async () => {
    t = await startTestApp();
    const first = await create(t, { title: "Monitoring-Konzept", objective: "" });
    const second = await create(t, { title: "Monitoring-Konzept", objective: "" });
    expect([first.statusCode, second.statusCode]).toEqual([201, 201]);
    const list = planListResponseSchema.parse((await t.app.inject({ url: "/api/plans", headers: headersOf(t) })).json());
    expect(list.plans.map((plan) => plan.title)).toEqual(["Monitoring-Konzept", "Monitoring-Konzept"]);
  });

  it("400 bad_request for a body without the fields", async () => {
    t = await startTestApp();
    const res = await create(t, { title: 5 });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: { code: "bad_request" } });
    expect(await planFolders(t)).toEqual([]);
  });

  it("a repetition with the same request id creates nothing new and gets the same answer (TechSpec 2.0)", async () => {
    t = await startTestApp();
    const requestId = crypto.randomUUID();
    const headers = headersOf(t, requestId);
    const body = { title: "Eigenes produktives RAG", objective: "" };
    // Sent at the same time (double submit): the second waits for the first.
    const [a, b] = await Promise.all([create(t, body, headers), create(t, body, headers)]);
    const c = await create(t, body, headers);
    expect([a.statusCode, b.statusCode, c.statusCode]).toEqual([201, 201, 201]);
    expect(b.json()).toEqual(a.json());
    expect(c.json()).toEqual(a.json());
    expect(c.headers["content-type"]).toMatch(/^application\/json/);
    expect(await planFolders(t)).toEqual([a.json().planId]);

    const other = await create(t, body);
    expect(other.statusCode).toBe(201);
    expect(await planFolders(t)).toHaveLength(2);
  });

  it("a request rejected by requestGuard is not stored: the same id later succeeds", async () => {
    t = await startTestApp();
    const requestId = crypto.randomUUID();
    const headers = headersOf(t, requestId);
    const withoutInstance: Partial<typeof headers> = { ...headers };
    delete withoutInstance["x-ramifold-instance"];
    const rejected = await t.app.inject({
      method: "POST",
      url: "/api/plans",
      headers: withoutInstance,
      payload: JSON.stringify({ title: "A", objective: "" }),
    });
    expect(rejected.statusCode).toBe(403);
    const res = await create(t, { title: "A", objective: "" }, headers);
    expect(res.statusCode).toBe(201);
  });
});
