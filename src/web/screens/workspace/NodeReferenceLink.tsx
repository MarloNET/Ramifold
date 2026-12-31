import type { ReactNode } from "react";
import { Link } from "react-aria-components";
import type { OutdatedReferenceDto, TreeNodeDto } from "../../../shared/api-schemas";
import { Icon } from "../../components/Icon";
import { STATUS_BADGE_ICON } from "../../components/StatusBadge";
import { planViewStore, usePlanViewState } from "../../state/plan-view-store";
import { useServerDown } from "../../state/window-store";
import { messages } from "../../text/messages";
import { STATUS_WORD } from "./tree-row-text";

/** Status symbol, number and title of a referenced node, in the chat and in the message field (#536). */
export function NodeReferenceText({ node }: { node: TreeNodeDto }) {
  return (
    <>
      <span className="tree-row__status" data-status={node.resultStatus}>
        <Icon name={STATUS_BADGE_ICON[node.resultStatus]} size="compact" />
      </span>
      #{node.number} {node.title}
    </>
  );
}

/** The accessible name of a reference, e.g. "Concept, #1 Datenquellen". */
export function referenceName(node: TreeNodeDto): string {
  return `${STATUS_WORD[node.resultStatus]}, #${node.number} ${node.title}`;
}

/**
 * A reference to a node in the chat (#534): status symbol, number and title from the loaded tree, so always of today.
 * Opens the node like a click in the tree, which does nothing while server-down. `outdated` comes from the server
 * (#537): a changed node has the mark "changed since", a deleted one is text with its title at that time. A node that
 * only the loaded tree does not have is its `label`.
 */
export function NodeReferenceLink({ nodeId, label, outdated }: { nodeId: string; label: ReactNode; outdated?: OutdatedReferenceDto }) {
  const node = usePlanViewState((s) => s.view?.nodes.find((candidate) => candidate.id === nodeId));
  const serverDown = useServerDown();
  if (outdated?.state === "deleted") {
    return (
      <>
        {label}
        {outdated.title !== null && ` ${outdated.title}`}
        <span className="node-reference__mark"> · {messages["UI-003.referenceDeleted"]}</span>
      </>
    );
  }
  if (node === undefined) return <>{label}</>;
  const name = referenceName(node);
  const changed = messages["UI-003.referenceChanged"];
  return (
    <Link className="node-reference" aria-label={outdated === undefined ? name : `${name}, ${changed}`} isDisabled={serverDown} onPress={() => planViewStore.reveal(nodeId)}>
      <NodeReferenceText node={node} />
      {outdated !== undefined && <span className="node-reference__mark"> · {changed}</span>}
    </Link>
  );
}
