import type { ChatEntryDto } from "../../../shared/api-schemas";
import type { AiRequestInfo } from "../../../shared/sse-events";
import { Icon } from "../../components/Icon";
import { MarkdownView } from "../../components/MarkdownView";
import { useWindowState } from "../../state/window-store";
import { messages } from "../../text/messages";

// One chat message of UI-003 (TechSpec 2.7, 2.16): sender ("You", or the bot symbol with "AI"), time in local time
// ("Nov 24, 10:42") and text as Markdown (MarkdownView, REQ-048). A derived answer without time shows no time
// (TechSpec 2.7, MAR-1553). A stopped answer keeps its text with the "aborted" mark (REQ-021).
// The running answer shows the text delivered so far and below it the running indicator "AI request running in <Nr>
// <Titel>" with the symbol `ai-running` (`role="status"`, TechSpec 2.7 "Laufanzeige", DER-44-01) and "Stop" only in
// the requesting window. The delivered text are the live parts from `ai_chunk` (REQ-020, CC-07);
// other windows show the indicator alone.
// An answer of a rebuilt session has the system line MSG-008 directly before it, a quiet text line without symbol
// (TechSpec 2.7, AL-01).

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

export function ChatMessageView({ entry, running = null, onStop = null }: { entry: ChatEntryDto; running?: AiRequestInfo | null; onStop?: (() => void) | null }) {
  const sender = entry.kind === "planner" ? "you" : "ai";
  const live = useWindowState((s) => s.liveAnswer);
  const isRunning = running !== null && entry.kind === "ai" && entry.status === "running";
  const text = !isRunning ? entry.text : live?.requestId === running.requestId ? live.text : "";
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
        {text !== "" && <MarkdownView text={text} />}
        {entry.kind === "ai" && entry.status === "aborted" && (
          <span className="status-badge" data-kind="aborted">
            <Icon name="aborted" size="compact" />
            {messages["StatusBadge.aborted"]} – {messages["MSG-015.aborted_by_planner"]}
          </span>
        )}
        {isRunning && (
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
      </div>
    </>
  );
}
