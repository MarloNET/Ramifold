import { useCallback, type ReactNode } from "react";
import { Button, Dialog, Heading, Modal, ModalOverlay, Tooltip, TooltipTrigger } from "react-aria-components";
import { messages } from "../text/messages";
import { Icon, type IconName } from "./Icon";

// Modal dialog (TechSpec 4.3, 2.16): React Aria `Modal` and `Dialog` with focus trap, ESC closes and focus returns to
// the trigger. React Aria hides the rest of the page but does not set `aria-modal` and does not pass it through, so it
// is set on the element (UI-002 "Responsive und Barrierefreiheit"). With `headIcon` it is a warning or error dialog (`role="alertdialog"`) with the symbol left of the
// heading. `showClose` adds the close button "x" (symbol `close`, name and tooltip "Close") at the top right; it is the
// last element in the tab order, after the buttons at the foot. The banner slot follows with the tasks #81, #86.

/** Delay of icon button tooltips on hover (TechSpec 2.16). */
const TOOLTIP_DELAY_MS = 600;

export type ModalDialogHeadIcon = { icon: IconName; tone: "error" | "status-concept" };

export function ModalDialog(props: {
  title: string;
  headIcon?: ModalDialogHeadIcon;
  /** Called on ESC and on the close button; the dialog stays open until the caller removes it. */
  onClose: () => void;
  showClose?: boolean;
  /** Buttons at the foot of the dialog, right-aligned. */
  footer: ReactNode;
  children: ReactNode;
}) {
  const { title, headIcon, onClose, showClose = false, footer, children } = props;
  const setAriaModal = useCallback((element: HTMLElement | null) => element?.setAttribute("aria-modal", "true"), []);
  return (
    <ModalOverlay className="modal-overlay" isOpen onOpenChange={(open) => !open && onClose()}>
      <Modal className="modal">
        <Dialog className="modal-dialog" role={headIcon === undefined ? "dialog" : "alertdialog"} ref={setAriaModal}>
          <div className="modal-dialog__head" data-tone={headIcon?.tone}>
            {headIcon !== undefined && <Icon name={headIcon.icon} size="heading" />}
            <Heading slot="title" level={2}>{title}</Heading>
          </div>
          {children}
          <div className="modal-dialog__foot">{footer}</div>
          {showClose && (
            <TooltipTrigger delay={TOOLTIP_DELAY_MS}>
              <Button className="button button--icon modal-dialog__close" aria-label={messages["ModalDialog.close"]} onPress={onClose}>
                <Icon name="close" />
              </Button>
              <Tooltip className="tooltip" placement="bottom">
                {messages["ModalDialog.close"]}
              </Tooltip>
            </TooltipTrigger>
          )}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
