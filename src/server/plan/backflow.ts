import type { BackflowDto, TreeNodeDto } from "../../shared/api-schemas";
import type { ResultVersionFile } from "../area/file-schemas";
import { latestResultVersion } from "./tree-model";

// Backflow note (TechSpec 2.5, REQ-046): computed from the points in time on every load, never stored.

/**
 * The direct children of `nodeId` in tree order that have a version with status `fixed` created after the latest
 * version of the node; empty without a version of the node. ISO strings (UTC, same length) compare as text; the same
 * point in time does not count as after. Grandchildren never count (only the direct parent shows the note).
 */
export function computeBackflow(
  tree: readonly TreeNodeDto[],
  results: ReadonlyMap<string, readonly ResultVersionFile[]>,
  nodeId: string,
): BackflowDto {
  const latest = latestResultVersion(results.get(nodeId) ?? []);
  if (latest === null) return [];
  return tree
    .filter((child) => child.parentId === nodeId)
    .filter((child) => (results.get(child.id) ?? []).some((v) => v.status === "fixed" && v.createdAt > latest.createdAt))
    .map((child) => ({ nodeId: child.id, number: child.number!, title: child.title }));
}
