import fsp from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths } from "../../src/server/area/area-paths";
import { AreaStore, inspectProjectFolder } from "../../src/server/area/area-store";
import { errnoError } from "../helpers/fault-fs";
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

  describe("a path below a file (DER-16-08, TechSpec v0.18 N-16)", () => {
    afterEach(() => vi.restoreAllMocks());

    it("returns missing for ENOTDIR; the path to the file itself stays not_a_folder", async () => {
      const file = path.join(project.dir, "notizen.txt");
      await fsp.writeFile(file, "x");
      expect(await inspectProjectFolder(path.join(file, "plan"))).toEqual({ status: "missing" });
      expect(await inspectProjectFolder(file)).toEqual({ status: "not_a_folder" });
    });

    it.each(["EACCES", "ELOOP"])("passes on any other stat error (%s) instead of returning missing", async (code) => {
      vi.spyOn(fsp, "stat").mockRejectedValueOnce(errnoError(code));
      await expect(inspectProjectFolder(project.dir)).rejects.toMatchObject({ code });
    });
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

describe("AreaStore.readInstanceLock – no reading through a symbolic link (DER-70-05, TechSpec v0.17 N-12)", () => {
  const LOCK_TEXT = '{"pid":4242}\n';
  let outside: TempProject;
  beforeEach(async () => {
    outside = await createTempProject();
    await fsp.mkdir(areaPaths(project.dir).local, { recursive: true });
    await fsp.mkdir(path.join(outside.dir, "area", "local"), { recursive: true });
    await fsp.writeFile(path.join(outside.dir, "area", "local", "instance.lock"), LOCK_TEXT);
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    await outside.cleanup();
  });
  const read = () => new AreaStore(areaPaths(project.dir)).readInstanceLock();

  it("reads a regular lock and returns null for a missing one", async () => {
    await expect(read()).resolves.toBeNull();
    await fsp.writeFile(areaPaths(project.dir).instanceLock, LOCK_TEXT);
    await expect(read()).resolves.toBe(LOCK_TEXT);
  });

  it.each([
    [".ramifold/", () => areaPaths(project.dir).root, "area"],
    ["local/", () => areaPaths(project.dir).local, "area/local"],
    ["instance.lock", () => areaPaths(project.dir).instanceLock, "area/local/instance.lock"],
  ])("returns null like no lock when %s is a link to a lock outside", async (_name, at, target) => {
    await fsp.rm(areaPaths(project.dir).root, { recursive: true });
    await fsp.mkdir(areaPaths(project.dir).local, { recursive: true });
    await fsp.rm(at(), { recursive: true, force: true });
    await fsp.symlink(path.join(outside.dir, target), at());
    await expect(read()).resolves.toBeNull();
  });

  it("passes on an error of the link check itself (step 4 then counts the lock as unreadable)", async () => {
    const lstat = fsp.lstat;
    vi.spyOn(fsp, "lstat").mockImplementation(async (file, ...rest) => {
      if (String(file) === areaPaths(project.dir).local) throw errnoError("EACCES");
      return lstat(file, ...rest);
    });
    await expect(read()).rejects.toMatchObject({ code: "EACCES" });
  });
});

describe("AreaStore.writeNode (TechSpec 2.4, 3.1)", () => {
  it("writes nodes/<nodeId>.json atomically, two spaces indented with a final newline, no temp file left", async () => {
    const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
    await writePlanFiles(project.dir, { planId, rootNodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R1N0", title: "RAG", createdAt: "2026-11-03T10:00:00.000Z" });
    const node = {
      id: "01JDQ7Z8M3A6Y2W4X5V7T9R1N1",
      parentId: "01JDQ7Z8M3A6Y2W4X5V7T9R1N0",
      position: "a0",
      title: "Retrieval",
      objective: "",
      createdAt: "2026-11-27T09:42:00.000Z",
      updatedAt: "2026-11-27T09:42:00.000Z",
    };
    await new AreaStore(areaPaths(project.dir)).writeNode(planId, node);
    const nodesDir = path.join(project.dir, ".ramifold", "plans", planId, "nodes");
    expect(await fsp.readFile(path.join(nodesDir, `${node.id}.json`), "utf8")).toBe(`${JSON.stringify(node, null, 2)}\n`);
    expect((await fsp.readdir(nodesDir)).sort()).toEqual(["01JDQ7Z8M3A6Y2W4X5V7T9R1N0.json", `${node.id}.json`]);
  });
});

describe("AreaStore: deleting the files of a node (TechSpec 2.4 \"Löschen\", 2.14)", () => {
  const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
  const nodeA = "01JDQ7Z8M3A6Y2W4X5V7T9R1N1";
  const nodeB = "01JDQ7Z8M3A6Y2W4X5V7T9R1N2";
  const planDir = () => path.join(project.dir, ".ramifold", "plans", planId);
  const header = (id: string, nodeId: string) => `${JSON.stringify({ t: "chat", id, nodeId, createdAt: "2026-11-04T09:00:00.000Z" })}\n`;

  beforeEach(async () => {
    await writePlanFiles(project.dir, { planId, rootNodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R1N0", title: "RAG", createdAt: "2026-11-03T10:00:00.000Z" });
  });

  it("chatFilesByNode groups the chat files by the nodeId of their header; other files, broken headers and links are skipped", async () => {
    const chats = path.join(planDir(), "chats");
    await fsp.mkdir(chats);
    await fsp.writeFile(path.join(chats, "01JDQ7Z8M3A6Y2W4X5V7T9R1C1.jsonl"), `${header("01JDQ7Z8M3A6Y2W4X5V7T9R1C1", nodeA)}{"t":"x"}\n`);
    await fsp.writeFile(path.join(chats, "01JDQ7Z8M3A6Y2W4X5V7T9R1C2.jsonl"), header("01JDQ7Z8M3A6Y2W4X5V7T9R1C2", nodeA).trimEnd());
    await fsp.writeFile(path.join(chats, "01JDQ7Z8M3A6Y2W4X5V7T9R1C3.jsonl"), header("01JDQ7Z8M3A6Y2W4X5V7T9R1C3", nodeB));
    await fsp.writeFile(path.join(chats, "01JDQ7Z8M3A6Y2W4X5V7T9R1C4.jsonl"), "not json\n");
    await fsp.writeFile(path.join(chats, "notes.txt"), header("01JDQ7Z8M3A6Y2W4X5V7T9R1C5", nodeB));
    await fsp.symlink(path.join(chats, "01JDQ7Z8M3A6Y2W4X5V7T9R1C3.jsonl"), path.join(chats, "01JDQ7Z8M3A6Y2W4X5V7T9R1C6.jsonl"));

    const byNode = await new AreaStore(areaPaths(project.dir)).chatFilesByNode(planId);
    expect(Object.fromEntries([...byNode].map(([nodeId, names]) => [nodeId, [...names].sort()]))).toEqual({
      [nodeA]: ["01JDQ7Z8M3A6Y2W4X5V7T9R1C1.jsonl", "01JDQ7Z8M3A6Y2W4X5V7T9R1C2.jsonl"],
      [nodeB]: ["01JDQ7Z8M3A6Y2W4X5V7T9R1C3.jsonl"],
    });
  });

  it("without chats/ and results/ there is nothing to list, and the folder sync skips them", async () => {
    const store = new AreaStore(areaPaths(project.dir));
    expect(await store.chatFilesByNode(planId)).toEqual(new Map());
    expect(await store.resultFiles(planId, nodeA)).toEqual([]);
    await expect(store.syncPlanFolders(planId)).resolves.toBeUndefined();
  });

  it("deletes a chat file, the result folder with its versions and the node file; missing ones are fine", async () => {
    const store = new AreaStore(areaPaths(project.dir));
    await fsp.mkdir(path.join(planDir(), "chats"));
    await fsp.writeFile(path.join(planDir(), "chats", "c.jsonl"), header("01JDQ7Z8M3A6Y2W4X5V7T9R1C1", nodeA));
    await fsp.mkdir(path.join(planDir(), "results", nodeA), { recursive: true });
    await fsp.writeFile(path.join(planDir(), "results", nodeA, "v1.json"), "{}");
    await fsp.writeFile(path.join(planDir(), "results", nodeA, "v2.json"), "{}");
    await fsp.writeFile(path.join(planDir(), "nodes", `${nodeA}.json`), "{}");

    expect((await store.resultFiles(planId, nodeA)).sort()).toEqual(["v1.json", "v2.json"]);
    await store.deleteChatFile(planId, "c.jsonl");
    await store.deleteResultFolder(planId, nodeA);
    await store.deleteNodeFile(planId, nodeA);
    await store.syncPlanFolders(planId);

    expect(await fsp.readdir(path.join(planDir(), "chats"))).toEqual([]);
    expect(await fsp.readdir(path.join(planDir(), "results"))).toEqual([]);
    expect(await fsp.readdir(path.join(planDir(), "nodes"))).toEqual(["01JDQ7Z8M3A6Y2W4X5V7T9R1N0.json"]);
    await store.deleteChatFile(planId, "c.jsonl");
    await store.deleteResultFolder(planId, nodeA);
    await store.deleteNodeFile(planId, nodeA);
  });

  it("a result folder that is a link is removed as a link; its target stays", async () => {
    const outside = path.join(project.dir, "outside");
    await fsp.mkdir(outside);
    await fsp.writeFile(path.join(outside, "keep.json"), "{}");
    await fsp.mkdir(path.join(planDir(), "results"));
    await fsp.symlink(outside, path.join(planDir(), "results", nodeA));
    await new AreaStore(areaPaths(project.dir)).deleteResultFolder(planId, nodeA);
    expect(await fsp.readdir(path.join(planDir(), "results"))).toEqual([]);
    expect(await fsp.readdir(outside)).toEqual(["keep.json"]);
  });

  it("an error other than a missing file is passed on", async () => {
    vi.spyOn(fsp, "unlink").mockRejectedValueOnce(errnoError("EACCES"));
    await expect(new AreaStore(areaPaths(project.dir)).deleteNodeFile(planId, nodeA)).rejects.toMatchObject({ code: "EACCES" });
    vi.restoreAllMocks();
  });
});

describe("AreaStore.writeExport (TechSpec 2.13, DER-66-02)", () => {
  const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
  const planDir = () => path.join(project.dir, ".ramifold", "plans", planId);

  beforeEach(async () => {
    await writePlanFiles(project.dir, { planId, rootNodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R1N0", title: "RAG", createdAt: "2026-11-03T10:00:00.000Z" });
  });

  it("writes plans/<planId>/PLAN.md and returns its path relative to the project folder; no temp file left", async () => {
    const relativePath = await new AreaStore(areaPaths(project.dir)).writeExport(planId, "# RAG\n");
    expect(relativePath).toBe(`.ramifold/plans/${planId}/PLAN.md`);
    expect(await fsp.readFile(path.join(project.dir, relativePath), "utf8")).toBe("# RAG\n");
    expect((await fsp.readdir(planDir())).sort()).toEqual(["PLAN.md", "nodes", "plan.json"]);
  });

  it("replaces an existing PLAN.md completely, also one changed by hand, with a new file (rename)", async () => {
    const file = path.join(planDir(), "PLAN.md");
    await fsp.writeFile(file, "# RAG\n\nvon Hand ergänzt, viel länger als der neue Export\n");
    const before = await fsp.stat(file);
    await new AreaStore(areaPaths(project.dir)).writeExport(planId, "# RAG\n");
    expect(await fsp.readFile(file, "utf8")).toBe("# RAG\n");
    expect((await fsp.stat(file)).ino).not.toBe(before.ino);
  });

  it("replaces a link named PLAN.md by the file and never writes to its target", async () => {
    const target = path.join(project.dir, "outside.md");
    await fsp.writeFile(target, "outside\n");
    await fsp.symlink(target, path.join(planDir(), "PLAN.md"));
    await new AreaStore(areaPaths(project.dir)).writeExport(planId, "# RAG\n");
    expect(await fsp.readFile(target, "utf8")).toBe("outside\n");
    expect((await fsp.lstat(path.join(planDir(), "PLAN.md"))).isSymbolicLink()).toBe(false);
  });
});
