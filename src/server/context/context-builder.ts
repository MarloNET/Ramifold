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
 * root down with title, objective and current result; the node itself with title and objective, since its result goes
 * with the message (`buildCurrentResult`, #546); its direct children with a fixed plan with title and plan. Siblings and
 * all other children are only in the outline (#527). null if the node is not in the plan.
 */
export function buildContext(plan: ContextPlan, nodeId: string): string | null {
  const byId = new Map(plan.nodes.map((node) => [node.id, node]));
  const node = byId.get(nodeId);
  if (node === undefined) return null;

  const ancestors: ContextNode[] = [];
  const parentOf = (child: ContextNode) => (child.parentId === null ? undefined : byId.get(child.parentId));
  for (let ancestor = parentOf(node); ancestor !== undefined; ancestor = parentOf(ancestor)) ancestors.unshift(ancestor);
  // Tree order keeps the children in their order; deeper descendants are never included.
  const fixedChildren = plan.nodes.filter((other) => other.parentId === node.id && other.result?.status === "fixed");

  return [
    '<ramifold-context version="1">',
    "<rules>",
    CONTEXT_RULES,
    "</rules>",
    `<plan title="${escapeAttribute(plan.title)}">`,
    ...ancestors.map((ancestor) => element("ancestor", ancestor)),
    element("current-node", node),
    ...fixedChildren.map((child) => element("child", child)),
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
      const attributes = `number="${node.number ?? ""}" title="${escapeOutline(node.title)}" status="${statusOf(node.result)}"${current}`;
      return `<node ${attributes}>${escapeOutline(shortened(node.objective))}</node>`;
    }),
    "</plan-outline>",
  ].join("\n");
}

/**
 * The message for stdin: the parts that go with the request in this fixed order, each null if it does not, then the
 * planner's text or the task. `references`: the text of `buildReferences` (#534).
 */
export function buildMessage(parts: { outline: string | null; result: string | null; references: string | null }, text: string): string {
  return [parts.outline, parts.result, parts.references, text].filter((part) => part !== null).join("\n\n");
}

/**
 * The own result of node `nodeId` as a part of the message (#546). The content stays unchanged except `@` (see
 * `escapeOutline`), so that the AI reads the Markdown as written. It never goes into the context text, so a saved
 * result keeps the session. Its fingerprint is `contextFingerprint`, so status and content count.
 */
export function buildCurrentResult(nodes: readonly ContextNode[], nodeId: string): string {
  const result = nodes.find((node) => node.id === nodeId)?.result ?? null;
  const content = (result?.content ?? "").replace(/@/g, "&#64;");
  return `<current-result status="${statusOf(result)}">${content}</current-result>`;
}

/** The first 500 characters as the planner sees them: an emoji of several code points counts as one and stays whole. */
export function shortened(description: string): string {
  let characters = 0;
  for (const { index } of new Intl.Segmenter().segment(description)) {
    if (characters === OUTLINE_DESCRIPTION_CHARACTERS) return `${description.slice(0, index)}… [shortened]`;
    characters += 1;
  }
  return description;
}

/** Also escapes `@`: Claude Code attaches the content of a file named as `@file` in a message. */
export function escapeOutline(value: string): string {
  return escapeAttribute(value).replace(/@/g, "&#64;");
}

function element(name: "ancestor" | "current-node" | "child", node: ContextNode): string {
  return [
    `<${name} number="${escapeAttribute(node.number ?? "")}" title="${escapeAttribute(node.title)}">`,
    ...(name === "child" ? [] : [`<objective>${node.objective}</objective>`]),
    ...(name === "current-node" ? [] : [`<result status="${statusOf(node.result)}">${node.result?.content ?? ""}</result>`]),
    `</${name}>`,
  ].join("\n");
}

export function statusOf(result: ContextNode["result"]): string {
  if (result === null) return "no result yet";
  return result.status === "fixed" ? "fixed plan" : "concept, not fixed yet";
}

function escapeAttribute(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
