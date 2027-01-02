import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { z } from "zod";
import { requestSuggestionsResponseSchema, sendChatMessageResponseSchema } from "../../../shared/api-schemas";
import { AGENT_UNAVAILABLE_CAUSES, type AgentUnavailableCause } from "../../../shared/codes";
import { aiRequestInfoSchema } from "../../../shared/sse-events";
import { ApiError, isNodeNotFound, saveFailureCauseOf, type ApiClient } from "../../api/api-client";
import { AiRequestRunningBanner } from "../../components/Banner";
import { DataNoticeDialog } from "../../components/DataNoticeDialog";
import { Icon } from "../../components/Icon";
import { chatInputKey, inputStore, questionsInputKey, suggestionCardsPrefix } from "../../state/input-store";
import { planViewStore, usePlanViewState, type AiRequestRejection } from "../../state/plan-view-store";
import { useServerDown, useWindowState, windowStore } from "../../state/window-store";
import { messages } from "../../text/messages";
import { hasDeletedReference, isBlank, readDraft, toMessage } from "./chat-draft";
import { ChatInput, type ChatInputHandle } from "./ChatInput";
import { ContextPanel } from "./ContextPanel";

// Chat input of UI-003 (TechSpec 2.7, 2.11, screen.md "Eingaben (Message)", "Send"): multi-line field without
// placeholder, then "Suggest sub-items", "Show context" and "Send" (tab order; "Send" stands inside the field). Enter sends, Shift+Enter is a line
// break, never during an IME composition (`isSubmitKey`, TechSpec 2.7 "Eingabe und Senden"); the hint line below the
// field says so and describes the field. "Send" stays focusable with `aria-disabled` while the text is empty after trimming, without a
// message. The text lives in the inputStore of the window per node. Sending: if the data notice is not confirmed,
// UI-009 opens and the message is sent after "Continue" (also after `409 consent_required`); on `202` the field is
// emptied. On every error the text stays in the field. "Suggest sub-items" (TechSpec 2.9, 2.11) needs no text: the
// same data notice first, then POST …/suggestions/request; on `202` the card inputs of the node are deleted without a
// question (KL-05). While the node has open suggestions, "Show suggestions (n)" between "Suggest sub-items" and "Show
// context" opens UI-005; when UI-005 closes, the focus goes there, or to "Suggest sub-items" if none is left.
// "Show context" opens the side panel UI-008 (ContextPanel); it loads the context anew on every opening. A failed write of "Send" or "Suggest sub-items" (`500 save_failed`, an unexpected error) shows MSG-002 above
// the node head (`windowStore.saveFailure`, TechSpec 2.0); the text stays, and sending again is the retry. While the
// plan is read-only (TechSpec 2.12) "Send" and "Suggest sub-items" are `aria-disabled` and do nothing; the text stays in
// the field to copy, and "Show context" stays usable. server-down (TechSpec 2.2): "Send", "Suggest sub-items" and "Show
// context" (it loads from Ramifold) are `aria-disabled` and do nothing; the text stays in the field to select and copy.
// `409 agent_unavailable` (Claude Code missing or too old by the check before the request, TechSpec 2.6) rejects "Send"
// and "Suggest sub-items" before saving: MSG-001 in the variant on request (`windowStore.agentProblem`), the text stays.
// One AI request at a time (REQ-069, TechSpec 2.7 UI-003.disabled): while an AI request of the instance runs
// (`windowStore.aiRequest`, from the events), "Send" and "Suggest sub-items" are `aria-disabled` and stay focusable;
// activating them sends nothing and shows MSG-003 above the field ("…Your message was not sent." resp. "…Your request
// was not sent.") with number and title of the running node; the text stays. With an empty text "Send" does nothing, as
// before; read-only and server-down go first (nothing shown). A `409 ai_request_running` (the request started before the
// event arrived) shows the same. One MSG-003 per window (`planViewStore.aiRequestRejection`): it goes with the next AI
// action of the node or another node.
// The field is a ChatInput: `#1` becomes a link to the node while writing, at the latest on "Send" (#536); the inputStore
// keeps the draft as JSON (chat-draft.ts). `409 reference_outdated` (the node was moved or deleted in another window)
// shows MSG-018 like MSG-003 and loads the tree anew; the text stays. A link to a node that the loaded tree no longer has
// sends nothing and shows MSG-019.
// Banner slot of the chat column (TechSpec 2.19 "Aufbau", K-02): MSG-003 and the banners of the chat actions that
// WorkspaceScreen passes as `banners` (MSG-002, MSG-009, MSG-015, banner of MSG-007) stand directly above the row
// "Suggest sub-items" / "Show suggestions (n)" / "Show context", which stands above the field (CSS grid); the tab order
// stays Message, Suggest sub-items, Show suggestions (n), Show context, Send.

/** The AI action that waits for the data notice (TechSpec 2.11: the window remembers it). */
type PendingAction = "send" | "suggest";

export function ChatComposer(props: {
  api: ApiClient;
  planId: string;
  nodeId: string;
  /** The field "Message", which also takes the focus after "Send answers" in ChatSection (#558). */
  inputRef: RefObject<ChatInputHandle | null>;
  /** Number and title of the node for the title of UI-008. */
  nodeNumber: string | null;
  nodeTitle: string;
  /** After the checks and the data notice, immediately before the `POST` (TechSpec 2.6): the end banners of the node go. */
  onOwnRequestSubmitting: (planId: string, nodeId: string) => void;
  /** After `202`: the request runs, the question is saved. */
  onSent: () => void;
  /** After `409 reference_outdated` (MSG-018): the tree of this window is older than the plan. */
  onReferenceOutdated: () => void;
  /** After `202` of "Suggest sub-items": the request runs, the earlier suggestions of the node are gone. */
  onSuggested: () => void;
  /** Number of open suggestions of the node; "Show suggestions (n)" shows only with at least one. */
  suggestionCount: number;
  /** The dialog UI-005 is open. */
  suggestionsOpen: boolean;
  onShowSuggestions: () => void;
  /** The plan is read-only: "Send" and "Suggest sub-items" are disabled. */
  readOnly?: boolean;
  /** Banners of the chat column above the row of actions (K-02). */
  banners?: ReactNode;
}) {
  const { api, planId, nodeId, inputRef, nodeNumber, nodeTitle, onOwnRequestSubmitting, onSent, onReferenceOutdated, onSuggested, suggestionCount, suggestionsOpen, onShowSuggestions } = props;
  const serverDown = useServerDown();
  const readOnly = (props.readOnly ?? false) || serverDown;
  const key = chatInputKey(planId, nodeId);
  // Derived from the store, so the field follows changes by an earlier instance of this node (CR-214-05).
  const draft = useSyncExternalStore(inputStore.subscribe, () => inputStore.get(key));
  const nodes = usePlanViewState((s) => s.view?.nodes) ?? [];
  const [dataNotice, setDataNotice] = useState<PendingAction | null>(null);
  const [contextOpen, setContextOpen] = useState(false);
  const rejection = usePlanViewState((s) =>
    s.aiRequestRejection?.nodeId === nodeId && s.aiRequestRejection.place === "composer" ? s.aiRequestRejection.rejection : null,
  );
  const aiRunning = useWindowState((s) => s.aiRequest !== null);
  // Guards against a second request before the answer to the first (double click, Enter twice).
  const sendingRef = useRef(false);
  const consentConfirmed = useWindowState((s) => s.consentConfirmed);
  const labelId = useId();
  const hintId = useId();
  const empty = isBlank(draft);

  // React Aria returns the focus to the element focused before the dialog; that can be another one or be gone (UI-005).
  const suggestRef = useRef<HTMLButtonElement>(null);
  const showSuggestionsRef = useRef<HTMLButtonElement>(null);
  const suggestionsWereOpen = useRef(false);
  useEffect(() => {
    if (suggestionsWereOpen.current && !suggestionsOpen) (showSuggestionsRef.current ?? suggestRef.current)?.focus();
    suggestionsWereOpen.current = suggestionsOpen;
  }, [suggestionsOpen]);

  const update = (value: string) => inputStore.set(key, value);

  const send = async (confirmed = consentConfirmed !== false) => {
    if (isBlank(inputStore.get(key)) || sendingRef.current || readOnly) return;
    inputRef.current?.convertNumbers();
    const sent = inputStore.get(key);
    const doc = readDraft(sent);
    const tree = planViewStore.getState().view?.nodes ?? [];
    if (rejectedByRunningRequest(planId, nodeId, "message")) return;
    if (hasDeletedReference(doc, tree)) {
      planViewStore.aiRequestRejected(planId, nodeId, "composer", { variant: "deletedReference" });
      return;
    }
    if (!confirmed) {
      setDataNotice("send");
      return;
    }
    sendingRef.current = true;
    windowStore.setSaveFailure(null);
    onOwnRequestSubmitting(planId, nodeId);
    try {
      const { requestId } = await api.post(
        `/api/plans/${planId}/nodes/${nodeId}/chat/messages`,
        sendChatMessageResponseSchema,
        toMessage(doc, tree),
      );
      // Only what was sent is removed; text typed meanwhile stays.
      if (inputStore.get(key) === sent) update("");
      // The message closes the questions of the AI; started answers to them are given up (#563).
      inputStore.set(questionsInputKey(planId, nodeId), "");
      onSent();
      windowStore.ownRequestStarted(requestId, { kind: "chat", planId, nodeId });
    } catch (error) {
      if (isConsentRequired(error)) {
        windowStore.setConsentConfirmed(false);
        setDataNotice("send");
      }
      chatRequestFailed(planId, nodeId, error, "message");
      if (error instanceof ApiError && error.body?.error.code === "reference_outdated") onReferenceOutdated();
    } finally {
      sendingRef.current = false;
    }
  };

  const suggest = async (confirmed = consentConfirmed !== false) => {
    if (sendingRef.current || readOnly || rejectedByRunningRequest(planId, nodeId, "request")) return;
    if (!confirmed) {
      setDataNotice("suggest");
      return;
    }
    sendingRef.current = true;
    windowStore.setSaveFailure(null);
    onOwnRequestSubmitting(planId, nodeId);
    try {
      const { requestId } = await api.post(`/api/plans/${planId}/nodes/${nodeId}/suggestions/request`, requestSuggestionsResponseSchema, {});
      inputStore.deletePrefix(suggestionCardsPrefix(planId, nodeId));
      onSuggested();
      windowStore.ownRequestStarted(requestId, { kind: "suggest", planId, nodeId });
    } catch (error) {
      if (isConsentRequired(error)) {
        windowStore.setConsentConfirmed(false);
        setDataNotice("suggest");
      }
      chatRequestFailed(planId, nodeId, error, "request");
    } finally {
      sendingRef.current = false;
    }
  };

  return (
    <div className="chat-composer">
      <div className="chat-composer__banners">
        {props.banners}
        {rejection !== null && <AiRequestRunningBanner {...rejection} />}
      </div>
      <label id={labelId} onClick={() => inputRef.current?.focus()}>
        {messages["UI-003.message"]}
      </label>
      <ChatInput ref={inputRef} labelId={labelId} hintId={hintId} draft={draft} nodes={nodes} onChange={update} onSubmit={() => void send()} />
      <div className="chat-composer__tools">
        <button ref={suggestRef} type="button" className="button" aria-disabled={readOnly || aiRunning || undefined} onClick={() => void suggest()}>
          <Icon name="suggest" />
          {messages["UI-003.suggestSubItems"]}
        </button>
        {suggestionCount > 0 && (
          <button ref={showSuggestionsRef} type="button" className="button" onClick={onShowSuggestions}>
            {messages["UI-005.showSuggestions"](suggestionCount)}
          </button>
        )}
        <button type="button" className="button" aria-disabled={serverDown || undefined} onClick={() => !serverDown && setContextOpen(true)}>
          <Icon name="show-context" />
          {messages["UI-003.showContext"]}
        </button>
      </div>
      <button
        type="button"
        className="button button--primary chat-composer__send"
        aria-disabled={empty || readOnly || aiRunning || undefined}
        onClick={() => void send()}
      >
        <Icon name="send" />
        {messages["UI-003.send"]}
      </button>
      <p id={hintId} className="chat-composer__hint">
        {messages["UI-003.sendHint"]}
      </p>
      {contextOpen && (
        <ContextPanel
          api={api}
          planId={planId}
          node={{ id: nodeId, number: nodeNumber, title: nodeTitle }}
          onClose={() => setContextOpen(false)}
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
            void (dataNotice === "suggest" ? suggest(true) : send(true));
          }}
        />
      )}
    </div>
  );
}

/** `409 consent_required`: the data notice is not confirmed (any more); also used by "Send again" in ChatSection. */
export function isConsentRequired(error: unknown): boolean {
  return error instanceof ApiError && error.body?.error.code === "consent_required";
}

const agentUnavailableDetailsSchema = z.object({ cause: z.enum(AGENT_UNAVAILABLE_CAUSES) });

/** The cause of `409 agent_unavailable` (TechSpec 2.0, 2.6); null for every other answer. Also used by SummarizeAction. */
export function agentUnavailableCauseOf(error: unknown): AgentUnavailableCause | null {
  if (!(error instanceof ApiError) || error.body?.error.code !== "agent_unavailable") return null;
  return agentUnavailableDetailsSchema.safeParse(error.body.error.details).data?.cause ?? null;
}

/**
 * MSG-003 for `409 ai_request_running` with number and title of the running node (TechSpec 2.0), MSG-018 for
 * `409 reference_outdated` (#534); else null.
 */
export function aiRequestRejectionOf(error: unknown, variant: "message" | "request"): AiRequestRejection | null {
  if (!(error instanceof ApiError)) return null;
  if (error.body?.error.code === "reference_outdated") return { variant: "references" };
  if (error.body?.error.code !== "ai_request_running") return null;
  const running = aiRequestInfoSchema.pick({ nodeNumber: true, nodeTitle: true }).safeParse(error.body.error.details);
  return running.success ? { variant, ...running.data } : null;
}

/**
 * MSG-003 while an AI request runs (true: nothing is sent); else the banner of an earlier attempt goes. Also used by
 * "Send again" in ChatSection.
 */
export function rejectedByRunningRequest(planId: string, nodeId: string, variant: "message" | "request"): boolean {
  const running = windowStore.getState().aiRequest;
  const rejection = running === null ? null : { variant, nodeNumber: running.nodeNumber, nodeTitle: running.nodeTitle };
  planViewStore.aiRequestRejected(planId, nodeId, "composer", rejection);
  return running !== null;
}

/** The banner of a failed `POST` of the chat column (MSG-001 to MSG-004). Also used by "Send again" in ChatSection. */
export function chatRequestFailed(planId: string, nodeId: string, error: unknown, variant: "message" | "request") {
  planViewStore.aiRequestRejected(planId, nodeId, "composer", aiRequestRejectionOf(error, variant));
  const agentCause = agentUnavailableCauseOf(error);
  if (agentCause !== null) {
    windowStore.setAgentProblem(agentCause);
    return;
  }
  if (isNodeNotFound(error)) {
    planViewStore.nodeGone(planId, nodeId);
    return;
  }
  const cause = saveFailureCauseOf(error);
  if (cause !== null) windowStore.setSaveFailure({ planId, nodeId, cause });
}
