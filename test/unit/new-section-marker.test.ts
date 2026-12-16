import { describe, expect, it } from "vitest";
import { adoptedResultText } from "../../src/web/state/result-adoption";
import { findNewSectionLine, firstContentLine } from "../../src/web/state/new-section-marker";

// newSectionMarker (TechSpec 2.17 "Herkunft und New"): the first line of an appended answer that is not empty, as kept in
// `appendedFirstLine` of the result edit, and the place of exactly that line in the saved text for the marker "New".

describe("firstContentLine", () => {
  it("is the first line of the text", () => {
    expect(firstContentLine("## Kosten\nSelbst gehostet ca. 40 € im Monat")).toBe("## Kosten");
  });

  it("skips empty and blank lines and drops white space at the end of the line", () => {
    expect(firstContentLine("\n  \n\t\n## Kosten  \t\nRest")).toBe("## Kosten");
  });

  it("treats \\r\\n and \\r as line ends", () => {
    expect(firstContentLine("\r\n\r## Kosten\r\nRest")).toBe("## Kosten");
  });

  it("keeps white space at the start of the line", () => {
    expect(firstContentLine("\n   eingerückt")).toBe("   eingerückt");
  });

  it("is null for a text without content", () => {
    expect(firstContentLine(" \n\n ")).toBeNull();
  });
});

describe("findNewSectionLine", () => {
  it.each([
    ["one place", "## Auswahl\nbge-m3\n\n## Kosten\nca. 40 €", 4],
    ["line ends \\r\\n", "## Auswahl\r\nbge-m3\r\n\r\n## Kosten\r\nca. 40 €", 4],
    ["line ends \\r", "## Auswahl\r\r## Kosten", 3],
    ["white space at the end of the line", "## Auswahl\n\n## Kosten \t \nca. 40 €", 3],
    ["the first line", "## Kosten", 1],
    ["no place", "## Auswahl\n\n## Kosten pro Monat", null],
    ["white space at the start of the line is a different line", "## Auswahl\n\n  ## Kosten", null],
    ["two places", "## Kosten\nalt\n\n## Kosten\nneu", null],
  ])("%s", (_name, saved, expected) => {
    expect(findNewSectionLine(saved, "## Kosten")).toBe(expected);
  });

  it("finds the section appended last when two answers were appended before saving (F-ADO-10)", () => {
    const first = adoptedResultText("## Auswahl\nbge-m3", "## Kosten\nca. 40 €", "append");
    const answer = "## Betrieb\nEine CPU-Instanz genügt";
    expect(findNewSectionLine(adoptedResultText(first, answer, "append"), firstContentLine(answer)!)).toBe(7);
  });
});
