import { describe, expect, it } from "vitest";
import { SuggestionStore } from "../../src/server/plan/suggestion-store";

// SuggestionStore (TechSpec 2.9, 3.3): open suggestions per node in the instance, each with a ULID.

const PLAN = "01JDQ7Z8M3A6Y2W4X5V7T9R7P1";
const N1 = "01JDQ7Z8M3A6Y2W4X5V7T9R7A1";
const N2 = "01JDQ7Z8M3A6Y2W4X5V7T9R7A2";
const ULID = /^[0-9A-HJKMNP-TV-Z]{26}$/;

describe("SuggestionStore", () => {
  it("keeps the suggestions of a node in the order given, each with its own suggestionId (ULID)", () => {
    const store = new SuggestionStore();
    store.replace(PLAN, N1, [
      { title: "A", objective: "a" },
      { title: "B", objective: "" },
    ]);
    const list = store.list(PLAN, N1);
    expect(list.map(({ title, objective }) => ({ title, objective }))).toEqual([
      { title: "A", objective: "a" },
      { title: "B", objective: "" },
    ]);
    expect(list.every((suggestion) => ULID.test(suggestion.suggestionId))).toBe(true);
    expect(new Set(list.map((suggestion) => suggestion.suggestionId)).size).toBe(2);
  });

  it("a node without suggestions has an empty list; nodes do not share their suggestions", () => {
    const store = new SuggestionStore();
    store.replace(PLAN, N1, [{ title: "A", objective: "" }]);
    expect(store.list(PLAN, N2)).toEqual([]);
    expect(store.list("01JDQ7Z8M3A6Y2W4X5V7T9R7P2", N1)).toEqual([]);
  });

  it("replace drops all earlier suggestions of the node; an empty list discards them", () => {
    const store = new SuggestionStore();
    store.replace(PLAN, N1, [{ title: "A", objective: "" }]);
    store.replace(PLAN, N2, [{ title: "Other", objective: "" }]);
    store.replace(PLAN, N1, [{ title: "C", objective: "" }]);
    expect(store.list(PLAN, N1).map((suggestion) => suggestion.title)).toEqual(["C"]);
    store.replace(PLAN, N1, []);
    expect(store.list(PLAN, N1)).toEqual([]);
    expect(store.list(PLAN, N2).map((suggestion) => suggestion.title)).toEqual(["Other"]);
  });

  it("list returns a copy: changing it does not change the store", () => {
    const store = new SuggestionStore();
    store.replace(PLAN, N1, [{ title: "A", objective: "" }]);
    store.list(PLAN, N1).pop();
    expect(store.list(PLAN, N1)).toHaveLength(1);
  });

  it("remove drops the given suggestions of the node and keeps the order of the rest; the last one discards the list", () => {
    const store = new SuggestionStore();
    store.replace(PLAN, N1, [
      { title: "A", objective: "" },
      { title: "B", objective: "" },
      { title: "C", objective: "" },
    ]);
    const [a, b, c] = store.list(PLAN, N1);
    store.remove(PLAN, N1, [b!.suggestionId]);
    expect(store.list(PLAN, N1)).toEqual([a, c]);
    store.remove(PLAN, N1, [a!.suggestionId, c!.suggestionId]);
    expect(store.list(PLAN, N1)).toEqual([]);
    // Unknown ids and a node without suggestions change nothing.
    store.remove(PLAN, N2, [a!.suggestionId]);
    expect(store.list(PLAN, N2)).toEqual([]);
  });

  it("discardNodes drops the suggestions of the given nodes only (TechSpec 2.4 \"Löschen\" (3))", () => {
    const store = new SuggestionStore();
    store.replace(PLAN, N1, [{ title: "A", objective: "" }]);
    store.replace(PLAN, N2, [{ title: "B", objective: "" }]);
    store.discardNodes(PLAN, [N1]);
    expect(store.list(PLAN, N1)).toEqual([]);
    expect(store.list(PLAN, N2).map((suggestion) => suggestion.title)).toEqual(["B"]);
  });
});
