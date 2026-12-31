import { closeHistory, history, redo, undo } from "prosemirror-history";
import { EditorState, TextSelection, type Command, type Transaction } from "prosemirror-state";
import { describe, expect, it } from "vitest";
import { type NumberedNode, readDraft, typedNumbers } from "../../src/web/screens/workspace/chat-draft";
import {
  closeSearch,
  convertNumbers,
  moveSelection,
  nodeOptions,
  pickNode,
  referenceSearch,
  rejectReference,
  searchAgain,
  searchIn,
} from "../../src/web/screens/workspace/reference-search";

const node = (number: string | null, title: string): NumberedNode => ({ id: `id-${number ?? "root"}`, number, title });
const ONE = node("1", "Phase 3");
const TWO = node("2", "Suche");
const CHUNKING = node("2.1", "Chunking");
const THREE = node("3", "Daten Quellen");
const nodes = [node(null, "Plan"), ONE, TWO, CHUNKING, THREE];

const start = (tree: () => readonly NumberedNode[] = () => nodes) =>
  EditorState.create({ doc: readDraft(""), plugins: [history(), referenceSearch(tree)] });
const apply = (state: EditorState, ...transactions: Transaction[]) => transactions.reduce((next, tr) => next.apply(tr), state);
const type = (state: EditorState, text: string) => [...text].reduce((next, char) => next.apply(next.tr.insertText(char)), state);
const cursor = (state: EditorState, pos: number) => state.apply(state.tr.setSelection(TextSelection.create(state.doc, pos)));
// An undo step of its own, as after a pause.
const backspace = (state: EditorState) => state.apply(closeHistory(state.tr).delete(state.selection.from - 1, state.selection.from));
const run = (state: EditorState, command: Command) => {
  let next = state;
  command(state, (tr) => (next = state.apply(tr)));
  return next;
};
/** The first line: text as it is, a link as `[ref 2]`, each part on its own. */
const line = (state: EditorState) => {
  const parts: string[] = [];
  state.doc.firstChild!.forEach((part) => parts.push(part.isText ? part.text! : `[ref ${part.attrs.number}]`));
  return parts.join("");
};

describe("node options (#536)", () => {
  it.each<[string, NumberedNode[], boolean]>([
    ["", [ONE, TWO, CHUNKING, THREE], true],
    ["3", [THREE, ONE], true],
    ["2", [TWO, CHUNKING], true],
    ["2.", [TWO, CHUNKING], true],
    ["chunk", [CHUNKING], true],
    ["daten q", [THREE], true],
    ["xyz", [], false],
  ])("query %j", (query, options, preselected) => {
    expect(nodeOptions(query, nodes)).toEqual({ options, preselected });
  });

  it("a number that only fits a title preselects nothing", () => {
    const phase = node("3", "Phase 12");
    expect(nodeOptions("12", [ONE, phase])).toEqual({ options: [phase], preselected: false });
  });

  it("nor does a number with a space whose title goes on after it", () => {
    const phase = node("4", "Phase 12 abnehmen");
    expect(nodeOptions("12 ", [ONE, phase])).toEqual({ options: [phase], preselected: false });
    expect(searchIn(type(start(() => [ONE, phase]), "Siehe #12 "))).toMatchObject({ query: "12 ", selected: null });
  });
});

describe("reference search (#536)", () => {
  it.each([
    ["#", ""],
    ["a #", ""],
    ["(#Da", "Da"],
    ["#xyz", "xyz"],
    ["＃１", "1"],
    ["#daten　q", "daten q"],
    ["#daten\u00a0q", "daten q"],
  ])("%j opens it", (text, query) => {
    expect(searchIn(type(start(), text))).toMatchObject({ query });
  });

  it.each(["a#", "# ", "＃　", "#\u00a0", "#xyz weiter", "#1\u00a0", "`# `", "#1.", "#1?", "#1.,", '"#1"', "„#1“", "“#1”", "'#1'", "*#1*", "#1/", "#1…"])("%j leaves it closed", (text) => {
    expect(searchIn(type(start(), text))).toBeNull();
  });

  it("stays closed inside code", () => {
    const state = type(cursor(type(start(), "``"), 2), "#");
    expect(state.doc.textContent).toBe("`#`");
    expect(searchIn(state)).toBeNull();
  });

  it("knows where the `#` is and preselects the first option", () => {
    expect(searchIn(type(start(), "a #2"))).toEqual({ from: 3, query: "2", selected: TWO.id });
    expect(searchIn(type(start(), "#xyz"))).toEqual({ from: 1, query: "xyz", selected: null });
  });

  it("opens again when the dot of `#1.` is deleted", () => {
    expect(searchIn(backspace(type(start(), "#1.")))).toMatchObject({ query: "1" });
  });

  it("moving the cursor away closes it, coming back does not open it", () => {
    const away = cursor(type(start(), "#1"), 1);
    expect(searchIn(away)).toBeNull();
    expect(searchIn(cursor(away, 3))).toBeNull();
  });

  it.each([
    ["Issue #12", 1],
    ["Issue #12", 2],
    ["Siehe #2.1", 1],
    ["Siehe #2.1", 2],
    ["＃１２", 1],
    ["＃２．１", 2],
  ])("in %j, %i back, the number goes on behind the cursor, so it closes", (text, back) => {
    const state = type(start(), text);
    const moved = cursor(state, state.selection.from - back);
    expect(searchIn(moved)).toBeNull();
    expect(pickNode(moved, TWO)).toEqual([]);
  });

  it("stays open before text that does not continue the number", () => {
    const state = type(start(), "x. 5");
    expect(searchIn(type(cursor(state, 2), " #2"))).toMatchObject({ query: "2", selected: TWO.id });
    const title = type(start(), "#Phase 3");
    expect(searchIn(cursor(title, title.selection.from - 1))).toMatchObject({ query: "Phase " });
  });

  it("a rejected place stays closed, a new `#` opens", () => {
    const state = type(start(), "#1");
    const rejected = type(state.apply(rejectReference(state)), "2");
    expect(searchIn(rejected)).toBeNull();
    expect(typedNumbers(rejected.doc, [node("12", "x")])).toEqual([]);
    expect(searchIn(type(rejected, " #"))).not.toBeNull();
  });

  it("undo does not take a rejection back", () => {
    const state = type(start(), "#1");
    const undone = run(run(state.apply(rejectReference(state)), undo), redo);
    expect(typedNumbers(undone.doc, nodes)).toEqual([]);
  });

  it("pasting does not open it", () => {
    const state = start();
    expect(searchIn(state.apply(state.tr.insertText("#1").setMeta("paste", true)))).toBeNull();
  });

  it("undo and redo do not open it", () => {
    const undone = run(backspace(type(start(), "#1")), undo);
    expect(undone.doc.textContent).toBe("#1");
    const closed = undone.apply(closeSearch(undone));
    const again = run(run(closed, undo), redo);
    expect(again.doc.textContent).toBe("#1");
    expect(searchIn(again)).toBeNull();
  });

  it("closes and searches again on request", () => {
    const state = type(start(), "#1");
    const closed = state.apply(closeSearch(state));
    expect(searchIn(closed)).toBeNull();
    expect(searchIn(closed.apply(searchAgain(closed)))).toMatchObject({ query: "1" });
  });

  it("moves the selection round the options", () => {
    const two = [TWO, CHUNKING];
    const move = (state: EditorState, step: 1 | -1, options = two) => state.apply(moveSelection(state, step, options));
    const state = type(start(), "#2");
    expect(searchIn(move(state, 1))!.selected).toBe(CHUNKING.id);
    expect(searchIn(move(move(state, 1), 1))!.selected).toBe(TWO.id);
    expect(searchIn(move(state, -1))!.selected).toBe(CHUNKING.id);
    const twelve = [node("3", "Phase 12"), node("4", "Test 12")];
    const none = type(start(() => [ONE, ...twelve]), "#12");
    expect(searchIn(none)!.selected).toBeNull();
    expect(searchIn(move(none, 1, twelve))!.selected).toBe("id-3");
    expect(searchIn(move(none, -1, twelve))!.selected).toBe("id-4");
  });

  describe("the tree changes while it is open", () => {
    /** Types `text`, moves down `steps` times, then searches again in the tree `after`. */
    const searchAfter = (text: string, steps: number, after: NumberedNode[]) => {
      let tree = nodes;
      let state = type(start(() => tree), text);
      for (let i = 0; i < steps; i++) state = state.apply(moveSelection(state, 1, nodeOptions(text.slice(1), tree).options));
      tree = after;
      return searchIn(state.apply(searchAgain(state)))!;
    };

    it("a number that only fits a title now has nothing selected", () => {
      expect(searchAfter("#3", 0, nodes).selected).toBe(THREE.id);
      expect(searchAfter("#3", 0, [ONE, TWO, CHUNKING]).selected).toBeNull();
    });

    it("the selected node stays selected when nodes before it come or go", () => {
      expect(searchAfter("#", 2, [ONE, CHUNKING, THREE]).selected).toBe(CHUNKING.id);
      expect(searchAfter("#", 2, [ONE, node("1.1", "Neu"), TWO, CHUNKING, THREE]).selected).toBe(CHUNKING.id);
    });

    it("if the selected node is gone, the first option is selected", () => {
      expect(searchAfter("#2", 1, [ONE, TWO]).selected).toBe(TWO.id);
    });
  });
});

describe("picking and converting (#536)", () => {
  it("picking replaces the typed text and keeps the dot of `#2.`", () => {
    const state = type(start(), "#2.");
    expect(line(apply(state, ...pickNode(state, TWO)))).toBe("[ref 2].");
  });

  it("picking another node replaces the whole query", () => {
    const state = type(start(), "#2.");
    expect(line(apply(state, ...pickNode(state, CHUNKING)))).toBe("[ref 2.1]");
  });

  it("picking adds no space and puts the cursor behind the link", () => {
    const state = type(start(), "a #daten q");
    const picked = apply(state, ...pickNode(state, THREE));
    expect(line(picked)).toBe("a [ref 3]");
    expect(picked.selection.from).toBe(4);
    expect(picked.doc.nodeAt(3)!.attrs).toEqual({ nodeId: THREE.id, number: "3", title: "Daten Quellen" });
    expect(searchIn(picked)).toBeNull();
  });

  it("picking without an open search does nothing", () => {
    expect(pickNode(type(start(), "a"), ONE)).toEqual([]);
  });

  it("undo after a conversion gives plain text that stays text", () => {
    const state = type(start(), "#1 ");
    const converted = apply(state, ...convertNumbers(state, nodes));
    expect(line(converted)).toBe("[ref 1] ");
    const undone = run(converted, undo);
    expect(line(undone)).toBe("#1 ");
    expect(typedNumbers(undone.doc, nodes)).toEqual([]);
  });

  it("redo brings the link back", () => {
    const state = type(start(), "#1 ");
    const redone = run(run(apply(state, ...convertNumbers(state, nodes)), undo), redo);
    expect(line(redone)).toBe("[ref 1] ");
  });

  it("every link is its own undo step, and typing afterwards too", () => {
    const state = type(start(), "#1 #2 ");
    const typed = type(apply(state, ...convertNumbers(state, nodes)), "x");
    expect(line(typed)).toBe("[ref 1] [ref 2] x");
    const first = run(typed, undo);
    expect(line(first)).toBe("[ref 1] [ref 2] ");
    const second = run(first, undo);
    expect(line(second)).toBe("#1 [ref 2] ");
    expect(line(run(second, undo))).toBe("#1 #2 ");
  });

  it("converts only the numbers in the range", () => {
    const state = type(start(), "#1 #2");
    expect(line(apply(state, ...convertNumbers(state, nodes, { from: 4, to: 6 })))).toBe("#1 [ref 2]");
    expect(convertNumbers(state, [])).toEqual([]);
  });

  it("a conversion elsewhere does not open the dropdown", () => {
    const state = start();
    const pasted = state.apply(state.tr.insertText("#2 #xy").setMeta("paste", true));
    expect(searchIn(apply(pasted, ...convertNumbers(pasted, nodes)))).toBeNull();
  });
});
