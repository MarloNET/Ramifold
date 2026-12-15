import { describe, expect, it } from "vitest";
import type { NodeFile, ResultVersionFile } from "../../src/server/area/file-schemas";
import type { LoadedPlan } from "../../src/server/area/plan-validator";
import { AiDraftStore } from "../../src/server/plan/ai-draft-store";
import { EditLockRegistry } from "../../src/server/plan/edit-lock-registry";
import {
  AiDraftGoneError,
  NodeNotFoundError,
  PlanReadOnlyError,
  ReplaceConfirmationRequiredError,
  ResultLockedError,
  ValidationFailedError,
} from "../../src/server/plan/plan-errors";
import type { PlanRegistry } from "../../src/server/plan/plan-registry";
import { ResultService } from "../../src/server/plan/result-service";

// TechSpec 2.5 "Speichern" (REQ-042): the content is checked with `nonEmptyTextRule` before the write job and saved
// unchanged as a new version; the node must exist inside the write job. While a summary runs the result is locked;
// saving or discarding an edit from the AI draft removes that draft (TechSpec 2.5, 2.10, REQ-073; task #129).

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
const ROOT = "01JDQ7Z8M3A6Y2W4X5V7T9R1N0";
const NODE = "01JDQ7Z8M3A6Y2W4X5V7T9R1N1";
const at = "2026-11-30T09:42:00.000Z";
const WINDOW_A = "01JDQ7Z8M3A6Y2W4X5V7T9RWA0";
const WINDOW_B = "01JDQ7Z8M3A6Y2W4X5V7T9RWB0";
const node = (id: string, parentId: string | null, position: string): NodeFile => ({
  id,
  parentId,
  position,
  title: id === ROOT ? "Root" : "Retrieval",
  objective: "",
  createdAt: "2026-11-03T10:00:00.000Z",
  updatedAt: "2026-11-03T10:00:00.000Z",
});

function setup(state: "writable" | "read_only" = "writable") {
  const plan = {
    planId: PLAN_ID,
    title: "Root",
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [node(ROOT, null, "a0"), node(NODE, ROOT, "a0")],
    results: new Map(),
    chats: new Map(),
  } as LoadedPlan;
  const written: ResultVersionFile[] = [];
  const planRegistry: Pick<PlanRegistry, "getLoaded" | "writeResultVersion"> = {
    getLoaded: async () => ({ state, plan }) as Awaited<ReturnType<PlanRegistry["getLoaded"]>>,
    writeResultVersion: async (_planId, _nodeId, build) => {
      const version = build(plan);
      written.push(version);
      plan.results.set(version.nodeId, [...(plan.results.get(version.nodeId) ?? []), version]);
      return plan;
    },
  };
  const aiDraftStore = new AiDraftStore();
  const editLockRegistry = new EditLockRegistry();
  const service = new ResultService({ planRegistry, aiDraftStore, editLockRegistry, clock: { now: () => new Date(at) } });
  return { service, plan, written, aiDraftStore, editLockRegistry, planRegistry };
}

const concept = (content: string) => ({ status: "concept" as const, content, basis: "empty" as const, aiDraftId: null });

describe("ResultService.saveResult", () => {
  it("writes a new version with the unchanged text and answers with the result, an empty backflow and the tree", async () => {
    const { service, written } = setup();
    const text = "  ## Ziel\nHybrid-Suche\n";

    const answer = await service.saveResult(PLAN_ID, NODE, WINDOW_A, concept(text));

    expect(written).toEqual([{ id: expect.stringMatching(/^[0-9A-HJKMNP-TV-Z]{26}$/), nodeId: NODE, status: "concept", content: text, createdAt: at }]);
    expect(answer.result).toEqual({ versionId: written[0]!.id, status: "concept", content: text, savedAt: at });
    expect(answer.backflow).toEqual([]);
    expect(answer.tree.find((n) => n.id === NODE)?.resultStatus).toBe("concept");
  });

  it("rejects an empty or blank text with 422 {field: content, rule: required} before the write job", async () => {
    const { service, written } = setup();
    for (const content of ["", "  \n\t"]) {
      const error = await service.saveResult(PLAN_ID, NODE, WINDOW_A, concept(content)).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ValidationFailedError);
      expect((error as ValidationFailedError).details).toEqual({ fields: [{ field: "content", rule: "required" }] });
    }
    expect(written).toEqual([]);
  });

  it("an unknown node is 404 node_not_found inside the write job; nothing is written", async () => {
    const { service, written } = setup();
    await expect(service.saveResult(PLAN_ID, "01JDQ7Z8M3A6Y2W4X5V7T9R1N9", WINDOW_A, concept("x"))).rejects.toBeInstanceOf(NodeNotFoundError);
    expect(written).toEqual([]);
  });

  it("AC-REQ-071-02: a deleted node returns node_not_found before a stale result lock is considered", async () => {
    const { service, plan, written, aiDraftStore, editLockRegistry } = setup();
    editLockRegistry.acquire(PLAN_ID, NODE, WINDOW_A);
    plan.nodes = plan.nodes.filter((item) => item.id !== NODE);

    await expect(service.saveResult(PLAN_ID, NODE, WINDOW_B, concept("Cross-Encoder verwenden"))).rejects.toBeInstanceOf(NodeNotFoundError);

    expect(written).toEqual([]);
    expect(aiDraftStore.get(PLAN_ID, NODE)).toBeNull();
  });
});

describe("ResultService and the AI draft (TechSpec 2.5, 2.10, REQ-073)", () => {
  const DRAFT = { draftId: "01JDQ7Z8M3A6Y2W4X5V7T9R1D1", content: "## Draft", createdAt: at };
  const fromDraft = (status: "concept" | "fixed", aiDraftId: string) => ({ status, content: "## Draft edited", basis: "ai_draft" as const, aiDraftId });

  it("DER-57-02: saving with basis ai_draft and the id of the current AI draft removes the draft", async () => {
    for (const status of ["concept", "fixed"] as const) {
      const { service, written, aiDraftStore } = setup();
      aiDraftStore.set(PLAN_ID, NODE, DRAFT);
      const answer = await service.saveResult(PLAN_ID, NODE, WINDOW_A, fromDraft(status, DRAFT.draftId));
      expect(written.at(-1)).toMatchObject({ status, content: "## Draft edited" });
      expect(aiDraftStore.get(PLAN_ID, NODE)).toBeNull();
      expect(answer.tree.find((item) => item.id === NODE)?.hasAiDraft).toBe(false);
    }
  });

  it("saving with another basis or the id of an older draft keeps the current AI draft", async () => {
    const { service, aiDraftStore } = setup();
    aiDraftStore.set(PLAN_ID, NODE, DRAFT);
    const first = await service.saveResult(PLAN_ID, NODE, WINDOW_A, { status: "concept", content: "x", basis: "saved", aiDraftId: null });
    const second = await service.saveResult(PLAN_ID, NODE, WINDOW_A, fromDraft("concept", "01JDQ7Z8M3A6Y2W4X5V7T9R1D0"));
    expect(aiDraftStore.get(PLAN_ID, NODE)).toEqual(DRAFT);
    expect(first.tree.find((item) => item.id === NODE)?.hasAiDraft).toBe(true);
    expect(second.tree.find((item) => item.id === NODE)?.hasAiDraft).toBe(true);
  });

  it("while a summary runs for the node, saving is 409 result_locked summary_running and nothing is written", async () => {
    const { service, written, editLockRegistry } = setup();
    editLockRegistry.setSummaryRunning(PLAN_ID, NODE);
    const error = await service.saveResult(PLAN_ID, NODE, WINDOW_A, concept("x")).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ResultLockedError);
    expect((error as ResultLockedError).details).toEqual({ reason: "summary_running" });
    expect(written).toEqual([]);
  });

  it("DER-62-03: while another window holds the lock, saving is 409 result_locked other_window and nothing is written; the holder saves", async () => {
    const { service, written, editLockRegistry } = setup();
    editLockRegistry.acquire(PLAN_ID, NODE, WINDOW_A);
    const error = await service.saveResult(PLAN_ID, NODE, WINDOW_B, concept("x")).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ResultLockedError);
    expect((error as ResultLockedError).details).toEqual({ reason: "other_window" });
    expect(written).toEqual([]);
    await service.saveResult(PLAN_ID, NODE, WINDOW_A, concept("x"));
    expect(written).toHaveLength(1);
  });

  it("DER-62-04: summary_running takes precedence over other_window when saving, also for the holder", async () => {
    const { service, written, editLockRegistry } = setup();
    editLockRegistry.acquire(PLAN_ID, NODE, WINDOW_A);
    editLockRegistry.setSummaryRunning(PLAN_ID, NODE);
    for (const window of [WINDOW_A, WINDOW_B]) {
      const error = await service.saveResult(PLAN_ID, NODE, window, concept("x")).catch((e: unknown) => e);
      expect((error as ResultLockedError).details).toEqual({ reason: "summary_running" });
    }
    expect(written).toEqual([]);
  });

  it("DER-57-02: releaseResultLock with discardAiDraftId removes the current AI draft; without it the draft stays", async () => {
    const { service, aiDraftStore } = setup();
    aiDraftStore.set(PLAN_ID, NODE, DRAFT);
    await service.releaseResultLock(PLAN_ID, NODE, WINDOW_A, { discardAiDraftId: null });
    expect(aiDraftStore.get(PLAN_ID, NODE)).toEqual(DRAFT);
    await service.releaseResultLock(PLAN_ID, NODE, WINDOW_A, { discardAiDraftId: DRAFT.draftId });
    expect(aiDraftStore.get(PLAN_ID, NODE)).toBeNull();
  });

  it("releaseResultLock: unknown node is 404; discarding in a read-only plan is 409 plan_read_only and keeps the draft", async () => {
    const { service } = setup();
    await expect(service.releaseResultLock(PLAN_ID, "01JDQ7Z8M3A6Y2W4X5V7T9R1N9", WINDOW_A, { discardAiDraftId: null })).rejects.toBeInstanceOf(NodeNotFoundError);
    const readOnly = setup("read_only");
    readOnly.aiDraftStore.set(PLAN_ID, NODE, DRAFT);
    await expect(readOnly.service.releaseResultLock(PLAN_ID, NODE, WINDOW_A, { discardAiDraftId: null })).resolves.toBeUndefined();
    await expect(readOnly.service.releaseResultLock(PLAN_ID, NODE, WINDOW_A, { discardAiDraftId: DRAFT.draftId })).rejects.toBeInstanceOf(PlanReadOnlyError);
    expect(readOnly.aiDraftStore.get(PLAN_ID, NODE)).toEqual(DRAFT);
  });
});

describe("ResultService result lock (TechSpec 2.5, REQ-071)", () => {
  it("DER-62-01: acquireResultLock gives the window mine; another window then sees other_window and cannot take it", async () => {
    const { service } = setup();
    await expect(service.acquireResultLock(PLAN_ID, NODE, WINDOW_A)).resolves.toEqual({ resultLock: "mine" });
    await expect(service.resultLock(PLAN_ID, NODE, WINDOW_A)).resolves.toEqual({ resultLock: "mine" });
    await expect(service.resultLock(PLAN_ID, NODE, WINDOW_B)).resolves.toEqual({ resultLock: "other_window" });
    const error = await service.acquireResultLock(PLAN_ID, NODE, WINDOW_B).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ResultLockedError);
    expect((error as ResultLockedError).details).toEqual({ reason: "other_window" });
  });

  it("DER-62-04: while a summary runs, taking the lock is 409 result_locked summary_running, also over a held lock", async () => {
    const { service, editLockRegistry } = setup();
    editLockRegistry.setSummaryRunning(PLAN_ID, NODE);
    const first = await service.acquireResultLock(PLAN_ID, NODE, WINDOW_A).catch((e: unknown) => e);
    expect((first as ResultLockedError).details).toEqual({ reason: "summary_running" });
    editLockRegistry.clearSummaryRunning(PLAN_ID, NODE);
    await service.acquireResultLock(PLAN_ID, NODE, WINDOW_A);
    editLockRegistry.setSummaryRunning(PLAN_ID, NODE);
    const second = await service.acquireResultLock(PLAN_ID, NODE, WINDOW_B).catch((e: unknown) => e);
    expect((second as ResultLockedError).details).toEqual({ reason: "summary_running" });
    await expect(service.resultLock(PLAN_ID, NODE, WINDOW_B)).resolves.toEqual({ resultLock: "summary_running" });
  });

  it("unknown node is 404 for taking and checking; taking it in a read-only plan is 409 plan_read_only", async () => {
    const { service } = setup();
    const unknown = "01JDQ7Z8M3A6Y2W4X5V7T9R1N9";
    await expect(service.acquireResultLock(PLAN_ID, unknown, WINDOW_A)).rejects.toBeInstanceOf(NodeNotFoundError);
    await expect(service.resultLock(PLAN_ID, unknown, WINDOW_A)).rejects.toBeInstanceOf(NodeNotFoundError);
    const readOnly = setup("read_only");
    await expect(readOnly.service.acquireResultLock(PLAN_ID, NODE, WINDOW_A)).rejects.toBeInstanceOf(PlanReadOnlyError);
    await expect(readOnly.service.resultLock(PLAN_ID, NODE, WINDOW_A)).resolves.toEqual({ resultLock: "free" });
  });
});

describe("ResultService lock release (TechSpec 2.5 Freigabe, DER-62-05)", () => {
  const DRAFT = { draftId: "01JDQ7Z8M3A6Y2W4X5V7T9R1D1", content: "## Draft", createdAt: at };

  it("DER-62-05: a successful save frees the lock of the saving window; another window then takes it", async () => {
    const { service } = setup();
    await service.acquireResultLock(PLAN_ID, NODE, WINDOW_A);
    await service.saveResult(PLAN_ID, NODE, WINDOW_A, concept("Hybrid-Suche"));
    await expect(service.resultLock(PLAN_ID, NODE, WINDOW_A)).resolves.toEqual({ resultLock: "free" });
    await expect(service.resultLock(PLAN_ID, NODE, WINDOW_B)).resolves.toEqual({ resultLock: "free" });
    await expect(service.acquireResultLock(PLAN_ID, NODE, WINDOW_B)).resolves.toEqual({ resultLock: "mine" });
  });

  it("a save that fails keeps the lock of the window (empty content, write error)", async () => {
    const { service } = setup();
    await service.acquireResultLock(PLAN_ID, NODE, WINDOW_A);
    await expect(service.saveResult(PLAN_ID, NODE, WINDOW_A, concept("   "))).rejects.toBeInstanceOf(ValidationFailedError);
    await expect(service.resultLock(PLAN_ID, NODE, WINDOW_B)).resolves.toEqual({ resultLock: "other_window" });
    const failing = setup();
    failing.planRegistry.writeResultVersion = async () => {
      throw new Error("EIO");
    };
    await failing.service.acquireResultLock(PLAN_ID, NODE, WINDOW_A);
    await expect(failing.service.saveResult(PLAN_ID, NODE, WINDOW_A, concept("Hybrid-Suche"))).rejects.toThrow("EIO");
    await expect(failing.service.resultLock(PLAN_ID, NODE, WINDOW_B)).resolves.toEqual({ resultLock: "other_window" });
  });

  it("DER-62-05: discarding (DELETE …/result-lock) frees the lock of the holder, with and without an AI draft", async () => {
    const { service, aiDraftStore } = setup();
    await service.acquireResultLock(PLAN_ID, NODE, WINDOW_A);
    await service.releaseResultLock(PLAN_ID, NODE, WINDOW_A, { discardAiDraftId: null });
    await expect(service.resultLock(PLAN_ID, NODE, WINDOW_B)).resolves.toEqual({ resultLock: "free" });
    aiDraftStore.set(PLAN_ID, NODE, DRAFT);
    await service.acquireResultLock(PLAN_ID, NODE, WINDOW_B);
    await service.releaseResultLock(PLAN_ID, NODE, WINDOW_B, { discardAiDraftId: DRAFT.draftId });
    await expect(service.resultLock(PLAN_ID, NODE, WINDOW_A)).resolves.toEqual({ resultLock: "free" });
  });

  it("discarding from a window that does not hold the lock leaves the lock with its holder", async () => {
    const { service } = setup();
    await service.acquireResultLock(PLAN_ID, NODE, WINDOW_A);
    await service.releaseResultLock(PLAN_ID, NODE, WINDOW_B, { discardAiDraftId: null });
    await expect(service.resultLock(PLAN_ID, NODE, WINDOW_A)).resolves.toEqual({ resultLock: "mine" });
  });

  it("a discard rejected with 409 plan_read_only keeps the lock", async () => {
    const readOnly = setup("read_only");
    readOnly.editLockRegistry.acquire(PLAN_ID, NODE, WINDOW_A);
    readOnly.aiDraftStore.set(PLAN_ID, NODE, DRAFT);
    await expect(readOnly.service.releaseResultLock(PLAN_ID, NODE, WINDOW_A, { discardAiDraftId: DRAFT.draftId })).rejects.toBeInstanceOf(PlanReadOnlyError);
    expect(readOnly.editLockRegistry.view(PLAN_ID, NODE, WINDOW_B)).toBe("other_window");
  });
});

describe("ResultService.acquireResultLock by purpose (TechSpec 2.5 Sperre holen nach Zweck, 2.17; task #341)", () => {
  const DRAFT = { draftId: "01JDQ7Z8M3A6Y2W4X5V7T9R1D1", content: "## Draft", createdAt: at };
  const OLD_DRAFT_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R1D0";
  const UNKNOWN = "01JDQ7Z8M3A6Y2W4X5V7T9R1N9";
  const adopt = (discardAiDraftId: string | null) => ({ purpose: "adopt" as const, discardAiDraftId });
  const review = (aiDraftId: string) => ({ purpose: "review_ai_draft" as const, aiDraftId });
  const rejection = (promise: Promise<unknown>) => promise.then(() => expect.unreachable(), (e: unknown) => e);

  it("edit takes the lock and keeps an AI draft", async () => {
    const { service, aiDraftStore } = setup();
    aiDraftStore.set(PLAN_ID, NODE, DRAFT);
    await expect(service.acquireResultLock(PLAN_ID, NODE, WINDOW_A, { purpose: "edit" })).resolves.toEqual({ resultLock: "mine" });
    expect(aiDraftStore.get(PLAN_ID, NODE)).toEqual(DRAFT);
  });

  it("adopt without an AI draft and discardAiDraftId null is 200 mine, also when the window holds the lock already", async () => {
    const { service, editLockRegistry } = setup();
    await expect(service.acquireResultLock(PLAN_ID, NODE, WINDOW_A, adopt(null))).resolves.toEqual({ resultLock: "mine" });
    await expect(service.acquireResultLock(PLAN_ID, NODE, WINDOW_A, adopt(null))).resolves.toEqual({ resultLock: "mine" });
    expect(editLockRegistry.view(PLAN_ID, NODE, WINDOW_B)).toBe("other_window");
  });

  it("adopt with an AI draft and discardAiDraftId null or another id is 409 replace_confirmation_required {aiDraftId}; nothing changes", async () => {
    const { service, aiDraftStore, editLockRegistry } = setup();
    aiDraftStore.set(PLAN_ID, NODE, DRAFT);
    for (const discardAiDraftId of [null, OLD_DRAFT_ID]) {
      const error = await rejection(service.acquireResultLock(PLAN_ID, NODE, WINDOW_A, adopt(discardAiDraftId)));
      expect(error).toBeInstanceOf(ReplaceConfirmationRequiredError);
      expect((error as ReplaceConfirmationRequiredError).details).toEqual({ aiDraftId: DRAFT.draftId });
    }
    expect(aiDraftStore.get(PLAN_ID, NODE)).toEqual(DRAFT);
    expect(editLockRegistry.view(PLAN_ID, NODE, WINDOW_B)).toBe("free");
  });

  it("adopt with the id of the current AI draft is 200 mine and deletes exactly that draft", async () => {
    const { service, aiDraftStore, editLockRegistry } = setup();
    aiDraftStore.set(PLAN_ID, NODE, DRAFT);
    const other = { ...DRAFT, draftId: "01JDQ7Z8M3A6Y2W4X5V7T9R1D2" };
    aiDraftStore.set(PLAN_ID, ROOT, other);
    await expect(service.acquireResultLock(PLAN_ID, NODE, WINDOW_A, adopt(DRAFT.draftId))).resolves.toEqual({ resultLock: "mine" });
    expect(aiDraftStore.get(PLAN_ID, NODE)).toBeNull();
    expect(aiDraftStore.get(PLAN_ID, ROOT)).toEqual(other);
    expect(editLockRegistry.view(PLAN_ID, NODE, WINDOW_B)).toBe("other_window");
  });

  it("adopt with a set id but no AI draft any more is 409 ai_draft_gone; no lock is given", async () => {
    const { service, editLockRegistry } = setup();
    const error = await rejection(service.acquireResultLock(PLAN_ID, NODE, WINDOW_A, adopt(DRAFT.draftId)));
    expect(error).toBeInstanceOf(AiDraftGoneError);
    expect((error as AiDraftGoneError).details).toBeUndefined();
    expect(editLockRegistry.view(PLAN_ID, NODE, WINDOW_B)).toBe("free");
  });

  it("review_ai_draft with the current id is 200 mine and keeps the draft; another id or no draft is 409 ai_draft_gone without a lock", async () => {
    const { service, aiDraftStore, editLockRegistry } = setup();
    await expect(rejection(service.acquireResultLock(PLAN_ID, NODE, WINDOW_A, review(DRAFT.draftId)))).resolves.toBeInstanceOf(AiDraftGoneError);
    aiDraftStore.set(PLAN_ID, NODE, DRAFT);
    await expect(rejection(service.acquireResultLock(PLAN_ID, NODE, WINDOW_A, review(OLD_DRAFT_ID)))).resolves.toBeInstanceOf(AiDraftGoneError);
    expect(editLockRegistry.view(PLAN_ID, NODE, WINDOW_B)).toBe("free");
    await expect(service.acquireResultLock(PLAN_ID, NODE, WINDOW_A, review(DRAFT.draftId))).resolves.toEqual({ resultLock: "mine" });
    expect(aiDraftStore.get(PLAN_ID, NODE)).toEqual(DRAFT);
  });

  it("order of the checks: 404, plan_read_only, result_locked, then the purpose", async () => {
    const readOnly = setup("read_only");
    readOnly.aiDraftStore.set(PLAN_ID, NODE, DRAFT);
    readOnly.editLockRegistry.acquire(PLAN_ID, NODE, WINDOW_B);
    await expect(rejection(readOnly.service.acquireResultLock(PLAN_ID, UNKNOWN, WINDOW_A, adopt(null)))).resolves.toBeInstanceOf(NodeNotFoundError);
    await expect(rejection(readOnly.service.acquireResultLock(PLAN_ID, NODE, WINDOW_A, adopt(null)))).resolves.toBeInstanceOf(PlanReadOnlyError);

    const { service, aiDraftStore, editLockRegistry } = setup();
    aiDraftStore.set(PLAN_ID, NODE, DRAFT);
    editLockRegistry.acquire(PLAN_ID, NODE, WINDOW_B);
    for (const input of [adopt(null), adopt(DRAFT.draftId), review(OLD_DRAFT_ID)]) {
      const error = await rejection(service.acquireResultLock(PLAN_ID, NODE, WINDOW_A, input));
      expect((error as ResultLockedError).details).toEqual({ reason: "other_window" });
    }
    editLockRegistry.setSummaryRunning(PLAN_ID, NODE);
    const running = await rejection(service.acquireResultLock(PLAN_ID, NODE, WINDOW_B, adopt(DRAFT.draftId)));
    expect((running as ResultLockedError).details).toEqual({ reason: "summary_running" });
    expect(aiDraftStore.get(PLAN_ID, NODE)).toEqual(DRAFT);
  });
});

describe("ResultService.releaseResultLock with discardAiDraftId (TechSpec 2.5 Verwerfen auf dem Server; task #341)", () => {
  const DRAFT = { draftId: "01JDQ7Z8M3A6Y2W4X5V7T9R1D1", content: "## Draft", createdAt: at };
  const rejection = (promise: Promise<unknown>) => promise.then(() => expect.unreachable(), (e: unknown) => e);

  it("the holder discards the current AI draft: the draft is deleted and the lock is free", async () => {
    const { service, aiDraftStore, editLockRegistry } = setup();
    aiDraftStore.set(PLAN_ID, NODE, DRAFT);
    editLockRegistry.acquire(PLAN_ID, NODE, WINDOW_A);
    await service.releaseResultLock(PLAN_ID, NODE, WINDOW_A, { discardAiDraftId: DRAFT.draftId });
    expect(aiDraftStore.get(PLAN_ID, NODE)).toBeNull();
    expect(editLockRegistry.view(PLAN_ID, NODE, WINDOW_B)).toBe("free");
  });

  it("N-31: with a free lock the current AI draft is discarded; the draft is deleted and the lock stays free", async () => {
    const { service, aiDraftStore, editLockRegistry } = setup();
    aiDraftStore.set(PLAN_ID, NODE, DRAFT);
    await service.releaseResultLock(PLAN_ID, NODE, WINDOW_A, { discardAiDraftId: DRAFT.draftId });
    expect(aiDraftStore.get(PLAN_ID, NODE)).toBeNull();
    expect(editLockRegistry.view(PLAN_ID, NODE, WINDOW_A)).toBe("free");
  });

  it("from a window that does not hold the lock, or while a summary runs, it is 409 result_locked {reason}; nothing changes", async () => {
    const { service, aiDraftStore, editLockRegistry } = setup();
    aiDraftStore.set(PLAN_ID, NODE, DRAFT);
    editLockRegistry.acquire(PLAN_ID, NODE, WINDOW_A);
    const other = await rejection(service.releaseResultLock(PLAN_ID, NODE, WINDOW_B, { discardAiDraftId: DRAFT.draftId }));
    expect((other as ResultLockedError).details).toEqual({ reason: "other_window" });
    editLockRegistry.setSummaryRunning(PLAN_ID, NODE);
    const running = await rejection(service.releaseResultLock(PLAN_ID, NODE, WINDOW_A, { discardAiDraftId: DRAFT.draftId }));
    expect((running as ResultLockedError).details).toEqual({ reason: "summary_running" });
    editLockRegistry.clearSummaryRunning(PLAN_ID, NODE);
    expect(aiDraftStore.get(PLAN_ID, NODE)).toEqual(DRAFT);
    expect(editLockRegistry.view(PLAN_ID, NODE, WINDOW_A)).toBe("mine");
  });

  it("an id that is not the current AI draft is 409 ai_draft_gone; the draft and the lock stay", async () => {
    const { service, aiDraftStore, editLockRegistry } = setup();
    editLockRegistry.acquire(PLAN_ID, NODE, WINDOW_A);
    await expect(rejection(service.releaseResultLock(PLAN_ID, NODE, WINDOW_A, { discardAiDraftId: DRAFT.draftId }))).resolves.toBeInstanceOf(AiDraftGoneError);
    aiDraftStore.set(PLAN_ID, NODE, DRAFT);
    await expect(rejection(service.releaseResultLock(PLAN_ID, NODE, WINDOW_A, { discardAiDraftId: "01JDQ7Z8M3A6Y2W4X5V7T9R1D0" }))).resolves.toBeInstanceOf(AiDraftGoneError);
    expect(aiDraftStore.get(PLAN_ID, NODE)).toEqual(DRAFT);
    expect(editLockRegistry.view(PLAN_ID, NODE, WINDOW_A)).toBe("mine");
  });

  it("read-only is checked before the lock: 409 plan_read_only also from another window", async () => {
    const readOnly = setup("read_only");
    readOnly.editLockRegistry.acquire(PLAN_ID, NODE, WINDOW_A);
    await expect(rejection(readOnly.service.releaseResultLock(PLAN_ID, NODE, WINDOW_B, { discardAiDraftId: DRAFT.draftId }))).resolves.toBeInstanceOf(PlanReadOnlyError);
  });
});
