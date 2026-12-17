import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NodeDetailDto, SaveResultResponseDto, TreeNodeDto } from "../../src/shared/api-schemas";
import type { ApiClient } from "../../src/web/api/api-client";
import type { ResultEditor } from "../../src/web/screens/workspace/ResultEditor";
import { WorkspaceScreen } from "../../src/web/screens/workspace/WorkspaceScreen";
import { inputStore, resultEditKey, type ResultEdit } from "../../src/web/state/input-store";
import { planViewStore } from "../../src/web/state/plan-view-store";
import { windowStore } from "../../src/web/state/window-store";

// WorkspaceScreen ends `planViewStore.resultDialog` when UI-004 closes (TechSpec 2.5, 2.17 step 5): no stale state stays
// after "Discard draft" or a save. ResultEditor is replaced only to reach the callbacks that WorkspaceScreen gives it.

type EditorProps = Parameters<typeof ResultEditor>[0];
const shown = vi.hoisted(() => ({ editor: null as unknown }));
vi.mock("../../src/web/screens/workspace/ResultEditor", () => ({
  ResultEditor: (props: unknown) => {
    shown.editor = props;
    return null;
  },
}));
// The columns of UI-003 need a browser; the dialog is rendered beside them.
vi.mock("../../src/web/screens/workspace/WorkspaceLayout", () => ({ WorkspaceLayout: () => null }));

const PLAN = "01JPLAN0000000000000000000";
const ROOT = "01JROOT0000000000000000000";
const CHILD = "01JCH1LD000000000000000000";
const treeNode = (id: string, parentId: string | null): TreeNodeDto => ({
  id, parentId, depth: parentId === null ? 0 : 1, number: parentId === null ? null : "1", title: id, resultStatus: "open",
  childCount: parentId === null ? 1 : 0, descendantCount: parentId === null ? 1 : 0, hasAiDraft: false,
});
const nodes = [treeNode(ROOT, null), treeNode(CHILD, ROOT)];
const detail: NodeDetailDto = {
  node: { id: CHILD, parentId: ROOT, depth: 1, number: "1", title: "Child", objective: "" },
  result: null, backflow: [], chat: { chatId: null, entries: [] }, aiDraft: null, suggestions: null, resultLock: "mine", aiRequest: null, readOnly: null,
};
const edit: ResultEdit = { text: "x", basis: "empty", aiDraftId: null, originalText: "" };

/** Shows CHILD with an edit and the dialog state, as after "Use in result"; returns the callbacks of UI-004. */
function openEditor(current: ResultEdit = edit, api = {} as ApiClient): EditorProps {
  planViewStore.startLoading(PLAN);
  planViewStore.setLoaded({ planId: PLAN, title: "Plan", createdAt: "2026-11-30T10:00:00.000Z", readOnly: null, nodes });
  planViewStore.select(CHILD);
  planViewStore.setNode(PLAN, detail);
  inputStore.set(resultEditKey(PLAN, CHILD), JSON.stringify(current));
  planViewStore.openResultDialog(PLAN, CHILD, "edit");
  renderToStaticMarkup(<WorkspaceScreen api={api} connected planId={PLAN} folderName="rag" />);
  return shown.editor as EditorProps;
}
const saved: SaveResultResponseDto = {
  result: { versionId: "01JRESULT00000000000000000", status: "concept", content: "x", savedAt: "2026-12-14T08:00:00.000Z" },
  backflow: [],
  tree: nodes,
};

describe("WorkspaceScreen: closing UI-004 ends resultDialog", () => {
  beforeEach(() => {
    shown.editor = null;
  });

  it("after discarding and after saving", () => {
    for (const end of [(editor: EditorProps) => editor.onDiscarded(), (editor: EditorProps) => editor.onSaved(saved)]) {
      const editor = openEditor();
      expect(planViewStore.getState().resultDialog).toEqual({ nodeId: CHILD, mode: "edit" });
      end(editor);
      expect(planViewStore.getState().resultDialog).toBeNull();
      expect(inputStore.get(resultEditKey(PLAN, CHILD))).toBe("");
    }
  });

  it("a late save answer of a node that is no longer selected leaves the dialog of the shown node open", () => {
    const editor = openEditor();
    planViewStore.select(ROOT);
    planViewStore.openResultDialog(PLAN, ROOT, "edit");
    editor.onSaved(saved);
    expect(planViewStore.getState().resultDialog).toEqual({ nodeId: ROOT, mode: "edit" });
  });

  // TechSpec 2.5 "Schließen von UI-004" (DER-355-03, AL-16).
  const unchanged: ResultEdit = { text: "x", basis: "saved", aiDraftId: null, originalText: "x" };
  it.each([
    ["a changed text keeps the edit", { ...unchanged, text: "y" }, false, true],
    ["a text from Use in result keeps it before the first input", { ...unchanged, adoptedFrom: { messageId: "M", at: "2026-12-14T09:31:00.000Z" } }, false, true],
    ["an unchanged text ends it", unchanged, false, false],
    ["an unchanged AI draft ends it", { ...unchanged, basis: "ai_draft", aiDraftId: "D" }, false, false],
    ["after MSG-017 in the dialog also a changed text ends it", { ...unchanged, basis: "ai_draft", aiDraftId: "D", text: "y" }, true, false],
  ] as const)("Close: %s", (_, current, draftGone, kept) => {
    const api = { delete: vi.fn().mockResolvedValue({}), get: vi.fn().mockResolvedValue(detail) };
    openEditor(current, api as unknown as ApiClient).onClose(draftGone);
    expect(planViewStore.getState().resultDialog).toBeNull();
    expect(inputStore.hasResultEdit(PLAN, CHILD)).toBe(kept);
    if (kept) expect(api.delete).not.toHaveBeenCalled();
    else expect(api.delete).toHaveBeenCalledExactlyOnceWith(`/api/plans/${PLAN}/nodes/${CHILD}/result-lock`, expect.anything(), { discardAiDraftId: null });
  });

  it("Close while a summary of the node runs keeps an unchanged edit and its lock", () => {
    const api = { delete: vi.fn() };
    const running = { requestId: "R", planId: PLAN, nodeId: CHILD, nodeNumber: "1", nodeTitle: "Child", kind: "summarize" as const };
    windowStore.aiRequestStarted(running);
    try {
      openEditor(unchanged, api as unknown as ApiClient).onClose(false);
      expect(inputStore.hasResultEdit(PLAN, CHILD)).toBe(true);
      expect(api.delete).not.toHaveBeenCalled();
    } finally {
      windowStore.aiRequestFinished({ requestId: "R", planId: PLAN, nodeId: CHILD, kind: "summarize", outcome: "failed", cause: "network", saved: false, reason: null });
    }
  });
});

describe("WorkspaceScreen.onOwnRequestSubmitting (TechSpec 2.6, F-BAN-01, DER-372-01)", () => {
  it("drops MSG-016 of the node the request is for and keeps that of another node or plan", () => {
    const { onOwnRequestSubmitting } = openEditor();
    const failure = { planId: PLAN, nodeId: CHILD, cause: "usage_limit" as const, reason: null };
    windowStore.setSummaryFailure(failure);
    onOwnRequestSubmitting(PLAN, ROOT);
    onOwnRequestSubmitting("01JPLAN0000000000000000001", CHILD);
    expect(windowStore.getState().summaryFailure).toEqual(failure);
    onOwnRequestSubmitting(PLAN, CHILD);
    expect(windowStore.getState().summaryFailure).toBeNull();
  });
});
