import { useState } from "react";
import { Button, Tooltip, TooltipTrigger } from "react-aria-components";
import { Icon, type IconName } from "./Icon";

// Button with a symbol only (TechSpec 2.16 "Icon-Buttons", REQ-062): React Aria `TooltipTrigger` with `Button` and
// `Tooltip`; accessible name and tooltip have the same text. The tooltip shows after TOOLTIP_DELAY_MS on hover, at once
// with keyboard focus, and `Esc` closes it. Disabled means `aria-disabled`: the button stays focusable and shows its
// tooltip, pressing does nothing. With `autoFocus` (close button of UI-004 in read mode) the tooltip waits until the button
// has lost the focus once: an open tooltip takes the first `Esc`, which must close the dialog.

/** Delay of tooltips on hover, for icon buttons and the tree row tooltip (TechSpec 2.16). */
export const TOOLTIP_DELAY_MS = 600;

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
  /** Initial focus on the button. */
  autoFocus?: boolean;
}) {
  const { icon, label, onPress, isDisabled = false, className, tooltipPlacement = "bottom", ariaExpanded, autoFocus = false } = props;
  const [initiallyFocused, setInitiallyFocused] = useState(autoFocus);
  return (
    <TooltipTrigger delay={TOOLTIP_DELAY_MS} isDisabled={initiallyFocused}>
      <Button
        className={className === undefined ? "button button--icon" : `button button--icon ${className}`}
        aria-label={label}
        aria-disabled={isDisabled || undefined}
        aria-expanded={ariaExpanded}
        autoFocus={autoFocus}
        onBlur={() => setInitiallyFocused(false)}
        onPress={() => !isDisabled && onPress?.()}
      >
        <Icon name={icon} />
      </Button>
      <Tooltip className="tooltip" placement={tooltipPlacement}>
        {label}
      </Tooltip>
    </TooltipTrigger>
  );
}
