import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { sendChatMessageResponseSchema, type AnswerDto, type ChatEntryDto, type SendChatMessageResponseDto } from "../../../shared/api-schemas";
import type { AiRequestInfo } from "../../../shared/sse-events";
import { ApiError, type ApiClient } from "../../api/api-client";
import { DataNoticeDialog } from "../../components/DataNoticeDialog";
import { inputStore, questionsInputKey } from "../../state/input-store";
import { planViewStore, usePlanViewState } from "../../state/plan-view-store";
import { isAdoptableAnswer } from "../../state/result-adoption";
import { aiRequestIn, useWindowState, windowStore, type EndedAnswer, type UnsavedAnswer } from "../../state/window-store";
import { messages } from "../../text/messages";
import { chatRequestFailed, isConsentRequired, rejectedByRunningRequest } from "./ChatComposer";
import { ChatMessageView } from "./ChatMessageView";
import { sentAnswers } from "./QuestionsView";

// Section "Chat" of UI-003 (TechSpec 2.7, screen.md "Chat-Verlauf"): the messages in chat order in a focusable log
// (`role="log"`, `aria-live="polite"`); empty: "No messages yet.". Opening a node scrolls the history to the end;
// new messages keep the end in view unless the planner has scrolled up (DER-23-03): the sent question at once, the
// live parts of the running answer as they arrive (task #113), the answer after the end of the run. The chat input
// (ChatComposer) stands below the scrolling history in the chat column (TechSpec 2.19).
// Running indicator (TechSpec 2.7 "Laufanzeige", CC-07; task #112): while a chat request of the instance runs in this
// node (`aiRequest` from `ai_request_started`/`ai_request_finished`), its answer shows "AI request running in <Nr>
// <Titel>". The requesting window has the running answer from its reload after `202`; a window that loaded the chat
// before the start shows it at the end instead of the answer. After the end the indicator goes, and the chat keeps the
// state it has; the answer shows when the node is opened again (the requesting window reloads it). The requesting window
// keeps its answer with the text shown so far until its reload delivers the saved one (TechSpec 2.7 N-33, bug #388).
// "Send again" (TechSpec 2.7, 2.11; task #116) at the latest entry, if resendable: POST …/chat/resend with the id of the
// question; if the data notice is not confirmed (also after `409 consent_required`), UI-009 opens first and the resend
// follows after "Continue"; "Cancel"/ESC sends nothing. After `202` the node is loaded anew like after "Send";
// `409 agent_unavailable` shows MSG-001 in the variant on request (task #98); `409 not_resendable` (e.g. sent again in
// another window) loads the node anew, so that "Send again" goes (TechSpec 2.0, bug #492). Read-only: `aria-disabled`.
// Change from outside (TechSpec 2.7, 2.12, MSG-012; task #142): an own answer that ended with `external_change` is in no
// file from the detection on; the window shows its live parts in place of the answer (or after the chat if nothing of
// it was saved) with the mark "not saved".
// "Use in result" (TechSpec 2.17) at every answer that can be used; at the latest of them it is always visible.
// A change of the result that an answer proposes (ResultChangeView, #547) stands below the answer, then its questions
// (QuestionsView, #558). "Send answers" works like "Send again" with POST …/chat/answers; `409 questions_not_open` (answered
// or closed in another window) loads the node anew, and after `202` the focus goes to the field "Message".

/** A request of the chat history: "Send again" or "Send answers". */
type HistoryRequest = { path: "resend"; body: { messageId: string } } | { path: "answers"; body: { questionsId: string; answers: (AnswerDto | null)[] } };

/** Distance to the end in px within which the planner counts as "at the end". */
const AT_END_TOLERANCE_PX = 8;

/**
 * The entries the chat shows: with a chat request running in the node, its running answer stays at its place or, if the
 * loaded chat has none, comes at the end without text; without one, running answers are left out, unless the own answer
 * of this node has ended (`ended`): then they keep its text shown so far until the reload replaces them. If the run ended
 * before a reload delivered the running answer, the ended one comes at the end until the chat has the saved one (#435).
 */
export function shownChatEntries(
  entries: readonly ChatEntryDto[],
  running: AiRequestInfo | null,
  ended: EndedAnswer | null = null,
): readonly ChatEntryDto[] {
  const isRunning = (entry: ChatEntryDto) => entry.kind === "ai" && entry.status === "running";
  const hasRunning = entries.some(isRunning);
  if (running === null || running.kind !== "chat") {
    if (ended === null) return entries.filter((entry) => !isRunning(entry));
    if (hasRunning) return entries.map((entry) => (isRunning(entry) ? { ...entry, text: ended.text } : entry));
    if (ended.messageId === null || entries.some((entry) => entry.id === ended.messageId)) return entries;
  } else if (hasRunning) return entries;
  const answer: ChatEntryDto = {
    kind: "ai",
    id: null,
    // Not shown; the question may not be in a chat loaded before the start.
    replyTo: "",
    text: ended?.text ?? "",
    at: null,
    status: "running",
    cause: null,
    sessionRebuilt: false,
    derived: true,
    resendable: false,
    resultChange: null,
    questions: null,
  };
  return [...entries, answer];
}

/**
 * The entries with the unsaved answer of this window (`windowStore.unsavedAnswers`): it replaces the saved part of the
 * answer with the same id or, if nothing of it was saved, the derived answer without id that the chat then ends with
 * (TechSpec 2.7 "Projektion" (b)), else it comes at the end; null leaves the entries as they are.
 */
export function withUnsavedAnswer(entries: readonly ChatEntryDto[], unsaved: UnsavedAnswer | null): readonly ChatEntryDto[] {
  if (unsaved === null) return entries;
  const answers = entries.filter((entry): entry is Extract<ChatEntryDto, { kind: "ai" }> => entry.kind === "ai");
  const latest = entries.at(-1);
  const saved =
    answers.find((entry) => entry.id === unsaved.messageId) ??
    answers.find((entry) => entry === latest && entry.derived && entry.id === null);
  const answer: ChatEntryDto = {
    kind: "ai",
    id: unsaved.messageId,
    replyTo: saved?.replyTo ?? "",
    text: unsaved.text,
    at: saved?.at ?? null,
    status: "complete",
    cause: null,
    sessionRebuilt: saved?.sessionRebuilt ?? false,
    derived: saved?.derived ?? true,
    resendable: false,
    resultChange: null,
    questions: null,
  };
  return saved === undefined ? [...entries, answer] : entries.map((entry) => (entry === saved ? answer : entry));
}

export function ChatSection(props: {
  api: ApiClient;
  nodeId: string;
  entries: readonly ChatEntryDto[];
  onStop: (() => void) | null;
  /** Immediately before the `POST` of "Send again" or "Send answers" (TechSpec 2.6): the end banners of the node go. */
  onOwnRequestSubmitting: (planId: string, nodeId: string) => void;
  /** After `202` of "Send again" or "Send answers": the request runs. */
  onSent: (sent: SendChatMessageResponseDto) => void;
  /** After `202` of "Send answers", if the window still shows the node. */
  onFocusMessage: () => void;
  /** After `409 not_resendable`, `409 questions_not_open` and a refused action of a proposed change: the node loads anew. */
  onReload: () => void;
}) {
  const { api, nodeId, onStop, onOwnRequestSubmitting, onSent, onFocusMessage, onReload } = props;
  const planId = usePlanViewState((s) => s.planId);
  const readOnly = useWindowState((s) => planId !== null && s.readOnlyPlans.has(planId));
  const consentConfirmed = useWindowState((s) => s.consentConfirmed);
  /** The request that waits for the data notice (TechSpec 2.11: the window remembers the action). */
  const [pending, setPending] = useState<HistoryRequest | null>(null);
  // Guards against a second request before the answer to the first (double click).
  const sendingRef = useRef(false);
  const aiRequest = useWindowState((s) => s.aiRequest);
  const running = aiRequestIn(aiRequest, planId, nodeId);
  const unsaved = useWindowState((s) => s.unsavedAnswers.find((answer) => answer.planId === planId && answer.nodeId === nodeId) ?? null);
  const ended = useWindowState((s) => (s.endedAnswer?.planId === planId && s.endedAnswer.nodeId === nodeId ? s.endedAnswer : null));
  const entries = useMemo(
    () => withUnsavedAnswer(shownChatEntries(props.entries, running, ended), unsaved),
    [props.entries, running, ended, unsaved],
  );
  const notSaved = (entry: ChatEntryDto) => unsaved !== null && entry.id === unsaved.messageId;
  const latestAdoptable = entries.findLast((entry) => isAdoptableAnswer(entry, notSaved(entry))) ?? null;
  const proposals = entries.filter((entry) => entry.kind === "ai" && entry.resultChange !== null);
  const asked = entries.filter((entry) => entry.kind === "ai" && entry.questions !== null);
  /** A proposed change and the questions come with the reload after the end of their answer, so they count as growth of their own. */
  const count = entries.length + proposals.length + asked.length;
  /** Length of the live parts of the running answer shown in this window (ChatMessageView). */
  const liveLength = useWindowState((s) => (running !== null && s.liveAnswer?.requestId === running.requestId ? s.liveAnswer.text.length : 0));
  const sectionRef = useRef<HTMLElement>(null);
  /** `atEnd`: the planner has not scrolled up since the end was last in view; `top`: the last known scroll position. */
  const shown = useRef<{ nodeId: string; count: number; liveLength: number; atEnd: boolean; top: number } | null>(null);

  useLayoutEffect(() => {
    const scroller = scrollContainer(sectionRef.current!);
    const previous = shown.current;
    const opened = previous === null || previous.nodeId !== nodeId;
    const grown = !opened && (count > previous.count || liveLength > previous.liveLength);
    const toEnd = opened || (grown && previous.atEnd);
    if (toEnd) scroller.scrollTop = scroller.scrollHeight;
    // Content that grows below without a new message (e.g. "Stop" after `202`) moves the end away, but the planner has
    // not scrolled up: "at the end" stays as it was (issue #262).
    shown.current = { nodeId, count, liveLength, atEnd: toEnd || previous!.atEnd || isAtEnd(scroller), top: scroller.scrollTop };
    // The document scrolls below 1024 px; its scroll events go to the window.
    const target = scroller === document.scrollingElement ? window : scroller;
    // Only scrolling up leaves the end; a scroll event that comes after such growth (scrollTop unchanged) does not.
    const remember = () => {
      const current = shown.current;
      if (current === null) return;
      current.atEnd = isAtEnd(scroller) || (current.atEnd && scroller.scrollTop >= current.top);
      current.top = scroller.scrollTop;
    };
    target.addEventListener("scroll", remember, { passive: true });
    return () => target.removeEventListener("scroll", remember);
  }, [nodeId, entries, liveLength]);

  const send = async (request: HistoryRequest, confirmed = consentConfirmed !== false) => {
    const { path, body } = request;
    // The card stays open until the reload, and a click on it must not send again.
    if (path === "answers" && ["sending", "sent"].includes(sentAnswers.get(body.questionsId) ?? "")) return;
    if (planId === null || sendingRef.current || windowStore.getState().readOnlyPlans.has(planId)) return;
    if (rejectedByRunningRequest(planId, nodeId, "message")) return;
    if (!confirmed) {
      setPending(request);
      return;
    }
    sendingRef.current = true;
    if (path === "answers") sentAnswers.set(body.questionsId, "sending");
    windowStore.setSaveFailure(null);
    onOwnRequestSubmitting(planId, nodeId);
    try {
      const sent = await api.post(`/api/plans/${planId}/nodes/${nodeId}/chat/${path}`, sendChatMessageResponseSchema, body);
      if (path === "answers") {
        sentAnswers.set(body.questionsId, "sent");
        inputStore.set(questionsInputKey(planId, nodeId), "");
      }
      onSent(sent);
      if (path === "answers" && planViewStore.showsNode(planId, nodeId)) onFocusMessage();
    } catch (error) {
      if (path === "answers") {
        const rejected = error instanceof ApiError && error.status < 500;
        if (rejected) sentAnswers.delete(body.questionsId);
        else sentAnswers.set(body.questionsId, "unsure");
      }
      if (isConsentRequired(error)) {
        windowStore.setConsentConfirmed(false);
        setPending(request);
      }
      const code = error instanceof ApiError ? error.body?.error.code : undefined;
      // Answers may be saved although the run could not start; then the card must not stay open.
      if (code === "not_resendable" || code === "questions_not_open" || (code === "save_failed" && path === "answers")) onReload();
      chatRequestFailed(planId, nodeId, error, "message");
    } finally {
      sendingRef.current = false;
    }
  };

  let answers = 0;
  return (
    <section ref={sectionRef} className="node-section" aria-labelledby="chat-heading">
      {/* Name of the section for assistive technology only; the mockup shows no heading (UIP-4-02, REQ-062). */}
      <h2 id="chat-heading" className="visually-hidden">
        {messages["UI-003.chat"]}
      </h2>
      {entries.length === 0 ? (
        <p className="empty-text chat-empty">{messages["UI-003.noMessages"]}</p>
      ) : (
        // Focusable area in the tab order (screen.md UI-003, "Tab-Reihenfolge").
        <div className="chat-log" role="log" aria-live="polite" aria-labelledby="chat-heading" tabIndex={0}>
          {entries.map((entry) => (
            <ChatMessageView
              // The n-th answer stays the n-th: its id comes only with a reload, and a new key would insert the answer
              // anew, so that `aria-live` announces it twice (bug #435).
              key={entry.kind === "ai" ? `answer-${answers++}` : entry.id}
              entry={entry}
              notSaved={notSaved(entry)}
              running={running}
              onStop={onStop}
              onSendAgain={(messageId) => void send({ path: "resend", body: { messageId } })}
              answering={
                planId === null
                  ? undefined
                  : { inputKey: questionsInputKey(planId, nodeId), onSend: (questionsId, answers) => send({ path: "answers", body: { questionsId, answers } }) }
              }
              readOnly={readOnly}
              adoption={planId === null ? undefined : { api, planId, nodeId, latest: entry === latestAdoptable }}
              proposal={planId === null ? undefined : { api, planId, nodeId, latest: entry === proposals.at(-1), onReload }}
            />
          ))}
        </div>
      )}
      {pending !== null && (
        <DataNoticeDialog
          api={api}
          mode="confirm"
          onClose={() => setPending(null)}
          onConfirmed={() => {
            windowStore.setConsentConfirmed(true);
            setPending(null);
            void send(pending, true);
          }}
        />
      )}
    </section>
  );
}

/** The element that scrolls the chat history: the next ancestor with its own scrolling, else the document. */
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
