import { describe, expect, it } from "vitest";
import type { ChatEventLine, ResultVersionFile } from "../../src/server/area/file-schemas";
import type { LoadedPlan } from "../../src/server/area/plan-validator";
import { projectChat } from "../../src/server/plan/chat-projection";
import { applyResultChange, withResultChanges } from "../../src/server/plan/result-change";
import { chatViewSchema } from "../../src/shared/api-schemas";

// A change of a node's result proposed by the AI (#547).

describe("applyResultChange (#547)", () => {
  const edit = (oldText: string, newText: string) => ({ oldText, newText });

  it("applies the edits one after another; the second may match text of the first", () => {
    expect(applyResultChange("Use Redis.\nKeep it.", { edits: [edit("Redis", "Postgres 17"), edit("Postgres 17.\nKeep", "Postgres 18.\nDrop")] })).toEqual({
      ok: true,
      content: "Use Postgres 18.\nDrop it.",
    });
  });

  it("content replaces the whole text and may be the first result", () => {
    expect(applyResultChange("old", { content: " new\n" })).toEqual({ ok: true, content: " new\n" });
    expect(applyResultChange(null, { content: "first" })).toEqual({ ok: true, content: "first" });
  });

  it.each<[string, string | null, unknown, RegExp]>([
    ["oldText empty", "a b", { edits: [edit("a", "x"), edit("", "y")] }, /^Edit 2: .*empty/],
    ["oldText not found", "a b", { edits: [edit("a", "x"), edit("a", "y")] }, /^Edit 2: .*not found/],
    ["oldText found more than once", "a b a", { edits: [edit("a", "x")] }, /^Edit 1: .*more than once/],
    ["oldText found twice, overlapping", "aaa", { edits: [edit("aa", "x")] }, /^Edit 1: .*more than once/],
    ["newText missing", "a b", { edits: [edit("a", "x"), { oldText: "b" }] }, /^Edit 2: /],
    ["unknown field in an edit", "a b", { edits: [{ ...edit("a", "x"), all: true }] }, /^Edit 1: .*"all"/],
    ["edits empty", "a", { edits: [] }, /edits is empty/],
    ["edits and content", "a", { edits: [edit("a", "x")], content: "x" }, /not both/],
    ["neither edits nor content", "a", {}, /either edits or content/],
    ["unknown field", "a", { content: "x", nodeId: "1" }, /"nodeId"/],
    ["no object", "a", "x", /expected object/],
    ["result empty", "a", { edits: [edit("a", "")] }, /would be empty/],
    ["result only whitespace", "a", { content: " \n\t" }, /would be empty/],
    ["result unchanged by content", "a", { content: "a" }, /would not change/],
    ["result unchanged by edits", "a", { edits: [edit("a", "b"), edit("b", "a")] }, /would not change/],
    ["edits without a result", null, { edits: [edit("a", "x")] }, /no result yet/],
  ])("rejected: %s", (_name, current, input, reason) => {
    expect(applyResultChange(current, input)).toEqual({ ok: false, reason: expect.stringMatching(reason) });
  });

  it("&#64; is read as @, every other character stays as it is", () => {
    const special = `& " < > &amp; &lt;`;
    expect(applyResultChange(`mail a@b.de ${special}`, { edits: [edit("a&#64;b.de", "&#64;c &#64;d")] })).toEqual({ ok: true, content: `mail @c @d ${special}` });
    expect(applyResultChange(null, { content: `&#64;x ${special}` })).toEqual({ ok: true, content: `@x ${special}` });
  });

  it("replacement patterns in newText are plain text", () => {
    expect(applyResultChange("a b c", { edits: [edit("b", "$& $1")] })).toEqual({ ok: true, content: "a $& $1 c" });
  });
});

describe("withResultChanges (#547)", () => {
  const id = (suffix: string) => `01JDQ7Z8M3A6Y2W4X5V7T9R${suffix}`;
  const [NODE, CHAT, Q1, A1, A2, C1, C2, V1, V2, V3] = [id("000"), id("0C0"), id("0Q1"), id("0A1"), id("0A2"), id("0C1"), id("0C2"), id("0V1"), id("0V2"), id("0V3")];
  const at = (minute: number) => `2027-01-01T09:0${minute}:00.000Z`;

  const version = (versionId: string, minute: number, content: string, more: Partial<ResultVersionFile> = {}): ResultVersionFile => ({
    id: versionId,
    nodeId: NODE,
    status: "concept",
    content,
    createdAt: at(minute),
    ...more,
  });
  const change = (changeId: string, answerId: string, baseVersionId: string | null, content: string): ChatEventLine => ({
    t: "result_change",
    id: changeId,
    answerId,
    mode: "review",
    baseVersionId,
    content,
    at: at(2),
  });
  const discarded = (changeId: string): ChatEventLine => ({ t: "result_change_end", id: changeId, status: "discarded", at: at(3) });

  /** `resultChange` of the two answers A1 and A2 of a chat with these further lines. */
  function changesOf(versions: ResultVersionFile[], ...lines: ChatEventLine[]) {
    const events: ChatEventLine[] = [{ t: "planner_message", id: Q1, text: "Change it", at: at(1) }];
    for (const answerId of [A1, A2]) {
      events.push({ t: "ai_start", id: answerId, replyTo: Q1, sessionRebuilt: false, at: at(1) }, { t: "ai_end", id: answerId, status: "complete", at: at(2) });
    }
    const plan: LoadedPlan = {
      planId: id("0P0"),
      createdAt: at(0),
      title: "T",
      nodes: [{ id: NODE, parentId: null, position: "a0", title: "T", objective: "", createdAt: at(0), updatedAt: at(0) }],
      results: new Map([[NODE, versions]]),
      chats: new Map([[NODE, { chatId: CHAT, header: { t: "chat", id: CHAT, nodeId: NODE, createdAt: at(0) }, events: [...events, ...lines] }]]),
    };
    const view = projectChat(plan.chats.get(NODE)!);
    const { entries } = chatViewSchema.parse({ ...view, entries: withResultChanges(plan, NODE, view.entries) });
    return entries.flatMap((entry) => (entry.kind === "ai" ? [entry.resultChange] : []));
  }

  const BASE = version(V1, 0, "old");
  const OPEN = { id: C1, mode: "review", state: "open", before: "old", beforeKnown: true, after: "new" };

  it("the saved text is the one the change was made for: open", () => {
    expect(changesOf([BASE], change(C1, A1, V1, "new"))).toEqual([OPEN, null]);
  });

  it("a first result: open without a text before, outdated once there is a result", () => {
    const first = { ...OPEN, before: null };
    expect(changesOf([], change(C1, A1, null, "new"))[0]).toEqual(first);
    expect(changesOf([BASE], change(C1, A1, null, "new"))[0]).toEqual({ ...first, state: "outdated" });
  });

  it("outdated while the saved text is another one; changed back or only another status: open", () => {
    const other = version(V2, 3, "other");
    expect(changesOf([BASE, other], change(C1, A1, V1, "new"))[0]).toEqual({ ...OPEN, state: "outdated" });
    expect(changesOf([BASE, other, version(V3, 4, "old")], change(C1, A1, V1, "new"))[0]).toEqual(OPEN);
    expect(changesOf([BASE, version(V2, 3, "old", { status: "fixed" })], change(C1, A1, V1, "new"))[0]).toEqual(OPEN);
  });

  it("the version it was made for is missing: outdated, the text before is not known", () => {
    expect(changesOf([version(V2, 3, "old")], change(C1, A1, V1, "new"))[0]).toEqual({ ...OPEN, state: "outdated", before: null, beforeKnown: false });
  });

  it("replaced by a later change, also when the version it was made for is missing (AC-19)", () => {
    const lines = [change(C1, A1, V1, "new"), change(C2, A2, V1, "newer")];
    expect(changesOf([BASE], ...lines)).toEqual([{ ...OPEN, state: "replaced" }, { ...OPEN, id: C2, after: "newer" }]);
    expect(changesOf([], ...lines)[0]).toMatchObject({ state: "replaced", beforeKnown: false });
  });

  it("discarded stays discarded after a later change; the later one stays open", () => {
    const states = changesOf([BASE], change(C1, A1, V1, "new"), discarded(C1), change(C2, A2, V1, "newer")).map((entry) => entry?.state);
    expect(states).toEqual(["discarded", "open"]);
  });

  it("applied comes before everything else and shows the text of its version", () => {
    const applied = version(V2, 3, "new, edited", { change: { id: C1, kind: "edit" } });
    const lines = [change(C1, A1, V1, "new"), discarded(C1), change(C2, A2, V2, "newer")];
    expect(changesOf([BASE, applied, version(V3, 4, "other")], ...lines)[0]).toEqual({ ...OPEN, state: "applied", after: "new, edited" });
  });

  it("a change of an unknown answer is ignored and replaces nothing (AC-29)", () => {
    expect(changesOf([BASE], change(C1, A1, V1, "new"), change(C2, id("0A9"), V1, "newer"))).toEqual([OPEN, null]);
  });
});
