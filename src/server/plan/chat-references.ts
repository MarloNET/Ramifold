import type { ChatEntryDto, OutdatedReferenceDto } from "../../shared/api-schemas";
import { referencesIn } from "../../shared/node-references";
import type { NodeReference } from "../area/file-schemas";
import type { LoadedPlan } from "../area/plan-validator";
import { resultChanged, type ChatReference } from "../context/node-references";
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
  const versionsOf = versionsByQuestion(plan, nodeId, current);
  const references = new Map<string, ChatReference>();
  for (const question of projectChat(plan.chats.get(nodeId) ?? null).entries) {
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

/**
 * The entries of the chat of `nodeId` with the outdated references of each question (#537). Each one is compared on its
 * own. A question not sent is never "changed": "Send again" takes the state of then. `current`: the running question.
 */
export function outdatedReferences(
  plan: LoadedPlan,
  nodeId: string,
  entries: readonly ChatEntryDto[],
  current?: { messageId: string; versions?: readonly NodeReference[] },
): ChatEntryDto[] {
  const versionsOf = versionsByQuestion(plan, nodeId, current);
  const titles = new Map<string, string>();
  for (const line of plan.chats.get(nodeId)?.events ?? []) {
    if (line.t !== "planner_message") continue;
    for (const reference of line.references ?? []) if (reference.title !== undefined) titles.set(`${line.id} ${reference.nodeId}`, reference.title);
  }
  return entries.map((entry) => {
    if (entry.kind !== "planner") return entry;
    const outdated = entry.references.flatMap((id): OutdatedReferenceDto[] => {
      const title = titles.get(`${entry.id} ${id}`) ?? null;
      if (!plan.nodes.some((node) => node.id === id)) return [{ nodeId: id, state: "deleted", title }];
      const before = resultOf(plan, versionsOf.get(entry.id)?.find((reference) => reference.nodeId === id));
      const changed = entry.status === "sent" && resultChanged(before, latestResultVersion(plan.results.get(id) ?? []));
      return changed ? [{ nodeId: id, state: "changed", title }] : [];
    });
    return { ...entry, outdatedReferences: outdated };
  });
}

/** The versions of the references per question: of the question, or of the latest answer to it after "Send again". */
function versionsByQuestion(plan: LoadedPlan, nodeId: string, current?: { messageId: string; versions?: readonly NodeReference[] }) {
  const versionsOf = new Map<string, readonly NodeReference[]>();
  for (const line of plan.chats.get(nodeId)?.events ?? []) {
    if (line.references === undefined) continue;
    if (line.t === "planner_message") versionsOf.set(line.id, line.references);
    if (line.t === "ai_start") versionsOf.set(line.replyTo, line.references);
  }
  if (current?.versions !== undefined) versionsOf.set(current.messageId, current.versions);
  return versionsOf;
}

function resultOf(plan: LoadedPlan, reference: NodeReference | undefined): ChatReference["result"] {
  if (reference === undefined) return "missing";
  if (reference.resultVersionId === null) return null;
  const version = plan.results.get(reference.nodeId)?.find((candidate) => candidate.id === reference.resultVersionId);
  return version === undefined ? "missing" : { status: version.status, content: version.content };
}
