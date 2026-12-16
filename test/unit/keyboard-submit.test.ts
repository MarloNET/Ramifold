import { describe, expect, it } from "vitest";
import { isSubmitKey, type SubmitKeyEvent } from "../../src/web/components/keyboard-submit";

// TechSpec 2.7 "Eingabe und Senden" (A-UX-24, DER-360-01 to -03): "enter" is Enter without Shift, Ctrl, Alt and Meta;
// "mod_enter" is Enter with Ctrl or Meta; never during an IME composition (`isComposing`, or `keyCode` 229 as Safari
// reports the key that ends a composition, Baseline v0.10 section 6).

const key = (overrides: Partial<SubmitKeyEvent> = {}): SubmitKeyEvent => ({
  key: "Enter",
  shiftKey: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  isComposing: false,
  keyCode: 13,
  ...overrides,
});

describe("isSubmitKey(event, \"enter\")", () => {
  it("is true for plain Enter", () => {
    expect(isSubmitKey(key(), "enter")).toBe(true);
  });

  it.each([["shiftKey"], ["ctrlKey"], ["altKey"], ["metaKey"]] as const)("is false for Enter with %s", (modifier) => {
    expect(isSubmitKey(key({ [modifier]: true }), "enter")).toBe(false);
  });

  it.each(["a", "Tab", " ", "NumpadEnter"])("is false for the key %j", (name) => {
    expect(isSubmitKey(key({ key: name }), "enter")).toBe(false);
  });

  it("is false during an IME composition (isComposing)", () => {
    expect(isSubmitKey(key({ isComposing: true }), "enter")).toBe(false);
  });

  it("is false for keyCode 229 even with isComposing false (Safari ends a composition so)", () => {
    expect(isSubmitKey(key({ keyCode: 229 }), "enter")).toBe(false);
  });
});

describe("isSubmitKey(event, \"mod_enter\")", () => {
  it.each([["ctrlKey"], ["metaKey"]] as const)("is true for Enter with %s", (modifier) => {
    expect(isSubmitKey(key({ [modifier]: true }), "mod_enter")).toBe(true);
  });

  it("is false for plain Enter (a line break)", () => {
    expect(isSubmitKey(key(), "mod_enter")).toBe(false);
  });

  it("is false for Shift+Enter", () => {
    expect(isSubmitKey(key({ shiftKey: true }), "mod_enter")).toBe(false);
  });

  it("is false for Ctrl with another key", () => {
    expect(isSubmitKey(key({ key: "s", ctrlKey: true }), "mod_enter")).toBe(false);
  });

  it("is false during an IME composition (isComposing or keyCode 229)", () => {
    expect(isSubmitKey(key({ ctrlKey: true, isComposing: true }), "mod_enter")).toBe(false);
    expect(isSubmitKey(key({ metaKey: true, keyCode: 229 }), "mod_enter")).toBe(false);
  });
});
