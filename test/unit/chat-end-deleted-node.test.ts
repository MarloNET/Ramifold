import { describe, expect, it, vi } from "vitest";
import { chatEndedOnDeletedNode } from "../../src/web/screens/workspace/WorkspaceScreen";

// DER-61-04, TechSpec 2.7 "Ende des Laufs (Chat)", row "Knoten gelöscht": MSG-004 only if the window shows the node.

function views(shown: boolean) {
  return { showsNode: vi.fn().mockReturnValue(shown), nodeGone: vi.fn() };
}

describe("chatEndedOnDeletedNode", () => {
  it("reports the deleted node (MSG-004) when the window shows it", () => {
    const store = views(true);
    chatEndedOnDeletedNode(store, "plan", "node", { reason: "node_deleted" });
    expect(store.showsNode).toHaveBeenCalledWith("plan", "node");
    expect(store.nodeGone).toHaveBeenCalledWith("plan", "node");
  });

  it("reports nothing when the window shows another node", () => {
    const store = views(false);
    chatEndedOnDeletedNode(store, "plan", "node", { reason: "node_deleted" });
    expect(store.nodeGone).not.toHaveBeenCalled();
  });

  it("reports nothing for an end without reason node_deleted", () => {
    const store = views(true);
    chatEndedOnDeletedNode(store, "plan", "node", { reason: null });
    expect(store.nodeGone).not.toHaveBeenCalled();
  });
});
