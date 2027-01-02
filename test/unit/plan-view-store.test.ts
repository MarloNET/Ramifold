import { describe, expect, it } from "vitest";
import type { NodeDetailDto, PlanViewDto, TreeNodeDto } from "../../src/shared/api-schemas";
import { createPlanViewStore, siblingPlace } from "../../src/web/state/plan-view-store";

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

describe("plan view store deleted node state (DER-61-02, DER-61-03)", () => {
  const nodes = [treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 1), treeNode(GRANDCHILD, CHILD, 2, 0)];

  it("marks only the selected node as gone and clears the mark when selection changes", () => {
    const store = loadedStore(nodes);
    store.select(CHILD);
    store.nodeGone(PLAN, GRANDCHILD);
    store.nodeGone("other-plan", CHILD);
    expect(store.getState().goneNodeId).toBeNull();
    store.nodeGone(PLAN, CHILD);
    expect(store.getState().goneNodeId).toBe(CHILD);
    store.select(GRANDCHILD);
    expect(store.getState().goneNodeId).toBeNull();
  });

  it("reloading the tree retains selection, detail and gone state while removing deleted expansion ids", () => {
    const store = loadedStore(nodes);
    store.select(CHILD);
    store.setNode(PLAN, detail(CHILD, CHILD));
    store.setExpanded(new Set([ROOT, CHILD, GRANDCHILD]));
    store.nodeGone(PLAN, CHILD);
    const shown = store.getState().node;
    const before = store.getState().view!.nodes;
    const reloaded = { ...store.getState().view!, nodes: [treeNode(ROOT, null, 0, 0)] };

    store.treeReloaded("other-plan", reloaded);
    expect(store.getState().view?.nodes).toBe(before);
    store.treeReloaded("other-plan", { ...reloaded, planId: "other-plan" });
    expect(store.getState().view?.nodes).toBe(before);
    store.treeReloaded(PLAN, reloaded);

    expect(store.getState().view).toEqual(reloaded);
    expect(store.getState().selectedNodeId).toBe(CHILD);
    expect(store.getState().node).toBe(shown);
    expect(store.getState().goneNodeId).toBe(CHILD);
    expect([...store.getState().expandedIds]).toEqual([ROOT]);
  });

  it("resets the gone mark when loading starts, a new tree is loaded, or a node is added or deleted", () => {
    const store = loadedStore(nodes);
    store.select(CHILD);
    store.nodeGone(PLAN, CHILD);
    store.startLoading(PLAN);
    expect(store.getState().goneNodeId).toBeNull();
    store.setLoaded({ planId: PLAN, title: "Plan", createdAt: "2026-11-30T10:00:00.000Z", readOnly: null, nodes });
    store.select(CHILD);
    store.nodeGone(PLAN, CHILD);
    expect(store.getState().goneNodeId).toBe(CHILD);
    store.setLoaded({ planId: PLAN, title: "Plan", createdAt: "2026-11-30T10:00:00.000Z", readOnly: null, nodes });
    expect(store.getState().goneNodeId).toBeNull();
    expect(store.getState().selectedNodeId).toBe(ROOT);
    store.nodeGone(PLAN, ROOT);
    store.nodeAdded(PLAN, [...nodes, treeNode(NEW, CHILD, 2, 0)], NEW);
    expect(store.getState().goneNodeId).toBeNull();
    store.nodeGone(PLAN, NEW);
    store.nodeDeleted(PLAN, nodes, CHILD);
    expect(store.getState().goneNodeId).toBeNull();
  });
});

describe("plan view store reveal (#534)", () => {
  it("reveal expands the ancestors and selects the node; on the open node it keeps the loaded detail", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 1), treeNode(GRANDCHILD, CHILD, 2, 0)]);
    store.setExpanded(new Set([ROOT]));
    store.reveal(GRANDCHILD);
    expect(store.getState().selectedNodeId).toBe(GRANDCHILD);
    expect([...store.getState().expandedIds].sort()).toEqual([ROOT, CHILD].sort());
    store.setNode(PLAN, detail(GRANDCHILD, GRANDCHILD));
    store.reveal(GRANDCHILD);
    expect(store.getState().node).toEqual(detail(GRANDCHILD, GRANDCHILD));
  });

  it("the revealed node waits for the focus until it has it or another node is selected", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.reveal(CHILD);
    expect(store.getState().revealedNodeId).toBe(CHILD);
    store.revealFocused();
    expect(store.getState().revealedNodeId).toBeNull();
    store.reveal(CHILD);
    store.select(ROOT);
    expect(store.getState().revealedNodeId).toBeNull();
  });
});

describe("plan view store AI draft state (DER-58-01)", () => {
  it("sets the row mark from loaded node detail without changing selection or expansion", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.select(CHILD);
    const expanded = store.getState().expandedIds;
    store.setNode(PLAN, { ...detail(CHILD, CHILD), aiDraft: { draftId: "draft", content: "Hybrid search", createdAt: "2026-11-30T10:00:00.000Z" } });
    expect(store.getState().view?.nodes.find((item) => item.id === CHILD)?.hasAiDraft).toBe(true);
    expect(store.getState().expandedIds).toBe(expanded);
    expect(store.getState().selectedNodeId).toBe(CHILD);
  });

  it("takes the result status of the loaded node into its tree row (AL-19, DER-365-02)", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.select(CHILD);
    const fixed = detail(CHILD, CHILD);
    store.setNode(PLAN, { ...fixed, result: { ...fixed.result!, status: "fixed" } });
    expect(store.getState().view?.nodes.find((item) => item.id === CHILD)?.resultStatus).toBe("fixed");
    store.setNode(PLAN, { ...fixed, result: null });
    expect(store.getState().view?.nodes.find((item) => item.id === CHILD)?.resultStatus).toBe("open");
    expect(store.getState().view?.nodes.find((item) => item.id === ROOT)?.resultStatus).toBe("open");
  });

  it("marks a nonselected node after its own summary without replacing the selected detail", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.setNode(PLAN, detail(ROOT, ROOT));
    const shown = store.getState().node;
    store.aiDraftChanged(PLAN, CHILD, true);
    expect(store.getState().view?.nodes.find((item) => item.id === CHILD)?.hasAiDraft).toBe(true);
    expect(store.getState().node).toBe(shown);
  });
});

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

describe("plan view store nodeMoved (UI-003 Move up / Move down)", () => {
  const SIBLING = "01JS1BL1NG0000000000000000";
  const numberedDetail = (id: string, number: string): NodeDetailDto => {
    const shown = detail(id, id);
    return { ...shown, node: { ...shown.node, number } };
  };
  const numbered = (node: TreeNodeDto, number: string): TreeNodeDto => ({ ...node, number });

  it("replaces the tree, keeps the selection and the loaded detail, with the new number of the moved node", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 2), numbered(treeNode(SIBLING, ROOT, 1, 0), "1"), numbered(treeNode(CHILD, ROOT, 1, 0), "2")]);
    store.select(CHILD);
    store.setNode(PLAN, numberedDetail(CHILD, "2"));
    const tree = [treeNode(ROOT, null, 0, 2), numbered(treeNode(CHILD, ROOT, 1, 0), "1"), numbered(treeNode(SIBLING, ROOT, 1, 0), "2")];

    store.nodeMoved(PLAN, tree, CHILD);

    const state = store.getState();
    expect(state.view?.nodes).toEqual(tree);
    expect(state.selectedNodeId).toBe(CHILD);
    expect(state.node?.node).toMatchObject({ id: CHILD, number: "1" });
    expect(state.node?.chat).toEqual({ chatId: null, entries: [] });
  });

  it("expands every ancestor of the moved node, so that it stays visible", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 1), treeNode(GRANDCHILD, CHILD, 2, 0)]);
    store.setExpanded(new Set());
    store.nodeMoved(PLAN, [treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 1), treeNode(GRANDCHILD, CHILD, 2, 0)], GRANDCHILD);
    expect([...store.getState().expandedIds].sort()).toEqual([ROOT, CHILD].sort());
  });

  it("ignores the answer for a plan that is no longer open", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    const before = store.getState().view;
    store.nodeMoved("01JOTHERPLAN00000000000000", [treeNode(ROOT, null, 0, 0)], CHILD);
    expect(store.getState().view).toBe(before);
  });
});

describe("siblingPlace (UI-003.disabled for Move up / Move down)", () => {
  const A = "01JA000000000000000000000A";
  const B = "01JB000000000000000000000B";
  const C = "01JC000000000000000000000C";
  // Pre-order: B has a child between B and C.
  const nodes = [treeNode(ROOT, null, 0, 3), treeNode(A, ROOT, 1, 0), treeNode(B, ROOT, 1, 1), treeNode(GRANDCHILD, B, 2, 0), treeNode(C, ROOT, 1, 0)];

  it("gives the 1-based position among the siblings in tree order and the number of siblings", () => {
    expect(siblingPlace(nodes, A)).toEqual({ position: 1, count: 3 });
    expect(siblingPlace(nodes, B)).toEqual({ position: 2, count: 3 });
    expect(siblingPlace(nodes, C)).toEqual({ position: 3, count: 3 });
    expect(siblingPlace(nodes, GRANDCHILD)).toEqual({ position: 1, count: 1 });
  });

  it("is null for the root and for an unknown node", () => {
    expect(siblingPlace(nodes, ROOT)).toBeNull();
    expect(siblingPlace(nodes, "01JUNKNOWN0000000000000000")).toBeNull();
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

describe("plan view store nodeDeleted (UI-007 success, DER-28-02)", () => {
  const OTHER = "01JOTHER000000000000000000";

  it("replaces the tree, selects the parent (its detail loads anew) and drops the deleted nodes from the expansion state", () => {
    const store = loadedStore([
      treeNode(ROOT, null, 0, 2),
      treeNode(CHILD, ROOT, 1, 1),
      treeNode(GRANDCHILD, CHILD, 2, 0),
      treeNode(OTHER, ROOT, 1, 0),
    ]);
    store.select(CHILD);
    const tree = [treeNode(ROOT, null, 0, 1), treeNode(OTHER, ROOT, 1, 0)];

    store.nodeDeleted(PLAN, tree, ROOT);

    const state = store.getState();
    expect(state.view?.nodes).toEqual(tree);
    expect(state.selectedNodeId).toBe(ROOT);
    expect(state.node).toBeNull();
    expect([...state.expandedIds]).toEqual([ROOT]);
  });

  it("ignores the answer for a plan that is no longer open", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.select(CHILD);
    store.nodeDeleted("01JOTHERPLAN00000000000000", [treeNode(ROOT, null, 0, 0)], ROOT);
    expect(store.getState().selectedNodeId).toBe(CHILD);
    expect(store.getState().view?.nodes).toHaveLength(2);
  });
});

describe("plan view store resultSaved (UI-004 Save as concept, DER-30-04)", () => {
  const saved = {
    result: { versionId: "01JDQ7Z8M3A6Y2W4X5V7T9R1V9", status: "concept" as const, content: "## Ziel", savedAt: "2026-11-30T10:00:00.000Z" },
    backflow: [],
  };

  it("replaces the tree and the result and backflow of the shown node; title, objective, chat and selection stay", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.select(CHILD);
    store.setNode(PLAN, detail(CHILD, CHILD));
    const expandedIds = store.getState().expandedIds;
    const tree = [treeNode(ROOT, null, 0, 1), { ...treeNode(CHILD, ROOT, 1, 0), resultStatus: "concept" as const }];

    store.resultSaved(PLAN, CHILD, { ...saved, tree }, null);

    const state = store.getState();
    expect(state.view?.nodes).toBe(tree);
    expect(state.selectedNodeId).toBe(CHILD);
    expect(state.expandedIds).toBe(expandedIds);
    expect(state.node).toEqual({ ...detail(CHILD, CHILD), result: saved.result, backflow: [] });
  });

  it("keeps the detail of another selected node and ignores the answer for a plan that is no longer open", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.select(CHILD);
    store.setNode(PLAN, detail(CHILD, CHILD));
    store.resultSaved(PLAN, ROOT, { ...saved, tree: [treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)] }, null);
    expect(store.getState().node).toEqual(detail(CHILD, CHILD));

    const view = store.getState().view;
    store.resultSaved("01JOTHERPLAN00000000000000", CHILD, { ...saved, tree: [] }, null);
    expect(store.getState().view).toBe(view);
  });

  const draft = (draftId: string) => ({ draftId, content: "Hybrid search with BM25", createdAt: "2026-11-30T10:00:00.000Z" });

  it("drops the consumed AI draft from the shown node at once, so no 'Review AI draft' shows while it loads again (DER-58-02)", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.select(CHILD);
    store.setNode(PLAN, { ...detail(CHILD, CHILD), aiDraft: draft("DRAFT1") });

    store.resultSaved(PLAN, CHILD, { ...saved, tree: [treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)] }, "DRAFT1");

    expect(store.getState().node?.aiDraft).toBeNull();
    expect(store.getState().view?.nodes.find((item) => item.id === CHILD)?.hasAiDraft).toBe(false);
  });

  it("keeps a newer AI draft and the draft when a saved result was edited", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.select(CHILD);
    store.setNode(PLAN, { ...detail(CHILD, CHILD), aiDraft: draft("DRAFT2") });
    const tree = [treeNode(ROOT, null, 0, 1), { ...treeNode(CHILD, ROOT, 1, 0), hasAiDraft: true }];

    store.resultSaved(PLAN, CHILD, { ...saved, tree }, "DRAFT1");
    expect(store.getState().node?.aiDraft).toEqual(draft("DRAFT2"));

    store.resultSaved(PLAN, CHILD, { ...saved, tree }, null);
    expect(store.getState().node?.aiDraft).toEqual(draft("DRAFT2"));
  });
});

describe("plan view store suggestionsAccepted (UI-005 Accept, DER-54-01, DER-54-05)", () => {
  const open = (id: string) => ({ suggestionId: id, title: id, objective: "", similarNode: null });

  it("replaces the tree, expands the node so the new child is visible, keeps the selection and the rest of the suggestions", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.select(CHILD);
    store.setNode(PLAN, { ...detail(CHILD, CHILD), suggestions: [open("S1"), open("S2")] });
    const tree = [treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 1), treeNode(NEW, CHILD, 2, 0)];

    store.suggestionsAccepted(PLAN, CHILD, tree, [open("S2")]);

    const state = store.getState();
    expect(state.view?.nodes).toBe(tree);
    expect(state.selectedNodeId).toBe(CHILD);
    expect(state.expandedIds.has(CHILD)).toBe(true);
    expect(state.node).toEqual({ ...detail(CHILD, CHILD), suggestions: [open("S2")] });
  });

  it("no suggestion left: the detail has none (the panel closes); an answer for another plan is ignored", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.select(CHILD);
    store.setNode(PLAN, { ...detail(CHILD, CHILD), suggestions: [open("S1")] });
    store.suggestionsAccepted("01JOTHER000000000000000000", CHILD, [], []);
    expect(store.getState().node?.suggestions).toEqual([open("S1")]);

    store.suggestionsAccepted(PLAN, CHILD, [treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 1), treeNode(NEW, CHILD, 2, 0)], []);
    expect(store.getState().node?.suggestions).toBeNull();
  });
});

describe("plan view store suggestionsDiscarded (UI-005 Discard, DER-56-01, DER-56-02)", () => {
  const open = (id: string) => ({ suggestionId: id, title: id, objective: "", similarNode: null });

  it("keeps tree, expansion and selection; the detail keeps the rest of the suggestions, none left closes the panel", () => {
    const tree = [treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)];
    const store = loadedStore(tree);
    store.select(CHILD);
    store.setNode(PLAN, { ...detail(CHILD, CHILD), suggestions: [open("S1"), open("S2"), open("S3")] });
    const { view, expandedIds } = store.getState();

    store.suggestionsDiscarded(PLAN, CHILD, [open("S1"), open("S3")]);
    expect(store.getState()).toMatchObject({ view, expandedIds, selectedNodeId: CHILD, node: { suggestions: [open("S1"), open("S3")] } });

    store.suggestionsDiscarded("01JOTHER000000000000000000", CHILD, []);
    store.suggestionsDiscarded(PLAN, ROOT, []);
    expect(store.getState().node?.suggestions).toEqual([open("S1"), open("S3")]);

    store.suggestionsDiscarded(PLAN, CHILD, []);
    expect(store.getState().node?.suggestions).toBeNull();
    expect(store.getState().view).toBe(view);
  });
});

describe("plan view visibility (TS-A-14)", () => {
  it("only shows the selected node of the opened plan, including while its detail loads", () => {
    const store = createPlanViewStore();
    const nodes = [treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)];
    expect(store.showsNode(PLAN, ROOT)).toBe(false);
    store.startLoading(PLAN);
    expect(store.showsNode(PLAN, ROOT)).toBe(false);
    store.setLoaded({ planId: PLAN, title: "Plan", createdAt: "2026-11-30T10:00:00.000Z", readOnly: null, nodes });
    expect(store.showsNode(PLAN, ROOT)).toBe(true);
    expect(store.showsNode(PLAN, CHILD)).toBe(false);
    store.select(CHILD);
    expect(store.showsNode(PLAN, CHILD)).toBe(true);
    expect(store.showsNode("other-plan", CHILD)).toBe(false);
  });

  it("returns to the initial state on close and ignores a pending node detail", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.select(CHILD);
    store.setNode(PLAN, detail(CHILD, CHILD));

    store.close();
    expect(store.getState()).toEqual(createPlanViewStore().getState());
    expect(store.showsNode(PLAN, CHILD)).toBe(false);

    store.setNode(PLAN, detail(CHILD, "Late response"));
    expect(store.getState().node).toBeNull();
  });
});

describe("plan view store node load order (bug #435, #493; REQ-071)", () => {
  it("an answer to an older node request does not replace the shown answer to a newer one", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.select(CHILD);
    const older = store.nodeLoadStarted();
    const newer = store.nodeLoadStarted();
    const newerDetail = detail(CHILD, "Newer");
    store.setNode(PLAN, newerDetail, newer);
    store.setNode(PLAN, detail(CHILD, "Older"), older);
    expect(store.getState().node).toBe(newerDetail);
  });

  it("answers that arrive in the order of their requests are all shown; an answer for another node does not count", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    const forRoot = store.nodeLoadStarted();
    store.select(CHILD);
    const first = store.nodeLoadStarted();
    const second = store.nodeLoadStarted();
    store.setNode(PLAN, detail(ROOT, "Late root"), forRoot);
    store.setNode(PLAN, detail(CHILD, "First"), first);
    expect(store.getState().node?.node.title).toBe("First");
    store.setNode(PLAN, detail(CHILD, "Second"), second);
    expect(store.getState().node?.node.title).toBe("Second");
  });

  it("the chat after an action replaces the chat of an older node request and never that of a newer one (#547)", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.select(CHILD);
    store.setNode(PLAN, detail(CHILD, "Shown"), store.nodeLoadStarted());
    const chat = { chatId: NEW, entries: [] };
    const older = store.nodeLoadStarted();
    const action = store.nodeLoadStarted();
    store.chatChanged(PLAN, ROOT, chat, action);
    expect(store.getState().node?.chat).not.toBe(chat);
    store.chatChanged(PLAN, CHILD, chat, action);
    store.setNode(PLAN, detail(CHILD, "Older"), older);
    expect(store.getState().node).toMatchObject({ node: { title: "Shown" }, chat: { chatId: NEW } });

    const lateAction = store.nodeLoadStarted();
    const newest = detail(CHILD, "Newest");
    store.setNode(PLAN, newest, store.nodeLoadStarted());
    store.chatChanged(PLAN, CHILD, chat, lateAction);
    expect(store.getState().node).toBe(newest);
  });
});

describe("plan view store aiRequestRejected (MSG-003, REQ-069)", () => {
  const rejection = { variant: "message", nodeNumber: "2.2", nodeTitle: "Embedding-Modell" } as const;

  it("keeps one MSG-003 for the selected node; a later attempt replaces or clears it", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.aiRequestRejected(PLAN, ROOT, "composer", rejection);
    expect(store.getState().aiRequestRejection).toEqual({ nodeId: ROOT, place: "composer", rejection });

    store.aiRequestRejected(PLAN, ROOT, "result", { ...rejection, variant: "request" });
    expect(store.getState().aiRequestRejection).toEqual({ nodeId: ROOT, place: "result", rejection: { ...rejection, variant: "request" } });

    store.aiRequestRejected(PLAN, ROOT, "composer", null);
    expect(store.getState().aiRequestRejection).toBeNull();
  });

  it("ignores a node that is not selected and drops MSG-003 when another node is selected", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.aiRequestRejected(PLAN, CHILD, "composer", rejection);
    expect(store.getState().aiRequestRejection).toBeNull();

    store.aiRequestRejected(PLAN, ROOT, "composer", rejection);
    store.select(CHILD);
    expect(store.getState().aiRequestRejection).toBeNull();
  });
});

describe("plan view store resultLockChecked (TechSpec 2.5 \"Check again\", 2.17 \"Gesperrt\")", () => {
  it("changes only the lock of the shown node detail", () => {
    const store = loadedStore([treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)]);
    store.resultLockChecked(PLAN, ROOT, "free");
    expect(store.getState().node).toBeNull();
    const detail = { node: { id: ROOT }, result: null, aiDraft: null, resultLock: "other_window" } as NodeDetailDto;
    store.setNode(PLAN, detail);
    store.aiDraftChanged(PLAN, ROOT, true);
    store.resultLockChecked(PLAN, CHILD, "free");
    store.resultLockChecked("other-plan", ROOT, "free");
    expect(store.getState().node).toBe(detail);
    store.resultLockChecked(PLAN, ROOT, "free");
    expect(store.getState().node).toEqual({ ...detail, resultLock: "free" });
    store.resultLockChecked(PLAN, ROOT, "this_window");
    expect(store.getState().node).toEqual({ ...detail, resultLock: "mine" });
    // The mark "Draft" of a summary that ended meanwhile stays until the node is loaded anew.
    expect(store.getState().view!.nodes[0]!.hasAiDraft).toBe(true);
  });
});

describe("plan view store draftGone (MSG-017, TechSpec v0.31 2.5, 2.17; DER-350-02)", () => {
  const nodes = [treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 1), treeNode(GRANDCHILD, CHILD, 2, 0)];

  it("marks only the selected node of the open plan; Dismiss clears the mark", () => {
    const store = loadedStore(nodes);
    store.select(CHILD);
    store.draftGone(PLAN, GRANDCHILD);
    store.draftGone("other-plan", CHILD);
    expect(store.getState().draftGoneNodeId).toBeNull();
    store.draftGone(PLAN, CHILD);
    expect(store.getState().draftGoneNodeId).toBe(CHILD);
    store.dismissDraftGone();
    expect(store.getState().draftGoneNodeId).toBeNull();
  });

  it("ends with every change of the selection, startLoading and close; a reload of the node keeps it", () => {
    const store = loadedStore(nodes);
    store.select(CHILD);
    store.draftGone(PLAN, CHILD);
    store.setNode(PLAN, detail(CHILD, CHILD));
    expect(store.getState().draftGoneNodeId).toBe(CHILD);
    store.select(GRANDCHILD);
    expect(store.getState().draftGoneNodeId).toBeNull();
    store.draftGone(PLAN, GRANDCHILD);
    store.startLoading(PLAN);
    expect(store.getState().draftGoneNodeId).toBeNull();
    store.setLoaded({ planId: PLAN, title: "Plan", createdAt: "2026-11-30T10:00:00.000Z", readOnly: null, nodes });
    store.draftGone(PLAN, ROOT);
    store.close();
    expect(store.getState().draftGoneNodeId).toBeNull();
  });
});

describe("plan view store resultDialog (UI-004 open, TechSpec 2.5, 2.17 step 5)", () => {
  const nodes = [treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)];
  const withDialog = () => {
    const store = loadedStore(nodes);
    store.select(CHILD);
    store.openResultDialog(PLAN, CHILD, "edit");
    return store;
  };

  it("names the selected node and the mode; closeResultDialog ends it", () => {
    const store = loadedStore(nodes);
    expect(store.getState().resultDialog).toBeNull();
    store.openResultDialog(PLAN, ROOT, "read");
    expect(store.getState().resultDialog).toEqual({ nodeId: ROOT, mode: "read" });
    store.openResultDialog(PLAN, ROOT, "edit");
    expect(store.getState().resultDialog).toEqual({ nodeId: ROOT, mode: "edit" });
    store.closeResultDialog();
    expect(store.getState().resultDialog).toBeNull();
  });

  it("ignores a node that is no longer selected and another plan", () => {
    const store = loadedStore(nodes);
    store.openResultDialog(PLAN, CHILD, "edit");
    store.openResultDialog("01JOTHER000000000000000000", ROOT, "edit");
    expect(store.getState().resultDialog).toBeNull();
  });

  it("ends with every change of the selection, startLoading, setLoaded and close", () => {
    const view: PlanViewDto = { planId: PLAN, title: "Plan", createdAt: "2026-11-30T10:00:00.000Z", readOnly: null, nodes };
    const ends: Array<(store: ReturnType<typeof withDialog>) => void> = [
      (store) => store.select(ROOT),
      (store) => store.nodeAdded(PLAN, [...nodes, treeNode(NEW, CHILD, 2, 0)], NEW),
      (store) => store.nodeDeleted(PLAN, [treeNode(ROOT, null, 0, 0)], ROOT),
      (store) => store.startLoading(PLAN),
      (store) => store.setLoaded(view),
      (store) => store.close(),
    ];
    for (const end of ends) {
      const store = withDialog();
      expect(store.getState().resultDialog).toEqual({ nodeId: CHILD, mode: "edit" });
      end(store);
      expect(store.getState().resultDialog).toBeNull();
    }
  });

  it("stays when the same node is selected again or its detail loads anew", () => {
    const store = withDialog();
    store.select(CHILD);
    store.setNode(PLAN, detail(CHILD, CHILD));
    expect(store.getState().resultDialog).toEqual({ nodeId: CHILD, mode: "edit" });
  });
});

describe("plan view store marker New (TechSpec 2.17)", () => {
  const SECTION = { versionId: "01JVERS10N0000000000000000", firstLine: "## Kosten" };
  const tree = [treeNode(ROOT, null, 0, 1), treeNode(CHILD, ROOT, 1, 0)];
  const marked = () => {
    const store = loadedStore(tree);
    store.select(CHILD);
    store.markNewSection(PLAN, CHILD, SECTION);
    expect(store.getState().newSection).toEqual(SECTION);
    return store;
  };

  it.each<[string, (store: ReturnType<typeof marked>) => void]>([
    ["Seen or a save without an appended section", (store) => store.clearNewSection()],
    ["another node selected", (store) => store.select(ROOT)],
    ["a node added", (store) => store.nodeAdded(PLAN, [...tree, treeNode(NEW, ROOT, 1, 0)], NEW)],
    ["the node deleted", (store) => store.nodeDeleted(PLAN, [treeNode(ROOT, null, 0, 0)], ROOT)],
    ["the plan loading again", (store) => store.startLoading(PLAN)],
    ["the plan closed", (store) => store.close()],
    ["a section saved in a node that is no longer selected", (store) => store.markNewSection(PLAN, ROOT, SECTION)],
  ])("goes with %s", (_name, act) => {
    const store = marked();
    act(store);
    expect(store.getState().newSection).toBeNull();
  });
});
