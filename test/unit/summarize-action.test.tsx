import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ApiClient } from "../../src/web/api/api-client";
import { resultEditOf, SummarizeAction, summarizeActivation, takesFocusAfterSummary } from "../../src/web/screens/workspace/SummarizeAction";
import { inputStore, needsReplaceConfirmation, resultEditKey, type ResultEdit } from "../../src/web/state/input-store";
import { windowStore } from "../../src/web/state/window-store";

// SummarizeAction (TechSpec 2.10 "Auslösen" step 1, v0.29 N-29): what activating "Summarize with AI" does before any
// dialog, and the button it renders. server-down takes precedence over a running AI request, which may stay recorded
// after server-down: activating then shows nothing, no MSG-003, and sends nothing.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R1P1";
const NODE = { id: "01JDQ7Z8M3A6Y2W4X5V7T9R1N2", number: "2", title: "Retrieval" };
const running = { requestId: "01JDQ7Z8M3A6Y2W4X5V7T9R1Q1", planId: PLAN_ID, nodeId: NODE.id, nodeNumber: "2", nodeTitle: "Retrieval", kind: "summarize" as const };
const api = {} as ApiClient;
const noop = () => undefined;

const render = () =>
  renderToStaticMarkup(
    <SummarizeAction api={api} planId={PLAN_ID} node={NODE} aiDraft={null} view="UI-003" readOnly={null} onOwnRequestSubmitting={noop} onFailed={noop} />,
  );

// TechSpec 2.10 "Wer was tut" (v0.27, v0.29 AL-13): after `failed` or `aborted` of the own summary UI-004 always takes the
// focus; when the running indicator banner disappears with server-down, and in UI-003, only if the focus was lost with it
// (`document.activeElement` null or body, passed in as `focusLost`).
describe("takesFocusAfterSummary", () => {
  it("UI-004 after failed or aborted: always, wherever the focus is", () => {
    expect(takesFocusAfterSummary({ view: "UI-004", serverDown: false, focusLost: false })).toBe(true);
    expect(takesFocusAfterSummary({ view: "UI-004", serverDown: false, focusLost: true })).toBe(true);
  });

  it("UI-004 at server-down: only if the focus was lost with the banner (it lay on Stop), not if it lies in the field", () => {
    expect(takesFocusAfterSummary({ view: "UI-004", serverDown: true, focusLost: true })).toBe(true);
    expect(takesFocusAfterSummary({ view: "UI-004", serverDown: true, focusLost: false })).toBe(false);
  });

  it("UI-003: only if the focus was lost, with and without server-down", () => {
    for (const serverDown of [false, true]) {
      expect(takesFocusAfterSummary({ view: "UI-003", serverDown, focusLost: true })).toBe(true);
      expect(takesFocusAfterSummary({ view: "UI-003", serverDown, focusLost: false })).toBe(false);
    }
  });
});

describe("summarizeActivation (TechSpec 2.10 Auslösen step 1)", () => {
  const base = { readOnly: false, serverDown: false, aiRequest: null, disabled: false };

  it("server-down with a running AI request still recorded: nothing, no MSG-003 (v0.29, N-29)", () => {
    expect(summarizeActivation({ ...base, serverDown: true, aiRequest: running })).toBe("nothing");
    expect(summarizeActivation({ ...base, serverDown: true })).toBe("nothing");
  });

  it("an AI request of the instance runs without server-down: MSG-003", () => {
    expect(summarizeActivation({ ...base, aiRequest: running })).toBe("ai-request-running");
    expect(summarizeActivation({ ...base, aiRequest: running, disabled: true })).toBe("ai-request-running");
  });

  it("read-only: nothing; disabled by the view: nothing; else the request goes on", () => {
    expect(summarizeActivation({ ...base, readOnly: true, aiRequest: running })).toBe("nothing");
    expect(summarizeActivation({ ...base, disabled: true })).toBe("disabled");
    expect(summarizeActivation(base)).toBe("go");
  });
});

describe("SummarizeAction button", () => {
  it("is the focusable button Summarize with AI with the symbol summarize, enabled without a reason", () => {
    const html = render();
    expect(html).toMatch(/^<button type="button" class="button"><svg[^>]*data-icon="summarize"[\s\S]*Summarize with AI<\/button>$/);
    expect(html).not.toContain("aria-disabled");
  });

  it("is aria-disabled while an AI request runs, and stays so after server-down", () => {
    windowStore.aiRequestStarted(running);
    expect(render()).toContain('aria-disabled="true"');
    windowStore.setServerDown();
    expect(windowStore.getState().aiRequest).not.toBeNull();
    expect(render()).toContain('aria-disabled="true"');
  });
});

describe("SummarizeAction reads the result edit itself from the inputStore (TechSpec v0.31 2.10, FIND-047, DER-59-13)", () => {
  const key = resultEditKey(PLAN_ID, NODE.id);
  const edit = (text: string): ResultEdit => ({ text, basis: "saved", aiDraftId: null, originalText: "Hybrid-Suche" });

  it("without an entry: null, so only an AI draft asks with UI-010", () => {
    inputStore.set(key, "");
    expect(resultEditOf(PLAN_ID, NODE.id)).toBeNull();
    expect(needsReplaceConfirmation(null, resultEditOf(PLAN_ID, NODE.id))).toBe(false);
  });

  it("an entry with changed text, also with the editor closed (UI-003): UI-010", () => {
    inputStore.set(key, JSON.stringify(edit("Hybrid-Suche, überarbeitet")));
    expect(resultEditOf(PLAN_ID, NODE.id)).toEqual(edit("Hybrid-Suche, überarbeitet"));
    expect(needsReplaceConfirmation(null, resultEditOf(PLAN_ID, NODE.id))).toBe(true);
    inputStore.set(key, "");
  });

  it("an entry with the unchanged saved text and no AI draft: direct start; the entry of another node does not count", () => {
    inputStore.set(key, JSON.stringify(edit("Hybrid-Suche")));
    expect(needsReplaceConfirmation(null, resultEditOf(PLAN_ID, NODE.id))).toBe(false);
    inputStore.set(key, "");
    inputStore.set(resultEditKey(PLAN_ID, "01JDQ7Z8M3A6Y2W4X5V7T9R1N3"), JSON.stringify(edit("changed")));
    expect(resultEditOf(PLAN_ID, NODE.id)).toBeNull();
    inputStore.set(resultEditKey(PLAN_ID, "01JDQ7Z8M3A6Y2W4X5V7T9R1N3"), "");
  });
});
