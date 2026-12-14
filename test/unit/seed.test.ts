import { execFile } from "node:child_process";
import fsp from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { areaPaths } from "../../src/server/area/area-paths";
import { positionKeySchema } from "../../src/server/area/file-schemas";
import { loadPlanFromDisk } from "../../src/server/area/plan-loader";
import type { LoadedPlan } from "../../src/server/area/plan-validator";
import { computeBackflow } from "../../src/server/plan/backflow";
import { projectChat } from "../../src/server/plan/chat-projection";
import { buildTree, buildTreeDto, type TreeNode } from "../../src/server/plan/tree-model";
import { DEFAULT_SEED, SEED_SCENARIOS, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { createTempProject, type TempProject } from "../helpers/temp-project";

const run = promisify(execFile);
const root = path.resolve(import.meta.dirname, "../..");
const seed = (...args: string[]) =>
  run(process.execPath, [path.join(root, "node_modules/tsx/dist/cli.mjs"), path.join(root, "tools/seed/seed.ts"), ...args]);

let base: TempProject;
beforeEach(async () => (base = await createTempProject()));
afterEach(() => base.cleanup());

describe("seed", () => {
  it("creates an empty project folder with scenario empty", async () => {
    const folder = path.join(base.dir, "new", "project");
    await seed(folder, "--scenario", "empty");
    expect(await fsp.readdir(folder)).toEqual([]);
  });

  it("refuses a folder that is not empty", async () => {
    await fsp.writeFile(path.join(base.dir, "file"), "");
    await expect(seed(base.dir, "--scenario", "empty")).rejects.toMatchObject({ code: 1 });
  });

  it("refuses an unknown scenario", async () => {
    await expect(seed(path.join(base.dir, "x"), "--scenario", "nope")).rejects.toMatchObject({ code: 1 });
  });

  it("scenario default is used without --scenario", async () => {
    const folder = path.join(base.dir, "demo");
    await seed(folder);
    expect((await fsp.readdir(path.join(folder, ".ramifold", "plans"))).sort()).toEqual(
      [DEFAULT_SEED.rag.planId, DEFAULT_SEED.monitoring.planId].sort(),
    );
  });

  it("DER-18-09: writeSeedPlan gives nodes without own position valid keys, ascending in the order of the node list", async () => {
    const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R1P1";
    const rootId = "01JDQ7Z8M3A6Y2W4X5V7T9R100";
    const childIds = Array.from({ length: 14 }, (_, i) => `01JDQ7Z8M3A6Y2W4X5V7T9R1${String(i + 1).padStart(2, "0")}`);
    await writeSeedPlan(base.dir, {
      planId,
      createdAt: "2026-11-03T10:00:00.000Z",
      nodes: [{ id: rootId, parentId: null, title: "Wurzel" }, ...childIds.map((id) => ({ id, parentId: rootId, title: id }))],
    });

    const keys: string[] = [];
    for (const id of [rootId, ...childIds]) {
      const file = path.join(base.dir, ".ramifold", "plans", planId, "nodes", `${id}.json`);
      keys.push((JSON.parse(await fsp.readFile(file, "utf8")) as { position: string }).position);
    }
    for (const key of keys) expect(positionKeySchema.safeParse(key).success).toBe(true);
    expect([...keys].sort()).toEqual(keys);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

/** Seeds the scenario into the temp folder and loads the plan like Ramifold does; fails when it is not readable. */
async function loadSeeded(scenario: string, planId: string): Promise<LoadedPlan> {
  await SEED_SCENARIOS[scenario]!(base.dir);
  const check = await loadPlanFromDisk(areaPaths(base.dir), planId);
  if (check === null || !check.readable) throw new Error(`plan ${planId} not readable: ${JSON.stringify(check)}`);
  return check.plan;
}

async function expectFormatOne(planId: string) {
  const area = JSON.parse(await fsp.readFile(path.join(base.dir, ".ramifold", "area.json"), "utf8")) as { format: number };
  const plan = JSON.parse(await fsp.readFile(path.join(base.dir, ".ramifold", "plans", planId, "plan.json"), "utf8")) as { format: number };
  expect([area.format, plan.format]).toEqual([1, 1]);
}

const levels = (tree: TreeNode[]) => Math.max(...tree.map((node) => node.depth)) + 1;

describe("seed scenario default (TechSpec 6 Testdaten)", () => {
  const { rag, monitoring } = DEFAULT_SEED;

  it("'Eigenes produktives RAG': format 1, readable, 25 nodes in 4 levels, all three result states", async () => {
    const plan = await loadSeeded("default", rag.planId);
    await expectFormatOne(rag.planId);
    const tree = buildTree(plan);
    expect(plan.title).toBe("Eigenes produktives RAG");
    expect(tree).toHaveLength(25);
    expect(levels(tree)).toBe(4);
    expect(new Set(tree.map((node) => node.resultStatus))).toEqual(new Set(["open", "concept", "fixed"]));
  });

  it("nodes 1 (open), 2 (concept) and 2.1 (fixed plan) with objective and chat; chats with Markdown", async () => {
    const plan = await loadSeeded("default", rag.planId);
    const tree = buildTree(plan);
    const byNumber = (number: string) => tree.find((node) => node.number === number)!;
    expect([byNumber("1"), byNumber("2"), byNumber("2.1")].map((node) => [node.id, node.resultStatus])).toEqual([
      [rag.n1, "open"],
      [rag.n2, "concept"],
      [rag.n21, "fixed"],
    ]);
    for (const nodeId of [rag.n1, rag.n2, rag.n21]) {
      expect(plan.nodes.find((node) => node.id === nodeId)!.objective).not.toBe("");
      const entries = projectChat(plan.chats.get(nodeId) ?? null).entries;
      expect(entries.length).toBeGreaterThanOrEqual(2);
      expect(entries.some((entry) => entry.kind === "ai" && /\*\*|^#+ |^\| |^- |^```/m.test(entry.text))).toBe(true);
    }
  });

  it("one backflow note: 2.1 was fixed after the concept of 2", async () => {
    const plan = await loadSeeded("default", rag.planId);
    const tree = buildTreeDto(plan, new Set());
    const notes = tree.filter((node) => computeBackflow(tree, plan.results, node.id).length > 0);
    expect(notes.map((node) => node.number)).toEqual(["2"]);
    expect(computeBackflow(tree, plan.results, rag.n2).map((child) => child.number)).toEqual(["2.1"]);
  });

  it("node 2.3 has the long title that the tree column shortens", async () => {
    const plan = await loadSeeded("default", rag.planId);
    expect(buildTree(plan).find((node) => node.number === "2.3")).toMatchObject({ id: rag.n23, title: rag.longTitle });
  });

  it("'Monitoring-Konzept': format 1, readable, 5 nodes", async () => {
    const plan = await loadSeeded("default", monitoring.planId);
    await expectFormatOne(monitoring.planId);
    expect(plan.title).toBe("Monitoring-Konzept");
    expect(buildTree(plan)).toHaveLength(5);
  });
});

describe("seed scenario two-hundred (TechSpec 5, A-06)", () => {
  const { twoHundred } = DEFAULT_SEED;

  it("'200 Knoten': format 1, readable, exactly 200 nodes in 6 levels, one chat with 200 messages", async () => {
    const plan = await loadSeeded("two-hundred", twoHundred.planId);
    await expectFormatOne(twoHundred.planId);
    const tree = buildTree(plan);
    expect(plan.title).toBe("200 Knoten");
    expect(tree).toHaveLength(200);
    expect(levels(tree)).toBe(6);
    expect([...plan.chats.values()].map((chat) => projectChat(chat).entries.length)).toEqual([200]);
  });
});
