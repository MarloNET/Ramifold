import { describe, expect, it, vi } from "vitest";
import type { NodeDetailDto } from "../../src/shared/api-schemas";
import type { AiRequestFinishedEvent } from "../../src/shared/sse-events";
import { ApiError } from "../../src/web/api/api-client";
import { registerOwnSummaryEnd } from "../../src/web/app/own-summary-end";
import { createPlanViewStore } from "../../src/web/state/plan-view-store";

const planId = "plan";
const nodeId = "node";
const url = "/api/plans/plan/nodes/node";
const lockUrl = url + "/result-lock";
const request = { requestId: "request", kind: "summarize", planId, nodeId } as const;
const draft = { draftId: "draft", content: "New draft", createdAt: "2026-11-30T10:00:00.000Z" };
const detail: NodeDetailDto = {
  node: { id: nodeId, parentId: null, depth: 0, number: null, title: "Plan", objective: "" },
  result: null,
  backflow: [],
  chat: { chatId: null, entries: [] },
  aiDraft: draft,
  suggestions: null,
  resultLock: "mine",
  aiRequest: null,
  readOnly: null,
};
/** The number the fake plan view store gives the node request. */
const LOAD = 7;
const expectedEdit = JSON.stringify({ text: "New draft", basis: "ai_draft", aiDraftId: "draft", originalText: "New draft" });

type EndListener = Parameters<Parameters<typeof registerOwnSummaryEnd>[0]["windowStore"]["onOwnRequestEnded"]>[0];

function setup(visible: boolean, existing: boolean) {
  let listener!: EndListener;
  const unsubscribe = vi.fn();
  const windowStore = {
    onOwnRequestEnded: vi.fn((callback: EndListener) => {
      listener = callback;
      return unsubscribe;
    }),
    setSummaryFailure: vi.fn(),
  };
  const planViewStore = { showsNode: vi.fn().mockReturnValue(visible), nodeLoadStarted: vi.fn().mockReturnValue(LOAD), setNode: vi.fn(), openResultDialog: vi.fn() };
  const inputStore = { hasResultEdit: vi.fn().mockReturnValue(existing), set: vi.fn() };
  const api = {
    get: vi.fn().mockResolvedValue(detail),
    post: vi.fn().mockResolvedValue({ resultLock: "mine" }),
    delete: vi.fn().mockResolvedValue({}),
  };
  const unregister = registerOwnSummaryEnd({ windowStore, planViewStore, inputStore, api });
  const end = (options: Partial<AiRequestFinishedEvent> = {}) => {
    const event: AiRequestFinishedEvent = { ...request, outcome: "complete", cause: null, reason: null, saved: true, ...options };
    return listener({ ...request, kind: event.kind }, event);
  };
  return { windowStore, planViewStore, inputStore, api, end, unsubscribe, unregister };
}

function expectNoCalls(api: ReturnType<typeof setup>["api"]) {
  expect(api.get).not.toHaveBeenCalled();
  expect(api.post).not.toHaveBeenCalled();
  expect(api.delete).not.toHaveBeenCalled();
}

describe("own summary end (TS-A-14, TS-A-15)", () => {
  it("makes no request and creates no edit when the node is not shown and has no edit", async () => {
    const { end, api, inputStore, planViewStore } = setup(false, false);
    await end();
    expectNoCalls(api);
    expect(inputStore.set).not.toHaveBeenCalled();
    expect(planViewStore.showsNode).toHaveBeenCalledExactlyOnceWith(planId, nodeId);
  });

  it("removes a hidden edit and releases its lock without discarding the draft", async () => {
    const { end, api, inputStore } = setup(false, true);
    await end();
    expect(inputStore.set).toHaveBeenCalledExactlyOnceWith("result/plan/node", "");
    expect(inputStore.set).toHaveBeenCalledBefore(api.delete);
    expect(api.delete).toHaveBeenCalledExactlyOnceWith(lockUrl, expect.anything(), { discardAiDraftId: null });
    expect(api.post).not.toHaveBeenCalled();
    expect(api.get).not.toHaveBeenCalled();
  });

  it.each([true, false])("opens the new draft for a shown node (existing edit: %s)", async (existing) => {
    const { end, api, inputStore, planViewStore } = setup(true, existing);
    await end();
    expect(api.get).toHaveBeenCalledExactlyOnceWith(url, expect.anything());
    if (existing) expect(api.post).not.toHaveBeenCalled();
    else {
      expect(api.post).toHaveBeenCalledExactlyOnceWith(lockUrl, expect.anything(), {});
      expect(api.post).toHaveBeenCalledBefore(api.get);
    }
    expect(inputStore.set).toHaveBeenCalledExactlyOnceWith("result/plan/node", expectedEdit);
    expect(inputStore.set).toHaveBeenCalledBefore(planViewStore.setNode);
    expect(planViewStore.setNode).toHaveBeenCalledExactlyOnceWith(planId, detail, LOAD);
    expect(planViewStore.setNode).toHaveBeenCalledBefore(planViewStore.openResultDialog);
    expect(planViewStore.openResultDialog).toHaveBeenCalledExactlyOnceWith(planId, nodeId, "edit");
    expect(api.delete).not.toHaveBeenCalled();
  });

  it.each(["other_window", "summary_running"] as const)("refreshes the node without creating an edit when locked by %s", async (reason) => {
    const { end, api, inputStore, planViewStore } = setup(true, false);
    const lockedDetail = { ...detail, resultLock: reason };
    api.post.mockRejectedValue(new ApiError(409, { error: { code: "result_locked", details: { reason } } }));
    api.get.mockResolvedValue(lockedDetail);
    await end();
    expect(api.post).toHaveBeenCalledBefore(api.get);
    expect(planViewStore.setNode).toHaveBeenCalledExactlyOnceWith(planId, lockedDetail, LOAD);
    expect(planViewStore.openResultDialog).not.toHaveBeenCalled();
    expect(inputStore.set).not.toHaveBeenCalled();
    expect(api.delete).not.toHaveBeenCalled();
  });

  // Review finding CR-278-02: a lock attempt failing otherwise still refreshes the shown node; only 404 ends at once.
  it.each([
    ["a server error", new ApiError(500, { error: { code: "internal_error" } })],
    ["a network error", new TypeError("fetch failed")],
  ])("refreshes the node without creating an edit when the lock attempt fails with %s", async (_, error) => {
    const { end, api, inputStore, planViewStore } = setup(true, false);
    api.post.mockRejectedValue(error);
    await end();
    expect(api.post).toHaveBeenCalledBefore(api.get);
    expect(planViewStore.setNode).toHaveBeenCalledExactlyOnceWith(planId, detail, LOAD);
    expect(inputStore.set).not.toHaveBeenCalled();
    expect(api.delete).not.toHaveBeenCalled();
  });

  it("does nothing further when the lock attempt returns 404", async () => {
    const { end, api, inputStore, planViewStore } = setup(true, false);
    api.post.mockRejectedValue(new ApiError(404, { error: { code: "node_not_found" } }));
    await end();
    expect(api.get).not.toHaveBeenCalled();
    expect(inputStore.set).not.toHaveBeenCalled();
    expect(planViewStore.setNode).not.toHaveBeenCalled();
    expect(api.delete).not.toHaveBeenCalled();
  });

  it.each([true, false])("releases the lock when the node was left during loading (existing edit: %s)", async (existing) => {
    const { end, api, inputStore, planViewStore } = setup(true, existing);
    planViewStore.showsNode.mockReturnValueOnce(true).mockReturnValue(false);
    await end();
    expect(api.delete).toHaveBeenCalledExactlyOnceWith(lockUrl, expect.anything(), { discardAiDraftId: null });
    if (existing) expect(inputStore.set).toHaveBeenCalledExactlyOnceWith("result/plan/node", "");
    else expect(inputStore.set).not.toHaveBeenCalled();
    expect(planViewStore.setNode).not.toHaveBeenCalled();
  });

  it.each([true, false])("keeps the edit unchanged when the detail has no draft (existing edit: %s)", async (existing) => {
    const { end, api, inputStore } = setup(true, existing);
    api.get.mockResolvedValue({ ...detail, aiDraft: null });
    await end();
    expect(inputStore.set).not.toHaveBeenCalled();
    if (existing) expect(api.delete).not.toHaveBeenCalled();
    else expect(api.delete).toHaveBeenCalledExactlyOnceWith(lockUrl, expect.anything(), { discardAiDraftId: null });
  });

  it("does nothing further when the node detail returns 404", async () => {
    const { end, api, inputStore, planViewStore } = setup(true, false);
    api.get.mockRejectedValue(new ApiError(404, { error: { code: "node_not_found" } }));
    await end();
    expect(inputStore.set).not.toHaveBeenCalled();
    expect(planViewStore.setNode).not.toHaveBeenCalled();
    expect(api.delete).not.toHaveBeenCalled();
  });

  it("does not show an error when releasing a lock for a hidden node fails", async () => {
    const { end, api, windowStore, inputStore } = setup(false, true);
    api.delete.mockRejectedValue(new Error("Connection lost"));
    await end();
    expect(inputStore.set).toHaveBeenCalledExactlyOnceWith("result/plan/node", "");
    expect(windowStore.setSummaryFailure).not.toHaveBeenCalled();
  });

  it.each([
    { outcome: "failed", cause: "unusable_result", reason: null },
    { outcome: "aborted", cause: null, reason: "node_deleted" },
    { outcome: "aborted", cause: null, reason: null },
  ] as const)("handles $outcome ($reason) while shown or hidden without changing the edit", async (event) => {
    for (const shown of [true, false]) {
      const { end, api, inputStore, windowStore } = setup(shown, true);
      await end(event);
      expectNoCalls(api);
      expect(inputStore.set).not.toHaveBeenCalled();
      if (shown && (event.outcome === "failed" || event.reason === "node_deleted")) {
        expect(windowStore.setSummaryFailure).toHaveBeenCalledExactlyOnceWith({ planId, nodeId, cause: event.cause, reason: event.reason });
      } else {
        expect(windowStore.setSummaryFailure).not.toHaveBeenCalled();
      }
    }
  });

  it("ignores another request kind and returns the listener cleanup", async () => {
    const { end, api, planViewStore, unsubscribe, unregister } = setup(true, false);
    await end({ kind: "chat" });
    expectNoCalls(api);
    expect(planViewStore.showsNode).not.toHaveBeenCalled();
    unregister();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  // Bug #493 (REQ-071): the answer to the node request of the end arrives after the answer to a later request.
  it("a late answer to its node request does not replace a newer state of the node", async () => {
    let listener!: EndListener;
    const windowStore = { onOwnRequestEnded: vi.fn((callback: EndListener) => ((listener = callback), () => undefined)), setSummaryFailure: vi.fn() };
    const views = createPlanViewStore();
    views.startLoading(planId);
    views.setLoaded({ planId, title: "Plan", createdAt: "2026-11-30T10:00:00.000Z", readOnly: null, nodes: [] });
    views.select(nodeId);
    let answerOlder!: (value: NodeDetailDto) => void;
    const api = {
      get: vi.fn().mockReturnValue(new Promise<NodeDetailDto>((resolve) => (answerOlder = resolve))),
      post: vi.fn().mockResolvedValue({ resultLock: "mine" }),
      delete: vi.fn().mockResolvedValue({}),
    };
    const inputStore = { hasResultEdit: vi.fn().mockReturnValue(true), set: vi.fn() };
    registerOwnSummaryEnd({ windowStore, planViewStore: views, inputStore, api });
    const ended = listener(request, { ...request, outcome: "complete", cause: null, reason: null, saved: true });
    await vi.waitFor(() => expect(api.get).toHaveBeenCalledOnce());

    const newer: NodeDetailDto = { ...detail, aiDraft: null, result: { versionId: "version", status: "concept", content: "Saved", savedAt: "2026-11-30T10:05:00.000Z" } };
    views.setNode(planId, newer, views.nodeLoadStarted());
    answerOlder(detail);
    await ended;
    expect(views.getState().node).toBe(newer);
  });
});
