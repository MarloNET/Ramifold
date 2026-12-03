import type { AcceptSuggestionsResponseDto, DeletionImpactDto, TreeNodeDto } from "../../shared/api-schemas";
import type { WriteCause } from "../../shared/codes";
import { titleRule } from "../../shared/validation-rules";
import { isoNow, systemClock, type Clock } from "../clock";
import { newId } from "../ids";
import type { NodeFile } from "../area/file-schemas";
import type { LoadedPlan } from "../area/plan-validator";
import {
  MoveNotPossibleError,
  NodeNotFoundError,
  RootNotDeletableError,
  SaveFailedError,
  ValidationFailedError,
} from "./plan-errors";
import type { AreaStore } from "../area/area-store";
import type { PlanRegistry } from "./plan-registry";
import type { AiDraftStore } from "./ai-draft-store";
import type { AiRequestCoordinator } from "./ai-request-coordinator";
import type { EditLockRegistry } from "./edit-lock-registry";
import type { SuggestionStore } from "./suggestion-store";
import { positionKeyBetween, positionKeysBetween } from "./position-keys";
import { buildTree, buildTreeDto, latestResultVersion } from "./tree-model";

// Editing the tree (TechSpec 2.4 "Verhalten"): create and rename a node, change its objective, move it among its
// siblings and delete it with its subtree. Each change writes in one job of the plan's WriteQueue and answers with the
// whole new tree, so the window shows the numbers without a second request (REQ-008, REQ-053).

export class TreeEditService {
  private readonly clock: Clock;

  constructor(
    private readonly deps: {
      planRegistry: Pick<PlanRegistry, "getLoaded" | "writeNode" | "writeNodes" | "deleteNodes">;
      aiDraftStore: Pick<AiDraftStore, "nodeIdsWithDraft" | "discardNodes">;
      suggestionStore: Pick<SuggestionStore, "discardNodes">;
      editLockRegistry: Pick<EditLockRegistry, "discardNodes">;
      aiRequestCoordinator: Pick<AiRequestCoordinator, "endForDeletion">;
      areaStore: Pick<AreaStore, "deleteSessionEntries">;
      clock?: Clock;
    },
  ) {
    this.clock = deps.clock ?? systemClock;
  }

  /**
   * Creates a node as the last child of `parentId` (REQ-011): `titleRule` first (`422`, nothing written), then in the
   * write job the parent must exist (`404 node_not_found`) and the node gets a key after the last sibling. A new node
   * has no result version (status open) and no chat file (empty chat).
   */
  async addChild(
    planId: string,
    input: { parentId: string; title: string; objective: string },
  ): Promise<{ nodeId: string; tree: TreeNodeDto[] }> {
    const title = titleRule(input.title);
    if (!title.valid) throw new ValidationFailedError([{ field: "title", rule: title.rule }]);
    const now = isoNow(this.clock);
    const nodeId = newId();
    const plan = await this.deps.planRegistry.writeNode(planId, input.parentId, (loaded) => {
      if (!loaded.nodes.some((node) => node.id === input.parentId)) throw new NodeNotFoundError(planId, input.parentId);
      return {
        id: nodeId,
        parentId: input.parentId,
        position: positionKeyBetween(lastChildPosition(loaded, input.parentId), null),
        title: title.value,
        objective: input.objective,
        createdAt: now,
        updatedAt: now,
      };
    });
    return { nodeId, tree: buildTreeDto(plan, this.deps.aiDraftStore.nodeIdsWithDraft(planId)) };
  }

  /**
   * Creates several nodes as the last children of `parentId` in the order given (TechSpec 2.9 "Übernehmen", REQ-038,
   * REQ-039), in one write job with keys after the last child (`generateNKeysBetween`). The titles are already checked
   * and trimmed (`titleRule`). Inside the job the parent must exist (`404 node_not_found`), then `check` runs on the
   * loaded plan, so that its result cannot change before the nodes are written; an error of either writes nothing. A
   * failed write after k nodes keeps these k nodes (a valid tree) and is `500 save_failed` with `createdCount: k`.
   */
  async addChildren(
    planId: string,
    parentId: string,
    children: readonly { title: string; objective: string }[],
    check: (plan: LoadedPlan) => void = () => undefined,
  ): Promise<Pick<AcceptSuggestionsResponseDto, "created" | "tree">> {
    const now = isoNow(this.clock);
    const nodeIds = children.map(() => newId());
    try {
      const plan = await this.deps.planRegistry.writeNodes(planId, parentId, (loaded) => {
        if (!loaded.nodes.some((node) => node.id === parentId)) throw new NodeNotFoundError(planId, parentId);
        check(loaded);
        const keys = positionKeysBetween(lastChildPosition(loaded, parentId), null, children.length);
        return children.map((child, i) => ({
          id: nodeIds[i]!,
          parentId,
          position: keys[i]!,
          title: child.title,
          objective: child.objective,
          createdAt: now,
          updatedAt: now,
        }));
      });
      const tree = buildTreeDto(plan, this.deps.aiDraftStore.nodeIdsWithDraft(planId));
      const byId = new Map(tree.map((node) => [node.id, node]));
      return { created: nodeIds.map((nodeId) => ({ nodeId, number: byId.get(nodeId)!.number, title: byId.get(nodeId)!.title })), tree };
    } catch (error) {
      // The registry converts a failed write to SaveFailedError; only `createdCount` is added here (TechSpec 2.14, N-22).
      if (!(error instanceof SaveFailedError)) throw error;
      // The registry keeps each written node in the loaded plan at once.
      const { plan } = await this.deps.planRegistry.getLoaded(planId);
      const createdCount = nodeIds.filter((id) => plan.nodes.some((node) => node.id === id)).length;
      throw new SaveFailedError(error.details!.cause as WriteCause, { createdCount });
    }
  }

  /**
   * Renames a node (REQ-012): `titleRule` first (`422`, nothing written), then in the write job the node must exist
   * (`404 node_not_found`). Only its node file changes (trimmed title, new `updatedAt`); position, objective and unknown
   * fields stay, so number, chat and result are unchanged (AC-REQ-012-01).
   */
  async rename(planId: string, nodeId: string, input: { title: string }): Promise<{ tree: TreeNodeDto[] }> {
    const title = titleRule(input.title);
    if (!title.valid) throw new ValidationFailedError([{ field: "title", rule: title.rule }]);
    const now = isoNow(this.clock);
    const plan = await this.deps.planRegistry.writeNode(planId, nodeId, (loaded) => {
      const node = loaded.nodes.find((existing) => existing.id === nodeId);
      if (node === undefined) throw new NodeNotFoundError(planId, nodeId);
      return { ...node, title: title.value, updatedAt: now };
    });
    return { tree: buildTreeDto(plan, this.deps.aiDraftStore.nodeIdsWithDraft(planId)) };
  }

  /**
   * Changes the objective of a node (REQ-013): in the write job the node must exist (`404 node_not_found`). Only its
   * node file changes (objective unchanged and without a length limit, may be empty; new `updatedAt`); there is no
   * result version (AC-REQ-013-02), so number, chat and result are unchanged.
   */
  async changeObjective(planId: string, nodeId: string, input: { objective: string }): Promise<{ tree: TreeNodeDto[] }> {
    const now = isoNow(this.clock);
    const plan = await this.deps.planRegistry.writeNode(planId, nodeId, (loaded) => {
      const node = loaded.nodes.find((existing) => existing.id === nodeId);
      if (node === undefined) throw new NodeNotFoundError(planId, nodeId);
      return { ...node, objective: input.objective, updatedAt: now };
    });
    return { tree: buildTreeDto(plan, this.deps.aiDraftStore.nodeIdsWithDraft(planId)) };
  }

  /**
   * Moves a node one place up or down among the children of its parent (REQ-014); the parent never changes
   * (AC-REQ-014-02). The siblings are read inside the write job: the root, the first child up and the last child down
   * are `409 move_not_possible`, an unknown node `404 node_not_found`. Normally only the moved node gets a new key
   * between its new neighbours; if these two have the same key (parallel work, TS-R-06) there is no key between them,
   * and all siblings get new keys in the new order, written in the same job. Answers with the 1-based new position.
   */
  async moveSibling(
    planId: string,
    nodeId: string,
    direction: "up" | "down",
  ): Promise<{ tree: TreeNodeDto[]; position: number }> {
    let position = 0;
    const plan = await this.deps.planRegistry.writeNodes(planId, nodeId, (loaded) => {
      const moved = loaded.nodes.find((node) => node.id === nodeId);
      if (moved === undefined) throw new NodeNotFoundError(planId, nodeId);
      if (moved.parentId === null) throw new MoveNotPossibleError(planId, nodeId);
      const byId = new Map(loaded.nodes.map((node) => [node.id, node]));
      // Siblings in the order of TreeModel, (position, id).
      const siblings = buildTree(loaded)
        .filter((node) => node.parentId === moved.parentId)
        .map((node) => byId.get(node.id) as NodeFile);
      const index = siblings.indexOf(moved);
      const target = direction === "up" ? index - 1 : index + 1;
      if (target < 0 || target >= siblings.length) throw new MoveNotPossibleError(planId, nodeId);
      position = target + 1;
      const [before, after] =
        direction === "up"
          ? [siblings[index - 2]?.position ?? null, siblings[index - 1]!.position]
          : [siblings[index + 1]!.position, siblings[index + 2]?.position ?? null];
      if (before !== after) return [{ ...moved, position: positionKeyBetween(before, after) }];
      const reordered = siblings.filter((node) => node !== moved);
      reordered.splice(target, 0, moved);
      const keys = positionKeysBetween(null, null, reordered.length);
      return reordered.map((node, i) => ({ ...node, position: keys[i]! }));
    });
    return { tree: buildTreeDto(plan, this.deps.aiDraftStore.nodeIdsWithDraft(planId)), position };
  }

  /**
   * Consequences of deleting a node (TechSpec 2.4 "Löschfolgen", REQ-015): the node and all its descendants, their
   * chats with at least one message (question or answer), and their nodes whose current result is `fixed`. Only
   * reads; an unknown node is `404 node_not_found`.
   */
  async deletionImpact(planId: string, nodeId: string): Promise<DeletionImpactDto> {
    const { plan } = await this.deps.planRegistry.getLoaded(planId);
    if (!plan.nodes.some((node) => node.id === nodeId)) throw new NodeNotFoundError(planId, nodeId);
    const subtree = subtreeLeavesFirst(plan, nodeId);
    return {
      nodeCount: subtree.length,
      chatCount: subtree.filter((id) => plan.chats.get(id)?.events.some((e) => e.t === "planner_message" || e.t === "ai_start")).length,
      fixedPlanCount: subtree.filter((id) => latestResultVersion(plan.results.get(id) ?? [])?.status === "fixed").length,
    };
  }

  /**
   * Deletes a node with its subtree (TechSpec 2.4 "Löschen", 2.14, REQ-015): in the write job the node must exist
   * (`404 node_not_found`) and must not be the root (`409 root_not_deletable`); then the files go from the leaves,
   * per node chats, results and node file, and the folders are synced. A failed file operation is `500 save_failed`
   * with its cause; the nodes deleted before stay deleted, so the tree stays valid. Answers with the parent, which the
   * window selects, and the whole new tree.
   *
   * An AI request running for a node of the subtree is ended first with `reason: "node_deleted"`; its end waits for the
   * deletion, so its answer is written to no node and no chat file (AC-REQ-015-05). Once it has ended, the runtime data
   * of every deleted node is dropped, also after a failure midway: AI draft, open suggestions, locks and the session
   * entries of its chats in `local/sessions.json` (DER-28-06). Dropping session entries is best effort (TechSpec 2.14:
   * a failed write of `sessions.json` is not reported); an entry left behind belongs to no chat.
   */
  async deleteSubtree(planId: string, nodeId: string): Promise<{ parentId: string; tree: TreeNodeDto[] }> {
    const runtime = await this.deps.planRegistry.getLoaded(planId);
    const target = runtime.plan.nodes.find((node) => node.id === nodeId);
    // Only a deletion that can start ends the request: not for an unknown node, the root or a read-only plan.
    const affected =
      runtime.state === "writable" && target !== undefined && target.parentId !== null
        ? new Set(subtreeLeavesFirst(runtime.plan, nodeId))
        : new Set<string>();
    let filesDeleted!: () => void;
    const deleted = new Promise<void>((resolve) => (filesDeleted = resolve));
    const requestEnded = this.deps.aiRequestCoordinator.endForDeletion(planId, affected, deleted);
    const deletedNodes: string[] = [];
    const deletedChats: string[] = [];
    let parentId = "";
    let plan: LoadedPlan;
    try {
      plan = await this.deps.planRegistry.deleteNodes(
        planId,
        nodeId,
        (loaded) => {
          const node = loaded.nodes.find((existing) => existing.id === nodeId);
          if (node === undefined) throw new NodeNotFoundError(planId, nodeId);
          if (node.parentId === null) throw new RootNotDeletableError(planId, nodeId);
          parentId = node.parentId;
          return subtreeLeavesFirst(loaded, nodeId);
        },
        (deletedId, chatIds) => {
          deletedNodes.push(deletedId);
          deletedChats.push(...chatIds);
        },
      );
    } finally {
      filesDeleted();
      await requestEnded;
      await this.discardRuntimeData(planId, deletedNodes, deletedChats);
    }
    return { parentId, tree: buildTreeDto(plan, this.deps.aiDraftStore.nodeIdsWithDraft(planId)) };
  }

  /** TechSpec 2.4 "Löschen" (3): runtime data of deleted nodes; data of other nodes stays unchanged. */
  private async discardRuntimeData(planId: string, nodeIds: readonly string[], chatIds: readonly string[]): Promise<void> {
    if (nodeIds.length === 0) return;
    this.deps.aiDraftStore.discardNodes(planId, nodeIds);
    this.deps.suggestionStore.discardNodes(planId, nodeIds);
    this.deps.editLockRegistry.discardNodes(planId, nodeIds);
    if (chatIds.length > 0) await this.deps.areaStore.deleteSessionEntries(chatIds).catch(() => undefined);
  }
}

/** The key of the last child of `parentId`, null without children. With equal keys (parallel work) it is the same key. */
function lastChildPosition(plan: LoadedPlan, parentId: string): string | null {
  let lastPosition: string | null = null;
  for (const node of plan.nodes) {
    if (node.parentId === parentId && (lastPosition === null || node.position > lastPosition)) lastPosition = node.position;
  }
  return lastPosition;
}

/**
 * The node and all its descendants in post-order, siblings in tree order: every node comes after all of its
 * descendants (leaves first).
 */
function subtreeLeavesFirst(plan: LoadedPlan, nodeId: string): string[] {
  const children = new Map<string, string[]>();
  for (const node of buildTree(plan)) {
    if (node.parentId !== null) children.set(node.parentId, [...(children.get(node.parentId) ?? []), node.id]);
  }
  const ordered: string[] = [];
  const visit = (id: string) => {
    for (const child of children.get(id) ?? []) visit(child);
    ordered.push(id);
  };
  visit(nodeId);
  return ordered;
}
