// Result locks per node (TechSpec 2.5 "Bearbeitungssperre", 2.10, 3.3; REQ-071, REQ-073), in memory only. So far
// only the flag `summaryRunning`: while a summary runs for a node, its result is `summary_running` for every window.
// The lock held by a window ("Edit result", release after the end of its SSE stream) follows with feature #12.

export type ResultLockView = "free" | "summary_running";

export class EditLockRegistry {
  private readonly summaries = new Set<string>();

  /** Set by SummaryService once the summary request of the node holds the slot (TechSpec 2.10 "Während der Anfrage"). */
  setSummaryRunning(planId: string, nodeId: string): void {
    this.summaries.add(keyOf(planId, nodeId));
  }

  /** Cleared by SummaryService at the end of the request, before the slot is freed, and when the start fails. */
  clearSummaryRunning(planId: string, nodeId: string): void {
    this.summaries.delete(keyOf(planId, nodeId));
  }

  /** `resultLock` of the node from the view of any window (TechSpec 2.5: `summary_running` takes precedence). */
  view(planId: string, nodeId: string): ResultLockView {
    return this.summaries.has(keyOf(planId, nodeId)) ? "summary_running" : "free";
  }

  /** Drops the locks of deleted nodes (TechSpec 2.4 "Löschen" (3), 2.5 "held → free: Knoten gelöscht", DER-28-06). */
  discardNodes(planId: string, nodeIds: Iterable<string>): void {
    for (const nodeId of nodeIds) this.summaries.delete(keyOf(planId, nodeId));
  }
}

function keyOf(planId: string, nodeId: string): string {
  return `${planId}/${nodeId}`;
}
