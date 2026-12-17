import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ConnectedEvent } from "../../src/shared/sse-events";
import { ApiClient } from "../../src/web/api/api-client";
import { ResultSection } from "../../src/web/screens/workspace/ResultSection";
import { abortAiRequest } from "../../src/web/screens/workspace/WorkspaceScreen";
import { createWindowStore, windowStore } from "../../src/web/state/window-store";

// The running indicator of a summary in the section "Result" (task #259, TechSpec 2.10 "UI-003 während der Anfrage",
// UI-003.summarizing; DER-46-02, F-SUM-16, F-SUM-18, F-SUM-19): in this order none while server-down, the banner
// `running` with "Stop" only with `onStop` (own summary of this window), else the short form without "Stop".
// The server-down case comes last: the global window store has no way back from it.

const noop = () => undefined;
const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
const NODE = { id: "01JDQ7Z8M3A6Y2W4X5V7T9R1N2", number: "2.2", title: "Embedding-Modell" };
const REQUEST_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R1Q1";
const result = { versionId: "01JDQ7Z8M3A6Y2W4X5V7T9R1V1", status: "concept" as const, content: "Hybrid-Suche", savedAt: "2026-11-24T10:00:00.000Z" };
const props = {
  api: {} as ApiClient,
  planId: PLAN_ID,
  node: NODE,
  result,
  aiDraft: null,
  resultLock: "free" as const,
  backflow: [],
  hasEdit: false,
  onEditResult: () => Promise.resolve(),
  onReviewAiDraft: () => Promise.resolve(),
  onContinueEditing: noop,
  onDiscarded: noop,
  onDiscardFailed: noop,
  onOpenLargeView: noop,
  onCheckLock: () => Promise.resolve("free" as const),
  onOwnRequestSubmitting: noop,
};
const BANNER_TEXT = "AI request running in 2.2 Embedding-Modell. A summary is being created. The saved result stays untouched until it arrives.";
// By accessible name: aria-label of an icon button (Edit result, TechSpec 2.16), else the visible text.
const button = (html: string, name: string) =>
  (new RegExp(`<button[^>]*aria-label="${name}"[^>]*>`).exec(html) ?? new RegExp(`<button[^>]*>(?:(?!</button>)[\\s\\S])*${name}</button>`).exec(html))?.[0] ?? "";

describe("ResultSection running indicator of a summary (DER-46-02)", () => {
  windowStore.aiRequestStarted({ requestId: REQUEST_ID, planId: PLAN_ID, nodeId: NODE.id, nodeNumber: "2.2", nodeTitle: "Embedding-Modell", kind: "summarize" });

  it("UI-003.summarizing: with onStop the banner running (role status, ai-running) with Stop below the head and above the result text", () => {
    const html = renderToStaticMarkup(<ResultSection {...props} onStop={noop} />);
    expect(html).toMatch(
      new RegExp(
        `<div class="node-section__head">[\\s\\S]*?</div></div><div class="banner" data-variant="running" role="status"><svg[^>]*data-icon="ai-running"[\\s\\S]*?<div class="banner__text"><div class="banner__with-action"><span>${BANNER_TEXT.replace(/\./g, "\\.")}</span><button type="button" class="button"><svg[^>]*data-icon="stop"[\\s\\S]*?</svg>Stop</button></div></div></div><div class="result-content"`,
      ),
    );
    expect(html).not.toContain("ai-running-indicator");
    expect(button(html, "Edit result")).toContain('aria-disabled="true"');
    expect(button(html, "Summarize with AI")).toContain('aria-disabled="true"');
    expect(html).toContain("<p>Hybrid-Suche</p>");
  });

  it("UI-003.summarizing without a result: the banner, below it No result yet.", () => {
    const html = renderToStaticMarkup(<ResultSection {...props} result={null} onStop={noop} />);
    expect(html).toMatch(/Stop<\/button><\/div><\/div><\/div><p class="result-empty">No result yet\.<\/p>/);
  });

  it("F-SUM-18: without onStop (summary of another window) the short form without Stop and without the second sentence", () => {
    for (const html of [renderToStaticMarkup(<ResultSection {...props} />), renderToStaticMarkup(<ResultSection {...props} onStop={null} />)]) {
      expect(html).toMatch(/<p class="ai-running-indicator" role="status"><svg[^>]*data-icon="ai-running"[^>]*>[\s\S]*AI request running in 2\.2 Embedding-Modell<\/p>/);
      expect(html).not.toContain("A summary is being created");
      expect(html).not.toContain("Stop");
      expect(html).not.toContain('data-variant="running"');
    }
  });

  it("F-SUM-19 (a): read-only keeps Stop usable (not aria-disabled)", () => {
    const html = renderToStaticMarkup(<ResultSection {...props} onStop={noop} readOnly={{ planTitle: "Eigenes produktives RAG", affected: null }} />);
    expect(button(html, "Stop")).toMatch(/^<button type="button" class="button">/);
    expect(button(html, "Summarize with AI")).toContain('aria-disabled="true"');
  });

  it("F-SUM-19 (b): server-down shows no running indicator, no disabled Stop", () => {
    windowStore.setServerDown();
    for (const onStop of [noop, null]) {
      const html = renderToStaticMarkup(<ResultSection {...props} onStop={onStop} />);
      expect(html).not.toContain("AI request running");
      expect(html).not.toContain("Stop");
      expect(html).toContain("<p>Hybrid-Suche</p>");
    }
  });
});

// TechSpec 2.10 "Stop", F-SUM-19: the abort of WorkspaceScreen with a fake fetch of the ApiClient.
describe("abortAiRequest (F-SUM-19, TechSpec 2.6)", () => {
  function client(fetchFn: typeof fetch) {
    const store = createWindowStore();
    store.setConnected({
      instanceId: "6f1c1b2e-4a5b-4c6d-8e9f-0a1b2c3d4e5f",
      windowId: "01JDQ7Z8M3A6Y2W4X5V7T9RW01",
      aiRequest: null,
      agent: { status: "ok", version: "2.1.300" },
      simulated: true,
    } as ConnectedEvent);
    return { store, api: new ApiClient(store, fetchFn) };
  }
  const json = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));

  it("sends POST /api/ai-requests/:requestId/abort with {}", async () => {
    const fetchFn = json(200, {});
    const { api, store } = client(fetchFn);
    await abortAiRequest(api, REQUEST_ID);
    expect(fetchFn).toHaveBeenCalledExactlyOnceWith(`/api/ai-requests/${REQUEST_ID}/abort`, expect.objectContaining({ method: "POST", body: "{}" }));
    expect(store.getState().connection).toBe("connected");
  });

  it("404 ai_request_not_found (just ended) resolves and changes nothing", async () => {
    const { api, store } = client(json(404, { error: { code: "ai_request_not_found" } }));
    const before = store.getState();
    await expect(abortAiRequest(api, REQUEST_ID)).resolves.toBeUndefined();
    expect(store.getState()).toBe(before);
  });

  it("a network error: server-down (MSG-013) and nothing else, no MSG-002, no MSG-016", async () => {
    const { api, store } = client(vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    await expect(abortAiRequest(api, REQUEST_ID)).resolves.toBeUndefined();
    const state = store.getState();
    expect(state.connection).toBe("server_down");
    expect(state.saveFailure).toBeNull();
    expect(state.summaryFailure).toBeNull();
    expect(state.agentProblem).toBeNull();
  });
});
