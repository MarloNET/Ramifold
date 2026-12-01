import { describe, expect, it } from "vitest";
import type { NodeFile, ResultVersionFile } from "../../src/server/area/file-schemas";
import { computeBackflow } from "../../src/server/plan/backflow";
import { buildTreeDto } from "../../src/server/plan/tree-model";

// Backflow note (TechSpec 2.5, REQ-046, story #33, task #94): for node N with latest version v, all direct children in
// tree order with a version of status `fixed` created after v; empty without a version of N.

const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R8A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R8A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R8A2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9R8A3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9R8A4",
};
const MONDAY = "2026-11-23T10:00:00.000Z";
const TUESDAY = "2026-11-24T10:00:00.000Z";
const WEDNESDAY = "2026-11-25T10:00:00.000Z";

function node(id: string, parentId: string | null, title: string, position: string): NodeFile {
  return { id, parentId, title, position, objective: "", createdAt: MONDAY, updatedAt: MONDAY } as NodeFile;
}

let versionCounter = 0;
function version(nodeId: string, status: "concept" | "fixed", createdAt: string): ResultVersionFile {
  versionCounter += 1;
  return { id: `01JDQ7Z8M3A6Y2W4X5V7T9R9${String(versionCounter).padStart(2, "0")}`, nodeId, status, content: "x", createdAt };
}

const NODES = [
  node(ID.root, null, "Eigenes produktives RAG", "a0"),
  node(ID.n1, ID.root, "Datenquellen", "a0"),
  node(ID.n2, ID.root, "Retrieval", "a1"),
  // Position order differs from file order: 2.1 Chunking before 2.2 Embedding-Modell.
  node(ID.n22, ID.n2, "Embedding-Modell", "a1"),
  node(ID.n21, ID.n2, "Chunking", "a0"),
];

function backflowOf(nodeId: string, versions: ResultVersionFile[]) {
  const results = new Map<string, ResultVersionFile[]>();
  for (const v of versions) results.set(v.nodeId, [...(results.get(v.nodeId) ?? []), v]);
  return computeBackflow(buildTreeDto({ nodes: NODES, results }, new Set()), results, nodeId);
}

describe("computeBackflow", () => {
  it("AC-REQ-046-01: node 2 with a concept from Monday, child 2.2 fixed on Tuesday → 2.2 Embedding-Modell", () => {
    expect(backflowOf(ID.n2, [version(ID.n2, "concept", MONDAY), version(ID.n22, "fixed", TUESDAY)])).toEqual([
      { nodeId: ID.n22, number: "2.2", title: "Embedding-Modell" },
    ]);
  });

  it("AC-REQ-046-02: after node 2 is saved again (Wednesday) the note is empty", () => {
    const versions = [version(ID.n2, "concept", MONDAY), version(ID.n22, "fixed", TUESDAY), version(ID.n2, "concept", WEDNESDAY)];
    expect(backflowOf(ID.n2, versions)).toEqual([]);
  });

  it("AC-REQ-046-03: node 2 without a result (status open) → no note", () => {
    expect(backflowOf(ID.n2, [version(ID.n22, "fixed", TUESDAY)])).toEqual([]);
  });

  it("AC-REQ-046-04: only the direct parent; the root shows no note for the grandchild 2.2", () => {
    const versions = [version(ID.root, "concept", MONDAY), version(ID.n2, "concept", MONDAY), version(ID.n22, "fixed", TUESDAY)];
    expect(backflowOf(ID.root, versions)).toEqual([]);
    expect(backflowOf(ID.n2, versions)).toEqual([{ nodeId: ID.n22, number: "2.2", title: "Embedding-Modell" }]);
  });

  it("AC-REQ-046-05: child 2.2 saved only as concept after node 2 → no note", () => {
    expect(backflowOf(ID.n2, [version(ID.n2, "fixed", MONDAY), version(ID.n22, "concept", TUESDAY)])).toEqual([]);
  });

  it("several children in tree order (by position, not by file order)", () => {
    const versions = [version(ID.n2, "concept", MONDAY), version(ID.n22, "fixed", TUESDAY), version(ID.n21, "fixed", WEDNESDAY)];
    expect(backflowOf(ID.n2, versions)).toEqual([
      { nodeId: ID.n21, number: "2.1", title: "Chunking" },
      { nodeId: ID.n22, number: "2.2", title: "Embedding-Modell" },
    ]);
  });

  it("a child of the root counts for the root", () => {
    expect(backflowOf(ID.root, [version(ID.root, "concept", MONDAY), version(ID.n1, "fixed", TUESDAY)])).toEqual([
      { nodeId: ID.n1, number: "1", title: "Datenquellen" },
    ]);
  });

  it("the same point in time does not count as after", () => {
    expect(backflowOf(ID.n2, [version(ID.n2, "concept", MONDAY), version(ID.n22, "fixed", MONDAY)])).toEqual([]);
  });

  it("a child fixed before the parent's latest version does not count", () => {
    expect(backflowOf(ID.n2, [version(ID.n22, "fixed", MONDAY), version(ID.n2, "concept", TUESDAY)])).toEqual([]);
  });

  it("TS-A-07: the note stays when the child was saved as concept again after being fixed", () => {
    const versions = [version(ID.n2, "concept", MONDAY), version(ID.n22, "fixed", TUESDAY), version(ID.n22, "concept", WEDNESDAY)];
    expect(backflowOf(ID.n2, versions)).toEqual([{ nodeId: ID.n22, number: "2.2", title: "Embedding-Modell" }]);
  });

  it("compares with the latest version of the parent, not an earlier one", () => {
    const versions = [version(ID.n2, "concept", MONDAY), version(ID.n2, "fixed", WEDNESDAY), version(ID.n22, "fixed", TUESDAY)];
    expect(backflowOf(ID.n2, versions)).toEqual([]);
  });

  it("a node without children has an empty note", () => {
    expect(backflowOf(ID.n22, [version(ID.n22, "fixed", MONDAY)])).toEqual([]);
  });
});
