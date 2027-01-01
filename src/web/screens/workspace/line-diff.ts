import { diffArrays, diffWordsWithSpace, type ChangeObject } from "diff";

// Before and after of a proposed change of the result (#547), pure: the lines of both texts in order, the changed words
// within a line marked, unchanged lines far from every change collapsed.

export type DiffLine = { kind: "same" | "added" | "removed"; parts: { text: string; changed: boolean }[] };
export type DiffBlock = { kind: "lines"; lines: DiffLine[] } | { kind: "collapsed"; lines: DiffLine[] };

/** Unchanged lines that stay visible before and after every change. */
const CONTEXT_LINES = 3;
/** The comparison blocks the window, so it gives up after this time: then all lines count as replaced. */
const TIMEOUT_MS = 1000;

export function lineDiff(before: string, after: string): { added: number; removed: number; blocks: DiffBlock[] } {
  const deadline = Date.now() + TIMEOUT_MS;
  const oldLines = linesOf(before);
  const newLines = linesOf(after);
  const lines: DiffLine[] = [];
  let removed: string[] = [];
  let added: string[] = [];
  const endChange = () => {
    for (const line of changedLines(removed, added, deadline)) lines.push(line);
    removed = [];
    added = [];
  };
  const replaced = [{ value: oldLines, removed: true, added: false }, { value: newLines, removed: false, added: true }];
  for (const part of diffArrays(oldLines, newLines, { timeout: TIMEOUT_MS }) ?? replaced) {
    if (part.removed) removed = removed.concat(part.value);
    else if (part.added) added = added.concat(part.value);
    else {
      endChange();
      for (const text of part.value) lines.push(plainLine("same", text));
    }
  }
  endChange();
  return {
    added: lines.filter((line) => line.kind === "added").length,
    removed: lines.filter((line) => line.kind === "removed").length,
    blocks: blocksOf(lines),
  };
}

/** The lines without their line breaks; a missing line break at the end makes no difference. */
function linesOf(text: string): string[] {
  return text === "" ? [] : text.replace(/\n$/, "").split("\n");
}

function plainLine(kind: DiffLine["kind"], text: string): DiffLine {
  return { kind, parts: [{ text, changed: false }] };
}

/** The lines of one change, first the removed ones. The n-th removed line is compared with the n-th added one. */
function changedLines(removed: string[], added: string[], deadline: number): DiffLine[] {
  const words = removed.slice(0, added.length).map((text, i) => {
    const parts = diffWordsWithSpace(text, added[i]!, { timeout: deadline - Date.now() });
    // Without a common word the lines have nothing to do with each other.
    return parts?.some((part) => !part.added && !part.removed && /[\p{L}\p{N}]/u.test(part.value)) ? parts : undefined;
  });
  const side = (kind: "added" | "removed", texts: string[]) =>
    texts.map((text, i): DiffLine => {
      const parts = words[i];
      return parts === undefined ? plainLine(kind, text) : { kind, parts: partsOf(parts, kind) };
    });
  return [...side("removed", removed), ...side("added", added)];
}

/** One side of a line: without the words of the other side, neighbours of the same kind joined. */
function partsOf(words: ChangeObject<string>[], kind: "added" | "removed"): DiffLine["parts"] {
  const parts: DiffLine["parts"] = [];
  for (const word of words) {
    if (kind === "added" ? word.removed : word.added) continue;
    const changed = word.added || word.removed;
    const last = parts.at(-1);
    if (last?.changed === changed) last.text += word.value;
    else parts.push({ text: word.value, changed });
  }
  return parts;
}

function blocksOf(lines: DiffLine[]): DiffBlock[] {
  const visible = new Set<number>();
  lines.forEach((line, i) => {
    if (line.kind === "same") return;
    for (let near = i - CONTEXT_LINES; near <= i + CONTEXT_LINES; near++) visible.add(near);
  });
  const blocks: DiffBlock[] = [];
  lines.forEach((line, i) => {
    const kind = visible.has(i) ? "lines" : "collapsed";
    const last = blocks.at(-1);
    if (last?.kind === kind) last.lines.push(line);
    else blocks.push({ kind, lines: [line] });
  });
  return blocks;
}
