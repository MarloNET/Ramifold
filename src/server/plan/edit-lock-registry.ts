// Result locks per node (TechSpec 2.5 "Bearbeitungssperre", 2.10, 3.3; REQ-071, REQ-073), in memory only: they belong
// to the instance and are empty after a restart. One lock per result (key `planId/nodeId`) with the `windowId` of the
// window that took it with "Edit result" or "Review AI draft" (states `free`, `held`, `releasing`). Independent of it,
// the flag `summaryRunning`: while a summary runs for a node, its result is `summary_running` for every window, and
// that takes precedence over the lock of a window. Reading never waits for the WriteQueue. Deleting a node drops its
// lock; releasing a held lock after saving, discarding and after the end of the window's SSE stream (`releasing`)
// follows with task #137.

export type ResultLockView = "free" | "mine" | "other_window" | "summary_running";

/** A lock held by a window; `releasing` once its SSE stream ended, until the release delay passed (TechSpec 2.5). */
type EditLock = { windowId: string; state: "held" | "releasing" };

export class EditLockRegistry {
  private readonly summaries = new Set<string>();
  private readonly locks = new Map<string, EditLock>();

  /** Set by SummaryService once the summary request of the node holds the slot (TechSpec 2.10 "Während der Anfrage"). */
  setSummaryRunning(planId: string, nodeId: string): void {
    this.summaries.add(keyOf(planId, nodeId));
  }

  /** Cleared by SummaryService at the end of the request, before the slot is freed, and when the start fails. */
  clearSummaryRunning(planId: string, nodeId: string): void {
    this.summaries.delete(keyOf(planId, nodeId));
  }

  /**
   * POST …/result-lock (TechSpec 2.5, transition `free → held`): window `windowId` takes the lock unless a summary runs
   * for the node or another window holds it; answers with the view of the window afterwards (`mine` once it holds it).
   */
  acquire(planId: string, nodeId: string, windowId: string): ResultLockView {
    const view = this.view(planId, nodeId, windowId);
    if (view === "free") this.locks.set(keyOf(planId, nodeId), { windowId, state: "held" });
    return view === "free" ? "mine" : view;
  }

  /**
   * `resultLock` of the node from the view of window `windowId` (TechSpec 2.5): `summary_running` takes precedence, then
   * `mine` or `other_window` while a window holds the lock, else `free`.
   */
  view(planId: string, nodeId: string, windowId: string): ResultLockView {
    const key = keyOf(planId, nodeId);
    if (this.summaries.has(key)) return "summary_running";
    const lock = this.locks.get(key);
    if (lock === undefined) return "free";
    return lock.windowId === windowId ? "mine" : "other_window";
  }

  /** Drops the locks of deleted nodes (TechSpec 2.4 "Löschen" (3), 2.5 "held → free: Knoten gelöscht", DER-28-06). */
  discardNodes(planId: string, nodeIds: Iterable<string>): void {
    for (const nodeId of nodeIds) {
      this.summaries.delete(keyOf(planId, nodeId));
      this.locks.delete(keyOf(planId, nodeId));
    }
  }
}

function keyOf(planId: string, nodeId: string): string {
  return `${planId}/${nodeId}`;
}
