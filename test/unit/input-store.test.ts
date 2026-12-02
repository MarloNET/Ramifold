import { describe, expect, it } from "vitest";
import { chatInputKey, createInputStore, resultEditKey, suggestionCardKey, suggestionCardsPrefix } from "../../src/web/state/input-store";

// inputStore (TechSpec 2.0 "Fenster-lokale Eingaben", A-UX-04; DER-42-06): inputs per key, `beforeunload` question
// only while an input is not empty.

function setup() {
  let listener: ((event: BeforeUnloadEvent) => void) | null = null;
  const store = createInputStore({ addEventListener: (_type, handler) => (listener = handler) });
  const unload = () => {
    const event = { defaultPrevented: false, returnValue: undefined as unknown, preventDefault() { this.defaultPrevented = true; } };
    listener!(event as unknown as BeforeUnloadEvent);
    return event.defaultPrevented;
  };
  return { store, unload };
}

describe("inputStore", () => {
  it("keeps a result edit for its node and asks before unloading even when its text is empty", () => {
    const { store, unload } = setup();
    const key = resultEditKey("P", "A");
    store.set(key, JSON.stringify({ text: "", basis: "empty", aiDraftId: null, originalText: "" }));
    expect(store.get(key)).toContain('"basis":"empty"');
    expect(unload()).toBe(true);
    store.set(key, "");
    expect(unload()).toBe(false);
  });
  it("UI-010 (TechSpec 2.10): hasResultEdit is true only while the window edits the result of exactly that node", () => {
    const { store } = setup();
    expect(store.hasResultEdit("P", "A")).toBe(false);
    store.set(chatInputKey("P", "A"), "Entwurf");
    expect(store.hasResultEdit("P", "A")).toBe(false);
    store.set(resultEditKey("P", "A"), JSON.stringify({ text: "", basis: "empty", aiDraftId: null, originalText: "" }));
    expect(store.hasResultEdit("P", "A")).toBe(true);
    expect(store.hasResultEdit("P", "B")).toBe(false);
    expect(store.hasResultEdit("Q", "A")).toBe(false);
    store.set(resultEditKey("P", "A"), "");
    expect(store.hasResultEdit("P", "A")).toBe(false);
  });
  it("keeps inputs per node; an empty input is removed", () => {
    const { store } = setup();
    store.set(chatInputKey("P", "A"), "Entwurf A");
    store.set(chatInputKey("P", "B"), "Entwurf B");
    expect(store.get(chatInputKey("P", "A"))).toBe("Entwurf A");
    expect(store.get(chatInputKey("P", "B"))).toBe("Entwurf B");
    store.set(chatInputKey("P", "A"), "");
    expect(store.get(chatInputKey("P", "A"))).toBe("");
  });

  it("notifies subscribers of every change until they unsubscribe", () => {
    const { store } = setup();
    let calls = 0;
    const unsubscribe = store.subscribe(() => calls++);
    store.set("chat/P/A", "x");
    store.set("chat/P/A", "");
    unsubscribe();
    store.set("chat/P/A", "y");
    expect(calls).toBe(2);
  });

  it("asks on beforeunload only while an input is not empty", () => {
    const { store, unload } = setup();
    expect(unload()).toBe(false);
    store.set("chat/P/A", "x");
    expect(unload()).toBe(true);
    store.set("chat/P/A", "");
    expect(unload()).toBe(false);
  });

  it("KL-05: deleting the card inputs of a node removes only them and notifies once", () => {
    const { store, unload } = setup();
    store.set(suggestionCardKey("P", "A", "S1"), "{}");
    store.set(suggestionCardKey("P", "A", "S2"), "{}");
    store.set(suggestionCardKey("P", "B", "S3"), "{}");
    store.set(chatInputKey("P", "A"), "Entwurf");
    let calls = 0;
    store.subscribe(() => calls++);
    store.deletePrefix(suggestionCardsPrefix("P", "A"));
    expect(calls).toBe(1);
    expect(store.get(suggestionCardKey("P", "A", "S1"))).toBe("");
    expect(store.get(suggestionCardKey("P", "A", "S2"))).toBe("");
    expect(store.get(suggestionCardKey("P", "B", "S3"))).toBe("{}");
    expect(store.get(chatInputKey("P", "A"))).toBe("Entwurf");
    store.deletePrefix(suggestionCardsPrefix("P", "B"));
    store.set(chatInputKey("P", "A"), "");
    expect(unload()).toBe(false);
  });
});
