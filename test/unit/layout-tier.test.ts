import fsp from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { layoutTierOf, MEDIUM_QUERY, NARROW_QUERY } from "../../src/web/state/layout-tier";

// TechSpec 2.19 "Layout-Stufen": `wide` from 1280 CSS px, `medium` 1024 to below 1280, `narrow` below 1024, with the
// same limits as base.css (task #371).

/** matchMedia of a window `width` CSS px wide, for the `max-width` queries the tiers use. */
const windowOf = (width: number) => (query: string) => {
  const limit = /^\(max-width: (\d+(?:\.\d+)?)px\)$/.exec(query);
  if (limit === null) throw new Error(`unexpected query ${query}`);
  return width <= Number(limit[1]);
};

describe("layoutTierOf", () => {
  it.each([
    [1440, "wide"],
    [1280, "wide"],
    [1279.98, "medium"],
    [1279, "medium"],
    [1100, "medium"],
    [1024, "medium"],
    [1023.98, "narrow"],
    [1023, "narrow"],
    [853, "narrow"],
    [640, "narrow"],
  ] as const)("a window %d px wide is %s", (width, tier) => {
    expect(layoutTierOf(windowOf(width))).toBe(tier);
  });

  it("uses the limits of the media queries in base.css", async () => {
    const css = await fsp.readFile(path.join(import.meta.dirname, "../../src/web/styles/base.css"), "utf8");
    expect(css).toContain(`@media ${NARROW_QUERY} {`);
    expect(css).toContain(`@media ${MEDIUM_QUERY} {`);
  });
});
