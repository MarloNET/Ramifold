import { useEffect, useId, useRef, useState } from "react";
import { Button, Menu, MenuItem, MenuTrigger, Popover, Tooltip, TooltipTrigger } from "react-aria-components";
import { nodeDetailSchema, resultLockResponseSchema, type NodeDetailDto } from "../../../shared/api-schemas";
import { ApiError, isNodeNotFound, resultLockedReasonOf, saveFailureCauseOf, type ApiClient } from "../../api/api-client";
import { Icon } from "../../components/Icon";
import { TOOLTIP_DELAY_MS } from "../../components/IconButton";
import { inputStore as windowInputs, needsDiscardConfirmation, resultEditKey, type InputStore, type ResultEdit } from "../../state/input-store";
import { firstContentLine } from "../../state/new-section-marker";
import { planViewStore, usePlanViewState, type PlanViewStore } from "../../state/plan-view-store";
import { adoptedResultText, adoptionStartText, type AdoptableAnswer } from "../../state/result-adoption";
import { useServerDown, useWindowState, windowStore, type WindowStore } from "../../state/window-store";
import { messages } from "../../text/messages";
import { ReplaceDraftDialog } from "./ReplaceDraftDialog";

// "Use in result" at a complete AI answer of UI-003 (TechSpec 2.17, REQ-075; screen.md UI-003 "Use in result"): menu
// button (`corner-down-right`, React Aria `MenuTrigger`/`Menu`) with "Append as section" and "Replace result". It is
// always in the DOM and in the tab order; at the latest answer that can be used it is always visible, at older ones only
// while the message is hovered or holds the focus (CSS). Esc closes the menu and the focus returns to the button.
// An entry asks the server first, also if this window holds the lock (step 1: `POST …/result-lock` with
// `purpose: "adopt"`); after `200` the window adds the answer to its result edit (step 5): nothing is saved, no AI request
// is sent, and the data notice (UI-009) plays no part. Then `planViewStore.openResultDialog` opens UI-004 in edit mode, with
// "Unsaved changes", the line "Started from the message of <time>" and the focus in "Result (Markdown)". One request at a time (double click).
// The additional text of an entry is part of its name (no `description` slot), so that name and visible text agree (axe
// `label-content-name-mismatch`).
// Not available (TechSpec 2.17 "Gesperrt", `adoptionLock`): `aria-disabled`, still focusable, with the reason as short text
// beside the button and as tooltip. Activating it opens no menu and sends nothing; while a summary of this node runs it
// shows MSG-003 above the input, the other reasons already have their banner. If the window did not know the reason yet,
// the server rejects the request (step 4, `adoptionRejected`); the result edit stays unchanged.
// UI-010 in the variant "Replace with the chat answer?" (steps 2 and 3, REQ-075 rule 4): before "Replace result" over an own
// edit that differs from the saved result (no further request), and after `409 replace_confirmation_required {aiDraftId}`
// for both entries; "Replace with chat answer" then sends `discardAiDraftId`, the server discards exactly this AI draft in
// all windows, and the start text is the saved result (REQ-075 rule 2, REQ-073 rule 5). "Keep my changes" and Esc change
// nothing, take no lock and create no edit; the focus returns to the button (ModalDialog).

export type AdoptionMode = "append" | "replace";

/** Element id of the action at an answer, so that the focus can return to its button when UI-004 closes. */
export const useInResultId = (answerId: string) => `use-in-result-${answerId}`;

export type AdoptionLock = "server-down" | "read-only" | "summary-running" | "other-window" | "node-gone";

/** Why "Use in result" is not available; the first reason that holds counts (TechSpec 2.17 "Gesperrt"). */
export function adoptionLock(state: {
  serverDown: boolean;
  readOnly: boolean;
  summaryRunning: boolean;
  otherWindow: boolean;
  nodeGone: boolean;
}): AdoptionLock | null {
  if (state.serverDown) return "server-down";
  if (state.readOnly) return "read-only";
  if (state.summaryRunning) return "summary-running";
  if (state.otherWindow) return "other-window";
  return state.nodeGone ? "node-gone" : null;
}

/** Short text and tooltip of a reason; server-down and a deleted node are explained by MSG-013 and MSG-004 alone. */
const LOCK_TEXTS: Partial<Record<AdoptionLock, { short?: string; tooltip: string }>> = {
  "read-only": { tooltip: messages["UI-003.useInResultReadOnlyReason"] },
  "summary-running": { short: messages["UI-003.useInResultSummaryRunning"], tooltip: messages["UI-003.useInResultSummaryRunningReason"] },
  "other-window": { short: messages["UI-003.useInResultOtherWindow"], tooltip: messages["UI-003.useInResultOtherWindowReason"] },
};

/** MSG-003 with number and title of this node, in the banner slot of the chat column (K-02). */
export function showSummaryRunning(views: Pick<PlanViewStore, "getState" | "aiRequestRejected">, planId: string, nodeId: string) {
  const shown = views.getState().node?.node;
  if (shown?.id !== nodeId) return;
  views.aiRequestRejected(planId, nodeId, "composer", { variant: "request", nodeNumber: shown.number, nodeTitle: shown.title });
}

type AdoptionDeps = {
  api: Pick<ApiClient, "get" | "post">;
  inputStore: Pick<InputStore, "get" | "set">;
  planViewStore: Pick<PlanViewStore, "openResultDialog" | "getState" | "aiRequestRejected" | "nodeGone" | "nodeLoadStarted" | "setNode" | "draftGone">;
  windowStore: Pick<WindowStore, "setSaveFailure">;
  /**
   * Shows UI-010 in the variant `adopt` (or asks again while it is open) and resolves true for "Replace with chat answer",
   * false for "Keep my changes" and Esc. The caller closes the dialog when `adoptAnswer` resolves.
   */
  confirm: () => Promise<boolean>;
};

/** The id of the AI draft of `409 replace_confirmation_required {aiDraftId}`; null for every other answer. */
function confirmationDraftIdOf(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.body?.error.code !== "replace_confirmation_required") return null;
  const aiDraftId = (error.body.error.details as { aiDraftId?: unknown } | undefined)?.aiDraftId;
  return typeof aiDraftId === "string" ? aiDraftId : null;
}

/**
 * `GET …/nodes/:nodeId` and `setNode`, so that notice and mark of a discarded AI draft go; a failure changes nothing, and
 * an answer older than the shown one is dropped (#493).
 */
async function reloadNode({ api, planViewStore }: AdoptionDeps, planId: string, nodeId: string) {
  const load = planViewStore.nodeLoadStarted();
  await api.get(`/api/plans/${planId}/nodes/${nodeId}`, nodeDetailSchema).then(
    (detail) => planViewStore.setNode(planId, detail, load),
    () => undefined,
  );
}

/**
 * Step 4 of TechSpec 2.17 "Ablauf". `409 plan_read_only` (MSG-005) and a network error (server-down) are handled by the
 * ApiClient; an unexpected error shows MSG-002 in the chat column (TechSpec 2.0, K-02).
 */
async function adoptionRejected(deps: AdoptionDeps, planId: string, nodeId: string, error: unknown) {
  const { planViewStore, windowStore } = deps;
  const reason = resultLockedReasonOf(error);
  if (reason === "summary_running") {
    showSummaryRunning(planViewStore, planId, nodeId);
  } else if (reason === "other_window") {
    // UI-003.permission with MSG-011 comes from the lock in the node detail.
    await reloadNode(deps, planId, nodeId);
  } else if (isNodeNotFound(error)) {
    planViewStore.nodeGone(planId, nodeId);
  } else {
    const cause = saveFailureCauseOf(error);
    if (cause !== null) windowStore.setSaveFailure({ planId, nodeId, cause });
  }
}

/**
 * Step 3 of TechSpec 2.17 "Ablauf": asks with UI-010 and, after "Replace with chat answer", takes the lock and discards
 * exactly the confirmed AI draft in one request. Asks again while the server names another AI draft. Resolves true once
 * the AI draft is discarded; false after "Keep my changes", Esc or any other answer (nothing adopted).
 */
async function discardConfirmedAiDraft(deps: AdoptionDeps, planId: string, nodeId: string, aiDraftId: string): Promise<boolean> {
  for (let asked = aiDraftId; ; ) {
    if (!(await deps.confirm())) return false;
    try {
      await deps.api.post(`/api/plans/${planId}/nodes/${nodeId}/result-lock`, resultLockResponseSchema, { purpose: "adopt", discardAiDraftId: asked });
      return true;
    } catch (error) {
      const changed = confirmationDraftIdOf(error);
      if (changed !== null) {
        asked = changed;
        continue;
      }
      if (error instanceof ApiError && error.body?.error.code === "ai_draft_gone") {
        deps.planViewStore.draftGone(planId, nodeId);
        await reloadNode(deps, planId, nodeId);
      } else {
        await adoptionRejected(deps, planId, nodeId, error);
      }
      return false;
    }
  }
}

/**
 * TechSpec 2.17 "Ablauf": takes the lock with purpose `adopt` (step 1), asks with UI-010 where something unsaved would be
 * lost (steps 2 and 3), then sets the result edit of the node to the start text with the answer and opens UI-004 (step
 * 5). Resolves true if the edit was set.
 */
export async function adoptAnswer(
  deps: AdoptionDeps,
  target: { planId: string; nodeId: string; saved: NodeDetailDto["result"] },
  answer: AdoptableAnswer,
  mode: AdoptionMode,
): Promise<boolean> {
  const { planId, nodeId, saved } = target;
  // A new attempt replaces the banners of an earlier one.
  deps.planViewStore.aiRequestRejected(planId, nodeId, "composer", null);
  deps.windowStore.setSaveFailure(null);
  let discarded = false;
  try {
    await deps.api.post(`/api/plans/${planId}/nodes/${nodeId}/result-lock`, resultLockResponseSchema, { purpose: "adopt", discardAiDraftId: null });
  } catch (error) {
    const aiDraftId = confirmationDraftIdOf(error);
    if (aiDraftId === null) {
      await adoptionRejected(deps, planId, nodeId, error);
      return false;
    }
    if (!(await discardConfirmedAiDraft(deps, planId, nodeId, aiDraftId))) return false;
    discarded = true;
  }
  const key = resultEditKey(planId, nodeId);
  const json = deps.inputStore.get(key);
  const edit = json === "" ? null : (JSON.parse(json) as ResultEdit);
  // REQ-075 rule 4 b: replacing a changed own edit asks with UI-010 first, without a further request.
  if (!discarded && mode === "replace" && edit !== null && needsDiscardConfirmation(edit, saved) && !(await deps.confirm())) return false;
  // REQ-075 rule 2: after a discarded AI draft the start text is the saved result.
  const own = !discarded && edit !== null && edit.basis !== "ai_draft" ? edit : null;
  const text = adoptedResultText(adoptionStartText(edit, discarded, saved), answer.text, mode);
  const origin = {
    adoptedFrom: { messageId: answer.id, at: answer.at },
    appendedFirstLine: mode === "append" ? firstContentLine(answer.text) : null,
  };
  const next: ResultEdit = own !== null
    ? { ...own, text, ...origin }
    : { text, basis: saved === null ? "empty" : "saved", aiDraftId: null, originalText: saved?.content ?? "", ...origin };
  deps.inputStore.set(key, JSON.stringify(next));
  deps.planViewStore.openResultDialog(planId, nodeId, "edit");
  // Notice and mark "Draft" of the discarded AI draft go (DER-345-03).
  if (discarded) await reloadNode(deps, planId, nodeId);
  return true;
}

export function UseInResultAction(props: {
  api: ApiClient;
  planId: string;
  nodeId: string;
  answer: AdoptableAnswer;
  /** The latest answer of the chat that can be used: the button is always visible. */
  latest: boolean;
}) {
  const { api, planId, nodeId, answer, latest } = props;
  // Guards against a second request before the answer to the first (double click).
  const requestingRef = useRef(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // UI-010 while it is open: the number of the question; the answer of the planner resolves the waiting `confirm`.
  const [question, setQuestion] = useState<number | null>(null);
  const answerRef = useRef<((replace: boolean) => void) | null>(null);
  const readOnlyPlan = useWindowState((s) => s.readOnlyPlans.get(planId) ?? null);
  const planView = usePlanViewState((s) => s.view);
  const shortTextId = useId();
  const lock = adoptionLock({
    serverDown: useServerDown(),
    readOnly: useWindowState((s) => s.readOnlyPlans.has(planId)),
    summaryRunning: useWindowState(() => windowStore.summaryRunningIn(planId, nodeId)),
    otherWindow: usePlanViewState((s) => s.node?.node.id === nodeId && s.node.resultLock === "other_window"),
    nodeGone: usePlanViewState((s) => s.goneNodeId === nodeId),
  });
  const lockTexts = lock === null ? undefined : LOCK_TEXTS[lock];
  // A reason that arises while the menu is open closes it.
  useEffect(() => {
    if (lock !== null) setMenuOpen(false);
  }, [lock]);

  /** The menu trigger stays mounted in every state, so that the button keeps the focus when a reason comes or goes. */
  const changeMenuOpen = (open: boolean) => {
    if (lock === null) setMenuOpen(open);
    else if (open && lock === "summary-running") showSummaryRunning(planViewStore, planId, nodeId);
  };

  const adopt = async (mode: AdoptionMode) => {
    if (requestingRef.current) return;
    requestingRef.current = true;
    const shown = planViewStore.getState().node;
    const saved = shown?.node.id === nodeId ? shown.result : null;
    const confirm = () =>
      new Promise<boolean>((resolve) => {
        answerRef.current = resolve;
        setQuestion((asked) => (asked ?? 0) + 1);
      });
    try {
      await adoptAnswer({ api, inputStore: windowInputs, planViewStore, windowStore, confirm }, { planId, nodeId, saved }, answer, mode);
    } finally {
      requestingRef.current = false;
      answerRef.current = null;
      setQuestion(null);
    }
  };

  /** The planner's choice in UI-010; while the server answers a confirmation, the dialog stays and ignores further choices. */
  const choose = (replace: boolean) => {
    const resolve = answerRef.current;
    if (resolve === null) return;
    answerRef.current = null;
    if (!replace) setQuestion(null);
    resolve(replace);
  };
  const shownNode = planView?.nodes.find((item) => item.id === nodeId);

  return (
    <div id={useInResultId(answer.id)} className="chat-message__actions use-in-result" data-latest={latest || undefined}>
      <MenuTrigger isOpen={menuOpen} onOpenChange={changeMenuOpen}>
        <TooltipTrigger delay={TOOLTIP_DELAY_MS} isDisabled={lockTexts === undefined}>
          <Button
            className="button use-in-result__button"
            aria-disabled={lock !== null || undefined}
            aria-describedby={lockTexts?.short === undefined ? undefined : shortTextId}
          >
            {messages["UI-003.useInResult"]}
            <Icon name="use-in-result" />
          </Button>
          <Tooltip className="tooltip" placement="bottom">
            {lockTexts?.tooltip}
          </Tooltip>
        </TooltipTrigger>
        <Popover className="menu-popover use-in-result__menu" placement="top start">
          <Menu<object> className="menu" aria-label={messages["UI-003.useInResult"]} onAction={(key) => void adopt(key as AdoptionMode)}>
            <MenuItem id="append" className="menu__item" textValue={messages["UI-003.appendAsSection"]}>
              <span className="menu__text">
                <span>{messages["UI-003.appendAsSection"]}</span>{" "}
                <span className="menu__description">{messages["UI-003.appendAsSectionDescription"]}</span>
              </span>
            </MenuItem>
            <MenuItem id="replace" className="menu__item" textValue={messages["UI-003.replaceResult"]}>
              <span className="menu__text">
                <span>{messages["UI-003.replaceResult"]}</span>{" "}
                <span className="menu__description">{messages["UI-003.replaceResultDescription"]}</span>
              </span>
            </MenuItem>
          </Menu>
        </Popover>
      </MenuTrigger>
      {question !== null && shownNode !== undefined && (
        <ReplaceDraftDialog
          variant="adopt"
          ask={question}
          node={shownNode}
          readOnly={readOnlyPlan === null || planView === null ? null : {
            planTitle: planView.title,
            affected: planView.nodes.find((item) => item.id === readOnlyPlan.affectedNodeId) ?? null,
          }}
          onKeep={() => choose(false)}
          onReplace={() => choose(true)}
        />
      )}
      {lockTexts?.short !== undefined && (
        // Not announced by the live region of the chat: the text stands at every answer.
        <span id={shortTextId} className="use-in-result__reason" aria-live="off">
          {lockTexts.short}
        </span>
      )}
    </div>
  );
}
