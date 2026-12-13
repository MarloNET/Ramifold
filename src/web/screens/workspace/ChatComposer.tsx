import { useId, useRef, useState, useSyncExternalStore } from "react";
import { z } from "zod";
import { requestSuggestionsResponseSchema, sendChatMessageResponseSchema } from "../../../shared/api-schemas";
import { AGENT_UNAVAILABLE_CAUSES, type AgentUnavailableCause } from "../../../shared/codes";
import { ApiError, isNodeNotFound, saveFailureCauseOf, type ApiClient } from "../../api/api-client";
import { DataNoticeDialog } from "../../components/DataNoticeDialog";
import { Icon } from "../../components/Icon";
import { chatInputKey, inputStore, suggestionCardsPrefix } from "../../state/input-store";
import { planViewStore } from "../../state/plan-view-store";
import { useServerDown, useWindowState, windowStore } from "../../state/window-store";
import { messages } from "../../text/messages";
import { ContextPanel } from "./ContextPanel";

// Chat input of UI-003 (TechSpec 2.7, 2.11, screen.md "Eingaben (Message)", "Send"): multi-line field without
// placeholder, below it "Suggest sub-items", "Show context" and "Send" (tab order). Enter is a line break,
// Ctrl/Cmd+Enter sends. "Send" stays focusable with `aria-disabled` while the text is empty after trimming, without a
// message. The text lives in the inputStore of the window per node. Sending: if the data notice is not confirmed,
// UI-009 opens and the message is sent after "Continue" (also after `409 consent_required`); on `202` the field is
// emptied. On every error the text stays in the field. "Suggest sub-items" (TechSpec 2.9, 2.11) needs no text: the
// same data notice first, then POST …/suggestions/request; on `202` the card inputs of the node are deleted without a
// question (KL-05). "Show context" opens the side panel UI-008 (ContextPanel); it loads the context anew on every
// opening. A failed write of "Send" or "Suggest sub-items" (`500 save_failed`, an unexpected error) shows MSG-002 above
// the node head (`windowStore.saveFailure`, TechSpec 2.0); the text stays, and sending again is the retry. While the
// plan is read-only (TechSpec 2.12) "Send" and "Suggest sub-items" are `aria-disabled` and do nothing; the text stays in
// the field to copy, and "Show context" stays usable. server-down (TechSpec 2.2): "Send", "Suggest sub-items" and "Show
// context" (it loads from Ramifold) are `aria-disabled` and do nothing; the text stays in the field to select and copy.
// `409 agent_unavailable` (Claude Code missing or too old by the check before the request, TechSpec 2.6) rejects "Send"
// and "Suggest sub-items" before saving: MSG-001 in the variant on request (`windowStore.agentProblem`), the text stays.
// Other error banners and MSG-003 follow with their tasks.

/** The AI action that waits for the data notice (TechSpec 2.11: the window remembers it). */
type PendingAction = "send" | "suggest";

export function ChatComposer(props: {
  api: ApiClient;
  planId: string;
  nodeId: string;
  /** Number and title of the node for the title of UI-008. */
  nodeNumber: string | null;
  nodeTitle: string;
  /** After `202`: the request runs, the question is saved. */
  onSent: () => void;
  /** After `202` of "Suggest sub-items": the request runs, the earlier suggestions of the node are gone. */
  onSuggested: () => void;
  /** The plan is read-only: "Send" and "Suggest sub-items" are disabled. */
  readOnly?: boolean;
}) {
  const { api, planId, nodeId, nodeNumber, nodeTitle, onSent, onSuggested } = props;
  const serverDown = useServerDown();
  const readOnly = (props.readOnly ?? false) || serverDown;
  const key = chatInputKey(planId, nodeId);
  // Derived from the store, so the field follows changes by an earlier instance of this node (CR-214-05).
  const text = useSyncExternalStore(inputStore.subscribe, () => inputStore.get(key));
  const [dataNotice, setDataNotice] = useState<PendingAction | null>(null);
  const [contextOpen, setContextOpen] = useState(false);
  // Guards against a second request before the answer to the first (double click, Ctrl+Enter twice).
  const sendingRef = useRef(false);
  const consentConfirmed = useWindowState((s) => s.consentConfirmed);
  const fieldId = useId();
  const empty = text.trim() === "";

  const update = (value: string) => inputStore.set(key, value);

  const send = async (confirmed = consentConfirmed !== false) => {
    const message = inputStore.get(key);
    if (message.trim() === "" || sendingRef.current || readOnly) return;
    if (!confirmed) {
      setDataNotice("send");
      return;
    }
    sendingRef.current = true;
    windowStore.setSaveFailure(null);
    try {
      const { requestId } = await api.post(`/api/plans/${planId}/nodes/${nodeId}/chat/messages`, sendChatMessageResponseSchema, { text: message });
      // Only what was sent is removed; text typed meanwhile stays.
      if (inputStore.get(key) === message) update("");
      onSent();
      windowStore.ownRequestStarted(requestId, { kind: "chat", planId, nodeId });
    } catch (error) {
      if (isConsentRequired(error)) {
        windowStore.setConsentConfirmed(false);
        setDataNotice("send");
      }
      saveFailed(error);
    } finally {
      sendingRef.current = false;
    }
  };

  const suggest = async (confirmed = consentConfirmed !== false) => {
    if (sendingRef.current || readOnly) return;
    if (!confirmed) {
      setDataNotice("suggest");
      return;
    }
    sendingRef.current = true;
    windowStore.setSaveFailure(null);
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
      saveFailed(error);
    } finally {
      sendingRef.current = false;
    }
  };

  const saveFailed = (error: unknown) => {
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
  };

  return (
    <div className="chat-composer">
      <label htmlFor={fieldId}>{messages["UI-003.message"]}</label>
      <textarea
        id={fieldId}
        value={text}
        onChange={(event) => update(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            void send();
          }
        }}
      />
      <div className="chat-composer__bar">
        <button type="button" className="button" aria-disabled={readOnly || undefined} onClick={() => void suggest()}>
          <Icon name="suggest" />
          {messages["UI-003.suggestSubItems"]}
        </button>
        <button type="button" className="button" aria-disabled={serverDown || undefined} onClick={() => !serverDown && setContextOpen(true)}>
          <Icon name="show-context" />
          {messages["UI-003.showContext"]}
        </button>
        <span className="chat-composer__spacer" />
        <button
          type="button"
          className="button button--primary chat-composer__send"
          aria-disabled={empty || readOnly || undefined}
          onClick={() => void send()}
        >
          <Icon name="send" />
          {messages["UI-003.send"]}
        </button>
      </div>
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

/** The cause of `409 agent_unavailable` (TechSpec 2.0, 2.6); null for every other answer. Also used by ChatSection. */
export function agentUnavailableCauseOf(error: unknown): AgentUnavailableCause | null {
  if (!(error instanceof ApiError) || error.body?.error.code !== "agent_unavailable") return null;
  return agentUnavailableDetailsSchema.safeParse(error.body.error.details).data?.cause ?? null;
}
