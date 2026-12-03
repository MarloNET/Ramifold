import { describe, expect, it } from "vitest";
import type { AiRequestInfo } from "../../src/shared/sse-events";
import { aiRequestIn, createWindowStore } from "../../src/web/state/window-store";

// Where the running AI request of the instance runs (task #112, TechSpec 2.7 "Laufanzeige", 2.16 "Baumzeile").

const request: AiRequestInfo = {
  requestId: "01JDQ7Z8M3A6Y2W4X5V7T9RQ01",
  planId: "01JDQ7Z8M3A6Y2W4X5V7T9RWP1",
  nodeId: "01JDQ7Z8M3A6Y2W4X5V7T9RWA4",
  nodeNumber: "2.2",
  nodeTitle: "Embedding-Modell",
  kind: "chat",
};

describe("aiRequestIn", () => {
  it("is the request when it runs in the plan and the node", () => {
    expect(aiRequestIn(request, request.planId, request.nodeId)).toBe(request);
    expect(aiRequestIn(request, request.planId)).toBe(request);
  });

  it("is null for another node, another plan or without a request", () => {
    expect(aiRequestIn(request, request.planId, "01JDQ7Z8M3A6Y2W4X5V7T9RWA5")).toBeNull();
    expect(aiRequestIn(request, "01JDQ7Z8M3A6Y2W4X5V7T9RWP2", request.nodeId)).toBeNull();
    expect(aiRequestIn(request, null)).toBeNull();
    expect(aiRequestIn(null, request.planId, request.nodeId)).toBeNull();
  });
});

// MSG-002 above the node head of UI-003 (TechSpec 2.0, 2.4 UI-003.error; DER-67-01): the failed write of this window.
describe("windowStore saveFailure", () => {
  it("starts without a failure, keeps the set one and is cleared with null", () => {
    const store = createWindowStore();
    expect(store.getState().saveFailure).toBeNull();
    const failure = { planId: request.planId, nodeId: request.nodeId, cause: "no_permission" } as const;
    store.setSaveFailure(failure);
    expect(store.getState().saveFailure).toEqual(failure);
    store.setSaveFailure(null);
    expect(store.getState().saveFailure).toBeNull();
  });
});
