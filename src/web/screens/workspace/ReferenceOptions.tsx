import { useLayoutEffect, type CSSProperties } from "react";
import type { TreeNodeDto } from "../../../shared/api-schemas";
import { messages } from "../../text/messages";
import { NodeReferenceText } from "./NodeReferenceLink";
import { STATUS_WORD } from "./tree-row-text";

/**
 * The nodes to choose from behind a typed `#` (#536), above the line at `anchor` and inside the window. The focus stays in
 * the message field, which names the entry `index` as its active descendant; -1 is none.
 */
export function ReferenceOptions({ id, options, index, anchor, onPick }: {
  id: string;
  options: readonly TreeNodeDto[];
  index: number;
  anchor: { left: number; top: number };
  onPick: (node: TreeNodeDto) => void;
}) {
  const active = options[index];
  const activeId = active && `${id}-${active.id}`;
  useLayoutEffect(() => {
    if (activeId !== undefined) document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
  }, [activeId, options.length]);

  return (
    <div
      className="reference-options"
      style={{ "--anchor-left": `${anchor.left}px`, "--anchor-top": `${anchor.top}px` } as CSSProperties}
      // The field keeps the focus.
      onMouseDown={(event) => event.preventDefault()}
    >
      {options.length === 0 ? (
        <p>{messages["UI-003.noMatchingNode"]}</p>
      ) : (
        // A long list scrolls, so axe wants it as a tab stop; the field closes it on Tab before the focus moves.
        <ul id={id} role="listbox" aria-label={messages["UI-003.nodeOptions"]} tabIndex={0}>
          {options.map((node) => (
            <li
              key={node.id}
              id={`${id}-${node.id}`}
              role="option"
              aria-selected={node === active}
              // Orca reads the text of an option and its description, never its aria-label (ADR-008).
              aria-description={STATUS_WORD[node.resultStatus]}
              onClick={() => onPick(node)}
            >
              <NodeReferenceText node={node} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
