import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { z } from "zod";
import {
  deletionImpactSchema,
  moveNodeResponseSchema,
  nodeDetailSchema,
  planUnreadableDetailsSchema,
  planViewSchema,
  releaseResultLockResponseSchema,
  resultLockResponseSchema,
  type AcquireResultLockRequestDto,
  type DeletionImpactDto,
  type NodeDetailDto,
  type SuggestionDto,
} from "../../../shared/api-schemas";
import type { CauseCode } from "../../../shared/codes";
import type { AiRequestFinishedEvent } from "../../../shared/sse-events";
import { ApiError, isNodeNotFound, resultLockedReasonOf, saveFailureCauseOf, type ApiClient, type SaveFailureCause } from "../../api/api-client";
import { onAiRequestFinished } from "../../api/event-stream-client";
import { shortenPlanTitle, usePageTitle } from "../../app/page-title";
import { navigate } from "../../app/router";
import {
  AgentFindingBanner,
  ChatIncompleteBanner,
  DraftGoneBanner,
  ExportedBanner,
  NodeDeletedBanner,
  ReadOnlyBanner,
  SaveFailedBanner,
  SuggestionsFailedBanner,
  type ReadOnlyNotice,
} from "../../components/Banner";
import { showToast } from "../../components/ToastRegion";
import { inputStore, keepsResultEditOnClose, resultEditKey, type ResultEdit } from "../../state/input-store";
import { planViewStore, siblingPlace, usePlanViewState, type PlanViewStore } from "../../state/plan-view-store";
import { useServerDown, useWindowState, windowStore } from "../../state/window-store";
import { messages } from "../../text/messages";
import { ChatComposer } from "./ChatComposer";
import type { ChatInputHandle } from "./ChatInput";
import { ChatSection } from "./ChatSection";
import { DeleteNodeDialog, type DeleteNodeTarget } from "./DeleteNodeDialog";
import { NodeFormDialog, type NodeFormMode } from "./NodeFormDialog";
import { NodeHeader } from "./NodeHeader";
import { PlanTree } from "./PlanTree";
import { ResultEditor } from "./ResultEditor";
import { ResultSection } from "./ResultSection";
import { SuggestionsPanel } from "./SuggestionsPanel";
import { useInResultId } from "./UseInResultAction";
import { countFixedNodes } from "./progress-count";
import { WorkspaceLayout } from "./WorkspaceLayout";

// UI-003 workspace (TechSpec 2.3, 2.16, 2.19, 4.3): the banner strip and below it WorkspaceLayout with the tree area,
// the chat column (node header with objective, chat history, input) and the result area. Opening loads
// GET /api/plans/:planId: "Loading plan…" in the tree, chat column empty; then the root is selected and all nodes are
// expanded. `409 plan_unreadable` leads to UI-011 over UI-001 (v0.15, N-10).
// Selecting a node opens it (TechSpec 2.4): "Loading node…" in the chat column until
// GET /api/plans/:planId/nodes/:nodeId, then node header, chat and result. A reference in the chat (#534) opens it the same
// way and moves the focus to its tree row, below 1024 px with the plan closed to "Result".
// Banner strip (TechSpec 2.19 "Aufbau", K-01) over all three columns: the messages about the whole node or plan
// (MSG-001, MSG-004, MSG-005, MSG-011 from ResultSection through `bannerStrip`, MSG-017) and those of actions without an area of
// their own (export: MSG-010, MSG-002; MSG-002 of "Move up"/"Move down"). Messages of single actions stand at their
// place: in the chat column above the row of actions of the input (MSG-002 of "Send" and "Suggest sub-items", MSG-003,
// MSG-009, MSG-015, banner of MSG-007; K-02) and in the result column (ResultSection). MSG-001 shows a negative finding
// about Claude Code from `connected` or, in the variant on request, from a request of this window
// (`windowStore.agentProblem`, TechSpec 2.6, 2.7, REQ-004).
// "Add child" in the node header opens UI-006; after `201` the new node is selected and the toast "Node added" shows.
// "Rename" opens UI-006 in mode "Rename"; after `200` the tree and the header show the new title, the selection stays
// and the toast "Saved" shows. "Edit objective" opens UI-006 in mode "Edit objective"; after `200` the block "Objective"
// shows the new objective, number, result and chat stay, and the toast "Saved" shows.
// "Move up"/"Move down" in the ⋯ menu swap the node with its sibling (TechSpec 2.4, 2.19): after `200` the tree and the
// number change, the node stays selected, the focus is on "More actions", and the toast (`role="status"`) "Moved to
// position <n>" shows.
// "Delete" (not at the root) loads the numbers of the subtree (`deletion-impact`) and then opens UI-007; after `200` the
// dialog closes, the tree shows the numbers anew, the parent is selected and the toast "Node deleted" shows.
// UI-004 (ResultEditor) is a dialog over UI-003, open while `planViewStore.resultDialog` names the selected node (TechSpec
// 2.5 "Öffnen eines Knotens"): "Open result in large view" opens it in read mode; "Edit result", "Continue editing", "Review
// AI draft", "Use in result" and an arriving own summary in edit mode. A node always opens as UI-003, also with an edit of
// this window. Closing keeps a changed edit in the window's input store; an unchanged one ends and its lock is freed.
// After `201` of "Save as concept" or "Save as fixed plan" the dialog closes, the section "Result" and the tree row show
// the text and the status from the answer (no reload), and the toast "Saved as concept" or "Saved as fixed plan" shows.
// When the dialog closes, the focus returns to the element that opened it; if that is gone or not shown, to "Use in
// result" of the used answer if the edit started from the chat, else to "Edit result", and while that is not shown to
// "Result" (drawer closed) or "Expand result" (collapsed).
// "Send" in the chat (TechSpec 2.7): after `202` the node is loaded anew, so the question shows at once; once
// `ai_request_finished` of this window's request arrives, the node is loaded again and shows the answer. The end can
// arrive before the `202` (two connections), so ends of requests are remembered until their `202`. An answer of this
// window that ends `incomplete` shows the warning banner MSG-007 with its cause in the chat column until another node is
// selected or a new AI request of the node is sent (`onOwnRequestSubmitting`); "Send again" works like "Send" (task #116). An end with
// `reason: "node_deleted"` shows MSG-004 if the window still shows the node (task #268).
// "Summarize with AI" (TechSpec 2.10): once `ai_request_finished` of this window's summary arrives with `complete`, the
// node is loaded again and, if it is still selected, UI-004 opens with its AI draft (ownSummaryEnd). Every
// window marks the tree row of a completed summary with "Draft". Saving the AI draft drops it from the shown node at
// once; after saving or discarding it the node is loaded again, so the removed draft is gone from it. A failed end
// shows MSG-016 in the section "Result" of the node, or at the top of UI-004 while the editor is open (UI-004.error),
// until the next AI request of the node or another node; Stop shows nothing. While this window's summary of the node runs,
// UI-004 and the section "Result" (UI-003.summarizing) get `onStop` (`windowStore.ownSummaryIn`, TechSpec 2.10 "Stop").
// "Suggest sub-items" (TechSpec 2.9, UI-005): after `202` the node is loaded anew (its open suggestions are gone);
// while the request runs the node shows its status, in this window with "Stop"; at the end of this window's request
// `complete` loads the node and opens the dialog UI-005 if the window still shows the node (while UI-004 is open, only
// once it is closed, #520), `failed` shows MSG-009 or MSG-015 in the chat column, Stop shows nothing. Ends that arrive before the `202` are remembered as for the chat. "Add
// selected" takes the tree and the open rest of the suggestions from the `201`; the node stays selected. Opening the node
// again opens no dialog; "Show suggestions (n)" in ChatComposer does, as long as the node has open suggestions (task
// #125, #359).
// A failed write of a node action in UI-003 shows MSG-002 with its cause (UI-003.error, TechSpec 2.0, 2.4) until the next
// attempt or another node: "Move up"/"Move down" in the banner strip (`moveFailure`), "Send" and "Suggest sub-items"
// in the chat column (`windowStore.saveFailure` of the node), "Summarize with AI" in ResultSection.
// read-only (TechSpec 2.12, UI-003 `read-only`): once `windowStore.readOnlyPlans` holds the plan (from `readOnly` in an
// answer or from `409 plan_read_only`, ApiClient), the permanent banner MSG-005 stands in the banner strip, also while
// another node loads, until Ramifold ends; with "Affected: <number> <title>" of the node of the last rejected action
// from the loaded tree. All changing actions are `aria-disabled`; reading, navigating, opening nodes,
// "Show context", "Data notice" and "Projects" stay usable. Open dialogs stay open with MSG-005 and their confirmation
// disabled. The loaded state stays as it is: nothing is loaded again because of the state.
// After "Export" in the header (TechSpec 2.13) the success banner MSG-010 with the path of PLAN.md stands in the banner
// strip (`windowStore.exported` of this plan), also while another node is selected, until "Dismiss" or the
// next export. A failed export shows MSG-002 with its cause there instead (`windowStore.saveFailure` without a node,
// UI-003.error), until the next attempt of a writing action or another node.
// UI-003 `draft no longer available` (TechSpec v0.31 2.5, 2.17, K-01): after `409 ai_draft_gone` from "Review AI draft"
// the node is loaded anew and MSG-017 ("Dismiss") stands in the banner strip (`planViewStore.draftGoneNodeId`) until
// "Dismiss" or another node; inputs of the window stay.
// server-down (TechSpec 2.2, UI-003 `server-down`): MSG-013 stands above the header (App); the loaded state stays as it
// is, and every action that needs Ramifold is `aria-disabled` in its section, without a message of its own.

/** Navigation state for UI-001 after `409 plan_unreadable` (TechSpec 2.3, v0.15, N-10); ProjectListScreen parses it. */
export const unreadablePlanNavigationStateSchema = z.object({
  unreadablePlan: planUnreadableDetailsSchema.extend({ planId: z.string() }),
});
export type UnreadablePlanNavigationState = z.infer<typeof unreadablePlanNavigationStateSchema>;

/**
 * End of this window's chat request with `reason: "node_deleted"` (TechSpec 2.7 "Ende des Laufs (Chat)", DER-61-04):
 * MSG-004 the same way as for "Send" (N-28), only if the window still shows the node; the tree is not reloaded.
 */
export function chatEndedOnDeletedNode(
  views: Pick<PlanViewStore, "showsNode" | "nodeGone">,
  planId: string,
  nodeId: string,
  end: Pick<AiRequestFinishedEvent, "reason">,
) {
  if (end.reason === "node_deleted" && views.showsNode(planId, nodeId)) views.nodeGone(planId, nodeId);
}

/**
 * "Stop" of chat, suggestions and summary (TechSpec 2.6, 2.10): `POST /api/ai-requests/:requestId/abort`. `200` and
 * `404 ai_request_not_found` show nothing; a network error sets server-down through the `ApiClient` (MSG-013 only).
 */
export function abortAiRequest(api: Pick<ApiClient, "post">, requestId: string): Promise<void> {
  return api.post(`/api/ai-requests/${requestId}/abort`, z.object({}), {}).then(
    () => undefined,
    () => undefined,
  );
}

export function WorkspaceScreen(props: { api: ApiClient; connected: boolean; planId: string; folderName: string | null }) {
  const { api, connected, planId, folderName } = props;
  /** MSG-002 of a failed "Move up"/"Move down", shown in the banner strip until the next move or another node. */
  const [moveFailure, setMoveFailure] = useState<{ nodeId: string; cause: SaveFailureCause } | null>(null);
  /** The element of the banner strip that MSG-011 of ResultSection goes to. */
  const [bannerStrip, setBannerStrip] = useState<HTMLDivElement | null>(null);
  const [nodeForm, setNodeForm] = useState<NodeFormMode | null>(null);
  const [deleteDialog, setDeleteDialog] = useState<{ node: DeleteNodeTarget; impact: DeletionImpactDto } | null>(null);
  /** The failed end of this window's last suggestion request (MSG-009, MSG-015). */
  const [suggestFailure, setSuggestFailure] = useState<{ nodeId: string; cause: CauseCode } | null>(null);
  /** UI-005 was opened and not closed; it shows only with open suggestions (`suggestionsShown`). */
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  /** The node whose suggestions arrived while UI-004 was open; UI-005 opens for it once UI-004 is closed (#520). */
  const [suggestionsWaiting, setSuggestionsWaiting] = useState<string | null>(null);
  const summaryFailure = useWindowState((s) => s.summaryFailure);
  /** The incomplete end of this window's last chat answer (MSG-007). */
  const [chatIncomplete, setChatIncomplete] = useState<{ nodeId: string; cause: CauseCode } | null>(null);
  const editResultRef = useRef<HTMLButtonElement>(null);
  const messageRef = useRef<ChatInputHandle>(null);
  /** The element with the focus when UI-004 opened; the focus returns to it. */
  const resultDialogOpener = useRef<Element | null>(null);
  const resultDialogWasOpen = useRef(false);
  /** The chat answer the edit in UI-004 started from, for the focus after closing; null without one. */
  const resultDialogAnswerId = useRef<string | null>(null);
  const view = usePlanViewState((s) => (s.planId === planId ? s.view : null));
  const selectedNodeId = usePlanViewState((s) => s.selectedNodeId);
  const goneNodeId = usePlanViewState((s) => s.goneNodeId);
  const draftGoneNodeId = usePlanViewState((s) => s.draftGoneNodeId);
  const resultDialog = usePlanViewState((s) => s.resultDialog);
  const expandedIds = usePlanViewState((s) => s.expandedIds);
  const revealedNodeId = usePlanViewState((s) => s.revealedNodeId);
  const node = usePlanViewState((s) => s.node);
  useSyncExternalStore(inputStore.subscribe, inputStore.getVersion, inputStore.getVersion);
  const agentStatus = useWindowState((s) => s.connected?.agent.status ?? null);
  const agentProblem = useWindowState((s) => s.agentProblem);
  const aiRequest = useWindowState((s) => s.aiRequest);
  const ownsRunningRequest = useWindowState((s) => s.aiRequest !== null && windowStore.isOwnRequest(s.aiRequest.requestId));
  /** This window's running summary of the shown node (TechSpec 2.10, v0.27): the source of "Stop" in UI-004.disabled and UI-003.summarizing. */
  const ownSummary = useWindowState(() => (node === null ? null : windowStore.ownSummaryIn(planId, node.node.id)));
  const saveFailure = useWindowState((s) => s.saveFailure);
  const readOnlyPlan = useWindowState((s) => s.readOnlyPlans.get(planId) ?? null);
  const serverDown = useServerDown();
  const exported = useWindowState((s) => (s.exported?.planId === planId ? s.exported : null));
  const readOnly: ReadOnlyNotice | null =
    readOnlyPlan === null || view === null
      ? null
      : { planTitle: view.title, affected: view.nodes.find((item) => item.id === readOnlyPlan.affectedNodeId) ?? null };
  const loaded = view !== null;
  // Counted at every render from the tree, so it changes with the tree and its status symbols (TechSpec 2.18, REQ-053).
  const progress = view === null ? null : countFixedNodes(view.nodes);
  const place = view === null || node === null ? null : siblingPlace(view.nodes, node.node.id);
  const suggestRunning =
    node !== null && aiRequest?.kind === "suggest" && aiRequest.planId === planId && aiRequest.nodeId === node.node.id ? aiRequest : null;
  /** Open suggestions UI-005 can show; none while a new request runs. */
  const suggestionCount = suggestRunning === null ? (node?.suggestions?.length ?? 0) : 0;
  const suggestionsShown = suggestionsOpen && suggestionCount > 0;
  const editKey = node === null ? null : resultEditKey(planId, node.node.id);
  const editJson = editKey === null ? "" : inputStore.get(editKey);
  const editing: ResultEdit | null = editJson === "" ? null : JSON.parse(editJson) as ResultEdit;
  const resultDialogMode = node !== null && resultDialog?.nodeId === node.node.id ? resultDialog.mode : null;
  // During the render, because the dialog takes the focus before any effect of this component runs.
  if (resultDialogMode !== null && !resultDialogWasOpen.current && typeof document !== "undefined") resultDialogOpener.current = document.activeElement;
  resultDialogWasOpen.current = resultDialogMode !== null;
  if (resultDialogMode !== null) resultDialogAnswerId.current = editing?.adoptedFrom?.messageId ?? null;
  const shownSummaryFailure =
    summaryFailure !== null && planViewStore.showsNode(summaryFailure.planId, summaryFailure.nodeId) ? summaryFailure : null;
  const summaryNodeDeleted = shownSummaryFailure?.reason === "node_deleted";

  /** MSG-004 for a stale node; the tree refresh does not change the selection or the current input. */
  const handleNodeGone = (nodeId: string, error: unknown): boolean => {
    if (!isNodeNotFound(error)) return false;
    nodeGone(nodeId);
    return true;
  };
  const nodeGone = (nodeId: string) => {
    planViewStore.nodeGone(planId, nodeId);
    windowStore.setSaveFailure(null);
    reloadTree();
  };
  const reloadTree = () => {
    void api.get(`/api/plans/${planId}`, planViewSchema).then(
      (fresh) => planViewStore.treeReloaded(planId, fresh),
      () => undefined,
    );
  };

  usePageTitle(view === null || folderName === null ? null : messages["UI-003.pageTitle"](shortenPlanTitle(view.title), folderName));

  useLayoutEffect(() => () => planViewStore.close(), []);

  useEffect(() => {
    if (!connected) return;
    // A late answer must not act once the planner has left this plan (for example via "Projects").
    let current = true;
    planViewStore.startLoading(planId);
    api.get(`/api/plans/${planId}`, planViewSchema).then(
      (loaded) => current && planViewStore.setLoaded(loaded),
      (error: unknown) => {
        if (!current || !(error instanceof ApiError) || error.body === null) return;
        const { code, details } = error.body.error;
        if (code === "plan_unreadable") {
          const unreadable = planUnreadableDetailsSchema.safeParse(details);
          if (!unreadable.success) return;
          const state: UnreadablePlanNavigationState = { unreadablePlan: { planId, ...unreadable.data } };
          // Replace: going back must not repeat the failed open.
          navigate("/", { replace: true, state });
        } else if (code === "plan_not_found") {
          // Unknown plan: load the data anew (TechSpec 2.0).
          navigate("/", { replace: true });
        }
      },
    );
    return () => {
      current = false;
    };
  }, [api, connected, planId]);

  /** Loads a node and shows it; an answer that arrives after the one to a later request is older and not shown (#435). */
  const loadNode = async (nodeId: string): Promise<NodeDetailDto> => {
    const load = planViewStore.nodeLoadStarted();
    const detail = await api.get(`/api/plans/${planId}/nodes/${nodeId}`, nodeDetailSchema);
    planViewStore.setNode(planId, detail, load);
    return detail;
  };

  useEffect(() => {
    if (!connected || !loaded || selectedNodeId === null) return;
    // planViewStore.setNode drops a late answer for a node that is no longer selected.
    loadNode(selectedNodeId).then(
      () => undefined,
      (error: unknown) => { handleNodeGone(selectedNodeId, error); },
    );
  }, [api, connected, planId, loaded, selectedNodeId]);

  // A node change hides the banners of a failed suggestion request, summary or write; its result edit stays in the input
  // store. UI-005 belongs to the node it was opened for.
  useEffect(() => {
    setSuggestFailure(null);
    setSuggestionsOpen(false);
    setSuggestionsWaiting(null);
    windowStore.setSummaryFailure(null);
    setChatIncomplete(null);
    windowStore.setSaveFailure(null);
    setMoveFailure(null);
  }, [selectedNodeId]);

  // A reference in the chat opened the node (#534): its tree row takes the focus, which also scrolls it into view.
  useEffect(() => {
    if (revealedNodeId === null) return;
    const row = document.querySelector<HTMLElement>(`.plan-tree [role="row"][data-key="${revealedNodeId}"]`);
    row?.focus();
    if (row === null || document.activeElement !== row) {
      // The plan is closed below 1024 px: "Result" of the opened node, once it is loaded and unless the focus is elsewhere.
      if (node === null) return;
      const focused = document.activeElement;
      if (focused === null || focused === document.body || focused.matches(".node-reference")) {
        document.querySelector<HTMLElement>(".node-header__result")?.focus();
      }
    }
    planViewStore.revealFocused();
  }, [revealedNodeId, node]);

  // Without open suggestions UI-005 is closed for good; later ones do not open it by themselves.
  useEffect(() => {
    if (suggestionCount === 0) setSuggestionsOpen(false);
  }, [suggestionCount, suggestionsOpen]);

  useEffect(() => {
    const opener = resultDialogOpener.current;
    if (resultDialogMode !== null || opener === null) return;
    resultDialogOpener.current = null;
    const answerId = resultDialogAnswerId.current;
    const targets = [
      // The opener can be gone, for example "Continue editing" after saving.
      opener === document.body ? null : opener,
      answerId === null ? null : document.getElementById(useInResultId(answerId))?.querySelector("button"),
      editResultRef.current,
      document.querySelector(".node-header__result, .workspace__result-strip button"),
    ];
    for (const target of targets) {
      if (!(target instanceof HTMLElement)) continue;
      target.focus();
      // An element that is gone or not shown does not take the focus.
      if (document.activeElement === target) return;
    }
  }, [resultDialogMode]);

  // UI-004 is closed while UI-005 waits (#520): the node loads once more, because another window may have changed its
  // suggestions, then UI-005 opens with the open ones. Without an answer (server-down) the loaded ones count; after an
  // error answer nothing opens. Until then the focus is where the effect above put it.
  useEffect(() => {
    if (suggestionsWaiting === null || suggestionsWaiting !== selectedNodeId || resultDialogMode !== null) return;
    // Another node or UI-004 opened again meanwhile: this answer opens nothing.
    let current = true;
    const decide = (open: boolean) => {
      if (!current) return;
      setSuggestionsWaiting(null);
      setSuggestionsOpen(open);
    };
    loadNode(suggestionsWaiting).then(
      () => decide(true),
      (error: unknown) => decide(!(error instanceof ApiError)),
    );
    return () => {
      current = false;
    };
  }, [suggestionsWaiting, selectedNodeId, resultDialogMode]);

  const reloadNode = (nodeId: string, onLoaded?: (detail: NodeDetailDto) => void) => {
    if (!planViewStore.showsNode(planId, nodeId)) return;
    loadNode(nodeId).then(onLoaded, () => undefined);
  };
  /**
   * After `save_failed` with created nodes or `suggestion_not_found` (TechSpec 2.9): tree and open suggestions of the
   * node load anew. Resolves with the open suggestions, null if loading failed.
   */
  const reloadSuggestions = (nodeId: string): Promise<readonly SuggestionDto[] | null> =>
    Promise.all([api.get(`/api/plans/${planId}`, planViewSchema), loadNode(nodeId)]).then(
      ([view, detail]) => {
        // A newer answer for the node may be shown already (#493): its suggestions count.
        const shown = planViewStore.getState().node;
        const remaining = (shown?.node.id === nodeId ? shown.suggestions : detail.suggestions) ?? [];
        planViewStore.suggestionsAccepted(planId, nodeId, view.nodes, remaining);
        return remaining;
      },
      () => null,
    );
  const requestEnded: Parameters<typeof windowStore.onOwnRequestEnded>[0] = (request, end) => {
    if (request.planId !== planId) return;
    const { nodeId } = request;
    if (request.kind === "chat") {
      reloadNode(nodeId);
      chatEndedOnDeletedNode(planViewStore, planId, nodeId, end);
      if (end.outcome === "incomplete" && end.cause !== null) setChatIncomplete({ nodeId, cause: end.cause });
    } else if (request.kind === "suggest") {
      if (end.outcome === "complete") {
        // UI-005.default: the dialog opens once its suggestions are loaded, if the window still shows the node; while
        // UI-004 is open it waits (#520).
        reloadNode(nodeId, (detail) => {
          if (!planViewStore.showsNode(planId, nodeId) || detail.suggestions === null || detail.suggestions.length === 0) return;
          if (planViewStore.getState().resultDialog === null) setSuggestionsOpen(true);
          else setSuggestionsWaiting(nodeId);
        });
      } else if (end.outcome === "failed" && end.reason === null && end.cause !== null) setSuggestFailure({ nodeId, cause: end.cause });
    }
  };
  const requestEndedRef = useRef(requestEnded);
  requestEndedRef.current = requestEnded;
  useEffect(() => windowStore.onOwnRequestEnded((request, end) => requestEndedRef.current(request, end)), []);

  /**
   * A summary completed in any window (TechSpec 2.10 "in jedem Fenster sichtbar"): its node holds an AI draft now, so
   * the tree row shows "Draft" at once. Other windows refresh their displayed detail here. For an own end, also one that
   * arrives before the `202` answer, ownSummaryEnd loads the detail after handling the lock (`whenForeignEnd`).
   */
  const summaryEnded = (event: AiRequestFinishedEvent) => {
    if (event.planId !== planId || event.outcome !== "complete") return;
    planViewStore.aiDraftChanged(planId, event.nodeId, true);
    windowStore.whenForeignEnd(event.requestId, () => reloadNode(event.nodeId));
  };
  const summaryEndedRef = useRef(summaryEnded);
  summaryEndedRef.current = summaryEnded;

  useEffect(
    () =>
      onAiRequestFinished((event) => {
        if (event.kind === "summarize") summaryEndedRef.current(event);
      }),
    [],
  );

  /**
   * Immediately before the `POST` of a new own AI request of the node (TechSpec 2.6, MAR-2119): the end banners of its
   * previous own request go (MSG-007, MSG-009, MSG-015, MSG-016). Open suggestions stay until the `202` (2.9).
   */
  const onOwnRequestSubmitting = (requestPlanId: string, nodeId: string) => {
    setChatIncomplete((shown) => (shown?.nodeId === nodeId ? null : shown));
    setSuggestFailure((shown) => (shown?.nodeId === nodeId ? null : shown));
    const failure = windowStore.getState().summaryFailure;
    if (failure?.planId === requestPlanId && failure.nodeId === nodeId) windowStore.setSummaryFailure(null);
  };

  const stopAiRequest = (requestId: string) => void abortAiRequest(api, requestId);

  const releaseResultLock = (nodeId: string) =>
    // An error is not shown: the server frees the lock at the latest with the end of the window (TechSpec 2.10).
    void api.delete(`/api/plans/${planId}/nodes/${nodeId}/result-lock`, releaseResultLockResponseSchema, { discardAiDraftId: null }).catch(() => undefined);

  /** Saved or discarded: UI-004 closes and the edit of this window ends. */
  const endResultEdit = () => {
    if (node === null) return;
    const nodeId = node.node.id;
    // A saved or discarded AI draft is removed in the instance; the node is loaded again without it.
    if (editing?.basis === "ai_draft") reloadNode(nodeId);
    // A late save answer must not close UI-004 of the node shown meanwhile.
    if (planViewStore.showsNode(planId, nodeId)) planViewStore.closeResultDialog();
    inputStore.set(resultEditKey(planId, nodeId), "");
  };

  /** "Close", "x" and Esc in UI-004 (TechSpec 2.5 "Schließen von UI-004"); `draftGone`: after MSG-017 in the dialog. */
  const closeResultEditor = (draftGone: boolean) => {
    if (node === null) return;
    const nodeId = node.node.id;
    planViewStore.closeResultDialog();
    if (editing === null || (!draftGone && keepsResultEditOnClose(editing, windowStore.summaryRunningIn(planId, nodeId)))) return;
    inputStore.set(resultEditKey(planId, nodeId), "");
    releaseResultLock(nodeId);
    if (draftGone) reloadNode(nodeId);
  };

  /**
   * UI-004 in edit mode (TechSpec 2.5 "Öffnen eines Knotens"): with an edit of this window at once, otherwise the window
   * takes the lock for the purpose first and the edit starts from the saved text or the AI draft. Rejects with the error
   * of the lock, for the banner of the view. `fromDialog`: "Edit" in read mode; UI-004 closed before the lock answer
   * ("Close", "x", Esc) stays closed.
   */
  const openResultEditor = async (purpose: "edit" | "review_ai_draft", fromDialog = false) => {
    if (node === null) return;
    const nodeId = node.node.id;
    if (!inputStore.hasResultEdit(planId, nodeId)) {
      const draft = purpose === "review_ai_draft" ? node.aiDraft : null;
      const body: AcquireResultLockRequestDto = draft === null ? { purpose: "edit" } : { purpose: "review_ai_draft", aiDraftId: draft.draftId };
      try {
        await api.post(`/api/plans/${planId}/nodes/${nodeId}/result-lock`, resultLockResponseSchema, body);
      } catch (error) {
        if (error instanceof ApiError && error.body?.error.code === "ai_draft_gone") {
          planViewStore.draftGone(planId, nodeId);
          reloadNode(nodeId);
          return;
        }
        const reason = resultLockedReasonOf(error);
        if (reason !== null) planViewStore.resultLockChecked(planId, nodeId, reason);
        throw error;
      }
      // An edit that came meanwhile ("Use in result") stays.
      if (!inputStore.hasResultEdit(planId, nodeId)) {
        if (!planViewStore.showsNode(planId, nodeId) || (fromDialog && planViewStore.getState().resultDialog === null)) {
          releaseResultLock(nodeId);
          return;
        }
        const originalText = draft?.content ?? node.result?.content ?? "";
        const edit: ResultEdit = {
          text: originalText,
          basis: draft !== null ? "ai_draft" : node.result === null ? "empty" : "saved",
          aiDraftId: draft?.draftId ?? null,
          originalText,
        };
        inputStore.set(resultEditKey(planId, nodeId), JSON.stringify(edit));
      }
    }
    planViewStore.openResultDialog(planId, nodeId, "edit");
  };

  const checkResultLock = async (nodeId: string) => {
    const { resultLock } = await api.get(`/api/plans/${planId}/nodes/${nodeId}/result-lock`, resultLockResponseSchema);
    planViewStore.resultLockChecked(planId, nodeId, resultLock);
    return resultLock;
  };

  const moveNode = (nodeId: string, direction: "up" | "down") => {
    windowStore.setSaveFailure(null);
    setMoveFailure(null);
    api.post(`/api/plans/${planId}/nodes/${nodeId}/move`, moveNodeResponseSchema, { direction }).then(
      (moved) => {
        planViewStore.nodeMoved(planId, moved.tree, nodeId);
        showToast(messages["UI-003.movedToPosition"](moved.position));
      },
      (error: unknown) => {
        if (handleNodeGone(nodeId, error)) return;
        const cause = saveFailureCauseOf(error);
        if (cause !== null) setMoveFailure({ nodeId, cause });
      },
    );
  };

  const openDeleteDialog = (target: DeleteNodeTarget) => {
    api.get(`/api/plans/${planId}/nodes/${target.id}/deletion-impact`, deletionImpactSchema).then(
      (impact) => setDeleteDialog({ node: target, impact }),
      (error: unknown) => { handleNodeGone(target.id, error); },
    );
  };

  const shownSaveFailure = saveFailure?.planId === planId ? saveFailure : null;
  const showNodeDeleted =
    (selectedNodeId !== null && goneNodeId === selectedNodeId) || (summaryNodeDeleted && goneNodeId !== selectedNodeId);

  let chatColumn: (onOpenResult: (() => void) | undefined) => ReactNode = () => null;
  if (selectedNodeId !== null && node === null) {
    chatColumn = () => goneNodeId === selectedNodeId ? <h1 className="visually-hidden">{view?.title}</h1> : <h1 className="loading-text">{messages["UI-003.loadingNode"]}</h1>;
  } else if (node !== null) {
    chatColumn = (onOpenResult) => (
      <>
        <NodeHeader
          key={node.node.id}
          number={node.node.number}
          title={node.node.title}
          objective={node.node.objective}
          onRename={() => setNodeForm({ kind: "rename", node: node.node })}
          onEditObjective={() => setNodeForm({ kind: "edit-objective", node: node.node })}
          onAddChild={() => setNodeForm({ kind: "add-child", node: node.node })}
          move={
            place === null
              ? null
              : {
                  canMoveUp: place.position > 1,
                  canMoveDown: place.position < place.count,
                  onMove: (direction) => moveNode(node.node.id, direction),
                }
          }
          onDelete={node.node.parentId === null ? null : () => openDeleteDialog(node.node)}
          readOnly={readOnly !== null || serverDown}
          onOpenResult={onOpenResult}
          resultStatus={node.result?.status ?? "open"}
        />
        <div className="workspace__chat-scroll">
          {(suggestRunning !== null || suggestionsShown) && (
            <SuggestionsPanel
              key={node.node.id}
              api={api}
              planId={planId}
              node={node.node}
              suggestions={node.suggestions ?? []}
              running={suggestRunning}
              onStop={ownsRunningRequest && aiRequest?.kind === "suggest" ? () => stopAiRequest(aiRequest.requestId) : null}
              onAccepted={(accepted) => planViewStore.suggestionsAccepted(planId, node.node.id, accepted.tree, accepted.remaining)}
              onDiscarded={(remaining) => planViewStore.suggestionsDiscarded(planId, node.node.id, remaining)}
              onReload={() => reloadSuggestions(node.node.id)}
              onClose={() => setSuggestionsOpen(false)}
              readOnly={readOnly}
            />
          )}
          <ChatSection
            api={api}
            nodeId={node.node.id}
            entries={node.chat.entries}
            onStop={ownsRunningRequest && aiRequest?.kind === "chat" ? () => stopAiRequest(aiRequest.requestId) : null}
            onOwnRequestSubmitting={onOwnRequestSubmitting}
            onSent={({ requestId }) => {
              reloadNode(node.node.id);
              windowStore.ownRequestStarted(requestId, { kind: "chat", planId, nodeId: node.node.id });
            }}
            onFocusMessage={() => messageRef.current?.focus()}
            onReload={() => reloadNode(node.node.id)}
          />
        </div>
        <ChatComposer
          key={node.node.id}
          api={api}
          planId={planId}
          nodeId={node.node.id}
          inputRef={messageRef}
          nodeNumber={node.node.number}
          nodeTitle={node.node.title}
          onOwnRequestSubmitting={onOwnRequestSubmitting}
          onSent={() => reloadNode(node.node.id)}
          onReferenceOutdated={() => {
            reloadTree();
            reloadNode(node.node.id);
          }}
          onSuggested={() => reloadNode(node.node.id)}
          suggestionCount={suggestionCount}
          suggestionsOpen={suggestionsShown}
          onShowSuggestions={() => setSuggestionsOpen(true)}
          readOnly={readOnly !== null}
          banners={
            <>
              {shownSaveFailure !== null && shownSaveFailure.nodeId === node.node.id && <SaveFailedBanner cause={shownSaveFailure.cause} />}
              {suggestFailure?.nodeId === node.node.id && <SuggestionsFailedBanner cause={suggestFailure.cause} />}
              {chatIncomplete?.nodeId === node.node.id && <ChatIncompleteBanner cause={chatIncomplete.cause} />}
            </>
          }
        />
      </>
    );
  }

  return (
    <div className="workspace-screen">
      <div className="banner-strip">
        {readOnly !== null && <ReadOnlyBanner {...readOnly} />}
        {shownSaveFailure !== null && shownSaveFailure.nodeId === null && <SaveFailedBanner cause={shownSaveFailure.cause} />}
        {moveFailure !== null && moveFailure.nodeId === selectedNodeId && <SaveFailedBanner cause={moveFailure.cause} />}
        {exported !== null && <ExportedBanner relativePath={exported.relativePath} onDismiss={() => windowStore.dismissExported()} />}
        {showNodeDeleted && <NodeDeletedBanner />}
        {draftGoneNodeId !== null && <DraftGoneBanner onDismiss={() => planViewStore.dismissDraftGone()} />}
        <AgentFindingBanner status={agentStatus} problem={agentProblem} />
        {/* MSG-011 of ResultSection (portal). */}
        <div ref={setBannerStrip} className="banner-strip__slot" />
      </div>
      <WorkspaceLayout
        tree={(compact) =>
          view === null ? (
            <p className="loading-text">{messages["UI-003.loadingPlan"]}</p>
          ) : (
            <PlanTree
              planId={planId}
              nodes={view.nodes}
              selectedNodeId={selectedNodeId}
              expandedIds={expandedIds}
              onSelect={(nodeId) => planViewStore.select(nodeId)}
              onExpandedChange={(ids) => planViewStore.setExpanded(ids)}
              compact={compact}
            />
          )
        }
        chat={chatColumn}
        progress={progress === null ? null : messages["UI-003.progressCount"](progress.fixed, progress.total)}
        resultStatus={node === null ? null : (node.result?.status ?? "open")}
        result={
          node === null
            ? null
            : (onCollapse) => (
                <ResultSection
                  api={api}
                  planId={planId}
                  node={node.node}
                  result={node.result}
                  aiDraft={node.aiDraft}
                  resultLock={node.resultLock}
                  backflow={node.backflow}
                  editResultRef={editResultRef}
                  hasEdit={editing !== null}
                  onEditResult={() => openResultEditor("edit")}
                  onReviewAiDraft={() => openResultEditor("review_ai_draft")}
                  onContinueEditing={() => planViewStore.openResultDialog(planId, node.node.id, "edit")}
                  onDiscarded={endResultEdit}
                  onDiscardFailed={(failure) => {
                    const nodeId = node.node.id;
                    if (failure.kind === "node-gone") {
                      nodeGone(nodeId);
                      return;
                    }
                    planViewStore.draftGone(planId, nodeId);
                    reloadNode(nodeId);
                  }}
                  onOpenLargeView={() => planViewStore.openResultDialog(planId, node.node.id, "read")}
                  onCheckLock={() => checkResultLock(node.node.id)}
                  summaryFailure={summaryNodeDeleted ? null : shownSummaryFailure?.cause ?? null}
                  onOwnRequestSubmitting={onOwnRequestSubmitting}
                  readOnly={readOnly}
                  onCollapse={onCollapse}
                  bannerStrip={bannerStrip}
                  onStop={ownSummary === null ? null : () => stopAiRequest(ownSummary)}
                />
              )
        }
      />
      {node !== null && resultDialogMode !== null && (
        <ResultEditor
          key={`${node.node.id}/${editing?.aiDraftId ?? "saved"}`}
          api={api}
          planId={planId}
          node={node.node}
          mode={resultDialogMode}
          saved={node.result}
          backflow={node.backflow}
          resultLock={node.resultLock}
          aiDraft={node.aiDraft}
          edit={editing}
          summaryFailure={shownSummaryFailure}
          onStop={ownSummary === null ? null : () => stopAiRequest(ownSummary)}
          readOnly={readOnly}
          onEdit={() => openResultEditor("edit", true)}
          onCheckLock={() => checkResultLock(node.node.id)}
          onOwnRequestSubmitting={onOwnRequestSubmitting}
          onClose={closeResultEditor}
          onDiscarded={endResultEdit}
          onSaved={(saved) => {
            planViewStore.resultSaved(planId, node.node.id, saved, editing?.aiDraftId ?? null);
            // The saved text decides whether a proposed change of the chat is open or outdated (#547).
            const entries = planViewStore.getState().node?.chat.entries ?? [];
            if (entries.some((entry) => entry.kind === "ai" && ["open", "outdated"].includes(entry.resultChange?.state ?? ""))) reloadNode(node.node.id);
            endResultEdit();
            showToast(messages[saved.result.status === "fixed" ? "UI-004.savedAsFixedPlan" : "UI-004.savedAsConcept"]);
          }}
        />
      )}
      {nodeForm !== null && (
        <NodeFormDialog
          api={api}
          planId={planId}
          mode={nodeForm}
          readOnly={readOnly}
          onClose={() => setNodeForm(null)}
          onAdded={(added) => {
            setNodeForm(null);
            planViewStore.nodeAdded(planId, added.tree, added.nodeId);
            showToast(messages["UI-003.nodeAdded"]);
          }}
          onRenamed={(tree) => {
            setNodeForm(null);
            planViewStore.nodeRenamed(planId, tree, nodeForm.node.id);
            showToast(messages["UI-003.saved"]);
          }}
          onObjectiveChanged={(tree, objective) => {
            setNodeForm(null);
            planViewStore.objectiveChanged(planId, tree, nodeForm.node.id, objective);
            showToast(messages["UI-003.saved"]);
          }}
        />
      )}
      {deleteDialog !== null && (
        <DeleteNodeDialog
          api={api}
          planId={planId}
          node={deleteDialog.node}
          impact={deleteDialog.impact}
          readOnly={readOnly}
          onClose={() => setDeleteDialog(null)}
          onDeleted={(deleted) => {
            setDeleteDialog(null);
            planViewStore.nodeDeleted(planId, deleted.tree, deleted.parentId);
            showToast(messages["UI-003.nodeDeleted"]);
          }}
        />
      )}
    </div>
  );
}
