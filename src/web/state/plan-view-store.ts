import { useSyncExternalStore } from "react";
import type { ChatViewDto, NodeDetailDto, PlanViewDto, ResultLockedDetailsDto, SuggestionDto, TreeNodeDto } from "../../shared/api-schemas";

// The opened plan of this window (TechSpec 4.3, 2.4): loaded tree, selected node and expansion state. Only in the
// memory of the window; nothing is saved (REQ-009). The node detail of the selected node is loaded on each selection.

export type PlanViewState = {
  /** Plan being opened or open; null on the project list. */
  planId: string | null;
  /** null while "Loading plan…". */
  view: PlanViewDto | null;
  selectedNodeId: string | null;
  /** Selected node rejected by the server because it was deleted in another window (MSG-004). */
  goneNodeId: string | null;
  expandedIds: ReadonlySet<string>;
  /** The node opened through a reference in the chat that still gets the focus (#534); null once it has it. */
  revealedNodeId: string | null;
  /** Detail of the selected node; null while "Loading node…" (TechSpec 2.4). */
  node: NodeDetailDto | null;
  /** MSG-003, MSG-018 or MSG-019 of the last AI action on the selected node that was not sent; null without one or after a node change. */
  aiRequestRejection: AiRequestRejectionNotice | null;
  /**
   * The selected node whose AI draft was discarded in another window before this window used it (`409 ai_draft_gone`,
   * MSG-017 in the banner strip, TechSpec v0.31 2.5, 2.17); null without one or after a change of the selection.
   */
  draftGoneNodeId: string | null;
  /**
   * UI-004 open over the selected node (TechSpec 2.5 "Öffnen eines Knotens"); null while closed and after every change of
   * the selection.
   */
  resultDialog: ResultDialog | null;
  /**
   * The section this window appended and saved last in the selected node (marker "New", TechSpec 2.17, A-UX-33); null
   * without one, after "Seen", after every change of the selection and after every other save of this window.
   */
  newSection: NewSection | null;
};

/** `versionId`: the version saved with the section; `firstLine`: its first line that is not empty. */
export type NewSection = { versionId: string; firstLine: string };

export type ResultDialog = { nodeId: string; mode: "read" | "edit" };

/**
 * What MSG-003 names: the variant of the rejected action and number and title of the node of the running request.
 * `references`: MSG-018, a node the message refers to was moved or deleted (#534).
 * `deletedReference`: MSG-019, the message refers to a node that the loaded tree no longer has (#536).
 */
export type AiRequestRejection = { variant: "message" | "request"; nodeNumber: string | null; nodeTitle: string } | { variant: "references" } | { variant: "deletedReference" };

/**
 * MSG-003 at the place of the rejected action (REQ-069, TechSpec 2.7 UI-003.disabled): `composer` for "Send",
 * "Suggest sub-items" and "Use in result", `result` for "Summarize with AI". One at a time: a later attempt replaces it.
 */
export type AiRequestRejectionNotice = { nodeId: string; place: "composer" | "result"; rejection: AiRequestRejection };

const noPlan = (): PlanViewState => ({
  planId: null,
  view: null,
  selectedNodeId: null,
  goneNodeId: null,
  expandedIds: new Set(),
  revealedNodeId: null,
  node: null,
  aiRequestRejection: null,
  draftGoneNodeId: null,
  resultDialog: null,
  newSection: null,
});

type Listener = () => void;

export type PlanViewStore = ReturnType<typeof createPlanViewStore>;

export function createPlanViewStore() {
  let state = noPlan();
  const listeners = new Set<Listener>();
  const set = (next: Partial<PlanViewState>) => {
    state = { ...state, ...next };
    for (const listener of listeners) listener();
  };
  const showsNode = (planId: string, nodeId: string) => state.planId === planId && state.selectedNodeId === nodeId;
  const select = (nodeId: string) => {
    if (nodeId === state.selectedNodeId) return;
    set({ selectedNodeId: nodeId, goneNodeId: null, revealedNodeId: null, node: null, aiRequestRejection: null, draftGoneNodeId: null, resultDialog: null, newSection: null });
  };
  /** Numbers of the node requests of this window: the last one started, and the one whose answer is shown (#435, #493). */
  const nodeLoads = { started: 0, shown: 0 };
  return {
    showsNode,
    /** Before `GET …/nodes/:nodeId`: the number of the request, for `setNode` with its answer. */
    nodeLoadStarted: () => ++nodeLoads.started,
    close() {
      set(noPlan());
    },
    getState: () => state,
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** Opening starts: the tree shows "Loading plan…", the node area is empty. */
    startLoading(planId: string) {
      set({ planId, view: null, selectedNodeId: null, goneNodeId: null, expandedIds: new Set(), node: null, aiRequestRejection: null, draftGoneNodeId: null, resultDialog: null, newSection: null });
    },
    /** After opening the root node is selected and all nodes are expanded (UI-001 "Vorhaben öffnen", DER-19-02). */
    setLoaded(view: PlanViewDto) {
      if (view.planId !== state.planId) return;
      const root = view.nodes.find((node) => node.parentId === null) ?? null;
      const expandedIds = new Set(view.nodes.filter((node) => node.childCount > 0).map((node) => node.id));
      set({ view, selectedNodeId: root?.id ?? null, goneNodeId: null, expandedIds, node: null, aiRequestRejection: null, draftGoneNodeId: null, resultDialog: null, newSection: null });
    },
    /** Selecting a node opens it: the node area shows "Loading node…" until its detail is set. */
    select,
    /**
     * A link to a node in the chat (#534): like `select`, and its ancestors are expanded so that its row is visible and
     * can take the focus, because the link goes with the old chat.
     */
    reveal(nodeId: string) {
      if (state.view === null) return;
      set({ expandedIds: withAncestors(state.expandedIds, state.view.nodes, nodeId) });
      select(nodeId);
      set({ revealedNodeId: nodeId });
    },
    /** The focus after `reveal` is set. */
    revealFocused() {
      set({ revealedNodeId: null });
    },
    /** A 404 for the selected node keeps its stale detail while MSG-004 is shown. */
    nodeGone(planId: string, nodeId: string) {
      if (planId !== state.planId || nodeId !== state.selectedNodeId) return;
      set({ goneNodeId: nodeId });
    },
    /** Refreshes the tree after a deleted-node rejection without navigating to another node. */
    treeReloaded(planId: string, view: PlanViewDto) {
      if (planId !== state.planId || view.planId !== planId) return;
      const remaining = new Set(view.nodes.map((node) => node.id));
      set({ view, expandedIds: new Set([...state.expandedIds].filter((id) => remaining.has(id))) });
    },
    /**
     * The loaded detail; a late answer for a node that is no longer selected is dropped. With `load` (from
     * `nodeLoadStarted`), an answer that arrives after the answer to a later request is older and dropped as well (REQ-071).
     */
    setNode(planId: string, node: NodeDetailDto, load?: number) {
      if (!showsNode(planId, node.node.id)) return;
      if (load !== undefined) {
        if (load <= nodeLoads.shown) return;
        nodeLoads.shown = load;
      }
      const view = state.view === null ? null : {
        ...state.view,
        // The status may have been saved in another window (AL-19, TechSpec 2.18 "Aktualität").
        nodes: state.view.nodes.map((item) =>
          item.id === node.node.id
            ? { ...item, hasAiDraft: node.aiDraft !== null, resultStatus: node.result?.status ?? ("open" as const) }
            : item,
        ),
      };
      set({ node, view });
    },
    /**
     * The chat from the answer to an action of this window (#547). `load` (from `nodeLoadStarted`, before the action)
     * keeps the order with the node requests: an older chat never replaces a newer one.
     */
    chatChanged(planId: string, nodeId: string, chat: ChatViewDto, load: number) {
      if (planId !== state.planId || state.node?.node.id !== nodeId || load <= nodeLoads.shown) return;
      nodeLoads.shown = load;
      set({ node: { ...state.node, chat } });
    },
    /** A summary completed in any window (TechSpec 2.10, 2.16), possibly while another node is selected. */
    aiDraftChanged(planId: string, nodeId: string, hasAiDraft: boolean) {
      if (planId !== state.planId || state.view === null || !state.view.nodes.some((item) => item.id === nodeId)) return;
      set({ view: { ...state.view, nodes: state.view.nodes.map((item) => item.id === nodeId ? { ...item, hasAiDraft } : item) } });
    },
    /**
     * A node was added (UI-006 "Add child", TechSpec 2.4): the tree of the answer replaces the loaded one, all ancestors
     * are expanded so that the new node is visible, and the new node is selected (its detail loads like on selection).
     */
    nodeAdded(planId: string, tree: TreeNodeDto[], nodeId: string) {
      if (planId !== state.planId || state.view === null) return;
      set({ view: { ...state.view, nodes: tree }, expandedIds: withAncestors(state.expandedIds, tree, nodeId), selectedNodeId: nodeId, goneNodeId: null, node: null, aiRequestRejection: null, draftGoneNodeId: null, resultDialog: null, newSection: null });
    },
    /**
     * A node was moved among its siblings (UI-003 "Move up"/"Move down", TechSpec 2.4): the tree of the answer replaces
     * the loaded one, all ancestors of the node are expanded so that it stays visible, and the selection stays. The
     * loaded detail stays as well, with the new number, so that the node header and the focus on the action remain.
     */
    nodeMoved(planId: string, tree: TreeNodeDto[], nodeId: string) {
      if (planId !== state.planId || state.view === null) return;
      const moved = tree.find((node) => node.id === nodeId);
      const node =
        state.node !== null && moved !== undefined && state.node.node.id === nodeId
          ? { ...state.node, node: { ...state.node.node, number: moved.number } }
          : state.node;
      set({ view: { ...state.view, nodes: tree }, expandedIds: withAncestors(state.expandedIds, tree, nodeId), node });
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
    /**
     * A node was deleted with its subtree (UI-007, TechSpec 2.4): the tree of the answer replaces the loaded one, with
     * the numbers anew; the deleted nodes leave the expansion state, and the parent is selected (its detail loads like
     * on selection).
     */
    nodeDeleted(planId: string, tree: TreeNodeDto[], parentId: string) {
      if (planId !== state.planId || state.view === null) return;
      const remaining = new Set(tree.map((node) => node.id));
      const expandedIds = new Set([...state.expandedIds].filter((id) => remaining.has(id)));
      set({ view: { ...state.view, nodes: tree }, expandedIds, selectedNodeId: parentId, goneNodeId: null, node: null, aiRequestRejection: null, draftGoneNodeId: null, resultDialog: null, newSection: null });
    },
    /**
     * A result was saved (UI-004, TechSpec 2.5): the tree of the answer replaces the loaded one, so the tree row shows
     * the new status; the shown node gets the new result and backflow without reloading, so selection and chat stay.
     * Saving an AI draft consumes it in the instance (TechSpec 2.10): the shown node drops the draft `consumedAiDraftId`
     * at once, so "Review AI draft" does not show for it while the node loads again; a newer draft stays.
     */
    resultSaved(
      planId: string,
      nodeId: string,
      saved: Pick<NodeDetailDto, "result" | "backflow"> & { tree: TreeNodeDto[] },
      consumedAiDraftId: string | null,
    ) {
      if (planId !== state.planId || state.view === null) return;
      const shown = state.node?.node.id === nodeId ? state.node : null;
      const node =
        shown === null
          ? state.node
          : { ...shown, result: saved.result, backflow: saved.backflow, aiDraft: shown.aiDraft?.draftId === consumedAiDraftId ? null : shown.aiDraft };
      set({ view: { ...state.view, nodes: saved.tree }, node });
    },
    /**
     * Suggestions were accepted as children of `nodeId` (UI-005, TechSpec 2.9): the tree of the answer replaces the
     * loaded one, the node is expanded so that the new children are visible, and the shown node keeps its detail with
     * the open rest of the suggestions (null when none is left, which closes UI-005). The selection stays.
     */
    suggestionsAccepted(planId: string, nodeId: string, tree: TreeNodeDto[], remaining: SuggestionDto[]) {
      if (planId !== state.planId || state.view === null) return;
      const expandedIds = new Set(withAncestors(state.expandedIds, tree, nodeId)).add(nodeId);
      const node = state.node?.node.id === nodeId ? { ...state.node, suggestions: remaining.length === 0 ? null : remaining } : state.node;
      set({ view: { ...state.view, nodes: tree }, expandedIds, node });
    },
    /**
     * Suggestions of `nodeId` were discarded (UI-005, TechSpec 2.9): the tree stays as it is; the shown node keeps its
     * detail with the open rest of the suggestions (null when none is left, which closes UI-005).
     */
    suggestionsDiscarded(planId: string, nodeId: string, remaining: SuggestionDto[]) {
      if (planId !== state.planId || state.node?.node.id !== nodeId) return;
      set({ node: { ...state.node, suggestions: remaining.length === 0 ? null : remaining } });
    },
    /**
     * An AI action on the selected node was not sent because an AI request runs (MSG-003 at `place`), or, with null, an
     * attempt starts and an earlier MSG-003 goes. Ignored for a node that is no longer selected.
     */
    aiRequestRejected(planId: string, nodeId: string, place: AiRequestRejectionNotice["place"], rejection: AiRequestRejection | null) {
      if (!showsNode(planId, nodeId)) return;
      set({ aiRequestRejection: rejection === null ? null : { nodeId, place, rejection } });
    },
    /** The result lock of the shown node as this window last learned it ("Check again", `409 result_locked`). */
    resultLockChecked(planId: string, nodeId: string, lock: NodeDetailDto["resultLock"] | ResultLockedDetailsDto["reason"]) {
      if (planId !== state.planId || state.node?.node.id !== nodeId) return;
      set({ node: { ...state.node, resultLock: lock === "this_window" ? "mine" : lock } });
    },
    /** `409 ai_draft_gone` for the selected node (MSG-017); ignored for a node that is no longer selected. */
    draftGone(planId: string, nodeId: string) {
      if (showsNode(planId, nodeId)) set({ draftGoneNodeId: nodeId });
    },
    /** "Dismiss" on MSG-017. */
    dismissDraftGone() {
      set({ draftGoneNodeId: null });
    },
    /** Opens UI-004 for the selected node; ignored for a node that is no longer selected (a late answer). */
    openResultDialog(planId: string, nodeId: string, mode: ResultDialog["mode"]) {
      if (showsNode(planId, nodeId)) set({ resultDialog: { nodeId, mode } });
    },
    closeResultDialog() {
      set({ resultDialog: null });
    },
    /** A result with an appended section was saved; for a node that is no longer selected only the old marker goes. */
    markNewSection(planId: string, nodeId: string, newSection: NewSection) {
      set({ newSection: showsNode(planId, nodeId) ? newSection : null });
    },
    /** "Seen", or a save without an appended section. */
    clearNewSection() {
      set({ newSection: null });
    },
    setExpanded(expandedIds: ReadonlySet<string>) {
      set({ expandedIds });
    },
  };
}

/** The expansion state with all ancestors of `nodeId` expanded, so that the node is visible in the tree. */
function withAncestors(expandedIds: ReadonlySet<string>, tree: readonly TreeNodeDto[], nodeId: string): ReadonlySet<string> {
  const parentById = new Map(tree.map((node) => [node.id, node.parentId]));
  const expanded = new Set(expandedIds);
  for (let id = parentById.get(nodeId) ?? null; id !== null; id = parentById.get(id) ?? null) expanded.add(id);
  return expanded;
}

/**
 * Place of a node among the children of its parent in the tree (pre-order): 1-based position and number of siblings.
 * null for the root and an unknown node. "Move up" is disabled at position 1, "Move down" at the last (UI-003.disabled).
 */
export function siblingPlace(nodes: readonly TreeNodeDto[], nodeId: string): { position: number; count: number } | null {
  const node = nodes.find((candidate) => candidate.id === nodeId);
  if (node === undefined || node.parentId === null) return null;
  const siblings = nodes.filter((candidate) => candidate.parentId === node.parentId);
  return { position: siblings.indexOf(node) + 1, count: siblings.length };
}

export const planViewStore = createPlanViewStore();

export function usePlanViewState<T>(select: (state: PlanViewState) => T, store: PlanViewStore = planViewStore): T {
  const snapshot = () => select(store.getState());
  // The same snapshot when rendered outside a browser (tests with renderToStaticMarkup), as in useWindowState.
  return useSyncExternalStore(store.subscribe, snapshot, snapshot);
}
