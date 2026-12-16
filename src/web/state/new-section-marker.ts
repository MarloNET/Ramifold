// Pure rules of the marker "New" (TechSpec 2.17 "Herkunft und New", A-19, A-UX-33): line ends `\r\n` and `\r` become
// `\n`, white space at the end of a line goes.

const lines = (text: string) => text.replace(/\r\n?/gu, "\n").split("\n").map((line) => line.replace(/\s+$/u, ""));

/** The first line of `text` that is not empty after the normalization; null if there is none. */
export function firstContentLine(text: string): string | null {
  return lines(text).find((line) => line !== "") ?? null;
}
