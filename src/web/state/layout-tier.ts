import { useSyncExternalStore } from "react";

// Layout tier of the window (TechSpec 2.19 "Layout-Stufen"): `wide` from 1280 CSS px, `medium` 1024 to below 1280,
// `narrow` below 1024; browser zoom narrows the CSS width (125 % → 1024, 150 % → about 853, 200 % → 640 at 1280 px).
// The queries are the ones of the media queries in base.css, so that code and CSS never disagree on a tier, also at
// fractional widths under zoom. The display itself is CSS; code needs the tier only for remembering, the splitter, the
// drawer and the tabs of UI-004.

export type LayoutTier = "wide" | "medium" | "narrow";

export const NARROW_QUERY = "(max-width: 1023.98px)";
export const MEDIUM_QUERY = "(max-width: 1279.98px)";

/** The tier for a window whose media queries `matches` answers. */
export function layoutTierOf(matches: (query: string) => boolean): LayoutTier {
  if (matches(NARROW_QUERY)) return "narrow";
  return matches(MEDIUM_QUERY) ? "medium" : "wide";
}

function subscribe(onChange: () => void): () => void {
  const lists = [NARROW_QUERY, MEDIUM_QUERY].map((query) => window.matchMedia(query));
  for (const list of lists) list.addEventListener("change", onChange);
  return () => {
    for (const list of lists) list.removeEventListener("change", onChange);
  };
}

const currentTier = () => layoutTierOf((query) => window.matchMedia(query).matches);

/** The layout tier of this window; changes with the window width and the zoom. */
export function useLayoutTier(): LayoutTier {
  return useSyncExternalStore(subscribe, currentTier);
}
