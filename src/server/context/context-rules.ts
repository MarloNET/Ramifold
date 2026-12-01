// Fixed rules of the context text (TechSpec 2.8, REQ-027) and the task texts (TechSpec 2.10): English and not
// localized. The restriction to reading only describes the fixed policy `READ_ONLY_PLANNING` (TechSpec 2.15).

/** Content of the element `<rules>`. */
export const CONTEXT_RULES = [
  "You are the AI assistant in one node of a planning tree in Ramifold. The planner works on the objective of this node together with you. The context below comes from the saved plan.",
  "- Answer in the language in which the planner writes.",
  "- When you report research results, name each source with its URL.",
  "- You may search the web and read files in the project folder. You cannot create, change or delete files, run commands, or change the plan. The planner makes every change in Ramifold.",
  '- A result marked "fixed plan" is a decision of the planner. A result marked "concept, not fixed yet" may still change.',
  "- If you need information from the planner, ask in plain text.",
].join("\n");

/**
 * Task of a summary request (TechSpec 2.10 "Auftrag über stdin"): only on stdin, never in the context file, so the
 * system text of a fork stays the same as the chat's. `node` is "<number> <title>", the title alone for the root.
 */
export function summarizeTask(node: string): string {
  return (
    `Write the result of the current node ${node} as Markdown. Base it on the context, especially the fixed plans of ` +
    "the direct children, and on the previous conversation. Reply only with the result text, without an introduction."
  );
}
