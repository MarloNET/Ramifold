import { useId, useRef, useState, useSyncExternalStore } from "react";
import { sendChatMessageResponseSchema, type SendChatMessageResponseDto } from "../../../shared/api-schemas";
import { ApiError, type ApiClient } from "../../api/api-client";
import { DataNoticeDialog } from "../../components/DataNoticeDialog";
import { Icon } from "../../components/Icon";
import { chatInputKey, inputStore } from "../../state/input-store";
import { useWindowState, windowStore } from "../../state/window-store";
import { messages } from "../../text/messages";

// Chat input of UI-003 (TechSpec 2.7, 2.11, screen.md "Eingaben (Message)", "Send"): multi-line field without
// placeholder, below it "Suggest sub-items", "Show context" and "Send" (tab order). Enter is a line break,
// Ctrl/Cmd+Enter sends. "Send" stays focusable with `aria-disabled` while the text is empty after trimming, without a
// message. The text lives in the inputStore of the window per node. Sending: if the data notice is not confirmed,
// UI-009 opens and the message is sent after "Continue" (also after `409 consent_required`); on `202` the field is
// emptied. On every error the text stays in the field. "Suggest sub-items" and "Show context" have no function until
// tasks #124 and #121; error banners and MSG-003 follow with their tasks.

export function ChatComposer(props: {
  api: ApiClient;
  planId: string;
  nodeId: string;
  /** After `202`: the request runs, the question is saved. */
  onSent: (sent: SendChatMessageResponseDto) => void;
}) {
  const { api, planId, nodeId, onSent } = props;
  const key = chatInputKey(planId, nodeId);
  // Derived from the store, so the field follows changes by an earlier instance of this node (CR-214-05).
  const text = useSyncExternalStore(inputStore.subscribe, () => inputStore.get(key));
  const [dataNotice, setDataNotice] = useState(false);
  // Guards against a second request before the answer to the first (double click, Ctrl+Enter twice).
  const sendingRef = useRef(false);
  const consentConfirmed = useWindowState((s) => s.consentConfirmed);
  const fieldId = useId();
  const empty = text.trim() === "";

  const update = (value: string) => inputStore.set(key, value);

  const send = async (confirmed = consentConfirmed !== false) => {
    const message = inputStore.get(key);
    if (message.trim() === "" || sendingRef.current) return;
    if (!confirmed) {
      setDataNotice(true);
      return;
    }
    sendingRef.current = true;
    try {
      const sent = await api.post(`/api/plans/${planId}/nodes/${nodeId}/chat/messages`, sendChatMessageResponseSchema, { text: message });
      // Only what was sent is removed; text typed meanwhile stays.
      if (inputStore.get(key) === message) update("");
      onSent(sent);
    } catch (error) {
      if (error instanceof ApiError && error.body?.error.code === "consent_required") {
        windowStore.setConsentConfirmed(false);
        setDataNotice(true);
      }
    } finally {
      sendingRef.current = false;
    }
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
        <button type="button" className="button">
          <Icon name="suggest" />
          {messages["UI-003.suggestSubItems"]}
        </button>
        <button type="button" className="button">
          <Icon name="show-context" />
          {messages["UI-003.showContext"]}
        </button>
        <span className="chat-composer__spacer" />
        <button
          type="button"
          className="button button--primary chat-composer__send"
          aria-disabled={empty || undefined}
          onClick={() => void send()}
        >
          <Icon name="send" />
          {messages["UI-003.send"]}
        </button>
      </div>
      {dataNotice && (
        <DataNoticeDialog
          api={api}
          mode="confirm"
          onClose={() => setDataNotice(false)}
          onConfirmed={() => {
            windowStore.setConsentConfirmed(true);
            setDataNotice(false);
            void send(true);
          }}
        />
      )}
    </div>
  );
}
