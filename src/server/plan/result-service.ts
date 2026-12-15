import type {
  AcquireResultLockRequestDto,
  ReleaseResultLockRequestDto,
  ResultLockResponseDto,
  SaveResultRequestDto,
  SaveResultResponseDto,
} from "../../shared/api-schemas";
import { nonEmptyTextRule } from "../../shared/validation-rules";
import { isoNow, systemClock, type Clock } from "../clock";
import { newId } from "../ids";
import type { AiDraftStore } from "./ai-draft-store";
import type { EditLockRegistry } from "./edit-lock-registry";
import {
  AiDraftGoneError,
  NodeNotFoundError,
  PlanReadOnlyError,
  ReplaceConfirmationRequiredError,
  ResultLockedError,
  ValidationFailedError,
} from "./plan-errors";
import type { PlanRegistry } from "./plan-registry";
import { buildTreeDto } from "./tree-model";

// Results of a node (TechSpec 2.5 "Speichern", REQ-042, REQ-073): each save writes a new version file in one job of the
// plan's WriteQueue; earlier versions stay unchanged, and the latest version is the current result. "Edit result" and
// "Review AI draft" take the lock of the result for their window first (REQ-071, EditLockRegistry); while another
// window holds it or a summary runs for the node, taking it and saving are `409 result_locked`. Checking the lock
// reads from memory and never waits for the WriteQueue. Saving or discarding an edit that started from the AI draft
// removes that draft. A successful save and a discard free the lock of the window (TechSpec 2.5 "Freigabe").

export class ResultService {
  private readonly clock: Clock;

  constructor(
    private readonly deps: {
      planRegistry: Pick<PlanRegistry, "getLoaded" | "writeResultVersion">;
      aiDraftStore: Pick<AiDraftStore, "get" | "delete" | "nodeIdsWithDraft">;
      editLockRegistry: Pick<EditLockRegistry, "acquire" | "view" | "release">;
      clock?: Clock;
    },
  ) {
    this.clock = deps.clock ?? systemClock;
  }

  /**
   * POST …/result-lock (TechSpec 2.5 "Sperre holen nach Zweck", 2.17): window `windowId` takes the lock of the result
   * for `input.purpose`. After `getLoaded` everything runs without another `await`, in this order: `404` for an unknown
   * node, `409 plan_read_only`, `409 result_locked` with `summary_running` (precedence) or `other_window`, then the
   * purpose: `edit` without further check; `review_ai_draft` needs the current AI draft (`409 ai_draft_gone`); `adopt`
   * needs `discardAiDraftId` equal to the current AI draft (`409 replace_confirmation_required {aiDraftId}`; set without
   * an AI draft: `409 ai_draft_gone`) and then removes exactly that draft. A `409` changes nothing.
   */
  async acquireResultLock(
    planId: string,
    nodeId: string,
    windowId: string,
    input: AcquireResultLockRequestDto = { purpose: "edit" },
  ): Promise<ResultLockResponseDto> {
    const runtime = await this.deps.planRegistry.getLoaded(planId);
    if (!runtime.plan.nodes.some((node) => node.id === nodeId)) throw new NodeNotFoundError(planId, nodeId);
    if (runtime.state === "read_only") throw new PlanReadOnlyError(planId, runtime.plan.title);
    const view = this.deps.editLockRegistry.view(planId, nodeId, windowId);
    if (view === "other_window" || view === "summary_running") throw new ResultLockedError(view);
    const draftId = this.deps.aiDraftStore.get(planId, nodeId)?.draftId ?? null;
    if (input.purpose === "review_ai_draft" && input.aiDraftId !== draftId) throw new AiDraftGoneError();
    if (input.purpose === "adopt") {
      if (draftId !== null && input.discardAiDraftId !== draftId) throw new ReplaceConfirmationRequiredError(draftId);
      if (draftId === null && input.discardAiDraftId !== null) throw new AiDraftGoneError();
    }
    const resultLock = this.deps.editLockRegistry.acquire(planId, nodeId, windowId);
    if (input.purpose === "adopt" && input.discardAiDraftId !== null) {
      this.deps.aiDraftStore.delete(planId, nodeId, input.discardAiDraftId);
    }
    return { resultLock };
  }

  /** GET …/result-lock ("Check again", TechSpec 2.5): the lock from the view of window `windowId`; `404` for an unknown node. */
  async resultLock(planId: string, nodeId: string, windowId: string): Promise<ResultLockResponseDto> {
    const { plan } = await this.deps.planRegistry.getLoaded(planId);
    if (!plan.nodes.some((node) => node.id === nodeId)) throw new NodeNotFoundError(planId, nodeId);
    return { resultLock: this.deps.editLockRegistry.view(planId, nodeId, windowId) };
  }

  /**
   * Saves `content` unchanged as a new version with `status` (REQ-042): `nonEmptyTextRule` first (`422`, nothing
   * written), `409 result_locked` while a summary runs or another window than `windowId` holds the lock, then in the write job the node must exist
   * (`404 node_not_found`). With `basis: "ai_draft"` the AI draft `aiDraftId` is removed if it is still the current
   * one (REQ-073 rule 1); another basis keeps an existing AI draft. Answers with the new current result and the whole
   * new tree, so the window shows the status in the tree without a second request. The backflow note of the node is
   * empty: no child can be fixed after the version that is just being saved.
   */
  async saveResult(planId: string, nodeId: string, windowId: string, input: SaveResultRequestDto): Promise<SaveResultResponseDto> {
    const content = nonEmptyTextRule(input.content);
    if (!content.valid) throw new ValidationFailedError([{ field: "content", rule: content.rule }]);
    const runtime = await this.deps.planRegistry.getLoaded(planId);
    if (!runtime.plan.nodes.some((node) => node.id === nodeId)) throw new NodeNotFoundError(planId, nodeId);
    const resultLock = this.deps.editLockRegistry.view(planId, nodeId, windowId);
    if (resultLock === "other_window" || resultLock === "summary_running") throw new ResultLockedError(resultLock);
    const version = { id: newId(), nodeId, status: input.status, content: content.value, createdAt: isoNow(this.clock) };
    const plan = await this.deps.planRegistry.writeResultVersion(planId, nodeId, (loaded) => {
      if (!loaded.nodes.some((node) => node.id === nodeId)) throw new NodeNotFoundError(planId, nodeId);
      return version;
    });
    this.deps.editLockRegistry.release(planId, nodeId, windowId);
    if (input.basis === "ai_draft" && input.aiDraftId !== null) this.deps.aiDraftStore.delete(planId, nodeId, input.aiDraftId);
    return {
      result: { versionId: version.id, status: version.status, content: version.content, savedAt: version.createdAt },
      backflow: [],
      tree: buildTreeDto(plan, this.deps.aiDraftStore.nodeIdsWithDraft(planId)),
    };
  }

  /**
   * DELETE …/result-lock (TechSpec 2.5 "Verwerfen auf dem Server"): ends the edit of window `windowId` without saving
   * ("Discard draft") and frees its lock. `404` for an unknown node. With `discardAiDraftId` also, without another
   * `await`: `409 plan_read_only`, `409 result_locked` while another window holds the lock or a summary runs, `409
   * ai_draft_gone` unless it names the current AI draft; then exactly that draft is removed. A `409` changes nothing.
   */
  async releaseResultLock(planId: string, nodeId: string, windowId: string, input: ReleaseResultLockRequestDto): Promise<void> {
    const runtime = await this.deps.planRegistry.getLoaded(planId);
    if (!runtime.plan.nodes.some((node) => node.id === nodeId)) throw new NodeNotFoundError(planId, nodeId);
    if (input.discardAiDraftId !== null) {
      if (runtime.state === "read_only") throw new PlanReadOnlyError(planId, runtime.plan.title);
      // shortcut: a free lock is not rejected, `result_locked` has no reason for it (TechSpec 2.0); open point of #341 for the architect.
      const view = this.deps.editLockRegistry.view(planId, nodeId, windowId);
      if (view === "other_window" || view === "summary_running") throw new ResultLockedError(view);
      if (this.deps.aiDraftStore.get(planId, nodeId)?.draftId !== input.discardAiDraftId) throw new AiDraftGoneError();
      this.deps.aiDraftStore.delete(planId, nodeId, input.discardAiDraftId);
    }
    this.deps.editLockRegistry.release(planId, nodeId, windowId);
  }
}
