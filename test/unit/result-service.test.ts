import { describe, expect, it } from "vitest";
import type { NodeFile, ResultVersionFile } from "../../src/server/area/file-schemas";
import type { LoadedPlan } from "../../src/server/area/plan-validator";
import { NodeNotFoundError, ValidationFailedError } from "../../src/server/plan/plan-errors";
import type { PlanRegistry } from "../../src/server/plan/plan-registry";
import { ResultService } from "../../src/server/plan/result-service";

// TechSpec 2.5 "Speichern" (REQ-042): the content is checked with `nonEmptyTextRule` before the write job and saved
// unchanged as a new version; the node must exist inside the write job.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
const ROOT = "01JDQ7Z8M3A6Y2W4X5V7T9R1N0";
const NODE = "01JDQ7Z8M3A6Y2W4X5V7T9R1N1";
const at = "2026-11-30T09:42:00.000Z";
const node = (id: string, parentId: string | null, position: string): NodeFile => ({
  id,
  parentId,
  position,
  title: id === ROOT ? "Root" : "Retrieval",
  objective: "",
  createdAt: "2026-11-03T10:00:00.000Z",
  updatedAt: "2026-11-03T10:00:00.000Z",
});

function setup() {
  const plan = {
    planId: PLAN_ID,
    title: "Root",
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [node(ROOT, null, "a0"), node(NODE, ROOT, "a0")],
    results: new Map(),
    chats: new Map(),
  } as LoadedPlan;
  const written: ResultVersionFile[] = [];
  const planRegistry: Pick<PlanRegistry, "writeResultVersion"> = {
    writeResultVersion: async (_planId, build) => {
      const version = build(plan);
      written.push(version);
      plan.results.set(version.nodeId, [...(plan.results.get(version.nodeId) ?? []), version]);
      return plan;
    },
  };
  return { service: new ResultService({ planRegistry, clock: { now: () => new Date(at) } }), written };
}

const concept = (content: string) => ({ status: "concept" as const, content, basis: "empty" as const, aiDraftId: null });

describe("ResultService.saveResult", () => {
  it("writes a new version with the unchanged text and answers with the result, an empty backflow and the tree", async () => {
    const { service, written } = setup();
    const text = "  ## Ziel\nHybrid-Suche\n";

    const answer = await service.saveResult(PLAN_ID, NODE, concept(text));

    expect(written).toEqual([{ id: expect.stringMatching(/^[0-9A-HJKMNP-TV-Z]{26}$/), nodeId: NODE, status: "concept", content: text, createdAt: at }]);
    expect(answer.result).toEqual({ versionId: written[0]!.id, status: "concept", content: text, savedAt: at });
    expect(answer.backflow).toEqual([]);
    expect(answer.tree.find((n) => n.id === NODE)?.resultStatus).toBe("concept");
  });

  it("rejects an empty or blank text with 422 {field: content, rule: required} before the write job", async () => {
    const { service, written } = setup();
    for (const content of ["", "  \n\t"]) {
      const error = await service.saveResult(PLAN_ID, NODE, concept(content)).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ValidationFailedError);
      expect((error as ValidationFailedError).details).toEqual({ fields: [{ field: "content", rule: "required" }] });
    }
    expect(written).toEqual([]);
  });

  it("an unknown node is 404 node_not_found inside the write job; nothing is written", async () => {
    const { service, written } = setup();
    await expect(service.saveResult(PLAN_ID, "01JDQ7Z8M3A6Y2W4X5V7T9R1N9", concept("x"))).rejects.toBeInstanceOf(NodeNotFoundError);
    expect(written).toEqual([]);
  });
});
