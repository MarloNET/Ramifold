import { closeHistory, isHistoryTransaction } from "prosemirror-history";
import { Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from "prosemirror-state";
import { chatSchema, flatten, type NumberedNode, typedNumbers } from "./chat-draft";
import { halfWidth, isReferencePlace } from "./mark-references";

// The search behind a typed `#` (#536): which nodes match, whether the dropdown is open, and the transactions that
// turn the typed text into a link or keep it plain text.

/** `selected` is the id of a node, so the selection stays with it when the tree changes. */
export type ReferenceSearch = { from: number; query: string; selected: string | null };
type Action = { selected: string | null } | { close: true } | { search: true };

// A number, maybe followed by punctuation (`2.`, `1?`).
const NUMBERED = /^(\d+(?:\.\d+)*)([.,;:!?)"“”'*/…]*)$/;

/** The nodes that fit by number, then those that fit by title, each in tree order. */
export function nodeOptions<T extends NumberedNode>(query: string, nodes: readonly T[]): { options: T[]; preselected: boolean } {
  const numbered = nodes.filter((node) => node.number !== null);
  const byNumber = numbered.filter((node) => node.number!.startsWith(query) || `${node.number}.` === query);
  const lower = query.toLowerCase();
  const options = [...byNumber, ...numbered.filter((node) => !byNumber.includes(node) && node.title.toLowerCase().includes(lower))];
  // A number that only fits titles may mean something else, e.g. a GitHub issue.
  return { options, preselected: options.length > 0 && (byNumber.length > 0 || !NUMBERED.test(query.trimEnd())) };
}

/** The search that the text before the cursor asks for. */
function find(state: EditorState, nodes: readonly NumberedNode[]): ReferenceSearch | null {
  const { selection, doc } = state;
  if (!(selection instanceof TextSelection) || !selection.empty) return null;
  const { $from } = selection;
  // A link counts as one character, so positions stay.
  const before = halfWidth($from.parent.textBetween(0, $from.parentOffset, "", "\ufffc"));
  const hash = before.lastIndexOf("#");
  const query = before.slice(hash + 1).replace(/[\u3000\u00a0]/g, " ");
  if (hash < 0 || query.startsWith(" ") || query.includes("\ufffc")) return null;
  // The cursor is inside a number: its beginning can be that of another node.
  const after = halfWidth($from.parent.textBetween($from.parentOffset, $from.parent.content.size, "", "\ufffc"));
  const [written] = /^\d+(?:\.\d+)*/.exec(query + after) ?? [""];
  if (written.length > query.length) return null;
  const from = $from.start() + hash;
  if (doc.nodeAt(from)!.marks.some((mark) => mark.type === chatSchema.marks.noReference)) return null;
  const { text, positions } = flatten(doc, nodes);
  if (!isReferencePlace(text, positions.indexOf(from))) return null;

  const { options, preselected } = nodeOptions(query, nodes);
  // A text with a space that fits no node is normal writing.
  if (query.includes(" ") && options.length === 0) return null;
  // `#1?` is a written-out number, not a search.
  const [, number, punctuation] = NUMBERED.exec(query) ?? [];
  if (punctuation && nodes.some((node) => node.number === number) && options.every((node) => node.number === number)) return null;
  return { from, query, selected: preselected ? options[0]!.id : null };
}

const key = new PluginKey<ReferenceSearch | null>("referenceSearch");

export function referenceSearch(nodes: () => readonly NumberedNode[]): Plugin {
  return new Plugin<ReferenceSearch | null>({
    key,
    state: {
      init: () => null,
      apply(tr, old, _before, state) {
        const action = tr.getMeta(key) as Action | undefined;
        if (action && "selected" in action) return old && { ...old, selected: action.selected };
        if (action && "close" in action) return null;
        // Only typing and deleting open the dropdown, not moving the cursor, pasting, dropping or undoing.
        const typed =
          action !== undefined ||
          (tr.docChanged && !tr.getMeta("paste") && tr.getMeta("uiEvent") !== "drop" && !isHistoryTransaction(tr) && tr.getMeta("addToHistory") !== false);
        if (!typed && !old) return null;
        const found = find(state, nodes());
        if (!found) return null;
        const same = old !== null && tr.mapping.map(old.from) === found.from;
        if (!typed && !same) return null;
        // The selection stays as long as the query does and the node is still an option.
        const keep = same && old.query === found.query && nodeOptions(found.query, nodes()).options.some((node) => node.id === old.selected);
        return keep ? { ...found, selected: old.selected } : found;
      },
    },
  });
}

export function searchIn(state: EditorState): ReferenceSearch | null {
  return key.getState(state) ?? null;
}

const act = (state: EditorState, action: Action) => state.tr.setMeta(key, action);

export function moveSelection(state: EditorState, step: 1 | -1, options: readonly NumberedNode[]): Transaction {
  const index = options.findIndex((node) => node.id === searchIn(state)?.selected);
  const next = index < 0 && step < 0 ? -1 : (index + step) % options.length;
  return act(state, { selected: options.at(next)?.id ?? null });
}

export function closeSearch(state: EditorState): Transaction {
  return act(state, { close: true });
}

export function searchAgain(state: EditorState): Transaction {
  return act(state, { search: true });
}

/** Keeps the `#` at `from` plain text. Not an undo step, so undo never takes it back. */
function reject(tr: Transaction, from: number): Transaction {
  return tr.addMark(from, from + 1, chatSchema.marks.noReference.create()).setMeta("addToHistory", false);
}

export function rejectReference(state: EditorState): Transaction {
  const search = searchIn(state);
  const tr = closeSearch(state);
  return search ? reject(tr, search.from) : tr;
}

/**
 * Each link is an undo step of its own. The `#` is rejected before, so undo gives back text that stays text.
 * `links` must be in document order.
 */
function link(state: EditorState, links: { from: number; to: number; node: NumberedNode }[]): Transaction[] {
  if (links.length === 0) return [];
  const transactions = [links.reduce((tr, { from }) => reject(tr, from), closeSearch(state))];
  let next = state.apply(transactions[0]!);
  // From the end, so the positions before stay valid.
  for (const { from, to, node } of [...links].reverse()) {
    const reference = chatSchema.node("reference", { nodeId: node.id, number: node.number, title: node.title });
    const tr = closeHistory(closeSearch(next)).replaceWith(from, to, reference);
    transactions.push(tr);
    next = next.apply(tr);
  }
  // What is typed next does not belong to the step of the link.
  return [...transactions, closeHistory(next.tr)];
}

/** Turns the open search into a link to `node`; apply the transactions in order. */
export function pickNode(state: EditorState, node: NumberedNode): Transaction[] {
  const search = searchIn(state);
  if (!search) return [];
  const { from, query } = search;
  // Punctuation behind the written-out number stays.
  const [, number] = NUMBERED.exec(query) ?? [];
  const to = number === node.number ? from + 1 + number!.length : state.selection.from;
  return link(state, [{ from, to, node }]);
}

/** Turns the typed numbers, with `range` only those that overlap it, into links; apply the transactions in order. */
export function convertNumbers(state: EditorState, nodes: readonly NumberedNode[], range?: { from: number; to: number }): Transaction[] {
  return link(state, typedNumbers(state.doc, nodes, range));
}
