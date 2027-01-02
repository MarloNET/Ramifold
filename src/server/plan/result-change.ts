import { z } from "zod";
import type { ChatEntryDto, ResultChangeDto } from "../../shared/api-schemas";
import { nonEmptyTextRule } from "../../shared/validation-rules";
import type { LoadedPlan } from "../area/plan-validator";
import { latestResultVersion } from "./tree-model";

// A change of a node's result that the AI proposes and the planner applies or discards (#547), pure.

/** What the AI passes: either targeted replacements or the whole new text. */
export const resultChangeInputSchema = z.strictObject({
  edits: z.array(z.strictObject({ oldText: z.string(), newText: z.string() })).optional(),
  content: z.string().optional(),
});

/** `reason` is written for the AI, which can correct its call. */
export type ResultChangeOutcome = { ok: true; content: string } | { ok: false; reason: string };

/** The new text of the result `current` (null without a result) after the change `input`; saves nothing. */
export function applyResultChange(current: string | null, input: unknown): ResultChangeOutcome {
  const parsed = resultChangeInputSchema.safeParse(input);
  if (!parsed.success) return rejected(parsed.error.issues.map(describeIssue).join("; "));
  const { edits, content } = parsed.data;
  if (edits !== undefined && content !== undefined) return rejected("Pass edits or content, not both.");

  let next: string;
  if (content !== undefined) {
    next = decodeAt(content);
  } else if (edits !== undefined) {
    if (edits.length === 0) return rejected("edits is empty.");
    if (current === null) return rejected("There is no result yet, so there is nothing to edit. Pass content.");
    next = current;
    for (const [index, edit] of edits.entries()) {
      const oldText = decodeAt(edit.oldText);
      if (oldText === "") return rejected(`Edit ${index + 1}: oldText is empty.`);
      const start = next.indexOf(oldText);
      if (start === -1) return rejected(`Edit ${index + 1}: oldText was not found.`);
      if (next.indexOf(oldText, start + 1) !== -1) return rejected(`Edit ${index + 1}: oldText was found more than once.`);
      next = next.slice(0, start) + decodeAt(edit.newText) + next.slice(start + oldText.length);
    }
  } else {
    return rejected("Pass either edits or content.");
  }

  if (!nonEmptyTextRule(next).valid) return rejected("The result would be empty.");
  if (next === current) return rejected("The result would not change.");
  return { ok: true, content: next };
}

function rejected(reason: string): ResultChangeOutcome {
  return { ok: false, reason };
}

/** The AI gets every `@` in a message as `&#64;` (`buildCurrentResult`, `escapeOutline`) and may write it back like that. */
export function decodeAt(text: string): string {
  return text.replaceAll("&#64;", "@");
}

function describeIssue({ path, message }: z.core.$ZodIssue): string {
  const [field, index, ...rest] = path;
  if (field === "edits" && typeof index === "number") return [`Edit ${index + 1}`, ...rest, message].join(": ");
  return [...path, message].join(": ");
}

/**
 * The entries of the chat of `nodeId` with the change each answer proposes. Its state is not stored but derived from the
 * chat lines and the result versions. Only the text decides whether a change is outdated, not the status.
 */
export function withResultChanges(plan: LoadedPlan, nodeId: string, entries: ChatEntryDto[]): ChatEntryDto[] {
  const answerIds = new Set(entries.flatMap((entry) => (entry.kind === "ai" && entry.id !== null ? [entry.id] : [])));
  const lines = plan.chats.get(nodeId)?.events ?? [];
  const changes = lines.flatMap((line) => (line.t === "result_change" && answerIds.has(line.answerId) ? [line] : []));
  const ended = new Set(lines.flatMap((line) => (line.t === "result_change_end" ? [line.id] : [])));
  const versions = plan.results.get(nodeId) ?? [];
  const saved = latestResultVersion(versions)?.content ?? null;

  const byAnswer = new Map<string, ResultChangeDto>();
  for (const change of changes) {
    const applied = versions.find((version) => version.change?.id === change.id);
    const base = versions.find((version) => version.id === change.baseVersionId);
    const before = base?.content ?? null;
    const beforeKnown = change.baseVersionId === null || base !== undefined;
    let state: ResultChangeDto["state"] = "open";
    if (applied !== undefined) state = "applied";
    else if (ended.has(change.id)) state = "discarded";
    else if (change !== changes.at(-1)) state = "replaced";
    else if (!beforeKnown || saved !== before) state = "outdated";
    byAnswer.set(change.answerId, { id: change.id, mode: change.mode, state, before, beforeKnown, after: applied?.content ?? change.content });
  }
  return entries.map((entry) => (entry.kind === "ai" && entry.id !== null ? { ...entry, resultChange: byAnswer.get(entry.id) ?? null } : entry));
}
