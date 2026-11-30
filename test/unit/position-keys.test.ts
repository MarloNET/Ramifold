import { describe, expect, it } from "vitest";
import { positionKeyBetween, positionKeysBetween } from "../../src/server/plan/position-keys";

// TechSpec 2.4 "Verhalten", 3.1, 6: position keys are fractional indexes (`generateKeyBetween`), characters 0-9A-Za-z,
// ordered by byte comparison like the children in TreeModel.

const POSITION = /^[0-9A-Za-z]+$/;

describe("positionKeyBetween", () => {
  it("first child: a key between null and null (the root and the first node of a parent get it)", () => {
    expect(positionKeyBetween(null, null)).toBe("a0");
  });

  it("last child: a key after the last sibling, ordered behind it (REQ-011)", () => {
    for (const last of ["a0", "a1", "Zz", "a0V", "b00"]) {
      const key = positionKeyBetween(last, null);
      expect(key).toMatch(POSITION);
      expect(key > last).toBe(true);
    }
    expect(positionKeyBetween("a1", null)).toBe("a2");
  });

  it("swap at the edge: a key before the first sibling and between two siblings (REQ-014)", () => {
    const first = positionKeyBetween(null, "a0");
    expect(first < "a0").toBe(true);
    const between = positionKeyBetween("a0", "a1");
    expect(between > "a0" && between < "a1").toBe(true);
  });

  it("equal keys (parallel creation on two machines) have no key between them", () => {
    expect(() => positionKeyBetween("a1", "a1")).toThrow();
  });
});

describe("positionKeysBetween", () => {
  it("new keys for all siblings in their order, e.g. after equal keys (REQ-014)", () => {
    const keys = positionKeysBetween(null, null, 3);
    expect(keys).toHaveLength(3);
    expect([...keys].sort()).toEqual(keys);
    expect(new Set(keys).size).toBe(3);
    for (const key of keys) expect(key).toMatch(POSITION);
  });
});
