import { describe, expect, it } from "vitest";
import type { AgentRunResult } from "../../src/server/agent/agent-port";
import type { NodeFile } from "../../src/server/area/file-schemas";
import type { AiRequestOrder } from "../../src/server/plan/ai-request-coordinator";
import { AiDraftStore } from "../../src/server/plan/ai-draft-store";
import { EditLockRegistry } from "../../src/server/plan/edit-lock-registry";
import { SummaryService } from "../../src/server/plan/summary-service";

// SummaryService with a coordinator double: the end of the request (TechSpec 2.10 "Ende"). Against the coordinator and
// fake-claude: test/integration/summary.test.ts.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R7P1";
const ROOT = "01JDQ7Z8M3A6Y2W4X5V7T9R7A0";
const N1 = "01JDQ7Z8M3A6Y2W4X5V7T9R7A1";
const WINDOW = "01JDQ7Z8M3A6Y2W4X5V7T9R7W1";
const AT = "2026-11-30T08:00:00.000Z";

const node = (id: string, parentId: string | null, title: string, position: string): NodeFile => ({
  id,
  parentId,
  position,
  title,
  objective: "",
  createdAt: AT,
  updatedAt: AT,
});

function setup() {
  const plan = { planId: PLAN_ID, createdAt: AT, title: "RAG", nodes: [node(ROOT, null, "RAG", "a0"), node(N1, ROOT, "Sources", "a0")], results: new Map(), chats: new Map() };
  let loadError: unknown = null;
  let order!: AiRequestOrder;
  const editLockRegistry = new EditLockRegistry();
  const service = new SummaryService({
    planRegistry: {
      getLoaded: async () => {
        if (loadError !== null) throw loadError;
        return { state: "writable", planId: PLAN_ID, plan, stamp: null as never, detectedAt: null };
      },
    },
    areaStore: { readSessionEntry: async () => null },
    aiRequestCoordinator: {
      start: async (started) => {
        order = started;
        await started.prepare("01JDQ7Z8M3A6Y2W4X5V7T9R7Q1");
        return { requestId: "01JDQ7Z8M3A6Y2W4X5V7T9R7Q1" };
      },
    },
    agent: { kind: "claude-code", capabilities: { canForkSession: true } },
    aiDraftStore: new AiDraftStore(),
    editLockRegistry,
  });
  return { service, editLockRegistry, order: () => order, failLoading: (error: unknown) => (loadError = error) };
}

describe("SummaryService end of the request (TechSpec 2.14 v0.26, N-26, DER-67-08)", () => {
  it.each([
    ["complete", { outcome: "complete", sessionId: null, resultText: "Summary" }],
    ["failed", { outcome: "failed", cause: "usage_limit", sessionId: null, exitCode: 1, signal: null }],
  ] as const)("PlanRegistry.getLoaded throwing at the end of a %s run: the error goes unchanged to the caller and summaryRunning is cleared", async (_label, result) => {
    const t = setup();
    await t.service.requestSummary(PLAN_ID, N1, WINDOW, { replaceConfirmed: false });
    expect(t.editLockRegistry.view(PLAN_ID, N1, WINDOW)).toBe("summary_running");
    const error = new RangeError("plan gone");
    t.failLoading(error);
    await expect(t.order().finish!(result as AgentRunResult, { proposal: null, questions: null })).rejects.toBe(error);
    expect(t.editLockRegistry.view(PLAN_ID, N1, WINDOW)).toBe("free");
  });
});
