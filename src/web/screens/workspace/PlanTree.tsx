import { useLayoutEffect, useMemo, useRef, useSyncExternalStore, type KeyboardEvent } from "react";
import { Button, Tree, TreeItem, TreeItemContent, type Key, type TreeItemContentRenderProps } from "react-aria-components";
import type { TreeNodeDto } from "../../../shared/api-schemas";
import { Icon, type IconName } from "../../components/Icon";
import { inputStore, resultEditKey } from "../../state/input-store";
import { aiRequestIn, useServerDown, useWindowState } from "../../state/window-store";
import { messages } from "../../text/messages";
import { hiddenCount, treeRowName, treeRowNumber, treeRowTooltipText } from "./tree-row-text";
import { TreeRowTooltip } from "./TreeRowTooltip";

// The tree of UI-003 (TechSpec 2.16 "Baumzeile", 2.4; ARIA tree pattern of React Aria `Tree`, role treegrid): per row
// the expand arrow (only with children), number (from level 4 on its last three parts, `treeRowNumber`), title (at most
// two lines, then shortened with "…") and the status symbol; the accessible name of the row comes from
// `treeRowName`. One tab stop, arrow keys, Home/End, Enter selects the node.
// A collapsed node shows "+n" (all hidden descendants, REQ-009); the expansion state lives only in `planViewStore`.
// The node in which an AI request of the instance runs shows the mark "AI running" (symbol `ai-running` and text) before
// the status symbol, in every window, until `ai_request_finished` (DER-44-02). "Draft" marks an instance AI draft or
// this window's result edit (DER-58-01). server-down (TechSpec 2.2): opening a node needs Ramifold, so every row is
// `aria-disabled` for selection; the rows stay focusable and can be expanded and collapsed to read the loaded tree.
// `compact` (collapsed tree area of 52 px, TechSpec 2.19 "Eingeklappt"): every row shows only its status symbol (CSS)
// and stays a `row` with its full accessible name and keyboard use. The tooltip of every row reads "<full number> <full
// title> · <status word>".

const STATUS_ICON: Record<TreeNodeDto["resultStatus"], IconName> = {
  open: "status-none",
  concept: "status-concept",
  fixed: "status-fixed",
};

export function PlanTree(props: {
  planId: string;
  nodes: readonly TreeNodeDto[];
  selectedNodeId: string | null;
  expandedIds: ReadonlySet<string>;
  onSelect: (nodeId: string) => void;
  onExpandedChange: (expandedIds: ReadonlySet<string>) => void;
  compact?: boolean;
}) {
  const { planId, nodes, selectedNodeId, expandedIds, onSelect, onExpandedChange, compact = false } = props;
  useSyncExternalStore(inputStore.subscribe, inputStore.getVersion, inputStore.getVersion);
  const runningNodeId = useWindowState((s) => aiRequestIn(s.aiRequest, planId)?.nodeId ?? null);
  const serverDown = useServerDown();
  const disabledKeys = useMemo(() => (serverDown ? nodes.map((node) => node.id) : []), [serverDown, nodes]);
  const treeRef = useRef<HTMLDivElement>(null);
  // React Aria sets `aria-disabled` only with `disabledBehavior="all"`, which also takes the rows out of the focus; the
  // rows must stay focusable to read the tree, so the attribute is set here (rows shown after expanding included).
  useLayoutEffect(() => {
    for (const row of treeRef.current?.querySelectorAll('[role="row"]') ?? []) {
      if (serverDown) row.setAttribute("aria-disabled", "true");
      else row.removeAttribute("aria-disabled");
    }
  });
  const childrenOf = useMemo(() => {
    const map = new Map<string | null, TreeNodeDto[]>();
    for (const node of nodes) map.set(node.parentId, [...(map.get(node.parentId) ?? []), node]);
    return map;
  }, [nodes]);

  const renderItem = (node: TreeNodeDto) => {
    const draft = node.hasAiDraft || inputStore.get(resultEditKey(planId, node.id)) !== "";
    return (
    <TreeItem
      key={node.id}
      id={node.id}
      textValue={treeRowName({ ...node, draft, hiddenCount: hiddenCount(node, expandedIds.has(node.id)), aiRunning: node.id === runningNodeId })}
      className="tree-row"
      data-root={node.parentId === null || undefined}
      style={compact ? undefined : { paddingInlineStart: `${rowIndent(node.depth)}px` }}
    >
      <TreeItemContent>
        {(state) => (
          <PlanTreeRow node={node} state={state} draft={draft} hidden={hiddenCount(node, expandedIds.has(node.id))} aiRunning={node.id === runningNodeId} />
        )}
      </TreeItemContent>
      {(childrenOf.get(node.id) ?? []).map(renderItem)}
    </TreeItem>
  );
  };

  return (
    // Only for the key → on an expanded row (see `focusFirstChild`); all other keys are React Aria's.
    <div ref={treeRef} onKeyDownCapture={focusFirstChild}>
      <Tree
        className="plan-tree"
        data-compact={compact || undefined}
        aria-label={messages["UI-003.plan"]}
        selectionMode="single"
        disallowEmptySelection
        disabledKeys={disabledKeys}
        disabledBehavior="selection"
        selectedKeys={selectedNodeId === null ? [] : [selectedNodeId]}
        onSelectionChange={(keys) => {
          if (keys === "all") return;
          const [key] = keys;
          if (key !== undefined) onSelect(String(key));
        }}
        expandedKeys={expandedIds as Set<Key>}
        onExpandedChange={(keys) => onExpandedChange(new Set([...keys].map(String)))}
      >
        {(childrenOf.get(null) ?? []).map(renderItem)}
      </Tree>
    </div>
  );
}

/**
 * Indent of a row in px: 16 px per level up to level 3, then 4 px, and from level 5 on no more: there is no
 * maximum depth, and a word like "Kopfzeilen" needs its room beside the number in the 260 px column (#544).
 */
const rowIndent = (depth: number) => 8 + Math.min(depth * 16, 36 + depth * 4, 56);

/**
 * → on an expanded row moves the focus to its first child (UI-003 "→ aufklappen bzw. in Kind", DER-19-05). React Aria
 * expands a collapsed row with → but moves the focus into the row (to the arrow) when it is already expanded.
 */
function focusFirstChild(event: KeyboardEvent<HTMLDivElement>) {
  if (event.key !== "ArrowRight" || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const row = event.target as HTMLElement;
  if (row.getAttribute("role") !== "row" || row.getAttribute("aria-expanded") !== "true") return;
  const next = row.nextElementSibling;
  if (!(next instanceof HTMLElement) || Number(next.getAttribute("aria-level")) !== Number(row.getAttribute("aria-level")) + 1) return;
  event.preventDefault();
  event.stopPropagation();
  // React Aria takes the focused row over from the focus event.
  next.focus();
}

function PlanTreeRow(props: {
  node: TreeNodeDto;
  state: TreeItemContentRenderProps;
  draft: boolean;
  hidden: number;
  aiRunning: boolean;
}) {
  const { node, state, draft, hidden, aiRunning } = props;
  const titleRef = useRef<HTMLSpanElement>(null);
  return (
    <>
      {state.hasChildItems ? (
        // Not a focus stop of its own: React Aria takes the arrow out of the tab order of the tree.
        <Button
          slot="chevron"
          className="tree-row__chevron"
          aria-label={messages[state.isExpanded ? "UI-003.collapse" : "UI-003.expand"]}
        >
          <Icon name={state.isExpanded ? "collapse" : "expand"} size="compact" />
        </Button>
      ) : (
        <span className="tree-row__chevron" />
      )}
      {node.number !== null && <span className="tree-row__number">{treeRowNumber(node.number)}</span>}
      <span ref={titleRef} className="tree-row__title">
        {node.title}
      </span>
      {/* In the accessible name of the row (`treeRowName`); hidden here so that it is not announced twice. */}
      {hidden > 0 && (
        <span className="tree-row__hidden" aria-hidden="true">
          +{hidden}
        </span>
      )}
      {aiRunning && (
        <span className="tree-row__ai-running" aria-hidden="true">
          <Icon name="ai-running" size="compact" />
          {messages["UI-003.aiRunning"]}
        </span>
      )}
      <span className="tree-row__status" data-status={node.resultStatus}>
        <Icon name={STATUS_ICON[node.resultStatus]} size="compact" />
      </span>
      {draft && <span className="tree-row__draft" aria-hidden="true"><Icon name="draft" size="compact" />{messages["UI-003.draft"]}</span>}
      <TreeRowTooltip
        isHovered={state.isHovered}
        isFocusVisible={state.isFocusVisible}
        titleRef={titleRef}
        text={treeRowTooltipText(node)}
      />
    </>
  );
}
