// Window-local inputs (TechSpec 2.0 "Fenster-lokale Eingaben", A-UX-04, REQ-071): unsaved inputs live only in the
// memory of this window. They survive changing the node and going to the project list and back, not a reload. As
// long as one of them is not empty, the window asks the browser's question on `beforeunload`.

import type { NodeDetailDto } from "../../shared/api-schemas";

type UnloadTarget = { addEventListener(type: "beforeunload", listener: (event: BeforeUnloadEvent) => void): void };

export type InputStore = ReturnType<typeof createInputStore>;
export type ResultEdit = {
  text: string;
  basis: "saved" | "ai_draft" | "empty";
  aiDraftId: string | null;
  originalText: string;
  /** The chat answer last used in the result ("Use in result", TechSpec 2.17 "Herkunft"); absent or null otherwise. */
  adoptedFrom?: { messageId: string; at: string } | null;
  /** First line of the answer last appended with "Append as section" (marker "New"); null after "Replace result". */
  appendedFirstLine?: string | null;
};

/** Window-local edit of one result, kept as JSON in the input store. */
export function resultEditKey(planId: string, nodeId: string): string {
  return `result/${planId}/${nodeId}`;
}

export function createInputStore(target: UnloadTarget | null) {
  const inputs = new Map<string, string>();
  const listeners = new Set<() => void>();
  let version = 0;
  const store = {
    getVersion: () => version,
    /** The input under `key`; empty if there is none. */
    get(key: string): string {
      return inputs.get(key) ?? "";
    },
    /** Keeps the input; an empty one is removed. Notifies the subscribers. */
    set(key: string, value: string): void {
      if (value === "") inputs.delete(key);
      else inputs.set(key, value);
      version++;
      for (const listener of listeners) listener();
    },
    /** Removes every input whose key starts with `prefix` (for example the cards of a node, KL-05); notifies once. */
    deletePrefix(prefix: string): void {
      const keys = [...inputs.keys()].filter((key) => key.startsWith(prefix));
      if (keys.length === 0) return;
      for (const key of keys) inputs.delete(key);
      version++;
      for (const listener of listeners) listener();
    },
    /** For `useSyncExternalStore`: calls `listener` after every change; returns the unsubscribe function. */
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** True while any input is not empty. */
    hasInput(): boolean {
      return inputs.size > 0;
    },
    /**
     * True while this window has a result edit of the node ("Ergebnisbearbeitung besteht", TechSpec 2.5 "Begriffe");
     * whether it is unsaved decides `needsReplaceConfirmation`.
     */
    hasResultEdit(planId: string, nodeId: string): boolean {
      return inputs.has(resultEditKey(planId, nodeId));
    },
  };
  target?.addEventListener("beforeunload", (event) => {
    if (!store.hasInput()) return;
    event.preventDefault();
    // Older browsers show the question only with a return value.
    event.returnValue = "";
  });
  return store;
}

/**
 * Whether "Summarize with AI" must ask with UI-010 first (TechSpec 2.5 "Begriffe", 2.10 "Auslösen" step 3; D-1, AL-09):
 * something unsaved would be replaced, that is (a) the node has an AI draft, also while the editor shows the saved text,
 * (b) the edit started from an AI draft, or (c) its text is not empty after trimming and differs from the original.
 * The only place of this rule; `SummarizeAction` calls it with the entry of the window in every view (null without one).
 */
export function needsReplaceConfirmation(aiDraft: NodeDetailDto["aiDraft"], edit: ResultEdit | null): boolean {
  if (aiDraft !== null) return true;
  if (edit === null) return false;
  return edit.basis === "ai_draft" || (edit.text.trim() !== "" && edit.text !== edit.originalText);
}

/**
 * Whether "Discard draft" asks "Discard the draft?" first (TechSpec 2.5 "Verwerfen", REQ-073 rule 4), also the
 * condition of REQ-075 rule 4 b (TechSpec 2.17 step 2): text would be lost, that is without a saved result the text is
 * not empty after trimming, else it differs from the saved content.
 * An unedited AI draft counts, because its text differs from the saved result.
 */
export function needsDiscardConfirmation(edit: ResultEdit, saved: NodeDetailDto["result"]): boolean {
  return saved === null ? edit.text.trim() !== "" : edit.text !== saved.content;
}

/**
 * Whether closing UI-004 ("Close", "x", Esc) keeps the result edit (TechSpec 2.5 "Schließen von UI-004", AL-16): a changed
 * text, a text from "Use in result" also before the first input, and every edit while a summary of the node runs.
 */
export function keepsResultEditOnClose(edit: ResultEdit, summaryRunning: boolean): boolean {
  return summaryRunning || (edit.adoptedFrom ?? null) !== null || edit.text !== edit.originalText;
}

/** Key of the chat input of a node (UI-003 "Message"). */
export function chatInputKey(planId: string, nodeId: string): string {
  return `chat/${planId}/${nodeId}`;
}

/** Key of the started answers to the questions of the AI in a node (#563): JSON of QuestionsView with the id of the questions. */
export function questionsInputKey(planId: string, nodeId: string): string {
  return `questions/${planId}/${nodeId}`;
}

/**
 * Key of the changed fields of a suggestion card (UI-005): JSON `{title, objective}`, kept only while it differs from
 * the suggestion (TechSpec 2.9 "Änderungen an Karten bleiben … Eingaben des Fensters").
 */
export function suggestionCardKey(planId: string, nodeId: string, suggestionId: string): string {
  return `${suggestionCardsPrefix(planId, nodeId)}${suggestionId}`;
}

/** Prefix of the keys of all suggestion cards of a node. */
export function suggestionCardsPrefix(planId: string, nodeId: string): string {
  return `suggestion/${planId}/${nodeId}/`;
}

export const inputStore = createInputStore(typeof window === "undefined" ? null : window);
