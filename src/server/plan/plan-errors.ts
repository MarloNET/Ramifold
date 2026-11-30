import type { ValidationFailedDetailsDto } from "../../shared/api-schemas";
import type { UnreadableCause } from "../../shared/codes";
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

/** `409 move_not_possible`: the root, the first child up or the last child down (TechSpec 2.4); not with a correct UI. */
export class MoveNotPossibleError extends DomainError {
  constructor(planId: string, nodeId: string) {
    super("move_not_possible", { planId, nodeId });
  }
}
