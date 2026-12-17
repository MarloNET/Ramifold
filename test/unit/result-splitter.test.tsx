import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ResultSplitter, SPLITTER_DOUBLE_CLICK_WIDTH, splitterKeyWidth } from "../../src/web/screens/workspace/ResultSplitter";

// ResultSplitter (TechSpec 2.19 "Trenner", AL-21; DER-367-01): the pattern "Window Splitter" with its attributes, the
// keys (← wider by 16 px, → narrower by 16 px, with Shift 64 px, Home 320, End 640), the limits 320 to 640 and the
// double click (400). Component test without DOM (TechSpec 6, N-34): the markup and the width of every key; pointer
// dragging, focus and remembering are checked in test/e2e/layout-settings.spec.ts.

const noop = () => undefined;

describe("ResultSplitter markup (DER-367-01)", () => {
  it("is a focusable vertical separator named Resize result with the limits 320 and 640 and the current width", () => {
    const html = renderToStaticMarkup(<ResultSplitter width={480} onResize={noop} />);
    expect(html).toContain('role="separator"');
    expect(html).toContain('aria-orientation="vertical"');
    expect(html).toContain('aria-valuemin="320"');
    expect(html).toContain('aria-valuemax="640"');
    expect(html).toContain('aria-valuenow="480"');
    expect(html).toContain('aria-label="Resize result"');
    expect(html).toContain('tabindex="0"');
  });
});

describe("splitterKeyWidth (TechSpec 2.19 \"Trenner\", AL-21)", () => {
  it("← makes the result 16 px wider, with Shift 64 px", () => {
    expect(splitterKeyWidth("ArrowLeft", false, 400)).toBe(416);
    expect(splitterKeyWidth("ArrowLeft", true, 400)).toBe(464);
  });

  it("→ makes the result 16 px narrower, with Shift 64 px", () => {
    expect(splitterKeyWidth("ArrowRight", false, 400)).toBe(384);
    expect(splitterKeyWidth("ArrowRight", true, 400)).toBe(336);
  });

  it("Home sets 320, End sets 640", () => {
    expect(splitterKeyWidth("Home", false, 480)).toBe(320);
    expect(splitterKeyWidth("End", false, 480)).toBe(640);
  });

  it("stays within 320 to 640 at the limits", () => {
    expect(splitterKeyWidth("ArrowLeft", false, 632)).toBe(640);
    expect(splitterKeyWidth("ArrowLeft", true, 640)).toBe(640);
    expect(splitterKeyWidth("ArrowRight", false, 328)).toBe(320);
    expect(splitterKeyWidth("ArrowRight", true, 320)).toBe(320);
  });

  it("ignores every other key", () => {
    for (const key of ["ArrowUp", "ArrowDown", "Enter", " ", "Tab", "a"]) expect(splitterKeyWidth(key, false, 400)).toBeNull();
  });
});

describe("double click (DER-367-01)", () => {
  it("sets 400", () => {
    expect(SPLITTER_DOUBLE_CLICK_WIDTH).toBe(400);
  });
});
