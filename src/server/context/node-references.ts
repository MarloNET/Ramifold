import { createHash } from "node:crypto";
import { replaceReferences } from "../../shared/node-references";
import type { KnownReferences } from "../area/file-schemas";
import { escapeOutline, shortened, statusOf, type ContextNode } from "./context-builder";

// The element `<referenced-nodes>` of a message to the AI (#534): what a chat, suggestion or summary request tells the
// AI about the nodes the planner referred to in the chat, and what its session knows afterwards. Like the plan outline
// it goes with the message, never into the context text or the chat file, so a reference keeps the session. Pure.

/** A node the chat refers to, with the state of its latest sent reference. */
export type ChatReference = {
  nodeId: string;
  /** Different numbers in the markers of earlier sent messages, oldest first. */
  writtenNumbers: readonly string[];
  /** null: no result at that time; "missing": the version is gone. */
  result: { status: "concept" | "fixed"; content: string } | null | "missing";
  /** The message of this request refers to the node. */
  inMessage: boolean;
};

/**
 * Whether a node has another result today than at its reference (#537): status and content count, not the version, so
 * saving without a change is none. A version that is gone counts as changed, because nothing shows that it is the same.
 */
export function resultChanged(before: ChatReference["result"], today: ContextNode["result"]): boolean {
  if (before === "missing") return true;
  return before?.status !== today?.status || before?.content !== today?.content;
}

/** What the request tells the AI about one node. */
export type ToldReference = {
  nodeId: string;
  /** null: the node was deleted. */
  number: string | null;
  previously: readonly string[];
  /** null: no content in this request. */
  fingerprint: string | null;
};

/**
 * The element for a request in node `nodeId`, null if there is nothing to say. Content goes along if the message refers
 * to the node and the session does not know exactly this content, or if an earlier message did and the session knows
 * none. Older numbers and deleted nodes are named, so that the AI understands older messages. A node whose result has
 * changed since its latest reference is marked in every request, without the new result, unless the context text or
 * `<current-result>` has that anyway (#537, #546). `told` also has the nodes without an entry in the text, so that their
 * number is remembered.
 */
export function buildReferences(input: {
  references: readonly ChatReference[];
  nodes: readonly ContextNode[];
  nodeId: string;
  /** What the resumed or forked session knows; null for a new session. */
  known: KnownReferences | null;
}): { text: string | null; told: ToldReference[] } {
  const { references, nodes, nodeId, known } = input;
  const entries: string[] = [];
  const told: ToldReference[] = [];
  const previousNumbers = ({ nodeId: id, writtenNumbers }: ChatReference, number: string | null): readonly string[] => {
    const numbers = known === null ? writtenNumbers : known[id] === undefined ? [] : [known[id].number];
    return numbers.filter((written) => written !== number);
  };
  const attributeOf = (previously: readonly string[]) => (previously.length === 0 ? "" : ` previously="${previously.map((number) => `#${number}`).join(", ")}"`);

  for (const node of nodes) {
    const reference = references.find((candidate) => candidate.nodeId === node.id);
    if (reference === undefined) continue;
    const number = node.number ?? "";
    const previously = previousNumbers(reference, number);
    const content = contentOf(reference, nodes, nodeId, node);
    const fingerprint = content === null ? null : createHash("sha256").update(JSON.stringify(content), "utf8").digest("hex");
    const knownFingerprint = known?.[node.id]?.fingerprint;
    const sent = reference.inMessage ? knownFingerprint !== fingerprint : knownFingerprint === undefined;
    const changed = !resultInContext(nodes, nodeId, node) && resultChanged(reference.result, node.result);
    const attributes = `number="${number}" title="${escapeOutline(node.title)}"`;
    const marks = `${attributeOf(previously)}${changed ? ' changed-since-reference="true"' : ""}`;
    if (content !== null && sent) {
      entries.push(
        [
          `<node ${attributes} status="${content.status}"${marks}>`,
          ...(content.description === null ? [] : [`<description>${escapeOutline(content.description)}</description>`]),
          ...(content.result === null ? [] : [`<result>${escapeOutline(content.result)}</result>`]),
          "</node>",
        ].join("\n"),
      );
    } else if (marks !== "") {
      entries.push(`<node ${attributes}${marks}/>`);
    }
    told.push({ nodeId: node.id, number, previously, fingerprint: sent ? fingerprint : null });
  }
  for (const reference of references) {
    if (nodes.some((node) => node.id === reference.nodeId)) continue;
    const previously = previousNumbers(reference, null);
    if (previously.length === 0) continue;
    entries.push(`<node${attributeOf(previously)} status="deleted"/>`);
    told.push({ nodeId: reference.nodeId, number: null, previously, fingerprint: null });
  }
  return { text: entries.length === 0 ? null : ["<referenced-nodes>", ...entries, "</referenced-nodes>"].join("\n"), told };
}

/**
 * What an entry says about a node besides number and title; null if the AI gets it anyway: the node of the request
 * from the context text and `<current-result>` (#546), its ancestors from the context text, a direct child with a fixed
 * plan except a description shortened in the outline.
 */
function contentOf(reference: ChatReference, nodes: readonly ContextNode[], nodeId: string, node: ContextNode) {
  const description = shortened(node.objective) === node.objective ? null : node.objective;
  if (resultInContext(nodes, nodeId, node)) {
    const isChild = node.parentId === nodeId;
    return !isChild || description === null ? null : { status: statusOf(node.result), description, result: null };
  }
  if (reference.result === "missing") return { status: "result no longer available", description, result: null };
  return { status: statusOf(reference.result), description, result: reference.result?.content ?? null };
}

/**
 * Whether the AI gets the result of `node` of today without a reference: an ancestor's or a child's fixed plan in the
 * context text of `nodeId`, its own in `<current-result>` (#546).
 */
function resultInContext(nodes: readonly ContextNode[], nodeId: string, node: ContextNode): boolean {
  for (let own = nodes.find((candidate) => candidate.id === nodeId); own !== undefined; own = nodes.find((candidate) => candidate.id === own?.parentId)) {
    if (own.id === node.id) return true;
  }
  return node.parentId === nodeId && node.result?.status === "fixed";
}

/**
 * What the session knows after a chat run. A new number and new content count as known only after a complete answer; the
 * content sent with an answer that broke off is unknown, and after a compaction all content is. The number stays.
 */
export function knownReferencesAfterRun(run: {
  known: KnownReferences | null;
  told: readonly ToldReference[];
  complete: boolean;
  compacted: boolean;
}): KnownReferences {
  const after: KnownReferences = { ...run.known };
  for (const { nodeId, number, previously, fingerprint } of run.told) {
    const before = after[nodeId];
    if (run.complete) {
      if (number === null) delete after[nodeId];
      else after[nodeId] = { number, fingerprint: fingerprint ?? before?.fingerprint };
    } else {
      const lastNumber = before?.number ?? previously.at(-1) ?? number;
      if (lastNumber !== null) after[nodeId] = { number: lastNumber, fingerprint: fingerprint === null ? before?.fingerprint : undefined };
    }
  }
  return run.compacted ? withoutKnownContent(after) : after;
}

/** After a compaction the AI may have lost the content; the numbers stay. */
export function withoutKnownContent(known: KnownReferences): KnownReferences {
  return Object.fromEntries(Object.entries(known).map(([nodeId, { number }]) => [nodeId, { number }]));
}

/**
 * The planner's text as the AI reads it: a marker becomes `#<number of today> (<title>)`. `@` in a title is masked like
 * in the outline: Claude Code attaches the content of a file named as `@file` in a message.
 */
export function withReadableReferences(text: string, nodeIds: readonly string[], nodes: readonly ContextNode[]): string {
  return replaceReferences(text, nodeIds, (number, nodeId) => {
    const node = nodes.find((candidate) => candidate.id === nodeId);
    return node === undefined ? `#${number} (deleted node)` : `#${node.number} (${node.title.replace(/@/g, "&#64;")})`;
  });
}

/** The message with the referenced nodes before the planner's text or the task; outline and own result go before both. */
export function messageWithReferences(references: string | null, text: string): string {
  return references === null ? text : `${references}\n\n${text}`;
}
