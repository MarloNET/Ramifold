// Error codes, cause codes, write causes, unreadable causes, error kinds and startup causes
// (TechSpec 2.0, 2.3, 2.6, 2.14, CC-12).
// Changes only together with a specification change (TechSpec 4.4).

export const ERROR_CODES = [
  "bad_request",
  "missing_instance_header",
  "forbidden_origin",
  "plan_not_found",
  "node_not_found",
  "suggestion_not_found",
  "ai_request_not_found",
  "route_not_found",
  "instance_mismatch",
  "plan_unreadable",
  "plan_read_only",
  "ai_request_running",
  "consent_required",
  "agent_unavailable",
  "result_locked",
  "result_change_not_open",
  "fixed_confirmation_required",
  "replace_confirmation_required",
  "ai_draft_gone",
  "not_resendable",
  "questions_not_open",
  "reference_outdated",
  "move_not_possible",
  "root_not_deletable",
  "payload_too_large",
  "unsupported_media_type",
  "validation_failed",
  "save_failed",
  "internal_error",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

/** The 14 cause codes of an incomplete AI request (TechSpec 2.6, CC-12). */
export const CAUSE_CODES = [
  "aborted_by_planner",
  "instance_stopped",
  "timeout",
  "agent_not_found",
  "agent_too_old",
  "agent_protocol",
  "not_authenticated",
  "usage_limit",
  "network",
  "provider_error",
  "unknown",
  "agent_exited",
  "unusable_result",
  "external_change",
] as const;
export type CauseCode = (typeof CAUSE_CODES)[number];

/** Causes of `409 agent_unavailable` (TechSpec 2.0, 2.6 precondition 5). */
export const AGENT_UNAVAILABLE_CAUSES = ["agent_not_found", "agent_too_old"] as const;
export type AgentUnavailableCause = (typeof AGENT_UNAVAILABLE_CAUSES)[number];

/** Causes of `500 save_failed` (TechSpec 2.0). */
export const WRITE_CAUSES = ["no_permission", "read_only_file_system", "disk_full", "file_system_error"] as const;
export type WriteCause = (typeof WRITE_CAUSES)[number];

/** An errno code (TechSpec 2.0, v0.24, N-24): not Node.js' own codes (`ERR_…`) or other codes with `_`. */
export const ERRNO_CODE = /^E[A-Z0-9]{1,15}$/;

/** The errno code of an error, or null; the only detection of an errno code (TechSpec 2.0, v0.24, N-24). */
export function errnoCodeOf(error: unknown): string | null {
  const code = (error as { code?: unknown } | null | undefined)?.code;
  return typeof code === "string" && ERRNO_CODE.test(code) ? code : null;
}

/** Cause of a failed write from its errno code (TechSpec 2.0, N-22). */
export function writeCauseOf(errno: string): WriteCause {
  switch (errno) {
    case "EACCES":
    case "EPERM":
      return "no_permission";
    case "EROFS":
      return "read_only_file_system";
    case "ENOSPC":
    case "EDQUOT":
      return "disk_full";
    default:
      return "file_system_error";
  }
}

/** Causes of an unreadable plan (TechSpec 2.3). */
export const UNREADABLE_CAUSES = ["newer_version", "git_conflict", "damaged", "inconsistent"] as const;
export type UnreadableCause = (typeof UNREADABLE_CAUSES)[number];

/** Kinds of the error report in the terminal and in `local/errors.log` (TechSpec 2.14, REQ-063). */
export const ERROR_KINDS = [
  "startup_failed",
  "ai_request_failed",
  "ai_session_rebuilt",
  "save_failed",
  "plan_unreadable",
  "internal_error",
] as const;
export type ErrorKind = (typeof ERROR_KINDS)[number];

/** Causes of `startup_failed` (TechSpec 2.14); the rejected second start is no error case (REQ-070). */
export const STARTUP_FAILURE_CAUSES = [
  "invalid_port",
  "folder_missing",
  "not_a_folder",
  "folder_not_writable",
  "instance_hanging",
  "area_damaged",
  "area_newer_version",
  "port_in_use",
  "unexpected",
] as const;
export type StartupFailureCause = (typeof STARTUP_FAILURE_CAUSES)[number];
