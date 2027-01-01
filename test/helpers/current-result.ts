// The node's own result in a message to the AI (#546), without the empty line after it. It stands at the start of the
// message or directly after the plan outline.

const CURRENT_RESULT = /^(?:<plan-outline>\n[\s\S]*?\n<\/plan-outline>\n\n)?(<current-result [^>]*>[\s\S]*?<\/current-result>)\n\n/;

export const currentResultOf = (message: string): string | null => CURRENT_RESULT.exec(message)?.[1] ?? null;
