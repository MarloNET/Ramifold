import { useEffect, useId, useRef, useState, type Ref } from "react";
import { createPortal } from "react-dom";
import {
  requestSummaryResponseSchema,
  resultLockResponseSchema,
  type NodeDetailDto,
  type ResultLockDto,
} from "../../../shared/api-schemas";
import type { CauseCode } from "../../../shared/codes";
import { ApiError, resultLockedReasonOf, saveFailureCauseOf, type ApiClient, type SaveFailureCause } from "../../api/api-client";
import {
  AiRequestRunningBanner,
  Banner,
  ResultLockedBanner,
  SaveFailedBanner,
  SummaryFailedBanner,
  type ReadOnlyNotice,
} from "../../components/Banner";
import { DataNoticeDialog } from "../../components/DataNoticeDialog";
import { Icon } from "../../components/Icon";
import { IconButton } from "../../components/IconButton";
import { MarkdownView } from "../../components/MarkdownView";
import { StatusBadge } from "../../components/StatusBadge";
import { inputStore } from "../../state/input-store";
import { planViewStore, usePlanViewState, type AiRequestRejection } from "../../state/plan-view-store";
import { useServerDown, useWindowState, windowStore } from "../../state/window-store";
import { messages } from "../../text/messages";
import { aiRequestRejectionOf } from "./ChatComposer";
import { ReplaceDraftDialog } from "./ReplaceDraftDialog";

// Section "Result" of UI-003 (TechSpec 2.5 "Zustandsabbildung", 2.10): status pill with symbol and word, the actions
// "Edit result" (`pencil`, opens UI-004) and "Summarize with AI" (`sparkles`), and the content of the current version;
// without a version "No result yet." with the pill "No result yet" (UI-003.empty). The content as Markdown
// (MarkdownView, REQ-048). Above the head the backflow note (REQ-046) as info banner with the children from `backflow`
// (singular or plural text); the server computes it on every load, so it disappears once the node's result is saved
// again.
// "Summarize with AI" has the preconditions of "Send" (TechSpec 2.10, 2.11): it stays focusable with `aria-disabled`
// while any AI request of the instance runs; if the data notice is not confirmed, UI-009 opens and the request is sent
// after "Continue" (also after `409 consent_required`), "Cancel"/ESC send nothing. While a summary runs for this node,
// in every window (events `ai_request_started`/`ai_request_finished`) "Edit result" and "Summarize with AI" are
// `aria-disabled` and the running indicator "AI request running in <number> <title>" (`loader-circle`, `role="status"`)
// shows below the head. After a failed summary of this window the error banner MSG-016 shows at the top of the section
// (UI-003.error; after Stop none); the saved result below stays as it was. An unedited AI draft has the info banner
// with "Review AI draft". If the node has an AI draft or this window edits its result (`inputStore`), "Summarize with
// AI" first opens the replace dialog UI-010; "Keep my draft"/ESC send nothing, "Summarize and replace" sends the
// request with `replaceConfirmed: true` (after UI-009 if needed). `409 replace_confirmation_required` (an AI draft this
// window does not know yet, TechSpec 2.10) opens UI-010 as well. A failed write of the summary request
// (`500 save_failed`, an unexpected error) shows MSG-002 above the node head (`windowStore.saveFailure`, TechSpec 2.0);
// "Summarize with AI" again is the retry.
// Result lock between windows (TechSpec 2.5, REQ-071): "Edit result" and "Review AI draft" take the lock with
// `POST …/result-lock` before UI-004 opens. While another window holds it (`resultLock` `other_window` when the node
// was opened, or `409 result_locked` `other_window` from taking it with an older view, UI-004.permission), the section
// is in state UI-003.permission: the info banner MSG-011 with "Check again" in the banner strip of the workspace
// (`bannerStrip`, TechSpec 2.19 "Aufbau", K-01; without one at the top of the section), beside the status pill the lock
// with "being edited in another window", and "Edit result" and "Summarize with AI" `aria-disabled` and described by that
// text; the saved result stays readable, title and objective stay editable (A-UX-05). An AI draft of the node shows
// below the saved result, read-only, with the UI-004 notice "AI draft, not saved yet" (AC-REQ-071-08, DER-62-06); the
// notice with "Review AI draft" shows only while the lock is free. There is no live update: only
// "Check again" (`GET …/result-lock`) or opening the node again changes the view; once the lock is free, the banner goes
// and both actions are active, and the focus moves to "Edit result". Saving and discarding release the lock of the
// window (task #137), so the section treats a `mine` of an older node detail as `free`. Only the running summary
// itself (`aiRequest`, live in every window) disables both: `summary_running` from the node detail or a
// `409 result_locked` is a view from during the request, so once no summary of the node runs any more the section
// checks the lock anew (TechSpec 2.10 "Ende": unchanged and editable again after a failed or stopped summary). An
// unexpected error while taking the lock shows MSG-002 like a failed write (TechSpec 2.0).
// "Collapse result" (`column-right`, `aria-expanded`) in the head narrows the result area to 44 px (`onCollapse` of
// WorkspaceLayout, TechSpec 2.19 "Eingeklappt"); it needs no server and stays usable in every state.
// MSG-003 (REQ-069, TechSpec 2.7 UI-003.disabled, 2.10 "Auslösen" step 1): activating the disabled "Summarize with AI"
// while an AI request of the instance runs, also a summary of this node, sends nothing and shows the warning banner
// "AI request running in <Nr> <Titel>. Your request was not sent." at the top of the section, as does `409
// ai_request_running`; result and tree stay unchanged. One MSG-003 per window (`planViewStore.aiRequestRejection`): it
// goes with the next AI action of the node or another node. "Edit result" shows nothing (AL-11).
// While the plan is read-only (TechSpec 2.12) "Edit result" and "Summarize with AI" are `aria-disabled` and activating
// them does nothing; the result stays readable. An open UI-010 stays open with MSG-005 and "Summarize and replace"
// disabled. server-down (TechSpec 2.2, AL-12): "Edit result", "Summarize with AI", "Review AI draft" and "Check again"
// are `aria-disabled` and do nothing (no MSG-003), the running indicator of a summary goes, the result stays as loaded.

export function ResultSection(props: {
  api: ApiClient;
  planId: string;
  node: { id: string; number: string | null; title: string };
  result: NodeDetailDto["result"];
  aiDraft: NodeDetailDto["aiDraft"];
  resultLock: NodeDetailDto["resultLock"];
  backflow: NodeDetailDto["backflow"];
  onEditResult: () => void;
  onReviewAiDraft: () => void;
  /** After `202` of the summary request. */
  onSummaryRequested: () => void;
  /** "Edit result", so that the focus can return to it when the editor closes (UI-004 "Discard draft"). */
  editResultRef?: Ref<HTMLButtonElement>;
  /** The cause of this window's last failed summary of the node (MSG-016), null without one. */
  summaryFailure?: CauseCode | null;
  /** MSG-005 while the plan is read-only, null otherwise. */
  readOnly?: ReadOnlyNotice | null;
  /** "Collapse result" in the head; without it the head has no such button. */
  onCollapse?: () => void;
  /** The banner strip of the workspace for MSG-011; null: MSG-011 at the top of the section. */
  bannerStrip?: HTMLElement | null;
}) {
  const {
    api,
    planId,
    node,
    result,
    aiDraft,
    resultLock,
    backflow,
    onEditResult,
    onReviewAiDraft,
    onSummaryRequested,
    editResultRef,
    summaryFailure = null,
    readOnly = null,
    onCollapse,
    bannerStrip = null,
  } = props;
  const aiRequest = useWindowState((s) => s.aiRequest);
  const serverDown = useServerDown();
  const consentConfirmed = useWindowState((s) => s.consentConfirmed);
  // UI-009 open, with the replace confirmation to send after "Continue"; null while closed.
  const [dataNotice, setDataNotice] = useState<{ replaceConfirmed: boolean } | null>(null);
  const [replaceDialog, setReplaceDialog] = useState(false);
  const rejection = usePlanViewState((s) =>
    s.aiRequestRejection?.nodeId === node.id && s.aiRequestRejection.place === "result" ? s.aiRequestRejection.rejection : null,
  );
  const setRejection = (next: AiRequestRejection | null) => planViewStore.aiRequestRejected(planId, node.id, "result", next);
  // MSG-002 of a write of this section, for the node it happened in.
  const [saveFailure, setSaveFailure] = useState<{ nodeId: string; cause: SaveFailureCause } | null>(null);
  useEffect(() => setSaveFailure(null), [node.id]);
  const failed = (error: unknown) => {
    const cause = saveFailureCauseOf(error);
    if (cause !== null) setSaveFailure({ nodeId: node.id, cause });
  };
  // Guards against a second request before the answer to the first (double click).
  const requestingRef = useRef(false);
  // The lock as this window last checked it ("Check again", `409 result_locked`), valid while the node detail still has
  // the `resultLock` it was checked against; opening the node again mounts the section anew.
  const [checkedLock, setCheckedLock] = useState<{ basedOn: ResultLockDto; resultLock: ResultLockDto } | null>(null);
  const viewed = checkedLock !== null && checkedLock.basedOn === resultLock ? checkedLock.resultLock : resultLock;
  // The section shows only without an edit of this window (opening rule, TechSpec 2.5), and saving or discarding the
  // edit released the lock (DER-62-05): a `mine` from a node detail loaded during the edit is from before the release.
  const lock = viewed === "mine" ? "free" : viewed;
  const otherWindow = lock === "other_window";
  const summaryRunning = aiRequest?.kind === "summarize" && aiRequest.planId === planId && aiRequest.nodeId === node.id;
  const editDisabled = summaryRunning || otherWindow || readOnly !== null || serverDown;
  const lockNoteId = useId();
  const editResultButton = useRef<HTMLButtonElement | null>(null);
  const lockUrl = `/api/plans/${planId}/nodes/${node.id}/result-lock`;
  const checkLocked = (error: unknown) => {
    const reason = resultLockedReasonOf(error);
    if (reason !== null) setCheckedLock({ basedOn: resultLock, resultLock: reason });
  };

  // `summary_running` seen while no summary of the node runs (any more): the request ended, so the view is stale.
  const staleSummaryLock = lock === "summary_running" && !summaryRunning;
  useEffect(() => {
    if (!staleSummaryLock) return;
    let current = true;
    api.get(lockUrl, resultLockResponseSchema).then(
      ({ resultLock: checked }) => current && setCheckedLock({ basedOn: resultLock, resultLock: checked }),
      () => {
        // The actions stay active; taking the lock asks the server again.
      },
    );
    return () => {
      current = false;
    };
  }, [staleSummaryLock, api, lockUrl, resultLock]);

  /** "Edit result" and "Review AI draft": UI-004 opens only once this window holds the lock (TechSpec 2.5). */
  const openWithLock = async (open: () => void) => {
    if (requestingRef.current || serverDown) return;
    requestingRef.current = true;
    windowStore.setSaveFailure(null);
    setSaveFailure(null);
    try {
      await api.post(lockUrl, resultLockResponseSchema, {});
      open();
    } catch (error) {
      checkLocked(error);
      failed(error);
    } finally {
      requestingRef.current = false;
    }
  };

  /** "Check again" in MSG-011: checks the lock anew without reloading the node. */
  const checkAgain = async () => {
    if (requestingRef.current || serverDown) return;
    requestingRef.current = true;
    try {
      const { resultLock: checked } = await api.get(lockUrl, resultLockResponseSchema);
      setCheckedLock({ basedOn: resultLock, resultLock: checked });
      // The banner with the focused "Check again" goes unless the lock is still held by another window.
      if (checked !== "other_window") editResultButton.current?.focus();
    } catch {
      // The banner stays; the next "Check again" tries again.
    } finally {
      requestingRef.current = false;
    }
  };

  const summarize = async ({ replaceConfirmed = false, consent = consentConfirmed !== false } = {}) => {
    if (readOnly !== null || serverDown || requestingRef.current) return;
    const running = windowStore.getState().aiRequest;
    setRejection(running === null ? null : { variant: "request", nodeNumber: running.nodeNumber, nodeTitle: running.nodeTitle });
    if (running !== null || editDisabled) return;
    if (!replaceConfirmed && (aiDraft !== null || inputStore.hasResultEdit(planId, node.id))) {
      setReplaceDialog(true);
      return;
    }
    if (!consent) {
      setDataNotice({ replaceConfirmed });
      return;
    }
    requestingRef.current = true;
    windowStore.setSaveFailure(null);
    setSaveFailure(null);
    const answered = windowStore.ownRequestSending();
    try {
      const { requestId } = await api.post(
        `/api/plans/${planId}/nodes/${node.id}/summary/request`, requestSummaryResponseSchema, { replaceConfirmed },
      );
      onSummaryRequested();
      windowStore.ownRequestStarted(requestId, { kind: "summarize", planId, nodeId: node.id });
    } catch (error) {
      setRejection(aiRequestRejectionOf(error, "request"));
      const code = error instanceof ApiError ? error.body?.error.code : undefined;
      if (code === "consent_required") {
        windowStore.setConsentConfirmed(false);
        setDataNotice({ replaceConfirmed });
      } else if (code === "replace_confirmation_required") {
        setReplaceDialog(true);
      }
      checkLocked(error);
      failed(error);
    } finally {
      answered();
      requestingRef.current = false;
    }
  };

  const lockedBanner = <ResultLockedBanner disabled={serverDown} onCheckAgain={() => void checkAgain()} />;

  return (
    <section className="node-section result-section" aria-labelledby="result-heading">
      {rejection !== null && <AiRequestRunningBanner {...rejection} />}
      {saveFailure?.nodeId === node.id && <SaveFailedBanner cause={saveFailure.cause} />}
      {summaryFailure !== null && <SummaryFailedBanner cause={summaryFailure} />}
      {otherWindow && (bannerStrip === null ? lockedBanner : createPortal(lockedBanner, bannerStrip))}
      {backflow.length > 0 && <Banner variant="info">{messages["UI-003.backflow"](backflow)}</Banner>}
      {aiDraft !== null && lock === "free" && (
        <Banner variant="info">
          <div className="result-draft-notice">
            <span>{messages["UI-003.aiDraftNotice"]}</span>
            <button type="button" className="button" aria-disabled={serverDown || undefined} onClick={() => void openWithLock(onReviewAiDraft)}>
              {messages["UI-003.reviewAiDraft"]}
            </button>
          </div>
        </Banner>
      )}
      <div className="node-section__head">
        <h2 id="result-heading">{messages["UI-003.result"]}</h2>
        <StatusBadge kind={result?.status ?? "open"} />
        {otherWindow && (
          <span className="result-lock-note" id={lockNoteId}>
            <Icon name="locked" />
            {messages["UI-003.beingEditedInAnotherWindow"]}
          </span>
        )}
        <div className="node-section__actions">
          <button
            type="button"
            className="button"
            ref={(element) => {
              editResultButton.current = element;
              if (typeof editResultRef === "function") editResultRef(element);
              else if (editResultRef) editResultRef.current = element;
            }}
            aria-disabled={editDisabled || undefined}
            aria-describedby={otherWindow ? lockNoteId : undefined}
            onClick={() => !editDisabled && void openWithLock(onEditResult)}
          >
            <Icon name="edit-result" />
            {messages["UI-003.editResult"]}
          </button>
          {onCollapse !== undefined && (
            <IconButton icon="column-right" label={messages["UI-003.collapseResult"]} ariaExpanded onPress={onCollapse} />
          )}
        </div>
      </div>
      {summaryRunning && !serverDown && (
        <p className="ai-running-indicator" role="status">
          <Icon name="ai-running" />
          {messages["UI-003.aiRequestRunning"](node.number, node.title)}
        </p>
      )}
      {result === null ? (
        <p className="result-empty">{messages["UI-003.noResult"]}</p>
      ) : (
        <div className="result-content">
          <MarkdownView text={result.content} />
        </div>
      )}
      {aiDraft !== null && otherWindow && (
        <div className="result-ai-draft">
          <Banner variant="info">{messages["UI-004.aiDraft"]}</Banner>
          <div className="result-ai-draft__content">
            <MarkdownView text={aiDraft.content} />
          </div>
        </div>
      )}
      {/* Below the result text, last in the tab order of the column (screen.md UI-003, Design 0.5). */}
      <div className="result-section__footer">
            <button
              type="button"
              className="button"
              aria-disabled={aiRequest !== null || editDisabled || undefined}
              aria-describedby={otherWindow ? lockNoteId : undefined}
              onClick={() => void summarize()}
            >
              <Icon name="summarize" />
              {messages["UI-003.summarizeWithAi"]}
            </button>
      </div>
      {replaceDialog && (
        <ReplaceDraftDialog
          node={node}
          readOnly={readOnly}
          onKeep={() => setReplaceDialog(false)}
          onReplace={() => {
            setReplaceDialog(false);
            void summarize({ replaceConfirmed: true });
          }}
        />
      )}
      {dataNotice !== null && (
        <DataNoticeDialog
          api={api}
          mode="confirm"
          onClose={() => setDataNotice(null)}
          onConfirmed={() => {
            windowStore.setConsentConfirmed(true);
            setDataNotice(null);
            void summarize({ replaceConfirmed: dataNotice.replaceConfirmed, consent: true });
          }}
        />
      )}
    </section>
  );
}
