import type { TreeNodeDto } from "../../shared/api-schemas";
import { titleRule } from "../../shared/validation-rules";
import { isoNow, systemClock, type Clock } from "../clock";
import { newId } from "../ids";
import type { NodeFile } from "../area/file-schemas";
import { MoveNotPossibleError, NodeNotFoundError, ValidationFailedError } from "./plan-errors";
import type { PlanRegistry } from "./plan-registry";
import { positionKeyBetween, positionKeysBetween } from "./position-keys";
import { buildTree } from "./tree-model";

// Editing the tree (TechSpec 2.4 "Verhalten"): create and rename a node, change its objective and move it among its
// siblings. Deleting follows with its task. Each change writes in one job of the plan's WriteQueue and answers with the
// whole new tree, so the window shows the numbers without a second request (REQ-008, REQ-053).

export class TreeEditService {
  private readonly clock: Clock;

  constructor(private readonly deps: { planRegistry: Pick<PlanRegistry, "writeNode" | "writeNodes">; clock?: Clock }) {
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
    const plan = await this.deps.planRegistry.writeNode(planId, (loaded) => {
      if (!loaded.nodes.some((node) => node.id === input.parentId)) throw new NodeNotFoundError(planId, input.parentId);
      // The last child has the greatest key; with equal keys (parallel work) the key is the same for all of them.
      let lastPosition: string | null = null;
      for (const node of loaded.nodes) {
        if (node.parentId === input.parentId && (lastPosition === null || node.position > lastPosition)) lastPosition = node.position;
      }
      return {
        id: nodeId,
        parentId: input.parentId,
        position: positionKeyBetween(lastPosition, null),
        title: title.value,
        objective: input.objective,
        createdAt: now,
        updatedAt: now,
      };
    });
    return { nodeId, tree: buildTree(plan) };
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
    const plan = await this.deps.planRegistry.writeNode(planId, (loaded) => {
      const node = loaded.nodes.find((existing) => existing.id === nodeId);
      if (node === undefined) throw new NodeNotFoundError(planId, nodeId);
      return { ...node, title: title.value, updatedAt: now };
    });
    return { tree: buildTree(plan) };
  }

  /**
   * Changes the objective of a node (REQ-013): in the write job the node must exist (`404 node_not_found`). Only its
   * node file changes (objective unchanged and without a length limit, may be empty; new `updatedAt`); there is no
   * result version (AC-REQ-013-02), so number, chat and result are unchanged.
   */
  async changeObjective(planId: string, nodeId: string, input: { objective: string }): Promise<{ tree: TreeNodeDto[] }> {
    const now = isoNow(this.clock);
    const plan = await this.deps.planRegistry.writeNode(planId, (loaded) => {
      const node = loaded.nodes.find((existing) => existing.id === nodeId);
      if (node === undefined) throw new NodeNotFoundError(planId, nodeId);
      return { ...node, objective: input.objective, updatedAt: now };
    });
    return { tree: buildTree(plan) };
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
    const plan = await this.deps.planRegistry.writeNodes(planId, (loaded) => {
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
    return { tree: buildTree(plan), position };
  }
}
