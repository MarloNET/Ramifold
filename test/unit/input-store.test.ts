import { describe, expect, it } from "vitest";
import {
  chatInputKey,
  createInputStore,
  needsDiscardConfirmation,
  needsReplaceConfirmation,
  resultEditKey,
  suggestionCardKey,
  suggestionCardsPrefix,
  type ResultEdit,
} from "../../src/web/state/input-store";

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
  it("TechSpec 2.5 \"Begriffe\": hasResultEdit (a result edit exists) is true only while the window edits the result of exactly that node", () => {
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

describe("needsReplaceConfirmation (TechSpec 2.5 \"Begriffe\", D-1, AL-09; DER-59-04, DER-59-09, DER-59-10)", () => {
  const SAVED = "Hybrid-Suche";
  const aiDraft = { draftId: "D1", content: "## KI-Entwurf", createdAt: "2026-11-24T09:00:00.000Z" };
  const edit = (basis: ResultEdit["basis"], text: string): ResultEdit => {
    const originalText = basis === "ai_draft" ? aiDraft.content : basis === "saved" ? SAVED : "";
    return { text, basis, aiDraftId: basis === "ai_draft" ? aiDraft.draftId : null, originalText };
  };

  it("UI-003 (edit null): only an AI draft of the node counts", () => {
    expect(needsReplaceConfirmation(null, null)).toBe(false);
    expect(needsReplaceConfirmation(aiDraft, null)).toBe(true);
  });

  it("examples of 2.5 with the saved concept and without an AI draft: unchanged false, a word added true, all text deleted false", () => {
    expect(needsReplaceConfirmation(null, edit("saved", SAVED))).toBe(false);
    expect(needsReplaceConfirmation(null, edit("saved", `${SAVED}, überarbeitet`))).toBe(true);
    expect(needsReplaceConfirmation(null, edit("saved", ""))).toBe(false);
    expect(needsReplaceConfirmation(null, edit("saved", "   \n "))).toBe(false);
  });

  it("D-1: with an AI draft in the instance every edit needs the confirmation, also unchanged or empty", () => {
    for (const text of [SAVED, `${SAVED}, überarbeitet`, "", "  "]) {
      expect(needsReplaceConfirmation(aiDraft, edit("saved", text))).toBe(true);
    }
    for (const text of ["", "  ", "Erste Idee"]) expect(needsReplaceConfirmation(aiDraft, edit("empty", text))).toBe(true);
  });

  it("node without result (basis empty): empty or blank field false, typed text true", () => {
    expect(needsReplaceConfirmation(null, edit("empty", ""))).toBe(false);
    expect(needsReplaceConfirmation(null, edit("empty", "   "))).toBe(false);
    expect(needsReplaceConfirmation(null, edit("empty", "Erste Idee"))).toBe(true);
  });

  it("an edit that started from an AI draft always counts (b), unchanged, changed, emptied, even if the draft is gone in the view", () => {
    for (const text of [aiDraft.content, `${aiDraft.content} mehr`, "", " "]) {
      expect(needsReplaceConfirmation(null, edit("ai_draft", text))).toBe(true);
      expect(needsReplaceConfirmation(aiDraft, edit("ai_draft", text))).toBe(true);
    }
  });
});

describe("needsDiscardConfirmation (TechSpec 2.5 \"Verwerfen\", 2.17 step 2; DER-350-01, AC-REQ-073-08, REQ-075 rule 4 b)", () => {
  const saved = { versionId: "V1", status: "concept" as const, content: "A", savedAt: "2026-11-24T09:00:00.000Z" };
  const edit = (basis: ResultEdit["basis"], text: string, originalText = text): ResultEdit => ({
    text,
    basis,
    aiDraftId: basis === "ai_draft" ? "D1" : null,
    originalText,
  });

  it("with a saved result: asks exactly when the text differs from the saved content", () => {
    expect(needsDiscardConfirmation(edit("saved", "Hybrid-Suche, überarbeitet", "A"), saved)).toBe(true);
    expect(needsDiscardConfirmation(edit("saved", "A"), saved)).toBe(false);
    // Changed and changed back to the saved text: no question.
    expect(needsDiscardConfirmation(edit("saved", "A", "A"), saved)).toBe(false);
    // All text deleted differs from the saved result.
    expect(needsDiscardConfirmation(edit("saved", "", "A"), saved)).toBe(true);
    expect(needsDiscardConfirmation(edit("saved", "A ", "A"), saved)).toBe(true);
  });

  it("an unedited AI draft differs from the saved result and asks; one equal to it does not", () => {
    expect(needsDiscardConfirmation(edit("ai_draft", "Hybrid-Suche mit BM25"), saved)).toBe(true);
    expect(needsDiscardConfirmation(edit("ai_draft", "A"), saved)).toBe(false);
  });

  it("without a saved result: asks exactly when the text is not empty after trimming", () => {
    expect(needsDiscardConfirmation(edit("empty", ""), null)).toBe(false);
    expect(needsDiscardConfirmation(edit("empty", "  \n "), null)).toBe(false);
    expect(needsDiscardConfirmation(edit("empty", "Erste Idee", ""), null)).toBe(true);
    expect(needsDiscardConfirmation(edit("ai_draft", "Hybrid-Suche mit BM25"), null)).toBe(true);
  });
});
