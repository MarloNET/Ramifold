import { newId } from "../ids";

// Open suggestions per node (TechSpec 2.9, 3.3, REQ-037 to REQ-040): only in the memory of the instance, so every
// window sees them (REQ-071). They live until they are accepted or discarded, new suggestions are requested, the node
// is deleted or Ramifold stops.

/** An open suggestion; `similarNodeId`: the existing node the AI finds similar (#529), kept as id because numbers move. */
export type OpenSuggestion = { suggestionId: string; title: string; objective: string; similarNodeId: string | null };

export class SuggestionStore {
  private readonly byNode = new Map<string, OpenSuggestion[]>();

  /** The open suggestions of the node in the order of the AI; empty if there are none. */
  list(planId: string, nodeId: string): OpenSuggestion[] {
    return [...(this.byNode.get(key(planId, nodeId)) ?? [])];
  }

  /** Replaces all open suggestions of the node; each new one gets a `suggestionId` (ULID). Empty: discards them all. */
  replace(planId: string, nodeId: string, suggestions: readonly { title: string; objective: string; similarNodeId?: string | null }[]): void {
    if (suggestions.length === 0) {
      this.byNode.delete(key(planId, nodeId));
      return;
    }
    this.byNode.set(
      key(planId, nodeId),
      suggestions.map(({ title, objective, similarNodeId = null }) => ({ suggestionId: newId(), title, objective, similarNodeId })),
    );
  }

  /** Removes the given suggestions of the node (accepted or discarded); the rest keeps its order. */
  remove(planId: string, nodeId: string, suggestionIds: readonly string[]): void {
    const rest = this.list(planId, nodeId).filter((suggestion) => !suggestionIds.includes(suggestion.suggestionId));
    if (rest.length === 0) this.byNode.delete(key(planId, nodeId));
    else this.byNode.set(key(planId, nodeId), rest);
  }

  /** Drops the open suggestions of deleted nodes (TechSpec 2.4 "Löschen" (3), DER-28-06); other nodes keep theirs. */
  discardNodes(planId: string, nodeIds: Iterable<string>): void {
    for (const nodeId of nodeIds) this.byNode.delete(key(planId, nodeId));
  }
}

function key(planId: string, nodeId: string): string {
  return `${planId}/${nodeId}`;
}
