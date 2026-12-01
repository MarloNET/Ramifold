import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChatMessageView, formatChatTime } from "../../src/web/screens/workspace/ChatMessageView";
import { NodeHeader } from "../../src/web/screens/workspace/NodeHeader";
import type { ApiClient } from "../../src/web/api/api-client";
import { ResultSection } from "../../src/web/screens/workspace/ResultSection";
import { windowStore } from "../../src/web/state/window-store";

// Display units of the node area of UI-003 (task #78): NodeHeader, ResultSection, ChatMessageView.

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
