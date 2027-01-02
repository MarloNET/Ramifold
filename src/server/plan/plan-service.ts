import {
  abortAiRequestRequestSchema,
  acquireResultLockRequestSchema,
  acceptSuggestionsRequestSchema,
  discardResultChangeRequestSchema,
  discardSuggestionsRequestSchema,
  addNodeRequestSchema,
  applyResultChangeRequestSchema,
  confirmConsentRequestSchema,
  createPlanRequestSchema,
  deleteNodeRequestSchema,
  exportPlanRequestSchema,
  moveNodeRequestSchema,
  releaseResultLockRequestSchema,
  requestSuggestionsRequestSchema,
  requestSummaryRequestSchema,
  resendChatMessageRequestSchema,
  saveResultRequestSchema,
  sendAnswersRequestSchema,
  sendChatMessageRequestSchema,
  updateNodeRequestSchema,
  type AbortAiRequestResponseDto,
  type AcceptSuggestionsResponseDto,
  type DiscardResultChangeResponseDto,
  type DiscardSuggestionsResponseDto,
  type AddNodeResponseDto,
  type ApplyResultChangeResponseDto,
  type ConfirmConsentResponseDto,
  type ConsentDto,
  type ContextPreviewDto,
  type CreatePlanResponseDto,
  type DeleteNodeResponseDto,
  type DeletionImpactDto,
  type ExportPlanResponseDto,
  type MoveNodeResponseDto,
  type NodeDetailDto,
  type PlanListResponseDto,
  type PlanViewDto,
  type ReadOnlyInfoDto,
  type ReleaseResultLockResponseDto,
  type ResultLockResponseDto,
  type RequestSuggestionsResponseDto,
  type RequestSummaryResponseDto,
  type SaveResultResponseDto,
  type SendChatMessageResponseDto,
  type UpdateNodeResponseDto,
} from "../../shared/api-schemas";
import { titleRule } from "../../shared/validation-rules";
import type { AiDraftStore } from "./ai-draft-store";
import type { AiRequestCoordinator } from "./ai-request-coordinator";
import { computeBackflow } from "./backflow";
import type { ChatService } from "./chat-service";
import type { ConsentService } from "./consent-service";
import type { EditLockRegistry } from "./edit-lock-registry";
import type { ExportService } from "./export-service";
import { NodeNotFoundError, ValidationFailedError } from "./plan-errors";
import type { PlanRegistry } from "./plan-registry";
import type { ResultChangeService } from "./result-change-service";
import type { ResultService } from "./result-service";
import type { SuggestionService } from "./suggestion-service";
import type { SummaryService } from "./summary-service";
import type { TreeEditService } from "./tree-edit-service";
import { buildTree, buildTreeDto, latestResultVersion } from "./tree-model";

/**
 * The only plan interface for all callers (TechSpec 2.15, ADR-004), one method per endpoint; delegates to the services
 * of `plan/` without own domain logic.
 */
export class PlanService {
  constructor(
    private readonly deps: {
      planRegistry: Pick<PlanRegistry, "list" | "getLoaded" | "getChecked" | "create">;
      treeEditService: Pick<
        TreeEditService,
        "addChild" | "rename" | "changeObjective" | "moveSibling" | "deletionImpact" | "deleteSubtree"
      >;
      resultService: Pick<ResultService, "saveResult" | "acquireResultLock" | "resultLock" | "releaseResultLock">;
      resultChangeService: Pick<ResultChangeService, "apply" | "discard">;
      consentService: Pick<ConsentService, "isConfirmed" | "confirm">;
      aiRequestCoordinator: Pick<AiRequestCoordinator, "abort" | "running">;
      chatService: Pick<ChatService, "sendMessage" | "resendMessage" | "sendAnswers" | "chatView" | "previewContext">;
      suggestionService: Pick<SuggestionService, "requestSuggestions" | "openSuggestions" | "accept" | "discard">;
      summaryService: Pick<SummaryService, "requestSummary">;
      aiDraftStore: Pick<AiDraftStore, "get" | "nodeIdsWithDraft">;
      editLockRegistry: Pick<EditLockRegistry, "view">;
      exportService: Pick<ExportService, "export">;
    },
  ) {}

  /** GET /api/plans with readability (TechSpec 2.3). */
  async listPlans(): Promise<PlanListResponseDto> {
    return { plans: await this.deps.planRegistry.list() };
  }

  /**
   * GET /api/plans/:planId (TechSpec 2.3, v0.15, N-10): the loaded plan with its tree in tree order; `getChecked` throws
   * `PlanNotFoundError` (404) or `PlanUnreadableError` (409). The stamp check when opening (TechSpec 2.12): a change from
   * outside is still `200`, with `readOnly` and the loaded state from memory.
   */
  async openPlan(planId: string): Promise<PlanViewDto> {
    const runtime = await this.deps.planRegistry.getChecked(planId);
    const { plan } = runtime;
    return {
      planId,
      title: plan.title,
      createdAt: plan.createdAt,
      readOnly: readOnlyInfo(runtime),
      nodes: buildTreeDto(plan, this.deps.aiDraftStore.nodeIdsWithDraft(planId)),
    };
  }

  /**
   * POST /api/plans (TechSpec 2.3): checks the body at the boundary (schema → 400, `titleRule` → 422 with nothing
   * created) and creates the plan with the trimmed title and the unchanged objective.
   */
  async createPlan(body: unknown): Promise<CreatePlanResponseDto> {
    const input = createPlanRequestSchema.parse(body);
    const title = titleRule(input.title);
    if (!title.valid) throw new ValidationFailedError([{ field: "title", rule: title.rule }]);
    return this.deps.planRegistry.create({ title: title.value, objective: input.objective });
  }

  /** POST /api/plans/:planId/nodes (TechSpec 2.4): checks the body (schema → 400) and creates the node as last child. */
  async addNode(planId: string, body: unknown): Promise<AddNodeResponseDto> {
    return this.deps.treeEditService.addChild(planId, addNodeRequestSchema.parse(body));
  }

  /**
   * PATCH /api/plans/:planId/nodes/:nodeId (TechSpec 2.4): checks the body (schema → 400), then renames the
   * node (`{title}`) or changes its objective (`{objective}`).
   */
  async updateNode(planId: string, nodeId: string, body: unknown): Promise<UpdateNodeResponseDto> {
    const input = updateNodeRequestSchema.parse(body);
    return "title" in input
      ? this.deps.treeEditService.rename(planId, nodeId, input)
      : this.deps.treeEditService.changeObjective(planId, nodeId, input);
  }

  /**
   * POST /api/plans/:planId/nodes/:nodeId/move (TechSpec 2.4): checks the body (schema → 400) and moves the node one
   * place up or down among its siblings.
   */
  async moveNode(planId: string, nodeId: string, body: unknown): Promise<MoveNodeResponseDto> {
    return this.deps.treeEditService.moveSibling(planId, nodeId, moveNodeRequestSchema.parse(body).direction);
  }

  /** GET /api/plans/:planId/nodes/:nodeId/deletion-impact (TechSpec 2.4): the numbers of UI-007, nothing deleted. */
  async getDeletionImpact(planId: string, nodeId: string): Promise<DeletionImpactDto> {
    return this.deps.treeEditService.deletionImpact(planId, nodeId);
  }

  /**
   * DELETE /api/plans/:planId/nodes/:nodeId (TechSpec 2.4): checks the body `{}` (schema → 400) and deletes the node
   * with its subtree.
   */
  async deleteNode(planId: string, nodeId: string, body: unknown): Promise<DeleteNodeResponseDto> {
    deleteNodeRequestSchema.parse(body);
    return this.deps.treeEditService.deleteSubtree(planId, nodeId);
  }

  /**
   * POST /api/plans/:planId/nodes/:nodeId/results (TechSpec 2.5): checks the body (schema → 400) and saves the result
   * of window `windowId` as a new version.
   */
  async saveResult(planId: string, nodeId: string, windowId: string, body: unknown): Promise<SaveResultResponseDto> {
    return this.deps.resultService.saveResult(planId, nodeId, windowId, saveResultRequestSchema.parse(body));
  }

  /**
   * POST /api/plans/:planId/nodes/:nodeId/result-lock (TechSpec 2.5): checks the body with its purpose (schema → 400,
   * `{}` counts as `edit`) and takes the lock of the result for window `windowId`.
   */
  async acquireResultLock(planId: string, nodeId: string, windowId: string, body: unknown): Promise<ResultLockResponseDto> {
    return this.deps.resultService.acquireResultLock(planId, nodeId, windowId, acquireResultLockRequestSchema.parse(body));
  }

  /** GET /api/plans/:planId/nodes/:nodeId/result-lock (TechSpec 2.5, "Check again"): the lock from the view of `windowId`. */
  async getResultLock(planId: string, nodeId: string, windowId: string): Promise<ResultLockResponseDto> {
    return this.deps.resultService.resultLock(planId, nodeId, windowId);
  }

  /**
   * DELETE /api/plans/:planId/nodes/:nodeId/result-lock (TechSpec 2.5): checks the body (schema → 400) and ends the
   * edit of window `windowId`, which frees its lock; with `discardAiDraftId` the AI draft it started from is removed.
   */
  async releaseResultLock(planId: string, nodeId: string, windowId: string, body: unknown): Promise<ReleaseResultLockResponseDto> {
    await this.deps.resultService.releaseResultLock(planId, nodeId, windowId, releaseResultLockRequestSchema.parse(body));
    return {};
  }

  /**
   * POST /api/plans/:planId/nodes/:nodeId/result-changes/:id/apply (#547): checks the body `{}` (schema → 400) and saves
   * the change `id` proposed by the AI as the new result for window `windowId`.
   */
  async applyResultChange(planId: string, nodeId: string, id: string, windowId: string, body: unknown): Promise<ApplyResultChangeResponseDto> {
    applyResultChangeRequestSchema.parse(body);
    return this.deps.resultChangeService.apply(planId, nodeId, id, windowId);
  }

  /**
   * POST /api/plans/:planId/nodes/:nodeId/result-changes/:id/discard (#547): checks the body `{}` (schema → 400) and
   * discards the change `id` proposed by the AI.
   */
  async discardResultChange(planId: string, nodeId: string, id: string, body: unknown): Promise<DiscardResultChangeResponseDto> {
    discardResultChangeRequestSchema.parse(body);
    return this.deps.resultChangeService.discard(planId, nodeId, id);
  }

  /**
   * GET /api/plans/:planId/nodes/:nodeId (TechSpec 2.4, 2.5): node with number, objective, current result and chat as
   * saved in the files, with the running chat request of the node (`running`, TechSpec 2.7), the backflow note
   * computed on every load (`computeBackflow`, REQ-046), the open suggestions of the instance (TechSpec 2.9), the AI
   * draft of the instance, `resultLock` from the view of window `windowId` (TechSpec 2.5) and the running AI request if it
   * concerns the node; `NodeNotFoundError` (404) for an unknown node. The stamp check when opening (TechSpec 2.12) as
   * for `openPlan`: `readOnly` with the loaded state from memory.
   */
  async openNode(planId: string, nodeId: string, windowId: string): Promise<NodeDetailDto> {
    const runtime = await this.deps.planRegistry.getChecked(planId);
    const { plan } = runtime;
    const tree = buildTree(plan);
    const treeNode = tree.find((node) => node.id === nodeId);
    const file = plan.nodes.find((node) => node.id === nodeId);
    if (treeNode === undefined || file === undefined) throw new NodeNotFoundError(planId, nodeId);
    const version = latestResultVersion(plan.results.get(nodeId) ?? []);
    const running = this.deps.aiRequestCoordinator.running;
    return {
      node: {
        id: treeNode.id,
        parentId: treeNode.parentId,
        depth: treeNode.depth,
        number: treeNode.number,
        title: treeNode.title,
        objective: file.objective,
      },
      result:
        version === null
          ? null
          : { versionId: version.id, status: version.status, content: version.content, savedAt: version.createdAt },
      backflow: computeBackflow(buildTreeDto(plan, this.deps.aiDraftStore.nodeIdsWithDraft(planId)), plan.results, nodeId),
      chat: this.deps.chatService.chatView(plan, nodeId),
      aiDraft: this.deps.aiDraftStore.get(planId, nodeId),
      suggestions: this.deps.suggestionService.openSuggestions(plan, nodeId),
      resultLock: this.deps.editLockRegistry.view(planId, nodeId, windowId),
      aiRequest: running?.planId === planId && running.nodeId === nodeId ? running : null,
      readOnly: readOnlyInfo(runtime),
    };
  }

  /**
   * POST /api/plans/:planId/nodes/:nodeId/chat/messages (TechSpec 2.7): checks the body (schema → 400) and sends the
   * message of window `windowId` as an AI request; `202` once the run has started.
   */
  async sendChatMessage(planId: string, nodeId: string, windowId: string, body: unknown): Promise<SendChatMessageResponseDto> {
    return this.deps.chatService.sendMessage(planId, nodeId, windowId, sendChatMessageRequestSchema.parse(body));
  }

  /**
   * POST /api/plans/:planId/nodes/:nodeId/chat/resend (TechSpec 2.7): checks the body (schema → 400) and sends the
   * question `messageId` again for window `windowId`; `202` once the run has started, `409 not_resendable` if the
   * latest entry of the chat is neither this question with `not_sent` nor an `incomplete` answer to it.
   */
  async resendChatMessage(planId: string, nodeId: string, windowId: string, body: unknown): Promise<SendChatMessageResponseDto> {
    return this.deps.chatService.resendMessage(planId, nodeId, windowId, resendChatMessageRequestSchema.parse(body));
  }

  /**
   * POST /api/plans/:planId/nodes/:nodeId/chat/answers (#558): checks the body (schema → 400) and sends the answers to
   * open questions of the AI as a message of window `windowId`; `202` once the run has started.
   */
  async sendChatAnswers(planId: string, nodeId: string, windowId: string, body: unknown): Promise<SendChatMessageResponseDto> {
    return this.deps.chatService.sendAnswers(planId, nodeId, windowId, sendAnswersRequestSchema.parse(body));
  }

  /**
   * POST /api/plans/:planId/nodes/:nodeId/suggestions/request (TechSpec 2.9): checks the body `{}` (schema → 400) and
   * requests sub-item suggestions for the node as an AI request of window `windowId`; `202` once the run has started.
   */
  async requestSuggestions(planId: string, nodeId: string, windowId: string, body: unknown): Promise<RequestSuggestionsResponseDto> {
    requestSuggestionsRequestSchema.parse(body);
    return this.deps.suggestionService.requestSuggestions(planId, nodeId, windowId);
  }

  /**
   * POST /api/plans/:planId/nodes/:nodeId/suggestions/accept (TechSpec 2.9): checks the body (schema → 400, at least one
   * entry) and creates one node per entry as last child of the node; `201` with the new nodes, the tree and the rest.
   */
  async acceptSuggestions(planId: string, nodeId: string, body: unknown): Promise<AcceptSuggestionsResponseDto> {
    return this.deps.suggestionService.accept(planId, nodeId, acceptSuggestionsRequestSchema.parse(body).items);
  }

  /**
   * POST /api/plans/:planId/nodes/:nodeId/suggestions/discard (TechSpec 2.9): checks the body (schema → 400) and
   * discards the given suggestions of the node; the tree stays unchanged. `200` with the open rest.
   */
  async discardSuggestions(planId: string, nodeId: string, body: unknown): Promise<DiscardSuggestionsResponseDto> {
    return this.deps.suggestionService.discard(planId, nodeId, discardSuggestionsRequestSchema.parse(body).suggestionIds);
  }

  /**
   * POST /api/plans/:planId/nodes/:nodeId/summary/request (TechSpec 2.10): checks the body (schema → 400) and requests
   * the summary of the node for window `windowId` as an AI request; `202` once the run has started.
   */
  async requestSummary(planId: string, nodeId: string, windowId: string, body: unknown): Promise<RequestSummaryResponseDto> {
    return this.deps.summaryService.requestSummary(planId, nodeId, windowId, requestSummaryRequestSchema.parse(body));
  }

  /**
   * GET /api/plans/:planId/nodes/:nodeId/context (TechSpec 2.8): the text the next chat message of the node would get,
   * built anew on every call; `NodeNotFoundError` (404) for an unknown node.
   */
  async previewContext(planId: string, nodeId: string): Promise<ContextPreviewDto> {
    return this.deps.chatService.previewContext(planId, nodeId);
  }

  /**
   * POST /api/plans/:planId/export (TechSpec 2.13): checks the body `{}` (schema → 400) and writes PLAN.md anew from
   * the saved state; `200` with the path relative to the project folder and the export time.
   */
  async exportPlan(planId: string, body: unknown): Promise<ExportPlanResponseDto> {
    exportPlanRequestSchema.parse(body);
    return this.deps.exportService.export(planId);
  }

  /** GET /api/consent (TechSpec 2.11): whether the data notice is confirmed in this project folder. */
  async getConsent(): Promise<ConsentDto> {
    return { confirmed: await this.deps.consentService.isConfirmed() };
  }

  /**
   * PUT /api/consent (TechSpec 2.11): checks the body (only `{confirmed: true}`, else 400) and stores the confirmation;
   * a failed write is `500 save_failed`. Independent of the read-only state of a plan.
   */
  async confirmConsent(body: unknown): Promise<ConfirmConsentResponseDto> {
    confirmConsentRequestSchema.parse(body);
    await this.deps.consentService.confirm();
    return { confirmed: true };
  }

  /**
   * POST /api/ai-requests/:requestId/abort (TechSpec 2.6): checks the body `{}` (schema → 400) and ends the running
   * request with `aborted_by_planner`; `404 ai_request_not_found` if it no longer runs.
   */
  async abortAiRequest(requestId: string, body: unknown): Promise<AbortAiRequestResponseDto> {
    abortAiRequestRequestSchema.parse(body);
    await this.deps.aiRequestCoordinator.abort(requestId);
    return {};
  }
}

/** `ReadOnlyInfo` of a loaded plan (TechSpec 2.3, 2.12): null while it is writable. */
function readOnlyInfo(runtime: { state: "writable" | "read_only"; detectedAt: string | null }): ReadOnlyInfoDto | null {
  return runtime.state === "read_only" && runtime.detectedAt !== null ? { cause: "external_change", detectedAt: runtime.detectedAt } : null;
}
