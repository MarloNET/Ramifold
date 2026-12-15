import { describe, expect, it } from "vitest";
import type { TreeNodeDto } from "../../src/shared/api-schemas";
import { countFixedNodes } from "../../src/web/screens/workspace/progress-count";
import { messages } from "../../src/web/text/messages";

// TechSpec 2.18 "Zählung", REQ-076 and the examples of AC-REQ-076-01 to -08 (initial state of story #365).

type Status = TreeNodeDto["resultStatus"];

function node(id: string, parentId: string | null, resultStatus: Status): TreeNodeDto {
  return { id, parentId, depth: 0, number: null, title: id, resultStatus, childCount: 0, descendantCount: 0, hasAiDraft: false };
}

// Root (concept), 1 (fixed), 2 (concept), 2.1 (fixed), 2.2 (fixed), 2.3 (open).
function initial(): TreeNodeDto[] {
  return [
    node("root", null, "concept"),
    node("1", "root", "fixed"),
    node("2", "root", "concept"),
    node("2.1", "2", "fixed"),
    node("2.2", "2", "fixed"),
    node("2.3", "2", "open"),
  ];
}

function withStatus(nodes: TreeNodeDto[], id: string, resultStatus: Status): TreeNodeDto[] {
  return nodes.map((item) => (item.id === id ? { ...item, resultStatus } : item));
}

describe("countFixedNodes (REQ-076)", () => {
  it("AC-REQ-076-01: counts every node with the root and the nodes with a fixed plan", () => {
    expect(countFixedNodes(initial())).toEqual({ fixed: 3, total: 6 });
  });

  it("AC-REQ-076-02: 2.3 saved as fixed plan gives 4 of 6", () => {
    expect(countFixedNodes(withStatus(initial(), "2.3", "fixed"))).toEqual({ fixed: 4, total: 6 });
  });

  it("AC-REQ-076-03: 2.2 saved as concept gives 2 of 6", () => {
    expect(countFixedNodes(withStatus(initial(), "2.2", "concept"))).toEqual({ fixed: 2, total: 6 });
  });

  it("AC-REQ-076-04: a new node below 2.3 gives 3 of 7", () => {
    expect(countFixedNodes([...initial(), node("2.3.1", "2.3", "open")])).toEqual({ fixed: 3, total: 7 });
  });

  it("AC-REQ-076-05: deleting 2 with its subtree gives 1 of 2", () => {
    const remaining = initial().filter((item) => item.id !== "2" && item.parentId !== "2");
    expect(countFixedNodes(remaining)).toEqual({ fixed: 1, total: 2 });
  });

  it("AC-REQ-076-06: AI drafts do not count (suggestions, edits and collapsing are not in the tree)", () => {
    const nodes = initial().map((item) => (item.id === "2.3" ? { ...item, hasAiDraft: true } : item));
    expect(countFixedNodes(nodes)).toEqual({ fixed: 3, total: 6 });
  });

  it("AC-REQ-076-07: two accepted suggestions below 2.3 give 3 of 8", () => {
    expect(countFixedNodes([...initial(), node("2.3.1", "2.3", "open"), node("2.3.2", "2.3", "open")])).toEqual({
      fixed: 3,
      total: 8,
    });
  });

  it("AC-REQ-076-08: a new plan gives 0 of 1, its root saved as fixed plan 1 of 1", () => {
    expect(countFixedNodes([node("root", null, "open")])).toEqual({ fixed: 0, total: 1 });
    expect(countFixedNodes([node("root", null, "fixed")])).toEqual({ fixed: 1, total: 1 });
  });

  it("writes the counter as '<x> of <n> fixed'", () => {
    expect(messages["UI-003.progressCount"](3, 6)).toBe("3 of 6 fixed");
  });
});
