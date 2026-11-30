import type { TreeNodeDto } from "../../shared/api-schemas";
import { titleRule } from "../../shared/validation-rules";
import { isoNow, systemClock, type Clock } from "../clock";
import { newId } from "../ids";
import { NodeNotFoundError, ValidationFailedError } from "./plan-errors";
import type { PlanRegistry } from "./plan-registry";
import { positionKeyBetween } from "./position-keys";
import { buildTree } from "./tree-model";

// Editing the tree (TechSpec 2.4 "Verhalten"): create and rename a node and change its objective. Moving and deleting
// follow with their tasks. Each change writes in one job of the plan's WriteQueue and answers with the whole new tree,
// so the window shows the numbers without a second request (REQ-008, REQ-053).

export class TreeEditService {
  private readonly clock: Clock;

  constructor(private readonly deps: { planRegistry: Pick<PlanRegistry, "writeNode">; clock?: Clock }) {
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
}
