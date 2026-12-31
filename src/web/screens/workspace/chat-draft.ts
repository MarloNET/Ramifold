import { Fragment, type Node, Schema } from "prosemirror-model";
import { referenceMarker } from "../../../shared/node-references";
import { findReferences, plainText } from "./mark-references";

// The draft of a chat message as a ProseMirror document (#536): one paragraph is one line, a reference is a node of
// its own. The mark `noReference` on a `#` keeps a rejected place plain text.

export type NumberedNode = { id: string; number: string | null; title: string };

export const chatSchema = new Schema({
  nodes: {
    doc: { content: "paragraph+" },
    // The rule is for lines the browser makes; without it those of only spaces get lost.
    paragraph: { content: "inline*", parseDOM: [{ tag: "p" }], toDOM: () => ["p", 0] },
    text: { group: "inline" },
    // `number` and `title` are those of the node when the link was made, for a node deleted since.
    reference: {
      group: "inline",
      inline: true,
      atom: true,
      selectable: true,
      attrs: { nodeId: {}, number: {}, title: {} },
      // Only for the clipboard: the text is for other programs, the attributes are for this field.
      toDOM: (reference) => {
        const { nodeId, number, title } = reference.attrs as { nodeId: string; number: string; title: string };
        return ["span", { "data-node-ref": nodeId, "data-number": number, "data-title": title }, `#${number} ${title}`];
      },
      parseDOM: [
        {
          tag: "span[data-node-ref]",
          getAttrs: ({ dataset }) => ({ nodeId: dataset.nodeRef, number: dataset.number ?? "", title: dataset.title ?? "" }),
        },
      ],
    },
  },
  marks: {
    noReference: { inclusive: false, parseDOM: [{ tag: "span[data-no-reference]" }], toDOM: () => ["span", { "data-no-reference": "" }, 0] },
  },
});

export function readDraft(draft: string): Node {
  return draft === "" ? chatSchema.node("doc", null, [chatSchema.node("paragraph")]) : chatSchema.nodeFromJSON(JSON.parse(draft));
}

export function writeDraft(doc: Node): string {
  // An empty field is `""`, so closing the window does not ask.
  return doc.eq(readDraft("")) ? "" : JSON.stringify(doc.toJSON());
}

export function isBlank(draft: string): boolean {
  const doc = readDraft(draft);
  return doc.textBetween(0, doc.content.size, "", "#").trim() === "";
}

/** Number and title as the tree has them now; those of the link if the node is deleted. */
function current(reference: Node, nodes: readonly NumberedNode[]): { number: string; title: string } {
  const { nodeId, number, title } = reference.attrs as { nodeId: string; number: string; title: string };
  const node = nodes.find((candidate) => candidate.id === nodeId);
  return { number: node?.number ?? number, title: node?.title ?? title };
}

/** The document as one text with `write` for each link, and the document position of every character outside one. */
export function flatten(doc: Node, nodes: readonly NumberedNode[], write = referenceMarker) {
  let text = "";
  const positions: (number | undefined)[] = [];
  const links: { start: number; marker: string; number: string; nodeId: string }[] = [];
  doc.forEach((line, lineStart, index) => {
    if (index > 0) {
      text += "\n";
      positions.push(undefined);
    }
    line.forEach((part, offset) => {
      if (part.isText) {
        for (let i = 0; i < part.text!.length; i++) positions.push(lineStart + 1 + offset + i);
        text += part.text;
        return;
      }
      // Markdown would read the link after `!` as an image, after `\` as text.
      if (/[!\\]$/.test(text)) {
        text += " ";
        positions.push(undefined);
      }
      const { number } = current(part, nodes);
      const nodeId = part.attrs.nodeId as string;
      const marker = write(number, nodeId);
      links.push({ start: text.length, marker, number, nodeId });
      for (let i = 0; i < marker.length; i++) positions.push(undefined);
      text += marker;
    });
  });
  return { text, positions, links };
}

/** The text to send and the ids of the referenced nodes, each once. A link in code, a typed Markdown link or HTML is sent as `#1`. */
export function toMessage(doc: Node, nodes: readonly NumberedNode[]): { text: string; references: string[] } {
  // Judged as `#1`: with the markers in it, Markdown would not read the typed link around one.
  const plain = flatten(doc, nodes, (number) => `#${number}`);
  const isText = plainText(plain.text);
  const linked = plain.links.map(({ start, marker }) => isText(start, start + marker.length));
  let index = 0;
  const { text, links } = flatten(doc, nodes, (number, nodeId) => (linked[index++] ? referenceMarker(number, nodeId) : `#${number}`));
  return { text, references: [...new Set(links.filter((_link, i) => linked[i]).map(({ nodeId }) => nodeId))] };
}

export function hasDeletedReference(doc: Node, nodes: readonly NumberedNode[]): boolean {
  let deleted = false;
  doc.descendants((part) => {
    if (part.type === chatSchema.nodes.reference && !nodes.some((node) => node.id === part.attrs.nodeId)) deleted = true;
  });
  return deleted;
}

/** The content for other programs: links as `#1 Title`. */
export function readableText(content: Fragment, nodes: readonly NumberedNode[]): string {
  return content.textBetween(0, content.size, "\n", (reference) => {
    const { number, title } = current(reference, nodes);
    return `#${number} ${title}`;
  });
}

function replaceReferences(content: Fragment, replace: (reference: Node) => Node[]): Fragment {
  const parts: Node[] = [];
  content.forEach((part) => {
    if (part.type === chatSchema.nodes.reference) parts.push(...replace(part));
    else parts.push(part.isText ? part : part.copy(replaceReferences(part.content, replace)));
  });
  return Fragment.fromArray(parts);
}

/** The content for the clipboard: links with number and title of today. */
export function copiedContent(content: Fragment, nodes: readonly NumberedNode[]): Fragment {
  return replaceReferences(content, (reference) => [reference.type.create({ ...reference.attrs, ...current(reference, nodes) })]);
}

/** Links to nodes that this plan does not have become text that stays text: here its number may be that of another node. */
export function pastedContent(content: Fragment, nodes: readonly NumberedNode[]): Fragment {
  return replaceReferences(content, (reference) => {
    if (nodes.some((node) => node.id === reference.attrs.nodeId && node.number !== null)) return [reference];
    // The title can contain a `#`, too.
    const parts = `#${reference.attrs.number} ${reference.attrs.title}`.split(/([#＃])/).filter((part) => part !== "");
    return parts.map((part) => chatSchema.text(part, /[#＃]/.test(part) ? [chatSchema.mark("noReference")] : []));
  });
}

/** Text from other programs, one paragraph per line. */
export function readText(text: string): Fragment {
  return Fragment.fromArray(text.split(/\r\n?|\n/).map((line) => chatSchema.node("paragraph", null, line === "" ? [] : [chatSchema.text(line)])));
}

/** The typed numbers that may become a link, as document positions; with `range` only those that overlap it. */
export function typedNumbers(
  doc: Node,
  nodes: readonly NumberedNode[],
  range: { from: number; to: number } = { from: 0, to: doc.content.size },
): { from: number; to: number; node: NumberedNode }[] {
  const { text, positions } = flatten(doc, nodes);
  return findReferences(text, nodes).flatMap(({ start, end, nodeId }) => {
    const from = positions[start];
    // Inside a link that Markdown does not read as one.
    if (from === undefined || doc.nodeAt(from)!.marks.some((mark) => mark.type === chatSchema.marks.noReference)) return [];
    const to = positions[end - 1]! + 1;
    return from < range.to && to > range.from ? [{ from, to, node: nodes.find((node) => node.id === nodeId)! }] : [];
  });
}
