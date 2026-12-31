import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { referenceMarker } from "../../../shared/node-references";

// `#1` in the typed message becomes a reference when sending (#534), if the tree has a node with exactly this number.
// Code, links and HTML are found with the Markdown parser that also shows the chat.

const NUMBER = /(?<![\p{L}\p{N}_/&#!\\])#(\d+(?:\.\d+)*)(?![\p{L}\p{N}_]|\.\d)/gu;
const NO_TEXT = new Set(["link", "linkReference", "image"]);

type MdNode = { type: string; children?: MdNode[]; position?: { start: { offset?: number }; end: { offset?: number } } };
const parser = unified().use(remarkParse).use(remarkGfm);

/** The text to send, with a marker for each reference, and the ids of the referenced nodes, each once. */
export function markReferences(text: string, nodes: readonly { id: string; number: string | null }[]): { text: string; references: string[] } {
  const ranges: { start: number; end: number }[] = [];
  const visit = (node: MdNode) => {
    if (NO_TEXT.has(node.type)) return;
    // shortcut: the parser gives no position for text next to an address after an entity (`&amp;www.a.org #1`), it stays text; solve when someone needs it.
    if (node.type === "text") ranges.push({ start: node.position?.start.offset ?? 0, end: node.position?.end.offset ?? 0 });
    node.children?.forEach(visit);
  };
  visit(parser.parse(text));
  const references = new Set<string>();
  const marked = text.replace(NUMBER, (typed, number: string, offset: number) => {
    const node = nodes.find((candidate) => candidate.number === number);
    if (node === undefined || !ranges.some(({ start, end }) => start <= offset && offset + typed.length <= end)) return typed;
    references.add(node.id);
    return referenceMarker(number, node.id);
  });
  return { text: marked, references: [...references] };
}
