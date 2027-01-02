import type { QuestionDto } from "../../shared/api-schemas";
import type { ContextNode } from "./context-builder";
import type { HistoryMessage } from "./history-messages";
import { withReadableReferences } from "./node-references";

/**
 * Element `<previous-conversation>` of the context text (TechSpec 2.8). AI answers carry their status; attribute
 * values are escaped, contents stay unchanged except references of the planner, which name the nodes of today (#534).
 * The questions of an answer follow its text, because they are not in it (#558). Without messages the element is left out
 * (empty string).
 */
export function renderHistory(messages: readonly HistoryMessage[], nodes: readonly ContextNode[]): string {
  if (messages.length === 0) return "";
  const lines = messages.map((message) => {
    const at = message.at === null ? "" : ` at="${escapeAttribute(message.at)}"`;
    const status = message.from === "ai" ? ` status="${escapeAttribute(message.status)}"` : "";
    const text = message.from === "planner" ? withReadableReferences(message.text, message.references ?? [], nodes) : [message.text, renderQuestions(message.questions ?? [])].filter((part) => part !== "").join("\n");
    return `<message from="${message.from}"${at}${status}>${text}</message>`;
  });
  return ["<previous-conversation>", ...lines, "</previous-conversation>"].join("\n");
}

function renderQuestions(questions: readonly QuestionDto[]): string {
  if (questions.length === 0) return "";
  const lines = questions.flatMap(({ question, options }) => [
    `- ${question}`,
    ...options.map(({ label, description, recommended }) => `  - ${label}${recommended ? " (recommended)" : ""}: ${description}`),
  ]);
  return ["<questions>", ...lines, "</questions>"].join("\n");
}

function escapeAttribute(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
