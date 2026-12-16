import type { TreeNodeDto } from "../../../shared/api-schemas";

// Progress counter "x of n fixed" (TechSpec 2.18 "Zählung", REQ-076): every node of the tree with the root, whatever is
// collapsed, and the nodes with a saved fixed plan. Suggestions, AI drafts and result edits are not in the tree.

export function countFixedNodes(nodes: readonly Pick<TreeNodeDto, "resultStatus">[]): { fixed: number; total: number } {
  return { fixed: nodes.filter((node) => node.resultStatus === "fixed").length, total: nodes.length };
}
