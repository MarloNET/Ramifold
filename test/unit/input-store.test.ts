import { describe, expect, it } from "vitest";
import { chatInputKey, createInputStore } from "../../src/web/state/input-store";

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
});
