import type { ReleaseResultLockRequestDto, SaveResultRequestDto, SaveResultResponseDto } from "../../shared/api-schemas";
import { nonEmptyTextRule } from "../../shared/validation-rules";
import { isoNow, systemClock, type Clock } from "../clock";
import { newId } from "../ids";
import type { AiDraftStore } from "./ai-draft-store";
import type { EditLockRegistry } from "./edit-lock-registry";
import { NodeNotFoundError, PlanReadOnlyError, ResultLockedError, ValidationFailedError } from "./plan-errors";
import type { PlanRegistry } from "./plan-registry";
import { buildTreeDto } from "./tree-model";

// Results of a node (TechSpec 2.5 "Speichern", REQ-042, REQ-073): each save writes a new version file in one job of the
// plan's WriteQueue; earlier versions stay unchanged, and the latest version is the current result. While a summary
// runs for the node, saving is `409 result_locked`. Saving or discarding an edit that started from the AI draft
// removes that draft. The lock held by a window (REQ-071) follows with feature #12.

export class ResultService {
  private readonly clock: Clock;

  constructor(
    private readonly deps: {
      planRegistry: Pick<PlanRegistry, "getLoaded" | "writeResultVersion">;
      aiDraftStore: Pick<AiDraftStore, "delete" | "nodeIdsWithDraft">;
      editLockRegistry: Pick<EditLockRegistry, "view">;
      clock?: Clock;
    },
  ) {
    this.clock = deps.clock ?? systemClock;
  }

  /**
   * Saves `content` unchanged as a new version with `status` (REQ-042): `nonEmptyTextRule` first (`422`, nothing
   * written), `409 result_locked` while a summary runs, then in the write job the node must exist
   * (`404 node_not_found`). With `basis: "ai_draft"` the AI draft `aiDraftId` is removed if it is still the current
   * one (REQ-073 rule 1); another basis keeps an existing AI draft. Answers with the new current result and the whole
   * new tree, so the window shows the status in the tree without a second request. The backflow note of the node is
   * empty: no child can be fixed after the version that is just being saved.
   */
  async saveResult(planId: string, nodeId: string, input: SaveResultRequestDto): Promise<SaveResultResponseDto> {
    const content = nonEmptyTextRule(input.content);
    if (!content.valid) throw new ValidationFailedError([{ field: "content", rule: content.rule }]);
    if (this.deps.editLockRegistry.view(planId, nodeId) === "summary_running") throw new ResultLockedError("summary_running");
    const version = { id: newId(), nodeId, status: input.status, content: content.value, createdAt: isoNow(this.clock) };
    const plan = await this.deps.planRegistry.writeResultVersion(planId, nodeId, (loaded) => {
      if (!loaded.nodes.some((node) => node.id === nodeId)) throw new NodeNotFoundError(planId, nodeId);
      return version;
    });
    if (input.basis === "ai_draft" && input.aiDraftId !== null) this.deps.aiDraftStore.delete(planId, nodeId, input.aiDraftId);
    return {
      result: { versionId: version.id, status: version.status, content: version.content, savedAt: version.createdAt },
      backflow: [],
      tree: buildTreeDto(plan, this.deps.aiDraftStore.nodeIdsWithDraft(planId)),
    };
  }

  /**
   * DELETE …/result-lock (TechSpec 2.5): ends an edit without saving ("Discard draft"). With `discardAiDraftId` the AI
   * draft is removed if it is still the current one (`409 plan_read_only` only then). `404` for an unknown node.
   */
  async releaseResultLock(planId: string, nodeId: string, input: ReleaseResultLockRequestDto): Promise<void> {
    const runtime = await this.deps.planRegistry.getLoaded(planId);
    if (!runtime.plan.nodes.some((node) => node.id === nodeId)) throw new NodeNotFoundError(planId, nodeId);
    if (input.discardAiDraftId === null) return;
    if (runtime.state === "read_only") throw new PlanReadOnlyError(planId, runtime.plan.title);
    this.deps.aiDraftStore.delete(planId, nodeId, input.discardAiDraftId);
  }
}
