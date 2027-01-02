import type { ResultLockedDetailsDto, ValidationFailedDetailsDto } from "../../shared/api-schemas";
import type { AgentUnavailableCause, UnreadableCause, WriteCause } from "../../shared/codes";
import type { AiRequestInfo } from "../../shared/sse-events";
import { DomainError } from "../domain-error";

// Error classes of `plan/` (TechSpec 4.2, 4.3, v0.15, N-10); further classes of this folder go into this file.

/** `404 plan_not_found`: no plan folder with `plan.json` for this id, or no valid id. */
export class PlanNotFoundError extends DomainError {
  constructor(planId: string) {
    super("plan_not_found", { planId });
  }
}

/** `409 plan_unreadable` with title (as far as readable), cause and location from loading (TechSpec 2.3, UI-011). */
export class PlanUnreadableError extends DomainError {
  constructor(details: { title: string | null; cause: UnreadableCause; location: string }) {
    super("plan_unreadable", details);
  }
}

/** `422 validation_failed` with the violated rule per field (TechSpec 2.0); the web-ui shows it like its own check. */
export class ValidationFailedError extends DomainError {
  constructor(fields: ValidationFailedDetailsDto["fields"]) {
    super("validation_failed", { fields });
  }
}

/** `404 node_not_found`: the plan has no node with this id (TechSpec 2.0, 2.4). */
export class NodeNotFoundError extends DomainError {
  constructor(planId: string, nodeId: string) {
    super("node_not_found", { planId, nodeId });
  }
}

/** `409 root_not_deletable`: the root is never deleted (TechSpec 2.4); not with a correct UI. */
export class RootNotDeletableError extends DomainError {
  constructor(planId: string, nodeId: string) {
    super("root_not_deletable", { planId, nodeId });
  }
}

/**
 * `500 save_failed` with the cause of the failed write (TechSpec 2.0); no message text of the system. Creating several
 * nodes adds `createdCount`, the number of nodes created before the failure (TechSpec 2.9).
 */
export class SaveFailedError extends DomainError {
  constructor(cause: WriteCause, extra: { createdCount?: number } = {}) {
    super("save_failed", { cause, ...extra });
  }
}

/** `404 suggestion_not_found`: the suggestion was accepted or discarded already, e.g. in another window (TechSpec 2.9). */
export class SuggestionNotFoundError extends DomainError {
  constructor(planId: string, nodeId: string) {
    super("suggestion_not_found", { planId, nodeId });
  }
}

/** `409 move_not_possible`: the root, the first child up or the last child down (TechSpec 2.4); not with a correct UI. */
export class MoveNotPossibleError extends DomainError {
  constructor(planId: string, nodeId: string) {
    super("move_not_possible", { planId, nodeId });
  }
}

/**
 * `409 not_resendable`: "Send again" only for a question whose latest chat entry is the question with `not_sent` or an
 * `incomplete` answer to it (TechSpec 2.7); not with a correct UI.
 */
export class NotResendableError extends DomainError {
  constructor(planId: string, nodeId: string, messageId: string) {
    super("not_resendable", { planId, nodeId, messageId });
  }
}

/** `409 questions_not_open`: the questions are answered, closed or unknown (#558). */
export class QuestionsNotOpenError extends DomainError {
  constructor() {
    super("questions_not_open");
  }
}

/** `409 reference_outdated`: a node the message refers to was deleted or has another number now (#534). */
export class ReferenceOutdatedError extends DomainError {
  constructor(planId: string, nodeId: string) {
    super("reference_outdated", { planId, nodeId });
  }
}

/** `409 plan_read_only`: the plan was changed from outside and is read-only until the restart (TechSpec 2.0, 2.12). */
export class PlanReadOnlyError extends DomainError {
  constructor(planId: string, planTitle: string) {
    super("plan_read_only", { planId, planTitle });
  }
}

/** `409 ai_request_running` with node, number, title and kind of the running request (TechSpec 2.0, 2.6, REQ-069). */
export class AiRequestRunningError extends DomainError {
  constructor(running: AiRequestInfo) {
    super("ai_request_running", {
      planId: running.planId,
      nodeId: running.nodeId,
      nodeNumber: running.nodeNumber,
      nodeTitle: running.nodeTitle,
      kind: running.kind,
    });
  }
}

/** `409 consent_required`: the data notice is not confirmed in this project folder (TechSpec 2.6, 2.11, REQ-030). */
export class ConsentRequiredError extends DomainError {
  constructor() {
    super("consent_required");
  }
}

/** `409 agent_unavailable`: Claude Code is missing or too old by the check before the request (TechSpec 2.6). */
export class AgentUnavailableError extends DomainError {
  constructor(cause: AgentUnavailableCause) {
    super("agent_unavailable", { cause });
  }
}

/** `404 ai_request_not_found`: no AI request with this id is running (any more) (TechSpec 2.6). */
export class AiRequestNotFoundError extends DomainError {
  constructor() {
    super("ai_request_not_found");
  }
}

/**
 * `409 result_locked`: the result is held by another window or a summary runs for the node (TechSpec 2.0, 2.5).
 * `this_window`: the asking window itself edits it; only for applying a proposed change (#547).
 */
export class ResultLockedError extends DomainError {
  constructor(reason: ResultLockedDetailsDto["reason"]) {
    super("result_locked", { reason });
  }
}

/** `409 result_change_not_open`: the proposed change is applied, discarded, replaced, outdated or unknown (#547). */
export class ResultChangeNotOpenError extends DomainError {
  constructor() {
    super("result_change_not_open");
  }
}

/** `409 fixed_confirmation_required`: a proposed change would replace a fixed plan (#547). */
export class FixedConfirmationRequiredError extends DomainError {
  constructor() {
    super("fixed_confirmation_required");
  }
}

/**
 * `409 replace_confirmation_required`: a summary (TechSpec 2.10) or an adoption from the chat (2.5, 2.17, then with the
 * id of the current AI draft) would replace an AI draft without confirmation.
 */
export class ReplaceConfirmationRequiredError extends DomainError {
  constructor(aiDraftId?: string) {
    super("replace_confirmation_required", aiDraftId === undefined ? undefined : { aiDraftId });
  }
}

/** `409 ai_draft_gone`: the AI draft the window named is no longer the current one (TechSpec 2.0, 2.5, 2.17). */
export class AiDraftGoneError extends DomainError {
  constructor() {
    super("ai_draft_gone");
  }
}
