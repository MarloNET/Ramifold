import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AppHeader } from "../../src/web/components/AppHeader";

// "Export" in the header of UI-003 (TechSpec 2.13, 2.16; DESIGN.md icon `download` with text; DER-66-04): only in the
// workspace, `aria-disabled` (still focusable) while the plan is read-only or Ramifold no longer runs.

const exportButton = (html: string) => /<button[^>]*>(?:(?!<\/button>)[\s\S])*Export<\/button>/.exec(html)?.[0] ?? null;

function header(options: { connected?: boolean; readOnly?: boolean; workspace?: boolean }) {
  const { connected = true, readOnly = false, workspace = true } = options;
  return renderToStaticMarkup(
    <AppHeader
      instance={null}
      simulated={false}
      connected={connected}
      workspace={workspace ? { planTitle: "Eigenes produktives RAG", readOnly, onExport: () => undefined } : undefined}
      onDataNotice={() => undefined}
    />,
  );
}

describe("AppHeader Export", () => {
  it("shows the button Export with symbol download in UI-003, enabled while the plan is writable and Ramifold runs", () => {
    const button = exportButton(header({}));
    expect(button).not.toBeNull();
    expect(button).toContain('data-icon="export"');
    expect(button).not.toContain("aria-disabled");
  });

  it.each([
    ["read-only", { readOnly: true }],
    ["server-down", { connected: false }],
  ])("DER-66-04: in the state %s the button is aria-disabled", (_state, options) => {
    expect(exportButton(header(options))).toContain('aria-disabled="true"');
  });

  it("is not shown in UI-001", () => {
    expect(exportButton(header({ workspace: false }))).toBeNull();
  });
});
