import type { Node } from "prosemirror-model";
import { describe, expect, it } from "vitest";
import { referenceMarker } from "../../src/shared/node-references";
import { chatSchema, copiedContent, hasDeletedReference, isBlank, pastedContent, readableText, readDraft, readText, toMessage, typedNumbers, writeDraft } from "../../src/web/screens/workspace/chat-draft";

const A = { id: "01JDQ7Z8M3A6Y2W4X5V7T9R5A1", number: "1", title: "Datenquellen" };
const nodes = [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9R5R0", number: null, title: "Plan" }, A];
const ONE = referenceMarker("1", A.id);

const ref = (node: typeof A) => chatSchema.node("reference", { nodeId: node.id, number: node.number, title: node.title });
const rejected = (text: string) => chatSchema.text(text, [chatSchema.mark("noReference")]);
const doc = (...lines: (string | Node)[][]) =>
  chatSchema.node(
    "doc",
    null,
    lines.map((line) => chatSchema.node("paragraph", null, line.filter((part) => part !== "").map((part) => (typeof part === "string" ? chatSchema.text(part) : part)))),
  );

describe("chat draft (#536)", () => {
  it("an empty document is an empty draft", () => {
    expect(writeDraft(readDraft(""))).toBe("");
    expect(writeDraft(doc([""]))).toBe("");
  });

  it("a draft keeps lines, links and rejected places", () => {
    const written = doc(["a ", ref(A)], [""], [rejected("#"), "1"]);
    expect(readDraft(writeDraft(written)).eq(written)).toBe(true);
  });

  it.each([
    ["", true],
    [writeDraft(doc(["  "], [""])), true],
    [writeDraft(doc([ref(A)])), false],
    [writeDraft(doc([""], ["x"])), false],
  ])("isBlank %#", (draft, blank) => expect(isBlank(draft)).toBe(blank));

  it.each<[string, Node, string, string[]]>([
    ["a link", doc(["Passt ", ref(A), "?"]), `Passt ${ONE}?`, [A.id]],
    ["a node named twice", doc([ref(A), " und ", ref(A)]), `${ONE} und ${ONE}`, [A.id]],
    ["lines and spaces", doc(["a  b"], [""], ["  - x"]), "a  b\n\n  - x", []],
    ["a rejected place", doc([rejected("#"), "1 und ", ref(A)]), `#1 und ${ONE}`, [A.id]],
    ["a typed marker", doc([`[#1](node:${A.id})`]), `[#1](node:${A.id})`, []],
    ["a link in code", doc(["`", ref(A), "`"]), "`#1`", []],
    ["a link in code beside one outside", doc(["`", ref(A), "` ", ref(A)]), `\`#1\` ${ONE}`, [A.id]],
    ["a link in a typed Markdown link", doc(["[siehe ", ref(A), " dort](https://example.org)"]), "[siehe #1 dort](https://example.org)", []],
    ["a link in a typed Markdown link beside one outside", doc([ref(A), " [", ref(A), "](https://example.org) ", ref(A)]), `${ONE} [#1](https://example.org) ${ONE}`, [A.id]],
    ["a link in an HTML attribute", doc(['<b title="', ref(A), '">x</b> ', ref(A)]), `<b title="#1">x</b> ${ONE}`, [A.id]],
    ["a link after a letter", doc(["siehe", ref(A), "a"]), `siehe${ONE}a`, [A.id]],
    ["a link after !", doc(["Ja!", ref(A)]), `Ja! ${ONE}`, [A.id]],
    ["a link after a backslash", doc(["\\", ref(A)]), `\\ ${ONE}`, [A.id]],
  ])("toMessage with %s", (_case, written, text, references) => {
    expect(toMessage(written, nodes)).toEqual({ text, references });
  });

  it("uses the number of today", () => {
    expect(toMessage(doc([ref(A)]), [{ ...A, number: "4" }])).toEqual({ text: referenceMarker("4", A.id), references: [A.id] });
  });

  it("hasDeletedReference", () => {
    expect(hasDeletedReference(doc(["x ", ref(A)]), nodes)).toBe(false);
    expect(hasDeletedReference(doc(["x ", ref(A)]), [{ ...A, number: "4" }])).toBe(false);
    expect(hasDeletedReference(doc(["x ", ref(A)]), [nodes[0]!])).toBe(true);
  });

  it("readableText", () => {
    expect(readableText(doc(["Passt ", ref(A), "?"], ["x"]).content, nodes)).toBe("Passt #1 Datenquellen?\nx");
    expect(readableText(doc([ref(A)], [""]).content, [{ ...A, number: "4", title: "Quellen" }])).toBe("#4 Quellen\n");
    expect(readableText(doc([ref(A)]).firstChild!.content, [])).toBe("#1 Datenquellen");
  });

  it("copiedContent has number and title of today", () => {
    const today = { ...A, number: "4", title: "Quellen" };
    expect(copiedContent(doc(["x ", ref(A)]).content, [today]).eq(doc(["x ", ref(today)]).content)).toBe(true);
    expect(copiedContent(doc([ref(A)]).content, []).eq(doc([ref(A)]).content)).toBe(true);
  });

  it("pastedContent keeps links to nodes of the plan, others become rejected text", () => {
    const other = { id: "01JDQ7Z8M3A6Y2W4X5V7T9R5A2", number: "2", title: "Wie #1" };
    const pasted = pastedContent(doc(["a ", ref(A), ref(other), "!"], [""]).content, nodes);
    expect(pasted.eq(doc(["a ", ref(A), rejected("#"), "2 Wie ", rejected("#"), "1!"], [""]).content)).toBe(true);
  });

  it("pastedContent makes no link to the root node, which has no number", () => {
    const root = { id: nodes[0]!.id, number: "1", title: "Plan" };
    expect(pastedContent(doc([ref(root)]).content, nodes).eq(doc([rejected("#"), "1 Plan"]).content)).toBe(true);
  });

  it("readText keeps lines and spaces", () => {
    expect(readText("a  b\r\n\n #1\n").eq(doc(["a  b"], [""], [" #1"], [""]).content)).toBe(true);
  });

  it("typedNumbers skips rejected places and links and respects the range", () => {
    // Positions: line 1 is `#1 ` (1-3), a link (4), ` ` (5), the rejected `#1` (6-7); line 2 starts at 10.
    const written = doc(["#1 ", ref(A), " ", rejected("#"), "1"], ["＃１"]);
    const first = { from: 1, to: 3, node: A };
    const second = { from: 10, to: 12, node: A };
    expect(typedNumbers(written, nodes)).toEqual([first, second]);
    expect(typedNumbers(written, nodes, { from: 2, to: 3 })).toEqual([first]);
    expect(typedNumbers(written, nodes, { from: 3, to: 10 })).toEqual([]);
  });

  it("typedNumbers leaves a number in code", () => {
    expect(typedNumbers(doc(["`#1`"]), nodes)).toEqual([]);
  });
});
