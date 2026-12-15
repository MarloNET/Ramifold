import { describe, expect, it } from "vitest";
import { modalClassName } from "../../src/web/components/ModalDialog";

// TechSpec 2.19 "Dialoge" (DER-362-01): `ModalDialog` carries its size s/m/l as a class on the modal; the widths per
// size and layout tier, the focus and ESC are checked in the browser (TechSpec 6 "Komponententest", N-34; E2E
// dialog-sizes.spec.ts). React Aria's `Modal` renders nothing without a DOM, so the class decision is tested here.

describe("ModalDialog", () => {
  it.each(["s", "m", "l"] as const)("a dialog of size %s gets the class modal--%s", (size) => {
    expect(modalClassName("dialog", size)).toBe(`modal modal--${size}`);
  });

  it("the panel variant has its own width and no size class", () => {
    expect(modalClassName("panel", "s")).toBe("modal modal--panel");
  });
});
