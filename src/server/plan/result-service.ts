import type { SaveResultRequestDto, SaveResultResponseDto } from "../../shared/api-schemas";
import { nonEmptyTextRule } from "../../shared/validation-rules";
import { isoNow, systemClock, type Clock } from "../clock";
import { newId } from "../ids";
import { NodeNotFoundError, ValidationFailedError } from "./plan-errors";
import type { PlanRegistry } from "./plan-registry";
import { buildTree } from "./tree-model";

// Results of a node (TechSpec 2.5 "Speichern", REQ-042): each save writes a new version file in one job of the plan's
// WriteQueue; earlier versions stay unchanged, and the latest version is the current result. The result lock
// (REQ-071), removing a saved AI draft (REQ-073) and the backflow note (REQ-046) follow with their tasks.

export class ResultService {
  private readonly clock: Clock;

  constructor(private readonly deps: { planRegistry: Pick<PlanRegistry, "writeResultVersion">; clock?: Clock }) {
    this.clock = deps.clock ?? systemClock;
  }

  /**
   * Saves `content` unchanged as a new version with `status` (REQ-042): `nonEmptyTextRule` first (`422`, nothing
   * written), then in the write job the node must exist (`404 node_not_found`). Answers with the new current result
   * and the whole new tree, so the window shows the status in the tree without a second request. The backflow note of
   * the node is empty: no child can be fixed after the version that is just being saved.
   */
  async saveResult(planId: string, nodeId: string, input: SaveResultRequestDto): Promise<SaveResultResponseDto> {
    const content = nonEmptyTextRule(input.content);
    if (!content.valid) throw new ValidationFailedError([{ field: "content", rule: content.rule }]);
    const version = { id: newId(), nodeId, status: input.status, content: content.value, createdAt: isoNow(this.clock) };
    const plan = await this.deps.planRegistry.writeResultVersion(planId, (loaded) => {
      if (!loaded.nodes.some((node) => node.id === nodeId)) throw new NodeNotFoundError(planId, nodeId);
      return version;
    });
    return {
      result: { versionId: version.id, status: version.status, content: version.content, savedAt: version.createdAt },
      backflow: [],
      tree: buildTree(plan),
    };
  }
}
