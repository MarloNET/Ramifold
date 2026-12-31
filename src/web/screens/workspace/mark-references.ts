import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { referenceMarker } from "../../../shared/node-references";

// `#1` in the typed message becomes a reference (#534, #536), if the tree has a node with exactly this number.
// Code, links and HTML are found with the Markdown parser that also shows the chat.

// What may not stand before the `#`.
const PLACE = String.raw`(?<![\p{L}\p{N}_/&#!\\])#`;
const NUMBER = new RegExp(String.raw`${PLACE}(\d+(?:\.\d+)*)(?![\p{L}\p{N}_]|\.\d)`, "gu");
const NO_TEXT = new Set(["link", "linkReference", "image"]);

type MdNode = { type: string; children?: MdNode[]; position?: { start: { offset?: number }; end: { offset?: number } } };
const parser = unified().use(remarkParse).use(remarkGfm);

// `＃１` counts like `#1` (#536); every character is replaced by one, so positions stay.
export const halfWidth = (text: string) => text.replace(/[＃０-９．]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 0xfee0));

/** Whether the range is plain Markdown text, not code, a link or HTML. */
function plainText(markdown: string): (start: number, end: number) => boolean {
  const ranges: { start: number; end: number }[] = [];
  const visit = (node: MdNode) => {
    if (NO_TEXT.has(node.type)) return;
    // shortcut: the parser gives no position for text next to an address after an entity (`&amp;www.a.org #1`), it stays text; solve when someone needs it.
    if (node.type === "text") ranges.push({ start: node.position?.start.offset ?? 0, end: node.position?.end.offset ?? 0 });
    node.children?.forEach(visit);
  };
  visit(parser.parse(markdown));
  return (start, end) => ranges.some((range) => range.start <= start && end <= range.end);
}

/** The typed numbers that name a node. */
export function findReferences(text: string, nodes: readonly { id: string; number: string | null }[]): { start: number; end: number; nodeId: string }[] {
  const typed = halfWidth(text);
  const isText = plainText(typed);
  return [...typed.matchAll(NUMBER)].flatMap(({ 0: match, 1: number, index }) => {
    const node = nodes.find((candidate) => candidate.number === number);
    const end = index + match.length;
    return node !== undefined && isText(index, end) ? [{ start: index, end, nodeId: node.id }] : [];
  });
}

/** Whether the `#` at `offset` may begin a reference. */
export function isReferencePlace(text: string, offset: number): boolean {
  const typed = halfWidth(text);
  const place = new RegExp(PLACE, "uy");
  place.lastIndex = offset;
  // Parsed with `#x`: a lone `#` at the start of a line would be an empty heading without text.
  return place.test(typed) && plainText(`${typed.slice(0, offset)}#x${typed.slice(offset + 1)}`)(offset, offset + 2);
}

/** The starts of the markers that Markdown really reads as links. */
export function linkedMarkers(text: string): Set<number> {
  const starts = new Set<number>();
  const visit = (node: MdNode) => {
    if (node.type === "link" && node.position?.start.offset !== undefined) starts.add(node.position.start.offset);
    node.children?.forEach(visit);
  };
  visit(parser.parse(text));
  return starts;
}

/** The text to send, with a marker for each reference, and the ids of the referenced nodes, each once. */
export function markReferences(text: string, nodes: readonly { id: string; number: string | null }[]): { text: string; references: string[] } {
  const found = findReferences(text, nodes);
  // From the end, so the positions before stay valid.
  const marked = found.reduceRight(
    (rest, { start, end, nodeId }) => rest.slice(0, start) + referenceMarker(halfWidth(text.slice(start + 1, end)), nodeId) + rest.slice(end),
    text,
  );
  return { text: marked, references: [...new Set(found.map(({ nodeId }) => nodeId))] };
}
