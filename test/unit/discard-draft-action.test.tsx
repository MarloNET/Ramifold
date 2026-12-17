import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ApiError, type ApiClient } from "../../src/web/api/api-client";
import { DiscardDraftAction, discardFailureOf } from "../../src/web/screens/workspace/DiscardDraftAction";
import { windowStore } from "../../src/web/state/window-store";
import { messages } from "../../src/web/text/messages";

// DiscardDraftAction (TechSpec v0.31 2.5 "Verwerfen", 4.3; DER-350-01, DER-350-02): the button "Discard draft" and how
// the error answers of `DELETE …/result-lock` map to the messages of the view. Component test in the sense of TechSpec 6
// (v0.33, N-34): Vitest without DOM; the question, the focus and the request body are checked in the E2E tests.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R1P1";
const NODE_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R1N2";
const api = {} as ApiClient;
const noop = () => undefined;
const readOnly = { planTitle: "Eigenes produktives RAG", affected: null };

const render = (props: { readOnly?: typeof readOnly | null; disabled?: boolean } = {}) =>
  renderToStaticMarkup(
    <DiscardDraftAction
      api={api}
      planId={PLAN_ID}
      node={{ id: NODE_ID, number: "2.2", title: "Chunking" }}
      saved={null}
      readOnly={props.readOnly ?? null}
      disabled={props.disabled}
      onDiscarded={noop}
      onFailed={noop}
    />,
  );

const apiError = (status: number, code: string, details?: Record<string, unknown>) =>
  new ApiError(status, { error: { code, details } } as ConstructorParameters<typeof ApiError>[1]);

describe("discardFailureOf (TechSpec 2.5 \"Verwerfen\"; DER-350-02)", () => {
  it("409 ai_draft_gone is the discarded AI draft (MSG-017)", () => {
    expect(discardFailureOf(apiError(409, "ai_draft_gone"))).toEqual({ kind: "draft-gone" });
  });

  it("404 node_not_found is the deleted node (MSG-004)", () => {
    expect(discardFailureOf(apiError(404, "node_not_found"))).toEqual({ kind: "node-gone" });
  });

  it("500 shows MSG-002 with its cause", () => {
    expect(discardFailureOf(apiError(500, "save_failed", { cause: "disk_full" }))).toEqual({ kind: "save-failed", cause: "disk_full" });
    expect(discardFailureOf(apiError(500, "internal_error"))).toEqual({ kind: "save-failed", cause: "unknown" });
  });

  it("409 plan_read_only and a network error have no message of the action (MSG-005 and MSG-013 come from the window state)", () => {
    expect(discardFailureOf(apiError(409, "plan_read_only", { planId: PLAN_ID }))).toBeNull();
    expect(discardFailureOf(new TypeError("Failed to fetch"))).toBeNull();
  });
});

describe("DiscardDraftAction button (DER-350-01)", () => {
  it("is the red text button Discard draft with the symbol discard (file-x), enabled without a reason", () => {
    const html = render();
    expect(html).toMatch(/^<button type="button" class="button button--danger-text"><svg[^>]*data-icon="discard"[\s\S]*Discard draft<\/button>$/);
    expect(html).not.toContain("aria-disabled");
  });

  it("is aria-disabled for a reason of the view and while the plan is read-only", () => {
    expect(render({ disabled: true })).toContain('aria-disabled="true"');
    expect(render({ readOnly })).toContain('aria-disabled="true"');
  });

  it("is aria-disabled while a summary of this node runs, not while one of another node runs", () => {
    const summary = { requestId: "01JDQ7Z8M3A6Y2W4X5V7T9R1Q1", planId: PLAN_ID, nodeNumber: "3", nodeTitle: "Evaluation", kind: "summarize" as const };
    windowStore.aiRequestStarted({ ...summary, nodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R1N3" });
    expect(render()).not.toContain("aria-disabled");
    windowStore.aiRequestStarted({ ...summary, nodeId: NODE_ID });
    expect(render()).toContain('aria-disabled="true"');
  });

  it("is aria-disabled while the window is server-down", () => {
    windowStore.setServerDown();
    expect(render()).toContain('aria-disabled="true"');
  });
});

describe("text of the question Discard the draft? (mockup UI-004-discard-draft-confirm.png; bug #436)", () => {
  it("names number and title of the node", () => {
    expect(messages["UI-004.discardText"]("2.2", "Chunking")).toBe(
      "The unsaved changes to the result of 2.2 Chunking are lost. The saved result stays as it is.",
    );
  });

  it("leaves out the number for the root node", () => {
    expect(messages["UI-004.discardText"](null, "Eigenes produktives RAG")).toBe(
      "The unsaved changes to the result of Eigenes produktives RAG are lost. The saved result stays as it is.",
    );
  });
});
