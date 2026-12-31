import { describe, expect, it } from "vitest";
import { referenceMarker } from "../../src/shared/node-references";
import { findReferences, isReferencePlace, linkedMarkers, markReferences } from "../../src/web/screens/workspace/mark-references";

const ROOT = "01JDQ7Z8M3A6Y2W4X5V7T9R5R0";
const A = "01JDQ7Z8M3A6Y2W4X5V7T9R5A1";
const B = "01JDQ7Z8M3A6Y2W4X5V7T9R5B1";
const nodes = [
  { id: ROOT, number: null },
  { id: A, number: "1" },
  { id: B, number: "2.3.1" },
];
const ONE = referenceMarker("1", A);

describe("markReferences (#534)", () => {
  it.each([
    ["#1", ONE],
    ["Passt das zu #1?", `Passt das zu ${ONE}?`],
    ["Siehe #1.", `Siehe ${ONE}.`],
    ["(#1)", `(${ONE})`],
    ["**#1** und #1", `**${ONE}** und ${ONE}`],
    ["- #1\n- x", `- ${ONE}\n- x`],
    ["Siehe a@example.org, https://example.org/#1 und #1", `Siehe a@example.org, https://example.org/#1 und ${ONE}`],
    ["x_www.example.org und (b.c@example.org) zu #1", `x_www.example.org und (b.c@example.org) zu ${ONE}`],
  ])("marks %s", (text, marked) => {
    expect(markReferences(text, nodes)).toEqual({ text: marked, references: [A] });
  });

  it("marks a deep number", () => {
    expect(markReferences("#2.3.1 und #1", nodes)).toEqual({ text: `${referenceMarker("2.3.1", B)} und ${ONE}`, references: [B, A] });
  });

  it.each([
    "#99",
    "#1.9",
    "#12",
    "abc#1",
    "#1a",
    "/#1",
    "&#1",
    "##1",
    "!#1",
    "\\#1",
    "`#1`",
    "```\n#1\n```",
    "[siehe #1](https://example.org)",
    "https://example.org/#1",
    '<b title="#1">x</b>',
    `[#1](node:${A})`,
  ])("leaves %s as it is", (text) => {
    expect(markReferences(text, nodes)).toEqual({ text, references: [] });
  });
});

describe("recognition while writing (#536)", () => {
  it.each(["＃１", "＃1", "#１"])("finds full-width %s", (text) =>
    expect(findReferences(text, nodes)).toEqual([{ start: 0, end: 2, nodeId: A }]),
  );

  it("marks a full-width number with the number of the node", () => {
    expect(markReferences("＃２．３．１?", nodes)).toEqual({ text: `${referenceMarker("2.3.1", B)}?`, references: [B] });
  });

  it.each([
    ["#", 0, true],
    ["a #", 2, true],
    ["a\n#", 2, true],
    ["(#", 1, true],
    ["＃", 0, true],
    ["a#", 1, false],
    ["`#`", 1, false],
    ["```\n#", 4, false],
    ["\\#", 1, false],
    ["##", 1, false],
  ])("isReferencePlace %j at %i", (text, offset, expected) => expect(isReferencePlace(text, offset)).toBe(expected));

  it("linkedMarkers names only the markers Markdown reads as links", () => {
    const text = `${ONE} \`${ONE}\` !${ONE} <b title="${ONE}">x</b> ${ONE}`;
    expect([...linkedMarkers(text)]).toEqual([0, text.lastIndexOf(ONE)]);
  });
});
