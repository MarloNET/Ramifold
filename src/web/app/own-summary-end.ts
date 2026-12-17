import { nodeDetailSchema, releaseResultLockResponseSchema, resultLockResponseSchema } from "../../shared/api-schemas";
import { ApiError, type ApiClient } from "../api/api-client";
import { resultEditKey, type InputStore, type ResultEdit } from "../state/input-store";
import type { PlanViewStore } from "../state/plan-view-store";
import type { WindowStore } from "../state/window-store";

type Dependencies = {
  windowStore: Pick<WindowStore, "onOwnRequestEnded" | "setSummaryFailure">;
  planViewStore: Pick<PlanViewStore, "showsNode" | "nodeLoadStarted" | "setNode" | "openResultDialog">;
  inputStore: Pick<InputStore, "hasResultEdit" | "set">;
  api: Pick<ApiClient, "get" | "post" | "delete">;
};

/** Handles own summaries even while no workspace is mounted (TechSpec 2.10). */
export function registerOwnSummaryEnd({ windowStore, planViewStore, inputStore, api }: Dependencies): () => void {
  return windowStore.onOwnRequestEnded(async ({ kind, planId, nodeId }, { outcome, cause, reason }) => {
    if (kind !== "summarize") return;

    const shown = planViewStore.showsNode(planId, nodeId);
    if (reason === "node_deleted" || outcome === "failed") {
      if (shown) windowStore.setSummaryFailure({ planId, nodeId, cause, reason });
      return;
    }
    if (outcome !== "complete") return;

    const url = `/api/plans/${planId}/nodes/${nodeId}`;
    const lockUrl = `${url}/result-lock`;
    const key = resultEditKey(planId, nodeId);
    const hadEdit = inputStore.hasResultEdit(planId, nodeId);
    const releaseLock = () =>
      api.delete(lockUrl, releaseResultLockResponseSchema, { discardAiDraftId: null }).catch(() => undefined);

    if (!shown) {
      if (hadEdit) {
        inputStore.set(key, "");
        await releaseLock();
      }
      return;
    }

    let acquiredLock = false;
    if (!hadEdit) {
      try {
        await api.post(lockUrl, resultLockResponseSchema, {});
        acquiredLock = true;
      } catch (error) {
        // A deleted node needs nothing more (2.4). Otherwise, the detail shows the actual lock state, also after a refusal.
        if (error instanceof ApiError && error.status === 404) return;
      }
    }

    try {
      const load = planViewStore.nodeLoadStarted();
      const detail = await api.get(url, nodeDetailSchema);
      if (!planViewStore.showsNode(planId, nodeId)) {
        if (hadEdit) inputStore.set(key, "");
        if (hadEdit || acquiredLock) await releaseLock();
        return;
      }

      const draft = detail.aiDraft;
      if (draft === null && acquiredLock) {
        const released = await releaseLock();
        planViewStore.setNode(planId, released ? { ...detail, resultLock: "free" } : detail, load);
        return;
      }
      if (draft !== null && (hadEdit || acquiredLock)) {
        const edit: ResultEdit = { text: draft.content, basis: "ai_draft", aiDraftId: draft.draftId, originalText: draft.content };
        inputStore.set(key, JSON.stringify(edit));
        planViewStore.setNode(planId, detail, load);
        // UI-004 shows the new AI draft in edit mode, also if it was closed or in read mode before.
        planViewStore.openResultDialog(planId, nodeId, "edit");
        return;
      }
      planViewStore.setNode(planId, detail, load);
    } catch (error) {
      // A deleted node no longer has a lock. For other load failures, release any newly acquired lock.
      if (acquiredLock && !(error instanceof ApiError && error.status === 404)) await releaseLock();
    }
  });
}
