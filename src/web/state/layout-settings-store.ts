// Layout settings in the browser (TechSpec 2.19 "Layout-Einstellungen", REQ-077): one entry `ramifold.layout` in the
// localStorage of the address, JSON {"resultWidth", "planCollapsed", "resultCollapsed"}, every field optional; no path,
// no ids, no content. The only place in src/web that touches the browser storage (ESLint no-restricted-globals and
// no-restricted-properties). Read once, synchronously, when the module loads (before the first render); every invalid
// field falls back to its default. A change first updates the state of this window, then re-reads the entry and writes
// it back with only the changed field set, so that a window never overwrites another window's change to the other
// values. Every exception of the storage is dropped silently: no message, no console output, no server call; the value
// then holds in this window until it is reloaded. No `storage` listener: other windows take a change over on reload.

export const LAYOUT_SETTINGS_KEY = "ramifold.layout";
export const RESULT_WIDTH_MIN = 320;
export const RESULT_WIDTH_MAX = 640;

export type LayoutSettings = { resultWidth: number; planCollapsed: boolean; resultCollapsed: boolean };

export const DEFAULT_LAYOUT_SETTINGS: LayoutSettings = { resultWidth: 400, planCollapsed: false, resultCollapsed: false };

/** The valid fields of an entry; none for a missing or unparsable one. */
function validFields(text: string | null): Partial<LayoutSettings> {
  let entry: unknown;
  try {
    entry = JSON.parse(text ?? "null");
  } catch {
    return {};
  }
  if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return {};
  const { resultWidth, planCollapsed, resultCollapsed } = entry as Record<string, unknown>;
  const fields: Partial<LayoutSettings> = {};
  if (typeof resultWidth === "number" && Number.isFinite(resultWidth) && resultWidth >= RESULT_WIDTH_MIN && resultWidth <= RESULT_WIDTH_MAX) {
    fields.resultWidth = Math.round(resultWidth);
  }
  if (typeof planCollapsed === "boolean") fields.planCollapsed = planCollapsed;
  if (typeof resultCollapsed === "boolean") fields.resultCollapsed = resultCollapsed;
  return fields;
}

/** `storage` is a getter: already `window.localStorage` itself throws when the browser blocks site data. */
export function createLayoutSettingsStore(storage: () => Storage) {
  let settings: LayoutSettings = { ...DEFAULT_LAYOUT_SETTINGS };
  try {
    settings = { ...settings, ...validFields(storage().getItem(LAYOUT_SETTINGS_KEY)) };
  } catch {
    // Blocked storage: the defaults hold.
  }

  const change = (field: Partial<LayoutSettings>) => {
    settings = { ...settings, ...field };
    try {
      const target = storage();
      target.setItem(LAYOUT_SETTINGS_KEY, JSON.stringify({ ...validFields(target.getItem(LAYOUT_SETTINGS_KEY)), ...field }));
    } catch {
      // Blocked or full storage: the value holds in this window until it is reloaded.
    }
  };

  return {
    get: (): LayoutSettings => settings,
    /** Clamps to 320 to 640 CSS px. */
    setResultWidth: (px: number) =>
      change({ resultWidth: Math.min(RESULT_WIDTH_MAX, Math.max(RESULT_WIDTH_MIN, Math.round(px))) }),
    setPlanCollapsed: (value: boolean) => change({ planCollapsed: value }),
    setResultCollapsed: (value: boolean) => change({ resultCollapsed: value }),
  };
}

export const layoutSettingsStore = createLayoutSettingsStore(() => window.localStorage);
