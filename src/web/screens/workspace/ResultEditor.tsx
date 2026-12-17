import { useEffect, useId, useRef, useState } from "react";
import { Label, Text, TextArea, TextField } from "react-aria-components";
import {
  saveResultResponseSchema,
  validationFailedDetailsSchema,
  type NodeDetailDto,
  type ResultDto,
  type SaveResultResponseDto,
} from "../../../shared/api-schemas";
import { nonEmptyTextRule } from "../../../shared/validation-rules";
import type { CauseCode } from "../../../shared/codes";
import { ApiError, isNodeNotFound, saveFailureCauseOf, type ApiClient, type SaveFailureCause } from "../../api/api-client";
import {
  AgentFindingBanner,
  AiRequestRunningBanner,
  Banner,
  DraftGoneBanner,
  NodeDeletedBanner,
  SaveFailedBanner,
  SummaryFailedBanner,
  type ReadOnlyNotice,
} from "../../components/Banner";
import { Icon } from "../../components/Icon";
import { MarkdownView } from "../../components/MarkdownView";
import { inputStore, resultEditKey, type ResultEdit } from "../../state/input-store";
import { planViewStore } from "../../state/plan-view-store";
import { useServerDown, useWindowState, windowStore } from "../../state/window-store";
import { messages } from "../../text/messages";
import { DiscardDraftAction, type DiscardFailure } from "./DiscardDraftAction";
import { SummarizeAction, useSummarizeRejection } from "./SummarizeAction";

// UI-004 result editor (docs/ux/screens/UI-004-result-editor/screen.md, TechSpec 2.5, 2.16) in the node area, instead
// of objective, result and chat: node head "<number> <title>", info banner, field "Result (Markdown)" left and "Preview"
// right (stacked below 1024 px), foot with "Discard draft", "Unsaved draft", "Save as concept" and "Save as fixed plan".
// States default (saved text, banner "Unsaved changes"), empty (start at "No result yet", banner "New result, not saved
// yet", preview "Nothing to preview."), validation (`nonEmptyTextRule` on save, like the server's `422`: error below
// the field, focus in the field, nothing saved), loading (all buttons disabled, primary button "Saving…") and success
// (the caller closes the editor and shows the toast). The preview renders with MarkdownView 250 ms after the last
// input and is not announced (`aria-live="off"`). Ctrl/Cmd+S saves as concept instead of the save dialog of the
// browser while the editor is open, wherever the focus is (listener on `document`).
// "Save as fixed plan" saves the same way with status `fixed`, without a confirmation dialog (A-UX-02).
// Opened with an AI draft (TechSpec 2.5, 2.10, REQ-073): the field starts with the draft, the banner says "AI draft, not
// saved yet", and saving sends `basis: "ai_draft"` with the `aiDraftId` (the server removes the draft). "Discard draft"
// is DiscardDraftAction (TechSpec v0.31 2.5 "Verwerfen"): its question, `DELETE …/result-lock` and, on `200`, the editor
// closes; the server frees the lock of the window, as does a successful save (TechSpec 2.5, DER-62-05). A failed save
// shows MSG-002 with its cause at the top of the editor (UI-004.error, TechSpec 2.0): the editor stays open, the text
// stays editable in the field and in the window's `inputStore`, and saving again is the retry. A failed "Discard draft"
// keeps the editor open the same way, with MSG-004 for a node deleted in another window and MSG-002 otherwise (TechSpec
// 2.0, 2.5 UI-004.error). `409 ai_draft_gone` from "Discard draft" is UI-004 `permission (Entwurf verworfen)` (TechSpec
// v0.31 2.5, AL-18): MSG-017 at the top of the editor (with "Dismiss"), the text stays in the field to copy, and "Save
// as …", "Discard draft" and Ctrl/Cmd+S are disabled as in read-only; "Close" follows with UI-004 as a dialog (#356).
// read-only (TechSpec 2.12,
// UI-004 `read-only`): while the plan is read-only, also after the editor's own `409 plan_read_only`, the field is only
// readable (text selectable, unchanged in the `inputStore`), "Save as concept", "Save as fixed plan" and "Discard draft"
// are `aria-disabled` and do nothing, and Ctrl/Cmd+S has no effect; MSG-005 stands above the editor (WorkspaceScreen).
// A save rejected with `404 node_not_found` shows MSG-004 instead of MSG-002 (REQ-071). server-down (TechSpec 2.2,
// UI-004 `server-down`): like read-only, the field is only readable and the actions are disabled; MSG-013 stands above
// the header (App). "Summarize with AI" (SummarizeAction, TechSpec 2.10 "Auslösen") stands in the foot before
// "Discard draft": UI-010 only if something unsaved would be replaced (`needsReplaceConfirmation` with this edit),
// otherwise the request starts at once; the view stays UI-004. Its MSG-003 and MSG-001 show at the top of the editor,
// `404 node_not_found` shows MSG-004 and other failures MSG-002 (UI-004.error).
// UI-004.disabled (TechSpec 2.10 "UI-004 während der Anfrage"): while `windowStore.summaryRunningIn` holds for the node,
// the field is only readable (`aria-readonly`, text selectable, preview follows), "Summarize with AI", "Discard draft",
// "Save as concept" and "Save as fixed plan" are `aria-disabled`, Ctrl/Cmd+S does nothing, and the running indicator
// banner (`Banner` `running`) stands instead of the draft notice, with "Stop" only with `onStop` (the requesting window,
// `windowStore.ownSummaryIn`). "Stop" stays usable while read-only. At server-down the banner goes (no disabled "Stop")
// and the draft notice stands again in its variant from before the request; the entry in the `inputStore` is never
// touched during the request. A failed end shows MSG-016 (`summaryFailure`, from WorkspaceScreen) at the top; then the
// editor is editable again with the draft notice (UI-004.error); after "Stop" no banner.
// Started from a chat answer ("Use in result", TechSpec 2.17 "Herkunft"): the mark says "Unsaved changes", also for a node
// without result, and below it the line "Started from the message of <time>" names the answer last used ("10:31"); the
// line exists only in this window and only until the edit is saved or discarded.

const PREVIEW_DELAY_MS = 250;

/** "10:31" in the local time zone, like the line "Saved <time>" (TechSpec 2.17 "Herkunft"). */
const originTime = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export function ResultEditor(props: {
  api: ApiClient;
  planId: string;
  node: { id: string; number: string | null; title: string };
  saved: NodeDetailDto["result"];
  /** The AI draft of the node in the instance, as loaded (UI-010 before "Summarize with AI", D-1). */
  aiDraft: NodeDetailDto["aiDraft"];
  edit: ResultEdit;
  /** Immediately before the `POST` of "Summarize with AI" (TechSpec 2.6): the end banners of the node go. */
  onOwnRequestSubmitting: (planId: string, nodeId: string) => void;
  onSaved: (saved: SaveResultResponseDto) => void;
  /** Discarding ends the editor without saving. */
  onClose: () => void;
  /** "Stop" in the running indicator banner; only in the window that requested the running summary, null otherwise. */
  onStop: (() => void) | null;
  /** Cause of the failed end of this window's summary of the node (MSG-016), null without one. */
  summaryFailure: CauseCode | null;
  /** MSG-005 while the plan is read-only, null otherwise. */
  readOnly?: ReadOnlyNotice | null;
}) {
  const { api, planId, node, saved, aiDraft, edit, onSaved, onOwnRequestSubmitting, onClose, onStop, summaryFailure, readOnly = null } = props;
  const serverDown = useServerDown();
  const agentProblem = useWindowState((s) => s.agentProblem);
  const summarizeRejection = useSummarizeRejection(node.id);
  // UI-004 `permission (Entwurf verworfen)`: MSG-017 shows until "Dismiss"; the state itself stays.
  const [draftGone, setDraftGone] = useState<"shown" | "dismissed" | null>(null);
  // UI-004.disabled; the request stays recorded after server-down, where the banner goes (v0.29, AL-13).
  const summaryRunning = useWindowState(() => windowStore.summaryRunningIn(planId, node.id));
  const showRunning = summaryRunning && !serverDown;
  const locked = readOnly !== null || serverDown || draftGone !== null || summaryRunning;
  const { basis, aiDraftId, adoptedFrom = null, appendedFirstLine = null } = edit;
  const [text, setText] = useState(edit.text);
  const [preview, setPreview] = useState(edit.text);
  const [required, setRequired] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailure, setSaveFailure] = useState<SaveFailureCause | null>(null);
  // MSG-004 after saving or "Discard draft" for a node deleted in another window (UI-004.error).
  const [nodeNotFound, setNodeNotFound] = useState(false);
  // Guards against a second save before the state update renders (double click, Ctrl+S held).
  const savingRef = useRef(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const previewLabelId = useId();

  useEffect(() => {
    const timer = setTimeout(() => setPreview(text), PREVIEW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const showRequired = () => {
    setRequired(true);
    field.current?.focus();
  };

  const save = async (status: ResultDto["status"]) => {
    if (savingRef.current || locked) return;
    if (!nonEmptyTextRule(text).valid) {
      showRequired();
      return;
    }
    setRequired(false);
    setSaveFailure(null);
    setNodeNotFound(false);
    savingRef.current = true;
    setSaving(true);
    try {
      const body = { status, content: text, basis, aiDraftId };
      const response = await api.post(`/api/plans/${planId}/nodes/${node.id}/results`, saveResultResponseSchema, body);
      // The marker "New" of UI-003 (TechSpec 2.17); every other save removes an earlier one.
      if (appendedFirstLine === null) planViewStore.clearNewSection();
      else planViewStore.markNewSection(planId, node.id, { versionId: response.result.versionId, firstLine: appendedFirstLine });
      onSaved(response);
    } catch (error) {
      savingRef.current = false;
      setSaving(false);
      const fields =
        error instanceof ApiError && error.body?.error.code === "validation_failed"
          ? validationFailedDetailsSchema.safeParse(error.body.error.details).data?.fields
          : undefined;
      if (fields?.some((f) => f.field === "content")) showRequired();
      if (isNodeNotFound(error)) setNodeNotFound(true);
      else setSaveFailure(saveFailureCauseOf(error));
    }
  };

  /** A failed "Discard draft": the editor stays open with the text; null clears the banners before the attempt. */
  const discardFailed = (failure: DiscardFailure | null) => {
    setNodeNotFound(failure?.kind === "node-gone");
    setSaveFailure(failure?.kind === "save-failed" ? failure.cause : null);
    if (failure?.kind === "draft-gone") setDraftGone("shown");
  };

  /** A failed "Summarize with AI" (UI-004.error): MSG-004 for a deleted node, MSG-002 otherwise; the text stays. */
  const summarizeFailed = (error: unknown) => {
    if (isNodeNotFound(error)) setNodeNotFound(true);
    else setSaveFailure(saveFailureCauseOf(error));
  };

  // The document listener is registered once and always calls the save of the latest render.
  const saveAsConcept = () => save("concept");
  const saveRef = useRef(saveAsConcept);
  saveRef.current = saveAsConcept;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "s" && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey) {
        event.preventDefault();
        void saveRef.current();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <section className="result-editor" aria-labelledby="result-editor-heading">
      {summarizeRejection !== null && <AiRequestRunningBanner {...summarizeRejection} />}
      {agentProblem !== null && <AgentFindingBanner status={null} problem={agentProblem} />}
      {draftGone === "shown" && <DraftGoneBanner onDismiss={() => setDraftGone("dismissed")} />}
      {nodeNotFound && <NodeDeletedBanner />}
      {saveFailure !== null && <SaveFailedBanner cause={saveFailure} />}
      {summaryFailure !== null && <SummaryFailedBanner cause={summaryFailure} />}
      <header className="node-header">
        <h1 id="result-editor-heading" className="node-header__title">
          {node.number !== null && <span className="node-header__number">{node.number} </span>}
          {node.title}
        </h1>
      </header>
      {showRunning ? (
        <Banner variant="running">
          <div className="banner__with-action">
            <span>{messages["UI-004.summaryRunning"](node.number, node.title)}</span>
            {onStop !== null && (
              <button type="button" className="button" onClick={onStop}>
                <Icon name="stop" />
                {messages["UI-003.stop"]}
              </button>
            )}
          </div>
        </Banner>
      ) : (
        <Banner variant="info">
          {basis === "ai_draft"
            ? messages["UI-004.aiDraft"]
            : basis === "empty" && adoptedFrom === null
              ? messages["UI-004.newResult"]
              : messages["UI-004.unsavedChanges"]}
        </Banner>
      )}
      {adoptedFrom !== null && (
        <p className="result-editor__origin">{messages["UI-004.startedFromMessage"](originTime.format(new Date(adoptedFrom.at)))}</p>
      )}
      <div className="result-editor__columns">
        <TextField
          className="field result-editor__source"
          value={text}
          onChange={(value) => {
            setText(value);
            inputStore.set(resultEditKey(planId, node.id), JSON.stringify({ ...edit, text: value } satisfies ResultEdit));
          }}
          isReadOnly={saving || locked}
          isInvalid={required}
          autoFocus
        >
          <Label>{messages["UI-004.resultLabel"]}</Label>
          <TextArea ref={field} spellCheck={false} aria-readonly={saving || locked || undefined} />
          {required && (
            <Text slot="errorMessage" className="field__error" role="alert">
              <Icon name="error" size="compact" />
              {messages["UI-004.resultRequired"]}
            </Text>
          )}
        </TextField>
        <div className="result-editor__preview-column">
          <span id={previewLabelId} className="result-editor__label">
            {messages["UI-004.preview"]}
          </span>
          <div className="result-editor__preview" role="region" aria-labelledby={previewLabelId} aria-live="off" tabIndex={0}>
            {preview.trim() === "" ? <p className="empty-text">{messages["UI-004.nothingToPreview"]}</p> : <MarkdownView text={preview} />}
          </div>
        </div>
      </div>
      <div className="result-editor__foot">
        {/* Plain buttons like in UI-006: disabled while saving with `aria-disabled`, so they stay focusable. */}
        <SummarizeAction
          api={api}
          planId={planId}
          node={node}
          aiDraft={aiDraft}
          view="UI-004"
          readOnly={readOnly}
          disabled={saving || summaryRunning}
          onOwnRequestSubmitting={(planId, nodeId) => {
            setSaveFailure(null);
            setNodeNotFound(false);
            onOwnRequestSubmitting(planId, nodeId);
          }}
          onFailed={summarizeFailed}
        />
        <DiscardDraftAction
          api={api}
          planId={planId}
          nodeId={node.id}
          saved={saved}
          readOnly={readOnly}
          disabled={saving || draftGone !== null || summaryRunning}
          onDiscarded={onClose}
          onFailed={discardFailed}
        />
        <span className="result-editor__status">{messages["UI-004.unsavedDraft"]}</span>
        <span className="result-editor__spacer" />
        <button
          type="button"
          className="button"
          aria-disabled={saving || locked || undefined}
          data-pending={saving || undefined}
          onClick={() => void saveAsConcept()}
        >
          {messages["UI-004.saveAsConcept"]}
        </button>
        <button
          type="button"
          className="button button--primary"
          aria-disabled={saving || locked || undefined}
          aria-busy={saving || undefined}
          data-pending={saving || undefined}
          onClick={() => void save("fixed")}
        >
          {!saving && <Icon name="status-fixed" />}
          {saving ? messages["UI-004.saving"] : messages["UI-004.saveAsFixedPlan"]}
        </button>
      </div>
    </section>
  );
}
