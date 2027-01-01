import { describe, expect, it } from "vitest";
import { lineDiff } from "../../src/web/screens/workspace/line-diff";

// Before and after of a proposed change of the result, line by line (#547).

const SIGN = { same: " ", added: "+", removed: "-" };
/** One string per line: sign and text, changed words in brackets; a collapsed block is an array of its lines. */
const shown = (before: string, after: string) =>
  lineDiff(before, after).blocks.flatMap((block): Array<string | string[]> => {
    const lines = block.lines.map((line) => SIGN[line.kind] + line.parts.map(({ text, changed }) => (changed ? `[${text}]` : text)).join(""));
    return block.kind === "collapsed" ? [lines] : lines;
  });
const numbered = (from: number, to: number, prefix = "") => Array.from({ length: to - from + 1 }, (_, i) => `${prefix}${from + i}`);

describe("lineDiff (#547)", () => {
  it("keeps three unchanged lines around every change and collapses the rest", () => {
    const before = numbered(1, 30).join("\n");
    const after = [...numbered(1, 9), "ten", ...numbered(11, 19), "new", ...numbered(20, 30)].join("\n");
    expect(shown(before, after)).toEqual([
      numbered(1, 6, " "),
      ...numbered(7, 9, " "),
      "-10",
      "+ten",
      ...numbered(11, 13, " "),
      numbered(14, 16, " "),
      ...numbered(17, 19, " "),
      "+new",
      ...numbered(20, 22, " "),
      numbered(23, 30, " "),
    ]);
    expect(lineDiff(before, after)).toMatchObject({ added: 2, removed: 1 });
  });

  it("collapses nothing between two changes that are close to each other", () => {
    expect(shown("a\n1\n2\n3\n4\n5\n6\nb", "1\n2\n3\n4\n5\n6")).toEqual(["-a", " 1", " 2", " 3", " 4", " 5", " 6", "-b"]);
  });

  it("marks the changed words within a line", () => {
    expect(shown("Cost: 40 € a month\nend", "Cost: 50 € a month\nend")).toEqual(["-Cost: [40] € a month", "+Cost: [50] € a month", " end"]);
    expect(shown("one two", "one and two")).toEqual(["-one two", "+one [and ]two"]);
  });

  it("marks no words of a line without a common word, and none of a line without a counterpart", () => {
    expect(shown("- bge-m3", "- Kosten, hoch\nmore")).toEqual(["-- bge-m3", "+- Kosten, hoch", "+more"]);
  });

  it("shows a change of spaces only", () => {
    expect(shown("- a", "  - a")).toEqual(["-- a", "+[  ]- a"]);
  });

  it("has only added lines without a text before", () => {
    expect(shown("", "## Costs\n\n40 €\n")).toEqual(["+## Costs", "+", "+40 €"]);
    expect(lineDiff("", "## Costs\n\n40 €\n")).toMatchObject({ added: 3, removed: 0 });
  });

  it("a missing line break at the end is no change of the last line", () => {
    expect(shown("a\nb", "a\nb\nc\n")).toEqual([" a", " b", "+c"]);
    expect(shown("a\nb\n", "a\nb\nc")).toEqual([" a", " b", "+c"]);
  });

  it("does not touch the characters of a line", () => {
    expect(shown("", "<b>$&</b>  \n\tx")).toEqual(["+<b>$&</b>  ", "+\tx"]);
  });

  it("compares two different texts of 20,000 lines in less than 2 s", () => {
    const line = (i: number, word: string) => `${word} ${i} of the plan`;
    const before = Array.from({ length: 20_000 }, (_, i) => line(i, "Step"));
    const texts = {
      "no common line": before.map((_, i) => line(i, "Part")),
      // The hardest case for the comparison: every line occurs on both sides.
      "another order": before.toReversed(),
    };
    for (const [name, after] of Object.entries(texts)) {
      const start = performance.now();
      const { added, removed } = lineDiff(before.join("\n"), after.join("\n"));
      expect(performance.now() - start, name).toBeLessThan(2000);
      expect({ added, removed }, name).toEqual({ added: 20_000, removed: 20_000 });
    }
  });
});
