import { generateKeyBetween, generateNKeysBetween } from "fractional-indexing";

// Position keys of the nodes (TechSpec 2.4 "Verhalten", 3.1): fractional indexes with the characters 0-9A-Za-z, so
// that a new or moved node gets a key between its neighbours without renumbering its siblings. null stands for the
// open end. Siblings are ordered by (position, id) in byte order (TreeModel).

/** A key between two neighbouring keys; `(last, null)` is the end of the sibling list. Throws for equal keys. */
export function positionKeyBetween(before: string | null, after: string | null): string {
  return generateKeyBetween(before, after);
}

/** `count` ascending keys between two keys, e.g. new keys for all siblings after equal keys (TechSpec 2.4). */
export function positionKeysBetween(before: string | null, after: string | null, count: number): string[] {
  return generateNKeysBetween(before, after, count);
}
