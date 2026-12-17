import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { requestSummaryResponseSchema, type NodeDetailDto } from "../../../shared/api-schemas";
import type { AiRequestInfo } from "../../../shared/sse-events";
import { ApiError, isNodeNotFound, type ApiClient } from "../../api/api-client";
import type { ReadOnlyNotice } from "../../components/Banner";
import { DataNoticeDialog } from "../../components/DataNoticeDialog";
import { Icon } from "../../components/Icon";
import { inputStore, needsReplaceConfirmation, resultEditKey, type ResultEdit } from "../../state/input-store";
import { planViewStore, usePlanViewState, type AiRequestRejection } from "../../state/plan-view-store";
import { useServerDown, useWindowState, windowStore } from "../../state/window-store";
import { messages } from "../../text/messages";
import { agentUnavailableCauseOf, aiRequestRejectionOf } from "./ChatComposer";
import { ReplaceDraftDialog } from "./ReplaceDraftDialog";

// "Summarize with AI" (TechSpec 2.10 "Auslösen", 4.3; Design UI-003, UI-004, UI-010, FLOW-005) for UI-003 (ResultSection)
// and UI-004 (ResultEditor, foot before "Discard draft"). The button (`summarize`, text visible) stays focusable with
// `aria-disabled` while nothing may be sent. Activating it:
// 1. read-only or server-down: nothing, server-down before a running AI request (no MSG-003, v0.29 N-29); an AI request
//    of the instance runs: MSG-003 at the top of the view (`planViewStore.aiRequestRejection`, place `result`); the view
//    disables it for its own reasons (`disabled`): nothing. A second request before the answer is ignored.
// 2. Data notice not confirmed: UI-009 first ("Continue" goes on, "Cancel"/ESC sends nothing).
// 3. `needsReplaceConfirmation(aiDraft, edit)`, with `edit` read here from the `inputStore` in every view (v0.31,
//    FIND-047, AL-23; null without an entry): UI-010 with the focus on "Keep my draft"; "Summarize and replace" sends
//    `replaceConfirmed: true`, "Keep my draft"/ESC send nothing. Otherwise the request starts at once with `false`.
// 4. `onOwnRequestSubmitting` (end banners, 2.6), then `POST …/summary/request`; on `202` `windowStore.ownRequestStarted`
//    records the request.
// 5. `409 consent_required` → UI-009, `409 replace_confirmation_required` → UI-010, as in steps 2 and 3.
// 6. `409 ai_request_running` → MSG-003; `409 agent_unavailable` → MSG-001 (`windowStore.agentProblem`, like "Send");
//    `404 node_not_found` from UI-003 → `planViewStore.nodeGone` (MSG-004, N-28); every other error goes
//    to the view (`onFailed`), which shows its banner. The result edit in the input store stays unchanged.
// 7. When UI-009 or UI-010 closes, the focus returns to this button.
// After `failed` or `aborted` of the own summary of its node, and when the window goes server-down during it (the
// running indicator banner disappears), the button takes the focus by `takesFocusAfterSummary` (TechSpec 2.10 "Wer was
// tut"), in UI-004 and in UI-003 (ResultSection). In UI-003 the decision is taken after the render without the banner, so
// that a focus on "Stop" counts as lost.

/**
 * What activating the button does before any dialog (TechSpec 2.10 "Auslösen" step 1): nothing while read-only or
 * server-down, also if an AI request is still recorded (v0.29, N-29); MSG-003 while an AI request of the instance runs;
 * nothing while the view disables the button; else go on.
 */
export function summarizeActivation(state: {
  readOnly: boolean;
  serverDown: boolean;
  aiRequest: AiRequestInfo | null;
  disabled: boolean;
}): "nothing" | "ai-request-running" | "disabled" | "go" {
  if (state.readOnly || state.serverDown) return "nothing";
  if (state.aiRequest !== null) return "ai-request-running";
  return state.disabled ? "disabled" : "go";
}

/**
 * Whether the button takes the focus after the own summary of its node ended with `failed` or `aborted`, or when the
 * window went server-down during it (TechSpec 2.10 "Wer was tut", v0.27; v0.29 AL-13): UI-004 always after an end;
 * at server-down, and in UI-003, only if the focus was lost with the running indicator banner (`focusLost`:
 * `document.activeElement` is null or body after the render without the banner).
 */
export function takesFocusAfterSummary(state: { view: "UI-003" | "UI-004"; serverDown: boolean; focusLost: boolean }): boolean {
  return (state.view === "UI-004" && !state.serverDown) || state.focusLost;
}

const focusLost = () => document.activeElement === null || document.activeElement === document.body;

/** MSG-003 of "Summarize with AI" for the node, shown by the view at its top; null without one. */
export function useSummarizeRejection(nodeId: string): AiRequestRejection | null {
  return usePlanViewState((s) =>
    s.aiRequestRejection?.nodeId === nodeId && s.aiRequestRejection.place === "result" ? s.aiRequestRejection.rejection : null,
  );
}

/** The result edit of this window for the node from the `inputStore` (TechSpec 2.10 "Auslösen"); null without one. */
export function resultEditOf(planId: string, nodeId: string): ResultEdit | null {
  const json = inputStore.get(resultEditKey(planId, nodeId));
  return json === "" ? null : JSON.parse(json) as ResultEdit;
}

type Dialog = { kind: "data-notice"; replaceConfirmed: boolean } | { kind: "replace" } | null;

export function SummarizeAction(props: {
  api: ApiClient;
  planId: string;
  node: { id: string; number: string | null; title: string };
  aiDraft: NodeDetailDto["aiDraft"];
  /** The view that hangs the button in: UI-003 reports `404 node_not_found` via `nodeGone`, UI-004 via `onFailed`. */
  view: "UI-003" | "UI-004";
  /** MSG-005 while the plan is read-only, null otherwise. */
  readOnly: ReadOnlyNotice | null;
  /** Disabled for a reason of the view (UI-003: summary of the node running, lock of another window; UI-004: saving). */
  disabled?: boolean;
  /** Id of the element that explains why the button is disabled. */
  describedBy?: string;
  /** Immediately before the `POST`, after the checks and dialogs (TechSpec 2.6): end banners and those of an earlier attempt go. */
  onOwnRequestSubmitting: (planId: string, nodeId: string) => void;
  /** Any other failure of the request, for the banner of the view (TechSpec 2.10 "Auslösen" step 6). */
  onFailed: (error: unknown) => void;
}) {
  const { api, planId, node, aiDraft, view, readOnly, disabled = false, describedBy, onOwnRequestSubmitting, onFailed } = props;
  const aiRequest = useWindowState((s) => s.aiRequest);
  const consentConfirmed = useWindowState((s) => s.consentConfirmed);
  const serverDown = useServerDown();
  const [dialog, setDialog] = useState<Dialog>(null);
  const button = useRef<HTMLButtonElement>(null);
  // Guards against a second request before the answer to the first (double click).
  const requestingRef = useRef(false);
  const returnFocus = useRef(false);
  const ownSummary = useWindowState(() => windowStore.ownSummaryIn(planId, node.id));
  useEffect(
    () =>
      windowStore.onOwnRequestEnded((request, end) => {
        if (view !== "UI-004" || request.kind !== "summarize" || request.planId !== planId || request.nodeId !== node.id) return;
        if (end.outcome !== "failed" && end.outcome !== "aborted") return;
        if (takesFocusAfterSummary({ view, serverDown: false, focusLost: focusLost() })) button.current?.focus();
      }),
    [planId, node.id, view],
  );
  // UI-003: after the render in which the end of the own summary removed the banner (`ownSummaryIn` became null).
  const shownSummary = useRef(ownSummary);
  useLayoutEffect(() => {
    const ended = shownSummary.current;
    shownSummary.current = ownSummary;
    if (view !== "UI-003" || ended === null || ownSummary !== null) return;
    const end = windowStore.getState().lastFinished;
    if (end?.requestId !== ended || (end.outcome !== "failed" && end.outcome !== "aborted")) return;
    if (takesFocusAfterSummary({ view, serverDown: false, focusLost: focusLost() })) button.current?.focus();
  }, [ownSummary]);
  // After the render in which server-down removed the running indicator banner (and a focused "Stop" with it).
  useLayoutEffect(() => {
    if (!serverDown || ownSummary === null) return;
    if (takesFocusAfterSummary({ view, serverDown, focusLost: focusLost() })) button.current?.focus();
    // Only the switch to server-down counts; the own summary stays recorded after it (no end arrives any more).
  }, [serverDown]);
  const setRejection = (next: AiRequestRejection | null) => planViewStore.aiRequestRejected(planId, node.id, "result", next);

  const closeDialog = (next: Dialog = null) => {
    returnFocus.current = true;
    setDialog(next);
  };
  useEffect(() => {
    if (dialog !== null || !returnFocus.current) return;
    returnFocus.current = false;
    button.current?.focus();
  }, [dialog]);

  const summarize = async ({ replaceConfirmed = false, consent = consentConfirmed !== false } = {}) => {
    if (requestingRef.current) return;
    const running = windowStore.getState().aiRequest;
    const activation = summarizeActivation({ readOnly: readOnly !== null, serverDown, aiRequest: running, disabled });
    if (activation === "nothing") return;
    // A new attempt replaces an earlier MSG-003.
    setRejection(running === null ? null : { variant: "request", nodeNumber: running.nodeNumber, nodeTitle: running.nodeTitle });
    if (activation !== "go") return;
    if (!consent) {
      setDialog({ kind: "data-notice", replaceConfirmed });
      return;
    }
    if (!replaceConfirmed && needsReplaceConfirmation(aiDraft, resultEditOf(planId, node.id))) {
      setDialog({ kind: "replace" });
      return;
    }
    requestingRef.current = true;
    windowStore.setSaveFailure(null);
    onOwnRequestSubmitting(planId, node.id);
    const answered = windowStore.ownRequestSending();
    try {
      const { requestId } = await api.post(
        `/api/plans/${planId}/nodes/${node.id}/summary/request`, requestSummaryResponseSchema, { replaceConfirmed },
      );
      windowStore.ownRequestStarted(requestId, { kind: "summarize", planId, nodeId: node.id });
    } catch (error) {
      const rejection = aiRequestRejectionOf(error, "request");
      setRejection(rejection);
      const code = error instanceof ApiError ? error.body?.error.code : undefined;
      const agentCause = agentUnavailableCauseOf(error);
      if (code === "consent_required") {
        windowStore.setConsentConfirmed(false);
        setDialog({ kind: "data-notice", replaceConfirmed });
      } else if (code === "replace_confirmation_required") {
        setDialog({ kind: "replace" });
      } else if (agentCause !== null) {
        windowStore.setAgentProblem(agentCause);
      } else if (view === "UI-003" && isNodeNotFound(error)) {
        planViewStore.nodeGone(planId, node.id);
      } else if (rejection === null) {
        onFailed(error);
      }
    } finally {
      answered();
      requestingRef.current = false;
    }
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        className="button"
        aria-disabled={aiRequest !== null || disabled || readOnly !== null || serverDown || undefined}
        aria-describedby={describedBy}
        onClick={() => void summarize()}
      >
        <Icon name="summarize" />
        {messages["UI-003.summarizeWithAi"]}
      </button>
      {dialog?.kind === "replace" && (
        <ReplaceDraftDialog
          node={node}
          readOnly={readOnly}
          onKeep={() => closeDialog()}
          onReplace={() => {
            closeDialog();
            void summarize({ replaceConfirmed: true });
          }}
        />
      )}
      {dialog?.kind === "data-notice" && (
        <DataNoticeDialog
          api={api}
          mode="confirm"
          onClose={() => closeDialog()}
          onConfirmed={() => {
            windowStore.setConsentConfirmed(true);
            closeDialog();
            void summarize({ replaceConfirmed: dialog.replaceConfirmed, consent: true });
          }}
        />
      )}
    </>
  );
}
