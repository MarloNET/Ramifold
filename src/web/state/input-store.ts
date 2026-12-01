// Window-local inputs (TechSpec 2.0 "Fenster-lokale Eingaben", A-UX-04, REQ-071): unsaved inputs live only in the
// memory of this window. They survive changing the node and going to the project list and back, not a reload. As
// long as one of them is not empty, the window asks the browser's question on `beforeunload`.

type UnloadTarget = { addEventListener(type: "beforeunload", listener: (event: BeforeUnloadEvent) => void): void };

export type InputStore = ReturnType<typeof createInputStore>;

export function createInputStore(target: UnloadTarget | null) {
  const inputs = new Map<string, string>();
  const listeners = new Set<() => void>();
  const store = {
    /** The input under `key`; empty if there is none. */
    get(key: string): string {
      return inputs.get(key) ?? "";
    },
    /** Keeps the input; an empty one is removed. Notifies the subscribers. */
    set(key: string, value: string): void {
      if (value === "") inputs.delete(key);
      else inputs.set(key, value);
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

export const inputStore = createInputStore(typeof window === "undefined" ? null : window);
