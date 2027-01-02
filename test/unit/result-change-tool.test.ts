import { describe, expect, it } from "vitest";
import type { NodeFile, ResultVersionFile } from "../../src/server/area/file-schemas";
import type { LoadedPlan } from "../../src/server/area/plan-validator";
import type { AiRequestKind } from "../../src/server/plan/ai-request-coordinator";
import { ResultChangeTool } from "../../src/server/plan/result-change-tool";

// The open access of the running AI request to propose_result_change (#547): token, known text, rejections, last proposal.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R8P1";
const NODE = "01JDQ7Z8M3A6Y2W4X5V7T9R8A1";
const REQUEST = "01JDQ7Z8M3A6Y2W4X5V7T9R8Q1";
const V1 = "01JDQ7Z8M3A6Y2W4X5V7T9R8V1";
const V2 = "01JDQ7Z8M3A6Y2W4X5V7T9R8V2";
const AT = "2027-01-01T08:00:00.000Z";
const RECORDED = "Recorded. Ramifold shows it to the planner after your answer. Do not say that it is saved.";
const STOP = /Do not call this tool again in this answer\. Tell the planner that the change failed\./;

const version = (id: string, content: string): ResultVersionFile => ({ id, nodeId: NODE, status: "concept", content, createdAt: AT });

function setup(content: string | null = "Cost: 40", kind: AiRequestKind = "chat") {
  const node: NodeFile = { id: NODE, parentId: null, position: "a0", title: "RAG", objective: "", createdAt: AT, updatedAt: AT };
  const plan: LoadedPlan = { planId: PLAN_ID, createdAt: AT, title: "RAG", nodes: [node], results: new Map(), chats: new Map() };
  if (content !== null) plan.results.set(NODE, [version(V1, content)]);
  const runtime = { state: "writable" as "writable" | "read_only", planId: PLAN_ID, plan, stamp: null as never, detectedAt: null };
  const tool = new ResultChangeTool({ planRegistry: { getLoaded: async () => runtime }, port: () => 4100 });
  const { url, token } = tool.open({ requestId: REQUEST, kind, planId: PLAN_ID, nodeId: NODE });
  if (kind === "chat") tool.told(REQUEST, content);
  /** The planner saves while the answer runs. */
  const save = (text: string) => void plan.results.set(NODE, [...(plan.results.get(NODE) ?? []), version(V2, text)]);
  const edit = (oldText: string, newText: string) => tool.call(token, { edits: [{ oldText, newText }] });
  return { tool, url, token, plan, runtime, save, edit };
}

describe("ResultChangeTool access", () => {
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
    expect(tool.close(REQUEST)).toBeNull();
    expect(tool.accepts(token)).toBe(false);
    expect(await tool.call(token, { content: "New" })).toMatchObject({ isError: true });
  });

  it("close of another request changes nothing", () => {
    const { tool, token } = setup();
    expect(tool.close(V2)).toBeNull();
    expect(tool.accepts(token)).toBe(true);
  });
});

describe("ResultChangeTool.call", () => {
  it("records a change with the current version as base and answers word for word", async () => {
    const { tool, edit } = setup();
    expect(await edit("40", "50")).toEqual({ isError: false, text: RECORDED });
    expect(tool.close(REQUEST)).toEqual({ baseVersionId: V1, content: "Cost: 50" });
    expect(tool.close(REQUEST)).toBeNull();
  });

  it("records a first result without a base", async () => {
    const { tool, token } = setup(null);
    expect(await tool.call(token, { content: "First" })).toEqual({ isError: false, text: RECORDED });
    expect(tool.close(REQUEST)).toEqual({ baseVersionId: null, content: "First" });
  });

  it("the last recorded call counts, each from the saved text, also if a later one is rejected", async () => {
    const { tool, edit } = setup();
    await edit("40", "50");
    await edit("40", "60");
    const rejected = await edit("70", "80");
    expect(rejected).toMatchObject({ isError: true });
    expect(rejected.text).toContain("Ramifold still shows the planner your last recorded change.");
    expect(tool.close(REQUEST)).toEqual({ baseVersionId: V1, content: "Cost: 60" });
  });

  it("rejects with the reason and the current text", async () => {
    const { tool, edit } = setup();
    const { isError, text } = await edit("70", "80");
    expect(isError).toBe(true);
    expect(text).toContain("Edit 1: oldText was not found.");
    expect(text).toMatch(/Cost: 40$/);
    expect(text).not.toMatch(STOP);
    expect(text).not.toContain("recorded");
    expect(tool.close(REQUEST)).toBeNull();
  });

  it.each([{ edits: [{ oldText: "Cost", newText: "Price" }] }, { content: "Rewritten" }])(
    "AC-36: rejects %j on a text the AI does not know, and takes the next call",
    async (input) => {
      const { tool, token, save } = setup();
      save("Cost: 45");
      const rejected = await tool.call(token, input);
      expect(rejected).toMatchObject({ isError: true });
      expect(rejected.text).toMatch(/has changed[\s\S]*Cost: 45$/);
      expect(await tool.call(token, input)).toEqual({ isError: false, text: RECORDED });
      expect(tool.close(REQUEST)).toMatchObject({ baseVersionId: V2 });
    },
  );

  it("only the text decides: a new version with the same text is no unknown state", async () => {
    const { tool, edit, save } = setup();
    save("Cost: 40");
    expect(await edit("40", "50")).toMatchObject({ isError: false });
    expect(tool.close(REQUEST)).toEqual({ baseVersionId: V2, content: "Cost: 50" });
  });

  it("from the third rejection on tells the AI to stop, and takes no further call", async () => {
    const { tool, edit } = setup();
    for (const last of [false, false, true]) expect(STOP.test((await edit("70", "80")).text)).toBe(last);
    const further = await edit("40", "50");
    expect(further).toMatchObject({ isError: true });
    expect(further.text).toMatch(STOP);
    expect(tool.close(REQUEST)).toBeNull();
  });

  it.each(["suggest", "summarize"] as const)("AC-25: rejects every call of a request of kind %s", async (kind) => {
    const { tool, token } = setup("Cost: 40", kind);
    for (let call = 0; call < 2; call += 1) expect(await tool.call(token, { content: "New" })).toMatchObject({ isError: true });
    expect(tool.close(REQUEST)).toBeNull();
  });

  it("rejects while the plan is read-only or after the node was deleted", async () => {
    const readOnly = setup();
    readOnly.runtime.state = "read_only";
    expect(await readOnly.edit("40", "50")).toMatchObject({ isError: true });
    expect(readOnly.tool.close(REQUEST)).toBeNull();
    const deleted = setup();
    deleted.plan.nodes = [];
    expect(await deleted.edit("40", "50")).toMatchObject({ isError: true });
    expect(deleted.tool.close(REQUEST)).toBeNull();
  });

  it("a call that is still running when the request ends records nothing", async () => {
    const { tool, edit } = setup();
    const running = edit("40", "50");
    expect(tool.close(REQUEST)).toBeNull();
    expect(await running).toMatchObject({ isError: true });
  });
});

describe("ResultChangeTool.restart", () => {
  it("keeps the token and forgets the proposal and the rejections of the first run, also of a call still running", async () => {
    const { tool, token, edit } = setup();
    await edit("40", "50");
    for (let call = 0; call < 3; call += 1) await edit("70", "80");
    const running = edit("40", "50");
    tool.restart(REQUEST);
    expect(await running).toMatchObject({ isError: true });
    expect(tool.accepts(token)).toBe(true);
    expect((await edit("70", "80")).text).not.toMatch(STOP);
    expect(tool.close(REQUEST)).toBeNull();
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
