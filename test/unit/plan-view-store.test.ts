import { describe, expect, it } from "vitest";
import type { PlanViewDto, TreeNodeDto } from "../../src/shared/api-schemas";
import { createPlanViewStore } from "../../src/web/state/plan-view-store";

const PLAN = "01JPLAN0000000000000000000";
const ROOT = "01JROOT0000000000000000000";
const CHILD = "01JCH1LD000000000000000000";
const GRANDCHILD = "01JGRANDCH1LD0000000000000";
const NEW = "01JNEW0000000000000000000A";

function treeNode(id: string, parentId: string | null, depth: number, childCount: number): TreeNodeDto {
  return {
    id,
    parentId,
    depth,
    number: depth === 0 ? null : String(depth),
    title: id,
    resultStatus: "open",
    childCount,
    descendantCount: childCount,
    hasAiDraft: false,
  };
}

function loadedStore(nodes: TreeNodeDto[]) {
  const store = createPlanViewStore();
  const view: PlanViewDto = { planId: PLAN, title: "Plan", createdAt: "2026-11-30T10:00:00.000Z", readOnly: null, nodes };
  store.startLoading(PLAN);
  store.setLoaded(view);
  return store;
}

describe("plan view store nodeAdded", () => {
  it("expands every collapsed ancestor so that the new node is visible and selects it", () => {
    const store = loadedStore([
      treeNode(ROOT, null, 0, 1),
      treeNode(CHILD, ROOT, 1, 1),
      treeNode(GRANDCHILD, CHILD, 2, 0),
    ]);
    store.setExpanded(new Set());

    store.nodeAdded(
      PLAN,
      [treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 1), treeNode(GRANDCHILD, CHILD, 2, 1), treeNode(NEW, GRANDCHILD, 3, 0)],
      NEW,
    );

    const state = store.getState();
    expect([...state.expandedIds].sort()).toEqual([ROOT, CHILD, GRANDCHILD].sort());
    expect(state.selectedNodeId).toBe(NEW);
    expect(state.node).toBeNull();
  });

  it("keeps other expansion state unchanged", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 1), treeNode(GRANDCHILD, CHILD, 2, 0)]);
    store.setExpanded(new Set([CHILD]));

    store.nodeAdded(
      PLAN,
      [treeNode(ROOT, null, 0, 2), treeNode(CHILD, ROOT, 1, 1), treeNode(GRANDCHILD, CHILD, 2, 0), treeNode(NEW, ROOT, 1, 0)],
      NEW,
    );

    expect([...store.getState().expandedIds].sort()).toEqual([ROOT, CHILD].sort());
  });

  it("ignores the answer for a plan that is no longer open", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 0)]);
    store.nodeAdded("01JOTHERPLAN00000000000000", [treeNode(ROOT, null, 0, 1), treeNode(NEW, ROOT, 1, 0)], NEW);
    expect(store.getState().selectedNodeId).toBe(ROOT);
  });
});
