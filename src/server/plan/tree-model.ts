import type { TreeNodeDto } from "../../shared/api-schemas";
import type { NodeFile, ResultVersionFile } from "../area/file-schemas";

// Pure tree functions (TechSpec 2.4 "Baumregeln", ADR-005): numbers are never stored but computed from the position.
// Children are sorted by (position, id) in byte order; the id decides for equal position keys (parallel work).

type TreeSource = { nodes: readonly NodeFile[]; results: ReadonlyMap<string, readonly ResultVersionFile[]> };
export type TreeNode = Omit<TreeNodeDto, "hasAiDraft">;

/** Node of a write action in the currently loaded tree; absent nodes have no report subject. */
export function nodeRefOf(plan: TreeSource, nodeId: string): { nodeId: string; nodeNumber: string | null } | null {
  const node = buildTree(plan).find((candidate) => candidate.id === nodeId);
  return node === undefined ? null : { nodeId, nodeNumber: node.number };
}

/** The internal tree without instance-local AI draft state. */
export function buildTree(plan: TreeSource): TreeNode[] {
  const children = new Map<string | null, NodeFile[]>();
  for (const node of plan.nodes) children.set(node.parentId, [...(children.get(node.parentId) ?? []), node]);
  for (const siblings of children.values()) siblings.sort(compareSiblings);

  const tree: TreeNode[] = [];
  const visit = (node: NodeFile, depth: number, number: string | null): number => {
    const own = children.get(node.id) ?? [];
    const dto: TreeNode = {
      id: node.id,
      parentId: node.parentId,
      depth,
      number,
      title: node.title,
      resultStatus: resultStatus(plan.results.get(node.id) ?? []),
      childCount: own.length,
      descendantCount: 0,
    };
    tree.push(dto);
    own.forEach((child, index) => {
      const childNumber = number === null ? `${index + 1}` : `${number}.${index + 1}`;
      dto.descendantCount += 1 + visit(child, depth + 1, childNumber);
    });
    return dto.descendantCount;
  };
  for (const root of children.get(null) ?? []) visit(root, 0, null);
  return tree;
}

/** The response tree includes draft state from the running instance. */
export function buildTreeDto(plan: TreeSource, aiDraftNodeIds: ReadonlySet<string>): TreeNodeDto[] {
  return buildTree(plan).map((node) => ({ ...node, hasAiDraft: aiDraftNodeIds.has(node.id) }));
}

/** `open` without a version, else the status of the latest version by (createdAt, id). */
export function resultStatus(versions: readonly ResultVersionFile[]): TreeNodeDto["resultStatus"] {
  return latestResultVersion(versions)?.status ?? "open";
}

/** The current result: the latest version by (createdAt, id); null without a version. */
export function latestResultVersion(versions: readonly ResultVersionFile[]): ResultVersionFile | null {
  let latest: ResultVersionFile | null = null;
  for (const version of versions) {
    if (latest === null || compareBytes(version.createdAt, latest.createdAt) > 0) latest = version;
    else if (version.createdAt === latest.createdAt && compareBytes(version.id, latest.id) > 0) latest = version;
  }
  return latest;
}

function compareSiblings(a: NodeFile, b: NodeFile): number {
  return compareBytes(a.position, b.position) || compareBytes(a.id, b.id);
}

/** Byte order; positions and ids contain only ASCII, so code unit order is byte order. */
function compareBytes(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
