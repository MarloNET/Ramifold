import { useRef, useState, type Ref } from "react";
import { requestSummaryResponseSchema, type NodeDetailDto } from "../../../shared/api-schemas";
import type { CauseCode } from "../../../shared/codes";
import { ApiError, saveFailureCauseOf, type ApiClient } from "../../api/api-client";
import { Banner, SummaryFailedBanner } from "../../components/Banner";
import { DataNoticeDialog } from "../../components/DataNoticeDialog";
import { Icon } from "../../components/Icon";
import { MarkdownView } from "../../components/MarkdownView";
import { StatusBadge } from "../../components/StatusBadge";
import { inputStore } from "../../state/input-store";
import { useWindowState, windowStore } from "../../state/window-store";
import { messages } from "../../text/messages";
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
// "Summarize with AI" again is the retry. The result lock between windows (MSG-011) and MSG-003 follow with their tasks.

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
  } = props;
  const aiRequest = useWindowState((s) => s.aiRequest);
  const consentConfirmed = useWindowState((s) => s.consentConfirmed);
  // UI-009 open, with the replace confirmation to send after "Continue"; null while closed.
  const [dataNotice, setDataNotice] = useState<{ replaceConfirmed: boolean } | null>(null);
  const [replaceDialog, setReplaceDialog] = useState(false);
  // Guards against a second request before the answer to the first (double click).
  const requestingRef = useRef(false);
  const summaryRunning = aiRequest?.kind === "summarize" && aiRequest.planId === planId && aiRequest.nodeId === node.id;

  const summarize = async ({ replaceConfirmed = false, consent = consentConfirmed !== false } = {}) => {
    if (windowStore.getState().aiRequest !== null || requestingRef.current) return;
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
    try {
      const { requestId } = await api.post(
        `/api/plans/${planId}/nodes/${node.id}/summary/request`, requestSummaryResponseSchema, { replaceConfirmed },
      );
      onSummaryRequested();
      windowStore.ownRequestStarted(requestId, { kind: "summarize", planId, nodeId: node.id });
    } catch (error) {
      const code = error instanceof ApiError ? error.body?.error.code : undefined;
      if (code === "consent_required") {
        windowStore.setConsentConfirmed(false);
        setDataNotice({ replaceConfirmed });
      } else if (code === "replace_confirmation_required") {
        setReplaceDialog(true);
      }
      const cause = saveFailureCauseOf(error);
      if (cause !== null) windowStore.setSaveFailure({ planId, nodeId: node.id, cause });
    } finally {
      requestingRef.current = false;
    }
  };

  return (
    <section className="node-section" aria-labelledby="result-heading">
      {summaryFailure !== null && <SummaryFailedBanner cause={summaryFailure} />}
      {backflow.length > 0 && <Banner variant="info">{messages["UI-003.backflow"](backflow)}</Banner>}
      {aiDraft !== null && resultLock === "free" && (
        <Banner variant="info">
          <div className="result-draft-notice">
            <span>{messages["UI-003.aiDraftNotice"]}</span>
            <button type="button" className="button" onClick={onReviewAiDraft}>{messages["UI-003.reviewAiDraft"]}</button>
          </div>
        </Banner>
      )}
      <div className="node-section__head">
        <h2 id="result-heading">{messages["UI-003.result"]}</h2>
        <StatusBadge kind={result?.status ?? "open"} />
        <div className="node-section__actions">
          <button
            type="button"
            className="button"
            ref={editResultRef}
            aria-disabled={summaryRunning || undefined}
            onClick={() => !summaryRunning && onEditResult()}
          >
            <Icon name="edit-result" />
            {messages["UI-003.editResult"]}
          </button>
          <button type="button" className="button" aria-disabled={aiRequest !== null || undefined} onClick={() => void summarize()}>
            <Icon name="summarize" />
            {messages["UI-003.summarizeWithAi"]}
          </button>
        </div>
      </div>
      {summaryRunning && (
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
      {replaceDialog && (
        <ReplaceDraftDialog
          node={node}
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
