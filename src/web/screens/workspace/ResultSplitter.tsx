import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import {
  DEFAULT_LAYOUT_SETTINGS,
  RESULT_WIDTH_MAX,
  RESULT_WIDTH_MIN,
  layoutSettingsStore,
} from "../../state/layout-settings-store";
import { messages } from "../../text/messages";

// Splitter between the chat column and the result area (TechSpec 2.19 "Trenner", AL-21; UI-003 "Trenner der
// Ergebnis-Spalte"), only in tier `wide` while the result is expanded (WorkspaceLayout). Pattern "Window Splitter":
// ← moves the splitter to the left, the result gets 16 px wider, → 16 px narrower, with Shift 64 px; Home 320, End 640;
// a double click sets 400. Dragging with the mouse is only an addition (Pointer Events with setPointerCapture; width =
// start width + start position − current position, limited to 320 to 640). The width goes to layoutSettingsStore per key
// step and when a drag ends, not while dragging; `onResize` gets every width the window shows.

export const SPLITTER_DOUBLE_CLICK_WIDTH = DEFAULT_LAYOUT_SETTINGS.resultWidth;

const clamp = (px: number) => Math.min(RESULT_WIDTH_MAX, Math.max(RESULT_WIDTH_MIN, Math.round(px)));

/** The width after `key` (with or without Shift), or null for a key the splitter does not handle. */
export function splitterKeyWidth(key: string, shiftKey: boolean, width: number): number | null {
  const step = shiftKey ? 64 : 16;
  switch (key) {
    case "ArrowLeft":
      return clamp(width + step);
    case "ArrowRight":
      return clamp(width - step);
    case "Home":
      return RESULT_WIDTH_MIN;
    case "End":
      return RESULT_WIDTH_MAX;
    default:
      return null;
  }
}

export function ResultSplitter(props: { width: number; onResize: (px: number) => void }) {
  const { width, onResize } = props;
  const drag = useRef<{ startX: number; startWidth: number; width: number } | null>(null);

  const remember = (px: number) => {
    layoutSettingsStore.setResultWidth(px);
    onResize(layoutSettingsStore.get().resultWidth);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const next = splitterKeyWidth(event.key, event.shiftKey, width);
    if (next === null) return;
    event.preventDefault();
    remember(next);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    // No text selection while dragging.
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { startX: event.clientX, startWidth: width, width };
  };

  const onPointerMove = (event: PointerEvent) => {
    const current = drag.current;
    if (!current) return;
    current.width = clamp(current.startWidth + current.startX - event.clientX);
    onResize(current.width);
  };

  // After pointerup and pointercancel; a click without movement writes nothing.
  const onLostPointerCapture = () => {
    const current = drag.current;
    drag.current = null;
    if (current && current.width !== current.startWidth) remember(current.width);
  };

  return (
    <div
      className="result-splitter"
      role="separator"
      aria-orientation="vertical"
      aria-valuemin={RESULT_WIDTH_MIN}
      aria-valuemax={RESULT_WIDTH_MAX}
      aria-valuenow={width}
      aria-label={messages["UI-003.resizeResult"]}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onDoubleClick={() => remember(SPLITTER_DOUBLE_CLICK_WIDTH)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onLostPointerCapture={onLostPointerCapture}
    />
  );
}
