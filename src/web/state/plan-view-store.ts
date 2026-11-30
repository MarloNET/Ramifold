import { useSyncExternalStore } from "react";
import type { NodeDetailDto, PlanViewDto, TreeNodeDto } from "../../shared/api-schemas";

// The opened plan of this window (TechSpec 4.3, 2.4): loaded tree, selected node and expansion state. Only in the
// memory of the window; nothing is saved (REQ-009). The node detail of the selected node is loaded on each selection.

export type PlanViewState = {
  /** Plan being opened or open; null on the project list. */
  planId: string | null;
  /** null while "Loading plan…". */
  view: PlanViewDto | null;
  selectedNodeId: string | null;
  expandedIds: ReadonlySet<string>;
  /** Detail of the selected node; null while "Loading node…" (TechSpec 2.4). */
  node: NodeDetailDto | null;
};

type Listener = () => void;

export type PlanViewStore = ReturnType<typeof createPlanViewStore>;

export function createPlanViewStore() {
  let state: PlanViewState = { planId: null, view: null, selectedNodeId: null, expandedIds: new Set(), node: null };
  const listeners = new Set<Listener>();
  const set = (next: Partial<PlanViewState>) => {
    state = { ...state, ...next };
    for (const listener of listeners) listener();
  };
  return {
    getState: () => state,
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** Opening starts: the tree shows "Loading plan…", the node area is empty. */
    startLoading(planId: string) {
      set({ planId, view: null, selectedNodeId: null, expandedIds: new Set(), node: null });
    },
    /** After opening the root node is selected and all nodes are expanded (UI-001 "Vorhaben öffnen", DER-19-02). */
    setLoaded(view: PlanViewDto) {
      if (view.planId !== state.planId) return;
      const root = view.nodes.find((node) => node.parentId === null) ?? null;
      const expandedIds = new Set(view.nodes.filter((node) => node.childCount > 0).map((node) => node.id));
      set({ view, selectedNodeId: root?.id ?? null, expandedIds, node: null });
    },
    /** Selecting a node opens it: the node area shows "Loading node…" until its detail is set. */
    select(nodeId: string) {
      if (nodeId === state.selectedNodeId) return;
      set({ selectedNodeId: nodeId, node: null });
    },
    /** The loaded detail; a late answer for a node that is no longer selected is dropped. */
    setNode(planId: string, node: NodeDetailDto) {
      if (planId !== state.planId || node.node.id !== state.selectedNodeId) return;
      set({ node });
    },
    /**
     * A node was added (UI-006 "Add child", TechSpec 2.4): the tree of the answer replaces the loaded one, all ancestors
     * are expanded so that the new node is visible, and the new node is selected (its detail loads like on selection).
     */
    nodeAdded(planId: string, tree: TreeNodeDto[], nodeId: string) {
      if (planId !== state.planId || state.view === null) return;
      const parentById = new Map(tree.map((node) => [node.id, node.parentId]));
      const expandedIds = new Set(state.expandedIds);
      for (let id = parentById.get(nodeId) ?? null; id !== null; id = parentById.get(id) ?? null) expandedIds.add(id);
      set({ view: { ...state.view, nodes: tree }, expandedIds, selectedNodeId: nodeId, node: null });
    },
    /**
     * A node was renamed (UI-006 "Rename", TechSpec 2.4): the tree of the answer replaces the loaded one; the shown node
     * gets the new title without reloading, so selection, expansion, result and chat stay. The root title is the plan
     * title.
     */
    nodeRenamed(planId: string, tree: TreeNodeDto[], nodeId: string) {
      if (planId !== state.planId || state.view === null) return;
      const renamed = tree.find((node) => node.id === nodeId);
      if (renamed === undefined) return;
      const title = renamed.parentId === null ? renamed.title : state.view.title;
      const node = state.node?.node.id === nodeId ? { ...state.node, node: { ...state.node.node, title: renamed.title } } : state.node;
      set({ view: { ...state.view, title, nodes: tree }, node });
    },
    /**
     * The objective of a node was changed (UI-006 "Edit objective", TechSpec 2.4): the tree of the answer replaces the
     * loaded one; the shown node gets the new objective without reloading, so selection, expansion, result and chat stay.
     */
    objectiveChanged(planId: string, tree: TreeNodeDto[], nodeId: string, objective: string) {
      if (planId !== state.planId || state.view === null) return;
      const node = state.node?.node.id === nodeId ? { ...state.node, node: { ...state.node.node, objective } } : state.node;
      set({ view: { ...state.view, nodes: tree }, node });
    },
    setExpanded(expandedIds: ReadonlySet<string>) {
      set({ expandedIds });
    },
  };
}

export const planViewStore = createPlanViewStore();

export function usePlanViewState<T>(select: (state: PlanViewState) => T, store: PlanViewStore = planViewStore): T {
  return useSyncExternalStore(store.subscribe, () => select(store.getState()));
}
