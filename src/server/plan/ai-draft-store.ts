// AI drafts of the instance (TechSpec 2.10 "KI-Entwurf", 3.3; REQ-073): at most one per node, in memory only, visible
// in every window. A draft ends when an edit with `basis: "ai_draft"` and its id is saved or discarded (TechSpec 2.5),
// when a new summary replaces it, when its node is deleted (TechSpec 2.4 "Löschen" (3)) or when Ramifold ends.

export type AiDraft = { draftId: string; content: string; createdAt: string };

export class AiDraftStore {
  private readonly drafts = new Map<string, AiDraft>();

  get(planId: string, nodeId: string): AiDraft | null {
    return this.drafts.get(keyOf(planId, nodeId)) ?? null;
  }

  /** Node IDs with a draft in this plan. */
  nodeIdsWithDraft(planId: string): ReadonlySet<string> {
    const prefix = `${planId}/`;
    return new Set([...this.drafts.keys()].filter((key) => key.startsWith(prefix)).map((key) => key.slice(prefix.length)));
  }

  /** Sets the draft of the node; an existing one is replaced. */
  set(planId: string, nodeId: string, draft: AiDraft): void {
    this.drafts.set(keyOf(planId, nodeId), draft);
  }

  /** Removes the draft of the node only if it is still the draft `draftId`; true if one was removed. */
  delete(planId: string, nodeId: string, draftId: string): boolean {
    const key = keyOf(planId, nodeId);
    if (this.drafts.get(key)?.draftId !== draftId) return false;
    return this.drafts.delete(key);
  }

  /** Drops the drafts of deleted nodes (TechSpec 2.4 "Löschen" (3), DER-28-06); drafts of other nodes stay. */
  discardNodes(planId: string, nodeIds: Iterable<string>): void {
    for (const nodeId of nodeIds) this.drafts.delete(keyOf(planId, nodeId));
  }
}

function keyOf(planId: string, nodeId: string): string {
  return `${planId}/${nodeId}`;
}
