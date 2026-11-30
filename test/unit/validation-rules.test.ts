import { describe, expect, it } from "vitest";
import { nonEmptyTextRule, TITLE_MAX_LENGTH, titleRule } from "../../src/shared/validation-rules";

// titleRule (TechSpec 2.0, 2.3, 3.1): trimmed, 1 to 200 code points; the same rule in the dialog and on the server.

describe("titleRule", () => {
  it("accepts a title and returns it trimmed", () => {
    expect(titleRule("  Eigenes produktives RAG \n")).toEqual({ valid: true, value: "Eigenes produktives RAG" });
  });

  it.each(["", "   ", "\t\n "])("rejects an empty or blank title %j as required (AC-REQ-005-02)", (title) => {
    expect(titleRule(title)).toEqual({ valid: false, rule: "required" });
  });

  it("accepts exactly 200 characters and rejects 201 as max_length (AC-REQ-005-03)", () => {
    expect(TITLE_MAX_LENGTH).toBe(200);
    expect(titleRule("a".repeat(200))).toEqual({ valid: true, value: "a".repeat(200) });
    expect(titleRule("a".repeat(201))).toEqual({ valid: false, rule: "max_length" });
  });

  it("counts code points, not UTF-16 units, and only after trimming", () => {
    const emoji = "😀".repeat(200); // 400 UTF-16 units, 200 code points
    expect(titleRule(emoji)).toEqual({ valid: true, value: emoji });
    expect(titleRule(`  ${"a".repeat(200)}  `)).toEqual({ valid: true, value: "a".repeat(200) });
    expect(titleRule("😀".repeat(201))).toEqual({ valid: false, rule: "max_length" });
  });
});

// nonEmptyTextRule (TechSpec 2.5 "Speichern", 4.3): trimmed only for the check, the text itself stays unchanged.

describe("nonEmptyTextRule", () => {
  it("accepts a text and returns it unchanged, with its spaces and newlines (AC-REQ-042-01)", () => {
    expect(nonEmptyTextRule("## Ziel\nHybrid-Suche")).toEqual({ valid: true, value: "## Ziel\nHybrid-Suche" });
    expect(nonEmptyTextRule("  ## Ziel\n")).toEqual({ valid: true, value: "  ## Ziel\n" });
  });

  it.each(["", " ", "   ", "\t\n \r\n"])("rejects an empty or blank text %j as required (AC-REQ-042-02)", (text) => {
    expect(nonEmptyTextRule(text)).toEqual({ valid: false, rule: "required" });
  });
});
