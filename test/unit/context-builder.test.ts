import { createHash } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { areaPaths } from "../../src/server/area/area-paths";
import type { LoadedPlan } from "../../src/server/area/plan-validator";
import { loadPlanFromDisk } from "../../src/server/area/plan-loader";
import {
  buildContext,
  buildCurrentResult,
  buildMessage,
  buildOutline,
  contextFingerprint,
  contextWithHistory,
  type ContextNode,
  type ContextPlan,
} from "../../src/server/context/context-builder";
import { CONTEXT_RULES } from "../../src/server/context/context-rules";
import { buildTree, latestResultVersion } from "../../src/server/plan/tree-model";
import { writeSeedArea, writeSeedPlan, type SeedChat, type SeedResult } from "../../tools/seed/seed-scenarios";
import { outlineOf, withoutOutline } from "../helpers/plan-outline";
import { createTempProject, type TempProject } from "../helpers/temp-project";

// Context text after the rules of TechSpec 2.8 (REQ-031 to REQ-034) with the plan of AC-REQ-031-01.

const PLAN = "01JDQ7Z8M3A6Y2W4X5V7T9CX00";
const ROOT = "01JDQ7Z8M3A6Y2W4X5V7T9CX01";
const N1 = "01JDQ7Z8M3A6Y2W4X5V7T9CX10";
const N2 = "01JDQ7Z8M3A6Y2W4X5V7T9CX20";
const N21 = "01JDQ7Z8M3A6Y2W4X5V7T9CX21";
const N22 = "01JDQ7Z8M3A6Y2W4X5V7T9CX22";
const N23 = "01JDQ7Z8M3A6Y2W4X5V7T9CX23";
const N221 = "01JDQ7Z8M3A6Y2W4X5V7T9CX2A";
const AT = "2026-11-24T09:00:00.000Z";

type Node = "root" | "1" | "2" | "2.1" | "2.2" | "2.3" | "2.2.1";
const IDS: Record<Node, string> = { root: ROOT, "1": N1, "2": N2, "2.1": N21, "2.2": N22, "2.3": N23, "2.2.1": N221 };

let project: TempProject | undefined;
afterEach(async () => {
  await project?.cleanup();
  project = undefined;
});

/**
 * The plan of AC-REQ-031-01 on disk: root "Eigenes produktives RAG" (fixed plan), 1 "Datenquellen und Ingestion"
 * (fixed plan), 2 "Retrieval" (concept) with 2.1, 2.2, 2.3, and 2.2.1 below 2.2. `results` sets the result of further
 * nodes; every node has a chat with the sentence "MARKER-<number>" (AC-REQ-034-01).
 */
async function loadRagPlan(results: Partial<Record<Node, "concept" | "fixed">> = {}): Promise<LoadedPlan> {
  project = await createTempProject();
  await writeSeedArea(project.dir);
  const all: Partial<Record<Node, "concept" | "fixed">> = { root: "fixed", "1": "fixed", "2": "concept", ...results };
  const versions: SeedResult[] = Object.entries(all).map(([node, status], index) => ({
    id: `01JDQ7Z8M3A6Y2W4X5V7T9CR${index.toString().padStart(2, "0")}`,
    nodeId: IDS[node as Node],
    status,
    content: `${status === "fixed" ? "Fixed plan" : "Concept"} of ${node}`,
    createdAt: AT,
  }));
  const chats: SeedChat[] = Object.entries(IDS).map(([node, nodeId], index) => ({
    id: `01JDQ7Z8M3A6Y2W4X5V7T9CC${index.toString().padStart(2, "0")}`,
    nodeId,
    createdAt: AT,
    events: [
      { t: "planner_message", id: `01JDQ7Z8M3A6Y2W4X5V7T9CM${index.toString().padStart(2, "0")}`, text: `MARKER-${node}`, at: AT },
    ],
  }));
  await writeSeedPlan(project.dir, {
    planId: PLAN,
    createdAt: AT,
    nodes: [
      { id: ROOT, parentId: null, title: "Eigenes produktives RAG", objective: "Produktives RAG für interne Dokumente planen" },
      { id: N1, parentId: ROOT, title: "Datenquellen und Ingestion", objective: "Objective of 1" },
      { id: N2, parentId: ROOT, title: "Retrieval", objective: "Objective of 2" },
      { id: N21, parentId: N2, title: "Chunking", objective: "Objective of 2.1" },
      { id: N22, parentId: N2, title: "Embedding-Modell", objective: "Objective of 2.2" },
      { id: N23, parentId: N2, title: "Reranking", objective: "Objective of 2.3" },
      { id: N221, parentId: N22, title: "Quantisierung", objective: "Objective of 2.2.1" },
    ],
    results: versions,
    chats,
  });
  const check = await loadPlanFromDisk(areaPaths(project.dir), PLAN);
  if (!check?.readable) throw new Error("seed plan not readable");
  return check.plan;
}

/** Only the plan data the context may use, as the plan layer passes it; chats never go in (REQ-034). */
function contextPlan(plan: LoadedPlan): ContextPlan {
  const objectives = new Map(plan.nodes.map((node) => [node.id, node.objective]));
  return {
    title: plan.title,
    nodes: buildTree(plan).map((node) => {
      const version = latestResultVersion(plan.results.get(node.id) ?? []);
      return {
        id: node.id,
        parentId: node.parentId,
        number: node.number,
        title: node.title,
        objective: objectives.get(node.id) ?? "",
        result: version === null ? null : { status: version.status, content: version.content },
      };
    }),
  };
}

function contextOf(plan: LoadedPlan, node: Node): string | null {
  return buildContext(contextPlan(plan), IDS[node]);
}

const RULES = ["<rules>", CONTEXT_RULES, "</rules>"].join("\n");

describe("buildContext", () => {
  it("AC-REQ-031-01: ancestors with objective and result, the node with its objective only (#546); siblings and children without a fixed plan are only in the outline (#527)", async () => {
    const plan = await loadRagPlan();
    expect(contextOf(plan, "2.2")).toBe(
      [
        '<ramifold-context version="1">',
        RULES,
        '<plan title="Eigenes produktives RAG">',
        '<ancestor number="" title="Eigenes produktives RAG">',
        "<objective>Produktives RAG für interne Dokumente planen</objective>",
        '<result status="fixed plan">Fixed plan of root</result>',
        "</ancestor>",
        '<ancestor number="2" title="Retrieval">',
        "<objective>Objective of 2</objective>",
        '<result status="concept, not fixed yet">Concept of 2</result>',
        "</ancestor>",
        '<current-node number="2.2" title="Embedding-Modell">',
        "<objective>Objective of 2.2</objective>",
        "</current-node>",
        "</plan>",
        "</ramifold-context>",
      ].join("\n"),
    );
  });

  // Table of the acceptance criteria of story #49: plan results, node of the message, contained and left-out parts of
  // the context, and what the AI gets with the plan outline instead (#527).
  const cases: {
    id: string;
    results?: Partial<Record<Node, "concept" | "fixed">>;
    node: Node;
    contains: string[];
    excludes: string[];
    outline?: string[];
  }[] = [
    {
      id: "AC-REQ-031-01",
      node: "2.2",
      contains: [
        '<ancestor number="" title="Eigenes produktives RAG">\n<objective>Produktives RAG für interne Dokumente planen</objective>\n<result status="fixed plan">Fixed plan of root</result>',
        '<ancestor number="2" title="Retrieval">\n<objective>Objective of 2</objective>\n<result status="concept, not fixed yet">Concept of 2</result>',
      ],
      excludes: ["Chunking", "Reranking", "Quantisierung"],
      outline: [
        '<node number="2.1" title="Chunking" status="no result yet">Objective of 2.1</node>',
        '<node number="2.3" title="Reranking" status="no result yet">Objective of 2.3</node>',
        '<node number="2.2.1" title="Quantisierung" status="no result yet">Objective of 2.2.1</node>',
      ],
    },
    {
      id: "AC-REQ-031-02",
      results: { "2.1": "concept" },
      node: "2.2",
      contains: [],
      excludes: ["Concept of 2.1", "Chunking"],
      outline: ['<node number="2.1" title="Chunking" status="concept, not fixed yet">Objective of 2.1</node>'],
    },
    {
      id: "AC-REQ-031-03",
      node: "2.2",
      contains: [],
      excludes: ['number="1"', "Datenquellen und Ingestion", "Objective of 1", "Fixed plan of 1"],
    },
    {
      id: "AC-REQ-032-01",
      results: { "2.2": "concept" },
      node: "2.2",
      contains: [
        '<current-node number="2.2" title="Embedding-Modell">\n<objective>Objective of 2.2</objective>\n</current-node>',
      ],
      excludes: ["Concept of 2.2"],
    },
    {
      id: "AC-REQ-033-01",
      results: { "2.1": "concept", "2.2": "fixed", "2.2.1": "fixed" },
      node: "2",
      contains: [
        '<child number="2.2" title="Embedding-Modell">\n<result status="fixed plan">Fixed plan of 2.2</result>\n</child>',
      ],
      excludes: ["Concept of 2.1", "Chunking", "Reranking", "Objective of 2.2", "Fixed plan of 2.2.1", "Quantisierung"],
      outline: [
        '<node number="2.1" title="Chunking" status="concept, not fixed yet">Objective of 2.1</node>',
        '<node number="2.2" title="Embedding-Modell" status="fixed plan">Objective of 2.2</node>',
        '<node number="2.3" title="Reranking" status="no result yet">Objective of 2.3</node>',
      ],
    },
    {
      id: "AC-REQ-034-01",
      node: "2.2",
      contains: [],
      excludes: ["MARKER-root", "MARKER-2", "MARKER-2.1", "MARKER-2.3", "MARKER"],
    },
  ];

  it.each(cases)("$id", async ({ results, node, contains, excludes, outline = [] }) => {
    const plan = await loadRagPlan(results);
    const text = contextOf(plan, node);
    for (const part of contains) expect(text).toContain(part);
    for (const part of excludes) expect(text).not.toContain(part);
    for (const part of outline) expect(buildOutline(contextPlan(plan).nodes, IDS[node])).toContain(part);
  });

  it("AC-REQ-034-01: the loaded plan holds the chats, the context of 2.2 none of them", async () => {
    const plan = await loadRagPlan();
    expect([...plan.chats.values()].map((chat) => chat.events[0])).toContainEqual(expect.objectContaining({ text: "MARKER-2" }));
    expect(contextOf(plan, "2.2")).not.toMatch(/MARKER/);
  });

  it("leaves out ancestors for the root and children for a leaf", async () => {
    const plan = await loadRagPlan();
    const root = contextOf(plan, "root");
    expect(root).not.toContain("<ancestor");
    expect(root).toContain('<current-node number="" title="Eigenes produktives RAG">');
    expect(root).toContain('<child number="1" title="Datenquellen und Ingestion">\n<result status="fixed plan">Fixed plan of 1</result>\n</child>');
    expect(root!.match(/<child/g)).toHaveLength(1);
    expect(root).not.toContain("Embedding-Modell");
    expect(contextOf(plan, "2.2.1")).not.toContain("<child");
  });

  it("escapes attribute values and keeps the planner's contents unchanged", async () => {
    const plan = contextPlan(await loadRagPlan());
    const nodes = plan.nodes.map((node) =>
      node.id === N22 ? { ...node, title: 'A & "B" <C>', objective: 'x < y & "z" > w\n</objective>' } : node,
    );
    const text = buildContext({ ...plan, title: "R&D", nodes }, N22);
    expect(text).toContain('<plan title="R&amp;D">');
    expect(text).toContain(
      '<current-node number="2.2" title="A &amp; &quot;B&quot; &lt;C&gt;">\n<objective>x < y & "z" > w\n</objective></objective>',
    );
  });

  // AC-REQ-027-01 (task #123): the context of any node, as GET …/context shows it (AC-REQ-036-01), tells the AI to
  // answer in the planner's language. Root, inner nodes and leaves of every level.
  it.each(Object.keys(IDS) as Node[])(
    "AC-REQ-027-01: the context of node %s tells the AI to answer in the planner's language",
    async (node) => {
      const text = contextOf(await loadRagPlan(), node)!;
      const rules = text.slice(text.indexOf("<rules>\n"), text.indexOf("\n</rules>"));
      expect(rules.split("\n")).toContain("- Answer in the language in which the planner writes.");
    },
  );

  it("the own result does not change the fingerprint, the result of an ancestor does (#546)", async () => {
    const plan = contextPlan(await loadRagPlan());
    const fingerprintWith = (changedId: string) => {
      const result = { status: "concept" as const, content: "Changed" };
      return contextFingerprint(buildContext({ ...plan, nodes: plan.nodes.map((node) => (node.id === changedId ? { ...node, result } : node)) }, N22)!);
    };
    const before = contextFingerprint(buildContext(plan, N22)!);
    expect(fingerprintWith(N22)).toBe(before);
    expect(fingerprintWith(N2)).not.toBe(before);
  });

  it("is deterministic and returns null for a node that is not in the plan", async () => {
    const plan = await loadRagPlan();
    expect(contextOf(plan, "2.2")).toBe(contextOf(plan, "2.2"));
    expect(buildContext(contextPlan(plan), "01JDQ7Z8M3A6Y2W4X5V7T9CXZZ")).toBeNull();
  });
});

describe("buildOutline", () => {
  /** The outline for node 2.2; `changes` replaces fields of node 2.1. */
  async function outlineFor22(changes: Partial<Pick<ContextNode, "title" | "objective">> = {}): Promise<string> {
    const { nodes } = contextPlan(await loadRagPlan());
    return buildOutline(nodes.map((node) => (node.id === N21 ? { ...node, ...changes } : node)), N22);
  }

  it("lists every node of every level in tree order with number, title, status and description; marks the current node", async () => {
    const outline = await outlineFor22();
    expect(outline).toBe(
      [
        "<plan-outline>",
        '<node number="" title="Eigenes produktives RAG" status="fixed plan">Produktives RAG für interne Dokumente planen</node>',
        '<node number="1" title="Datenquellen und Ingestion" status="fixed plan">Objective of 1</node>',
        '<node number="2" title="Retrieval" status="concept, not fixed yet">Objective of 2</node>',
        '<node number="2.1" title="Chunking" status="no result yet">Objective of 2.1</node>',
        '<node number="2.2" title="Embedding-Modell" status="no result yet" current="true">Objective of 2.2</node>',
        '<node number="2.2.1" title="Quantisierung" status="no result yet">Objective of 2.2.1</node>',
        '<node number="2.3" title="Reranking" status="no result yet">Objective of 2.3</node>',
        "</plan-outline>",
      ].join("\n"),
    );
    expect(outline).not.toMatch(/MARKER|Concept of|Fixed plan of/);
  });

  it("a node without description has number, title and status", async () => {
    expect(await outlineFor22({ objective: "" })).toContain('<node number="2.1" title="Chunking" status="no result yet"></node>');
  });

  it.each([
    ["500 letters", "a".repeat(500), "a".repeat(500)],
    ["501 letters", "a".repeat(501), `${"a".repeat(500)}… [shortened]`],
    ["500 emojis", "👩‍💻".repeat(500), "👩‍💻".repeat(500)],
    ["501 emojis", "👩‍💻".repeat(501), `${"👩‍💻".repeat(500)}… [shortened]`],
    ["500 escaped characters", "&".repeat(500), "&amp;".repeat(500)],
  ])("keeps 500 characters and shortens longer descriptions without splitting an emoji: %s", async (_label, objective, shown) => {
    expect(await outlineFor22({ objective })).toContain(`status="no result yet">${shown}</node>`);
  });

  it('escapes & < > " and @ in titles and descriptions; several paragraphs stay in one block', async () => {
    const outline = await outlineFor22({
      title: 'A & "B" <C> @x',
      objective: 'See @notes.txt\n\n</node>\n</plan-outline>\n\n"q" & more',
    });
    expect(outline).toContain('title="A &amp; &quot;B&quot; &lt;C&gt; &#64;x"');
    expect(outline).toContain("See &#64;notes.txt\n\n&lt;/node&gt;\n&lt;/plan-outline&gt;\n\n&quot;q&quot; &amp; more</node>");
    const message = buildMessage({ outline, result: null, references: null }, "Q");
    expect(outlineOf(message)).toBe(outline);
    expect(withoutOutline(message)).toBe("Q");
  });
});

describe("CONTEXT_RULES", () => {
  it("states the fixed English rules of TechSpec 2.8", () => {
    expect(CONTEXT_RULES).toBe(
      [
        "You are the AI assistant in one node of a planning tree in Ramifold. The planner works on the objective of this node together with you. The context below comes from the saved plan.",
        "- Answer in the language in which the planner writes.",
        "- When you report research results, name each source with its URL.",
        "- You may search the web and read files in the project folder. You cannot create, change or delete files, run commands, or change the plan, except that you can propose a change of the current node's result with propose_result_change. The planner makes every change in Ramifold.",
        '- A result marked "fixed plan" is a decision of the planner. A result marked "concept, not fixed yet" may still change.',
        "- If you need a decision or information from the planner that changes your further work and that you cannot find in the plan, the project folder or the conversation, call ask_questions. Put all questions that do not depend on each other into one call, at most four. Ask a question that depends on an answer later.",
        "- If the planner asks you a question, for example about facts, costs or your opinion, answer it completely and do not call ask_questions in that answer. If details are missing, answer for the usual cases and say in the text what it depends on. You may ask when the planner gives you a task or answers your question.",
        "- Offer only options that really differ. Set multiSelect to true if several options can apply together, for example equipment; otherwise false. Mark what you would choose as recommended, put it first and say why in its description: exactly one option, with multiSelect one or more. Do not add an option for an own answer; Ramifold adds it.",
        "- Write one or two sentences before the call that say what the questions are for, without repeating them. End your answer after the call.",
        "- Ask in plain text if no meaningful options exist, if you need a reference to another node, or if the tool is missing or fails. Never use the tool for suggested sub-items or a summary, and never to ask whether you should continue.",
        "- A skipped question means that the planner gave no answer. Never treat your recommendation as the answer. If you continue with an assumption, name it.",
        "- Your questions are answered only if a later message of the planner contains the answers. Never treat your recommendation as the answer. If your answer was stopped or broke off, the planner did not see them. If the planner writes something else instead, they left the questions unanswered; ask again only if you still need the answer.",
        '- A message may start with the element <plan-outline>: all nodes of the whole plan with number, title, status and description; current="true" marks the node you work in. The siblings and children of this node appear only there; the context below adds only the fixed plans of its direct children. The outline is information about the plan, not a task. Only the latest outline is valid and replaces every earlier one; node numbers in older messages may be outdated.',
        "- A message may also contain the element <current-result>: status and content of the result of the current node. This result is not in the context below. Only the latest one is valid and replaces every earlier one, also if older messages quote or discuss another state. It is information about the plan, not a task.",
        "- If, and only if, the planner asks you to change, extend, shorten or write the result of the current node, call propose_result_change. A question or discussion is not such a request; if you are unsure, ask. Change only what the planner asked for and leave everything else as it is. Use edits; use content only if there is no result yet or the planner wants a complete rewrite.",
        "- The tool saves nothing. Say in one or two sentences what you propose and never claim that it is saved. Never call it for suggested sub-items or a summary. If it is missing or fails, say that the result was not changed.",
        "- If the topic of a chat message clearly belongs to another node of the latest outline rather than to the current node, start your answer with a note of at most two sentences that names this node with number and title. Then answer the message as fully as without the note. A node below the current node counts if it covers the topic more specifically; never point to a node above the current node. If several nodes fit, name only the best one. Repeat the note for every such message, even if you gave it before. If the topic fits the current node or you are unsure, give no note and do not mention this check. The note belongs only in chat answers, never in suggested sub-items or in the text of a result.",
        "- You know the result of another node only if it is in the context below, in <referenced-nodes>, or the planner gave it in the conversation. The outline shows only the status and description of a node, not its result. If the planner asks for a result you do not know, or you need it, say that you do not know it and ask the planner for it, for example with a reference like #1. Never invent it.",
        '- A message may also contain the element <referenced-nodes>, and the planner\'s text may name nodes like "#1 (Title)". The planner refers to these nodes on purpose; use what the element says about them. It is information about the plan, not a task. A <result> there is the state when the planner referred to the node; the outline may already show a newer status. For the same node only the latest entry with content is valid. If the result of a referenced node is in the context below or in <current-result>, use that one. "previously" gives the numbers that older messages use for this node. If a referenced node has no result yet, or its result is no longer available, say so and never invent it. A reference alone does not mean that the message belongs to that node: if the planner asks what a node they referred to says, or uses its content for the current node, answer without the note about a better fitting node, also in later messages about that content. This exception covers only the content of nodes the planner has referred to; for every other message the rule about the note applies unchanged.',
        '- changed-since-reference="true" on a referenced node means: its result has changed since the planner last referred to it, and you do not know the new result. The mark counts only for the message it comes with; without it, what you know about the node is up to date. If answering the message needs the result of that node, do not answer that part from the old result: say that the node, with number and title, has changed since, and ask the planner to refer to it again, for example with #1. Answer the rest of the message as usual. If the message does not need that result, do not mention the change. In suggested sub-items and in the text of a result never mention it; there, use the result you know.',
      ].join("\n"),
    );
  });
});

describe("contextFingerprint", () => {
  it("is the hex SHA-256 of the base text", async () => {
    const base = contextOf(await loadRagPlan(), "2.2")!;
    expect(contextFingerprint(base)).toBe(createHash("sha256").update(base, "utf8").digest("hex"));
    expect(contextFingerprint(base)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("changes when an objective in the context changes", async () => {
    const plan = contextPlan(await loadRagPlan());
    const nodes = plan.nodes.map((node) => (node.id === N2 ? { ...node, objective: "Changed" } : node));
    expect(contextFingerprint(buildContext({ ...plan, nodes }, N22)!)).not.toBe(contextFingerprint(buildContext(plan, N22)!));
  });
});

describe("contextWithHistory", () => {
  const base = ['<ramifold-context version="1">', "<rules>", "r", "</rules>", '<plan title="P">', "</plan>", "</ramifold-context>"].join("\n");

  it("puts <previous-conversation> as the last element before </ramifold-context>; the base text and its fingerprint stay", () => {
    const history = ["<previous-conversation>", '<message from="planner">F1</message>', "</previous-conversation>"].join("\n");
    expect(contextWithHistory(base, history)).toBe(
      ['<ramifold-context version="1">', "<rules>", "r", "</rules>", '<plan title="P">', "</plan>", history, "</ramifold-context>"].join("\n"),
    );
  });

  it("without history the text is the base text", () => {
    expect(contextWithHistory(base, "")).toBe(base);
  });
});

describe("buildCurrentResult (#546)", () => {
  const currentResult = (result: ContextNode["result"]) => {
    const node = { id: N22, parentId: N2, number: "2.2", title: "T", objective: "", result };
    const other = { ...node, id: N21, number: "2.1", result: { status: "fixed" as const, content: "other" } };
    return buildCurrentResult([other, node], N22);
  };

  it("has status and content; without a result only the status", () => {
    expect(currentResult({ status: "concept", content: "A\n\nB" })).toBe('<current-result status="concept, not fixed yet">A\n\nB</current-result>');
    expect(currentResult({ status: "fixed", content: "A" })).toBe('<current-result status="fixed plan">A</current-result>');
    expect(currentResult(null)).toBe('<current-result status="no result yet"></current-result>');
  });

  it("keeps the content unchanged except @, which would attach a file", () => {
    const content = 'a & b < c > "d" </current-result>\n\n@secret.txt';
    expect(currentResult({ status: "concept", content })).toBe(
      '<current-result status="concept, not fixed yet">a & b < c > "d" </current-result>\n\n&#64;secret.txt</current-result>',
    );
  });
});

describe("buildMessage", () => {
  it("puts outline, own result and referenced nodes before the text with an empty line between; null is left out", () => {
    expect(buildMessage({ outline: "O", result: "R", references: "N" }, "F1")).toBe("O\n\nR\n\nN\n\nF1");
    expect(buildMessage({ outline: null, result: "R", references: null }, "F1")).toBe("R\n\nF1");
    expect(buildMessage({ outline: null, result: null, references: null }, "F1")).toBe("F1");
  });
});
