import type { ReactNode } from "react";
import { Link } from "react-aria-components";
import { Icon } from "../../components/Icon";
import { STATUS_BADGE_ICON } from "../../components/StatusBadge";
import { planViewStore, usePlanViewState } from "../../state/plan-view-store";
import { useServerDown } from "../../state/window-store";
import { STATUS_WORD } from "./tree-row-text";

/**
 * A reference to a node in the chat (#534): status symbol, number and title from the loaded tree, so always of today.
 * Opens the node like a click in the tree, which does nothing while server-down. A deleted node is only its `label`.
 */
export function NodeReferenceLink({ nodeId, label }: { nodeId: string; label: ReactNode }) {
  const node = usePlanViewState((s) => s.view?.nodes.find((candidate) => candidate.id === nodeId));
  const serverDown = useServerDown();
  if (node === undefined) return <>{label}</>;
  return (
    <Link className="node-reference" isDisabled={serverDown} onPress={() => planViewStore.reveal(nodeId)}>
      <span className="visually-hidden">{STATUS_WORD[node.resultStatus]}, </span>
      <span className="tree-row__status" data-status={node.resultStatus}>
        <Icon name={STATUS_BADGE_ICON[node.resultStatus]} size="compact" />
      </span>
      #{node.number} {node.title}
    </Link>
  );
}
