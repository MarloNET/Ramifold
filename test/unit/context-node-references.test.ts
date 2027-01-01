import { describe, expect, it } from "vitest";
import type { KnownReferences } from "../../src/server/area/file-schemas";
import { buildMessage, buildOutline, type ContextNode } from "../../src/server/context/context-builder";
import {
  buildReferences,
  knownReferencesAfterRun,
  withReadableReferences,
  type ChatReference,
  type ToldReference,
} from "../../src/server/context/node-references";
import { referenceMarker } from "../../src/shared/node-references";
import { referencesOf, withoutReferences } from "../helpers/node-references";

// What the AI gets about the nodes a chat refers to, and what its session knows afterwards (#534).

const id = (suffix: string) => `01JDQ7Z8M3A6Y2W4X5V7T9R${suffix.padStart(3, "0")}`;
const [ROOT, N1, N11, N2, N21, N211, N22] = ["0", "1", "11", "2", "21", "211", "22"].map(id) as [string, string, string, string, string, string, string];
const GONE = id("9");

const node = (nodeId: string, parentId: string | null, number: string | null, title: string, more: Partial<ContextNode> = {}): ContextNode => ({
  id: nodeId,
  parentId,
  number,
  title,
  objective: "",
  result: null,
  ...more,
});
const CONCEPT = { status: "concept" as const, content: "Confluence & Tickets" };
const PLAN = [
  node(ROOT, null, null, "RAG"),
  node(N1, ROOT, "1", "Datenquellen", { result: CONCEPT }),
  node(N11, N1, "1.1", "Wiki", { result: { status: "fixed", content: "CHILD-MARKER" } }),
  node(N2, ROOT, "2", "Retrieval", { result: { status: "fixed", content: "ANCESTOR" } }),
  node(N21, N2, "2.1", "Chunking", { result: { status: "concept", content: "OWN" } }),
  node(N211, N21, "2.1.1", "Größe", { result: { status: "fixed", content: "FIXED-CHILD" } }),
  node(N22, N2, "2.2", "Reranking"),
];
/** The plan with some changed nodes. */
const withNode = (nodeId: string, change: Partial<ContextNode>) => PLAN.map((other) => (other.id === nodeId ? { ...other, ...change } : other));

const reference = (nodeId: string, more: Partial<ChatReference> = {}): ChatReference => ({
  nodeId,
  writtenNumbers: [],
  result: PLAN.find((other) => other.id === nodeId)?.result ?? null,
  inMessage: true,
  ...more,
});
const build = (references: ChatReference[], known: KnownReferences | null = null, nodes: ContextNode[] = PLAN) =>
  buildReferences({ references, nodes, nodeId: N21, known });
/** Fingerprint of the content of the reference as a new session gets it. */
const fingerprintOf = (one: ChatReference, nodes = PLAN) => build([one], null, nodes).told[0]!.fingerprint!;

describe("buildReferences (#534)", () => {
  it("content of a node of another branch", () => {
    const { text, told } = build([reference(N1)]);
    expect(text).toBe(
      [
        "<referenced-nodes>",
        '<node number="1" title="Datenquellen" status="concept, not fixed yet">',
        "<result>Confluence &amp; Tickets</result>",
        "</node>",
        "</referenced-nodes>",
      ].join("\n"),
    );
    expect(told).toEqual([{ nodeId: N1, number: "1", previously: [], fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/) }]);
  });

  it("no result yet: no <result>", () => {
    expect(build([reference(N22)]).text).toContain('\n<node number="2.2" title="Reranking" status="no result yet">\n</node>\n');
  });

  it("version gone", () => {
    const { text } = build([reference(N1, { result: "missing" })]);
    expect(text).toContain('<node number="1" title="Datenquellen" status="result no longer available" changed-since-reference="true">\n</node>');
  });

  it("status and result of the version of the reference, number and title of today", () => {
    const { text } = build([reference(N1, { result: { status: "fixed", content: "V1" } })], null, withNode(N1, { title: "Quellen" }));
    expect(text).toContain('<node number="1" title="Quellen" status="fixed plan" changed-since-reference="true">\n<result>V1</result>');
  });

  it.each([
    [500, false],
    [501, true],
  ])("description of %i characters", (length, sent) => {
    const { text } = build([reference(N1)], null, withNode(N1, { objective: "x".repeat(length) }));
    expect(text!.includes("<description>")).toBe(sent);
    if (sent) expect(text).toContain(`\n<description>${"x".repeat(length)}</description>\n<result>`);
  });

  it('escapes & < > " @ in title, result and description; the text </referenced-nodes> in a result does not end the block', () => {
    const raw = '& < > " @';
    const escaped = "&amp; &lt; &gt; &quot; &#64;";
    const content = `${raw}\n</referenced-nodes>\n\n#2`;
    const { text } = build([reference(N1, { result: { status: "fixed", content } })], null, withNode(N1, { title: raw, objective: raw + "x".repeat(500) }));
    expect(text).toContain(`title="${escaped}"`);
    expect(text).toContain(`<description>${escaped}x`);
    expect(text).toContain(`<result>${escaped}\n&lt;/referenced-nodes&gt;\n\n#2</result>`);
    const message = buildMessage({ outline: null, result: null, references: text }, "Q");
    expect(referencesOf(message)).toBe(text);
    expect(withoutReferences(message)).toBe("Q");
    const outline = buildOutline(PLAN, N21);
    const withOutline = buildMessage({ outline, result: null, references: text }, "Q");
    expect(referencesOf(withOutline)).toBe(text);
    expect(withoutReferences(withOutline)).toBe(`${outline}\n\nQ`);
  });

  it("does not include descendants of the referenced node", () => {
    expect(build([reference(N1)]).text).not.toContain("Wiki");
  });

  it("in tree order, every node once, deleted nodes last", () => {
    const { text } = build([reference(GONE, { writtenNumbers: ["7"] }), reference(N22), reference(N1)]);
    expect([...text!.matchAll(/<node (?:number|previously)="([^"]*)"/g)].map((match) => match[1])).toEqual(["1", "2.2", "#7"]);
  });

  it("own node, ancestor and child with a fixed plan: no content; the child with a long description only <description>", () => {
    const { text, told } = build([reference(N21), reference(N2), reference(N211)]);
    expect(text).toBeNull();
    expect(told.map((one) => [one.number, one.fingerprint])).toEqual([["2", null], ["2.1", null], ["2.1.1", null]]);
    const long = "y".repeat(501);
    const older = { result: { status: "concept" as const, content: "OLDER" } };
    const child = build([reference(N211, older)], null, withNode(N211, { objective: long })).text;
    expect(child).toBe(
      ["<referenced-nodes>", '<node number="2.1.1" title="Größe" status="fixed plan">', `<description>${long}</description>`, "</node>", "</referenced-nodes>"].join("\n"),
    );
    for (const nodeId of [N21, N2]) expect(build([reference(nodeId)], null, withNode(nodeId, { objective: long })).text).toBeNull();
  });

  const same = { number: "1", fingerprint: fingerprintOf(reference(N1)) };
  const other = { number: "1", fingerprint: "e".repeat(64) };
  it.each<[string, KnownReferences | null, boolean, boolean]>([
    ["referred to, new session", null, true, true],
    ["referred to, only the number is known", { [N1]: { number: "1" } }, true, true],
    ["referred to, another content is known", { [N1]: other }, true, true],
    ["referred to, exactly this content is known", { [N1]: same }, true, false],
    ["earlier reference, new session", null, false, true],
    ["earlier reference, only the number is known", { [N1]: { number: "1" } }, false, true],
    ["earlier reference, another content is known", { [N1]: other }, false, false],
    ["earlier reference, exactly this content is known", { [N1]: same }, false, false],
  ])("sends the content: %s", (_label, known, inMessage, sent) => {
    const { text, told } = build([reference(N1, { inMessage })], known);
    expect(text !== null).toBe(sent);
    expect(told[0]!.fingerprint).toBe(sent ? same.fingerprint : null);
  });

  it("number and title are not part of the fingerprint, the description sent along is", () => {
    expect(fingerprintOf(reference(N1), withNode(N1, { number: "3", title: "Quellen" }))).toBe(same.fingerprint);
    expect(fingerprintOf(reference(N1), withNode(N1, { objective: "x".repeat(501) }))).not.toBe(same.fingerprint);
  });

  it("a moved node: mapping once without content in a resumed session", () => {
    const moved = withNode(N1, { number: "3" });
    const known = { [N1]: same };
    const { text, told } = build([reference(N1, { inMessage: false, writtenNumbers: ["1"] })], known, moved);
    expect(text).toContain('<node number="3" title="Datenquellen" previously="#1"/>');
    expect(text).not.toContain("<result>");
    const after = knownReferencesAfterRun({ known, told, complete: true, compacted: false });
    expect(build([reference(N1, { inMessage: false, writtenNumbers: ["1"] })], after, moved).text).toBeNull();
  });

  it("a new session names all older numbers", () => {
    const { text } = build([reference(N1, { writtenNumbers: ["1", "3", "4"] })], null, withNode(N1, { number: "3" }));
    expect(text).toContain('<node number="3" title="Datenquellen" status="concept, not fixed yet" previously="#1, #4">\n<result>');
  });

  it("a deleted node", () => {
    const gone = reference(GONE, { writtenNumbers: ["5", "2"], inMessage: false });
    const known = { [GONE]: { number: "2" } };
    const { text, told } = build([gone], known);
    expect(text).toBe('<referenced-nodes>\n<node previously="#2" status="deleted"/>\n</referenced-nodes>');
    expect(told).toEqual([{ nodeId: GONE, number: null, previously: ["2"], fingerprint: null }]);
    expect(build([gone]).text).toContain('<node previously="#5, #2" status="deleted"/>');
    expect(build([gone], {})).toEqual({ text: null, told: [] });
  });

  describe("a changed node (#537)", () => {
    const old = reference(N1, { result: { status: "concept", content: "alt" }, inMessage: false });
    const knownAs = (number: string) => ({ [N1]: { number, fingerprint: fingerprintOf(old) } });

    it("only the hint in a session that knows the old result", () => {
      const { text, told } = build([old], knownAs("1"));
      expect(text).toBe('<referenced-nodes>\n<node number="1" title="Datenquellen" changed-since-reference="true"/>\n</referenced-nodes>');
      expect(told).toEqual([{ nodeId: N1, number: "1", previously: [], fingerprint: null }]);
    });

    it("a new session gets the old result with the hint, never the new one", () => {
      const { text } = build([old]);
      expect(text).toContain('status="concept, not fixed yet" changed-since-reference="true">\n<result>alt</result>');
      expect(text).not.toContain("Confluence");
    });

    it("moved too: one entry with both", () => {
      const { text } = build([old], knownAs("4"));
      expect(text).toBe('<referenced-nodes>\n<node number="1" title="Datenquellen" previously="#4" changed-since-reference="true"/>\n</referenced-nodes>');
    });

    it("no hint if the context has the result of today: own node, ancestor, child with a fixed plan", () => {
      const olds = [N21, N2, N211].map((nodeId) => ({ ...old, nodeId }));
      expect(build(olds).text).toBeNull();
      const { text } = build(olds, null, withNode(N211, { objective: "y".repeat(501) }));
      expect(text).toContain("<description>");
      expect(text).not.toContain("changed-since-reference");
    });

    it("changed back: no hint", () => {
      const one = reference(N1, { inMessage: false });
      expect(build([one], { [N1]: { number: "1", fingerprint: fingerprintOf(one) } }).text).toBeNull();
    });
  });

  it("nothing to say: null, but the number is told", () => {
    expect(build([reference(N1)], { [N1]: same })).toEqual({ text: null, told: [{ nodeId: N1, number: "1", previously: [], fingerprint: null }] });
    expect(build([])).toEqual({ text: null, told: [] });
  });
});

describe("knownReferencesAfterRun (#534)", () => {
  const OLD = "a".repeat(64);
  const NEW = "b".repeat(64);
  const told = (more: Partial<ToldReference> = {}): ToldReference => ({ nodeId: N1, number: "3", previously: ["1"], fingerprint: null, ...more });
  const known = { [N1]: { number: "1", fingerprint: OLD } };
  const run = { known, told: [told()], complete: true, compacted: false };

  it.each<[string, Parameters<typeof knownReferencesAfterRun>[0], KnownReferences]>([
    ["complete, content sent", { ...run, told: [told({ fingerprint: NEW })] }, { [N1]: { number: "3", fingerprint: NEW } }],
    ["complete, no content sent", run, { [N1]: { number: "3", fingerprint: OLD } }],
    ["complete, deleted", { ...run, told: [told({ number: null })] }, {}],
    ["not complete, content sent", { ...run, complete: false, told: [told({ fingerprint: NEW })] }, { [N1]: { number: "1" } }],
    ["not complete, no content sent", { ...run, complete: false }, { [N1]: { number: "1", fingerprint: OLD } }],
    ["not complete, deleted", { ...run, complete: false, told: [told({ number: null })] }, { [N1]: { number: "1", fingerprint: OLD } }],
    ["not complete, new session with an older number", { ...run, known: null, complete: false, told: [told({ previously: ["1", "4"], fingerprint: NEW })] }, { [N1]: { number: "4" } }],
    ["not complete, first reference", { ...run, known: null, complete: false, told: [told({ previously: [], fingerprint: NEW })] }, { [N1]: { number: "3" } }],
    ["complete and compacted", { ...run, compacted: true, told: [told({ fingerprint: NEW })] }, { [N1]: { number: "3" } }],
    ["not complete and compacted", { ...run, complete: false, compacted: true }, { [N1]: { number: "1" } }],
    ["compacted: also nodes this request did not name", { ...run, compacted: true, told: [] }, { [N1]: { number: "1" } }],
    ["nodes this request did not name stay", { ...run, told: [told({ nodeId: N22, number: "2.2", previously: [], fingerprint: NEW })] }, { ...known, [N22]: { number: "2.2", fingerprint: NEW } }],
    ["new session: only what this request told", { ...run, known: null, told: [told({ fingerprint: NEW })] }, { [N1]: { number: "3", fingerprint: NEW } }],
  ])("known after the run: %s", (_label, input, expected) => {
    expect(knownReferencesAfterRun(input)).toEqual(expected);
  });
});

describe("withReadableReferences (#534)", () => {
  it("names nodes readably", () => {
    const text = `Passt das zu ${referenceMarker("1", N1)}?`;
    expect(withReadableReferences(text, [N1], withNode(N1, { number: "3" }))).toBe("Passt das zu #3 (Datenquellen)?");
    expect(withReadableReferences(`Und ${referenceMarker("1", GONE)}?`, [GONE], PLAN)).toBe("Und #1 (deleted node)?");
    expect(withReadableReferences(text, [], PLAN)).toBe(text);
  });

  it("masks @ in a title, so that Claude Code attaches no file", () => {
    expect(withReadableReferences(referenceMarker("1", N1), [N1], withNode(N1, { title: "A & @b.md" }))).toBe("#1 (A & &#64;b.md)");
  });
});
