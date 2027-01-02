import type { ApplyResultChangeResponseDto, DiscardResultChangeResponseDto, ResultChangeDto } from "../../shared/api-schemas";
import type { ResultVersionFile } from "../area/file-schemas";
import type { LoadedPlan } from "../area/plan-validator";
import { isoNow, systemClock, type Clock } from "../clock";
import { newId } from "../ids";
import type { AiDraftStore } from "./ai-draft-store";
import { projectChat } from "./chat-projection";
import type { ChatService } from "./chat-service";
import type { EditLockRegistry } from "./edit-lock-registry";
import { FixedConfirmationRequiredError, NodeNotFoundError, ResultChangeNotOpenError, ResultLockedError } from "./plan-errors";
import type { PlanRegistry } from "./plan-registry";
import { withResultChanges } from "./result-change";
import { buildTreeDto, latestResultVersion } from "./tree-model";

// The planner applies or discards a change of the result that the AI proposed (#547). State, lock and status are checked
// inside the write job, so of two actions at the same time only the first goes. A refused action writes nothing.

export class ResultChangeService {
  private readonly clock: Clock;

  constructor(
    private readonly deps: {
      planRegistry: Pick<PlanRegistry, "getLoaded" | "writeResultVersion">;
      chatService: Pick<ChatService, "chatView" | "appendLines">;
      aiDraftStore: Pick<AiDraftStore, "nodeIdsWithDraft">;
      editLockRegistry: Pick<EditLockRegistry, "view">;
      clock?: Clock;
    },
  ) {
    this.clock = deps.clock ?? systemClock;
  }

  /**
   * Saves the open proposal `id` as a new version, always as `concept`. In this order: `404` for an unknown node, `409
   * plan_read_only`, `result_change_not_open`, `result_locked` while any window, also `windowId`, edits the result or a
   * summary runs, `fixed_confirmation_required`. An AI draft stays, and no lock is taken or freed.
   */
  async apply(planId: string, nodeId: string, id: string, windowId: string): Promise<ApplyResultChangeResponseDto> {
    await this.checkNode(planId, nodeId);
    // Id and time from before the job, as in `saveResult`: the latest version is then the one saved last.
    const version: ResultVersionFile = { id: newId(), nodeId, status: "concept", content: "", createdAt: isoNow(this.clock), change: { id, kind: "apply" } };
    const plan = await this.deps.planRegistry.writeResultVersion(planId, nodeId, (loaded) => {
      if (!loaded.nodes.some((node) => node.id === nodeId)) throw new NodeNotFoundError(planId, nodeId);
      const change = changeIn(loaded, nodeId, id);
      if (change?.state !== "open") throw new ResultChangeNotOpenError();
      const lock = this.deps.editLockRegistry.view(planId, nodeId, windowId);
      if (lock !== "free") throw new ResultLockedError(lock === "mine" ? "this_window" : lock);
      if (latestResultVersion(loaded.results.get(nodeId) ?? [])?.status === "fixed") throw new FixedConfirmationRequiredError();
      version.content = change.after;
      return version;
    });
    return {
      result: { versionId: version.id, status: version.status, content: version.content, savedAt: version.createdAt },
      // As in `saveResult`: no child can be fixed after the version just saved.
      backflow: [],
      tree: buildTreeDto(plan, this.deps.aiDraftStore.nodeIdsWithDraft(planId)),
      chat: this.deps.chatService.chatView(plan, nodeId),
    };
  }

  /**
   * Discards the proposal `id`, which must be open or outdated (else `409 result_change_not_open`). The result stays, so
   * neither its lock nor a fixed plan matters.
   */
  async discard(planId: string, nodeId: string, id: string): Promise<DiscardResultChangeResponseDto> {
    const plan = await this.checkNode(planId, nodeId);
    await this.deps.chatService.appendLines({ planId, nodeId }, (loaded) => {
      const state = changeIn(loaded, nodeId, id)?.state;
      if (state !== "open" && state !== "outdated") throw new ResultChangeNotOpenError();
      return [{ t: "result_change_end", id, status: "discarded", at: isoNow(this.clock) }];
    });
    return { chat: this.deps.chatService.chatView(plan, nodeId) };
  }

  /** An unknown node is `404` also in a read-only plan, which the write job refuses first. */
  private async checkNode(planId: string, nodeId: string): Promise<LoadedPlan> {
    const { plan } = await this.deps.planRegistry.getLoaded(planId);
    if (!plan.nodes.some((node) => node.id === nodeId)) throw new NodeNotFoundError(planId, nodeId);
    return plan;
  }
}

/** The proposal `id` in the chat of the node with its state of now. */
function changeIn(plan: LoadedPlan, nodeId: string, id: string): ResultChangeDto | undefined {
  const entries = withResultChanges(plan, nodeId, projectChat(plan.chats.get(nodeId) ?? null).entries);
  return entries.flatMap((entry) => (entry.kind === "ai" && entry.resultChange !== null ? [entry.resultChange] : [])).find((change) => change.id === id);
}
