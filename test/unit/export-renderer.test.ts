import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Markdown from "react-markdown";
import { describe, expect, it } from "vitest";
import type { NodeFile, ResultVersionFile } from "../../src/server/area/file-schemas";
import type { LoadedChat } from "../../src/server/area/plan-validator";
import { renderExport } from "../../src/server/plan/export-renderer";

// renderExport (TechSpec 2.13 "Format", REQ-049): the Markdown of PLAN.md from the saved state of a plan. Nodes in
// tree order, heading `#` × min(depth + 1, 6) with number (root without) and title, the export time once below the
// title, "**Objective**" (or "No objective."), "**Result: …**" and the content of the current result; without result no
// content block. Headings in objective and result move down by depth + 1 levels, not inside code blocks. No chats.
// AC-REQ-049-01, AC-REQ-049-02, AC-REQ-049-03, DER-66-02.

const AT = "2026-11-03T10:00:00.000Z";
const EXPORTED_AT = "2026-11-24 10:42 (UTC+01:00)";
const id = (suffix: string) => `01JDQ7Z8M3A6Y2W4X5V7T9R${suffix}`;

function node(suffix: string, parent: string | null, position: string, title: string, objective = ""): NodeFile {
  return { id: id(suffix), parentId: parent === null ? null : id(parent), position, title, objective, createdAt: AT, updatedAt: AT };
}

function version(nodeSuffix: string, versionSuffix: string, status: "concept" | "fixed", content: string, createdAt = AT): ResultVersionFile {
  return { id: id(versionSuffix), nodeId: id(nodeSuffix), status, content, createdAt };
}

function chatOf(nodeSuffix: string, text: string): LoadedChat {
  const header = { t: "chat" as const, id: id(`H${nodeSuffix}`), nodeId: id(nodeSuffix), createdAt: AT };
  return {
    chatId: header.id,
    header,
    events: [{ t: "message", id: id(`M${nodeSuffix}`), role: "planner", text, createdAt: AT, state: "sent" } as never],
  };
}

function plan(nodes: NodeFile[], versions: ResultVersionFile[] = [], chats: LoadedChat[] = []) {
  const results = new Map<string, ResultVersionFile[]>();
  for (const v of versions) results.set(v.nodeId, [...(results.get(v.nodeId) ?? []), v]);
  return { nodes, results, chats: new Map(chats.map((chat) => [chat.header.nodeId, chat])) };
}

/** The fixture of AC-REQ-049-01: 1 open, 2 concept, 2.1 fixed plan, chat messages in all nodes. */
function ragPlan(extraVersions: ResultVersionFile[] = []) {
  return plan(
    [
      node("A21", "A20", "a0", "Chunking", "Chunk-Größe festlegen"),
      node("A00", null, "a0", "Eigenes produktives RAG", "Produktives RAG für interne Dokumente planen"),
      node("A20", "A00", "a1", "Retrieval", "Retrieval planen"),
      node("A10", "A00", "a0", "Datenquellen und Ingestion"),
    ],
    [
      version("A20", "V20", "concept", "Hybrid-Suche mit BM25 und Vektoren.\n\n## Ziel\n\nGute Treffer."),
      version("A21", "V21", "fixed", "Absätze, höchstens 512 Tokens."),
      ...extraVersions,
    ],
    ["A00", "A10", "A20", "A21"].map((suffix) => chatOf(suffix, `Chatsatz aus Knoten ${suffix}.`)),
  );
}

const RAG_EXPORT = `# Eigenes produktives RAG

Exported by Ramifold on 2026-11-24 10:42 (UTC+01:00). Each export overwrites this file.

**Objective**

Produktives RAG für interne Dokumente planen

**Result: No result yet**

## 1 Datenquellen und Ingestion

**Objective**

No objective.

**Result: No result yet**

## 2 Retrieval

**Objective**

Retrieval planen

**Result: Concept**

Hybrid-Suche mit BM25 und Vektoren.

#### Ziel

Gute Treffer.

### 2.1 Chunking

**Objective**

Chunk-Größe festlegen

**Result: Fixed plan**

Absätze, höchstens 512 Tokens.
`;

describe("renderExport", () => {
  it("AC-REQ-049-01: title, objective, export time, nodes 1, 2, 2.1 with number, title, objective and status, contents of 2 and 2.1, no result for 1, no chat", () => {
    const markdown = renderExport(ragPlan(), EXPORTED_AT);

    expect(markdown).toBe(RAG_EXPORT);
    expect(markdown).not.toContain("Chatsatz");
  });

  it("AC-REQ-049-02: after 1 was saved as fixed plan the export contains the fixed plan of 1", () => {
    const markdown = renderExport(ragPlan([version("A10", "V10", "fixed", "Confluence und Git als Quellen.")]), EXPORTED_AT);

    expect(markdown).toContain(
      "## 1 Datenquellen und Ingestion\n\n**Objective**\n\nNo objective.\n\n**Result: Fixed plan**\n\nConfluence und Git als Quellen.\n\n## 2 Retrieval",
    );
  });

  it("uses the current result: the latest version by (createdAt, id)", () => {
    const markdown = renderExport(
      ragPlan([version("A20", "V29", "fixed", "Neuere Fassung.", "2026-11-24T10:00:00.000Z")]),
      EXPORTED_AT,
    );

    expect(markdown).toContain("## 2 Retrieval\n\n**Objective**\n\nRetrieval planen\n\n**Result: Fixed plan**\n\nNeuere Fassung.\n\n### 2.1");
    expect(markdown).not.toContain("Hybrid-Suche");
  });

  it("AC-REQ-049-03: a Markdown parser structures 2.1 as subsection of 2, and the headings of a result below their node", () => {
    // Rendered with react-markdown, the declared Markdown renderer of the app (TechSpec 4.7).
    const html = renderToStaticMarkup(createElement(Markdown, null, renderExport(ragPlan(), EXPORTED_AT)));
    const headings = [...html.matchAll(/<h([1-6])>(.*?)<\/h\1>/g)].map((match) => [Number(match[1]), match[2]]);

    expect(headings).toEqual([
      [1, "Eigenes produktives RAG"],
      [2, "1 Datenquellen und Ingestion"],
      [2, "2 Retrieval"],
      [4, "Ziel"],
      [3, "2.1 Chunking"],
    ]);
  });

  it("DER-66-02: heading level is # × min(depth + 1, 6); deeper nodes stay at level 6", () => {
    const nodes = [node("B00", null, "a0", "Wurzel")];
    for (let depth = 1; depth <= 6; depth++) {
      nodes.push(node(`B${depth}0`, depth === 1 ? "B00" : `B${depth - 1}0`, "a0", `Tiefe ${depth}`));
    }

    const lines = renderExport(plan(nodes), EXPORTED_AT)
      .split("\n")
      .filter((line) => line.startsWith("#"));

    expect(lines).toEqual([
      "# Wurzel",
      "## 1 Tiefe 1",
      "### 1.1 Tiefe 2",
      "#### 1.1.1 Tiefe 3",
      "##### 1.1.1.1 Tiefe 4",
      "###### 1.1.1.1.1 Tiefe 5",
      "###### 1.1.1.1.1.1 Tiefe 6",
    ]);
  });

  it("DER-66-02: ATX headings in objective and result move down by depth + 1 levels, at most to level 6", () => {
    const markdown = renderExport(
      plan(
        [node("C00", null, "a0", "Wurzel"), node("C10", "C00", "a0", "Kind", "# Auftrag\n   ## Eingerückt\n#")],
        [version("C10", "V10", "concept", "#### Tief\n##### Tiefer\n###### Am tiefsten\n####### keine Überschrift\n#ohne Abstand\n    # eingerückter Code")],
      ),
      EXPORTED_AT,
    );

    expect(markdown).toContain("**Objective**\n\n### Auftrag\n   #### Eingerückt\n###\n\n");
    expect(markdown).toContain(
      "**Result: Concept**\n\n###### Tief\n###### Tiefer\n###### Am tiefsten\n####### keine Überschrift\n#ohne Abstand\n    # eingerückter Code\n",
    );
  });

  it("DER-66-02: headings inside fenced code blocks (``` and ~~~) stay unchanged, also an unclosed block", () => {
    const content = [
      "# Vorher",
      "```bash",
      "# Kommentar im Code",
      "~~~",
      "# immer noch Code",
      "```",
      "# Dazwischen",
      "~~~~",
      "# Code mit Tilden",
      "~~~",
      "# noch Code, der Zaun ist zu kurz",
      "~~~~~",
      "# Danach",
      "````",
      "# offener Block bis zum Ende",
    ].join("\n");

    const markdown = renderExport(plan([node("D00", null, "a0", "Wurzel")], [version("D00", "V00", "fixed", content)]), EXPORTED_AT);

    expect(markdown).toContain(
      [
        "## Vorher",
        "```bash",
        "# Kommentar im Code",
        "~~~",
        "# immer noch Code",
        "```",
        "## Dazwischen",
        "~~~~",
        "# Code mit Tilden",
        "~~~",
        "# noch Code, der Zaun ist zu kurz",
        "~~~~~",
        "## Danach",
        "````",
        "# offener Block bis zum Ende",
      ].join("\n"),
    );
  });

  it("leaves other text unchanged, uses \\n and ends with exactly one line break", () => {
    const markdown = renderExport(
      plan([node("E00", null, "a0", "Wurzel", "  Auftrag mit *Hervorhebung*  ")], [version("E00", "V00", "concept", "Text\n\n\n")]),
      EXPORTED_AT,
    );

    expect(markdown).toBe(
      "# Wurzel\n\nExported by Ramifold on 2026-11-24 10:42 (UTC+01:00). Each export overwrites this file.\n\n**Objective**\n\n  Auftrag mit *Hervorhebung*  \n\n**Result: Concept**\n\nText\n",
    );
  });

  it("an objective of only whitespace counts as empty: No objective.", () => {
    const markdown = renderExport(plan([node("F00", null, "a0", "Wurzel", " \n ")]), EXPORTED_AT);

    expect(markdown).toContain("**Objective**\n\nNo objective.\n\n**Result: No result yet**\n");
  });
});
