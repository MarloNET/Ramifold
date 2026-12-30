import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Label, Tab, TabList, TabPanel, Tabs, Text, TextArea, TextField } from "react-aria-components";
import {
  saveResultResponseSchema,
  validationFailedDetailsSchema,
  type NodeDetailDto,
  type ResultDto,
  type ResultLockDto,
  type SaveResultResponseDto,
} from "../../../shared/api-schemas";
import { nonEmptyTextRule } from "../../../shared/validation-rules";
import {
  ApiError,
  isNodeNotFound,
  resultLockedReasonOf,
  saveFailureCauseOf,
  type ApiClient,
  type SaveFailureCause,
} from "../../api/api-client";
import {
  AgentFindingBanner,
  AiRequestRunningBanner,
  Banner,
  DraftGoneBanner,
  NodeDeletedBanner,
  ReadOnlyBanner,
  ResultLockedBanner,
  SaveFailedBanner,
  SummaryFailedBanner,
  type ReadOnlyNotice,
} from "../../components/Banner";
import { Icon } from "../../components/Icon";
import { MarkdownView } from "../../components/MarkdownView";
import { ModalDialog } from "../../components/ModalDialog";
import { StatusBadge } from "../../components/StatusBadge";
import { inputStore, resultEditKey, type ResultEdit } from "../../state/input-store";
import { useLayoutTier } from "../../state/layout-tier";
import { planViewStore } from "../../state/plan-view-store";
import { useServerDown, useWindowState, windowStore, type SummaryFailure } from "../../state/window-store";
import { messages } from "../../text/messages";
import { DiscardDraftAction, type DiscardFailure } from "./DiscardDraftAction";
import { SummarizeAction, useSummarizeRejection } from "./SummarizeAction";

// UI-004 result dialog (docs/ux/screens/UI-004-result-editor/screen.md, TechSpec 2.5, 2.10, 2.16, 2.19): `ModalDialog`
// of size l over UI-003 in two modes. Head: "Result" or "Edit result", the node, the pill of the saved status, in edit
// mode the mark of the edit. Failures show at the top of the dialog in both modes (UI-004.error): MSG-001, MSG-003,
// MSG-002, MSG-004, MSG-016, and MSG-005 while the plan is read-only (MSG-013: ModalDialog). "Summarize with AI"
// (SummarizeAction, TechSpec 2.10 "Auslösen") stands left in the foot of both modes and reads the edit itself.
//
// Read mode: the saved result up to 860 px wide with "Saved <time>", the backflow note and, with an edit of this window,
// "You have unsaved changes to this result." with "Continue editing"; initial focus on the "x". "Edit" changes to edit
// mode in the same dialog (takes the lock first if there is no edit). UI-004.permission: while another window holds the
// lock, "Edit" and "Summarize with AI" are disabled with "being edited in another window" and MSG-011.
// UI-004.read-running (TechSpec 2.10 "UI-004 im Lesen-Modus während der Anfrage", AL-22): while a summary of the node runs,
// the dialog stays in read mode and shows at the top the running indicator of the section "Result" (ResultSection):
// none while server-down; with `onStop` the banner `running` with `UI-003.summaryRunning` and "Stop" (also while
// read-only), otherwise the short form without "Stop". "Edit" and "Summarize with AI" are `aria-disabled`, described by
// the indicator (the reason of MSG-003). The end is handled by WorkspaceScreen (`complete` opens edit mode) and
// SummarizeAction (focus after `failed`/`aborted`).
//
// Edit mode: field "Result (Markdown)" left and "Preview" right, below 1024 px behind the tabs "Edit" and "Preview"; the
// initial focus is in the field. The edit lives in the `inputStore`: closing keeps it (`keepsResultEditOnClose`).
// States empty ("New result, not saved yet", "Nothing to preview."), validation (`nonEmptyTextRule` on save, like the
// server's `422`: error below the field, focus in the field, nothing saved; the error goes once the text is no longer
// blank and comes back only on the next save, bug #450), loading (all buttons disabled, primary button
// "Saving…"; "Close", "x" and Esc do nothing) and success (the caller closes the dialog and shows the toast). The preview
// renders with MarkdownView 250 ms after the last input and is not announced (`aria-live="off"`). Ctrl/Cmd+S saves as concept instead of the save dialog
// of the browser, wherever the focus is (listener on `document`). "Save as fixed plan" saves the same way with status
// `fixed`, without a confirmation dialog (A-UX-02).
// An edit from an AI draft (REQ-073) saves with `basis: "ai_draft"` and the `aiDraftId` (the server removes the draft).
// A failed save or "Discard draft" (DiscardDraftAction) keeps the dialog open with the text; again is the retry. While
// "Discard draft" waits for the server, the field is only readable and the buttons are disabled; "Close", "x" and Esc do
// nothing, so text typed meanwhile is never lost and a failure always shows in the dialog (bug #437, rule of CR-441-01).
// `409 ai_draft_gone` from "Discard draft" is UI-004 `permission (Entwurf verworfen)` (AL-18): MSG-017 (with "Dismiss"),
// the text stays in the field to copy, saving and discarding are disabled, and closing ends the edit.
// read-only (TechSpec 2.12), server-down (2.2) and disabled (a summary of the node runs, `summaryRunningIn`, 2.10): the
// field is only readable (`aria-readonly`, text selectable), the actions are `aria-disabled` and do nothing, Ctrl/Cmd+S
// has no effect, closing works. UI-004.disabled shows the running indicator banner (`Banner` `running`) instead of the
// mark, with "Stop" only with `onStop` (the requesting window, `windowStore.ownSummaryIn`), also while read-only. At
// server-down the banner goes (no disabled "Stop") and the mark shows again as before the request. A failed end shows
// MSG-016, "Stop" no banner; SummarizeAction sets the focus.
// An edit from a chat answer ("Use in result", TechSpec 2.17 "Herkunft") has the mark "Unsaved changes", also for a node
// without result, and the line "Started from the message of <time>" with the answer last used.

const PREVIEW_DELAY_MS = 250;

/** "10:31" in the local time zone (TechSpec 2.17 "Herkunft"). */
const timeFormat = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const formatTime = (at: string) => timeFormat.format(new Date(at));

type ResultEditorProps = {
  api: ApiClient;
  planId: string;
  node: { id: string; number: string | null; title: string };
  mode: "read" | "edit";
  saved: NodeDetailDto["result"];
  backflow: NodeDetailDto["backflow"];
  resultLock: ResultLockDto;
  /** The AI draft of the node in the instance, as loaded (UI-010 before "Summarize with AI", D-1). */
  aiDraft: NodeDetailDto["aiDraft"];
  /** The edit of this window; null only in read mode. */
  edit: ResultEdit | null;
  /** The failed end of this window's last summary of the node (MSG-016, MSG-004). */
  summaryFailure: SummaryFailure | null;
  /** "Stop" in the running indicator banner; only in the window that requested the running summary, null otherwise. */
  onStop: (() => void) | null;
  /** MSG-005 while the plan is read-only, null otherwise. */
  readOnly: ReadOnlyNotice | null;
  /** Changes to edit mode, after taking the lock if there is no edit yet; rejects with the error of the lock. */
  onEdit: () => Promise<void>;
  /** "Check again" in MSG-011. */
  onCheckLock: () => Promise<ResultLockDto>;
  /** Immediately before the `POST` of "Summarize with AI" (TechSpec 2.6): the end banners of the node go. */
  onOwnRequestSubmitting: (planId: string, nodeId: string) => void;
  onSaved: (saved: SaveResultResponseDto) => void;
  onDiscarded: () => void;
  /** "Close", "x" and Esc; `draftGone`: the AI draft was discarded in another window (MSG-017). */
  onClose: (draftGone: boolean) => void;
};

export function ResultEditor(props: ResultEditorProps) {
  return props.mode === "edit" && props.edit !== null ? <EditMode {...props} edit={props.edit} /> : <ReadMode {...props} />;
}

/** What both modes share: the failures at the top of the dialog, the details of the head and "Summarize with AI". */
function useResultDialog({ api, planId, node, saved, aiDraft, summaryFailure, readOnly, onOwnRequestSubmitting }: ResultEditorProps) {
  const agentProblem = useWindowState((s) => s.agentProblem);
  const summarizeRejection = useSummarizeRejection(node.id);
  const [saveFailure, setSaveFailure] = useState<SaveFailureCause | null>(null);
  // MSG-004 after an action on a node deleted in another window.
  const [nodeNotFound, setNodeNotFound] = useState(false);
  const clearFailures = () => {
    setSaveFailure(null);
    setNodeNotFound(false);
  };
  const failed = (error: unknown) => {
    const reason = resultLockedReasonOf(error);
    if (reason !== null) planViewStore.resultLockChecked(planId, node.id, reason);
    if (isNodeNotFound(error)) setNodeNotFound(true);
    else setSaveFailure(saveFailureCauseOf(error));
  };
  const summaryNodeDeleted = summaryFailure?.reason === "node_deleted";
  return {
    clearFailures,
    failed,
    setSaveFailure,
    setNodeNotFound,
    banners: (
      <>
        {readOnly !== null && <ReadOnlyBanner {...readOnly} />}
        {summarizeRejection !== null && <AiRequestRunningBanner {...summarizeRejection} />}
        {agentProblem !== null && <AgentFindingBanner status={null} problem={agentProblem} />}
        {(nodeNotFound || summaryNodeDeleted) && <NodeDeletedBanner />}
        {saveFailure !== null && <SaveFailedBanner cause={saveFailure} />}
        {summaryFailure?.cause != null && !summaryNodeDeleted && <SummaryFailedBanner cause={summaryFailure.cause} />}
      </>
    ),
    headDetails: (
      <>
        <span className="result-editor__node">{node.number === null ? node.title : `${node.number} ${node.title}`}</span>
        <StatusBadge kind={saved?.status ?? "open"} />
      </>
    ),
    summarizeAction: (disabled: boolean, describedBy?: string) => (
      <SummarizeAction
        api={api}
        planId={planId}
        node={node}
        aiDraft={aiDraft}
        view="UI-004"
        readOnly={readOnly}
        disabled={disabled}
        describedBy={describedBy}
        onOwnRequestSubmitting={(planId, nodeId) => {
          clearFailures();
          onOwnRequestSubmitting(planId, nodeId);
        }}
        onFailed={failed}
      />
    ),
  };
}

const useSummaryRunning = (planId: string, nodeId: string) => useWindowState(() => windowStore.summaryRunningIn(planId, nodeId));

function ReadMode(props: ResultEditorProps) {
  const { planId, node, saved, backflow, resultLock, edit, readOnly, onStop, onEdit, onCheckLock, onClose } = props;
  const { banners, headDetails, summarizeAction, clearFailures, failed } = useResultDialog(props);
  const serverDown = useServerDown();
  const summaryRunning = useSummaryRunning(planId, node.id);
  const showRunning = summaryRunning && !serverDown;
  const otherWindow = resultLock === "other_window";
  const editDisabled = summaryRunning || otherWindow || readOnly !== null || serverDown;
  const lockNoteId = useId();
  const runningId = useId();
  const describedBy = [otherWindow && lockNoteId, showRunning && runningId].filter(Boolean).join(" ") || undefined;
  const editButton = useRef<HTMLButtonElement>(null);
  // Guards against a second lock request before the answer to the first (double click).
  const requestingRef = useRef(false);

  const request = async (action: () => Promise<unknown>) => {
    if (requestingRef.current) return;
    requestingRef.current = true;
    clearFailures();
    try {
      await action();
    } catch (error) {
      failed(error);
    } finally {
      requestingRef.current = false;
    }
  };
  // The banner with the focused "Check again" goes unless the lock is still held by another window.
  const checkAgain = async () => {
    if ((await onCheckLock()) !== "other_window") editButton.current?.focus();
  };

  return (
    <ModalDialog
      title={messages["UI-003.result"]}
      headDetails={headDetails}
      size="l"
      showClose
      focusClose
      onClose={() => onClose(false)}
      banner={
        <>
          {banners}
          {otherWindow && <ResultLockedBanner disabled={serverDown} onCheckAgain={() => void request(checkAgain)} />}
          {showRunning && onStop !== null && (
            <Banner variant="running">
              <div className="banner__with-action">
                <span id={runningId}>{messages["UI-003.summaryRunning"](node.number, node.title)}</span>
                <button type="button" className="button" onClick={onStop}>
                  <Icon name="stop" />
                  {messages["UI-003.stop"]}
                </button>
              </div>
            </Banner>
          )}
          {showRunning && onStop === null && (
            <p className="ai-running-indicator" role="status" id={runningId}>
              <Icon name="ai-running" />
              {messages["UI-003.aiRequestRunning"](node.number, node.title)}
            </p>
          )}
        </>
      }
      footer={
        <>
          {summarizeAction(summaryRunning || otherWindow, describedBy)}
          <span className="result-editor__spacer" />
          {otherWindow && (
            <span className="result-lock-note" id={lockNoteId}>
              <Icon name="locked" />
              {messages["UI-003.beingEditedInAnotherWindow"]}
            </span>
          )}
          <button type="button" className="button" onClick={() => onClose(false)}>
            {messages["UI-004.close"]}
          </button>
          <button
            type="button"
            ref={editButton}
            className="button button--primary"
            aria-disabled={editDisabled || undefined}
            aria-describedby={describedBy}
            onClick={() => !editDisabled && void request(onEdit)}
          >
            <Icon name="edit-result" />
            {messages["UI-004.edit"]}
          </button>
        </>
      }
    >
      {/* Scrolls for itself, so it can take the focus for the arrow keys. */}
      <div className="result-editor__read" role="region" aria-label={messages["UI-003.result"]} tabIndex={0}>
        <div className="result-editor__document">
          {edit !== null && (
            <Banner variant="info">
              <div className="result-draft-notice">
                <span>{messages["UI-003.draftInThisWindow"]}</span>
                <button type="button" className="button" onClick={() => planViewStore.openResultDialog(planId, node.id, "edit")}>
                  {messages["UI-003.continueEditing"]}
                </button>
              </div>
            </Banner>
          )}
          {backflow.length > 0 && <Banner variant="info">{messages["UI-003.backflow"](backflow)}</Banner>}
          {saved === null ? (
            <p className="result-empty">{messages["UI-003.noResult"]}</p>
          ) : (
            <>
              <p className="result-editor__meta">{messages["UI-004.saved"](formatTime(saved.savedAt))}</p>
              <MarkdownView text={saved.content} />
            </>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}

function EditMode(props: ResultEditorProps & { edit: ResultEdit }) {
  const { api, planId, node, saved, edit, readOnly, onStop, onSaved, onDiscarded, onClose } = props;
  const { banners, headDetails, summarizeAction, clearFailures, failed, setSaveFailure, setNodeNotFound } = useResultDialog(props);
  const serverDown = useServerDown();
  const summaryRunning = useSummaryRunning(planId, node.id);
  // The request stays recorded after server-down, where the banner goes (AL-13).
  const showRunning = summaryRunning && !serverDown;
  const narrow = useLayoutTier() === "narrow";
  // UI-004 `permission (Entwurf verworfen)`: MSG-017 shows until "Dismiss"; the state itself stays.
  const [draftGone, setDraftGone] = useState<"shown" | "dismissed" | null>(null);
  const locked = readOnly !== null || serverDown || summaryRunning || draftGone !== null;
  const { basis, aiDraftId, adoptedFrom = null, appendedFirstLine = null } = edit;
  const [text, setText] = useState(edit.text);
  const [preview, setPreview] = useState(edit.text);
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [required, setRequired] = useState(false);
  const [saving, setSaving] = useState(false);
  // Guards against a second save before the state update renders (double click, Ctrl+S held).
  const savingRef = useRef(false);
  // "Discard draft" waits for the server: like saving, nothing typed meanwhile can be lost and closing waits (bug #437).
  const [discarding, setDiscarding] = useState(false);
  const discardingRef = useRef(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const previewLabelId = useId();
  const busy = saving || discarding;
  const disabled = busy || locked;

  useEffect(() => {
    const timer = setTimeout(() => setPreview(text), PREVIEW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const showRequired = () => {
    // The field cannot take the focus while the tab "Preview" is shown.
    flushSync(() => {
      setRequired(true);
      setTab("edit");
    });
    field.current?.focus();
  };

  const save = async (status: ResultDto["status"]) => {
    if (savingRef.current || discardingRef.current || locked) return;
    if (!nonEmptyTextRule(text).valid) {
      showRequired();
      return;
    }
    setRequired(false);
    clearFailures();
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
      failed(error);
    }
  };

  /** A failed "Discard draft": the dialog stays open with the text; null clears the banners before the attempt. */
  const discardFailed = (failure: DiscardFailure | null) => {
    setNodeNotFound(failure?.kind === "node-gone");
    setSaveFailure(failure?.kind === "save-failed" ? failure.cause : null);
    if (failure?.kind === "draft-gone") setDraftGone("shown");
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

  // Not while saving or discarding: a failure must show in the dialog, and a late success must not end an edit opened again.
  const close = () => !savingRef.current && !discardingRef.current && onClose(draftGone !== null);
  const mark =
    basis === "ai_draft" ? messages["UI-004.aiDraft"] : basis === "empty" && adoptedFrom === null ? messages["UI-004.newResult"] : messages["UI-004.unsavedChanges"];

  const source: ReactNode = (
    <TextField
      className="field result-editor__source"
      value={text}
      onChange={(value) => {
        setText(value);
        if (nonEmptyTextRule(value).valid) setRequired(false);
        inputStore.set(resultEditKey(planId, node.id), JSON.stringify({ ...edit, text: value } satisfies ResultEdit));
      }}
      isReadOnly={disabled}
      isInvalid={required}
      autoFocus
    >
      <Label>{messages["UI-004.resultLabel"]}</Label>
      <TextArea ref={field} spellCheck={false} aria-readonly={disabled || undefined} />
      {required && (
        <Text slot="errorMessage" className="field__error" role="alert">
          <Icon name="error" size="compact" />
          {messages["UI-004.resultRequired"]}
        </Text>
      )}
    </TextField>
  );
  const previewColumn: ReactNode = (
    <div className="result-editor__preview-column">
      <span id={previewLabelId} className="result-editor__label">
        {messages["UI-004.preview"]}
      </span>
      <div className="result-editor__preview" role="region" aria-labelledby={previewLabelId} aria-live="off" tabIndex={0}>
        {preview.trim() === "" ? <p className="empty-text">{messages["UI-004.nothingToPreview"]}</p> : <MarkdownView text={preview} />}
      </div>
    </div>
  );

  return (
    <ModalDialog
      title={messages["UI-003.editResult"]}
      headDetails={
        <>
          {headDetails}
          {!showRunning && (
            <span className="result-editor__mark" role="status">
              <Icon name="draft" size="compact" />
              {mark}
            </span>
          )}
        </>
      }
      size="l"
      showClose
      onClose={close}
      banner={
        <>
          {banners}
          {showRunning && (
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
          )}
          {draftGone === "shown" && <DraftGoneBanner onDismiss={() => setDraftGone("dismissed")} />}
          {adoptedFrom !== null && <p className="result-editor__meta">{messages["UI-004.startedFromMessage"](formatTime(adoptedFrom.at))}</p>}
        </>
      }
      footer={
        <>
          {/* Plain buttons like in UI-006: disabled with `aria-disabled`, so they stay focusable. */}
          {summarizeAction(busy || summaryRunning)}
          <DiscardDraftAction
            api={api}
            planId={planId}
            node={node}
            saved={saved}
            readOnly={readOnly}
            disabled={busy || summaryRunning || draftGone !== null}
            onDiscarded={onDiscarded}
            onFailed={discardFailed}
            onPending={(pending) => {
              discardingRef.current = pending;
              setDiscarding(pending);
            }}
          />
          <span className="result-editor__spacer" />
          <button type="button" className="button" aria-disabled={busy || undefined} onClick={close}>
            {messages["UI-004.close"]}
          </button>
          <button
            type="button"
            className="button"
            aria-disabled={disabled || undefined}
            data-pending={saving || undefined}
            onClick={() => void saveAsConcept()}
          >
            {messages["UI-004.saveAsConcept"]}
          </button>
          <button
            type="button"
            className="button button--primary"
            aria-disabled={disabled || undefined}
            aria-busy={saving || undefined}
            data-pending={saving || undefined}
            onClick={() => void save("fixed")}
          >
            {!saving && <Icon name="status-fixed" />}
            {saving ? messages["UI-004.saving"] : messages["UI-004.saveAsFixedPlan"]}
          </button>
        </>
      }
    >
      {narrow ? (
        <Tabs className="result-editor__tabs" selectedKey={tab} onSelectionChange={(key) => setTab(key as typeof tab)}>
          <TabList className="result-editor__tab-list" aria-label={messages["UI-003.editResult"]}>
            <Tab id="edit" className="result-editor__tab">
              {messages["UI-004.edit"]}
            </Tab>
            <Tab id="preview" className="result-editor__tab">
              {messages["UI-004.preview"]}
            </Tab>
          </TabList>
          {/* Both stay mounted: `autoFocus` acts only on opening, and the field keeps its cursor and its undo history. */}
          <TabPanel id="edit" className="result-editor__tab-panel" shouldForceMount>
            {source}
          </TabPanel>
          <TabPanel id="preview" className="result-editor__tab-panel" shouldForceMount>
            {previewColumn}
          </TabPanel>
        </Tabs>
      ) : (
        <div className="result-editor__columns">
          {source}
          {previewColumn}
        </div>
      )}
    </ModalDialog>
  );
}
