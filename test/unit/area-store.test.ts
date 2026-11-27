import fsp from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { areaPaths } from "../../src/server/area/area-paths";
import { AreaStore, inspectProjectFolder } from "../../src/server/area/area-store";
import { writePlanFiles } from "../helpers/plan-files";
import { createTempProject, type TempProject } from "../helpers/temp-project";

let project: TempProject;
beforeEach(async () => (project = await createTempProject()));
afterEach(async () => {
  await fsp.chmod(project.dir, 0o755).catch(() => undefined);
  await project.cleanup();
});

describe("inspectProjectFolder", () => {
  it("returns the canonical path of a writable folder", async () => {
    await fsp.symlink(project.dir, path.join(project.dir, "self"));
    await expect(inspectProjectFolder(path.join(project.dir, "self"))).resolves.toEqual({
      status: "ok",
      canonicalPath: project.dir,
    });
  });

  it("detects a missing path, a file and a read-only folder", async () => {
    await fsp.writeFile(path.join(project.dir, "file"), "");
    expect(await inspectProjectFolder(path.join(project.dir, "nope"))).toEqual({ status: "missing" });
    expect(await inspectProjectFolder(path.join(project.dir, "file"))).toEqual({ status: "not_a_folder" });
    if (process.getuid?.() !== 0) {
      await fsp.chmod(project.dir, 0o555);
      expect(await inspectProjectFolder(project.dir)).toEqual({ status: "not_writable" });
    }
  });
});

describe("AreaStore.listPlanFolders", () => {
  it("returns no plans when plans/ does not exist", async () => {
    await expect(new AreaStore(areaPaths(project.dir)).listPlanFolders()).resolves.toEqual([]);
  });

  it("lists folders and links with a plan id as name, sorted; files and other names are no plans", async () => {
    const plans = areaPaths(project.dir).plans;
    await fsp.mkdir(path.join(plans, "01JDQ7Z8M3A6Y2W4X5V7T9R1PT"), { recursive: true });
    await fsp.mkdir(path.join(plans, "01JDQ7Z8M3A6Y2W4X5V7T9R1PS"));
    await fsp.mkdir(path.join(plans, "notes"));
    await fsp.writeFile(path.join(plans, "README"), "");
    await fsp.symlink(path.join(project.dir, "elsewhere"), path.join(plans, "01JDQ7Z8M3A6Y2W4X5V7T9R1PV"));
    await expect(new AreaStore(areaPaths(project.dir)).listPlanFolders()).resolves.toEqual([
      "01JDQ7Z8M3A6Y2W4X5V7T9R1PS",
      "01JDQ7Z8M3A6Y2W4X5V7T9R1PT",
      "01JDQ7Z8M3A6Y2W4X5V7T9R1PV",
    ]);
  });
});

describe("AreaStore.loadPlan", () => {
  const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R1PS";

  it("loads a readable plan together with its file stamp", async () => {
    await writePlanFiles(project.dir, {
      planId,
      rootNodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R1PT",
      title: "Eigenes produktives RAG",
      createdAt: "2026-11-03T10:00:00.000Z",
    });
    const loaded = await new AreaStore(areaPaths(project.dir)).loadPlan(planId);
    expect(loaded?.check).toMatchObject({ readable: true, plan: { title: "Eigenes produktives RAG" } });
    expect(loaded?.stamp.paths()).toEqual(["nodes/01JDQ7Z8M3A6Y2W4X5V7T9R1PT.json", "plan.json"]);
  });

  it("returns null for a plan folder without plan.json (aborted creation)", async () => {
    await fsp.mkdir(path.join(areaPaths(project.dir).plans, planId, "nodes"), { recursive: true });
    await expect(new AreaStore(areaPaths(project.dir)).loadPlan(planId)).resolves.toBeNull();
  });

  it("does not follow a linked plan folder, also not for the stamp", async () => {
    const outside = path.join(project.dir, "outside");
    await fsp.mkdir(outside);
    await fsp.writeFile(path.join(outside, "plan.json"), "{}");
    await fsp.mkdir(areaPaths(project.dir).plans, { recursive: true });
    await fsp.symlink(outside, path.join(areaPaths(project.dir).plans, planId));
    const loaded = await new AreaStore(areaPaths(project.dir)).loadPlan(planId);
    expect(loaded?.check).toMatchObject({ readable: false, cause: "damaged", location: `.ramifold/plans/${planId}` });
    expect(loaded?.stamp.paths()).toEqual([]);
  });
});

describe("AreaStore.createPlan (TechSpec 2.3, 2.14, 3.1)", () => {
  const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R1PS";
  const rootId = "01JDQ7Z8M3A6Y2W4X5V7T9R1PT";
  const at = "2026-11-27T09:42:00.000Z";
  const plan = { format: 1, id: planId, createdAt: at, profile: "software" } as const;
  const root = { id: rootId, parentId: null, position: "a0", title: "Monitoring-Konzept", objective: "", createdAt: at, updatedAt: at };

  it("writes the root node and plan.json as indented JSON with a final newline; the plan loads as readable", async () => {
    const paths = areaPaths(project.dir);
    await fsp.mkdir(paths.plans, { recursive: true });
    const store = new AreaStore(paths);
    await store.createPlan(plan, root);

    const planDir = path.join(paths.plans, planId);
    expect(await fsp.readFile(path.join(planDir, "plan.json"), "utf8")).toBe(`${JSON.stringify(plan, null, 2)}\n`);
    expect(await fsp.readFile(path.join(planDir, "nodes", `${rootId}.json`), "utf8")).toBe(`${JSON.stringify(root, null, 2)}\n`);
    expect((await fsp.readdir(planDir)).sort()).toEqual(["nodes", "plan.json"]);
    const loaded = await store.loadPlan(planId);
    expect(loaded?.check).toMatchObject({ readable: true, plan: { title: "Monitoring-Konzept", createdAt: at } });
  });

  it("writes the root node before plan.json: if plan.json fails, the folder stays without plan.json (ignored)", async () => {
    const paths = areaPaths(project.dir);
    // A folder in place of plan.json makes the last step fail.
    await fsp.mkdir(path.join(paths.plans, planId, "plan.json"), { recursive: true });
    const store = new AreaStore(paths);
    await expect(store.createPlan(plan, root)).rejects.toThrow();
    await expect(fsp.readFile(path.join(paths.plans, planId, "nodes", `${rootId}.json`), "utf8")).resolves.toContain(rootId);
    await fsp.rm(path.join(paths.plans, planId, "plan.json"), { recursive: true });
    await expect(store.loadPlan(planId)).resolves.toBeNull();
  });

  it("writes nothing when plans/ is a symbolic link (REQ-052, N-06)", async () => {
    const paths = areaPaths(project.dir);
    const outside = path.join(project.dir, "outside");
    await fsp.mkdir(outside);
    await fsp.mkdir(paths.root, { recursive: true });
    await fsp.symlink(outside, paths.plans);
    await expect(new AreaStore(paths).createPlan(plan, root)).rejects.toMatchObject({ code: "ELOOP" });
    expect(await fsp.readdir(outside)).toEqual([]);
  });
});
