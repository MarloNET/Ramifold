import type { ReactNode } from "react";
import { Button, Menu, MenuItem, MenuTrigger, Popover, Separator } from "react-aria-components";
import type { TreeNodeDto } from "../../../shared/api-schemas";
import { Icon, type IconName } from "../../components/Icon";
import { IconButton } from "../../components/IconButton";
import { STATUS_BADGE_ICON } from "../../components/StatusBadge";
import { messages } from "../../text/messages";
import { ObjectiveSection } from "./ObjectiveSection";
import { STATUS_WORD } from "./tree-row-text";

// Node header of UI-003 at the top of the chat column (TechSpec 2.19 "Knotenkopf", 4.3): "<number> <title>" exactly
// once as the h1 of the page, at most two lines, the full title in the tooltip; the root has no number. Below it the
// objective in one line with "more"/"less" (ObjectiveSection). Right of it "Add child" (text and symbol `add-child`,
// opens UI-006) and "More actions" (icon button `more-actions`, React Aria `MenuTrigger`/`Menu`) with Rename, Edit
// objective, Move up, Move down, a separator and "Delete node …" (red, `delete`; not at the root, AC-REQ-015-04).
// "Move up" at the first and "Move down" at the last child are `disabledKeys`; at the root, the only node of its
// level, both are. After an entry the menu closes and the focus goes back to "More actions" (React Aria). `titleAction`
// stands right next to the title ("Back to node" / "Show suggestions (n)" of UI-005). While the plan is read-only
// (TechSpec 2.12) or Ramifold has stopped, "Add child" is `aria-disabled` and stays focusable, and every entry of the
// menu is disabled; the menu itself still opens. Below 1024 px "Result" (status symbol and text, the status word in the
// name) stands before "Add child" and opens the drawer of the result, only when WorkspaceLayout passes `onOpenResult`
// (TechSpec 2.19); it needs no server and stays active while read-only or stopped.

/** Place of the node among its siblings; null for the root. */
export type NodeHeaderMove = { canMoveUp: boolean; canMoveDown: boolean; onMove: (direction: "up" | "down") => void };

export type NodeMenuKey = "rename" | "edit-objective" | "move-up" | "move-down" | "delete";

const MENU_ENTRIES: readonly { key: NodeMenuKey; icon: IconName; label: string }[] = [
  { key: "rename", icon: "rename", label: messages["UI-003.rename"] },
  { key: "edit-objective", icon: "edit-objective", label: messages["UI-003.editObjective"] },
  { key: "move-up", icon: "move-up", label: messages["UI-003.moveUp"] },
  { key: "move-down", icon: "move-down", label: messages["UI-003.moveDown"] },
];

/** Entries of the ⋯ menu that are disabled (TechSpec 2.19 "Knotenkopf"). */
export function nodeMenuDisabledKeys(move: NodeHeaderMove | null, readOnly: boolean): NodeMenuKey[] {
  if (readOnly) return ["rename", "edit-objective", "move-up", "move-down", "delete"];
  const keys: NodeMenuKey[] = [];
  if (move === null || !move.canMoveUp) keys.push("move-up");
  if (move === null || !move.canMoveDown) keys.push("move-down");
  return keys;
}

export function NodeHeader(props: {
  number: string | null;
  title: string;
  objective: string;
  onRename: () => void;
  onEditObjective: () => void;
  onAddChild: () => void;
  move: NodeHeaderMove | null;
  /** Opens UI-007; null for the root, which cannot be deleted. */
  onDelete: (() => void) | null;
  /** A text button next to the title, or nothing. */
  titleAction?: ReactNode;
  /** The plan is read-only (or Ramifold has stopped): every action is disabled. */
  readOnly?: boolean;
  /** Opens the drawer of the result (below 1024 px); without it there is no "Result". */
  onOpenResult?: () => void;
  /** Status of the saved result for the symbol of "Result". */
  resultStatus?: TreeNodeDto["resultStatus"];
}) {
  const { number, title, objective, onRename, onEditObjective, onAddChild, move, onDelete, titleAction, readOnly = false } = props;
  const { onOpenResult, resultStatus = "open" } = props;
  const fullTitle = number === null ? title : `${number} ${title}`;
  const onAction = (key: NodeMenuKey) => {
    if (key === "rename") onRename();
    else if (key === "edit-objective") onEditObjective();
    else if (key === "move-up") move?.onMove("up");
    else if (key === "move-down") move?.onMove("down");
    else onDelete?.();
  };
  return (
    <header className="node-header">
      <div className="node-header__main">
        <div className="node-header__title-row">
          <h1 className="node-header__title" title={fullTitle}>
            {number !== null && <span className="node-header__number">{number} </span>}
            {title}
          </h1>
          {titleAction}
        </div>
        <ObjectiveSection objective={objective} />
      </div>
      <div className="node-header__actions">
        {onOpenResult !== undefined && (
          <Button className="button node-header__result" aria-label={`${messages["UI-003.result"]}, ${STATUS_WORD[resultStatus]}`} onPress={onOpenResult}>
            <span className="workspace__result-status" data-status={resultStatus}>
              <Icon name={STATUS_BADGE_ICON[resultStatus]} />
            </span>
            {messages["UI-003.result"]}
          </Button>
        )}
        <Button className="button" aria-disabled={readOnly || undefined} onPress={() => !readOnly && onAddChild()}>
          <Icon name="add-child" />
          {messages["UI-003.addChild"]}
        </Button>
        <MenuTrigger>
          <IconButton icon="more-actions" label={messages["UI-003.moreActions"]} />
          <Popover className="menu-popover" placement="bottom end">
            <Menu<object>
              className="menu"
              aria-label={messages["UI-003.moreActions"]}
              disabledKeys={nodeMenuDisabledKeys(move, readOnly)}
              onAction={(key) => onAction(key as NodeMenuKey)}
            >
              {MENU_ENTRIES.map((entry) => (
                <MenuItem key={entry.key} id={entry.key} className="menu__item" textValue={entry.label}>
                  <Icon name={entry.icon} />
                  {entry.label}
                </MenuItem>
              ))}
              {onDelete !== null && <Separator className="menu__separator" />}
              {onDelete !== null && (
                <MenuItem id="delete" className="menu__item menu__item--danger" textValue={messages["UI-003.deleteNode"]}>
                  <Icon name="delete" />
                  {messages["UI-003.deleteNode"]}
                </MenuItem>
              )}
            </Menu>
          </Popover>
        </MenuTrigger>
      </div>
    </header>
  );
}
