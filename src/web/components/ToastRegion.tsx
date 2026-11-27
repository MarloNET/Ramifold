import { useEffect, useSyncExternalStore } from "react";
import { Button, Tooltip, TooltipTrigger } from "react-aria-components";
import { messages } from "../text/messages";
import { Icon } from "./Icon";

// Fleeting success messages (TechSpec 4.3, 2.16; DESIGN.md "Feedback"): text only, no symbol, `role="status"`, shown
// for 6 s and closable. Lives in the frame of the window, so a toast stays when the screen changes (for example
// "Project created" while UI-003 opens).

const TOAST_MS = 6000;
/** Delay of icon button tooltips on hover (TechSpec 2.16). */
const TOOLTIP_DELAY_MS = 600;

type Toast = { id: number; text: string };

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function setToasts(next: Toast[]) {
  toasts = next;
  for (const listener of listeners) listener();
}

/** Shows a toast in the region of the window. */
export function showToast(text: string): void {
  setToasts([...toasts, { id: nextId++, text }]);
}

function dismissToast(id: number): void {
  setToasts(toasts.filter((toast) => toast.id !== id));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function ToastRegion() {
  const current = useSyncExternalStore(subscribe, () => toasts);
  // The region exists before a toast appears, so that screen readers announce the text.
  return (
    <div className="toast-region" role="status">
      {current.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
}

function ToastItem({ toast }: { toast: Toast }) {
  useEffect(() => {
    const timer = setTimeout(() => dismissToast(toast.id), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast.id]);
  return (
    <div className="toast">
      <span>{toast.text}</span>
      <TooltipTrigger delay={TOOLTIP_DELAY_MS}>
        <Button
          className="button button--icon toast__close"
          aria-label={messages["ToastRegion.close"]}
          onPress={() => dismissToast(toast.id)}
        >
          <Icon name="close" />
        </Button>
        <Tooltip className="tooltip" placement="top">
          {messages["ToastRegion.close"]}
        </Tooltip>
      </TooltipTrigger>
    </div>
  );
}
