import { useEffect, useState, type Ref } from "react";
import { flushSync } from "react-dom";
import { Button, Tooltip, TooltipTrigger } from "react-aria-components";
import { Icon, type IconName } from "./Icon";

// Button with a symbol only (TechSpec 2.16 "Icon-Buttons", REQ-062): React Aria `TooltipTrigger` with `Button` and
// `Tooltip`; accessible name and tooltip have the same text. The tooltip shows after TOOLTIP_DELAY_MS on hover, at once
// with keyboard focus, and `Esc` closes it; in a dialog the same `Esc` also closes the dialog (#494). Disabled means
// `aria-disabled`: the button stays focusable and shows its tooltip, pressing does nothing. With `autoFocus` (close
// button of UI-004 in read mode) the tooltip waits until the button has lost the focus once (introduced when an open
// tooltip still took the first `Esc` of a dialog, before #494). With `quietFocusReturn` ("Edit result") the same holds
// for a focus that a script returns after Esc or Enter (UI-004 closed, "Check again", "Discard draft"): only Tab brings
// the tooltip with the focus. The tooltip repeats the accessible name and serves only the eye, so like the tree row
// tooltip it is portalled into an `aria-hidden` layer under `document.body`: outside the landmarks without an axe
// `region` finding (#439). `aria-describedby` still reaches it, as a direct reference.

/** Delay of tooltips on hover, for icon buttons and the tree row tooltip (TechSpec 2.16). */
export const TOOLTIP_DELAY_MS = 600;

// The last key pressed in the window, null once the pointer moves or presses (like the modality of React Aria).
let lastKey: string | null = null;
if (typeof document !== "undefined") {
  document.addEventListener("keydown", (event) => (lastKey = event.key), true);
  for (const type of ["pointerdown", "pointermove"]) document.addEventListener(type, () => (lastKey = null), true);
}

let tooltipLayer: HTMLElement | null = null;

/** The `aria-hidden` element under `document.body` that holds the tooltips of icon buttons; none without a DOM (static
 * rendering in unit tests, where no tooltip opens). */
function getTooltipLayer() {
  if (typeof document === "undefined") return undefined;
  if (tooltipLayer === null || !tooltipLayer.isConnected) {
    tooltipLayer = document.createElement("div");
    tooltipLayer.setAttribute("aria-hidden", "true");
    document.body.append(tooltipLayer);
  }
  return tooltipLayer;
}

export function IconButton(props: {
  icon: IconName;
  /** Accessible name and tooltip text. */
  label: string;
  /** Optional when a trigger (React Aria `MenuTrigger`) handles the press. */
  onPress?: () => void;
  isDisabled?: boolean;
  className?: string;
  tooltipPlacement?: "top" | "bottom";
  /** `aria-expanded` of a button that shows or hides an area ("Collapse plan", "Expand result"). */
  ariaExpanded?: boolean;
  /** `aria-describedby`, for example the reason why the button is disabled. */
  ariaDescribedBy?: string;
  /** Initial focus on the button. */
  autoFocus?: boolean;
  /** No tooltip when the focus comes back by script after a key other than Tab. */
  quietFocusReturn?: boolean;
  /** The button element, for example to return the focus to it. */
  ref?: Ref<HTMLButtonElement>;
}) {
  const {
    icon,
    label,
    onPress,
    isDisabled = false,
    className,
    tooltipPlacement = "bottom",
    ariaExpanded,
    ariaDescribedBy,
    autoFocus = false,
    quietFocusReturn = false,
    ref,
  } = props;
  const [initiallyFocused, setInitiallyFocused] = useState(autoFocus);
  const [tooltipOpen, setTooltipOpen] = useState(false);
  // A hover opens only after the pointer moved, so an open after a key other than Tab comes from a focus moved by script.
  const openTooltip = (open: boolean) => setTooltipOpen(open && !(quietFocusReturn && lastKey !== null && lastKey !== "Tab"));
  useEffect(() => {
    if (!tooltipOpen) return;
    // React Aria's open tooltip stops every Esc at the document (capture), so a dialog would not see it (#494). In a dialog
    // the window closes the tooltip first: the commit removes that listener before the event reaches the document.
    const closeBeforeDialog = (event: KeyboardEvent) => {
      if (event.key === "Escape" && event.target instanceof Element && event.target.closest('[role="dialog"], [role="alertdialog"]') !== null) {
        flushSync(() => setTooltipOpen(false));
      }
    };
    window.addEventListener("keydown", closeBeforeDialog, true);
    return () => window.removeEventListener("keydown", closeBeforeDialog, true);
  }, [tooltipOpen]);
  return (
    <TooltipTrigger delay={TOOLTIP_DELAY_MS} isDisabled={initiallyFocused} isOpen={tooltipOpen} onOpenChange={openTooltip}>
      <Button
        ref={ref}
        className={className === undefined ? "button button--icon" : `button button--icon ${className}`}
        aria-label={label}
        aria-disabled={isDisabled || undefined}
        aria-expanded={ariaExpanded}
        aria-describedby={ariaDescribedBy}
        autoFocus={autoFocus}
        onBlur={() => setInitiallyFocused(false)}
        onPress={() => !isDisabled && onPress?.()}
      >
        <Icon name={icon} />
      </Button>
      <Tooltip className="tooltip" placement={tooltipPlacement} UNSTABLE_portalContainer={getTooltipLayer()}>
        {label}
      </Tooltip>
    </TooltipTrigger>
  );
}
