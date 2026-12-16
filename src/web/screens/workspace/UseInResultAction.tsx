import { useEffect, useId, useRef, useState } from "react";
import { Button, Menu, MenuItem, MenuTrigger, Popover, Tooltip, TooltipTrigger } from "react-aria-components";
import { nodeDetailSchema, resultLockResponseSchema, type NodeDetailDto } from "../../../shared/api-schemas";
import { isNodeNotFound, resultLockedReasonOf, saveFailureCauseOf, type ApiClient } from "../../api/api-client";
import { Icon } from "../../components/Icon";
import { TOOLTIP_DELAY_MS } from "../../components/IconButton";
import { inputStore as windowInputs, needsDiscardConfirmation, resultEditKey, type InputStore, type ResultEdit } from "../../state/input-store";
import { firstContentLine } from "../../state/new-section-marker";
import { planViewStore, usePlanViewState, type PlanViewStore } from "../../state/plan-view-store";
import { adoptedResultText, adoptionStartText, type AdoptableAnswer } from "../../state/result-adoption";
import { useServerDown, useWindowState, windowStore, type WindowStore } from "../../state/window-store";
import { messages } from "../../text/messages";

// "Use in result" at a complete AI answer of UI-003 (TechSpec 2.17, REQ-075; screen.md UI-003 "Use in result"): menu
// button (`corner-down-right`, React Aria `MenuTrigger`/`Menu`) with "Append as section" and "Replace result". It is
// always in the DOM and in the tab order; at the latest answer that can be used it is always visible, at older ones only
// while the message is hovered or holds the focus (CSS). Esc closes the menu and the focus returns to the button.
// An entry asks the server first, also if this window holds the lock (step 1: `POST …/result-lock` with
// `purpose: "adopt"`); after `200` the window adds the answer to its result edit (step 5): nothing is saved, no AI request
// is sent, and the data notice (UI-009) plays no part. Then `planViewStore.openResultDialog` opens UI-004 in edit mode, with
// "Unsaved changes", the line "Started from the message of <time>" and the focus in "Result (Markdown)"; until UI-004 is a
// dialog (task #356) its entry in the inputStore shows it in the chat column. One request at a time (double click).
// The additional text of an entry is part of its name (no `description` slot), so that name and visible text agree (axe
// `label-content-name-mismatch`).
// Not available (TechSpec 2.17 "Gesperrt", `adoptionLock`): `aria-disabled`, still focusable, with the reason as short text
// beside the button and as tooltip. Activating it opens no menu and sends nothing; while a summary of this node runs it
// shows MSG-003 above the input, the other reasons already have their banner. If the window did not know the reason yet,
// the server rejects the request (step 4, `adoptionRejected`); the result edit stays unchanged.
// Not yet here: UI-010 before "Replace result" over a changed own edit and after `409 replace_confirmation_required`
// (task #346); until then they change nothing.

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
  planViewStore: Pick<PlanViewStore, "openResultDialog" | "getState" | "aiRequestRejected" | "nodeGone" | "setNode">;
  windowStore: Pick<WindowStore, "setSaveFailure">;
};

/**
 * Step 4 of TechSpec 2.17 "Ablauf". `409 plan_read_only` (MSG-005) and a network error (server-down) are handled by the
 * ApiClient; an unexpected error shows MSG-002 in the chat column (TechSpec 2.0, K-02).
 */
async function adoptionRejected({ api, planViewStore, windowStore }: AdoptionDeps, planId: string, nodeId: string, error: unknown) {
  const reason = resultLockedReasonOf(error);
  if (reason === "summary_running") {
    showSummaryRunning(planViewStore, planId, nodeId);
  } else if (reason === "other_window") {
    // UI-003.permission with MSG-011 comes from the lock in the node detail.
    await api.get(`/api/plans/${planId}/nodes/${nodeId}`, nodeDetailSchema).then(
      (detail) => planViewStore.setNode(planId, detail),
      () => undefined,
    );
  } else if (isNodeNotFound(error)) {
    planViewStore.nodeGone(planId, nodeId);
  } else {
    const cause = saveFailureCauseOf(error);
    if (cause !== null) windowStore.setSaveFailure({ planId, nodeId, cause });
  }
}

/**
 * Steps 1, 2 (case without question), 4 and 5 of TechSpec 2.17 "Ablauf": takes the lock with purpose `adopt`, then sets the
 * result edit of the node to the start text with the answer and opens UI-004. Resolves true if the edit was set.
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
  try {
    await deps.api.post(`/api/plans/${planId}/nodes/${nodeId}/result-lock`, resultLockResponseSchema, { purpose: "adopt", discardAiDraftId: null });
  } catch (error) {
    // UI-010 after `409 replace_confirmation_required` follows with task #346.
    await adoptionRejected(deps, planId, nodeId, error);
    return false;
  }
  const key = resultEditKey(planId, nodeId);
  const json = deps.inputStore.get(key);
  const edit = json === "" ? null : (JSON.parse(json) as ResultEdit);
  // REQ-075 rule 4 b: replacing a changed own edit asks with UI-010 first (task #346); until then nothing is replaced.
  if (mode === "replace" && edit !== null && needsDiscardConfirmation(edit, saved)) return false;
  const text = adoptedResultText(adoptionStartText(edit, false, saved), answer.text, mode);
  const origin = {
    adoptedFrom: { messageId: answer.id, at: answer.at },
    appendedFirstLine: mode === "append" ? firstContentLine(answer.text) : null,
  };
  const next: ResultEdit =
    edit !== null && edit.basis !== "ai_draft"
      ? { ...edit, text, ...origin }
      : { text, basis: saved === null ? "empty" : "saved", aiDraftId: null, originalText: saved?.content ?? "", ...origin };
  deps.inputStore.set(key, JSON.stringify(next));
  deps.planViewStore.openResultDialog(planId, nodeId, "edit");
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
    try {
      await adoptAnswer({ api, inputStore: windowInputs, planViewStore, windowStore }, { planId, nodeId, saved }, answer, mode);
    } finally {
      requestingRef.current = false;
    }
  };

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
      {lockTexts?.short !== undefined && (
        // Not announced by the live region of the chat: the text stands at every answer.
        <span id={shortTextId} className="use-in-result__reason" aria-live="off">
          {lockTexts.short}
        </span>
      )}
    </div>
  );
}
