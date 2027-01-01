import { describe, expect, it } from "vitest";
import { applyResultChange } from "../../src/server/plan/result-change";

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
