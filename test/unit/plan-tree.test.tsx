import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { TreeNodeDto } from "../../src/shared/api-schemas";
import { PlanTree } from "../../src/web/screens/workspace/PlanTree";

// PlanTree with `compact` (collapsed tree area of 52 px, TechSpec 2.19 "Eingeklappt", DER-353-04): every row stays a
// `row` with its full accessible name; the tree is marked compact for the CSS that shows only the status symbols.

const NODES: TreeNodeDto[] = [
  { id: "r", parentId: null, number: null, title: "Eigenes produktives RAG", depth: 0, resultStatus: "concept", hasAiDraft: false, childCount: 1, descendantCount: 1 },
  { id: "a", parentId: "r", number: "1", title: "Embedding-Modell", depth: 1, resultStatus: "fixed", hasAiDraft: false, childCount: 0, descendantCount: 0 },
];

const render = (compact?: boolean) =>
  renderToStaticMarkup(
    <PlanTree
      planId="p"
      nodes={NODES}
      selectedNodeId="a"
      expandedIds={new Set(["r"])}
      onSelect={() => undefined}
      onExpandedChange={() => undefined}
      compact={compact}
    />,
  );

describe("PlanTree compact", () => {
  it("DER-353-04: rows keep their role and full name, without indentation, and the tree is marked compact", () => {
    const html = render(true);
    expect(html).toMatch(/class="plan-tree"[^>]*data-compact="true"|data-compact="true"[^>]*class="plan-tree"/);
    expect(html.match(/role="row"/g)).toHaveLength(2);
    expect(html).toContain('aria-label="1 Embedding-Modell, Fixed plan"');
    expect(html).not.toContain("padding-inline-start");
    expect(html).toContain('data-status="fixed"');
  });

  it("without compact: not marked, rows indented by depth", () => {
    const html = render();
    expect(html).not.toContain("data-compact");
    expect(html).toContain("padding-inline-start:24px");
  });
});
