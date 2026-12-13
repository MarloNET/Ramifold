import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ChatEntryDto } from "../../src/shared/api-schemas";
import type { AiRequestInfo } from "../../src/shared/sse-events";
import { ChatMessageView, formatChatTime } from "../../src/web/screens/workspace/ChatMessageView";
import { shownChatEntries, withUnsavedAnswer } from "../../src/web/screens/workspace/ChatSection";
import { NodeHeader } from "../../src/web/screens/workspace/NodeHeader";
import type { ApiClient } from "../../src/web/api/api-client";
import { ResultSection } from "../../src/web/screens/workspace/ResultSection";
import { windowStore } from "../../src/web/state/window-store";
import { messages } from "../../src/web/text/messages";

// Display units of the node area of UI-003 (task #78): NodeHeader, ResultSection, ChatMessageView; the running
// indicator in the chat (task #112).

describe("NodeHeader", () => {
  const noAction = () => undefined;

  it("is the h1 with number and title", () => {
    const html = renderToStaticMarkup(<NodeHeader number="2.2" title="Embedding-Modell" onRename={noAction} onEditObjective={noAction} onAddChild={noAction} move={null} onDelete={null} />);
    expect(html).toMatch(/^<header[^>]*><h1[^>]*><span class="node-header__number">2\.2 <\/span>Embedding-Modell<\/h1>/);
  });

  it("the root has no number", () => {
    const html = renderToStaticMarkup(<NodeHeader number={null} title="Eigenes produktives RAG" onRename={noAction} onEditObjective={noAction} onAddChild={noAction} move={null} onDelete={null} />);
    expect(html).not.toContain("node-header__number");
  });

  it("has the icon button Add child (symbol add-child, name Add child), also at the root (TechSpec 2.16)", () => {
    for (const number of ["2.2", null]) {
      const html = renderToStaticMarkup(<NodeHeader number={number} title="T" onRename={noAction} onEditObjective={noAction} onAddChild={noAction} move={null} onDelete={null} />);
      expect(html).toMatch(/<button[^>]*aria-label="Add child"[^>]*><svg[^>]*data-icon="add-child"/);
    }
  });

  it("DER-27-01: Move up and Move down after Add child for a node other than the root; the root has neither", () => {
    const move = { canMoveUp: true, canMoveDown: true, onMove: noAction };
    const html = renderToStaticMarkup(<NodeHeader number="2.2" title="T" onRename={noAction} onEditObjective={noAction} onAddChild={noAction} move={move} onDelete={null} />);
    expect(html).toMatch(/aria-label="Add child".*aria-label="Move up"[^>]*><svg[^>]*data-icon="move-up".*aria-label="Move down"[^>]*><svg[^>]*data-icon="move-down"/s);
    expect(html).not.toContain("aria-disabled");
    const root = renderToStaticMarkup(<NodeHeader number={null} title="T" onRename={noAction} onEditObjective={noAction} onAddChild={noAction} move={null} onDelete={null} />);
    expect(root).not.toContain("Move up");
    expect(root).not.toContain("Move down");
  });

  it("DER-27-01: Move up is aria-disabled at the first child, Move down at the last; both stay buttons (focusable)", () => {
    const first = renderToStaticMarkup(
      <NodeHeader number="2.1" title="T" onRename={noAction} onEditObjective={noAction} onAddChild={noAction} move={{ canMoveUp: false, canMoveDown: true, onMove: noAction }} onDelete={null} />,
    );
    expect(first).toMatch(/<button[^>]*aria-label="Move up"[^>]*aria-disabled="true"|<button[^>]*aria-disabled="true"[^>]*aria-label="Move up"/);
    expect(first).not.toMatch(/<button[^>]*aria-disabled="true"[^>]*aria-label="Move down"|<button[^>]*aria-label="Move down"[^>]*aria-disabled="true"/);
    expect(first).not.toMatch(/\sdisabled(=|\s|>)/);
    const last = renderToStaticMarkup(
      <NodeHeader number="2.3" title="T" onRename={noAction} onEditObjective={noAction} onAddChild={noAction} move={{ canMoveUp: true, canMoveDown: false, onMove: noAction }} onDelete={null} />,
    );
    expect(last).toMatch(/<button[^>]*aria-label="Move down"[^>]*aria-disabled="true"|<button[^>]*aria-disabled="true"[^>]*aria-label="Move down"/);
  });

  it("has the icon button Rename (symbol rename, name Rename) before Add child, also at the root (TechSpec 2.16)", () => {
    for (const number of ["2.2", null]) {
      const html = renderToStaticMarkup(<NodeHeader number={number} title="T" onRename={noAction} onEditObjective={noAction} onAddChild={noAction} move={null} onDelete={null} />);
      expect(html).toMatch(/<button[^>]*aria-label="Rename"[^>]*><svg[^>]*data-icon="rename"[\s\S]*aria-label="Add child"/);
    }
  });

  it("has the icon button Edit objective (symbol edit-objective, name Edit objective) between Rename and Add child (TechSpec 2.16)", () => {
    for (const number of ["2.2", null]) {
      const html = renderToStaticMarkup(<NodeHeader number={number} title="T" onRename={noAction} onEditObjective={noAction} onAddChild={noAction} move={null} onDelete={null} />);
      expect(html).toMatch(
        /aria-label="Rename"[\s\S]*<button[^>]*aria-label="Edit objective"[^>]*><svg[^>]*data-icon="edit-objective"[\s\S]*aria-label="Add child"/,
      );
    }
  });

  it("DER-28-03, AC-REQ-015-04: Delete as a text button with symbol delete after the icon row; the root has none", () => {
    const html = renderToStaticMarkup(
      <NodeHeader number="2.2" title="T" onRename={noAction} onEditObjective={noAction} onAddChild={noAction} move={null} onDelete={noAction} />,
    );
    expect(html).toMatch(/aria-label="Add child"[\s\S]*<button[^>]*class="button button--danger-text"[^>]*><svg[^>]*data-icon="delete"[^>]*>(<[^>]*>)*<\/svg>Delete<\/button>/);
    const root = renderToStaticMarkup(
      <NodeHeader number={null} title="T" onRename={noAction} onEditObjective={noAction} onAddChild={noAction} move={null} onDelete={null} />,
    );
    expect(root).not.toContain("Delete");
    expect(root).not.toContain('data-icon="delete"');
  });
});

const noEdit = () => undefined;
const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
const NODE = { id: "01JDQ7Z8M3A6Y2W4X5V7T9R1N2", number: "2", title: "Retrieval" };
/** Props for "Summarize with AI"; rendering never sends a request. */
const summary = { api: {} as ApiClient, planId: PLAN_ID, node: NODE, aiDraft: null, resultLock: "free" as const, onReviewAiDraft: noEdit, onSummaryRequested: noEdit };

describe("ResultSection", () => {
  it("has the action Edit result with the symbol pencil in the head of the section, with and without a result", () => {
    for (const result of [null, { versionId: "01JDQ7Z8M3A6Y2W4X5V7T9R1V1", status: "concept" as const, content: "x", savedAt: "2026-11-24T10:00:00.000Z" }]) {
      const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} onEditResult={noEdit} {...summary} />);
      expect(html).toMatch(/class="node-section__head">[\s\S]*<button type="button" class="button"><svg[^>]*data-icon="edit-result"[\s\S]*Edit result<\/button>/);
      // DER-57-01: "Summarize with AI" with the symbol sparkles after "Edit result".
      expect(html).toMatch(/Edit result<\/button><button type="button" class="button"><svg[^>]*data-icon="summarize"[^>]*>[\s\S]*Summarize with AI<\/button>/);
    }
  });

  it("without a version: No result yet. with the pill No result yet (status-none)", () => {
    const html = renderToStaticMarkup(<ResultSection result={null} backflow={[]} onEditResult={noEdit} {...summary} />);
    expect(html).toContain("No result yet.");
    expect(html).toContain('data-kind="open"');
    expect(html).toContain('data-icon="status-none"');
  });

  it.each([
    ["concept", "Concept", "status-concept"],
    ["fixed", "Fixed plan", "status-fixed"],
  ] as const)("with a %s version: its content and the pill %s", (status, word, icon) => {
    const html = renderToStaticMarkup(
      <ResultSection result={{ versionId: "01JDQ7Z8M3A6Y2W4X5V7T9R1V1", status, content: "Hybride Suche", savedAt: "2026-11-24T10:00:00.000Z" }} backflow={[]} onEditResult={noEdit} {...summary} />,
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
    const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} onEditResult={noEdit} {...summary} resultLock="other_window" />);
    expect(html).toContain(messages["MSG-011"]);
    expect(html).toContain("Check again");
    const note = /<span class="result-lock-note" id="([^"]+)"><svg[^>]*data-icon="locked"[^>]*>[\s\S]*?being edited in another window<\/span>/.exec(html);
    expect(note).not.toBeNull();
    for (const action of ["Edit result", "Summarize with AI"]) {
      expect(html).toMatch(new RegExp(`<button type="button" class="button"[^>]*aria-disabled="true" aria-describedby="${note![1]}">[\\s\\S]*?${action}</button>`));
    }
    // The saved result stays readable; the MSG-011 banner comes before the head of the section.
    expect(html).toContain("Embedding");
    expect(html.indexOf(messages["MSG-011"])).toBeLessThan(html.indexOf('id="result-heading"'));
  });

  it.each(["free", "mine"] as const)("%s shows no MSG-011, no lock note, and both actions are active", (resultLock) => {
    const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} onEditResult={noEdit} {...summary} resultLock={resultLock} />);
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
    const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} onEditResult={noEdit} {...summary} aiDraft={aiDraft} resultLock={resultLock} />);
    expect(html.includes(messages["UI-003.aiDraftNotice"])).toBe(shown);
    expect(html.includes(messages["UI-003.reviewAiDraft"])).toBe(shown);
  });

  const running = { requestId: "01JDQ7Z8M3A6Y2W4X5V7T9R1Q1", planId: PLAN_ID, nodeId: NODE.id, nodeNumber: "2", nodeTitle: "Retrieval", kind: "summarize" as const };

  it("DER-62-04: summary_running while the summary runs disables Edit result and Summarize with AI without MSG-011", () => {
    windowStore.aiRequestStarted(running);
    try {
      const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} onEditResult={noEdit} {...summary} resultLock="summary_running" />);
      expect(html).not.toContain(messages["MSG-011"]);
      expect(html.match(/aria-disabled="true"/g)).toHaveLength(2);
      expect(html).toMatch(/aria-disabled="true">[\s\S]*?Edit result<\/button>/);
      expect(html).toMatch(/aria-disabled="true">[\s\S]*?Summarize with AI<\/button>/);
    } finally {
      windowStore.aiRequestFinished({ requestId: running.requestId, planId: PLAN_ID, nodeId: NODE.id, kind: "summarize", outcome: "failed", cause: "network", saved: false, reason: null });
    }
  });

  it("FIND-251-01: summary_running from the node detail no longer disables the actions once no summary of the node runs (TechSpec 2.10 Ende)", () => {
    const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} onEditResult={noEdit} {...summary} resultLock="summary_running" />);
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
    const html = renderToStaticMarkup(<ResultSection result={result} backflow={[embedding]} onEditResult={noEdit} {...summary} />);
    expect(html).toMatch(
      /<div class="banner" data-variant="info" role="status"><svg[^>]*data-icon="info"[\s\S]*Child 2\.2 Embedding-Modell was fixed after this result was last saved\.<\/div><\/div><div class="node-section__head">/,
    );
  });

  it("several children: the plural text with the children in the given order", () => {
    const html = renderToStaticMarkup(<ResultSection result={result} backflow={[chunking, embedding]} onEditResult={noEdit} {...summary} />);
    expect(html).toContain("Children 2.1 Chunking, 2.2 Embedding-Modell were fixed after this result was last saved.");
  });

  it("an empty note: no banner", () => {
    const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} onEditResult={noEdit} {...summary} />);
    expect(html).not.toContain("banner");
  });
});

describe("ResultSection with Markdown", () => {
  it("shows the content as Markdown (AC-REQ-048-02)", () => {
    const html = renderToStaticMarkup(
      <ResultSection result={{ versionId: "01JDQ7Z8M3A6Y2W4X5V7T9R1V1", status: "concept", content: "## Wahl\n\n| A | B |\n|---|---|\n| 1 | 2 |", savedAt: "2026-11-24T10:00:00.000Z" }} backflow={[]} onEditResult={noEdit} {...summary} />,
    );
    expect(html).toContain('<div class="result-content"><div class="markdown"><h2>Wahl</h2>');
    expect(html).toContain("<td>1</td>");
    expect(html).not.toContain("|---|");
  });
});

describe("ChatMessageView", () => {
  it("shows the cause beside the aborted mark of a stopped AI answer", () => {
    const html = renderToStaticMarkup(
      <ChatMessageView entry={{ kind: "ai", id: "01JDQ7Z8M3A6Y2W4X5V7T9R1M2", replyTo: "01JDQ7Z8M3A6Y2W4X5V7T9R1M1", text: "Partial answer", at: null, status: "aborted", cause: "aborted_by_planner", sessionRebuilt: false, derived: false, resendable: false }} />,
    );
    expect(html).toMatch(/data-kind="aborted"[^>]*>.*aborted.*You stopped the request\.<\/span>/);
  });

  it("formats the time in local time like Nov 24, 10:42", () => {
    expect(formatChatTime(new Date(2026, 10, 24, 10, 42).toISOString())).toBe("Nov 24, 10:42");
  });

  it("a planner message: sender You without symbol, time and text", () => {
    const at = new Date(2026, 10, 24, 10, 42).toISOString();
    const html = renderToStaticMarkup(
      <ChatMessageView entry={{ kind: "planner", id: "01JDQ7Z8M3A6Y2W4X5V7T9R1M1", text: "Welche?", at, status: "sent", cause: null, resendable: false }} />,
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
          entry={{ kind: "ai", id: "01JDQ7Z8M3A6Y2W4X5V7T9R1M2", replyTo: "01JDQ7Z8M3A6Y2W4X5V7T9R1M1", text: "Antwort", at: null, status: "complete", cause: null, sessionRebuilt, derived: false, resendable: false }}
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
        entry={{ kind: "ai", id: "01JDQ7Z8M3A6Y2W4X5V7T9R1M2", replyTo: "01JDQ7Z8M3A6Y2W4X5V7T9R1M1", text: "**Hybrid** search", at: null, status: "complete", cause: null, sessionRebuilt: false, derived: false, resendable: false }}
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
const running: AiRequestInfo = {
  requestId: "01JDQ7Z8M3A6Y2W4X5V7T9RQ01",
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RWP1",
  nodeId: "01JDQ7Z8M3A6Y2W4X5V7T9RWA4",
  nodeNumber: "2.2",
  nodeTitle: "Embedding-Modell",
  kind: "chat",
};
const question: ChatEntryDto = { kind: "planner", id: QUESTION_ID, text: "Welche?", at: "2026-11-24T09:42:00.000Z", status: "sent", cause: null, resendable: false };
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
});

describe("ResultSection while an AI request runs (DER-57-01, TechSpec 2.10)", () => {
  const info = (nodeId: string, kind: "chat" | "summarize") => ({ requestId: "01JDQ7Z8M3A6Y2W4X5V7T9R1Q1", planId: PLAN_ID, nodeId, nodeNumber: "2", nodeTitle: "Retrieval", kind });
  const render = () => renderToStaticMarkup(<ResultSection result={null} backflow={[]} onEditResult={noEdit} {...summary} />);
  const button = (html: string, name: string) => new RegExp(`<button[^>]*>(?:(?!</button>)[\\s\\S])*${name}</button>`).exec(html)?.[0] ?? "";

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
    const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} onEditResult={noEdit} {...summary} summaryFailure="provider_error" />);
    expect(html).toMatch(
      /^<section[^>]*><div class="banner" data-variant="error" role="alert"><svg[^>]*data-icon="error"[\s\S]*The AI request failed\. Cause: The AI provider reported an error\. Your draft and the saved result are unchanged\. Try again\.<\/div><\/div><div class="node-section__head">/,
    );
    expect(html).toContain("<p>A</p>");
    expect(html).not.toContain("Send again");
  });

  it("without a failure or after Stop no banner", () => {
    for (const summaryFailure of [null, "aborted_by_planner" as const]) {
      const html = renderToStaticMarkup(<ResultSection result={result} backflow={[]} onEditResult={noEdit} {...summary} summaryFailure={summaryFailure} />);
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
