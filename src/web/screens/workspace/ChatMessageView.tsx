import type { ChatEntryDto } from "../../../shared/api-schemas";
import { Icon } from "../../components/Icon";
import { MarkdownView } from "../../components/MarkdownView";
import { messages } from "../../text/messages";

// One chat message of UI-003 (TechSpec 2.7, 2.16): sender ("You", or the bot symbol with "AI"), time in local time
// ("Nov 24, 10:42") and text as Markdown (MarkdownView, REQ-048). Display only; marks, causes and "Send again" follow
// with tasks #109, #116, #98. A derived answer without time shows no time (TechSpec 2.7, MAR-1553).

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

export function ChatMessageView({ entry }: { entry: ChatEntryDto }) {
  const sender = entry.kind === "planner" ? "you" : "ai";
  return (
    <div className="chat-message" data-sender={sender}>
      <div className="chat-message__head">
        <span className="chat-message__sender">
          {sender === "ai" && <Icon name="ai-sender" />}
          {sender === "ai" ? messages["UI-003.senderAi"] : messages["UI-003.senderYou"]}
        </span>
        {entry.at !== null && <time dateTime={entry.at}>{formatChatTime(entry.at)}</time>}
      </div>
      {entry.text !== "" && <MarkdownView text={entry.text} />}
    </div>
  );
}
