import { describe, expect, it } from "vitest";
import { firstContentLine } from "../../src/web/state/new-section-marker";

// newSectionMarker (TechSpec 2.17 "Herkunft und New"): the first line of an appended answer that is not empty, as kept in
// `appendedFirstLine` of the result edit. `findNewSectionLine` follows with the marker "New" (task #344).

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
