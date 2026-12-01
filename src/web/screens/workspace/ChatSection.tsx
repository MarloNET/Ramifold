import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import type { ChatEntryDto } from "../../../shared/api-schemas";
import { messages } from "../../text/messages";
import { ChatMessageView } from "./ChatMessageView";

// Section "Chat" of UI-003 (TechSpec 2.7, screen.md "Chat-Verlauf"): the messages in chat order in a focusable log
// (`role="log"`, `aria-live="polite"`); empty: "No messages yet.". Opening a node scrolls the node area to the end;
// new messages keep the end in view unless the planner has scrolled up (DER-23-03): the sent question at once, the
// answer after the end of the run. Below the history the chat input (ChatComposer). The running answer is not shown
// until the running indicator of task #112.

/** Distance to the end in px within which the planner counts as "at the end". */
const AT_END_TOLERANCE_PX = 8;

export function ChatSection(props: { nodeId: string; entries: readonly ChatEntryDto[]; children?: ReactNode }) {
  const { nodeId, children } = props;
  const entries = useMemo(() => props.entries.filter((entry) => entry.kind !== "ai" || entry.status !== "running"), [props.entries]);
  const sectionRef = useRef<HTMLElement>(null);
  const shown = useRef<{ nodeId: string; count: number; atEnd: boolean } | null>(null);

  useLayoutEffect(() => {
    const scroller = scrollContainer(sectionRef.current!);
    const previous = shown.current;
    const opened = previous === null || previous.nodeId !== nodeId;
    if (opened || (entries.length > previous.count && previous.atEnd)) scroller.scrollTop = scroller.scrollHeight;
    shown.current = { nodeId, count: entries.length, atEnd: isAtEnd(scroller) };
    // The document scrolls below 1024 px; its scroll events go to the window.
    const target = scroller === document.scrollingElement ? window : scroller;
    const remember = () => {
      if (shown.current !== null) shown.current.atEnd = isAtEnd(scroller);
    };
    target.addEventListener("scroll", remember, { passive: true });
    return () => target.removeEventListener("scroll", remember);
  }, [nodeId, entries]);

  return (
    <section ref={sectionRef} className="node-section" aria-labelledby="chat-heading">
      <div className="node-section__head">
        <h2 id="chat-heading">{messages["UI-003.chat"]}</h2>
      </div>
      {entries.length === 0 ? (
        <p className="empty-text">{messages["UI-003.noMessages"]}</p>
      ) : (
        // Focusable area in the tab order (screen.md UI-003, "Tab-Reihenfolge").
        <div className="chat-log" role="log" aria-live="polite" aria-labelledby="chat-heading" tabIndex={0}>
          {entries.map((entry, index) => (
            <ChatMessageView key={entry.id ?? `derived-${index}`} entry={entry} />
          ))}
        </div>
      )}
      {children}
    </section>
  );
}

/** The element that scrolls the node area: the next ancestor with its own scrolling, else the document. */
function scrollContainer(element: HTMLElement): HTMLElement {
  for (let parent = element.parentElement; parent !== null; parent = parent.parentElement) {
    const { overflowY } = getComputedStyle(parent);
    if (overflowY === "auto" || overflowY === "scroll") return parent;
  }
  return document.scrollingElement as HTMLElement;
}

function isAtEnd(scroller: HTMLElement): boolean {
  return scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <= AT_END_TOLERANCE_PX;
}
