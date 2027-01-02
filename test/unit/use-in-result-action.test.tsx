import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ChatEntryDto, NodeDetailDto } from "../../src/shared/api-schemas";
import { ApiError, type ApiClient } from "../../src/web/api/api-client";
import { ChatMessageView } from "../../src/web/screens/workspace/ChatMessageView";
import { adoptAnswer, adoptionLock, showSummaryRunning } from "../../src/web/screens/workspace/UseInResultAction";
import { createInputStore, resultEditKey, type ResultEdit } from "../../src/web/state/input-store";
import { createPlanViewStore, planViewStore } from "../../src/web/state/plan-view-store";
import type { AdoptableAnswer } from "../../src/web/state/result-adoption";
import { createWindowStore, windowStore } from "../../src/web/state/window-store";

// UseInResultAction (TechSpec 2.17; DER-342-01, DER-342-02; AC-REQ-075-01, -03, -04, -06 to -11, AC-REQ-073-11, DER-345-02,
// DER-345-03) as component test (TechSpec 6, N-34): the rendered button and where it stands, and the decision of the flow
// with a fake ApiClient and a fake answer to UI-010. Opening the menu and the dialog, Esc, the tab order and the focus are
// checked in E2E (test/e2e/use-in-result.spec.ts, test/e2e/replace-chat-answer.spec.ts).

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
  resultChange: null,
  questions: null,
  ...patch,
}) as AdoptableAnswer;

const detail = (patch: Partial<NodeDetailDto> = {}): NodeDetailDto => ({
  node: { id: NODE_ID, parentId: "01JDQ7Z8M3A6Y2W4X5V7T9R1N1", depth: 2, number: "2.2", title: "Embedding-Modell", objective: "" },
  result: SAVED,
  backflow: [],
  chat: { entries: [] },
  aiDraft: null,
  suggestions: null,
  resultLock: "free",
  aiRequest: null,
  readOnly: null,
  ...patch,
} as NodeDetailDto);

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
    const planner: ChatEntryDto = { kind: "planner", id: "01JDQ7Z8M3A6Y2W4X5V7T9R1M1", text: "Was kostet der Betrieb?", at: AT_1031, status: "sent", cause: null, resendable: false, references: [], outdatedReferences: [], answersTo: null };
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
  const setup = (
    existing: ResultEdit | null = null,
    answerOf: (...args: unknown[]) => Promise<unknown> = () => Promise.resolve({ resultLock: "mine" }),
    answers: boolean[] = [],
  ) => {
    const inputStore = createInputStore(null);
    if (existing !== null) inputStore.set(key, JSON.stringify(existing));
    const post = vi.fn(answerOf);
    // Step 5: the edit is in the inputStore before UI-004 opens.
    const openResultDialog = vi.fn(() => expect(inputStore.get(key)).not.toBe(""));
    const get = vi.fn((..._args: unknown[]): Promise<unknown> => Promise.reject(new Error("not expected")));
    const views = createPlanViewStore();
    views.startLoading(PLAN_ID);
    views.select(NODE_ID);
    views.setNode(PLAN_ID, detail());
    // UI-010: each question takes the next answer of the planner; a question without one fails the test.
    const confirm = vi.fn(() => {
      const next = answers.shift();
      return next === undefined ? Promise.reject(new Error("no question expected")) : Promise.resolve(next);
    });
    return { inputStore, post, get, confirm, planViewStore: { ...views, openResultDialog }, windowStore: createWindowStore(), api: { get, post } as unknown as ApiClient, edit: () => JSON.parse(inputStore.get(key)) as ResultEdit };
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

  it("AC-REQ-075-08: Replace result over a changed own edit asks with UI-010 without a further request; Keep my changes changes nothing", async () => {
    const own: ResultEdit = { text: "## Auswahl\nbge-m3 oder e5-large", basis: "saved", aiDraftId: null, originalText: SAVED!.content };
    const deps = setup(own, undefined, [false]);
    expect(await adoptAnswer(deps, { planId: PLAN_ID, nodeId: NODE_ID, saved: SAVED }, answer(), "replace")).toBe(false);
    expect(deps.confirm).toHaveBeenCalledTimes(1);
    expect(deps.post).toHaveBeenCalledTimes(1);
    expect(deps.edit()).toEqual(own);
    expect(deps.planViewStore.openResultDialog).not.toHaveBeenCalled();
  });

  it("AC-REQ-075-09: Replace result over a changed own edit confirmed: exactly the answer, basis and original of the edit stay", async () => {
    const own: ResultEdit = { text: "## Auswahl\nbge-m3 oder e5-large", basis: "saved", aiDraftId: null, originalText: SAVED!.content };
    const deps = setup(own, undefined, [true]);
    expect(await adoptAnswer(deps, { planId: PLAN_ID, nodeId: NODE_ID, saved: SAVED }, answer(), "replace")).toBe(true);
    expect(deps.post).toHaveBeenCalledTimes(1);
    expect(deps.edit()).toEqual({ ...own, text: ANSWER_TEXT, adoptedFrom: origin, appendedFirstLine: null });
    expect(deps.get).not.toHaveBeenCalled();
  });

  it("Append as section to a changed own edit does not ask (AC-REQ-075-07)", async () => {
    const own: ResultEdit = { text: "Eigene Bearbeitung", basis: "saved", aiDraftId: null, originalText: SAVED!.content };
    const deps = setup(own);
    expect(await adoptAnswer(deps, { planId: PLAN_ID, nodeId: NODE_ID, saved: SAVED }, answer(), "append")).toBe(true);
    expect(deps.confirm).not.toHaveBeenCalled();
  });
});

describe("adoptAnswer with an AI draft (TechSpec 2.17 Ablauf step 3; AC-REQ-075-10, -11, AC-REQ-073-11, DER-345-02, DER-345-03)", () => {
  const key = resultEditKey(PLAN_ID, NODE_ID);
  const apiError = (status: number, code: string, details: Record<string, unknown> = {}) => new ApiError(status, { error: { code, details } } as ConstructorParameters<typeof ApiError>[1]);
  const confirmationRequired = (aiDraftId: string) => apiError(409, "replace_confirmation_required", { aiDraftId });
  /** The server answers the lock requests in this order; the reload of the node answers with `reloaded`. */
  const setup = (lockAnswers: unknown[], answers: boolean[], existing: ResultEdit | null = null) => {
    const inputStore = createInputStore(null);
    if (existing !== null) inputStore.set(key, JSON.stringify(existing));
    const post = vi.fn((..._args: unknown[]) => {
      const next = lockAnswers.shift();
      return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
    });
    const reloaded = detail({ aiDraft: null });
    const get = vi.fn((..._args: unknown[]): Promise<unknown> => Promise.resolve(reloaded));
    const views = createPlanViewStore();
    views.startLoading(PLAN_ID);
    views.select(NODE_ID);
    views.setNode(PLAN_ID, detail({ aiDraft: { draftId: "D1", content: "## Auswahl\nbge-m3, selbst gehostet", createdAt: "2026-12-14T09:00:00.000Z" } } as Partial<NodeDetailDto>));
    const confirm = vi.fn(() => {
      const next = answers.shift();
      return next === undefined ? Promise.reject(new Error("no question expected")) : Promise.resolve(next);
    });
    const deps = { api: { get, post } as unknown as ApiClient, inputStore, planViewStore: views, windowStore: createWindowStore(), confirm };
    return { ...deps, get, views, bodies: () => post.mock.calls.map((call) => call[2]) };
  };
  const adopt = (deps: ReturnType<typeof setup>, mode: "append" | "replace" = "append") =>
    adoptAnswer(deps, { planId: PLAN_ID, nodeId: NODE_ID, saved: SAVED }, answer(), mode);

  it("AC-REQ-075-10: 409 replace_confirmation_required asks; Keep my changes sends nothing more, takes no lock and creates no edit", async () => {
    const deps = setup([confirmationRequired("D1")], [false]);
    expect(await adopt(deps)).toBe(false);
    expect(deps.bodies()).toEqual([{ purpose: "adopt", discardAiDraftId: null }]);
    expect(deps.inputStore.get(key)).toBe("");
    expect(deps.views.getState().resultDialog).toBeNull();
    expect(deps.get).not.toHaveBeenCalled();
  });

  it("AC-REQ-075-11, DER-345-03: confirmed: discards exactly D1, start text is the saved result, node loaded anew", async () => {
    const deps = setup([confirmationRequired("D1"), { resultLock: "mine" }], [true]);
    expect(await adopt(deps)).toBe(true);
    expect(deps.bodies()).toEqual([{ purpose: "adopt", discardAiDraftId: null }, { purpose: "adopt", discardAiDraftId: "D1" }]);
    expect(JSON.parse(deps.inputStore.get(key))).toEqual({
      text: "## Auswahl\nbge-m3 als Kandidat\n\n" + ANSWER_TEXT,
      basis: "saved",
      aiDraftId: null,
      originalText: SAVED!.content,
      adoptedFrom: { messageId: "01JDQ7Z8M3A6Y2W4X5V7T9R1M2", at: AT_1031 },
      appendedFirstLine: "## Kosten",
    });
    expect(deps.views.getState().resultDialog).toEqual({ nodeId: NODE_ID, mode: "edit" });
    expect(deps.get).toHaveBeenCalledExactlyOnceWith(`/api/plans/${PLAN_ID}/nodes/${NODE_ID}`, expect.anything());
    expect(deps.views.getState().node!.aiDraft).toBeNull();
  });

  it("AC-REQ-073-11: an edit started from the AI draft is not the start text; the new entry has no AI draft id", async () => {
    const fromDraft: ResultEdit = { text: "Hybrid-Suche mit BM25 als Fallback", basis: "ai_draft", aiDraftId: "D1", originalText: "Hybrid-Suche mit BM25" };
    const deps = setup([confirmationRequired("D1"), { resultLock: "mine" }], [true], fromDraft);
    expect(await adopt(deps)).toBe(true);
    expect(JSON.parse(deps.inputStore.get(key))).toMatchObject({ text: "## Auswahl\nbge-m3 als Kandidat\n\n" + ANSWER_TEXT, basis: "saved", aiDraftId: null, originalText: SAVED!.content });
  });

  it("an own edit besides the AI draft is not the start text either (REQ-075 rule 2: AI draft discarded)", async () => {
    const own: ResultEdit = { text: "Eigene Bearbeitung", basis: "saved", aiDraftId: null, originalText: SAVED!.content };
    const deps = setup([confirmationRequired("D1"), { resultLock: "mine" }], [true], own);
    expect(await adopt(deps)).toBe(true);
    expect(JSON.parse(deps.inputStore.get(key)).text).toBe("## Auswahl\nbge-m3 als Kandidat\n\n" + ANSWER_TEXT);
  });

  it("Replace result with an AI draft asks once (no second question for the own edit) and gives exactly the answer", async () => {
    const own: ResultEdit = { text: "Eigene Bearbeitung", basis: "saved", aiDraftId: null, originalText: SAVED!.content };
    const deps = setup([confirmationRequired("D1"), { resultLock: "mine" }], [true], own);
    expect(await adopt(deps, "replace")).toBe(true);
    expect(deps.confirm).toHaveBeenCalledTimes(1);
    expect(JSON.parse(deps.inputStore.get(key)).text).toBe(ANSWER_TEXT);
  });

  it("DER-345-02: the AI draft changed: asks again with the new id; nothing adopted until confirmed", async () => {
    const deps = setup([confirmationRequired("D1"), confirmationRequired("D2"), { resultLock: "mine" }], [true, true]);
    expect(await adopt(deps)).toBe(true);
    expect(deps.confirm).toHaveBeenCalledTimes(2);
    expect(deps.bodies()).toEqual([
      { purpose: "adopt", discardAiDraftId: null },
      { purpose: "adopt", discardAiDraftId: "D1" },
      { purpose: "adopt", discardAiDraftId: "D2" },
    ]);
  });

  it("DER-345-02: the AI draft changed and the planner keeps: nothing adopted", async () => {
    const deps = setup([confirmationRequired("D1"), confirmationRequired("D2")], [true, false]);
    expect(await adopt(deps)).toBe(false);
    expect(deps.inputStore.get(key)).toBe("");
    expect(deps.get).not.toHaveBeenCalled();
  });

  it("DER-345-02: 409 ai_draft_gone: MSG-017 for the node, node loaded anew, nothing adopted", async () => {
    const deps = setup([confirmationRequired("D1"), apiError(409, "ai_draft_gone")], [true]);
    expect(await adopt(deps)).toBe(false);
    expect(deps.views.getState().draftGoneNodeId).toBe(NODE_ID);
    expect(deps.get).toHaveBeenCalledTimes(1);
    expect(deps.inputStore.get(key)).toBe("");
    expect(deps.views.getState().resultDialog).toBeNull();
  });

  // Bug #493 (REQ-071): the answer to the reload after the discarded AI draft arrives after the answer to a later request.
  it("a late answer to the reload of the node does not replace a newer state of the node", async () => {
    const deps = setup([confirmationRequired("D1"), { resultLock: "mine" }], [true]);
    let answerOlder!: (value: NodeDetailDto) => void;
    deps.get.mockImplementation(() => new Promise((resolve) => (answerOlder = resolve)));
    const adopted = adopt(deps);
    await vi.waitFor(() => expect(deps.get).toHaveBeenCalledOnce());

    const newer = detail({ aiDraft: null, resultLock: "mine" });
    deps.views.setNode(PLAN_ID, newer, deps.views.nodeLoadStarted());
    answerOlder(detail({ aiDraft: { draftId: "D1", content: "old", createdAt: "2026-12-14T09:00:00.000Z" } } as Partial<NodeDetailDto>));
    expect(await adopted).toBe(true);
    expect(deps.views.getState().node).toBe(newer);
  });

  it("DER-345-02: any other answer after the confirmation is handled like step 4 (MSG-004, MSG-003, MSG-002)", async () => {
    const gone = setup([confirmationRequired("D1"), apiError(404, "node_not_found")], [true]);
    expect(await adopt(gone)).toBe(false);
    expect(gone.views.getState().goneNodeId).toBe(NODE_ID);
    const running = setup([confirmationRequired("D1"), apiError(409, "result_locked", { reason: "summary_running" })], [true]);
    expect(await adopt(running)).toBe(false);
    expect(running.views.getState().aiRequestRejection?.rejection).toEqual({ variant: "request", nodeNumber: "2.2", nodeTitle: "Embedding-Modell" });
    const failed = setup([confirmationRequired("D1"), apiError(500, "internal_error")], [true]);
    expect(await adopt(failed)).toBe(false);
    expect(failed.windowStore.getState().saveFailure).toEqual({ planId: PLAN_ID, nodeId: NODE_ID, cause: "unknown" });
    for (const deps of [gone, running, failed]) {
      expect(deps.inputStore.get(key)).toBe("");
      expect(deps.views.getState().draftGoneNodeId).toBeNull();
    }
  });
});

describe("adoptAnswer rejected by the server (TechSpec 2.17 Ablauf step 4, AC-REQ-075-12, -13, -16, DER-347-02)", () => {
  const key = resultEditKey(PLAN_ID, NODE_ID);
  const own: ResultEdit = { text: "Eigene Bearbeitung", basis: "saved", aiDraftId: null, originalText: SAVED!.content };
  const rejected = async (error: unknown, reloaded: () => Promise<unknown> = () => Promise.reject(new Error("no reload expected"))) => {
    const inputStore = createInputStore(null);
    inputStore.set(key, JSON.stringify(own));
    const views = createPlanViewStore();
    views.startLoading(PLAN_ID);
    views.select(NODE_ID);
    views.setNode(PLAN_ID, detail());
    const window = createWindowStore();
    const post = vi.fn(() => Promise.reject(error));
    const get = vi.fn(reloaded);
    const confirm = vi.fn(() => Promise.reject(new Error("no question expected")));
    const deps = { api: { get, post } as unknown as ApiClient, inputStore, planViewStore: views, windowStore: window, confirm };
    expect(await adoptAnswer(deps, { planId: PLAN_ID, nodeId: NODE_ID, saved: SAVED }, answer(), "append")).toBe(false);
    // In every case: one request, the result edit unchanged, UI-004 closed.
    expect(post).toHaveBeenCalledTimes(1);
    expect(JSON.parse(inputStore.get(key))).toEqual(own);
    expect(views.getState().resultDialog).toBeNull();
    return { views, window, get };
  };
  const apiError = (status: number, code: string, details: Record<string, unknown> = {}) => new ApiError(status, { error: { code, details } } as ConstructorParameters<typeof ApiError>[1]);

  it("409 result_locked summary_running shows MSG-003 with number and title of the node in the chat column", async () => {
    const { views, get } = await rejected(apiError(409, "result_locked", { reason: "summary_running" }));
    expect(views.getState().aiRequestRejection).toEqual({ nodeId: NODE_ID, place: "composer", rejection: { variant: "request", nodeNumber: "2.2", nodeTitle: "Embedding-Modell" } });
    expect(get).not.toHaveBeenCalled();
  });

  it("409 result_locked other_window loads the node anew, so that it has the lock of the other window", async () => {
    const { views, get } = await rejected(apiError(409, "result_locked", { reason: "other_window" }), () => Promise.resolve(detail({ resultLock: "other_window" })));
    expect(get.mock.calls).toHaveLength(1);
    expect((get.mock.calls as unknown[][])[0]![0]).toBe(`/api/plans/${PLAN_ID}/nodes/${NODE_ID}`);
    expect(views.getState().node!.resultLock).toBe("other_window");
    expect(views.getState().aiRequestRejection).toBeNull();
  });

  it("DER-347-02, F-ADO-09: 404 node_not_found with an own edit marks the node as gone (MSG-004), without loading the tree", async () => {
    const { views, get } = await rejected(apiError(404, "node_not_found"));
    expect(views.getState().goneNodeId).toBe(NODE_ID);
    expect(get).not.toHaveBeenCalled();
  });

  it("409 plan_read_only and a network error (ApiClient shows them) add no message", async () => {
    for (const error of [apiError(409, "plan_read_only"), new TypeError("Failed to fetch")]) {
      const { views, window, get } = await rejected(error);
      expect(views.getState()).toMatchObject({ goneNodeId: null, aiRequestRejection: null });
      expect(window.getState().saveFailure).toBeNull();
      expect(get).not.toHaveBeenCalled();
    }
  });

  it("an unexpected error shows MSG-002 for the node (TechSpec 2.0)", async () => {
    const { window } = await rejected(apiError(500, "internal_error"));
    expect(window.getState().saveFailure).toEqual({ planId: PLAN_ID, nodeId: NODE_ID, cause: "unknown" });
  });
});

describe("Use in result not available (TechSpec 2.17 Gesperrt, DER-347-01)", () => {
  const none = { serverDown: false, readOnly: false, summaryRunning: false, otherWindow: false, nodeGone: false };

  it("the first reason that holds counts: server-down, read-only, summary, other window, deleted node", () => {
    expect(adoptionLock(none)).toBeNull();
    const order = [["serverDown", "server-down"], ["readOnly", "read-only"], ["summaryRunning", "summary-running"], ["otherWindow", "other-window"], ["nodeGone", "node-gone"]] as const;
    order.forEach(([, expected], index) => {
      // This reason and all later ones hold.
      const state = { ...none, ...Object.fromEntries(order.slice(index).map(([flag]) => [flag, true])) };
      expect(adoptionLock(state)).toBe(expected);
    });
  });

  describe("rendered", () => {
    const request = { requestId: "01JDQ7Z8M3A6Y2W4X5V7T9R1Q1", planId: PLAN_ID, nodeId: NODE_ID, nodeNumber: "2.2", nodeTitle: "Embedding-Modell", startedAt: AT_1031 };
    const html = () => renderToStaticMarkup(<ChatMessageView entry={answer()} adoption={adoption(true)} />);
    const finish = (kind: "summarize" | "chat") =>
      windowStore.aiRequestFinished({ requestId: request.requestId, planId: PLAN_ID, nodeId: NODE_ID, kind, outcome: "aborted", cause: null, saved: false, reason: null });
    beforeEach(() => {
      planViewStore.startLoading(PLAN_ID);
      planViewStore.select(NODE_ID);
      planViewStore.setNode(PLAN_ID, detail());
    });
    afterEach(() => planViewStore.close());

    it("available: no aria-disabled and no short text", () => {
      expect(html()).not.toContain("aria-disabled");
      expect(html()).not.toContain("use-in-result__reason");
    });

    it("a summary of this node: aria-disabled with Summary running, not removed from the tab order", () => {
      windowStore.aiRequestStarted({ ...request, kind: "summarize" });
      try {
        expect(html()).toMatch(/<button[^>]*aria-disabled="true"[^>]*>Use in result/);
        expect(html()).toMatch(/<span id="([^"]+)" class="use-in-result__reason"[^>]*>Summary running<\/span>/);
        expect(html()).not.toMatch(/<button[^>]* disabled/);
      } finally {
        finish("summarize");
      }
      expect(html()).not.toContain("aria-disabled");
    });

    it("a chat request in this node does not disable it (REQ-075 rule 6)", () => {
      windowStore.aiRequestStarted({ ...request, kind: "chat" });
      try {
        expect(html()).not.toContain("aria-disabled");
      } finally {
        finish("chat");
      }
    });

    it("edited in another window: Edited in another window until the lock is checked as free", () => {
      planViewStore.setNode(PLAN_ID, detail({ resultLock: "other_window" }));
      expect(html()).toMatch(/aria-disabled="true"/);
      expect(html()).toContain("Edited in another window");
      planViewStore.resultLockChecked(PLAN_ID, NODE_ID, "free");
      expect(html()).not.toContain("aria-disabled");
    });

    it("a deleted node: aria-disabled without short text (MSG-004 explains it)", () => {
      planViewStore.nodeGone(PLAN_ID, NODE_ID);
      expect(html()).toMatch(/aria-disabled="true"/);
      expect(html()).not.toContain("use-in-result__reason");
    });
  });

  it("MSG-003 is for the shown node only", () => {
    const views = createPlanViewStore();
    views.startLoading(PLAN_ID);
    views.select("01JDQ7Z8M3A6Y2W4X5V7T9R1N9");
    showSummaryRunning(views, PLAN_ID, NODE_ID);
    expect(views.getState().aiRequestRejection).toBeNull();
  });
});
