import { describe, expect, it } from "vitest";
import type { NodeDetailDto, PlanViewDto, TreeNodeDto } from "../../src/shared/api-schemas";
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

function detail(id: string, title: string): NodeDetailDto {
  return {
    node: { id, parentId: ROOT, depth: 1, number: "1", title, objective: "Objective" },
    result: { versionId: "01JRESULT00000000000000000", status: "concept", content: "Result", savedAt: "2026-11-30T10:00:00.000Z" },
    backflow: [],
    chat: { chatId: null, entries: [] },
    aiDraft: null,
    suggestions: null,
    resultLock: "free",
    aiRequest: null,
    readOnly: null,
  };
}

describe("plan view store nodeRenamed (UI-006 Rename, DER-25-02)", () => {
  const renamedTree = () => {
    const child = { ...treeNode(CHILD, ROOT, 1, 0), title: "Renamed" };
    return [treeNode(ROOT, null, 0, 1), child];
  };

  it("replaces the tree and the title of the shown node; selection, expansion and the rest of the detail stay", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.select(CHILD);
    store.setNode(PLAN, detail(CHILD, CHILD));
    const expandedIds = store.getState().expandedIds;

    store.nodeRenamed(PLAN, renamedTree(), CHILD);

    const state = store.getState();
    expect(state.view?.nodes.map((n) => n.title)).toEqual([ROOT, "Renamed"]);
    expect(state.selectedNodeId).toBe(CHILD);
    expect(state.expandedIds).toBe(expandedIds);
    expect(state.node).toEqual({ ...detail(CHILD, "Renamed") });
    expect(state.view?.title).toBe("Plan");
  });

  it("renaming the root renames the plan (page title and breadcrumb)", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 0)]);
    store.nodeRenamed(PLAN, [{ ...treeNode(ROOT, null, 0, 0), title: "New plan title" }], ROOT);
    expect(store.getState().view?.title).toBe("New plan title");
  });

  it("keeps the detail of another selected node and ignores the answer for a plan that is no longer open", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.select(CHILD);
    store.setNode(PLAN, detail(CHILD, CHILD));
    store.nodeRenamed(PLAN, [{ ...treeNode(ROOT, null, 0, 1), title: "Root" }, treeNode(CHILD, ROOT, 1, 0)], ROOT);
    expect(store.getState().node).toEqual(detail(CHILD, CHILD));

    store.nodeRenamed("01JOTHERPLAN00000000000000", renamedTree(), CHILD);
    expect(store.getState().view?.nodes.map((n) => n.title)).toEqual(["Root", CHILD]);
  });
});

describe("plan view store objectiveChanged (UI-006 Edit objective, DER-26-02)", () => {
  it("replaces the tree and the objective of the shown node; title, number, result, chat and selection stay", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.select(CHILD);
    store.setNode(PLAN, detail(CHILD, CHILD));
    const expandedIds = store.getState().expandedIds;
    const tree = [treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)];

    store.objectiveChanged(PLAN, tree, CHILD, "New objective");

    const state = store.getState();
    expect(state.view?.nodes).toBe(tree);
    expect(state.selectedNodeId).toBe(CHILD);
    expect(state.expandedIds).toBe(expandedIds);
    expect(state.node).toEqual({ ...detail(CHILD, CHILD), node: { ...detail(CHILD, CHILD).node, objective: "New objective" } });
    expect(state.view?.title).toBe("Plan");
  });

  it("keeps the detail of another selected node and ignores the answer for a plan that is no longer open", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.select(CHILD);
    store.setNode(PLAN, detail(CHILD, CHILD));
    store.objectiveChanged(PLAN, [treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)], ROOT, "Root objective");
    expect(store.getState().node).toEqual(detail(CHILD, CHILD));

    const view = store.getState().view;
    store.objectiveChanged("01JOTHERPLAN00000000000000", [], CHILD, "Other");
    expect(store.getState().view).toBe(view);
    expect(store.getState().node).toEqual(detail(CHILD, CHILD));
  });
});
