import { describe, expect, it } from "vitest";
import { STATUS_WORD, hiddenCount, treeRowName, treeRowNumber, treeRowTooltipText } from "../../src/web/screens/workspace/tree-row-text";

// TechSpec 2.16 "Baumzeile" and "Tooltip der Baumzeile" (Design v0.4.2, X2 (3), DL-02).

const row = { number: "2.2", title: "Embedding-Modell", resultStatus: "concept" as const };

describe("treeRowName", () => {
  it("is '<number> <title>, <status word>' for a node without marks", () => {
    expect(treeRowName(row)).toBe("2.2 Embedding-Modell, Concept");
  });

  it("has no number for the root", () => {
    expect(treeRowName({ number: null, title: "Eigenes produktives RAG", resultStatus: "open" })).toBe(
      "Eigenes produktives RAG, No result yet",
    );
  });

  it("uses the status words No result yet, Concept and Fixed plan", () => {
    expect(STATUS_WORD).toEqual({ open: "No result yet", concept: "Concept", fixed: "Fixed plan" });
    expect(treeRowName({ ...row, resultStatus: "fixed" })).toBe("2.2 Embedding-Modell, Fixed plan");
  });

  it.each([
    [{ draft: true }, "2.2 Embedding-Modell, Concept, Draft"],
    [{ hiddenCount: 3 }, "2.2 Embedding-Modell, Concept, +3"],
    [{ aiRunning: true }, "2.2 Embedding-Modell, Concept, AI running"],
    [{ draft: true, hiddenCount: 3 }, "2.2 Embedding-Modell, Concept, Draft, +3"],
    [{ draft: true, aiRunning: true }, "2.2 Embedding-Modell, Concept, Draft, AI running"],
    [{ hiddenCount: 3, aiRunning: true }, "2.2 Embedding-Modell, Concept, +3, AI running"],
    [{ draft: true, hiddenCount: 3, aiRunning: true }, "2.2 Embedding-Modell, Concept, Draft, +3, AI running"],
    [{ draft: false, hiddenCount: 0, aiRunning: false }, "2.2 Embedding-Modell, Concept"],
  ])("adds the visible marks %o in the fixed order", (marks, expected) => {
    expect(treeRowName({ ...row, ...marks })).toBe(expected);
  });

  it("keeps the root without number with marks: '<title>, <status word>, +n'", () => {
    expect(treeRowName({ number: null, title: "Eigenes produktives RAG", resultStatus: "concept", hiddenCount: 24 })).toBe(
      "Eigenes produktives RAG, Concept, +24",
    );
  });

  it("always has the full title, also when it is visibly shortened", () => {
    const title = "Ein sehr langer Titel ".repeat(9).trim();
    expect(treeRowName({ number: "1", title, resultStatus: "open" })).toBe(`1 ${title}, No result yet`);
  });
});

describe("treeRowTooltipText", () => {
  it("is '<full number> <full title> · <status word>' (#544)", () => {
    expect(treeRowTooltipText({ ...row, number: "1.1.1.10.1" })).toBe("1.1.1.10.1 Embedding-Modell · Concept");
  });

  it("has no number for the root", () => {
    expect(treeRowTooltipText({ ...row, number: null })).toBe("Embedding-Modell · Concept");
  });
});

describe("treeRowNumber", () => {
  it.each([
    ["2", "2"],
    ["1.10.1", "1.10.1"],
    ["1.1.1.1", "…1.1.1"],
    ["1.1.1.2.1", "…1.2.1"],
    ["1.1.1.1.1.1.1.1.1.12.10.1", "…12.10.1"],
  ])("shows %s as %s: the last three parts from level 4 on (#544)", (number, shown) => {
    expect(treeRowNumber(number)).toBe(shown);
  });
});

describe("hiddenCount", () => {
  it("is the number of all descendants of a collapsed node (AC-REQ-009-01: three children and a grandchild -> 4)", () => {
    expect(hiddenCount({ descendantCount: 4 }, false)).toBe(4);
  });

  it("is 0 for an expanded node and for a node without descendants", () => {
    expect(hiddenCount({ descendantCount: 4 }, true)).toBe(0);
    expect(hiddenCount({ descendantCount: 0 }, false)).toBe(0);
  });
});
