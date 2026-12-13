import type { NodeFile, ResultVersionFile } from "../area/file-schemas";
import { buildTree, latestResultVersion } from "./tree-model";

// Export Markdown of a plan (TechSpec 2.13 "Format", REQ-049): pure, `\n` line breaks, final line break. Nodes in
// tree order; heading `#` × min(depth + 1, 6), then number (root without) and title; the export time once below the
// title of the plan; "**Objective**" with the objective or "No objective."; "**Result: …**" with the content of the
// current result, without result no content block. ATX headings in objective and result outside fenced code blocks
// move down by depth + 1 levels, at most to level 6, so the outline follows the tree depth (AC-REQ-049-03); other text
// stays unchanged. Chats are never part of the export.

type ExportSource = { nodes: readonly NodeFile[]; results: ReadonlyMap<string, readonly ResultVersionFile[]> };

const MAX_LEVEL = 6;

const STATUS_TEXT = { concept: "Concept", fixed: "Fixed plan" } as const;

/** `exportedAt` is the export time in local time with its offset to UTC, e.g. `2026-11-24 10:42 (UTC+01:00)`. */
export function renderExport(plan: ExportSource, exportedAt: string): string {
  const blocks: string[] = [];
  for (const node of buildTree(plan)) {
    const file = plan.nodes.find((candidate) => candidate.id === node.id)!;
    const result = latestResultVersion(plan.results.get(node.id) ?? []);
    const shift = node.depth + 1;
    blocks.push(`${"#".repeat(Math.min(shift, MAX_LEVEL))} ${node.number === null ? "" : `${node.number} `}${node.title}`);
    if (node.parentId === null) {
      blocks.push(`Exported by Ramifold on ${exportedAt}. Each export overwrites this file.`);
    }
    blocks.push("**Objective**", file.objective.trim() === "" ? "No objective." : shiftHeadings(file.objective, shift));
    blocks.push(`**Result: ${result === null ? "No result yet" : STATUS_TEXT[result.status]}**`);
    if (result !== null) blocks.push(shiftHeadings(result.content, shift));
  }
  return `${blocks.join("\n\n")}\n`;
}

const ATX_HEADING = /^( {0,3})(#{1,6})(?=\s|$)/;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;

/** Moves ATX headings outside fenced code blocks down by `shift` levels (at most 6); trailing line breaks are dropped. */
function shiftHeadings(text: string, shift: number): string {
  let fence: string | null = null;
  return text
    .replace(/\n+$/, "")
    .split("\n")
    .map((line) => {
      const marker = FENCE.exec(line)?.[1];
      if (fence !== null) {
        if (marker !== undefined && marker[0] === fence[0] && marker.length >= fence.length && line.trim() === marker) fence = null;
        return line;
      }
      if (marker !== undefined) {
        fence = marker;
        return line;
      }
      return line.replace(ATX_HEADING, (_, indent: string, hashes: string) => indent + "#".repeat(Math.min(hashes.length + shift, MAX_LEVEL)));
    })
    .join("\n");
}
