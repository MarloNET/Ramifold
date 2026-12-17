import { afterEach, describe, expect, it, vi } from "vitest";
import { createLayoutSettingsStore, LAYOUT_SETTINGS_KEY } from "../../src/web/state/layout-settings-store";

// layoutSettingsStore (TechSpec 2.19 "Layout-Einstellungen", REQ-077; AC-REQ-077-01, -09, -10, DER-367-02, DER-367-03).

const DEFAULTS = { resultWidth: 400, planCollapsed: false, resultCollapsed: false };

/** A Map-backed Storage with the entry `initial` under ramifold.layout (none for undefined). */
function memoryStorage(initial?: string) {
  const items = new Map<string, string>();
  if (initial !== undefined) items.set(LAYOUT_SETTINGS_KEY, initial);
  const storage = {
    getItem: vi.fn((key: string) => items.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => void items.set(key, value)),
  };
  return { storage: storage as unknown as Storage, items, calls: storage };
}

/** A Storage whose every access throws, as with blocked site data or a full quota. */
const throwingStorage = {
  getItem: () => {
    throw new DOMException("blocked", "SecurityError");
  },
  setItem: () => {
    throw new DOMException("full", "QuotaExceededError");
  },
} as unknown as Storage;

const stored = (items: Map<string, string>) => JSON.parse(items.get(LAYOUT_SETTINGS_KEY)!);

afterEach(() => vi.restoreAllMocks());

describe("layoutSettingsStore reading (DER-367-03)", () => {
  it("AC-REQ-077-01: without an entry it holds the defaults 400, plan and result expanded", () => {
    expect(createLayoutSettingsStore(() => memoryStorage().storage).get()).toEqual(DEFAULTS);
  });

  it("takes every valid field of the entry and rounds the width", () => {
    const { storage } = memoryStorage('{"resultWidth":560.4,"planCollapsed":true,"resultCollapsed":true}');
    expect(createLayoutSettingsStore(() => storage).get()).toEqual({ resultWidth: 560, planCollapsed: true, resultCollapsed: true });
  });

  it.each([
    ["AC-REQ-077-10: a width of 900 changed by hand", '{"resultWidth":900,"planCollapsed":true}', { ...DEFAULTS, planCollapsed: true }],
    ["a width below 320", '{"resultWidth":319.9}', DEFAULTS],
    ["a width as a string", '{"resultWidth":"560","resultCollapsed":true}', { ...DEFAULTS, resultCollapsed: true }],
    ["a non-boolean collapsed state", '{"resultWidth":320,"planCollapsed":"true","resultCollapsed":1}', { ...DEFAULTS, resultWidth: 320 }],
    ["missing fields", '{"resultWidth":640}', { ...DEFAULTS, resultWidth: 640 }],
  ])("uses the default for each invalid field: %s", (_name, entry, expected) => {
    const { storage } = memoryStorage(entry);
    expect(createLayoutSettingsStore(() => storage).get()).toEqual(expected);
  });

  it.each([["not JSON", "{resultWidth: 560"], ["JSON null", "null"], ["a JSON array", "[560]"], ["a JSON number", "560"]])(
    "an unreadable entry (%s) gives all defaults",
    (_name, entry) => {
      expect(createLayoutSettingsStore(() => memoryStorage(entry).storage).get()).toEqual(DEFAULTS);
    },
  );

  it("an exception on reading gives all defaults without console output", () => {
    const consoleSpies = (["log", "info", "warn", "error", "debug"] as const).map((name) => vi.spyOn(console, name));
    expect(createLayoutSettingsStore(() => throwingStorage).get()).toEqual(DEFAULTS);
    const getterThrows = () => {
      throw new DOMException("denied", "SecurityError");
    };
    expect(createLayoutSettingsStore(getterThrows).get()).toEqual(DEFAULTS);
    for (const spy of consoleSpies) expect(spy).not.toHaveBeenCalled();
  });

  it("reads the entry once, when it is created", () => {
    const { storage, items, calls } = memoryStorage('{"resultWidth":560}');
    const store = createLayoutSettingsStore(() => storage);
    items.set(LAYOUT_SETTINGS_KEY, '{"resultWidth":480}');
    expect(store.get().resultWidth).toBe(560);
    expect(store.get().resultWidth).toBe(560);
    expect(calls.getItem).toHaveBeenCalledTimes(1);
  });
});

describe("layoutSettingsStore writing (DER-367-02)", () => {
  it("AC-REQ-077-04: clamps the width to 320 to 640: 700 gives 640, 300 gives 320", () => {
    const { storage, items } = memoryStorage();
    const store = createLayoutSettingsStore(() => storage);
    store.setResultWidth(700);
    expect(store.get().resultWidth).toBe(640);
    expect(stored(items).resultWidth).toBe(640);
    store.setResultWidth(300);
    expect(store.get().resultWidth).toBe(320);
    expect(stored(items).resultWidth).toBe(320);
  });

  it("re-reads the entry and writes only the changed field, keeping a change another window made to the other values", () => {
    const { storage, items } = memoryStorage("{}");
    const store = createLayoutSettingsStore(() => storage);
    // Another window collapsed the plan after this window was loaded.
    items.set(LAYOUT_SETTINGS_KEY, '{"planCollapsed":true}');
    store.setResultWidth(560);
    expect(stored(items)).toEqual({ planCollapsed: true, resultWidth: 560 });
    // This window still shows its own state for the other values until it is reloaded (no live sync).
    expect(store.get()).toEqual({ ...DEFAULTS, resultWidth: 560 });

    items.set(LAYOUT_SETTINGS_KEY, '{"planCollapsed":true,"resultWidth":480}');
    store.setResultCollapsed(true);
    expect(stored(items)).toEqual({ planCollapsed: true, resultWidth: 480, resultCollapsed: true });
    store.setPlanCollapsed(false);
    expect(stored(items)).toEqual({ planCollapsed: false, resultWidth: 480, resultCollapsed: true });
    expect(store.get()).toEqual({ resultWidth: 560, planCollapsed: false, resultCollapsed: true });
  });

  it("drops invalid fields of the re-read entry and writes over an unreadable one", () => {
    const { storage, items } = memoryStorage();
    const store = createLayoutSettingsStore(() => storage);
    items.set(LAYOUT_SETTINGS_KEY, '{"resultWidth":900,"planCollapsed":true,"path":"/home/x"}');
    store.setResultCollapsed(true);
    expect(stored(items)).toEqual({ planCollapsed: true, resultCollapsed: true });
    items.set(LAYOUT_SETTINGS_KEY, "not json");
    store.setResultWidth(480);
    expect(stored(items)).toEqual({ resultWidth: 480 });
  });

  it("AC-REQ-077-09: an exception on writing is dropped silently, the value holds in the window", () => {
    const consoleSpies = (["log", "info", "warn", "error", "debug"] as const).map((name) => vi.spyOn(console, name));
    const store = createLayoutSettingsStore(() => throwingStorage);
    expect(() => store.setResultWidth(560)).not.toThrow();
    expect(() => store.setPlanCollapsed(true)).not.toThrow();
    expect(() => store.setResultCollapsed(true)).not.toThrow();
    expect(store.get()).toEqual({ resultWidth: 560, planCollapsed: true, resultCollapsed: true });
    for (const spy of consoleSpies) expect(spy).not.toHaveBeenCalled();
  });

  it("an exception only on setItem (quota) keeps the value in the window", () => {
    const { storage, calls } = memoryStorage();
    calls.setItem.mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const store = createLayoutSettingsStore(() => storage);
    store.setResultWidth(480);
    expect(store.get().resultWidth).toBe(480);
  });
});
