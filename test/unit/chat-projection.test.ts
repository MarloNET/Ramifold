import { describe, expect, it } from "vitest";
import type { ChatEventLine } from "../../src/server/area/file-schemas";
import { validatePlanTree, type LoadedChat } from "../../src/server/area/plan-validator";
import { projectChat } from "../../src/server/plan/chat-projection";
import { chatViewSchema } from "../../src/shared/api-schemas";
import type { CauseCode } from "../../src/shared/codes";

// projectChat (TechSpec 2.7 "Projektion") without a running AI request (MAR-1553, task #78), with one (task #109) and
// with the ends and resends of task #116.

const CHAT = "01JDQ7Z8M3A6Y2W4X5V7T9R5C0";
const NODE = "01JDQ7Z8M3A6Y2W4X5V7T9R5N0";
const Q1 = "01JDQ7Z8M3A6Y2W4X5V7T9R5Q1";
const Q2 = "01JDQ7Z8M3A6Y2W4X5V7T9R5Q2";
const A1 = "01JDQ7Z8M3A6Y2W4X5V7T9R5A1";
const A2 = "01JDQ7Z8M3A6Y2W4X5V7T9R5A2";
const at = (minute: number) => `2026-11-24T09:${String(minute).padStart(2, "0")}:00.000Z`;

function chat(...events: ChatEventLine[]): LoadedChat {
  return { chatId: CHAT, header: { t: "chat", id: CHAT, nodeId: NODE, createdAt: at(0) }, events };
}
const question = (id: string, minute: number, text = `question ${id}`): ChatEventLine => ({ t: "planner_message", id, text, at: at(minute) });
const start = (id: string, replyTo: string, minute: number, sessionRebuilt = false): ChatEventLine => ({
  t: "ai_start",
  id,
  replyTo,
  sessionRebuilt,
  at: at(minute),
});
const text = (id: string, value: string): ChatEventLine => ({ t: "ai_text", id, text: value });
const end = (id: string, status: "complete" | "incomplete" | "aborted", minute: number, cause?: CauseCode): ChatEventLine =>
  cause === undefined ? { t: "ai_end", id, status, at: at(minute) } : { t: "ai_end", id, status, cause, at: at(minute) };

const project = (loaded: LoadedChat | null) => chatViewSchema.parse(projectChat(loaded));

describe("projectChat", () => {
  it("without a chat file: no chat id and no entries (UI-003.empty)", () => {
    expect(project(null)).toEqual({ chatId: null, entries: [] });
  });

  it("question and complete answer in the order of their first lines; the text is all ai_text in order", () => {
    const view = project(
      chat(question(Q1, 1, "Welche Modelle?"), start(A1, Q1, 2), text(A1, "BGE-M3 "), text(A1, "und E5"), end(A1, "complete", 3)),
    );
    expect(view).toEqual({
      chatId: CHAT,
      entries: [
        { kind: "planner", id: Q1, text: "Welche Modelle?", at: at(1), status: "sent", cause: null, resendable: false, references: [], outdatedReferences: [], answersTo: null },
        {
          kind: "ai",
          id: A1,
          replyTo: Q1,
          text: "BGE-M3 und E5",
          at: at(2),
          status: "complete",
          cause: null,
          sessionRebuilt: false,
          derived: false,
          resendable: false,
          resultChange: null,
          questions: null,
        },
      ],
    });
  });

  it("a question carries the ids of its references; an old line has none", () => {
    const references = [{ nodeId: NODE, resultVersionId: null }];
    const { entries } = project(chat({ t: "planner_message", id: Q1, text: `[#1](node:${NODE})`, references, at: at(1) }, question(Q2, 2)));
    const planner = entries.filter((entry) => entry.kind === "planner");
    expect(planner[0]).toMatchObject({ id: Q1, references: [NODE] });
    expect(planner[1]).toMatchObject({ id: Q2, references: [] });
  });

  it.each([
    ["incomplete", "timeout", true],
    ["aborted", "aborted_by_planner", false],
  ] as const)("answer with ai_end %s keeps status and cause; resendable only when incomplete", (status, cause, resendable) => {
    const [, answer] = project(chat(question(Q1, 1), start(A1, Q1, 2), text(A1, "Teil"), end(A1, status, 3, cause))).entries;
    expect(answer).toMatchObject({ kind: "ai", id: A1, text: "Teil", status, cause, resendable });
  });

  it.each(["network", "usage_limit", "provider_error", "agent_exited", "agent_protocol", "timeout", "instance_stopped", "unknown"] as const)(
    "incomplete with cause %s: delivered parts stay, the cause is kept, the answer is the latest entry and resendable",
    (cause) => {
      const view = project(chat(question(Q1, 1), start(A1, Q1, 2), text(A1, "Teil 1 "), text(A1, "Teil 2"), end(A1, "incomplete", 3, cause)));
      expect(view.entries[0]).toMatchObject({ kind: "planner", id: Q1, status: "sent", resendable: false });
      expect(view.entries[1]).toMatchObject({ kind: "ai", id: A1, text: "Teil 1 Teil 2", status: "incomplete", cause, derived: false, resendable: true });
    },
  );

  it("incomplete before the first text part (e.g. usage_limit): an answer without text with its cause", () => {
    const [, answer] = project(chat(question(Q1, 1), start(A1, Q1, 2), end(A1, "incomplete", 2, "usage_limit"))).entries;
    expect(answer).toMatchObject({ id: A1, text: "", status: "incomplete", cause: "usage_limit", resendable: true });
  });

  it("an incomplete answer that is no longer the latest entry is not resendable", () => {
    const view = project(chat(question(Q1, 1), start(A1, Q1, 2), end(A1, "incomplete", 3, "network"), question(Q2, 4), start(A2, Q2, 5), end(A2, "complete", 6)));
    expect(view.entries.map((e) => e.resendable)).toEqual([false, false, false, false]);
  });

  it("answer without ai_end (Ramifold stopped hard): incomplete with instance_stopped and its text", () => {
    const [, answer] = project(chat(question(Q1, 1), start(A1, Q1, 2), text(A1, "halb"))).entries;
    expect(answer).toMatchObject({ id: A1, text: "halb", status: "incomplete", cause: "instance_stopped", derived: false, resendable: true });
  });

  it("torn last line (ai_end cut off in the file): the loaded chat projects the answer as incomplete, instance_stopped", () => {
    const PLAN = "01JDQ7Z8M3A6Y2W4X5V7T9R5P1";
    const line = (value: unknown) => `${JSON.stringify(value)}\n`;
    const file = [chat().header, question(Q1, 1), start(A1, Q1, 2), text(A1, "halb")].map(line).join("") + '{"t":"ai_end","id":"01JD';
    const check = validatePlanTree({
      planId: PLAN,
      symlinks: [],
      unreadableDirs: [],
      planJson: line({ format: 1, id: PLAN, createdAt: at(0), profile: "software" }),
      nodes: [
        {
          name: `${NODE}.json`,
          text: line({ id: NODE, parentId: null, position: "a0", title: "Root", objective: "", createdAt: at(0), updatedAt: at(0) }),
        },
      ],
      results: [],
      chats: [{ name: `${CHAT}.jsonl`, text: file }],
    });
    if (!check.readable) throw new Error("expected a readable plan");
    const [, answer] = project(check.plan.chats.get(NODE) ?? null).entries;
    expect(answer).toMatchObject({ id: A1, text: "halb", status: "incomplete", cause: "instance_stopped", resendable: true });
  });

  it("sent question without any answer: derived entry (b) directly after the question", () => {
    const view = project(chat(question(Q1, 1), start(A1, Q1, 2), end(A1, "complete", 3), question(Q2, 4)));
    expect(view.entries.map((e) => [e.kind, e.id])).toEqual([
      ["planner", Q1],
      ["ai", A1],
      ["planner", Q2],
      ["ai", null],
    ]);
    expect(view.entries[3]).toEqual({
      kind: "ai",
      id: null,
      replyTo: Q2,
      text: "",
      at: null,
      status: "incomplete",
      cause: "instance_stopped",
      sessionRebuilt: false,
      derived: true,
      resendable: true,
      resultChange: null,
      questions: null,
    });
  });

  it("question not_sent: the last planner_status decides; cause only with not_sent; no derived entry", () => {
    const notSent = project(
      chat(question(Q1, 1), { t: "planner_status", id: Q1, status: "not_sent", cause: "not_authenticated", at: at(2) }),
    );
    expect(notSent.entries).toEqual([
      { kind: "planner", id: Q1, text: `question ${Q1}`, at: at(1), status: "not_sent", cause: "not_authenticated", resendable: true, references: [], outdatedReferences: [], answersTo: null },
    ]);

    const sentAgain = project(
      chat(
        question(Q1, 1),
        { t: "planner_status", id: Q1, status: "not_sent", cause: "not_authenticated", at: at(2) },
        { t: "planner_status", id: Q1, status: "sent", at: at(3) },
        start(A1, Q1, 3),
        end(A1, "complete", 4),
      ),
    );
    expect(sentAgain.entries[0]).toMatchObject({ status: "sent", cause: null, resendable: false });
  });

  it("two answers to one question (Send again after incomplete): both in order, only the newest is resendable", () => {
    const view = project(
      chat(question(Q1, 1), start(A1, Q1, 2), end(A1, "incomplete", 3, "timeout"), start(A2, Q1, 4, true), end(A2, "incomplete", 5, "timeout")),
    );
    expect(view.entries.map((e) => [e.id, e.resendable])).toEqual([
      [Q1, false],
      [A1, false],
      [A2, true],
    ]);
    expect(view.entries[2]).toMatchObject({ sessionRebuilt: true });
  });
});

describe("projectChat with a running request (task #109)", () => {
  const running = (events: ChatEventLine[], replyTo: string, aiMessageId: string) =>
    chatViewSchema.parse(projectChat(chat(...events), { replyTo, aiMessageId }));

  it("running request without ai_start → derived entry (a) directly after the question: running, no text, not resendable", () => {
    const view = running([question(Q1, 1), start(A1, Q1, 2), end(A1, "complete", 3), question(Q2, 4)], Q2, A2);
    expect(view.entries.at(-1)).toEqual({
      kind: "ai",
      id: null,
      replyTo: Q2,
      text: "",
      at: null,
      status: "running",
      cause: null,
      sessionRebuilt: false,
      derived: true,
      resendable: false,
      resultChange: null,
      questions: null,
    });
    expect(view.entries.map((e) => e.id)).toEqual([Q1, A1, Q2, null]);
    expect(view.entries.some((e) => e.kind === "ai" && e.status === "incomplete")).toBe(false);
  });

  it("ai_start and ai_text without ai_end of the running request → running with its text, never resendable", () => {
    const view = running([question(Q1, 1), start(A1, Q1, 2), text(A1, "BGE-M3")], Q1, A1);
    expect(view.entries).toHaveLength(2);
    expect(view.entries[1]).toMatchObject({ id: A1, status: "running", cause: null, text: "BGE-M3", derived: false, resendable: false });
  });

  it("Send again after incomplete, before ai_start: the running answer follows below the incomplete one, nothing resendable", () => {
    const view = running([question(Q1, 1), start(A1, Q1, 2), text(A1, "halb"), end(A1, "incomplete", 3, "network")], Q1, A2);
    expect(view.entries.map((e) => [e.id, e.kind === "ai" ? e.status : e.status])).toEqual([
      [Q1, "sent"],
      [A1, "incomplete"],
      [null, "running"],
    ]);
    expect(view.entries.filter((e) => e.resendable)).toEqual([]);
  });

  it("Send again after incomplete, after ai_start: the new answer follows below the incomplete one", () => {
    const view = running([question(Q1, 1), start(A1, Q1, 2), end(A1, "incomplete", 3, "network"), start(A2, Q1, 4), text(A2, "neu")], Q1, A2);
    expect(view.entries.map((e) => e.id)).toEqual([Q1, A1, A2]);
    expect(view.entries[2]).toMatchObject({ status: "running", text: "neu", derived: false });
  });

  it("Send again of a not_sent question: the question stays one entry, the running answer follows it", () => {
    const notSent: ChatEventLine = { t: "planner_status", id: Q1, status: "not_sent", cause: "not_authenticated", at: at(2) };
    const view = running([question(Q1, 1), notSent], Q1, A1);
    expect(view.entries.map((e) => [e.id, e.status])).toEqual([
      [Q1, "not_sent"],
      [null, "running"],
    ]);
    expect(view.entries.filter((e) => e.resendable)).toEqual([]);
  });

  it("an answer without ai_end of another request stays incomplete with instance_stopped; resendable only the newest entry, never running", () => {
    const view = running([question(Q1, 1), start(A1, Q1, 2), question(Q2, 3)], Q2, A2);
    expect(view.entries[1]).toMatchObject({ id: A1, status: "incomplete", cause: "instance_stopped", resendable: false });
    expect(view.entries.at(-1)).toMatchObject({ status: "running", resendable: false });
    expect(view.entries.filter((e) => e.resendable)).toEqual([]);
  });
});

describe("projectChat: questions of the AI (#558)", () => {
  const S1 = "01JDQ7Z8M3A6Y2W4X5V7T9R5S1";
  const S2 = "01JDQ7Z8M3A6Y2W4X5V7T9R5S2";
  const asked = (text: string) => [{ question: text, multiSelect: false, options: [{ label: "Camp", description: "Beds.", recommended: true }] }];
  const questions = (id: string, answerId: string, text = "Where?"): ChatEventLine => ({ t: "questions", id, answerId, questions: asked(text), at: at(3) });
  const reply = (id: string, minute: number, answersTo: string): ChatEventLine => ({ t: "planner_message", id, text: "Where?\n  → Camp", answersTo, at: at(minute) });
  const answer = [question(Q1, 1), start(A1, Q1, 2), text(A1, "One question."), questions(S1, A1), end(A1, "complete", 3)];
  const questionsOf = (loaded: LoadedChat, id = A1) => {
    const entry = project(loaded).entries.find((candidate) => candidate.id === id);
    return entry?.kind === "ai" ? entry.questions : undefined;
  };

  it("are open at the latest entry, also without a text of the answer", () => {
    expect(questionsOf(chat(...answer))).toEqual({ id: S1, state: "open", questions: asked("Where?") });
    expect(questionsOf(chat(question(Q1, 1), start(A1, Q1, 2), questions(S1, A1), end(A1, "complete", 3)))).toMatchObject({ state: "open" });
  });

  it.each(["incomplete", "aborted"] as const)("an answer that is %s has none", (status) => {
    expect(questionsOf(chat(question(Q1, 1), start(A1, Q1, 2), questions(S1, A1), end(A1, status, 3)))).toBeNull();
  });

  it("AC-29: a crash after the line, before ai_end, leaves no questions", () => {
    expect(questionsOf(chat(...answer.slice(0, -1)))).toBeNull();
  });

  it("of several lines of an answer the last one counts; a line of an unknown answer is ignored", () => {
    const loaded = chat(question(Q1, 1), start(A1, Q1, 2), questions(S1, A1), questions(S2, A1, "When?"), questions(S1, A2), end(A1, "complete", 3));
    expect(questionsOf(loaded)).toEqual({ id: S2, state: "open", questions: asked("When?") });
    expect(project(loaded).entries).toHaveLength(2);
  });

  it("an empty list, possible only in a file changed by hand, counts as none", () => {
    const empty: ChatEventLine = { t: "questions", id: S1, answerId: A1, questions: [], at: at(3) };
    expect(questionsOf(chat(question(Q1, 1), start(A1, Q1, 2), empty, end(A1, "complete", 3)))).toBeNull();
  });

  it("are answered by a message that names them, also if it was not sent", () => {
    const answered = chat(...answer, reply(Q2, 4, S1));
    expect(questionsOf(answered)).toMatchObject({ state: "answered" });
    expect(project(answered).entries[2]).toMatchObject({ id: Q2, answersTo: S1 });
    const notSent: ChatEventLine = { t: "planner_status", id: Q2, status: "not_sent", cause: "not_authenticated", at: at(4) };
    expect(questionsOf(chat(...answer, reply(Q2, 4, S1), notSent))).toMatchObject({ state: "answered" });
  });

  it("are closed by another message", () => {
    const loaded = chat(...answer, question(Q2, 4));
    expect(questionsOf(loaded)).toMatchObject({ id: S1, state: "closed" });
    expect(project(loaded).entries[2]).toMatchObject({ id: Q2, answersTo: null });
  });

  it("a message that names unknown questions keeps the id and answers nothing", () => {
    const loaded = chat(...answer, reply(Q2, 4, S2));
    expect(questionsOf(loaded)).toMatchObject({ state: "closed" });
    expect(project(loaded).entries[2]).toMatchObject({ answersTo: S2 });
  });
});
