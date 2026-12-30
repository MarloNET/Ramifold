import { createHash } from "node:crypto";
import { CONTEXT_RULES } from "./context-rules";

// Context text of a node (TechSpec 2.8, REQ-031 to REQ-034): pure, deterministic, English and not localized; the
// planner's contents stay unchanged, attribute values are escaped. `context` does not import `plan` (TechSpec 4.1),
// so the caller passes the nodes with number and current result (`buildTree`, `latestResultVersion`).

/** A node of the plan with its computed number (null for the root) and its current result. */
export type ContextNode = {
  id: string;
  parentId: string | null;
  number: string | null;
  title: string;
  objective: string;
  result: { status: "concept" | "fixed"; content: string } | null;
};

/** The plan data the context is built from; chats are never part of it (REQ-034), so `chats` cannot be passed. */
export type ContextPlan = {
  title: string;
  /** All nodes in tree order. */
  nodes: readonly ContextNode[];
  chats?: never;
};

/**
 * The base text of the context for a message in node `nodeId` (without `<previous-conversation>`): ancestors from the
 * root down with title, objective and current result; siblings with title and objective only; the node itself; its
 * direct children with the fixed plan, else "not fixed yet" without content. null if the node is not in the plan.
 */
export function buildContext(plan: ContextPlan, nodeId: string): string | null {
  const byId = new Map(plan.nodes.map((node) => [node.id, node]));
  const node = byId.get(nodeId);
  if (node === undefined) return null;

  const ancestors: ContextNode[] = [];
  const parentOf = (child: ContextNode) => (child.parentId === null ? undefined : byId.get(child.parentId));
  for (let ancestor = parentOf(node); ancestor !== undefined; ancestor = parentOf(ancestor)) ancestors.unshift(ancestor);
  // Tree order keeps siblings and children in their order; deeper descendants are never included.
  const siblings = plan.nodes.filter((other) => node.parentId !== null && other.parentId === node.parentId && other.id !== node.id);
  const children = plan.nodes.filter((other) => other.parentId === node.id);

  return [
    '<ramifold-context version="1">',
    "<rules>",
    CONTEXT_RULES,
    "</rules>",
    `<plan title="${escapeAttribute(plan.title)}">`,
    ...ancestors.map((ancestor) => element("ancestor", ancestor, ownResult(ancestor))),
    ...siblings.map((sibling) => element("sibling", sibling, null)),
    element("current-node", node, ownResult(node)),
    ...children.map((child) => element("child", child, childResult(child))),
    "</plan>",
    "</ramifold-context>",
  ].join("\n");
}

/**
 * The context text of a run (TechSpec 2.8): the base text with the element `<previous-conversation>` (renderHistory)
 * as last element before `</ramifold-context>`; without history (empty string) the base text unchanged.
 */
export function contextWithHistory(baseText: string, history: string): string {
  if (history === "") return baseText;
  const closing = "\n</ramifold-context>";
  return `${baseText.slice(0, baseText.length - closing.length)}\n${history}${closing}`;
}

/** Fingerprint of the base text (context without `<previous-conversation>`): SHA-256 in hex (TechSpec 2.8). */
export function contextFingerprint(baseText: string): string {
  return createHash("sha256").update(baseText, "utf8").digest("hex");
}

/** Longer descriptions are shortened in the outline of the plan (#527). */
const OUTLINE_DESCRIPTION_CHARACTERS = 500;

/**
 * The outline of the whole plan for a request in node `nodeId` (#527): every node in the given tree order with number,
 * title, status and shortened description, the node itself with `current="true"`. It goes with the message, never into
 * the context text, so a change in another branch keeps the session. Its fingerprint is `contextFingerprint`.
 */
export function buildOutline(nodes: readonly ContextNode[], nodeId: string): string {
  return [
    "<plan-outline>",
    ...nodes.map((node) => {
      const current = node.id === nodeId ? ' current="true"' : "";
      const attributes = `number="${node.number ?? ""}" title="${escapeOutline(node.title)}" status="${statusOf(node)}"${current}`;
      return `<node ${attributes}>${escapeOutline(shortened(node.objective))}</node>`;
    }),
    "</plan-outline>",
  ].join("\n");
}

/** The message for stdin with the outline before the planner's text or the task. */
export function messageWithOutline(outline: string, text: string): string {
  return `${outline}\n\n${text}`;
}

/** The first 500 characters as the planner sees them: an emoji of several code points counts as one and stays whole. */
function shortened(description: string): string {
  let characters = 0;
  for (const { index } of new Intl.Segmenter().segment(description)) {
    if (characters === OUTLINE_DESCRIPTION_CHARACTERS) return `${description.slice(0, index)}… [shortened]`;
    characters += 1;
  }
  return description;
}

/** Also escapes `@`: Claude Code attaches the content of a file named as `@file` in a message. */
function escapeOutline(value: string): string {
  return escapeAttribute(value).replace(/@/g, "&#64;");
}

function element(name: string, node: ContextNode, result: string | null): string {
  const lines = [
    `<${name} number="${escapeAttribute(node.number ?? "")}" title="${escapeAttribute(node.title)}">`,
    `<objective>${node.objective}</objective>`,
  ];
  if (result !== null) lines.push(result);
  lines.push(`</${name}>`);
  return lines.join("\n");
}

/** Result of an ancestor or the node itself. */
function ownResult(node: ContextNode): string {
  return resultElement(statusOf(node), node.result?.content ?? "");
}

function statusOf(node: ContextNode): string {
  if (node.result === null) return "no result yet";
  return node.result.status === "fixed" ? "fixed plan" : "concept, not fixed yet";
}

/** Result of a direct child: only a fixed plan has content (REQ-033). */
function childResult(node: ContextNode): string {
  return node.result?.status === "fixed" ? resultElement("fixed plan", node.result.content) : resultElement("not fixed yet", "");
}

function resultElement(status: string, content: string): string {
  return `<result status="${status}">${content}</result>`;
}

function escapeAttribute(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
