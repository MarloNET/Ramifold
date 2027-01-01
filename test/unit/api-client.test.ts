import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { ErrorBodyDto } from "../../src/shared/api-schemas";
import type { ConnectedEvent } from "../../src/shared/sse-events";
import { ApiClient, ApiError, resultLockedReasonOf, saveFailureCauseOf } from "../../src/web/api/api-client";
import { createWindowStore } from "../../src/web/state/window-store";

// The cause of MSG-002 from an error answer (TechSpec 2.0 "Fehlerkörper"; DER-67-01, DER-67-06): `500 save_failed` with
// its cause, unexpected errors (`500 internal_error`, `413 payload_too_large`, `400 bad_request`, `404 route_not_found`)
// with `unknown`; every other answer and a network error are no MSG-002.

const apiError = (status: number, code: ErrorBodyDto["error"]["code"] | null, details?: Record<string, unknown>) =>
  new ApiError(status, code === null ? null : { error: { code, details } });

describe("saveFailureCauseOf", () => {
  it.each(["no_permission", "read_only_file_system", "disk_full", "file_system_error"] as const)(
    "500 save_failed with cause %s is that cause",
    (cause) => {
      expect(saveFailureCauseOf(apiError(500, "save_failed", { cause }))).toBe(cause);
      expect(saveFailureCauseOf(apiError(500, "save_failed", { cause, createdCount: 1 }))).toBe(cause);
    },
  );

  it.each([
    ["500 save_failed without a valid cause", apiError(500, "save_failed", { cause: "other" })],
    ["500 internal_error", apiError(500, "internal_error")],
    ["500 without an error body", apiError(500, null)],
    ["413 payload_too_large", apiError(413, "payload_too_large", { limitBytes: 10485760 })],
    ["400 bad_request", apiError(400, "bad_request", { issues: [] })],
    ["404 route_not_found", apiError(404, "route_not_found")],
  ])("%s is unknown", (_name, error) => {
    expect(saveFailureCauseOf(error)).toBe("unknown");
  });

  it.each([
    ["404 node_not_found", apiError(404, "node_not_found", { planId: "p", nodeId: "n" })],
    ["409 plan_read_only", apiError(409, "plan_read_only", { planId: "p", planTitle: "t" })],
    ["409 consent_required", apiError(409, "consent_required")],
    ["409 ai_request_running", apiError(409, "ai_request_running", { kind: "chat" })],
    ["422 validation_failed", apiError(422, "validation_failed", { fields: [] })],
    ["a network error", new TypeError("Failed to fetch")],
    ["no error", null],
  ])("%s is no MSG-002", (_name, error) => {
    expect(saveFailureCauseOf(error)).toBeNull();
  });
});

// The reason of `409 result_locked` (TechSpec 2.0, 2.5; DER-62-03, DER-62-04).
describe("resultLockedReasonOf", () => {
  it.each(["other_window", "summary_running", "this_window"] as const)("409 result_locked with reason %s is that reason", (reason) => {
    expect(resultLockedReasonOf(apiError(409, "result_locked", { reason }))).toBe(reason);
  });

  it.each([
    ["409 result_locked without a valid reason", apiError(409, "result_locked", { reason: "other" })],
    ["409 plan_read_only", apiError(409, "plan_read_only", { planId: "p", planTitle: "t" })],
    ["500 save_failed", apiError(500, "save_failed", { cause: "disk_full" })],
    ["a network error", new TypeError("fetch failed")],
  ])("%s is null", (_name, error) => {
    expect(resultLockedReasonOf(error)).toBeNull();
  });
});

// The state "read-only" from the answers (TechSpec 2.12 UI-003.read-only; task #140): `readOnly` in GET of the plan or
// a node, `409 plan_read_only` with the node of the action ("Affected"); the error is still thrown.
describe("ApiClient and the state read-only", () => {
  const PLAN = "01JDQ7Z8M3A6Y2W4X5V7T9RWP1";
  const NODE = "01JDQ7Z8M3A6Y2W4X5V7T9RWA4";
  const READ_ONLY = { cause: "external_change", detectedAt: "2026-12-07T10:00:00.000Z" };

  function client(status: number, body: unknown) {
    const store = createWindowStore();
    store.setConnected({
      instanceId: "6f1c1b2e-4a5b-4c6d-8e9f-0a1b2c3d4e5f",
      windowId: "01JDQ7Z8M3A6Y2W4X5V7T9RW01",
      aiRequest: null,
      agent: { status: "ok", version: "2.1.300" },
      simulated: true,
    } as ConnectedEvent);
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
    return { store, api: new ApiClient(store, fetchFn) };
  }
  const readOnly = (body: unknown) => apiError(409, "plan_read_only", body as Record<string, unknown>);
  const rejection = { error: { code: "plan_read_only", details: { planId: PLAN, planTitle: "Eigenes produktives RAG" } } };

  it.each([`/api/plans/${PLAN}`, `/api/plans/${PLAN}/nodes/${NODE}`])("GET %s with readOnly marks the plan without a node", async (path) => {
    const { store, api } = client(200, { readOnly: READ_ONLY });
    await api.get(path, z.object({ readOnly: z.unknown() }));
    expect([...store.getState().readOnlyPlans]).toEqual([[PLAN, { affectedNodeId: null }]]);
  });

  it("GET with readOnly null marks nothing", async () => {
    const { store, api } = client(200, { readOnly: null });
    await api.get(`/api/plans/${PLAN}`, z.object({ readOnly: z.unknown() }));
    expect(store.getState().readOnlyPlans.size).toBe(0);
  });

  it.each([
    ["an action on a node", "POST", `/api/plans/${PLAN}/nodes/${NODE}/results`, {}, NODE],
    ["deleting a node", "DELETE", `/api/plans/${PLAN}/nodes/${NODE}`, {}, NODE],
    ["adding a child: the parent", "POST", `/api/plans/${PLAN}/nodes`, { parentId: NODE, title: "Hybrid Search", objective: "" }, NODE],
  ] as const)("409 plan_read_only of %s marks the plan with that node and throws", async (_name, method, path, body, affected) => {
    const { store, api } = client(409, rejection);
    await expect(api.request(method, path, z.unknown(), body)).rejects.toEqual(readOnly(rejection.error.details));
    expect([...store.getState().readOnlyPlans]).toEqual([[PLAN, { affectedNodeId: affected }]]);
  });

  it("409 plan_read_only without details marks the plan of the path", async () => {
    const { store, api } = client(409, { error: { code: "plan_read_only" } });
    await expect(api.post(`/api/plans/${PLAN}/nodes/${NODE}/move`, z.unknown(), { direction: "up" })).rejects.toBeInstanceOf(ApiError);
    expect([...store.getState().readOnlyPlans]).toEqual([[PLAN, { affectedNodeId: NODE }]]);
  });

  it("other errors mark nothing", async () => {
    const { store, api } = client(500, { error: { code: "save_failed", details: { cause: "disk_full" } } });
    await expect(api.post(`/api/plans/${PLAN}/nodes/${NODE}/move`, z.unknown(), {})).rejects.toBeInstanceOf(ApiError);
    expect(store.getState().readOnlyPlans.size).toBe(0);
  });
});
