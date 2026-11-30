import type { ChatEntryDto, ChatViewDto } from "../../shared/api-schemas";
import type { LoadedChat } from "../area/plan-validator";

// Projection of the chat lines (TechSpec 2.7, "Projektion"), pure. Entries in the order of the first line of each
// message. Without a running AI request (MAR-1553): an answer without `ai_end` is `incomplete` with
// `instance_stopped`, and a sent question without any answer gets the derived entry (b). The running request
// (status `running`, derived entry (a)) follows with task #109.

type PlannerEntry = Extract<ChatEntryDto, { kind: "planner" }>;
type AiEntry = Extract<ChatEntryDto, { kind: "ai" }>;

/** The chat of a node as `ChatViewDto`; without a chat file `{chatId: null, entries: []}`. */
export function projectChat(chat: LoadedChat | null): ChatViewDto {
  if (chat === null) return { chatId: null, entries: [] };

  const questions = new Map<string, PlannerEntry>();
  const answers = new Map<string, AiEntry>();
  /** Answers with their `ai_end` line; later lines of such an answer are ignored. */
  const ended = new Set<string>();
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
        // Until its ai_end: no running request in this task, so Ramifold was stopped hard (AC-REQ-028-03).
        const entry: AiEntry = {
          kind: "ai",
          id: line.id,
          replyTo: line.replyTo,
          text: "",
          at: line.at,
          status: "incomplete",
          cause: "instance_stopped",
          sessionRebuilt: line.sessionRebuilt,
          derived: false,
          resendable: false,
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
  const entries: ChatEntryDto[] = [];
  for (const item of order) {
    if (item.kind === "planner") {
      entries.push(item);
      if (item.status === "sent" && !answered.has(item.id)) entries.push(derivedIncomplete(item.id));
    } else {
      entries.push(item);
    }
  }

  const last = entries.at(-1);
  if (last !== undefined) {
    last.resendable = last.kind === "planner" ? last.status === "not_sent" : last.status === "incomplete";
  }
  return { chatId: chat.chatId, entries };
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
  };
}
