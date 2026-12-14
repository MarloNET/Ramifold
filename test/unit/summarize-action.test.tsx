import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ApiClient } from "../../src/web/api/api-client";
import { SummarizeAction, summarizeActivation } from "../../src/web/screens/workspace/SummarizeAction";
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
    <SummarizeAction api={api} planId={PLAN_ID} node={NODE} aiDraft={null} edit={null} readOnly={null} onRequested={noop} onFailed={noop} />,
  );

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
