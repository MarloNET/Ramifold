import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { Dialog, Heading, Modal, ModalOverlay } from "react-aria-components";
import { useServerDown } from "../state/window-store";
import { messages } from "../text/messages";
import { Icon, type IconName } from "./Icon";
import { IconButton } from "./IconButton";
import { ServerDownBanner } from "./ServerDownBanner";

// Modal dialog (TechSpec 4.3, 2.16): React Aria `Modal` and `Dialog` with focus trap, ESC closes and focus returns to
// the trigger. React Aria hides the rest of the page but does not set `aria-modal` and does not pass it through, so it
// is set on the element (UI-002 "Responsive und Barrierefreiheit"). With `headIcon` it is a warning or error dialog (`role="alertdialog"`) with the symbol left of the
// heading. `showClose` adds the close button "x" (`IconButton` with symbol `close`, name and tooltip "Close") at the
// top right; it is the last element in the tab order, after the buttons at the foot. `banner` is the place of an
// error banner in the dialog, below the head; the head stays as it is (TechSpec 2.16). `describedBy` names the
// element that describes the dialog (`aria-describedby`, e.g. text and list of UI-007). `focusTitle` puts the initial
// focus on the heading (UI-009 "Initialfokus auf Titel"); it runs before React Aria focuses the dialog itself.
// `variant="panel"` shows the same modal dialog as a side panel at the right edge in full height (UI-008: 640 px, full
// width below 1024 px); its content fills the space between head and foot.
// `size` (TechSpec 2.19 "Dialoge", DESIGN.md): s 480 px (confirmations), m 640 px (forms, notices), l 1240 px; widths
// per layout tier and the height limit (90 %, content scrolls) are in base.css. Initial focus per kind of dialog is set by
// the caller: `focusTitle` for notices, `focusClose` for reading (UI-004), `autoFocus` on the first field for forms, on the safe choice for confirmations;
// the footer lists the safe choice first and the primary action last (rightmost).
// `headDetails` stands beside the heading (UI-004: node, status pill, mark of the edit) and is not part of the name.
// In the state server-down every open dialog shows MSG-013 in its banner place, before its own banner (TechSpec 2.2,
// UI-003 "Zustand server-down in Dialogen"); each dialog disables its confirmation.

export type ModalDialogSize = "s" | "m" | "l";

/** Class of the React Aria `Modal`: the panel has its own width, a dialog the width of its size. */
export function modalClassName(variant: "dialog" | "panel", size: ModalDialogSize): string {
  return variant === "panel" ? "modal modal--panel" : `modal modal--${size}`;
}

export type ModalDialogHeadIcon = { icon: IconName; tone: "error" | "status-concept" };

export function ModalDialog(props: {
  title: string;
  /** Further content of the head, after the heading. */
  headDetails?: ReactNode;
  headIcon?: ModalDialogHeadIcon;
  /** Called on ESC and on the close button; the dialog stays open until the caller removes it. */
  onClose: () => void;
  showClose?: boolean;
  /** Banner in the dialog (for example MSG-002), shown below the head. */
  banner?: ReactNode;
  /** Id of the element that describes the dialog. */
  describedBy?: string;
  /** Initial focus on the heading instead of the dialog or an `autoFocus` element. */
  focusTitle?: boolean;
  /** Initial focus on the close button "x" (with `showClose`). */
  focusClose?: boolean;
  /** Width of a centered dialog: s 480 px, m 640 px, l 1240 px (TechSpec 2.19). */
  size?: ModalDialogSize;
  /** "panel": side panel at the right edge (UI-008) instead of a centered dialog. */
  variant?: "dialog" | "panel";
  /** Buttons at the foot of the dialog, right-aligned. */
  footer: ReactNode;
  /** Content between head and foot; a confirmation like "Discard the draft?" has none. */
  children?: ReactNode;
}) {
  const { title, headDetails, headIcon, onClose, showClose = false, banner, describedBy, focusTitle = false, focusClose = false, variant = "dialog", size = "m", footer, children } = props;
  const panel = variant === "panel";
  const serverDown = useServerDown();
  const setAriaModal = useCallback((element: HTMLElement | null) => element?.setAttribute("aria-modal", "true"), []);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!focusTitle) return;
    heading.current?.focus();
    if (document.activeElement === heading.current) return;
    // Over another open dialog React Aria moves the focus on to the first field until this dialog contains the focus.
    const frame = requestAnimationFrame(() => heading.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [focusTitle]);
  return (
    <ModalOverlay className={panel ? "modal-overlay modal-overlay--panel" : "modal-overlay"} isOpen onOpenChange={(open) => !open && onClose()}>
      <Modal className={modalClassName(variant, size)}>
        <Dialog
          className="modal-dialog"
          role={headIcon === undefined ? "dialog" : "alertdialog"}
          aria-describedby={describedBy}
          ref={setAriaModal}
        >
          <div className="modal-dialog__head" data-tone={headIcon?.tone}>
            {headIcon !== undefined && <Icon name={headIcon.icon} size="heading" />}
            <Heading slot="title" level={2} ref={heading} tabIndex={focusTitle ? -1 : undefined}>
              {title}
            </Heading>
            {headDetails}
          </div>
          {serverDown && <ServerDownBanner />}
          {banner}
          {children}
          <div className="modal-dialog__foot">{footer}</div>
          {showClose && (
            <IconButton icon="close" label={messages["ModalDialog.close"]} onPress={onClose} className="modal-dialog__close" autoFocus={focusClose} />
          )}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
