import { describe, expect, it } from "vitest";
import type { ChatEventLine, NodeFile, NodeReference } from "../../src/server/area/file-schemas";
import type { LoadedPlan } from "../../src/server/area/plan-validator";
import type { ContextNode } from "../../src/server/context/context-builder";
import { resultChanged, type ChatReference } from "../../src/server/context/node-references";
import { projectChat } from "../../src/server/plan/chat-projection";
import { chatReferences, outdatedReferences } from "../../src/server/plan/chat-references";
import { referenceMarker } from "../../src/shared/node-references";

// Which state of the referenced nodes counts in a chat (#534): the version of the latest sent reference.

const id = (suffix: string) => `01JDQ7Z8M3A6Y2W4X5V7T9R${suffix}`;
const [ROOT, N1, N2, CHAT, V1, V2, Q1, Q2, A1, A2] = ["000", "001", "002", "0C0", "0V1", "0V2", "0Q1", "0Q2", "0A1", "0A2"].map(id) as string[] as [
  string, string, string, string, string, string, string, string, string, string,
];
const AT = "2026-12-31T09:00:00.000Z";

const node = (nodeId: string, parentId: string | null, position: string): NodeFile => ({ id: nodeId, parentId, position, title: "T", objective: "", createdAt: AT, updatedAt: AT });
const ref = (nodeId: string, resultVersionId: string | null): NodeReference => ({ nodeId, resultVersionId });
const question = (questionId: string, text: string, references?: NodeReference[]): ChatEventLine => ({ t: "planner_message", id: questionId, text, references, at: AT });
const answer = (answerId: string, replyTo: string, references?: NodeReference[]): ChatEventLine[] => [
  { t: "ai_start", id: answerId, replyTo, sessionRebuilt: false, references, at: AT },
  { t: "ai_end", id: answerId, status: "complete", at: AT },
];
const notSent = (questionId: string): ChatEventLine => ({ t: "planner_status", id: questionId, status: "not_sent", cause: "not_authenticated", at: AT });

/** The chat of node 2; node 1 has the concept V1 and then the fixed plan V2. */
const planWith = (...events: ChatEventLine[]): LoadedPlan => ({
  planId: id("0P0"),
  createdAt: AT,
  title: "T",
  nodes: [node(ROOT, null, "a0"), node(N1, ROOT, "a0"), node(N2, ROOT, "a1")],
  results: new Map([
    [
      N1,
      [
        { id: V1, nodeId: N1, status: "concept", content: "old", createdAt: AT },
        { id: V2, nodeId: N1, status: "fixed", content: "new", createdAt: "2026-12-31T10:00:00.000Z" },
      ],
    ],
  ]),
  chats: new Map([[N2, { chatId: CHAT, header: { t: "chat", id: CHAT, nodeId: N2, createdAt: AT }, events }]]),
});
const M1 = referenceMarker("1", N1);
const OLD = { status: "concept", content: "old" };
const NEW = { status: "fixed", content: "new" };

describe("chatReferences (#534)", () => {
  it("the latest sent reference decides the version", () => {
    const plan = planWith(question(Q1, M1, [ref(N1, V1)]), ...answer(A1, Q1), question(Q2, referenceMarker("4", N1), [ref(N1, V2)]), ...answer(A2, Q2));
    expect(chatReferences(plan, N2)).toEqual([{ nodeId: N1, writtenNumbers: ["1", "4"], result: NEW, inMessage: false }]);
    expect(chatReferences(plan, N2, { messageId: Q2 })).toEqual([{ nodeId: N1, writtenNumbers: ["1"], result: NEW, inMessage: true }]);
  });

  it("without a result at the time of the reference the result is null, although there is one today", () => {
    expect(chatReferences(planWith(question(Q1, M1, [ref(N1, null)])), N2)[0]!.result).toBeNull();
  });

  it("a question not sent does not count", () => {
    const plan = planWith(question(Q1, M1, [ref(N1, V1)]), ...answer(A1, Q1), question(Q2, M1, [ref(N1, V2)]), notSent(Q2));
    expect(chatReferences(plan, N2)[0]!.result).toEqual(OLD);
    expect(chatReferences(planWith(question(Q1, M1, [ref(N1, V1)]), notSent(Q1)), N2)).toEqual([]);
  });

  it("a question sent again uses the versions of its ai_start", () => {
    const events = [question(Q1, M1, [ref(N1, V1)]), ...answer(A1, Q1), ...answer(A2, Q1, [ref(N1, V2)])];
    expect(chatReferences(planWith(...events), N2)[0]!.result).toEqual(NEW);
    // While it is sent again, the versions of this request count, also for a question not sent before.
    const again = { messageId: Q1, versions: [ref(N1, V2)] };
    expect(chatReferences(planWith(question(Q1, M1, [ref(N1, V1)]), notSent(Q1)), N2, again)).toEqual([
      { nodeId: N1, writtenNumbers: [], result: NEW, inMessage: true },
    ]);
  });

  it('a deleted node stays in the list; a missing version is "missing"', () => {
    const gone = id("009");
    const plan = planWith(
      question(Q1, `${M1} ${referenceMarker("3", gone)}`, [ref(N1, id("0V9")), ref(gone, V1)]),
      ...answer(A1, Q1),
    );
    expect(chatReferences(plan, N2)).toEqual([
      { nodeId: N1, writtenNumbers: ["1"], result: "missing", inMessage: false },
      { nodeId: gone, writtenNumbers: ["3"], result: "missing", inMessage: false },
    ]);
    // Sent again after the node was gone: its ai_start has no version for it.
    expect(chatReferences(planWith(question(Q1, M1, [ref(N1, V1)]), ...answer(A1, Q1, [])), N2)[0]!.result).toBe("missing");
  });

  it("a chat without the field has no references", () => {
    expect(chatReferences(planWith(question(Q1, M1), ...answer(A1, Q1)), N2)).toEqual([]);
    expect(chatReferences(planWith(), N1)).toEqual([]);
  });
});

describe("resultChanged (#537)", () => {
  it.each<[string, ChatReference["result"], ContextNode["result"], boolean]>([
    ["other content", { status: "concept", content: "a" }, { status: "concept", content: "b" }, true],
    ["other status", { status: "concept", content: "a" }, { status: "fixed", content: "a" }, true],
    ["first result", null, { status: "concept", content: "a" }, true],
    ["still no result", null, null, false],
    ["saved again without a change", { status: "concept", content: "a" }, { status: "concept", content: "a" }, false],
    ["version gone", "missing", { status: "concept", content: "a" }, true],
  ])("%s", (_name, before, today, changed) => expect(resultChanged(before, today)).toBe(changed));
});

describe("outdatedReferences (#537)", () => {
  /** What each question of the chat of node 2 says about its references; node 1 has the state V2 today. */
  const outdatedIn = (plan: LoadedPlan, current?: Parameters<typeof outdatedReferences>[3]) =>
    outdatedReferences(plan, N2, projectChat(plan.chats.get(N2)!).entries, current).flatMap((entry) => (entry.kind === "planner" ? [entry.outdatedReferences] : []));
  const CHANGED = { nodeId: N1, state: "changed", title: null };
  const GONE = id("009");

  it("every reference is compared on its own", () => {
    expect(outdatedIn(planWith(question(Q1, M1, [ref(N1, V1)]), ...answer(A1, Q1), question(Q2, M1, [ref(N1, V2)]), ...answer(A2, Q2)))).toEqual([[CHANGED], []]);
  });

  it("changed back to the first state: only the second reference is outdated", () => {
    const plan = planWith(question(Q1, M1, [ref(N1, V1)]), ...answer(A1, Q1), question(Q2, M1, [ref(N1, V2)]), ...answer(A2, Q2));
    plan.results.get(N1)!.push({ id: id("0V3"), nodeId: N1, status: "concept", content: "old", createdAt: "2026-12-31T11:00:00.000Z" });
    expect(outdatedIn(plan)).toEqual([[], [CHANGED]]);
  });

  it("of two referenced nodes only the changed one is outdated", () => {
    expect(outdatedIn(planWith(question(Q1, `${M1} ${referenceMarker("2", N2)}`, [ref(N1, V1), ref(N2, null)]), ...answer(A1, Q1)))).toEqual([[CHANGED]]);
  });

  it("sent again: the versions of the latest ai_start count", () => {
    expect(outdatedIn(planWith(question(Q1, M1, [ref(N1, V1)]), ...answer(A1, Q1), ...answer(A2, Q1, [ref(N1, V2)])))).toEqual([[]]);
  });

  it("while it is sent again, the versions of the request count", () => {
    expect(outdatedIn(planWith(question(Q1, M1, [ref(N1, V1)]), ...answer(A1, Q1)), { messageId: Q1, versions: [ref(N1, V2)] })).toEqual([[]]);
  });

  it("a question not sent is never changed, but names a deleted node", () => {
    expect(outdatedIn(planWith(question(Q1, M1, [ref(N1, V1)]), notSent(Q1)))).toEqual([[]]);
    expect(outdatedIn(planWith(question(Q1, referenceMarker("3", GONE), [ref(GONE, null)]), notSent(Q1)))).toEqual([[{ nodeId: GONE, state: "deleted", title: null }]]);
  });

  it('a deleted node keeps the title of the question, also after "Send again"', () => {
    const asked = question(Q1, referenceMarker("3", GONE), [{ ...ref(GONE, V1), title: "Hosting" }]);
    expect(outdatedIn(planWith(asked, ...answer(A1, Q1), ...answer(A2, Q1, [])))).toEqual([[{ nodeId: GONE, state: "deleted", title: "Hosting" }]]);
  });
});
