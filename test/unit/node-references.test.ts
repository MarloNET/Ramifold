import { describe, expect, it } from "vitest";
import { referenceMarker, referencesIn, replaceReferences } from "../../src/shared/node-references";

const A = "01JDQ7Z8M3A6Y2W4X5V7T9R5A1";
const B = "01JDQ7Z8M3A6Y2W4X5V7T9R5B1";

describe("references to nodes in a chat message (#534)", () => {
  it("reads only listed markers", () => {
    const text = `Passt ${referenceMarker("1", A)} zu ${referenceMarker("2.3", B)} und #1?`;
    expect(text).toContain(`[#1](node:${A})`);
    expect(referencesIn(text, [A])).toEqual([{ number: "1", nodeId: A }]);
    expect(replaceReferences(text, [A], (number) => `<${number}>`)).toBe(`Passt <1> zu [#2.3](node:${B}) und #1?`);
  });

  it("returns every marker in the order of the text, also of the same node", () => {
    const text = `${referenceMarker("2.3", B)}, ${referenceMarker("1", A)}, ${referenceMarker("2.3", B)}`;
    expect(referencesIn(text, [A, B])).toEqual([
      { number: "2.3", nodeId: B },
      { number: "1", nodeId: A },
      { number: "2.3", nodeId: B },
    ]);
  });
});
