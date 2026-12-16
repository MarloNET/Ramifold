import type { ChatEntryDto, ResultDto } from "../../shared/api-schemas";
import type { ResultEdit } from "./input-store";

// Pure rules of "Use in result" (TechSpec 2.17 "Übernehmbar", "Textregeln"; REQ-075 rules 2 and 3, AL-15).

/** A complete AI answer of the projection; it always has an id and a time. */
export type AdoptableAnswer = Extract<ChatEntryDto, { kind: "ai" }> & { id: string; at: string };

/**
 * Whether "Use in result" stands at the entry: a complete AI answer with text that this window does not mark "not
 * saved" (MSG-012). Messages of the planner and incomplete, aborted or running answers have none (AC-REQ-075-06).
 */
export function isAdoptableAnswer(entry: ChatEntryDto, notSavedHere: boolean): entry is AdoptableAnswer {
  return (
    entry.kind === "ai" &&
    entry.status === "complete" &&
    entry.text.trim() !== "" &&
    !notSavedHere &&
    entry.id !== null &&
    entry.at !== null
  );
}

/**
 * The text the answer is added to: the own result edit unless it started from an AI draft or an AI draft was discarded
 * for the adoption; otherwise the saved result (the text of an AI draft is never the start text, REQ-075 rule 2).
 */
export function adoptionStartText(edit: ResultEdit | null, discarded: boolean, saved: ResultDto | null): string {
  if (!discarded && edit !== null && edit.basis !== "ai_draft") return edit.text;
  return saved?.content ?? "";
}

/**
 * The text of the result edit: "Replace result" is the answer; "Append as section" is the start text without trailing
 * white space, exactly one empty line and the answer, or only the answer if the start text is empty. The answer stays
 * exact to the character.
 */
export function adoptedResultText(start: string, answer: string, mode: "append" | "replace"): string {
  if (mode === "replace") return answer;
  const trimmed = start.replace(/\s+$/u, "");
  return trimmed === "" ? answer : `${trimmed}\n\n${answer}`;
}
