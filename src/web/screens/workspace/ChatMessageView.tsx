import type { ReactNode } from "react";
import type { AnswerDto, ChatEntryDto } from "../../../shared/api-schemas";
import type { AiRequestInfo } from "../../../shared/sse-events";
import type { ApiClient } from "../../api/api-client";
import { Icon } from "../../components/Icon";
import { MarkdownView } from "../../components/MarkdownView";
import { StatusBadge } from "../../components/StatusBadge";
import { isAdoptableAnswer } from "../../state/result-adoption";
import { useServerDown, useWindowState } from "../../state/window-store";
import { messages } from "../../text/messages";
import { NodeReferenceLink } from "./NodeReferenceLink";
import { QuestionsView } from "./QuestionsView";
import { ResultChangeView } from "./ResultChangeView";
import { UseInResultAction } from "./UseInResultAction";

// One chat message of UI-003 (TechSpec 2.7, 2.16): sender ("You", or the bot symbol with "AI"), time in local time
// ("Nov 24, 10:42") and text as Markdown (MarkdownView, REQ-048). A derived answer without time shows no time (TechSpec
// 2.7, MAR-1553). An `incomplete` answer carries the mark "incomplete – <cause>" below the parts delivered so far; an
// answer without text shows no text body (DER-47-01). The latest entry, if `resendable` (an `incomplete` answer or a
// question `not_sent`), offers "Send again", which sends its question again (TechSpec 2.7, DER-47-02). A question
// `not_sent` carries the mark "not sent – <cause>" (DER-35-05); it stays when the question is no longer the latest.
// A stopped answer keeps its text with the "aborted" mark and cause (REQ-021).
// The running answer shows the text delivered so far and below it the running indicator "AI request running in <Nr>
// <Titel>" with the symbol `ai-running` (`role="status"`, TechSpec 2.7 "Laufanzeige", DER-44-01) and "Stop" only in
// the requesting window. The delivered text are the live parts from `ai_chunk` (REQ-020, CC-07);
// other windows show the indicator alone.
// server-down (TechSpec 2.2, 2.7): the running answer shows its text so far with the mark "incomplete – <instance_stopped>"
// instead of the indicator and "Stop" (only shown, nothing is saved); "Send again" is `aria-disabled` and does nothing,
// as it is when the plan is read-only (TechSpec 2.7 "UI-003.read-only (Chat)", bug #492).
// An answer of a rebuilt session has the system line MSG-008 directly before it, a quiet text line without symbol
// (TechSpec 2.7, AL-01).
// MSG-012 (TechSpec 2.12 "Zustandsabbildung"): a running answer whose live parts come with `saved: false`, and an answer
// that ended with `external_change` (`notSaved`), carry the mark "not saved"; the latter with the cause.
// "Use in result" (UseInResultAction, TechSpec 2.17) hangs only at an answer that can be used (`isAdoptableAnswer`);
// other messages have no such element (AC-REQ-075-06).
// A reference of the planner to another node is a link to it (NodeReferenceLink, #534), marked if the node
// has changed or was deleted since (#537).
// A change of the result that the answer proposes stands below the message (ResultChangeView, #547), then the questions
// that it asks (QuestionsView, #558). The planner's answer to it is a message in plain text, because the AI wrote most of it.

const timeFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** "Nov 24, 10:42" in the local time zone (TechSpec 2.0). */
export function formatChatTime(at: string): string {
  return timeFormat.format(new Date(at));
}

export function ChatMessageView(props: {
  entry: ChatEntryDto;
  running?: AiRequestInfo | null;
  onStop?: (() => void) | null;
  /** "Send again" with the id of the question to send again. */
  onSendAgain?: (messageId: string) => void;
  /** For the questions of the AI (#558): "Send answers" and the key of the started ones in the input store (#563). */
  answering?: { inputKey: string; onSend: (questionsId: string, answers: (AnswerDto | null)[]) => Promise<void> };
  /** The plan is read-only: "Send again" is `aria-disabled` and does nothing, and questions cannot be answered. */
  readOnly?: boolean;
  /** The answer ended with `external_change` and is shown from the live parts only (MSG-012). */
  notSaved?: boolean;
  /** "Use in result" of the chat of this node; `latest`: this is the latest answer that can be used. */
  adoption?: { api: ApiClient; planId: string; nodeId: string; latest: boolean };
  /** For the change of the result that the answer proposes; `latest`: this is the newest one of the chat. */
  proposal?: { api: ApiClient; planId: string; nodeId: string; latest: boolean; onReload: () => void };
}) {
  const { entry, running = null, onStop = null, onSendAgain, answering, readOnly = false, notSaved = false, adoption, proposal } = props;
  const sender = entry.kind === "planner" ? "you" : "ai";
  const live = useWindowState((s) => s.liveAnswer);
  const serverDown = useServerDown();
  const isRunning = running !== null && entry.kind === "ai" && entry.status === "running";
  const stopped = isRunning && serverDown;
  const sendingDisabled = serverDown || readOnly;
  const ownLive = isRunning && live?.requestId === running.requestId ? live : null;
  const text = !isRunning ? entry.text : (ownLive?.text ?? "");
  const references =
    entry.kind === "planner"
      ? {
          nodeIds: entry.references,
          render: (nodeId: string, label: ReactNode) => (
            <NodeReferenceLink nodeId={nodeId} label={label} outdated={entry.outdatedReferences.find((reference) => reference.nodeId === nodeId)} />
          ),
        }
      : undefined;
  return (
    <>
      {entry.kind === "ai" && entry.sessionRebuilt && <p className="chat-system-line">{messages["MSG-008"]}</p>}
      <div className="chat-message" data-sender={sender}>
        <div className="chat-message__head">
          <span className="chat-message__sender">
            {sender === "ai" && <Icon name="ai-sender" />}
            {sender === "ai" ? messages["UI-003.senderAi"] : messages["UI-003.senderYou"]}
          </span>
          {entry.at !== null && <time dateTime={entry.at}>{formatChatTime(entry.at)}</time>}
        </div>
        {entry.kind === "planner" && entry.answersTo !== null ? (
          <p className="chat-message__plain">{text}</p>
        ) : (
          text !== "" && <MarkdownView text={text} references={references} />
        )}
        {entry.kind === "planner" && entry.status === "not_sent" && (
          <p className="chat-message__mark">
            <StatusBadge kind="not_sent" cause={entry.cause === null ? null : messages[`MSG-015.${entry.cause}`]} />
          </p>
        )}
        {entry.kind === "ai" && entry.status === "aborted" && (
          <p className="chat-message__mark">
            <StatusBadge kind="aborted" cause={messages["MSG-015.aborted_by_planner"]} />
          </p>
        )}
        {(notSaved || ownLive?.saved === false) && (
          <p className="chat-message__mark">
            <StatusBadge kind="not_saved" cause={notSaved ? messages["MSG-015.external_change"] : null} />
          </p>
        )}
        {isRunning && !stopped && (
          <div className="chat-message__running">
            <p role="status">
              <Icon name="ai-running" />
              {messages["UI-003.aiRequestRunning"](running.nodeNumber, running.nodeTitle)}
            </p>
            {onStop !== null && (
              <button type="button" className="button" onClick={onStop}>
                <Icon name="stop" />
                {messages["UI-003.stop"]}
              </button>
            )}
          </div>
        )}
        {entry.kind === "ai" && entry.status === "incomplete" && (
          <p className="chat-message__mark">
            <StatusBadge kind="incomplete" cause={entry.cause === null ? null : messages[`MSG-015.${entry.cause}`]} />
          </p>
        )}
        {stopped && (
          <p className="chat-message__mark">
            <StatusBadge kind="incomplete" cause={messages["MSG-015.instance_stopped"]} />
          </p>
        )}
        {entry.resendable && onSendAgain !== undefined && (
          <div className="chat-message__actions">
            <button
              type="button"
              className="button button--text"
              aria-disabled={sendingDisabled || undefined}
              onClick={() => !sendingDisabled && onSendAgain(entry.kind === "planner" ? entry.id : entry.replyTo)}
            >
              <Icon name="send-again" />
              {messages["UI-003.sendAgain"]}
            </button>
          </div>
        )}
        {adoption !== undefined && isAdoptableAnswer(entry, notSaved) && <UseInResultAction {...adoption} answer={entry} />}
      </div>
      {proposal !== undefined && entry.kind === "ai" && entry.resultChange !== null && (
        <ResultChangeView key={entry.resultChange.id} {...proposal} change={entry.resultChange} />
      )}
      {answering !== undefined && entry.kind === "ai" && entry.questions !== null && (
        <QuestionsView key={entry.questions.id} questions={entry.questions} disabled={sendingDisabled} {...answering} />
      )}
    </>
  );
}
