import { describe, expect, it } from "vitest";
import type { NodeFile, ResultVersionFile } from "../../src/server/area/file-schemas";
import type { LoadedPlan } from "../../src/server/area/plan-validator";
import type { AiRequestKind } from "../../src/server/plan/ai-request-coordinator";
import { RamifoldTools } from "../../src/server/plan/ramifold-tools";

// The open access of the running AI request to the tools of Ramifold (#547, #558): token, known text, rejections, last calls.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R8P1";
const NODE = "01JDQ7Z8M3A6Y2W4X5V7T9R8A1";
const REQUEST = "01JDQ7Z8M3A6Y2W4X5V7T9R8Q1";
const V1 = "01JDQ7Z8M3A6Y2W4X5V7T9R8V1";
const V2 = "01JDQ7Z8M3A6Y2W4X5V7T9R8V2";
const AT = "2027-01-01T08:00:00.000Z";
const RECORDED = "Recorded. Ramifold shows it to the planner after your answer. Do not say that it is saved.";
const STOP = /Do not call this tool again in this answer\. Tell the planner that the change failed\./;

const version = (id: string, content: string): ResultVersionFile => ({ id, nodeId: NODE, status: "concept", content, createdAt: AT });

/** A question for the tool; without labels with two options. */
const asked = (question: string, labels: string[] = []) => ({
  question,
  options: (labels.length === 0 ? ["Camp", "Tent"] : labels).map((label, index) => ({ label, description: "Why.", recommended: index === 0 })),
});
const recordedQuestion = (question: string) => [{ ...asked(question), multiSelect: false }];

function setup(content: string | null = "Cost: 40", kind: AiRequestKind = "chat") {
  const node: NodeFile = { id: NODE, parentId: null, position: "a0", title: "RAG", objective: "", createdAt: AT, updatedAt: AT };
  const plan: LoadedPlan = { planId: PLAN_ID, createdAt: AT, title: "RAG", nodes: [node], results: new Map(), chats: new Map() };
  if (content !== null) plan.results.set(NODE, [version(V1, content)]);
  const runtime = { state: "writable" as "writable" | "read_only", planId: PLAN_ID, plan, stamp: null as never, detectedAt: null };
  const tool = new RamifoldTools({ planRegistry: { getLoaded: async () => runtime }, port: () => 4100 });
  const { url, token } = tool.open({ requestId: REQUEST, kind, planId: PLAN_ID, nodeId: NODE });
  if (kind === "chat") tool.told(REQUEST, content);
  /** The planner saves while the answer runs. */
  const save = (text: string) => void plan.results.set(NODE, [...(plan.results.get(NODE) ?? []), version(V2, text)]);
  const edit = (oldText: string, newText: string) => tool.call(token, "propose_result_change", { edits: [{ oldText, newText }] });
  const ask = (question: string, ...labels: string[]) => tool.call(token, "ask_questions", { questions: [asked(question, labels)] });
  return { tool, url, token, plan, runtime, save, edit, ask };
}

describe("RamifoldTools access", () => {
  it("opens with the address of the server and a new token of 32 random bytes per request", () => {
    const { tool, url, token } = setup();
    expect(url).toBe("http://127.0.0.1:4100/mcp");
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(tool.accepts(token)).toBe(true);
    const next = tool.open({ requestId: V2, kind: "chat", planId: PLAN_ID, nodeId: NODE });
    expect(next.token).not.toBe(token);
    expect(tool.accepts(token)).toBe(false);
  });

  it("accepts only the whole token, and none after close", async () => {
    const { tool, token } = setup();
    for (const wrong of ["", "x", token.slice(1), `${token}x`, "ä".repeat(43), "A".repeat(43)]) expect(tool.accepts(wrong), wrong).toBe(false);
    expect(tool.close(REQUEST).proposal).toBeNull();
    expect(tool.accepts(token)).toBe(false);
    expect(await tool.call(token, "propose_result_change", { content: "New" })).toMatchObject({ isError: true });
  });

  it("close of another request changes nothing", () => {
    const { tool, token } = setup();
    expect(tool.close(V2).proposal).toBeNull();
    expect(tool.accepts(token)).toBe(true);
  });
});

describe("RamifoldTools.call", () => {
  it("records a change with the current version as base and answers word for word", async () => {
    const { tool, edit } = setup();
    expect(await edit("40", "50")).toEqual({ isError: false, text: RECORDED });
    expect(tool.close(REQUEST).proposal).toEqual({ baseVersionId: V1, content: "Cost: 50" });
    expect(tool.close(REQUEST).proposal).toBeNull();
  });

  it("records a first result without a base", async () => {
    const { tool, token } = setup(null);
    expect(await tool.call(token, "propose_result_change", { content: "First" })).toEqual({ isError: false, text: RECORDED });
    expect(tool.close(REQUEST).proposal).toEqual({ baseVersionId: null, content: "First" });
  });

  it("the last recorded call counts, each from the saved text, also if a later one is rejected", async () => {
    const { tool, edit } = setup();
    await edit("40", "50");
    await edit("40", "60");
    const rejected = await edit("70", "80");
    expect(rejected).toMatchObject({ isError: true });
    expect(rejected.text).toContain("Ramifold still shows the planner your last recorded change.");
    expect(tool.close(REQUEST).proposal).toEqual({ baseVersionId: V1, content: "Cost: 60" });
  });

  it("rejects with the reason and the current text", async () => {
    const { tool, edit } = setup();
    const { isError, text } = await edit("70", "80");
    expect(isError).toBe(true);
    expect(text).toContain("Edit 1: oldText was not found.");
    expect(text).toMatch(/Cost: 40$/);
    expect(text).not.toMatch(STOP);
    expect(text).not.toContain("recorded");
    expect(tool.close(REQUEST).proposal).toBeNull();
  });

  it.each([{ edits: [{ oldText: "Cost", newText: "Price" }] }, { content: "Rewritten" }])(
    "AC-36: rejects %j on a text the AI does not know, and takes the next call",
    async (input) => {
      const { tool, token, save } = setup();
      save("Cost: 45");
      const rejected = await tool.call(token, "propose_result_change", input);
      expect(rejected).toMatchObject({ isError: true });
      expect(rejected.text).toMatch(/has changed[\s\S]*Cost: 45$/);
      expect(await tool.call(token, "propose_result_change", input)).toEqual({ isError: false, text: RECORDED });
      expect(tool.close(REQUEST).proposal).toMatchObject({ baseVersionId: V2 });
    },
  );

  it("only the text decides: a new version with the same text is no unknown state", async () => {
    const { tool, edit, save } = setup();
    save("Cost: 40");
    expect(await edit("40", "50")).toMatchObject({ isError: false });
    expect(tool.close(REQUEST).proposal).toEqual({ baseVersionId: V2, content: "Cost: 50" });
  });

  it("from the third rejection on tells the AI to stop, and takes no further call", async () => {
    const { tool, edit } = setup();
    for (const last of [false, false, true]) expect(STOP.test((await edit("70", "80")).text)).toBe(last);
    const further = await edit("40", "50");
    expect(further).toMatchObject({ isError: true });
    expect(further.text).toMatch(STOP);
    expect(tool.close(REQUEST).proposal).toBeNull();
  });

  it.each(["suggest", "summarize"] as const)("AC-25: rejects every call of a request of kind %s", async (kind) => {
    const { tool, token } = setup("Cost: 40", kind);
    for (let call = 0; call < 2; call += 1) expect(await tool.call(token, "propose_result_change", { content: "New" })).toMatchObject({ isError: true });
    expect(tool.close(REQUEST).proposal).toBeNull();
  });

  it("rejects while the plan is read-only or after the node was deleted", async () => {
    const readOnly = setup();
    readOnly.runtime.state = "read_only";
    expect(await readOnly.edit("40", "50")).toMatchObject({ isError: true });
    expect(readOnly.tool.close(REQUEST).proposal).toBeNull();
    const deleted = setup();
    deleted.plan.nodes = [];
    expect(await deleted.edit("40", "50")).toMatchObject({ isError: true });
    expect(deleted.tool.close(REQUEST).proposal).toBeNull();
  });

  it("a call that is still running when the request ends records nothing", async () => {
    const { tool, edit } = setup();
    const running = edit("40", "50");
    expect(tool.close(REQUEST).proposal).toBeNull();
    expect(await running).toMatchObject({ isError: true });
  });
});

describe("RamifoldTools.restart", () => {
  it("keeps the token and forgets the proposal and the rejections of the first run, also of a call still running", async () => {
    const { tool, token, edit } = setup();
    await edit("40", "50");
    for (let call = 0; call < 3; call += 1) await edit("70", "80");
    const running = edit("40", "50");
    tool.restart(REQUEST);
    expect(await running).toMatchObject({ isError: true });
    expect(tool.accepts(token)).toBe(true);
    expect((await edit("70", "80")).text).not.toMatch(STOP);
    expect(tool.close(REQUEST).proposal).toBeNull();
  });

  it("forgets a text the AI got only from a rejection: the new run has the text of the message again", async () => {
    const { tool, edit, save } = setup();
    save("Cost: 45");
    expect(await edit("45", "50")).toMatchObject({ isError: true });
    tool.restart(REQUEST);
    expect((await edit("45", "50")).text).toMatch(/has changed/);
    expect(await edit("45", "50")).toMatchObject({ isError: false });
  });
});

describe("RamifoldTools.call of ask_questions (#558)", () => {
  const RECORDED_QUESTION = "Recorded. Ramifold shows the questions below your answer. End your answer now. Do not repeat the questions and do not assume answers.";
  const ASK_IN_TEXT = "Do not call this tool again in this answer. Ask your questions in plain text.";
  const END = "Do not call this tool again in this answer. End your answer now.";
  const STILL_SHOWN = "Ramifold still shows your last recorded questions.";

  it("records the question and answers word for word", async () => {
    const { tool, ask } = setup();
    expect(await ask("Where?")).toEqual({ isError: false, text: RECORDED_QUESTION });
    expect(tool.close(REQUEST)).toEqual({ proposal: null, questions: recordedQuestion("Where?") });
  });

  it("AC-12: the last recorded call counts, also after a later rejection", async () => {
    const { tool, ask } = setup();
    await ask("First?");
    await ask("Second?");
    const rejected = await ask("Third?", "One");
    expect(rejected).toMatchObject({ isError: true });
    expect(rejected.text).toMatch(/^Rejected: .*options/);
    expect(rejected.text).toContain(STILL_SHOWN);
    expect(tool.close(REQUEST).questions).toEqual(recordedQuestion("Second?"));
  });

  it("from the third rejection on the AI asks in plain text, and no further call is taken", async () => {
    const { tool, ask } = setup();
    for (const last of [false, false, true]) {
      const { text } = await ask("Where?", "One");
      expect(text.endsWith(ASK_IN_TEXT)).toBe(last);
      expect(text).not.toContain(STILL_SHOWN);
      expect(text).not.toMatch(/result|change/);
    }
    expect(await ask("Where?")).toEqual({ isError: true, text: ASK_IN_TEXT });
    expect(tool.close(REQUEST).questions).toBeNull();
  });

  it("with a recorded question the third rejection ends the answer, so that the question does not come as text too", async () => {
    const { tool, ask } = setup();
    await ask("Where?");
    for (const last of [false, false, true]) {
      const { text } = await ask("Where?", "One");
      expect(text).toContain(STILL_SHOWN);
      expect(text.endsWith(END)).toBe(last);
      expect(text).not.toContain("plain text");
    }
    expect((await ask("When?")).text).toBe(`${STILL_SHOWN}\n\n${END}`);
    expect(tool.close(REQUEST).questions).toEqual(recordedQuestion("Where?"));
  });

  it("counts the rejections of each tool on its own", async () => {
    const { ask, edit } = setup();
    for (let call = 0; call < 3; call += 1) await edit("70", "80");
    expect(await ask("Where?")).toMatchObject({ isError: false });
    const other = setup();
    for (let call = 0; call < 3; call += 1) await other.ask("Where?", "One");
    expect(await other.edit("40", "50")).toEqual({ isError: false, text: RECORDED });
  });

  it("a proposal and a question of the same request are both in close", async () => {
    const { tool, ask, edit } = setup();
    await edit("40", "50");
    await ask("Where?");
    expect(tool.close(REQUEST)).toEqual({ proposal: { baseVersionId: V1, content: "Cost: 50" }, questions: recordedQuestion("Where?") });
  });

  it("a result the AI does not know does not matter for a question", async () => {
    const { ask, save } = setup();
    save("Cost: 45");
    expect(await ask("Where?")).toMatchObject({ isError: false });
  });

  it.each(["suggest", "summarize"] as const)("AC-24: rejects every call of a request of kind %s", async (kind) => {
    const { tool, ask } = setup("Cost: 40", kind);
    for (let call = 0; call < 2; call += 1) {
      expect(await ask("Where?")).toEqual({ isError: true, text: "This tool is not available for this task. The questions were not recorded. Finish the task without it." });
    }
    expect(tool.close(REQUEST).questions).toBeNull();
  });

  it("rejects while the plan is read-only, after the node was deleted and after the request has ended", async () => {
    const readOnly = setup();
    readOnly.runtime.state = "read_only";
    expect(await readOnly.ask("Where?")).toEqual({ isError: true, text: "Rejected: The plan is read-only at the moment." });
    expect(readOnly.tool.close(REQUEST).questions).toBeNull();
    const deleted = setup();
    deleted.plan.nodes = [];
    expect(await deleted.ask("Where?")).toEqual({ isError: true, text: "Rejected: The node was deleted." });
    const ended = setup();
    const running = ended.ask("Where?");
    expect(ended.tool.close(REQUEST).questions).toBeNull();
    for (const answer of [await running, await ended.ask("Where?")]) {
      expect(answer).toEqual({ isError: true, text: "This request has ended. The questions were not recorded." });
    }
  });

  it("restart forgets the question and the rejections of the first run", async () => {
    const { tool, ask } = setup();
    await ask("Where?");
    for (let call = 0; call < 3; call += 1) await ask("Where?", "One");
    tool.restart(REQUEST);
    const { text } = await ask("Where?", "One");
    expect(text).not.toContain(STILL_SHOWN);
    expect(text).not.toContain("again");
    expect(tool.close(REQUEST).questions).toBeNull();
  });
});
