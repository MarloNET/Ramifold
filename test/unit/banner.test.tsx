import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AgentFindingBanner, Banner, BANNER_ICON } from "../../src/web/components/Banner";
import { messages } from "../../src/web/text/messages";

// TechSpec 2.16 "Banner" (Design v0.4.4, DL-04): the symbol depends only on the variant, success has none.

describe("Banner", () => {
  it("BANNER_ICON: error -> error, warn -> warning, info -> info, success -> null", () => {
    expect(BANNER_ICON).toEqual({ error: "error", warn: "warning", info: "info", success: null });
  });

  it("a success banner renders no element with data-icon", () => {
    const html = renderToStaticMarkup(<Banner variant="success">Exported</Banner>);
    expect(html).not.toContain("data-icon");
    expect(html).toContain('role="status"');
  });

  it.each([
    ["error", "error", "alert"],
    ["warn", "warning", "alert"],
    ["info", "info", "status"],
  ] as const)("a %s banner shows the symbol %s and has role %s", (variant, icon, role) => {
    const html = renderToStaticMarkup(<Banner variant={variant}>Text</Banner>);
    expect(html.match(/data-icon="([^"]+)"/g)).toEqual([`data-icon="${icon}"`]);
    expect(html).toContain(`role="${role}"`);
    expect(html).toContain(`data-variant="${variant}"`);
    expect(html).toContain("Text");
  });
});

// MSG-001 after the start (TechSpec 2.3, 2.16; DER-35-01, DER-35-06): only for not_found and too_old.
describe("AgentFindingBanner", () => {
  it.each([
    ["not_found", messages["MSG-001.startNotFound"]],
    ["too_old", messages["MSG-001.tooOld"]],
  ] as const)("shows MSG-001 as an error banner with circle-x for %s", (status, text) => {
    const html = renderToStaticMarkup(<AgentFindingBanner status={status} />);
    expect(html).toContain('role="alert"');
    expect(html).toContain('data-variant="error"');
    expect(html.match(/data-icon="([^"]+)"/g)).toEqual(['data-icon="error"']);
    expect(html).toContain(text.replaceAll('"', "&quot;"));
  });

  it.each(["checking", "ok", null] as const)("shows nothing for %s", (status) => {
    expect(renderToStaticMarkup(<AgentFindingBanner status={status} />)).toBe("");
  });

  it("uses the wording of the UI/UX Design (MSG-001, start variants)", () => {
    expect(messages["MSG-001.startNotFound"]).toBe(
      "Claude Code was not found. Install Claude Code, then send your message again. If Ramifold still cannot find it, start Ramifold again from a new terminal. Planning without AI still works.",
    );
    expect(messages["MSG-001.tooOld"]).toBe(
      'Claude Code is too old. Ramifold needs version v2.1.248 or newer. Planning without AI still works. To use AI, open a terminal and run "claude update", then send your message again.',
    );
  });
});
