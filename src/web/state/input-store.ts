// Window-local inputs (TechSpec 2.0 "Fenster-lokale Eingaben", A-UX-04, REQ-071): unsaved inputs live only in the
// memory of this window. They survive changing the node and going to the project list and back, not a reload. As
// long as one of them is not empty, the window asks the browser's question on `beforeunload`.

type UnloadTarget = { addEventListener(type: "beforeunload", listener: (event: BeforeUnloadEvent) => void): void };

export type InputStore = ReturnType<typeof createInputStore>;
export type ResultEdit = { text: string; basis: "saved" | "ai_draft" | "empty"; aiDraftId: string | null; originalText: string };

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
    /** True while this window edits the result of the node (UI-010 before "Summarize with AI", TechSpec 2.10). */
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

/** Key of the chat input of a node (UI-003 "Message"). */
export function chatInputKey(planId: string, nodeId: string): string {
  return `chat/${planId}/${nodeId}`;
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
