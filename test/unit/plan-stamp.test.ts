import fsp from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { areaPaths } from "../../src/server/area/area-paths";
import { PlanStamp } from "../../src/server/area/plan-stamp";
import { writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { createTempProject, type TempProject } from "../helpers/temp-project";

// TechSpec 2.12 "Datei-Stempel": relative path -> {size, mtimeMs, ctimeMs, ino} for all files under plans/<planId>/,
// without PLAN.md and without files with `.tmp-` in the name; same path set and same values per path.

let project: TempProject;
let planDir: string;
beforeEach(async () => {
  project = await createTempProject();
  planDir = path.join(project.dir, ".ramifold", "plans", "P");
  await fsp.mkdir(path.join(planDir, "nodes"), { recursive: true });
  await fsp.writeFile(path.join(planDir, "plan.json"), "{}\n");
  await fsp.writeFile(path.join(planDir, "nodes", "a.json"), "{}\n");
});
afterEach(() => project.cleanup());

const capture = () => PlanStamp.capture(areaPaths(project.dir), "P");

describe("PlanStamp", () => {
  it("records all files recursively with their relative paths", async () => {
    const stamp = await capture();
    expect(stamp.paths()).toEqual(["nodes/a.json", "plan.json"]);
    await expect(stamp.matchesDisk()).resolves.toBe(true);
  });

  it("detects a changed, an added and a removed file", async () => {
    let stamp = await capture();
    await fsp.writeFile(path.join(planDir, "nodes", "a.json"), '{"changed":true}\n');
    await expect(stamp.matchesDisk()).resolves.toBe(false);

    stamp = await capture();
    await fsp.mkdir(path.join(planDir, "chats"));
    await fsp.writeFile(path.join(planDir, "chats", "c.jsonl"), "{}\n");
    await expect(stamp.matchesDisk()).resolves.toBe(false);

    stamp = await capture();
    await fsp.rm(path.join(planDir, "chats", "c.jsonl"));
    await expect(stamp.matchesDisk()).resolves.toBe(false);
  });

  it("ignores PLAN.md and temp files", async () => {
    const stamp = await capture();
    await fsp.writeFile(path.join(planDir, "PLAN.md"), "# Export\n");
    await fsp.writeFile(path.join(planDir, "nodes", "a.json.tmp-0a1b2c3d"), "{}");
    await expect(stamp.matchesDisk()).resolves.toBe(true);
  });

  it("refresh takes over own writes and removes deleted paths", async () => {
    const stamp = await capture();
    await fsp.writeFile(path.join(planDir, "nodes", "b.json"), "{}\n");
    await fsp.rm(path.join(planDir, "nodes", "a.json"));
    await stamp.refresh(["nodes/b.json", "nodes/a.json"]);
    expect(stamp.paths()).toEqual(["nodes/b.json", "plan.json"]);
    await expect(stamp.matchesDisk()).resolves.toBe(true);
  });

  it("does not descend into a linked folder", async () => {
    const outside = path.join(project.dir, "outside");
    await fsp.mkdir(outside);
    await fsp.writeFile(path.join(outside, "x.json"), "{}");
    await fsp.symlink(outside, path.join(planDir, "chats"));
    const stamp = await capture();
    expect(stamp.paths()).toEqual(["chats", "nodes/a.json", "plan.json"]);
  });

  it("a link on the path to the plan folder (symlinkGuard): no entries, the target is not followed", async () => {
    const plans = path.join(project.dir, ".ramifold", "plans");
    await fsp.rename(plans, path.join(project.dir, "outside-plans"));
    await fsp.symlink(path.join(project.dir, "outside-plans"), plans);
    expect((await capture()).paths()).toEqual([]);
  });

  it("a folder without read permission does not throw; its files are not recorded", async () => {
    await fsp.chmod(path.join(planDir, "nodes"), 0o000);
    try {
      expect((await capture()).paths()).toEqual(["plan.json"]);
    } finally {
      await fsp.chmod(path.join(planDir, "nodes"), 0o755);
    }
  });
});

// TechSpec 2.12 "Prüfhinweise", REQ-053: the comparison with `stat` takes at most 50 ms for a plan with 200 nodes.
describe("PlanStamp measurement (TechSpec 2.12, REQ-053)", () => {
  it("matchesDisk compares a plan with 200 nodes, results and chats in at most 50 ms (95 % of 20 runs)", async () => {
    const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R2P0";
    const id = (i: number) => `01JDQ7Z8M3A6Y2W4X5V7T9${String(i).padStart(4, "0")}`;
    const nodes = Array.from({ length: 200 }, (_, i) => ({ id: id(i), parentId: i === 0 ? null : id(Math.floor((i - 1) / 4)), title: `Node ${i}` }));
    const createdAt = "2026-11-20T08:00:00.000Z";
    await writeSeedPlan(project.dir, {
      planId,
      createdAt,
      nodes,
      results: nodes.slice(0, 100).map((node, i) => ({ id: id(1000 + i), nodeId: node.id, status: "concept" as const, content: "Text", createdAt })),
      chats: nodes.slice(0, 50).map((node, i) => ({ id: id(2000 + i), nodeId: node.id, createdAt, events: [] })),
    });
    const stamp = await PlanStamp.capture(areaPaths(project.dir), planId);
    expect(stamp.paths()).toHaveLength(351);
    await stamp.matchesDisk();
    const durations: number[] = [];
    for (let run = 0; run < 20; run += 1) {
      const start = performance.now();
      await expect(stamp.matchesDisk()).resolves.toBe(true);
      durations.push(performance.now() - start);
    }
    durations.sort((a, b) => a - b);
    expect(durations[18]!).toBeLessThanOrEqual(50);
  });
});
