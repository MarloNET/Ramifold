import { systemClock, type TimerClock } from "../clock";

// Result locks per node (TechSpec 2.5 "Bearbeitungssperre", 2.10, 3.3; REQ-071, REQ-073), in memory only: they belong
// to the instance and are empty after a restart. One lock per result (key `planId/nodeId`) with the `windowId` of the
// window that took it with "Edit result" or "Review AI draft" (states `free`, `held`, `releasing`). Independent of it,
// the flag `summaryRunning`: while a summary runs for a node, its result is `summary_running` for every window, and
// that takes precedence over the lock of a window. Reading never waits for the WriteQueue. The lock is free again
// after saving or discarding (`release` by the holder) and when the node is deleted; once the SSE stream of the window
// ended (`windowClosed`), its locks are `releasing` and free `RESULT_LOCK_RELEASE_DELAY_MS` later. A window never comes
// back (window ids are never reused), the delay only absorbs short sequences on closing.

/** Delay between the end of a window's SSE stream and the release of its locks (TechSpec 2.5; baseline: at most ~15 s). */
export const RESULT_LOCK_RELEASE_DELAY_MS = 2000;

export type ResultLockView = "free" | "mine" | "other_window" | "summary_running";

/** A lock held by a window; `releasing` once its SSE stream ended, until the release delay passed (TechSpec 2.5). */
type EditLock = { windowId: string; state: "held" | "releasing" };

export class EditLockRegistry {
  private readonly summaries = new Set<string>();
  private readonly locks = new Map<string, EditLock>();

  constructor(private readonly clock: Pick<TimerClock, "setTimeout"> = systemClock) {}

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

  /** Transition `held → free` after saving or discarding (TechSpec 2.5): only the window that holds the lock frees it. */
  release(planId: string, nodeId: string, windowId: string): void {
    const key = keyOf(planId, nodeId);
    if (this.locks.get(key)?.windowId === windowId) this.locks.delete(key);
  }

  /**
   * Reported by WindowHub when the SSE stream of window `windowId` ended (TechSpec 2.2, 2.5): its locks become
   * `releasing`, still held against other windows, and are free after `RESULT_LOCK_RELEASE_DELAY_MS`. A lock that was
   * dropped meanwhile (node deleted) and taken by another window stays with that window.
   */
  windowClosed(windowId: string): void {
    const releasing = [...this.locks].filter(([, lock]) => lock.windowId === windowId);
    if (releasing.length === 0) return;
    for (const [, lock] of releasing) lock.state = "releasing";
    this.clock.setTimeout(() => {
      for (const [key, lock] of releasing) if (this.locks.get(key) === lock) this.locks.delete(key);
    }, RESULT_LOCK_RELEASE_DELAY_MS);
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
