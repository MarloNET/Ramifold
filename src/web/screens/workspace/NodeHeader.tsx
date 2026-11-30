import { IconButton } from "../../components/IconButton";
import { messages } from "../../text/messages";

// Node header of UI-003 (TechSpec 2.16, 4.3): "<number> <title>" as the h1 of the page; the title wraps over several
// lines. The root has no number. Right of it the icon row of the node actions in the order Rename, Edit objective,
// Add child, Move up, Move down, then "Delete"; "Rename", "Edit objective" and "Add child" (also at the root) open
// UI-006 in their mode.
// The other actions follow with their tasks.

export function NodeHeader(props: {
  number: string | null;
  title: string;
  onRename: () => void;
  onEditObjective: () => void;
  onAddChild: () => void;
}) {
  const { number, title, onRename, onEditObjective, onAddChild } = props;
  return (
    <header className="node-header">
      <h1 className="node-header__title">
        {number !== null && <span className="node-header__number">{number} </span>}
        {title}
      </h1>
      <div className="node-header__actions">
        <IconButton icon="rename" label={messages["UI-003.rename"]} onPress={onRename} />
        <IconButton icon="edit-objective" label={messages["UI-003.editObjective"]} onPress={onEditObjective} />
        <IconButton icon="add-child" label={messages["UI-003.addChild"]} onPress={onAddChild} />
      </div>
    </header>
  );
}
