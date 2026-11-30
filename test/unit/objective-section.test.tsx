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

  it("an empty objective appears as No objective.", () => {
    expect(renderToStaticMarkup(<ObjectiveSection objective="" />)).toContain("No objective.");
  });
});
