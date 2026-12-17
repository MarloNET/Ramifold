import { useEffect, useId, useRef, useState, type Ref } from "react";
import { createPortal } from "react-dom";
import type { NodeDetailDto, ResultLockDto } from "../../../shared/api-schemas";
import type { CauseCode } from "../../../shared/codes";
import { resultLockedReasonOf, saveFailureCauseOf, type ApiClient, type SaveFailureCause } from "../../api/api-client";
import {
  AiRequestRunningBanner,
  Banner,
  ResultLockedBanner,
  SaveFailedBanner,
  SummaryFailedBanner,
  type ReadOnlyNotice,
} from "../../components/Banner";
import { Icon } from "../../components/Icon";
import { IconButton } from "../../components/IconButton";
import { MarkdownView } from "../../components/MarkdownView";
import { StatusBadge } from "../../components/StatusBadge";
import { findNewSectionLine } from "../../state/new-section-marker";
import { planViewStore, usePlanViewState } from "../../state/plan-view-store";
import { useServerDown, useWindowState, windowStore } from "../../state/window-store";
import { messages } from "../../text/messages";
import { DiscardDraftAction, type DiscardFailure } from "./DiscardDraftAction";
import { SummarizeAction, useSummarizeRejection } from "./SummarizeAction";

// Section "Result" of UI-003 (TechSpec 2.5 "Zustandsabbildung", 2.10): status pill with symbol and word, the actions
// "Edit result" (icon button `pencil`, opens UI-004) and "Summarize with AI" (`sparkles`), and the content of the current version;
// without a version "No result yet." with the pill "No result yet" (UI-003.empty). The content as Markdown
// (MarkdownView, REQ-048). Above the head the backflow note (REQ-046) as info banner with the children from `backflow`
// (singular or plural text); the server computes it on every load, so it disappears once the node's result is saved
// again.
// "Summarize with AI" has the preconditions of "Send" (TechSpec 2.10, 2.11): it stays focusable with `aria-disabled`
// while any AI request of the instance runs; if the data notice is not confirmed, UI-009 opens and the request is sent
// after "Continue" (also after `409 consent_required`), "Cancel"/ESC send nothing. While a summary runs for this node,
// in every window (events `ai_request_started`/`ai_request_finished`) "Edit result" and "Summarize with AI" are
// `aria-disabled` and below the head, above the result text, stands the running indicator (TechSpec 2.10 "UI-003 während
// der Anfrage", in this order): none while server-down; with `onStop` (this window's own summary of the node,
// `windowStore.ownSummaryIn`) the banner `running` "AI request running in <number> <title>. A summary is being created.
// …" with "Stop" (UI-003.summarizing, usable also while read-only); otherwise the short form "AI request running in
// <number> <title>" (`loader-circle`, `role="status"`) without "Stop" (a summary from another window). After a failed
// summary of this window the error banner MSG-016 shows at the top of the section (UI-003.error; after Stop none); the
// saved result below stays as it was. An unedited AI draft has the info banner
// with "Review AI draft". "Summarize with AI" is the unit SummarizeAction (TechSpec 2.10 "Auslösen"): UI-009, then
// UI-010 if something unsaved would be replaced (`needsReplaceConfirmation` with the edit of this window), `409
// replace_confirmation_required` opens UI-010 as well. A failed write of the summary request
// (`500 save_failed`, an unexpected error) shows MSG-002 at the top of this section (TechSpec 2.0, 2.19); "Summarize with
// AI" again is the retry, and the MSG-002 goes immediately before its `POST` (TechSpec 2.6).
// With a result edit of this window (TechSpec 2.5 "Öffnen eines Knotens", REQ-073) the notice "Draft in this window"
// (`Banner` `draft`, "You have unsaved changes to this result.") with "Continue editing" and "Discard draft"
// (DiscardDraftAction) stands instead of the AI draft notice; the text below stays the saved result. After discarding,
// the focus moves to "Edit result"; a failed discard keeps the edit and shows MSG-002 at the top of the section, MSG-017
// or MSG-004 through the view (`onDiscardFailed`). "Open result in large
// view" (`open-large`) opens UI-004 in read mode in every state, also without the lock, read-only and server-down.
// Result lock between windows (TechSpec 2.5, REQ-071): "Edit result" and "Review AI draft" take the lock with
// `POST …/result-lock` before UI-004 opens (WorkspaceScreen). While another window holds it (`resultLock` `other_window` when the node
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
// unexpected error while taking the lock shows MSG-002 like a failed write (TechSpec 2.0). "Edit result" takes the lock
// with `purpose: "edit"`, "Review AI draft" with `purpose: "review_ai_draft"` and the id of the shown AI draft (TechSpec
// v0.31 2.5 "Sperre holen nach Zweck"); `409 ai_draft_gone` (discarded in another window, DER-350-02) opens nothing and
// shows MSG-017 in the banner strip, the node is loaded anew (WorkspaceScreen).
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
// Marker "New, <time>" with "Seen" (TechSpec 2.17, A-UX-33): before the section this window appended and saved last, only
// while that version is shown and its first line is found exactly once and starts a top-level block.

/** "10:31" in the local time zone, like the line "Started from the message of <time>" in UI-004. */
const savedTime = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export function ResultSection(props: {
  api: ApiClient;
  planId: string;
  node: { id: string; number: string | null; title: string };
  result: NodeDetailDto["result"];
  aiDraft: NodeDetailDto["aiDraft"];
  resultLock: NodeDetailDto["resultLock"];
  backflow: NodeDetailDto["backflow"];
  /** This window has a result edit of the node (`inputStore`). */
  hasEdit: boolean;
  /** Opens UI-004 in edit mode, after taking the lock if there is no edit yet; rejects with the error of the lock. */
  onEditResult: () => Promise<void>;
  onReviewAiDraft: () => Promise<void>;
  /** Opens UI-004 with the edit of this window. */
  onContinueEditing: () => void;
  /** "Discard draft" in the notice "Draft in this window" succeeded: the edit of this window ends. */
  onDiscarded: () => void;
  /** "Discard draft" failed because the AI draft was discarded elsewhere (MSG-017) or the node is gone (MSG-004). */
  onDiscardFailed: (failure: Exclude<DiscardFailure, { kind: "save-failed" }>) => void;
  /** Opens UI-004 in read mode. */
  onOpenLargeView: () => void;
  /** Asks the server for the lock and updates the node detail. */
  onCheckLock: () => Promise<ResultLockDto>;
  /** Immediately before the `POST` of "Summarize with AI" (TechSpec 2.6): the end banners of the node go. */
  onOwnRequestSubmitting: (planId: string, nodeId: string) => void;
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
  /** "Stop" of this window's own summary of the node (`ownSummaryIn`); null: no banner with "Stop". */
  onStop?: (() => void) | null;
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
    hasEdit,
    onContinueEditing,
    onDiscarded,
    onDiscardFailed,
    onOpenLargeView,
    onCheckLock,
    onOwnRequestSubmitting,
    editResultRef,
    summaryFailure = null,
    readOnly = null,
    onCollapse,
    bannerStrip = null,
    onStop = null,
  } = props;
  const aiRequest = useWindowState((s) => s.aiRequest);
  const serverDown = useServerDown();
  const rejection = useSummarizeRejection(node.id);
  // MSG-002 of a write of this section, for the node it happened in.
  const [saveFailure, setSaveFailure] = useState<{ nodeId: string; cause: SaveFailureCause } | null>(null);
  useEffect(() => setSaveFailure(null), [node.id]);
  const failed = (error: unknown) => {
    const cause = saveFailureCauseOf(error);
    if (cause !== null) setSaveFailure({ nodeId: node.id, cause });
  };
  // Guards against a second lock request before the answer to the first (double click).
  const requestingRef = useRef(false);
  // Saving, discarding or closing the edit released the lock (DER-62-05): a `mine` without an edit is from before that.
  const lock = resultLock === "mine" ? "free" : resultLock;
  const otherWindow = lock === "other_window";
  const summaryRunning = aiRequest?.kind === "summarize" && aiRequest.planId === planId && aiRequest.nodeId === node.id;
  const editDisabled = summaryRunning || otherWindow || readOnly !== null || serverDown;
  const lockNoteId = useId();
  const newSection = usePlanViewState((s) => s.newSection);
  const newSectionLine =
    result !== null && newSection?.versionId === result.versionId ? findNewSectionLine(result.content, newSection.firstLine) : null;
  const content = useRef<HTMLDivElement>(null);
  const seen = () => {
    // "Seen" goes with the marker; the focus stays at the result text.
    content.current?.focus({ preventScroll: true });
    planViewStore.clearNewSection();
  };
  const editResultButton = useRef<HTMLButtonElement | null>(null);

  // `summary_running` seen while no summary of the node runs (any more): the request ended, so the view is stale.
  const staleSummaryLock = lock === "summary_running" && !summaryRunning;
  useEffect(() => {
    // After an error the actions stay active; taking the lock asks the server again.
    if (staleSummaryLock) onCheckLock().catch(() => undefined);
  }, [staleSummaryLock, node.id]);

  /** "Edit result" and "Review AI draft": a refused lock shows as MSG-011 (node detail), a failed write as MSG-002. */
  const openEditor = async (open: () => Promise<void>) => {
    if (requestingRef.current || serverDown) return;
    requestingRef.current = true;
    windowStore.setSaveFailure(null);
    setSaveFailure(null);
    try {
      await open();
    } catch (error) {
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
      // The banner with the focused "Check again" goes unless the lock is still held by another window.
      if ((await onCheckLock()) !== "other_window") editResultButton.current?.focus();
    } catch {
      // The banner stays; the next "Check again" tries again.
    } finally {
      requestingRef.current = false;
    }
  };

  /** Other failures of "Summarize with AI" (TechSpec 2.10 "Auslösen" step 6): MSG-011 or MSG-002. */
  const summarizeFailed = (error: unknown) => {
    const reason = resultLockedReasonOf(error);
    if (reason !== null) planViewStore.resultLockChecked(planId, node.id, reason);
    failed(error);
  };

  /** A failed "Discard draft" in the notice; null clears MSG-002 before the attempt. */
  const discardFailed = (failure: DiscardFailure | null) => {
    setSaveFailure(failure?.kind === "save-failed" ? { nodeId: node.id, cause: failure.cause } : null);
    if (failure !== null && failure.kind !== "save-failed") onDiscardFailed(failure);
  };

  const lockedBanner = <ResultLockedBanner disabled={serverDown} onCheckAgain={() => void checkAgain()} />;

  return (
    <section className="node-section result-section" aria-labelledby="result-heading">
      {rejection !== null && <AiRequestRunningBanner {...rejection} />}
      {saveFailure?.nodeId === node.id && <SaveFailedBanner cause={saveFailure.cause} />}
      {summaryFailure !== null && <SummaryFailedBanner cause={summaryFailure} />}
      {otherWindow && (bannerStrip === null ? lockedBanner : createPortal(lockedBanner, bannerStrip))}
      {backflow.length > 0 && <Banner variant="info">{messages["UI-003.backflow"](backflow)}</Banner>}
      {/* One button for both notices: it stays the same element, so the focus returns to it when UI-004 closes. */}
      {(hasEdit || (aiDraft !== null && lock === "free")) && (
        <Banner variant={hasEdit ? "draft" : "info"}>
          <div className="result-draft-notice">
            <span>{messages[hasEdit ? "UI-003.draftInThisWindow" : "UI-003.aiDraftNotice"]}</span>
            <button
              type="button"
              className="button"
              aria-disabled={(!hasEdit && serverDown) || undefined}
              onClick={() => (hasEdit ? onContinueEditing() : void openEditor(onReviewAiDraft))}
            >
              {messages[hasEdit ? "UI-003.continueEditing" : "UI-003.reviewAiDraft"]}
            </button>
            {hasEdit && (
              <DiscardDraftAction
                api={api}
                planId={planId}
                node={node}
                saved={result}
                readOnly={readOnly}
                onDiscarded={() => {
                  onDiscarded();
                  editResultButton.current?.focus();
                }}
                onFailed={discardFailed}
              />
            )}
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
          {/* Only the pencil (screen.md "Edit result", UIP-12-01); no tooltip when the focus returns from UI-004, so the
              next Esc behaves as before. */}
          <IconButton
            icon="edit-result"
            label={messages["UI-003.editResult"]}
            ref={(element) => {
              editResultButton.current = element;
              if (typeof editResultRef === "function") editResultRef(element);
              else if (editResultRef) editResultRef.current = element;
            }}
            isDisabled={editDisabled}
            ariaDescribedBy={otherWindow ? lockNoteId : undefined}
            quietFocusReturn
            onPress={() => void openEditor(onEditResult)}
          />
          <IconButton icon="open-large" label={messages["UI-003.openResultInLargeView"]} onPress={onOpenLargeView} />
          {onCollapse !== undefined && (
            <IconButton icon="column-right" label={messages["UI-003.collapseResult"]} ariaExpanded onPress={onCollapse} />
          )}
        </div>
      </div>
      {!serverDown && onStop !== null && (
        <Banner variant="running">
          <div className="banner__with-action">
            <span>{messages["UI-003.summaryRunning"](node.number, node.title)}</span>
            <button type="button" className="button" onClick={onStop}>
              <Icon name="stop" />
              {messages["UI-003.stop"]}
            </button>
          </div>
        </Banner>
      )}
      {!serverDown && onStop === null && summaryRunning && (
        <p className="ai-running-indicator" role="status">
          <Icon name="ai-running" />
          {messages["UI-003.aiRequestRunning"](node.number, node.title)}
        </p>
      )}
      {result === null ? (
        <p className="result-empty">{messages["UI-003.noResult"]}</p>
      ) : (
        <div className="result-content" ref={content} tabIndex={-1}>
          <MarkdownView
            text={result.content}
            markBeforeLine={
              newSectionLine === null
                ? null
                : {
                    line: newSectionLine,
                    mark: (
                      <div className="new-section-mark">
                        <span>{messages["UI-003.newSection"](savedTime.format(new Date(result.savedAt)))}</span>
                        <button type="button" onClick={seen}>
                          {messages["UI-003.newSectionSeen"]}
                        </button>
                      </div>
                    ),
                  }
            }
          />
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
        <SummarizeAction
          api={api}
          planId={planId}
          node={node}
          aiDraft={aiDraft}
          view="UI-003"
          readOnly={readOnly}
          disabled={editDisabled}
          describedBy={otherWindow ? lockNoteId : undefined}
          onOwnRequestSubmitting={(planId, nodeId) => {
            setSaveFailure(null);
            onOwnRequestSubmitting(planId, nodeId);
          }}
          onFailed={summarizeFailed}
        />
      </div>
    </section>
  );
}
