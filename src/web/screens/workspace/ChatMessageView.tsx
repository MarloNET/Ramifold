import type { ChatEntryDto } from "../../../shared/api-schemas";
import type { AiRequestInfo } from "../../../shared/sse-events";
import { Icon } from "../../components/Icon";
import { MarkdownView } from "../../components/MarkdownView";
import { useWindowState } from "../../state/window-store";
import { messages } from "../../text/messages";

// One chat message of UI-003 (TechSpec 2.7, 2.16): sender ("You", or the bot symbol with "AI"), time in local time
// ("Nov 24, 10:42") and text as Markdown (MarkdownView, REQ-048). Display only; marks, causes and "Send again" follow
// with tasks #109, #116, #98. A derived answer without time shows no time (TechSpec 2.7, MAR-1553).
// The running answer shows the text delivered so far and below it the running indicator "AI request running in <Nr>
// <Titel>" with the symbol `ai-running` (`role="status"`, TechSpec 2.7 "Laufanzeige", DER-44-01); "Stop" follows with
// #114. The delivered text are the live parts from `ai_chunk` that only the requesting window gets (REQ-020, CC-07);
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

export function ChatMessageView({ entry, running = null }: { entry: ChatEntryDto; running?: AiRequestInfo | null }) {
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
        {isRunning && (
          <p className="chat-message__running" role="status">
            <Icon name="ai-running" />
            {messages["UI-003.aiRequestRunning"](running.nodeNumber, running.nodeTitle)}
          </p>
        )}
      </div>
    </>
  );
}
