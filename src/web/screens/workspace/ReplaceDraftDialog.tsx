import { useId } from "react";
import { Button } from "react-aria-components";
import { ReadOnlyBanner, type ReadOnlyNotice } from "../../components/Banner";
import { Icon } from "../../components/Icon";
import { ModalDialog } from "../../components/ModalDialog";
import { useServerDown } from "../../state/window-store";
import { messages } from "../../text/messages";

// UI-010 replace dialog (docs/ux/screens/UI-010-replace-draft/screen.md, TechSpec 2.10, 2.16, 2.17): warning dialog
// (`role="alertdialog"`, size S, head symbol `warning` in `status-concept`) with the initial focus on the safe choice; it
// and ESC close without a request. Two variants:
// - `summarize` (default), opened by SummarizeAction (from UI-003 or UI-004) when something unsaved would be replaced
//   (`needsReplaceConfirmation`, TechSpec 2.5 "Begriffe") or after `409 replace_confirmation_required`: "Keep my draft" and
//   "Summarize and replace", which closes the dialog at once; SummarizeAction then sends the request with
//   `replaceConfirmed: true` and returns the focus to its button.
// - `adopt` ("Replace with the chat answer?"), opened by UseInResultAction (TechSpec 2.17 steps 2 and 3): "Keep my changes"
//   and "Replace with chat answer"; UseInResultAction keeps the dialog open while it asks the server and asks again with
//   a new `ask` when the AI draft changed meanwhile, which puts the focus back on "Keep my changes".
// If the plan becomes read-only while the dialog is open (TechSpec 2.12), it stays open with MSG-005 in its banner, the
// primary button is `aria-disabled` and does nothing, and the safe choice stays active.

const TEXTS = {
  summarize: {
    title: messages["UI-010.title"],
    text: messages["UI-010.text"],
    keep: messages["UI-010.keepDraft"],
    replace: messages["UI-010.summarizeAndReplace"],
  },
  adopt: {
    title: messages["UI-010.adoptTitle"],
    text: messages["UI-010.adoptText"],
    keep: messages["UI-010.adoptKeep"],
    replace: messages["UI-010.adoptReplace"],
  },
};

export function ReplaceDraftDialog(props: {
  node: { number: string | null; title: string };
  onKeep: () => void;
  onReplace: () => void;
  /** MSG-005 while the plan is read-only, null otherwise. */
  readOnly?: ReadOnlyNotice | null;
  variant?: "summarize" | "adopt";
  /** Number of the question (variant `adopt`): a new one puts the focus back on the safe choice. */
  ask?: number;
}) {
  const { node, onKeep, onReplace, readOnly = null, variant = "summarize", ask = 0 } = props;
  const texts = TEXTS[variant];
  const descriptionId = useId();
  // server-down (TechSpec 2.2): MSG-013 in the dialog banner (ModalDialog), the primary button disabled.
  const serverDown = useServerDown();
  const disabled = readOnly !== null || serverDown;
  return (
    <ModalDialog
      title={texts.title}
      size="s"
      headIcon={{ icon: "warning", tone: "status-concept" }}
      describedBy={descriptionId}
      onClose={onKeep}
      banner={readOnly === null ? undefined : <ReadOnlyBanner {...readOnly} />}
      footer={
        <>
          <Button key={ask} className="button" autoFocus onPress={onKeep}>
            {texts.keep}
          </Button>
          <Button
            className="button button--primary"
            aria-disabled={disabled || undefined}
            onPress={() => !disabled && onReplace()}
          >
            {variant === "summarize" && <Icon name="summarize" />}
            {texts.replace}
          </Button>
        </>
      }
    >
      <p id={descriptionId}>{texts.text(node.number, node.title)}</p>
    </ModalDialog>
  );
}
