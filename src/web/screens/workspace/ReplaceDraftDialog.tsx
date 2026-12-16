import { useId } from "react";
import { Button } from "react-aria-components";
import { ReadOnlyBanner, type ReadOnlyNotice } from "../../components/Banner";
import { Icon } from "../../components/Icon";
import { ModalDialog } from "../../components/ModalDialog";
import { useServerDown } from "../../state/window-store";
import { messages } from "../../text/messages";

// UI-010 replace dialog (docs/ux/screens/UI-010-replace-draft/screen.md, TechSpec 2.10, 2.16): warning dialog
// (`role="alertdialog"`, head symbol `warning` in `status-concept`), opened only by SummarizeAction (from UI-003 or
// UI-004) when something unsaved would be replaced (`needsReplaceConfirmation`, TechSpec 2.5 "Begriffe") or after `409
// replace_confirmation_required`. The initial focus is on the safe choice "Keep my draft"; it and ESC close without a
// request. "Summarize and replace" closes the dialog at once; SummarizeAction then sends the request with
// `replaceConfirmed: true`. The view stays (UI-003 or UI-004), and SummarizeAction returns the focus to its button. If the plan becomes read-only while
// the dialog is open (TechSpec 2.12), it stays open with MSG-005 in its banner, "Summarize and replace" is
// `aria-disabled` and does nothing, and "Keep my draft" stays active.

export function ReplaceDraftDialog(props: {
  node: { number: string | null; title: string };
  onKeep: () => void;
  onReplace: () => void;
  /** MSG-005 while the plan is read-only, null otherwise. */
  readOnly?: ReadOnlyNotice | null;
}) {
  const { node, onKeep, onReplace, readOnly = null } = props;
  const descriptionId = useId();
  // server-down (TechSpec 2.2): MSG-013 in the dialog banner (ModalDialog), "Summarize and replace" disabled.
  const serverDown = useServerDown();
  const disabled = readOnly !== null || serverDown;
  return (
    <ModalDialog
      title={messages["UI-010.title"]}
      size="s"
      headIcon={{ icon: "warning", tone: "status-concept" }}
      describedBy={descriptionId}
      onClose={onKeep}
      banner={readOnly === null ? undefined : <ReadOnlyBanner {...readOnly} />}
      footer={
        <>
          <Button className="button" autoFocus onPress={onKeep}>
            {messages["UI-010.keepDraft"]}
          </Button>
          <Button
            className="button button--primary"
            aria-disabled={disabled || undefined}
            onPress={() => !disabled && onReplace()}
          >
            <Icon name="summarize" />
            {messages["UI-010.summarizeAndReplace"]}
          </Button>
        </>
      }
    >
      <p id={descriptionId}>{messages["UI-010.text"](node.number, node.title)}</p>
    </ModalDialog>
  );
}
