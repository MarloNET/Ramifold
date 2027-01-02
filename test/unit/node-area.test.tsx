import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ChatEntryDto } from "../../src/shared/api-schemas";
import type { AiRequestInfo } from "../../src/shared/sse-events";
import { referenceMarker } from "../../src/shared/node-references";
import { ChatMessageView, formatChatTime } from "../../src/web/screens/workspace/ChatMessageView";
import { shownChatEntries, withUnsavedAnswer } from "../../src/web/screens/workspace/ChatSection";
import { NodeHeader, nodeMenuDisabledKeys, type NodeHeaderMove } from "../../src/web/screens/workspace/NodeHeader";
import type { ApiClient } from "../../src/web/api/api-client";
import { ResultSection } from "../../src/web/screens/workspace/ResultSection";
import { windowStore } from "../../src/web/state/window-store";
import { messages } from "../../src/web/text/messages";

// Display units of the node area of UI-003 (task #78): NodeHeader, ResultSection, ChatMessageView; the running
// indicator in the chat (task #112).

describe("NodeHeader", () => {
  const noAction = () => undefined;
  const header = (props: { number?: string | null; objective?: string; move?: NodeHeaderMove | null; onDelete?: (() => void) | null; readOnly?: boolean }) =>
    renderToStaticMarkup(
      <NodeHeader
        number={props.number === undefined ? "2.2" : props.number}
        title="Embedding-Modell"
        objective={props.objective ?? "Welches Modell nutzen wir?"}
        onRename={noAction}
        onEditObjective={noAction}
        onAddChild={noAction}
        move={props.move ?? null}
        onDelete={props.onDelete ?? null}
        readOnly={props.readOnly}
      />,
    );

  it("DER-353-01: the h1 with number and title exactly once, the full title as tooltip", () => {
    const html = header({});
    expect(html).toMatch(/<h1 class="node-header__title" title="2\.2 Embedding-Modell"><span class="node-header__number">2\.2 <\/span>Embedding-Modell<\/h1>/);
    expect(html.match(/Embedding-Modell/g)).toHaveLength(2);
  });

  it("the root has no number", () => {
    expect(header({ number: null })).not.toContain("node-header__number");
  });

  it("DER-353-01: below the title the objective with more (aria-expanded false); empty: No objective. without more", () => {
    const html = header({});
    expect(html).toMatch(/<\/h1>[\s\S]*Welches Modell nutzen wir\?[\s\S]*<button[^>]*aria-expanded="false"[^>]*>more<\/button>/);
    const empty = header({ objective: "" });
    expect(empty).toContain("No objective.");
    expect(empty).not.toContain(">more<");
  });

  it("DER-353-01: right of it Add child (text and symbol add-child) and More actions (more-actions, menu button)", () => {
    for (const number of ["2.2", null]) {
      const html = header({ number });
      expect(html).toMatch(/<button[^>]*><svg[^>]*data-icon="add-child"[^>]*>[\s\S]*?<\/svg>Add child<\/button>/);
      expect(html).toMatch(/<button[^>]*aria-label="More actions"[^>]*aria-haspopup="true"|<button[^>]*aria-haspopup="true"[^>]*aria-label="More actions"/);
      expect(html).toMatch(/aria-label="More actions"[^>]*><svg[^>]*data-icon="more-actions"/);
      // The entries are only in the open menu.
      expect(html).not.toContain("Rename");
    }
  });

  it("read-only: Add child is aria-disabled and stays a button", () => {
    expect(header({ readOnly: true })).toMatch(/<button[^>]*aria-disabled="true"[^>]*><svg[^>]*data-icon="add-child"/);
  });
});

describe("nodeMenuDisabledKeys (DER-353-01)", () => {
  const move = (canMoveUp: boolean, canMoveDown: boolean) => ({ canMoveUp, canMoveDown, onMove: () => undefined });

  it("a middle child: nothing disabled", () => {
    expect(nodeMenuDisabledKeys(move(true, true), false)).toEqual([]);
  });

  it("Move up at the first child, Move down at the last child", () => {
    expect(nodeMenuDisabledKeys(move(false, true), false)).toEqual(["move-up"]);
    expect(nodeMenuDisabledKeys(move(true, false), false)).toEqual(["move-down"]);
    expect(nodeMenuDisabledKeys(move(false, false), false)).toEqual(["move-up", "move-down"]);
  });

  it("the root: Move up and Move down", () => {
    expect(nodeMenuDisabledKeys(null, false)).toEqual(["move-up", "move-down"]);
  });

  it("read-only: every entry", () => {
    expect(nodeMenuDisabledKeys(move(true, true), true)).toEqual(["rename", "edit-objective", "move-up", "move-down", "delete"]);
  });
});

const noEdit = () => undefined;
const noRequest = () => Promise.resolve();
const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
const NODE = { id: "01JDQ7Z8M3A6Y2W4X5V7T9R1N2", number: "2", title: "Retrieval" };
/** Props for "Summarize with AI"; rendering never sends a request. */
const summary = { api: {} as ApiClient, planId: PLAN_ID, node: NODE, aiDraft: null, resultLock: "free" as const, hasEdit: false, onEditResult: noRequest, onReviewAiDraft: noRequest, onContinueEditing: noEdit, onDiscarded: noEdit, onDiscardFailed: noEdit, onOpenLargeView: noEdit, onCheckLock: () => Promise.resolve("free" as const), onOwnRequestSubmitting: noEdit };

describe("ResultSection", () => {
  it("has the action Edit result with the symbol pencil in the head of the section, with and without a result", () => {
    for (const result of [null, { versionId: "01JDQ7Z8M3A6Y2W4X5V7T9R1V1", status: "concept" as const, content: "x", savedAt: "2026-11-24T10:00:00.000Z" }]) {
      const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} {...summary} />);
      // An icon button with the accessible name "Edit result" and no visible text (screen.md UI-003 "Edit result", UIP-12-01).
      expect(html).toMatch(/class="node-section__head">[\s\S]*<button[^>]*aria-label="Edit result"[^>]*><svg[^>]*data-icon="edit-result"[^>]*>[\s\S]*?<\/svg><\/button>/);
      // DER-57-01: "Summarize with AI" with the symbol sparkles, in the footer of the result column (TechSpec 2.19).
      expect(html).toMatch(/class="result-section__footer"><button type="button" class="button"><svg[^>]*data-icon="summarize"[^>]*>[\s\S]*Summarize with AI<\/button>/);
    }
  });

  it("without a version: No result yet. with the pill No result yet (status-none)", () => {
    const html = renderToStaticMarkup(<ResultSection result={null} backflow={[]} {...summary} />);
    expect(html).toContain("No result yet.");
    expect(html).toContain('data-kind="open"');
    expect(html).toContain('data-icon="status-none"');
  });

  it.each([
    ["concept", "Concept", "status-concept"],
    ["fixed", "Fixed plan", "status-fixed"],
  ] as const)("with a %s version: its content and the pill %s", (status, word, icon) => {
    const html = renderToStaticMarkup(
      <ResultSection result={{ versionId: "01JDQ7Z8M3A6Y2W4X5V7T9R1V1", status, content: "Hybride Suche", savedAt: "2026-11-24T10:00:00.000Z" }} backflow={[]} {...summary} />,
    );
    expect(html).toContain(`>${word}</span>`);
    expect(html).toContain(`data-icon="${icon}"`);
    expect(html).toContain("Hybride Suche");
    expect(html).not.toContain("No result yet.");
  });
});

describe("ResultSection with the result lock (TechSpec 2.5, REQ-071)", () => {
  const result = { versionId: "01JDQ7Z8M3A6Y2W4X5V7T9R1V1", status: "concept" as const, content: "## Embedding", savedAt: "2026-11-24T10:00:00.000Z" };

  it("DER-62-01: other_window shows MSG-011 with Check again, the lock note, and Edit result and Summarize with AI aria-disabled and described by the note", () => {
    const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} {...summary} resultLock="other_window" />);
    expect(html).toContain(messages["MSG-011"]);
    expect(html).toContain("Check again");
    const note = /<span class="result-lock-note" id="([^"]+)"><svg[^>]*data-icon="locked"[^>]*>[\s\S]*?being edited in another window<\/span>/.exec(html);
    expect(note).not.toBeNull();
    const editResult = /<button[^>]*aria-label="Edit result"[^>]*>/.exec(html)![0];
    expect(editResult).toContain('aria-disabled="true"');
    expect(editResult).toContain(`aria-describedby="${note![1]}"`);
    expect(html).toMatch(new RegExp(`<button type="button" class="button"[^>]*aria-disabled="true" aria-describedby="${note![1]}">[\\s\\S]*?Summarize with AI</button>`));
    // The saved result stays readable; the MSG-011 banner comes before the head of the section.
    expect(html).toContain("Embedding");
    expect(html.indexOf(messages["MSG-011"])).toBeLessThan(html.indexOf('id="result-heading"'));
  });

  it.each(["free", "mine"] as const)("%s shows no MSG-011, no lock note, and both actions are active", (resultLock) => {
    const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} {...summary} resultLock={resultLock} />);
    expect(html).not.toContain(messages["MSG-011"]);
    expect(html).not.toContain("being edited in another window");
    expect(html).not.toContain("aria-disabled");
  });

  const aiDraft = { draftId: "01JDQ7Z8M3A6Y2W4X5V7T9R1D1", content: "## Draft", createdAt: "2026-11-24T11:00:00.000Z" };

  it.each([
    ["free", true],
    ["mine", true],
    ["other_window", false],
  ] as const)("FIND-251-03: with an AI draft and %s the notice with Review AI draft shows: %s (TechSpec 2.5: only while free)", (resultLock, shown) => {
    // UI-003 shows only without an edit of this window, and saving or discarding released its lock (DER-62-05): a mine
    // from a node detail loaded during the edit is from before the release and counts as free.
    const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} {...summary} aiDraft={aiDraft} resultLock={resultLock} />);
    expect(html.includes(messages["UI-003.aiDraftNotice"])).toBe(shown);
    expect(html.includes(messages["UI-003.reviewAiDraft"])).toBe(shown);
  });

  it("DER-355-03: with an edit of this window the notice You have unsaved changes to this result. with Continue editing stands instead of the AI draft notice", () => {
    const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} {...summary} aiDraft={aiDraft} resultLock="mine" hasEdit />);
    expect(html).toContain("You have unsaved changes to this result.");
    expect(html).toContain(">Continue editing</button>");
    expect(html).not.toContain(messages["UI-003.reviewAiDraft"]);
    // Below it stays the saved result.
    expect(html).toContain("Embedding");
  });

  it("DER-350-03: the notice Draft in this window is the banner draft (file-pen, role status) with Continue editing and Discard draft", () => {
    const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} {...summary} hasEdit />);
    expect(html).toMatch(/<div class="banner" data-variant="draft" role="status"><svg[^>]*data-icon="draft"/);
    expect(html).toMatch(/Continue editing<\/button><button type="button" class="button button--danger-text"><svg[^>]*data-icon="discard"[\s\S]*Discard draft<\/button>/);
    // Without an edit neither the draft banner nor Discard draft.
    const without = renderToStaticMarkup(<ResultSection result={result} backflow={[]} {...summary} aiDraft={aiDraft} />);
    expect(without).not.toContain('data-variant="draft"');
    expect(without).not.toContain("Discard draft");
  });

  it.each(["free", "mine", "other_window", "summary_running"] as const)("DER-355-02: Open result in large view (open-large) is active with the lock %s", (resultLock) => {
    const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} {...summary} resultLock={resultLock} />);
    const button = /<button[^>]*aria-label="Open result in large view"[^>]*><svg[^>]*data-icon="open-large"/.exec(html);
    expect(button).not.toBeNull();
    expect(button![0]).not.toContain("aria-disabled");
  });

  const running = { requestId: "01JDQ7Z8M3A6Y2W4X5V7T9R1Q1", planId: PLAN_ID, nodeId: NODE.id, nodeNumber: "2", nodeTitle: "Retrieval", kind: "summarize" as const };

  it("DER-62-04: summary_running while the summary runs disables Edit result and Summarize with AI without MSG-011", () => {
    windowStore.aiRequestStarted(running);
    try {
      const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} {...summary} resultLock="summary_running" />);
      expect(html).not.toContain(messages["MSG-011"]);
      expect(html.match(/aria-disabled="true"/g)).toHaveLength(2);
      expect(/<button[^>]*aria-label="Edit result"[^>]*>/.exec(html)![0]).toContain('aria-disabled="true"');
      expect(html).toMatch(/aria-disabled="true">[\s\S]*?Summarize with AI<\/button>/);
    } finally {
      windowStore.aiRequestFinished({ requestId: running.requestId, planId: PLAN_ID, nodeId: NODE.id, kind: "summarize", outcome: "failed", cause: "network", saved: false, reason: null });
    }
  });

  it("FIND-251-01: summary_running from the node detail no longer disables the actions once no summary of the node runs (TechSpec 2.10 Ende)", () => {
    const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} {...summary} resultLock="summary_running" />);
    expect(html).not.toContain("aria-disabled");
    expect(html).not.toContain("AI request running");
    expect(html).not.toContain(messages["MSG-011"]);
  });
});

describe("ResultSection with a backflow note (REQ-046, DER-33-01)", () => {
  const result = { versionId: "01JDQ7Z8M3A6Y2W4X5V7T9R1V1", status: "concept" as const, content: "x", savedAt: "2026-11-24T10:00:00.000Z" };
  const embedding = { nodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R8A4", number: "2.2", title: "Embedding-Modell" };
  const chunking = { nodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R8A3", number: "2.1", title: "Chunking" };

  it("one child: an info banner (role status, symbol info) with the singular text before the head of the section", () => {
    const html = renderToStaticMarkup(<ResultSection result={result} backflow={[embedding]} {...summary} />);
    expect(html).toMatch(
      /<div class="banner" data-variant="info" role="status"><svg[^>]*data-icon="info"[\s\S]*Child 2\.2 Embedding-Modell was fixed after this result was last saved\.<\/div><\/div><div class="node-section__head">/,
    );
  });

  it("several children: the plural text with the children in the given order", () => {
    const html = renderToStaticMarkup(<ResultSection result={result} backflow={[chunking, embedding]} {...summary} />);
    expect(html).toContain("Children 2.1 Chunking, 2.2 Embedding-Modell were fixed after this result was last saved.");
  });

  it("an empty note: no banner", () => {
    const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} {...summary} />);
    expect(html).not.toContain("banner");
  });
});

describe("ResultSection with Markdown", () => {
  it("shows the content as Markdown (AC-REQ-048-02)", () => {
    const html = renderToStaticMarkup(
      <ResultSection result={{ versionId: "01JDQ7Z8M3A6Y2W4X5V7T9R1V1", status: "concept", content: "## Wahl\n\n| A | B |\n|---|---|\n| 1 | 2 |", savedAt: "2026-11-24T10:00:00.000Z" }} backflow={[]} {...summary} />,
    );
    expect(html).toContain('<div class="result-content" tabindex="-1"><div class="markdown"><h2>Wahl</h2>');
    expect(html).toContain("<td>1</td>");
    expect(html).not.toContain("|---|");
  });
});

describe("ChatMessageView", () => {
  it("shows the cause beside the aborted mark of a stopped AI answer", () => {
    const html = renderToStaticMarkup(
      <ChatMessageView entry={{ kind: "ai", id: "01JDQ7Z8M3A6Y2W4X5V7T9R1M2", replyTo: "01JDQ7Z8M3A6Y2W4X5V7T9R1M1", text: "Partial answer", at: null, status: "aborted", cause: "aborted_by_planner", sessionRebuilt: false, derived: false, resendable: false, resultChange: null, questions: null }} />,
    );
    expect(html).toMatch(/data-kind="aborted"[^>]*>.*aborted.*You stopped the request\.<\/span>/);
  });

  it("formats the time in local time like Nov 24, 10:42", () => {
    expect(formatChatTime(new Date(2026, 10, 24, 10, 42).toISOString())).toBe("Nov 24, 10:42");
  });

  it.each([
    ["with its title", "Hosting", "Siehe #1 Hosting · deleted?"],
    ["without a stored title", null, "Siehe #1 · deleted?"],
    ["with Markdown and HTML in the title, literally", "**x** <b>y</b>", "Siehe #1 **x** &lt;b&gt;y&lt;/b&gt; · deleted?"],
  ])("a deleted node is text with number and mark, without a link: %s (#537)", (_name, title, text) => {
    const nodeId = "01JDQ7Z8M3A6Y2W4X5V7T9R1N1";
    const html = renderToStaticMarkup(
      <ChatMessageView
        entry={{ ...question, text: `Siehe ${referenceMarker("1", nodeId)}?`, references: [nodeId], outdatedReferences: [{ nodeId, state: "deleted", title }] }}
      />,
    );
    expect(html.replace(/<[^>]*>/g, "")).toContain(text);
    expect(html).not.toMatch(/<a[ >]|role="link"|data-icon/);
  });

  it("a planner message: sender You without symbol, time and text", () => {
    const at = new Date(2026, 10, 24, 10, 42).toISOString();
    const html = renderToStaticMarkup(
      <ChatMessageView entry={{ kind: "planner", id: "01JDQ7Z8M3A6Y2W4X5V7T9R1M1", text: "Welche?", at, status: "sent", cause: null, resendable: false, references: [], outdatedReferences: [], answersTo: null }} />,
    );
    expect(html).toContain('data-sender="you"');
    expect(html).toContain(">You<");
    expect(html).not.toContain("data-icon");
    expect(html).toContain(`<time dateTime="${at}">Nov 24, 10:42</time>`);
    expect(html).toContain("Welche?");
  });

  it("DER-48-01: an answer of a rebuilt session has the system line MSG-008 directly before it, without symbol; other answers have none", () => {
    const answer = (sessionRebuilt: boolean) =>
      renderToStaticMarkup(
        <ChatMessageView
          entry={{ kind: "ai", id: "01JDQ7Z8M3A6Y2W4X5V7T9R1M2", replyTo: "01JDQ7Z8M3A6Y2W4X5V7T9R1M1", text: "Antwort", at: null, status: "complete", cause: null, sessionRebuilt, derived: false, resendable: false, resultChange: null, questions: null }}
        />,
      );
    const html = answer(true);
    expect(html.startsWith('<p class="chat-system-line">Session was rebuilt from the saved chat history.</p><div class="chat-message" data-sender="ai">')).toBe(true);
    expect(html.match(/data-icon="([^"]+)"/g)).toEqual(['data-icon="ai-sender"']);
    expect(answer(false)).not.toContain("chat-system-line");
  });

  it("shows the text as Markdown (AC-REQ-048-01)", () => {
    const html = renderToStaticMarkup(
      <ChatMessageView
        entry={{ kind: "ai", id: "01JDQ7Z8M3A6Y2W4X5V7T9R1M2", replyTo: "01JDQ7Z8M3A6Y2W4X5V7T9R1M1", text: "**Hybrid** search", at: null, status: "complete", cause: null, sessionRebuilt: false, derived: false, resendable: false, resultChange: null, questions: null }}
      />,
    );
    expect(html).toContain('<div class="markdown"><p><strong>Hybrid</strong> search</p></div>');
  });

  it("an AI message: bot symbol with AI; a derived answer without time and text", () => {
    const html = renderToStaticMarkup(
      <ChatMessageView
        entry={{
          kind: "ai",
          id: null,
          replyTo: "01JDQ7Z8M3A6Y2W4X5V7T9R1M1",
          text: "",
          at: null,
          status: "incomplete",
          cause: "instance_stopped",
          sessionRebuilt: false,
          derived: true,
          resendable: true,
          resultChange: null,
          questions: null,
        }}
      />,
    );
    expect(html).toContain('data-icon="ai-sender"');
    expect(html).toContain("AI");
    expect(html).not.toContain("<time");
    expect(html).not.toContain('class="markdown"');
  });
});

describe("ChatMessageView incomplete and Send again (task #116, DER-47-01, DER-47-02)", () => {
  const ANSWER = "01JDQ7Z8M3A6Y2W4X5V7T9R1M2";
  const incomplete = (text: string, resendable: boolean): Extract<ChatEntryDto, { kind: "ai" }> => ({
    kind: "ai",
    id: ANSWER,
    replyTo: "01JDQ7Z8M3A6Y2W4X5V7T9R1M1",
    text,
    at: null,
    status: "incomplete",
    cause: "network",
    sessionRebuilt: false,
    derived: false,
    resendable,
    resultChange: null,
    questions: null,
  });

  it("DER-47-01: the delivered parts stay, below them the mark incomplete with circle-x and the short text of the cause", () => {
    const html = renderToStaticMarkup(<ChatMessageView entry={incomplete("Teil 1", false)} />);
    expect(html).toMatch(
      /<div class="markdown"><p>Teil 1<\/p><\/div><p class="chat-message__mark"><span class="status-badge" data-kind="incomplete"><svg[^>]*data-icon="error"[^>]*>.*<\/svg>incomplete – There is no connection to the AI provider\.<\/span><\/p>/,
    );
  });

  it("DER-47-01: an incomplete answer without text has no text body, only the mark", () => {
    const html = renderToStaticMarkup(<ChatMessageView entry={{ ...incomplete("", false), cause: "usage_limit" }} />);
    expect(html).not.toContain('class="markdown"');
    expect(html).toContain("incomplete – The usage limit of the AI provider was reached.");
  });

  it("DER-47-03: an answer cut off by a hard stop names instance_stopped", () => {
    const html = renderToStaticMarkup(<ChatMessageView entry={{ ...incomplete("halb", false), cause: "instance_stopped" }} />);
    expect(html).toContain("incomplete – Ramifold was stopped during the request.");
  });

  it("DER-47-02: Send again (symbol send-again) only at a resendable entry (the click is covered by the E2E test)", () => {
    const onSendAgain = () => undefined;
    const resendable = renderToStaticMarkup(<ChatMessageView entry={incomplete("Teil", true)} onSendAgain={onSendAgain} />);
    expect(resendable).toMatch(/<div class="chat-message__actions"><button type="button" class="button button--text"><svg[^>]*data-icon="send-again"[^>]*>.*<\/svg>Send again<\/button><\/div>/);
    expect(renderToStaticMarkup(<ChatMessageView entry={incomplete("Teil", false)} onSendAgain={onSendAgain} />)).not.toContain("Send again");
  });

  it("a complete or aborted answer has no incomplete mark", () => {
    for (const status of ["complete", "aborted"] as const) {
      const html = renderToStaticMarkup(<ChatMessageView entry={{ ...incomplete("Text", false), status, cause: status === "aborted" ? "aborted_by_planner" : null }} />);
      expect(html).not.toContain("incomplete");
    }
  });
});

const QUESTION_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R1M1";
const ANSWER_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R1M3";
const running: AiRequestInfo = {
  requestId: "01JDQ7Z8M3A6Y2W4X5V7T9RQ01",
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RWP1",
  nodeId: "01JDQ7Z8M3A6Y2W4X5V7T9RWA4",
  nodeNumber: "2.2",
  nodeTitle: "Embedding-Modell",
  kind: "chat",
};
const question: Extract<ChatEntryDto, { kind: "planner" }> = { kind: "planner", id: QUESTION_ID, text: "Welche?", at: "2026-11-24T09:42:00.000Z", status: "sent", cause: null, resendable: false, references: [], outdatedReferences: [], answersTo: null };
const runningAnswer = (text = ""): ChatEntryDto => ({
  kind: "ai",
  id: null,
  replyTo: QUESTION_ID,
  text,
  at: null,
  status: "running",
  cause: null,
  sessionRebuilt: false,
  derived: true,
  resendable: false,
  resultChange: null,
  questions: null,
});

describe("ChatMessageView running (DER-44-01)", () => {
  it("the running AI message holds the symbol loader-circle and AI request running in <Nr> <Titel> as status", () => {
    const html = renderToStaticMarkup(<ChatMessageView entry={runningAnswer()} running={running} />);
    expect(html).toContain('data-sender="ai"');
    expect(html).toMatch(/<div class="chat-message__running"><p role="status"><svg[^>]*data-icon="ai-running"[^>]*>.*<\/svg>AI request running in 2\.2 Embedding-Modell<\/p><\/div>/);
    expect(html).not.toContain('class="markdown"');
  });

  it("the root has no number in the text", () => {
    const html = renderToStaticMarkup(<ChatMessageView entry={runningAnswer()} running={{ ...running, nodeNumber: null, nodeTitle: "Eigenes produktives RAG" }} />);
    expect(html).toContain("AI request running in Eigenes produktives RAG<");
  });

  it("AC-REQ-020-01: the live parts of the request stand above the running indicator (requesting window)", () => {
    const live = { ...running, requestId: "01JDQ7Z8M3A6Y2W4X5V7T9RQ02" };
    windowStore.aiChunk({ requestId: live.requestId, messageId: "01JDQ7Z8M3A6Y2W4X5V7T9R1M2", seq: 1, text: "Erster ", saved: true });
    windowStore.aiChunk({ requestId: live.requestId, messageId: "01JDQ7Z8M3A6Y2W4X5V7T9R1M2", seq: 2, text: "Teil", saved: true });
    const html = renderToStaticMarkup(<ChatMessageView entry={runningAnswer()} running={live} />);
    expect(html).toMatch(/<div class="markdown"><p>Erster Teil<\/p><\/div><div class="chat-message__running"/);
    windowStore.aiRequestFinished({ requestId: live.requestId, planId: live.planId, nodeId: live.nodeId, kind: "chat", outcome: "complete", cause: null, saved: true, reason: null });
  });

  it("CC-07: without live parts of the request the running answer shows no text, also if the entry has some", () => {
    const html = renderToStaticMarkup(<ChatMessageView entry={runningAnswer("Teiltext")} running={running} />);
    expect(html).not.toContain('class="markdown"');
    expect(html).toContain("chat-message__running");
  });

  it("no indicator without a running request", () => {
    const html = renderToStaticMarkup(<ChatMessageView entry={question} />);
    expect(html).not.toContain("chat-message__running");
  });
});

describe("shownChatEntries", () => {
  it("while the request runs in the node, the running answer of the chat stays at its place (requesting window)", () => {
    const entries = [question, runningAnswer()];
    expect(shownChatEntries(entries, running)).toEqual(entries);
  });

  it("DER-44-03: a chat loaded before the start gets the running answer at the end, without text (other window)", () => {
    const shown = shownChatEntries([question], running);
    expect(shown).toHaveLength(2);
    expect(shown[1]).toMatchObject({ kind: "ai", status: "running", text: "" });
  });

  it("DER-44-03: after the end the running answer is gone and the chat keeps its old state", () => {
    expect(shownChatEntries([question, runningAnswer()], null)).toEqual([question]);
    expect(shownChatEntries([], null)).toEqual([]);
  });

  it("a suggestion or summary request shows no running answer in the chat", () => {
    expect(shownChatEntries([question], { ...running, kind: "suggest" })).toEqual([question]);
  });

  it("bug #388: after the own end the answer keeps the text shown so far until the reload, without running indicator", () => {
    const ended = { planId: running.planId, nodeId: running.nodeId, messageId: ANSWER_ID, text: "Erster Teil" };
    const shown = shownChatEntries([question, runningAnswer()], null, ended);
    expect(shown).toEqual([question, { ...runningAnswer(), text: "Erster Teil" }]);
    const html = renderToStaticMarkup(<ChatMessageView entry={shown[1]!} />);
    expect(html).toContain("Erster Teil");
    expect(html).not.toContain("chat-message__running");
    // The reloaded chat has the saved answer: nothing to keep, no second entry.
    const saved: ChatEntryDto = { ...(runningAnswer("Erster Teil") as Extract<ChatEntryDto, { kind: "ai" }>), id: ANSWER_ID, derived: false, status: "complete" };
    expect(shownChatEntries([question, saved], null, ended)).toEqual([question, saved]);
    // Bug #435: ended before a reload delivered the running answer: it comes at the end; without any part nothing does.
    expect(shownChatEntries([question], null, ended)).toEqual([question, { ...runningAnswer("Erster Teil"), replyTo: "" }]);
    expect(shownChatEntries([question], null, { ...ended, messageId: null, text: "" })).toEqual([question]);
  });
});

describe("ResultSection while an AI request runs (DER-57-01, TechSpec 2.10)", () => {
  const info = (nodeId: string, kind: "chat" | "summarize") => ({ requestId: "01JDQ7Z8M3A6Y2W4X5V7T9R1Q1", planId: PLAN_ID, nodeId, nodeNumber: "2", nodeTitle: "Retrieval", kind });
  const render = () => renderToStaticMarkup(<ResultSection result={null} backflow={[]} {...summary} />);
  const button = (html: string, name: string) =>
    (new RegExp(`<button[^>]*aria-label="${name}"[^>]*>`).exec(html) ?? new RegExp(`<button[^>]*>(?:(?!</button>)[\\s\\S])*${name}</button>`).exec(html))?.[0] ?? "";

  it("no request: both actions enabled, no running indicator", () => {
    const html = render();
    expect(button(html, "Edit result")).not.toContain("aria-disabled");
    expect(button(html, "Summarize with AI")).not.toContain("aria-disabled");
    expect(html).not.toContain("AI request running");
  });

  it("a summary of this node: Edit result and Summarize with AI aria-disabled, running indicator with loader-circle", () => {
    windowStore.aiRequestStarted(info(NODE.id, "summarize"));
    try {
      const html = render();
      expect(button(html, "Edit result")).toContain('aria-disabled="true"');
      expect(button(html, "Summarize with AI")).toContain('aria-disabled="true"');
      expect(html).toMatch(/<p class="ai-running-indicator" role="status"><svg[^>]*data-icon="ai-running"[^>]*>[\s\S]*AI request running in 2 Retrieval<\/p>/);
    } finally {
      windowStore.aiRequestFinished({ requestId: "01JDQ7Z8M3A6Y2W4X5V7T9R1Q1", planId: PLAN_ID, nodeId: NODE.id, kind: "summarize", outcome: "complete", cause: null, saved: true, reason: null });
    }
  });

  it("another request (chat elsewhere): only Summarize with AI is aria-disabled, no running indicator here", () => {
    windowStore.aiRequestStarted(info("01JDQ7Z8M3A6Y2W4X5V7T9R1N4", "chat"));
    try {
      const html = render();
      expect(button(html, "Edit result")).not.toContain("aria-disabled");
      expect(button(html, "Summarize with AI")).toContain('aria-disabled="true"');
      expect(html).not.toContain("AI request running");
    } finally {
      windowStore.aiRequestFinished({ requestId: "01JDQ7Z8M3A6Y2W4X5V7T9R1Q1", planId: PLAN_ID, nodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R1N4", kind: "chat", outcome: "complete", cause: null, saved: true, reason: null });
    }
  });
});

describe("ResultSection after a failed summary (DER-57-03, TechSpec 2.10 UI-003.error)", () => {
  const result = { versionId: "01JDQ7Z8M3A6Y2W4X5V7T9R1V1", status: "concept" as const, content: "A", savedAt: "2026-11-24T10:00:00.000Z" };

  it("shows MSG-016 as an error banner above the head; the saved result stays shown", () => {
    const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} {...summary} summaryFailure="provider_error" />);
    expect(html).toMatch(
      /^<section[^>]*><div class="banner" data-variant="error" role="alert"><svg[^>]*data-icon="error"[\s\S]*The AI request failed\. Cause: The AI provider reported an error\. Your draft and the saved result are unchanged\. Try again\.<\/div><\/div><div class="node-section__head">/,
    );
    expect(html).toContain("<p>A</p>");
    expect(html).not.toContain("Send again");
  });

  it("without a failure or after Stop no banner", () => {
    for (const summaryFailure of [null, "aborted_by_planner" as const]) {
      const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} {...summary} summaryFailure={summaryFailure} />);
      expect(html).not.toContain('role="alert"');
    }
  });
});

// MSG-012 (TechSpec 2.7, 2.12; task #142): the mark "not saved" with circle-x at an answer not saved because of a change
// from outside.
/** A running answer typed as AI entry, so that spreads keep its fields. */
const aiAnswer = (text = "") => runningAnswer(text) as Extract<ChatEntryDto, { kind: "ai" }>;

describe("ChatMessageView not saved (DER-64-02, MSG-012)", () => {
  const notSavedMark = /<p class="chat-message__mark"><span class="status-badge" data-kind="not_saved"><svg[^>]*data-icon="error"[^>]*>.*?<\/svg>not saved – The project was changed outside Ramifold\.<\/span><\/p>/;

  it("an answer ended with external_change shows its text and the mark not saved with the cause, no Send again", () => {
    const entry = { ...aiAnswer("Lokal nutzbar sind"), status: "complete" as const, resendable: false };
    const html = renderToStaticMarkup(<ChatMessageView entry={entry} notSaved onSendAgain={() => undefined} />);
    expect(html).toContain("<p>Lokal nutzbar sind</p>");
    expect(html).toMatch(notSavedMark);
    expect(html).not.toContain("Send again");
  });

  it("while running, live parts with saved: false show the mark not saved below the text", () => {
    const live = { ...running, requestId: "01JDQ7Z8M3A6Y2W4X5V7T9RQ03" };
    windowStore.aiChunk({ requestId: live.requestId, messageId: "01JDQ7Z8M3A6Y2W4X5V7T9R1M3", seq: 1, text: "Erster ", saved: true });
    expect(renderToStaticMarkup(<ChatMessageView entry={aiAnswer()} running={live} />)).not.toContain('data-kind="not_saved"');
    windowStore.aiChunk({ requestId: live.requestId, messageId: "01JDQ7Z8M3A6Y2W4X5V7T9R1M3", seq: 2, text: "Teil", saved: false });
    const html = renderToStaticMarkup(<ChatMessageView entry={aiAnswer()} running={live} />);
    expect(html).toMatch(/<p>Erster Teil<\/p><\/div><p class="chat-message__mark"><span class="status-badge" data-kind="not_saved"><svg[^>]*data-icon="error"[^>]*>.*?<\/svg>not saved<\/span><\/p><div class="chat-message__running"/);
    windowStore.aiRequestFinished({ requestId: live.requestId, planId: live.planId, nodeId: live.nodeId, kind: "chat", outcome: "complete", cause: null, saved: false, reason: null });
  });

  it("a saved answer has no mark not saved", () => {
    const entry = { ...aiAnswer("Text"), status: "complete" as const };
    expect(renderToStaticMarkup(<ChatMessageView entry={entry} />)).not.toContain("not_saved");
  });
});

describe("withUnsavedAnswer (task #142)", () => {
  const unsaved = { planId: PLAN_ID, nodeId: NODE.id, messageId: "01JDQ7Z8M3A6Y2W4X5V7T9R1M4", text: "Teil 1 Teil 2" };

  it("without an unsaved answer the entries stay", () => {
    const entries = [question];
    expect(withUnsavedAnswer(entries, null)).toBe(entries);
  });

  it("nothing of the answer was saved: it comes after the chat with its live text, not resendable", () => {
    expect(withUnsavedAnswer([question], unsaved)).toEqual([
      question,
      expect.objectContaining({ kind: "ai", id: unsaved.messageId, text: "Teil 1 Teil 2", status: "complete", cause: null, resendable: false }),
    ]);
  });

  it("nothing of the answer was saved and the chat ends with the derived answer without id (incomplete): it is replaced", () => {
    const derived = { ...aiAnswer(), id: null, replyTo: question.id, status: "incomplete" as const, cause: "instance_stopped" as const, resendable: true };
    expect(withUnsavedAnswer([question, derived], unsaved)).toEqual([
      question,
      { ...derived, id: unsaved.messageId, text: "Teil 1 Teil 2", status: "complete", cause: null, resendable: false },
    ]);
  });

  it("a saved part of the answer (loaded as incomplete) is replaced in place by the whole live text", () => {
    const savedPart = { ...aiAnswer("Teil 1 "), id: unsaved.messageId, replyTo: question.id, at: "2026-11-24T10:42:00.000Z", status: "incomplete" as const, cause: "instance_stopped" as const, resendable: true, derived: false };
    const later = { ...question, id: "01JDQ7Z8M3A6Y2W4X5V7T9R1M5" };
    expect(withUnsavedAnswer([question, savedPart, later], unsaved)).toEqual([
      question,
      { ...savedPart, text: "Teil 1 Teil 2", status: "complete", cause: null, resendable: false },
      later,
    ]);
  });
});
