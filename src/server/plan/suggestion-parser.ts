// Checks the answer of a suggestion request (TechSpec 2.9 "Antwort prüfen", REQ-037): pure. The title length is
// checked only when a suggestion is accepted, so titles over 200 code points are taken over unchanged.

export type ParsedSuggestion = { title: string; objective: string };

const CODE_BLOCK = /^\s*```(?:json)?\s*\n([\s\S]*?)\n?\s*```\s*$/;

/**
 * `result` of the run → suggestions in the order of the AI, or null (`unusable_result`): an enclosing ```json code
 * block is removed, the part from the first `{` to the last `}` is parsed; usable if `suggestions` is an array with at
 * least one entry and every entry has a `title` (string) that is not empty after trimming. A missing `objective` is "".
 */
export function parseSuggestions(text: string): ParsedSuggestion[] | null {
  const unwrapped = CODE_BLOCK.exec(text)?.[1] ?? text;
  const first = unwrapped.indexOf("{");
  const last = unwrapped.lastIndexOf("}");
  if (first === -1 || last < first) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(unwrapped.slice(first, last + 1));
  } catch {
    return null;
  }
  const list = (parsed as { suggestions?: unknown } | null)?.suggestions;
  if (!Array.isArray(list) || list.length === 0) return null;
  const suggestions: ParsedSuggestion[] = [];
  for (const entry of list) {
    const { title, objective } = (entry ?? {}) as { title?: unknown; objective?: unknown };
    if (typeof title !== "string" || title.trim() === "") return null;
    suggestions.push({ title, objective: typeof objective === "string" ? objective : "" });
  }
  return suggestions;
}
