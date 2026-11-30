import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ObjectiveSection } from "../../src/web/screens/workspace/ObjectiveSection";

// ObjectiveSection shows the objective of the node; empty: "No objective." (UI-003.empty, DER-23-02).

describe("ObjectiveSection", () => {
  it("shows the heading Objective and the given objective", () => {
    const html = renderToStaticMarkup(<ObjectiveSection objective="Produktives RAG für interne Dokumente planen" />);
    expect(html).toContain("Objective");
    expect(html).toContain("Produktives RAG für interne Dokumente planen");
    expect(html).not.toContain("No objective.");
  });

  it("shows the objective as Markdown (REQ-048)", () => {
    const html = renderToStaticMarkup(<ObjectiveSection objective={"Kriterien:\n\n- **Qualität**\n- `Lizenz`"} />);
    expect(html).toContain('<div class="markdown">');
    expect(html).toContain("<li><strong>Qualität</strong></li>");
    expect(html).toContain("<li><code>Lizenz</code></li>");
  });

  it("an empty objective appears as No objective.", () => {
    expect(renderToStaticMarkup(<ObjectiveSection objective="" />)).toContain("No objective.");
  });
});
