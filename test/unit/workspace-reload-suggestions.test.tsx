import { isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import type { NodeDetailDto, PlanViewDto, SuggestionDto, TreeNodeDto } from "../../src/shared/api-schemas";
import type { ApiClient } from "../../src/web/api/api-client";
import { SuggestionsPanel } from "../../src/web/screens/workspace/SuggestionsPanel";
import type { WorkspaceLayout } from "../../src/web/screens/workspace/WorkspaceLayout";
import { WorkspaceScreen } from "../../src/web/screens/workspace/WorkspaceScreen";
import { planViewStore } from "../../src/web/state/plan-view-store";
import { windowStore } from "../../src/web/state/window-store";

// Bug #493 (REQ-071; UI-005 "Add selected" after `suggestion_not_found`, TechSpec 2.9): the reload of tree and suggestions
// keeps a newer state of the node that arrived before its own answer. WorkspaceLayout is replaced only to reach the chat
// column, SuggestionsPanel only to reach its `onReload`.

const layout = vi.hoisted(() => ({ props: null as unknown }));
vi.mock("../../src/web/screens/workspace/WorkspaceLayout", () => ({
  WorkspaceLayout: (props: unknown) => {
    layout.props = props;
    return null;
  },
}));
vi.mock("../../src/web/screens/workspace/SuggestionsPanel", () => ({ SuggestionsPanel: () => null }));

const PLAN = "01JPLAN0000000000000000000";
const ROOT = "01JROOT0000000000000000000";
const CHILD = "01JCH1LD000000000000000000";
const treeNode = (id: string, parentId: string | null): TreeNodeDto => ({
  id, parentId, depth: parentId === null ? 0 : 1, number: parentId === null ? null : "1", title: id, resultStatus: "open",
  childCount: parentId === null ? 1 : 0, descendantCount: parentId === null ? 1 : 0, hasAiDraft: false,
});
const view: PlanViewDto = { planId: PLAN, title: "Plan", createdAt: "2026-11-30T10:00:00.000Z", readOnly: null, nodes: [treeNode(ROOT, null), treeNode(CHILD, ROOT)] };
const suggestion = (n: number): SuggestionDto => ({ suggestionId: `suggestion-${n}`, title: `S${n}`, objective: "", similarNode: null });
const detail = (suggestions: SuggestionDto[]): NodeDetailDto => ({
  node: { id: CHILD, parentId: ROOT, depth: 1, number: "1", title: "Child", objective: "" },
  result: null, backflow: [], chat: { chatId: null, entries: [] }, aiDraft: null, suggestions, resultLock: "free", aiRequest: null, readOnly: null,
});

/** The element of type `type` among the elements of `node`, without rendering components. */
function findElement(node: ReactNode, type: unknown): { props: Record<string, unknown> } | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findElement(child as ReactNode, type);
      if (found !== null) return found;
    }
    return null;
  }
  if (!isValidElement(node)) return null;
  const element = node as { type: unknown; props: Record<string, unknown> };
  return element.type === type ? element : findElement(element.props.children as ReactNode, type);
}

it("bug #493 (UI-005): a late answer to the reload of the suggestions does not replace a newer state of the node", async () => {
  planViewStore.startLoading(PLAN);
  planViewStore.setLoaded(view);
  planViewStore.select(CHILD);
  planViewStore.setNode(PLAN, detail([suggestion(1), suggestion(2), suggestion(3)]));
  // The suggestion request of the node runs, so that the chat column holds UI-005.
  windowStore.aiRequestStarted({ requestId: "01JREQUEST0000000000000000", planId: PLAN, nodeId: CHILD, nodeNumber: "1", nodeTitle: "Child", kind: "suggest" });

  let answerOlder!: (value: NodeDetailDto) => void;
  const get = vi.fn((url: string) => (url.endsWith(`/nodes/${CHILD}`) ? new Promise((resolve) => (answerOlder = resolve)) : Promise.resolve(view)));
  renderToStaticMarkup(<WorkspaceScreen api={{ get } as unknown as ApiClient} connected planId={PLAN} folderName="rag" />);
  const chat = (layout.props as Parameters<typeof WorkspaceLayout>[0]).chat(undefined);
  const panel = findElement(chat, SuggestionsPanel);
  expect(panel).not.toBeNull();

  const reloaded = (panel!.props.onReload as () => Promise<readonly SuggestionDto[] | null>)();
  expect(get).toHaveBeenCalledWith(`/api/plans/${PLAN}/nodes/${CHILD}`, expect.anything());
  const newer = detail([suggestion(3)]);
  planViewStore.setNode(PLAN, newer, planViewStore.nodeLoadStarted());
  answerOlder(detail([suggestion(2), suggestion(3)]));

  expect(await reloaded).toEqual([suggestion(3)]);
  expect(planViewStore.getState().node?.suggestions).toEqual([suggestion(3)]);
});
