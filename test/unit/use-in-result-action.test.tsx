import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ChatEntryDto, NodeDetailDto } from "../../src/shared/api-schemas";
import { ApiError, type ApiClient } from "../../src/web/api/api-client";
import { ChatMessageView } from "../../src/web/screens/workspace/ChatMessageView";
import { ResultEditor } from "../../src/web/screens/workspace/ResultEditor";
import { adoptAnswer } from "../../src/web/screens/workspace/UseInResultAction";
import { createInputStore, resultEditKey, type ResultEdit } from "../../src/web/state/input-store";
import type { AdoptableAnswer } from "../../src/web/state/result-adoption";

// UseInResultAction (TechSpec 2.17; DER-342-01, DER-342-02; AC-REQ-075-01, -03, -04, -06, -07) as component test (TechSpec
// 6, N-34): the rendered button and where it stands, and the decision of the flow with a fake ApiClient. Opening the menu,
// Esc, the tab order and the focus are checked in E2E (test/e2e/use-in-result.spec.ts).

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R1P1";
const NODE_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R1N2";
const ANSWER_TEXT = "## Kosten\nSelbst gehostet ca. 40 € im Monat";
/** 10:31 in the local time zone of the test run. */
const AT_1031 = new Date(2026, 11, 14, 10, 31).toISOString();
const SAVED: NodeDetailDto["result"] = { versionId: "01JDQ7Z8M3A6Y2W4X5V7T9R1V1", status: "concept", content: "## Auswahl\nbge-m3 als Kandidat", savedAt: "2026-12-14T08:00:00.000Z" };
const api = {} as ApiClient;

const answer = (patch: Partial<Extract<ChatEntryDto, { kind: "ai" }>> = {}): AdoptableAnswer => ({
  kind: "ai",
  id: "01JDQ7Z8M3A6Y2W4X5V7T9R1M2",
  replyTo: "01JDQ7Z8M3A6Y2W4X5V7T9R1M1",
  text: ANSWER_TEXT,
  at: AT_1031,
  status: "complete",
  cause: null,
  sessionRebuilt: false,
  derived: false,
  resendable: false,
  ...patch,
}) as AdoptableAnswer;

const adoption = (latest: boolean) => ({ api, planId: PLAN_ID, nodeId: NODE_ID, latest });

describe("ChatMessageView with Use in result (DER-342-01, AC-REQ-075-06)", () => {
  it("a complete answer has the menu button Use in result with the symbol corner-down-right as menu trigger", () => {
    const html = renderToStaticMarkup(<ChatMessageView entry={answer()} adoption={adoption(true)} />);
    expect(html).toMatch(/<button[^>]*aria-haspopup="true"[^>]*>Use in result<svg[^>]*data-icon="use-in-result"/);
    // The entries are only in the open menu.
    expect(html).not.toContain("Append as section");
  });

  it("the latest answer that can be used is marked always visible; an older one is not (CSS: hover or focus-within)", () => {
    expect(renderToStaticMarkup(<ChatMessageView entry={answer()} adoption={adoption(true)} />)).toContain('class="chat-message__actions use-in-result" data-latest="true"');
    const older = renderToStaticMarkup(<ChatMessageView entry={answer()} adoption={adoption(false)} />);
    expect(older).toContain('class="chat-message__actions use-in-result"');
    expect(older).not.toContain("data-latest");
    // Still a button in the DOM and in the tab order.
    expect(older).toMatch(/<button[^>]*>Use in result/);
    expect(older).not.toContain("tabindex=\"-1\"");
  });

  it("no element at a message of the planner, an incomplete, aborted, empty or not saved answer", () => {
    const planner: ChatEntryDto = { kind: "planner", id: "01JDQ7Z8M3A6Y2W4X5V7T9R1M1", text: "Was kostet der Betrieb?", at: AT_1031, status: "sent", cause: null, resendable: false };
    const cases: Array<[ChatEntryDto, boolean]> = [
      [planner, false],
      [answer({ status: "incomplete", cause: "timeout" }), false],
      [answer({ status: "aborted", cause: "aborted_by_planner" }), false],
      [answer({ text: "" }), false],
      [answer({ text: "  \n" }), false],
      [answer(), true],
    ];
    for (const [entry, notSaved] of cases) {
      expect(renderToStaticMarkup(<ChatMessageView entry={entry} notSaved={notSaved} adoption={adoption(true)} />)).not.toContain("Use in result");
    }
  });
});

describe("adoptAnswer (TechSpec 2.17 Ablauf steps 1, 2 and 5)", () => {
  const key = resultEditKey(PLAN_ID, NODE_ID);
  const setup = (existing: ResultEdit | null = null, answerOf: (...args: unknown[]) => Promise<unknown> = () => Promise.resolve({ resultLock: "mine" })) => {
    const inputStore = createInputStore(null);
    if (existing !== null) inputStore.set(key, JSON.stringify(existing));
    const post = vi.fn(answerOf);
    // Step 5: the edit is in the inputStore before UI-004 opens.
    const openResultDialog = vi.fn(() => expect(inputStore.get(key)).not.toBe(""));
    return { inputStore, post, planViewStore: { openResultDialog }, api: { post } as unknown as Pick<ApiClient, "post">, edit: () => JSON.parse(inputStore.get(key)) as ResultEdit };
  };
  const origin = { messageId: "01JDQ7Z8M3A6Y2W4X5V7T9R1M2", at: AT_1031 };

  it("asks the server first with purpose adopt and no AI draft to discard", async () => {
    const deps = setup();
    await adoptAnswer(deps, { planId: PLAN_ID, nodeId: NODE_ID, saved: SAVED }, answer(), "append");
    expect(deps.post).toHaveBeenCalledTimes(1);
    expect(deps.post.mock.calls[0]![0]).toBe(`/api/plans/${PLAN_ID}/nodes/${NODE_ID}/result-lock`);
    expect(deps.post.mock.calls[0]![2]).toEqual({ purpose: "adopt", discardAiDraftId: null });
  });

  it("AC-REQ-075-01: Append as section without an edit: saved result, one empty line, answer; origin 10:31; first line kept", async () => {
    const deps = setup();
    expect(await adoptAnswer(deps, { planId: PLAN_ID, nodeId: NODE_ID, saved: SAVED }, answer(), "append")).toBe(true);
    expect(deps.edit()).toEqual({
      text: "## Auswahl\nbge-m3 als Kandidat\n\n## Kosten\nSelbst gehostet ca. 40 € im Monat",
      basis: "saved",
      aiDraftId: null,
      originalText: SAVED!.content,
      adoptedFrom: origin,
      appendedFirstLine: "## Kosten",
    });
    expect(deps.planViewStore.openResultDialog).toHaveBeenCalledExactlyOnceWith(PLAN_ID, NODE_ID, "edit");
  });

  it("AC-REQ-075-03: Replace result: exactly the answer, no first line kept", async () => {
    const deps = setup();
    await adoptAnswer(deps, { planId: PLAN_ID, nodeId: NODE_ID, saved: SAVED }, answer(), "replace");
    expect(deps.edit()).toMatchObject({ text: ANSWER_TEXT, basis: "saved", originalText: SAVED!.content, adoptedFrom: origin, appendedFirstLine: null });
    expect(deps.planViewStore.openResultDialog).toHaveBeenCalledExactlyOnceWith(PLAN_ID, NODE_ID, "edit");
  });

  it("AC-REQ-075-04: node without result: exactly the answer without a leading empty line, basis empty", async () => {
    const deps = setup();
    await adoptAnswer(deps, { planId: PLAN_ID, nodeId: NODE_ID, saved: null }, answer({ text: "Cross-Encoder verwenden" }), "append");
    expect(deps.edit()).toMatchObject({ text: "Cross-Encoder verwenden", basis: "empty", aiDraftId: null, originalText: "" });
  });

  it("AC-REQ-075-07: Append as section to an own edit: its text, one empty line, the answer; basis and original stay", async () => {
    const own: ResultEdit = { text: "## Auswahl\nbge-m3 oder e5-large", basis: "saved", aiDraftId: null, originalText: SAVED!.content };
    const deps = setup(own);
    expect(await adoptAnswer(deps, { planId: PLAN_ID, nodeId: NODE_ID, saved: SAVED }, answer(), "append")).toBe(true);
    expect(deps.edit()).toEqual({ ...own, text: "## Auswahl\nbge-m3 oder e5-large\n\n" + ANSWER_TEXT, adoptedFrom: origin, appendedFirstLine: "## Kosten" });
  });

  it("DER-342-02: every adoption names the answer used last", async () => {
    const deps = setup();
    await adoptAnswer(deps, { planId: PLAN_ID, nodeId: NODE_ID, saved: SAVED }, answer(), "append");
    const later = new Date(2026, 11, 14, 10, 35).toISOString();
    await adoptAnswer(deps, { planId: PLAN_ID, nodeId: NODE_ID, saved: SAVED }, answer({ id: "01JDQ7Z8M3A6Y2W4X5V7T9R1M4", text: "## Betrieb\nCPU reicht", at: later }), "append");
    expect(deps.edit()).toMatchObject({
      text: "## Auswahl\nbge-m3 als Kandidat\n\n" + ANSWER_TEXT + "\n\n## Betrieb\nCPU reicht",
      adoptedFrom: { messageId: "01JDQ7Z8M3A6Y2W4X5V7T9R1M4", at: later },
      appendedFirstLine: "## Betrieb",
    });
  });

  it("Replace result over an unchanged own edit replaces without question", async () => {
    const deps = setup({ text: SAVED!.content, basis: "saved", aiDraftId: null, originalText: SAVED!.content });
    expect(await adoptAnswer(deps, { planId: PLAN_ID, nodeId: NODE_ID, saved: SAVED }, answer(), "replace")).toBe(true);
    expect(deps.edit().text).toBe(ANSWER_TEXT);
  });

  it("Replace result over a changed own edit changes nothing (UI-010 follows with task #346)", async () => {
    const own: ResultEdit = { text: "Eigene Bearbeitung", basis: "saved", aiDraftId: null, originalText: SAVED!.content };
    const deps = setup(own);
    expect(await adoptAnswer(deps, { planId: PLAN_ID, nodeId: NODE_ID, saved: SAVED }, answer(), "replace")).toBe(false);
    expect(deps.edit()).toEqual(own);
    expect(deps.planViewStore.openResultDialog).not.toHaveBeenCalled();
  });

  it("a rejection of the server changes nothing in the inputStore and opens nothing", async () => {
    const rejected = () => Promise.reject(new ApiError(409, { error: { code: "replace_confirmation_required", details: { aiDraftId: "D1" } } }));
    const deps = setup(null, rejected);
    expect(await adoptAnswer(deps, { planId: PLAN_ID, nodeId: NODE_ID, saved: SAVED }, answer(), "append")).toBe(false);
    expect(deps.inputStore.get(key)).toBe("");
    expect(deps.planViewStore.openResultDialog).not.toHaveBeenCalled();
  });
});

describe("ResultEditor after Use in result (DER-342-02)", () => {
  const editor = (edit: ResultEdit, saved: NodeDetailDto["result"] = SAVED) =>
    renderToStaticMarkup(
      <ResultEditor
        api={api}
        planId={PLAN_ID}
        node={{ id: NODE_ID, number: "2.2", title: "Embedding-Modell" }}
        saved={saved}
        aiDraft={null}
        edit={edit}
        onOwnRequestSubmitting={() => undefined}
        onSaved={() => undefined}
        onClose={() => undefined}
        onStop={null}
        summaryFailure={null}
      />,
    );

  it("shows Unsaved changes and Started from the message of 10:31", () => {
    const html = editor({ text: "x", basis: "saved", aiDraftId: null, originalText: SAVED!.content, adoptedFrom: { messageId: "M", at: AT_1031 }, appendedFirstLine: null });
    expect(html).toContain("Unsaved changes");
    expect(html).toContain("Started from the message of 10:31");
  });

  it("also for a node without result: Unsaved changes, not New result", () => {
    const html = editor({ text: "Cross-Encoder verwenden", basis: "empty", aiDraftId: null, originalText: "", adoptedFrom: { messageId: "M", at: AT_1031 }, appendedFirstLine: null }, null);
    expect(html).toContain("Unsaved changes");
    expect(html).not.toContain("New result, not saved yet");
  });

  it("an edit not started from a chat answer has no such line", () => {
    const html = editor({ text: "x", basis: "saved", aiDraftId: null, originalText: SAVED!.content });
    expect(html).not.toContain("Started from the message");
    expect(editor({ text: "", basis: "empty", aiDraftId: null, originalText: "" }, null)).toContain("New result, not saved yet");
  });
});
