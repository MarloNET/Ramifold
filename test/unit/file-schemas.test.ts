import { describe, expect, it } from "vitest";
import { areaFileSchema, CHAT_EVENT_TYPES, chatEventLineSchema, nodeFileSchema, planFileSchema, positionKeySchema, resultVersionFileSchema, sessionEntrySchema } from "../../src/server/area/file-schemas";

describe("fileSchemas", () => {
  it("accepts area.json with format 1 and an ISO timestamp", () => {
    expect(areaFileSchema.safeParse({ format: 1, createdAt: "2026-11-24T09:42:00.000Z" }).success).toBe(true);
  });

  it.each([
    ["missing format", { createdAt: "2026-11-24T09:42:00.000Z" }],
    ["format as string", { format: "1", createdAt: "2026-11-24T09:42:00.000Z" }],
    ["format 0", { format: 0, createdAt: "2026-11-24T09:42:00.000Z" }],
    ["fractional format", { format: 1.5, createdAt: "2026-11-24T09:42:00.000Z" }],
    ["missing createdAt", { format: 1 }],
    ["createdAt not ISO", { format: 1, createdAt: "yesterday" }],
  ])("rejects area.json with %s", (_name, value) => {
    expect(areaFileSchema.safeParse(value).success).toBe(false);
  });

  it("accepts a higher format so that the start check can report a newer version", () => {
    expect(areaFileSchema.safeParse({ format: 2, createdAt: "2026-11-24T09:42:00.000Z" }).success).toBe(true);
  });

  it("validates plan.json fields", () => {
    const plan = { format: 1, id: "01JDQ7Z8M3A6Y2W4X5V7T9R1PS", createdAt: "2026-11-03T10:00:00.000Z", profile: "software" };
    expect(planFileSchema.safeParse(plan).success).toBe(true);
    expect(planFileSchema.safeParse({ ...plan, id: "not-a-ulid" }).success).toBe(false);
    expect(planFileSchema.safeParse({ ...plan, profile: "other" }).success).toBe(false);
  });

  it("a session entry with and without knownReferences is valid; an entry with a wrong fingerprint is not", () => {
    const nodeId = "01JDQ7Z8M3A6Y2W4X5V7T9R1PS";
    const entry = {
      agent: "claude-code",
      sessionId: "S1",
      contextFingerprint: "a".repeat(64),
      historyThroughMessageId: null,
      updatedAt: "2026-11-03T10:00:00.000Z",
    };
    const known = (reference: unknown) => sessionEntrySchema.safeParse({ ...entry, knownReferences: { [nodeId]: reference } }).success;
    expect(sessionEntrySchema.safeParse(entry).success).toBe(true);
    expect(known({ number: "1" })).toBe(true);
    expect(known({ number: "1", fingerprint: "b".repeat(64) })).toBe(true);
    expect(known({ number: "1", fingerprint: "b" })).toBe(false);
  });

  it("a session entry without resultFingerprint is valid; one with a wrong result fingerprint is not (#546)", () => {
    const entry = {
      agent: "claude-code",
      sessionId: "S1",
      contextFingerprint: "a".repeat(64),
      historyThroughMessageId: null,
      updatedAt: "2026-11-03T10:00:00.000Z",
    };
    const valid = (more: object) => sessionEntrySchema.safeParse({ ...entry, ...more }).success;
    expect(valid({})).toBe(true);
    expect(valid({ resultFingerprint: "x" })).toBe(false);
    expect(valid({ resultFingerprint: "e".repeat(64) })).toBe(true);
  });

  it("the title of a reference is optional text (#537)", () => {
    const nodeId = "01JDQ7Z8M3A6Y2W4X5V7T9R1PS";
    const valid = (more: object) =>
      chatEventLineSchema.safeParse({ t: "planner_message", id: nodeId, text: "", references: [{ nodeId, resultVersionId: null, ...more }], at: "2026-11-03T10:00:00.000Z" }).success;
    expect(valid({})).toBe(true);
    expect(valid({ title: "Datenquellen" })).toBe(true);
    expect(valid({ title: 1 })).toBe(false);
  });

  it("a proposed change of a result and its end are chat lines (#547)", () => {
    const id = "01JDQ7Z8M3A6Y2W4X5V7T9R1PS";
    const at = "2027-01-01T10:00:00.000Z";
    const change = { t: "result_change", id, answerId: id, mode: "review", baseVersionId: null, content: "new", at };
    const end = { t: "result_change_end", id, status: "discarded", at };
    for (const line of [change, { ...change, mode: "auto", baseVersionId: id }, end, { ...end, status: "undone" }]) {
      expect(chatEventLineSchema.parse(line)).toEqual(line);
      expect(CHAT_EVENT_TYPES).toContain(line.t);
    }
    for (const line of [{ ...change, mode: "other" }, { ...change, baseVersionId: undefined }, { ...end, status: "applied" }]) {
      expect(chatEventLineSchema.safeParse(line).success).toBe(false);
    }
  });

  it("questions of the AI are a chat line, and a message may answer them (#558)", () => {
    const id = "01JDQ7Z8M3A6Y2W4X5V7T9R1PS";
    const at = "2027-01-02T10:00:00.000Z";
    const option = (label: string) => ({ label, description: "Why.", recommended: false });
    const question = { question: "Where?", multiSelect: true, options: [option("A"), option("B")] };
    const line = { t: "questions", id, answerId: id, questions: [question, question], at };
    expect(chatEventLineSchema.parse(line)).toEqual(line);
    expect(CHAT_EVENT_TYPES).toContain("questions");
    for (const broken of [{ ...line, answerId: undefined }, { ...line, questions: [{ question: "Where?" }] }]) {
      expect(chatEventLineSchema.safeParse(broken).success).toBe(false);
    }
    const message = { t: "planner_message", id, text: "x", at };
    expect(chatEventLineSchema.parse({ ...message, answersTo: id })).toEqual({ ...message, answersTo: id });
    expect(chatEventLineSchema.safeParse({ ...message, answersTo: "x" }).success).toBe(false);
  });

  it("a result version may name the change it comes from (#547)", () => {
    const id = "01JDQ7Z8M3A6Y2W4X5V7T9R1PS";
    const version = { id, nodeId: id, status: "concept", content: "new", createdAt: "2027-01-01T10:00:00.000Z" };
    for (const valid of [version, ...["apply", "edit", "undo"].map((kind) => ({ ...version, change: { id, kind } }))]) {
      expect(resultVersionFileSchema.parse(valid)).toEqual(valid);
    }
    expect(resultVersionFileSchema.safeParse({ ...version, change: { id, kind: "other" } }).success).toBe(false);
  });

  it("validates node files and keeps unknown fields", () => {
    const node = {
      id: "01JDQ7Z8M3A6Y2W4X5V7T9R1PS",
      parentId: null,
      position: "a0",
      title: "Eigenes produktives RAG",
      objective: "",
      createdAt: "2026-11-03T10:00:00.000Z",
      updatedAt: "2026-11-03T10:00:00.000Z",
      futureField: { x: 1 },
    };
    const parsed = nodeFileSchema.parse(node);
    expect(parsed).toEqual(node);
    expect(nodeFileSchema.safeParse({ ...node, position: "a-0" }).success).toBe(false);
  });

  describe("DER-18-09: position keys (TechSpec 3.1 `position`)", () => {
    const node = (position: string) => ({
      id: "01JDQ7Z8M3A6Y2W4X5V7T9R1PS",
      parentId: null,
      position,
      title: "Eigenes produktives RAG",
      objective: "",
      createdAt: "2026-11-03T10:00:00.000Z",
      updatedAt: "2026-11-03T10:00:00.000Z",
    });

    it.each(["a0", "a1", "a0V", "Zz", "b00"])("accepts the valid key %s", (position) => {
      expect(positionKeySchema.safeParse(position).success).toBe(true);
      expect(nodeFileSchema.safeParse(node(position)).success).toBe(true);
    });

    it.each(["a", "0", "b0", "a00", "a10", "a0-"])("rejects the key %s that fractional-indexing does not accept", (position) => {
      expect(positionKeySchema.safeParse(position).success).toBe(false);
      expect(nodeFileSchema.safeParse(node(position)).success).toBe(false);
    });
  });
});
