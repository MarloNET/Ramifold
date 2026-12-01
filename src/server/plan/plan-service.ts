import {
  abortAiRequestRequestSchema,
  addNodeRequestSchema,
  confirmConsentRequestSchema,
  createPlanRequestSchema,
  deleteNodeRequestSchema,
  moveNodeRequestSchema,
  releaseResultLockRequestSchema,
  requestSummaryRequestSchema,
  saveResultRequestSchema,
  sendChatMessageRequestSchema,
  updateNodeRequestSchema,
  type AbortAiRequestResponseDto,
  type AddNodeResponseDto,
  type ConfirmConsentResponseDto,
  type ConsentDto,
  type CreatePlanResponseDto,
  type DeleteNodeResponseDto,
  type DeletionImpactDto,
  type MoveNodeResponseDto,
  type NodeDetailDto,
  type PlanListResponseDto,
  type PlanViewDto,
  type ReleaseResultLockResponseDto,
  type RequestSummaryResponseDto,
  type SaveResultResponseDto,
  type SendChatMessageResponseDto,
  type UpdateNodeResponseDto,
} from "../../shared/api-schemas";
import { titleRule } from "../../shared/validation-rules";
import type { AiDraftStore } from "./ai-draft-store";
import type { AiRequestCoordinator } from "./ai-request-coordinator";
import { computeBackflow } from "./backflow";
import { projectChat } from "./chat-projection";
import type { ChatService } from "./chat-service";
import type { ConsentService } from "./consent-service";
import type { EditLockRegistry } from "./edit-lock-registry";
import { NodeNotFoundError, ValidationFailedError } from "./plan-errors";
import type { PlanRegistry } from "./plan-registry";
import type { ResultService } from "./result-service";
import type { SummaryService } from "./summary-service";
import type { TreeEditService } from "./tree-edit-service";
import { buildTree, latestResultVersion } from "./tree-model";

/**
 * The only plan interface for all callers (TechSpec 2.15, ADR-004), one method per endpoint; delegates to the services
 * of `plan/` without own domain logic.
 */
export class PlanService {
  constructor(
    private readonly deps: {
      planRegistry: Pick<PlanRegistry, "list" | "getLoaded" | "create">;
      treeEditService: Pick<
        TreeEditService,
        "addChild" | "rename" | "changeObjective" | "moveSibling" | "deletionImpact" | "deleteSubtree"
      >;
      resultService: Pick<ResultService, "saveResult" | "releaseResultLock">;
      consentService: Pick<ConsentService, "isConfirmed" | "confirm">;
      aiRequestCoordinator: Pick<AiRequestCoordinator, "abort" | "running">;
      chatService: Pick<ChatService, "sendMessage" | "runningChat">;
      summaryService: Pick<SummaryService, "requestSummary">;
      aiDraftStore: Pick<AiDraftStore, "get">;
      editLockRegistry: Pick<EditLockRegistry, "view">;
    },
  ) {}

  /** GET /api/plans with readability (TechSpec 2.3). */
  async listPlans(): Promise<PlanListResponseDto> {
    return { plans: await this.deps.planRegistry.list() };
  }

  /**
   * GET /api/plans/:planId (TechSpec 2.3, v0.15, N-10): the loaded plan with its tree in tree order; `getLoaded` throws
   * `PlanNotFoundError` (404) or `PlanUnreadableError` (409). The stamp check when opening (`readOnly`, TechSpec 2.12)
   * follows with task #139; until then `readOnly` is null.
   */
  async openPlan(planId: string): Promise<PlanViewDto> {
    const { plan } = await this.deps.planRegistry.getLoaded(planId);
    return { planId, title: plan.title, createdAt: plan.createdAt, readOnly: null, nodes: buildTree(plan) };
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
   * as a new version.
   */
  async saveResult(planId: string, nodeId: string, body: unknown): Promise<SaveResultResponseDto> {
    return this.deps.resultService.saveResult(planId, nodeId, saveResultRequestSchema.parse(body));
  }

  /**
   * DELETE /api/plans/:planId/nodes/:nodeId/result-lock (TechSpec 2.5): checks the body (schema → 400) and ends the
   * edit; with `discardAiDraftId` the AI draft it started from is removed.
   */
  async releaseResultLock(planId: string, nodeId: string, body: unknown): Promise<ReleaseResultLockResponseDto> {
    await this.deps.resultService.releaseResultLock(planId, nodeId, releaseResultLockRequestSchema.parse(body));
    return {};
  }

  /**
   * GET /api/plans/:planId/nodes/:nodeId (TechSpec 2.4, 2.5): node with number, objective, current result and chat as
   * saved in the files, with the running chat request of the node (`running`, TechSpec 2.7), the backflow note
   * computed on every load (`computeBackflow`, REQ-046), the AI draft of the instance, `resultLock` (so far only
   * `summary_running` or `free`) and the running AI request if it concerns the node; `NodeNotFoundError` (404) for an
   * unknown node. Suggestions and the stamp check when opening (`readOnly`) follow with their tasks; until then they
   * have their empty values.
   */
  async openNode(planId: string, nodeId: string): Promise<NodeDetailDto> {
    const { plan } = await this.deps.planRegistry.getLoaded(planId);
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
      backflow: computeBackflow(tree, plan.results, nodeId),
      chat: projectChat(plan.chats.get(nodeId) ?? null, this.deps.chatService.runningChat(planId, nodeId)),
      aiDraft: this.deps.aiDraftStore.get(planId, nodeId),
      suggestions: null,
      resultLock: this.deps.editLockRegistry.view(planId, nodeId),
      aiRequest: running?.planId === planId && running.nodeId === nodeId ? running : null,
      readOnly: null,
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
   * POST /api/plans/:planId/nodes/:nodeId/summary/request (TechSpec 2.10): checks the body (schema → 400) and requests
   * the summary of the node for window `windowId` as an AI request; `202` once the run has started.
   */
  async requestSummary(planId: string, nodeId: string, windowId: string, body: unknown): Promise<RequestSummaryResponseDto> {
    return this.deps.summaryService.requestSummary(planId, nodeId, windowId, requestSummaryRequestSchema.parse(body));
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
