// References to nodes in a chat message (#534): the stored text has `[#1](node:<node id>)` at the place of the typed
// `#1`. Only markers of the ids listed with the message count; every other one is plain text the planner typed.

const MARKER = /\[#(\d+(?:\.\d+)*)\]\(node:([0-9A-HJKMNP-TV-Z]{26})\)/g;

export function referenceMarker(number: string, nodeId: string): string {
  return `[#${number}](node:${nodeId})`;
}

/** The markers of the listed nodes in the order of the text, a node as often as it is named. */
export function referencesIn(text: string, nodeIds: readonly string[]): { number: string; nodeId: string }[] {
  return [...text.matchAll(MARKER)].map(([, number, nodeId]) => ({ number: number!, nodeId: nodeId! })).filter(({ nodeId }) => nodeIds.includes(nodeId));
}

export function replaceReferences(text: string, nodeIds: readonly string[], replace: (number: string, nodeId: string) => string): string {
  return text.replace(MARKER, (marker, number: string, nodeId: string) => (nodeIds.includes(nodeId) ? replace(number, nodeId) : marker));
}
