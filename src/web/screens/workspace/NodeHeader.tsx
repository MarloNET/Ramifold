import type { ReactNode } from "react";
import { Button } from "react-aria-components";
import { Icon } from "../../components/Icon";
import { IconButton } from "../../components/IconButton";
import { messages } from "../../text/messages";

// Node header of UI-003 (TechSpec 2.16, 4.3): "<number> <title>" as the h1 of the page; the title wraps over several
// lines. The root has no number. Right of it the icon row of the node actions in the order Rename, Edit objective,
// Add child, Move up, Move down, then, after a separator line, "Delete" as a red text button with symbol `delete`;
// "Rename", "Edit objective" and "Add child" (also at the root) open UI-006 in their mode. "Move up"/"Move down" are
// not shown at the root and are disabled (`aria-disabled`, focusable) at the first or last child (UI-003.disabled).
// "Delete" is not shown at the root (AC-REQ-015-04) and opens UI-007. `titleAction` stands right next to the title
// ("Back to node" / "Show suggestions (n)" of UI-005). While the plan is read-only (TechSpec 2.12) all node actions are
// `aria-disabled` and stay focusable; pressing does nothing.

/** Place of the node among its siblings; null for the root. */
export type NodeHeaderMove = { canMoveUp: boolean; canMoveDown: boolean; onMove: (direction: "up" | "down") => void };

export function NodeHeader(props: {
  number: string | null;
  title: string;
  onRename: () => void;
  onEditObjective: () => void;
  onAddChild: () => void;
  move: NodeHeaderMove | null;
  /** Opens UI-007; null for the root, which cannot be deleted. */
  onDelete: (() => void) | null;
  /** A text button next to the title, or nothing. */
  titleAction?: ReactNode;
  /** The plan is read-only: every action is disabled. */
  readOnly?: boolean;
}) {
  const { number, title, onRename, onEditObjective, onAddChild, move, onDelete, titleAction, readOnly = false } = props;
  return (
    <header className="node-header">
      <h1 className="node-header__title">
        {number !== null && <span className="node-header__number">{number} </span>}
        {title}
      </h1>
      {titleAction}
      <div className="node-header__actions">
        <IconButton icon="rename" label={messages["UI-003.rename"]} onPress={onRename} isDisabled={readOnly} />
        <IconButton icon="edit-objective" label={messages["UI-003.editObjective"]} onPress={onEditObjective} isDisabled={readOnly} />
        <IconButton icon="add-child" label={messages["UI-003.addChild"]} onPress={onAddChild} isDisabled={readOnly} />
        {move !== null && (
          <>
            <IconButton
              icon="move-up"
              label={messages["UI-003.moveUp"]}
              onPress={() => move.onMove("up")}
              isDisabled={readOnly || !move.canMoveUp}
            />
            <IconButton
              icon="move-down"
              label={messages["UI-003.moveDown"]}
              onPress={() => move.onMove("down")}
              isDisabled={readOnly || !move.canMoveDown}
            />
          </>
        )}
      </div>
      {onDelete !== null && (
        <div className="node-header__delete">
          <Button className="button button--danger-text" aria-disabled={readOnly || undefined} onPress={() => !readOnly && onDelete()}>
            <Icon name="delete" />
            {messages["UI-003.delete"]}
          </Button>
        </div>
      )}
    </header>
  );
}
