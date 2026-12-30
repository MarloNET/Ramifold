// The plan outline at the start of a message to the AI (`messageWithOutline`): the outline itself and the text after it.

const OUTLINE = /^(<plan-outline>\n[\s\S]*?\n<\/plan-outline>)\n\n/;

export const outlineOf = (message: string): string | null => OUTLINE.exec(message)?.[1] ?? null;
export const withoutOutline = (message: string): string => message.replace(OUTLINE, "");
