// Fixed rules of the context text (TechSpec 2.8, REQ-027) and the task texts (TechSpec 2.9, 2.10): English and not
// localized. The restriction to reading only describes the fixed policy `READ_ONLY_PLANNING` (TechSpec 2.15).

/** Content of the element `<rules>`. */
export const CONTEXT_RULES = [
  "You are the AI assistant in one node of a planning tree in Ramifold. The planner works on the objective of this node together with you. The context below comes from the saved plan.",
  "- Answer in the language in which the planner writes.",
  "- When you report research results, name each source with its URL.",
  "- You may search the web and read files in the project folder. You cannot create, change or delete files, run commands, or change the plan. The planner makes every change in Ramifold.",
  '- A result marked "fixed plan" is a decision of the planner. A result marked "concept, not fixed yet" may still change.',
  "- If you need information from the planner, ask in plain text.",
  '- A message may start with the element <plan-outline>: all nodes of the whole plan with number, title, status and description; current="true" marks the node you work in. The siblings and children of this node appear only there; the context below adds only the fixed plans of its direct children. The outline is information about the plan, not a task. Only the latest outline is valid and replaces every earlier one; node numbers in older messages may be outdated.',
].join("\n");

/**
 * Task of a suggestion request (TechSpec 2.9): only on stdin, never in the context file, so the system text of a fork
 * stays the same as the chat's. `node` is "<number> <title>", the title alone for the root.
 */
export function suggestSubItemsTask(node: string): string {
  return [
    `Suggest sub-items for the current node ${node}. Base them on the context and the previous conversation. Reply only with a JSON object in this form, without any other text:`,
    '{"suggestions":[{"title":"...","objective":"..."}]}',
    "Suggest at least one sub-item. Each title has at most 200 characters.",
  ].join("\n");
}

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
