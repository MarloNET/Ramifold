// isSubmitKey (TechSpec 2.7 "Eingabe und Senden", A-UX-24): does a key press submit? "enter" is Enter without Shift,
// Ctrl, Alt and Meta (chat field, single-line "Title"); "mod_enter" is Ctrl/Cmd+Enter (multi-line fields). Never during
// an IME composition: `isComposing`, or `keyCode` 229, because Safari reports the key that ends a composition with
// `isComposing === false` (Baseline v0.10 section 6). Callers pass the native event (`event.nativeEvent` in React).

export type SubmitKeyMode = "enter" | "mod_enter";

export type SubmitKeyEvent = Pick<KeyboardEvent, "key" | "shiftKey" | "ctrlKey" | "altKey" | "metaKey" | "isComposing" | "keyCode">;

export function isSubmitKey(event: SubmitKeyEvent, mode: SubmitKeyMode): boolean {
  // `keyCode` is deprecated, but the only signal Safari gives for the key that ends a composition.
  if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return false;
  if (mode === "enter") return !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey;
  return event.ctrlKey || event.metaKey;
}
