import { describe, expect, it } from "vitest";
import type { ErrorBodyDto } from "../../src/shared/api-schemas";
import { ApiError, resultLockedReasonOf, saveFailureCauseOf } from "../../src/web/api/api-client";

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
  it.each(["other_window", "summary_running"] as const)("409 result_locked with reason %s is that reason", (reason) => {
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
