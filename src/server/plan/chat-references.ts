import { referencesIn } from "../../shared/node-references";
import type { NodeReference } from "../area/file-schemas";
import type { LoadedPlan } from "../area/plan-validator";
import type { ChatReference } from "../context/node-references";
import { projectChat } from "./chat-projection";
import { latestResultVersion } from "./tree-model";

// The nodes a chat refers to, read from its saved lines (#534). For each node the version of the latest sent reference
// counts; a question sent again takes the versions of the `ai_start` of its latest answer.

/** The existing ones of the given nodes with their current result version, as stored with a question or an answer. */
export function currentVersions(plan: LoadedPlan, nodeIds: readonly string[]): NodeReference[] {
  return nodeIds
    .filter((nodeId) => plan.nodes.some((node) => node.id === nodeId))
    .map((nodeId) => ({ nodeId, resultVersionId: latestResultVersion(plan.results.get(nodeId) ?? [])?.id ?? null }));
}

/**
 * The referenced nodes of the sent questions of the chat of `nodeId`. `current`: the question of this request, which
 * counts also while it is `not_sent`; `versions` replaces its versions ("Send again").
 */
export function chatReferences(plan: LoadedPlan, nodeId: string, current?: { messageId: string; versions?: readonly NodeReference[] }): ChatReference[] {
  const chat = plan.chats.get(nodeId) ?? null;
  const versionsOf = new Map<string, readonly NodeReference[]>();
  for (const line of chat?.events ?? []) {
    if (line.references === undefined) continue;
    if (line.t === "planner_message") versionsOf.set(line.id, line.references);
    if (line.t === "ai_start") versionsOf.set(line.replyTo, line.references);
  }
  if (current?.versions !== undefined) versionsOf.set(current.messageId, current.versions);

  const references = new Map<string, ChatReference>();
  for (const question of projectChat(chat).entries) {
    const isCurrent = question.id === current?.messageId;
    if (question.kind !== "planner" || (question.status !== "sent" && !isCurrent)) continue;
    for (const { number, nodeId: id } of referencesIn(question.text, question.references)) {
      const version = versionsOf.get(question.id)?.find((reference) => reference.nodeId === id);
      const writtenNumbers = references.get(id)?.writtenNumbers ?? [];
      references.set(id, {
        nodeId: id,
        writtenNumbers: isCurrent || writtenNumbers.includes(number) ? writtenNumbers : [...writtenNumbers, number],
        result: resultOf(plan, version),
        inMessage: isCurrent,
      });
    }
  }
  return [...references.values()];
}

function resultOf(plan: LoadedPlan, reference: NodeReference | undefined): ChatReference["result"] {
  if (reference === undefined) return "missing";
  if (reference.resultVersionId === null) return null;
  const version = plan.results.get(reference.nodeId)?.find((candidate) => candidate.id === reference.resultVersionId);
  return version === undefined ? "missing" : { status: version.status, content: version.content };
}
