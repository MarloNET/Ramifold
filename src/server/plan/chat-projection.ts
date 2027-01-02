import type { ChatEntryDto, ChatViewDto } from "../../shared/api-schemas";
import type { ChatEventLine } from "../area/file-schemas";
import type { LoadedChat } from "../area/plan-validator";

// Projection of the chat lines (TechSpec 2.7, "Projektion"), pure. Entries in the order of the first line of each
// message. An answer without `ai_end` is `running` if it belongs to the running request, else `incomplete` with
// `instance_stopped` (Ramifold stopped hard, AC-REQ-028-03). Derived entries after the question: (a) the running
// request without `ai_start` → answer `running` without text, after the earlier answers to the question ("Send again"
// after `incomplete`: the new answer follows below the incomplete one); (b) a sent question without any answer and not
// running → `incomplete` with `instance_stopped`. Only the latest entry can be `resendable`.
// Questions of a complete answer (#558): `answered` by a message that names them, else `open` at the latest entry, else
// `closed`. This is the only place that derives their state.

type PlannerEntry = Extract<ChatEntryDto, { kind: "planner" }>;
type AiEntry = Extract<ChatEntryDto, { kind: "ai" }>;

/** The running chat request of this chat: the question it answers and the id of its answer (TechSpec 3.3). */
export type RunningChat = { replyTo: string; aiMessageId: string };

/** The chat of a node as `ChatViewDto`; without a chat file `{chatId: null, entries: []}`. */
export function projectChat(chat: LoadedChat | null, running: RunningChat | null = null): ChatViewDto {
  if (chat === null) return { chatId: null, entries: [] };

  const questions = new Map<string, PlannerEntry>();
  const answers = new Map<string, AiEntry>();
  /** Answers with their `ai_end` line; later lines of such an answer are ignored. */
  const ended = new Set<string>();
  /** The last questions of each answer. */
  const asked = new Map<string, Extract<ChatEventLine, { t: "questions" }>>();
  const order: ChatEntryDto[] = [];

  for (const line of chat.events) {
    switch (line.t) {
      case "planner_message": {
        if (questions.has(line.id)) break;
        const entry: PlannerEntry = {
          kind: "planner",
          id: line.id,
          text: line.text,
          at: line.at,
          status: "sent",
          cause: null,
          resendable: false,
          references: (line.references ?? []).map((reference) => reference.nodeId),
          // Needs the plan: `outdatedReferences` in chat-references.ts.
          outdatedReferences: [],
          answersTo: line.answersTo ?? null,
        };
        questions.set(line.id, entry);
        order.push(entry);
        break;
      }
      case "planner_status": {
        const question = questions.get(line.id);
        if (question === undefined) break;
        question.status = line.status;
        question.cause = line.status === "not_sent" ? (line.cause ?? null) : null;
        break;
      }
      case "ai_start": {
        if (answers.has(line.id)) break;
        // Until its ai_end: running if it belongs to the running request, else Ramifold was stopped hard.
        const isRunning = running?.aiMessageId === line.id;
        const entry: AiEntry = {
          kind: "ai",
          id: line.id,
          replyTo: line.replyTo,
          text: "",
          at: line.at,
          status: isRunning ? "running" : "incomplete",
          cause: isRunning ? null : "instance_stopped",
          sessionRebuilt: line.sessionRebuilt,
          derived: false,
          resendable: false,
          // Needs the plan: `withResultChanges` in result-change.ts.
          resultChange: null,
          questions: null,
        };
        answers.set(line.id, entry);
        order.push(entry);
        break;
      }
      case "ai_text": {
        const answer = answers.get(line.id);
        if (answer !== undefined && !ended.has(line.id)) answer.text += line.text;
        break;
      }
      case "questions":
        // Ramifold never writes an empty list; a file changed by hand must not break the chat.
        if (line.questions.length > 0) asked.set(line.answerId, line);
        break;
      case "ai_end": {
        const answer = answers.get(line.id);
        if (answer === undefined || ended.has(line.id)) break;
        ended.add(line.id);
        answer.status = line.status;
        answer.cause = line.cause ?? null;
        break;
      }
    }
  }

  const answered = new Set([...answers.values()].map((answer) => answer.replyTo));
  // (a) only while the running answer has no `ai_start` line yet, for a question of this chat.
  const runningWithoutStart = running !== null && !answers.has(running.aiMessageId) && questions.has(running.replyTo);
  const entries: ChatEntryDto[] = [];
  for (const item of order) {
    entries.push(item);
    if (item.kind !== "planner") continue;
    if (item.status === "sent" && !answered.has(item.id) && item.id !== running?.replyTo) entries.push(derivedIncomplete(item.id));
  }
  if (runningWithoutStart) {
    const after = entries.findLastIndex((entry) => (entry.kind === "planner" ? entry.id : entry.replyTo) === running.replyTo);
    entries.splice(after + 1, 0, derivedRunning(running.replyTo));
  }

  const last = entries.at(-1);
  if (last !== undefined) {
    last.resendable = last.kind === "planner" ? last.status === "not_sent" : last.status === "incomplete";
  }
  const answersTo = new Set([...questions.values()].map((question) => question.answersTo));
  for (const [answerId, line] of asked) {
    const answer = answers.get(answerId);
    if (answer?.status !== "complete") continue;
    answer.questions = { id: line.id, state: answersTo.has(line.id) ? "answered" : answer === last ? "open" : "closed", questions: line.questions };
  }
  return { chatId: chat.chatId, entries };
}

/** Derived entry (a): the running request has no `ai_start` line yet. */
function derivedRunning(replyTo: string): AiEntry {
  return { ...derivedIncomplete(replyTo), status: "running", cause: null };
}

/** Derived entry (b): a sent question without any answer and without a running request (Ramifold stopped hard). */
function derivedIncomplete(replyTo: string): AiEntry {
  return {
    kind: "ai",
    id: null,
    replyTo,
    text: "",
    at: null,
    status: "incomplete",
    cause: "instance_stopped",
    sessionRebuilt: false,
    derived: true,
    resendable: false,
    resultChange: null,
    questions: null,
  };
}
