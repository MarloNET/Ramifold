// The referenced nodes in a message to the AI (#534): the block itself and the message without it. It stands at the
// start of the message or directly after the plan outline and the node's own result (#546).

const REFERENCES =
  /^((?:<plan-outline>\n[\s\S]*?\n<\/plan-outline>\n\n)?(?:<current-result [^>]*>[\s\S]*?<\/current-result>\n\n)?)(<referenced-nodes>\n[\s\S]*?\n<\/referenced-nodes>)\n\n/;

export const referencesOf = (message: string): string | null => REFERENCES.exec(message)?.[2] ?? null;
export const withoutReferences = (message: string): string => message.replace(REFERENCES, "$1");
