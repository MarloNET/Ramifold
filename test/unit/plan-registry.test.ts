import { describe, expect, it } from "vitest";
import type { AreaStore } from "../../src/server/area/area-store";
import type { NodeFile, PlanFile } from "../../src/server/area/file-schemas";
import type { PlanStamp } from "../../src/server/area/plan-stamp";
import type { LoadedPlan, PlanTreeCheck } from "../../src/server/area/plan-validator";
import type { WriteQueue } from "../../src/server/area/write-queue";
import type { ErrorReport } from "../../src/server/observability/error-reporter";
import { PlanNotFoundError, PlanUnreadableError } from "../../src/server/plan/plan-errors";
import { PlanRegistry } from "../../src/server/plan/plan-registry";

// TechSpec 2.3 "Laden": PlanRegistry loads a plan at the first listing, keeps it until the end, reports an unreadable
// plan exactly once per instance (DER-18-05), reads plans/ anew on every listing.

const A = "01JDQ7Z8M3A6Y2W4X5V7T9R1PA";
const B = "01JDQ7Z8M3A6Y2W4X5V7T9R1PB";
const C = "01JDQ7Z8M3A6Y2W4X5V7T9R1PC";
const D = "01JDQ7Z8M3A6Y2W4X5V7T9R1PD";

const readable = (planId: string, title: string, createdAt: string): PlanTreeCheck => ({
  readable: true,
  plan: { planId, title, createdAt, nodes: [], results: new Map(), chats: new Map() } as LoadedPlan,
});
const unreadable = (title: string | null, createdAt: string | null): PlanTreeCheck => ({
  readable: false,
  cause: "git_conflict",
  location: `.ramifold/plans/${C}/nodes/x.json`,
  title,
  createdAt,
});

function setup(disk: Record<string, PlanTreeCheck | null>) {
  const folders = { current: Object.keys(disk) };
  const loads: string[] = [];
  const areaStore = {
    listPlanFolders: async () => folders.current,
    loadPlan: async (planId: string) => {
      loads.push(planId);
      const check = disk[planId];
      return check == null ? null : { check, stamp: {} as PlanStamp };
    },
  } as Pick<AreaStore, "listPlanFolders" | "loadPlan"> as AreaStore;
  const reports: ErrorReport[] = [];
  const registry = new PlanRegistry({ areaStore, errorReporter: { report: async (r) => void reports.push(r) } });
  return { registry, folders, loads, reports, disk };
}

describe("PlanRegistry.list", () => {
  it("sorts by createdAt ascending, then planId; entries without createdAt last (TechSpec 2.3)", async () => {
    const { registry } = setup({
      [D]: unreadable(null, null),
      [C]: readable(C, "C", "2026-11-12T08:00:00.000Z"),
      [B]: readable(B, "B", "2026-11-12T08:00:00.000Z"),
      [A]: readable(A, "A", "2026-11-03T10:00:00.000Z"),
    });
    const plans = await registry.list();
    expect(plans.map((p) => p.planId)).toEqual([A, B, C, D]);
    expect(plans[0]).toEqual({ planId: A, title: "A", createdAt: "2026-11-03T10:00:00.000Z", readable: true, unreadable: null });
  });

  it("lists an unreadable plan with title and date as far as readable, cause and location", async () => {
    const { registry } = setup({ [C]: unreadable("Altes Experiment", "2026-11-20T08:00:00.000Z") });
    expect(await registry.list()).toEqual([
      {
        planId: C,
        title: "Altes Experiment",
        createdAt: "2026-11-20T08:00:00.000Z",
        readable: false,
        unreadable: { cause: "git_conflict", location: `.ramifold/plans/${C}/nodes/x.json` },
      },
    ]);
  });

  it("DER-18-05: reports an unreadable plan exactly once per instance, also with parallel listings", async () => {
    const { registry, reports } = setup({ [C]: unreadable(null, null), [A]: readable(A, "A", "2026-11-03T10:00:00.000Z") });
    await Promise.all([registry.list(), registry.list()]);
    await registry.list();
    expect(reports).toEqual([
      { kind: "plan_unreadable", cause: "git_conflict", planId: C, detail: `.ramifold/plans/${C}/nodes/x.json` },
    ]);
  });

  it("loads each plan once and keeps it; an unreadable plan stays unreadable until the end", async () => {
    const { registry, loads, disk } = setup({ [A]: readable(A, "A", "2026-11-03T10:00:00.000Z"), [C]: unreadable(null, null) });
    await registry.list();
    disk[C] = readable(C, "fixed", "2026-11-03T10:00:00.000Z");
    const plans = await registry.list();
    expect(loads).toEqual([A, C]);
    expect(plans.find((p) => p.planId === C)?.readable).toBe(false);
  });

  it("reads plans/ anew: new folders are loaded, folders without plan.json are ignored until they have one", async () => {
    const { registry, folders, disk } = setup({ [A]: readable(A, "A", "2026-11-03T10:00:00.000Z"), [B]: null });
    expect((await registry.list()).map((p) => p.planId)).toEqual([A]);
    disk[B] = readable(B, "B", "2026-11-04T10:00:00.000Z");
    folders.current = [A, B];
    expect((await registry.list()).map((p) => p.planId)).toEqual([A, B]);
  });

  it("a loaded plan whose folder disappeared stays listed", async () => {
    const { registry, folders } = setup({ [A]: readable(A, "A", "2026-11-03T10:00:00.000Z") });
    await registry.list();
    folders.current = [];
    expect((await registry.list()).map((p) => p.planId)).toEqual([A]);
  });
});

describe("PlanRegistry.getLoaded", () => {
  it("returns the runtime of a listed plan without loading again", async () => {
    const { registry, loads } = setup({ [A]: readable(A, "A", "2026-11-03T10:00:00.000Z") });
    await registry.list();
    expect(await registry.getLoaded(A)).toMatchObject({ state: "writable", plan: { title: "A" } });
    expect(loads).toEqual([A]);
  });

  it("throws PlanUnreadableError with title, cause and location for an unreadable plan (N-10)", async () => {
    const { registry } = setup({ [C]: unreadable("X", null) });
    await registry.list();
    const error = await registry.getLoaded(C).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(PlanUnreadableError);
    expect(error).toMatchObject({
      code: "plan_unreadable",
      details: { title: "X", cause: "git_conflict", location: `.ramifold/plans/${C}/nodes/x.json` },
    });
  });

  it("loads a folder that is new since the last listing, with the same check and the same single report", async () => {
    const { registry, reports, folders, loads } = setup({ [C]: unreadable("X", null) });
    folders.current = [];
    await registry.list();
    await expect(registry.getLoaded(C)).rejects.toBeInstanceOf(PlanUnreadableError);
    folders.current = [C];
    await registry.list();
    await expect(registry.getLoaded(C)).rejects.toBeInstanceOf(PlanUnreadableError);
    expect(loads).toEqual([C]);
    expect(reports).toHaveLength(1);
  });

  it("throws PlanNotFoundError for an unknown plan, a folder without plan.json and an invalid id (without file access)", async () => {
    const { registry, loads } = setup({ [B]: null });
    await expect(registry.getLoaded(B)).rejects.toMatchObject({ code: "plan_not_found", details: { planId: B } });
    await expect(registry.getLoaded(D)).rejects.toBeInstanceOf(PlanNotFoundError);
    await expect(registry.getLoaded("../../etc")).rejects.toBeInstanceOf(PlanNotFoundError);
    expect(loads).toEqual([B, D]);
  });

  it("does not report a readable plan", async () => {
    const { registry, reports } = setup({ [A]: readable(A, "A", "2026-11-03T10:00:00.000Z") });
    await registry.getLoaded(A);
    expect(reports).toEqual([]);
  });
});

describe("PlanRegistry.create (TechSpec 2.3)", () => {
  const at = "2026-11-27T09:42:00.000Z";

  function setupCreate() {
    const written: { plan: PlanFile; root: NodeFile }[] = [];
    const queued: string[] = [];
    const areaStore = {
      listPlanFolders: async () => written.map((w) => w.plan.id),
      createPlan: async (plan: PlanFile, root: NodeFile) => void written.push({ plan, root }),
      loadPlan: async (planId: string) => {
        const w = written.find((entry) => entry.plan.id === planId);
        return w === undefined ? null : { check: readable(planId, w.root.title, w.plan.createdAt), stamp: {} as PlanStamp };
      },
    } as Pick<AreaStore, "listPlanFolders" | "loadPlan" | "createPlan"> as AreaStore;
    const writeQueue = {
      write: <T>(planId: string, _stamp: null, _subject: () => unknown, job: () => Promise<T>) => {
        queued.push(planId);
        return job();
      },
    } as WriteQueue;
    const registry = new PlanRegistry({
      areaStore,
      errorReporter: { report: async () => undefined },
      writeQueue,
      clock: { now: () => new Date(at) },
    });
    return { registry, written, queued };
  }

  it("writes plan.json and the root node with new ULIDs in one write job and returns their ids", async () => {
    const { registry, written, queued } = setupCreate();
    const { planId, rootNodeId } = await registry.create({ title: "Eigenes produktives RAG", objective: "Produktives RAG für interne Dokumente planen" });

    expect(planId).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(rootNodeId).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(rootNodeId).not.toBe(planId);
    expect(queued).toEqual([planId]);
    expect(written).toEqual([
      {
        plan: { format: 1, id: planId, createdAt: at, profile: "software" },
        root: {
          id: rootNodeId,
          parentId: null,
          position: "a0",
          title: "Eigenes produktives RAG",
          objective: "Produktives RAG für interne Dokumente planen",
          createdAt: at,
          updatedAt: at,
        },
      },
    ]);
  });

  it("keeps the new plan loaded as writable: getLoaded and list know it", async () => {
    const { registry } = setupCreate();
    const { planId } = await registry.create({ title: "Monitoring-Konzept", objective: "" });
    await expect(registry.getLoaded(planId)).resolves.toMatchObject({ state: "writable", planId });
    expect(await registry.list()).toEqual([{ planId, title: "Monitoring-Konzept", createdAt: at, readable: true, unreadable: null }]);
  });

  it("allows the same title for several plans", async () => {
    const { registry } = setupCreate();
    const first = await registry.create({ title: "Monitoring-Konzept", objective: "" });
    const second = await registry.create({ title: "Monitoring-Konzept", objective: "" });
    expect(first.planId).not.toBe(second.planId);
    expect((await registry.list()).map((p) => p.title)).toEqual(["Monitoring-Konzept", "Monitoring-Konzept"]);
  });
});

describe("PlanRegistry.writeNode (TechSpec 2.4, 2.12)", () => {
  const at = "2026-11-27T09:42:00.000Z";
  const rootId = "01JDQ7Z8M3A6Y2W4X5V7T9R1N0";
  const nodeId = "01JDQ7Z8M3A6Y2W4X5V7T9R1N1";
  const root: NodeFile = { id: rootId, parentId: null, position: "a0", title: "RAG", objective: "", createdAt: at, updatedAt: at };
  const child: NodeFile = { id: nodeId, parentId: rootId, position: "a0", title: "Retrieval", objective: "", createdAt: at, updatedAt: at };

  function setupWrite(options: { failWrite?: boolean } = {}) {
    const log: string[] = [];
    const plan = { planId: A, title: "RAG", createdAt: at, nodes: [root], results: new Map(), chats: new Map() } as LoadedPlan;
    const stamp = { refresh: async (paths: string[]) => void log.push(`refresh:${paths.join(",")}`) } as PlanStamp;
    const areaStore = {
      listPlanFolders: async () => [A],
      loadPlan: async () => ({ check: { readable: true, plan } as PlanTreeCheck, stamp }),
      writeNode: async (planId: string, node: NodeFile) => {
        log.push(`write:${planId}/${node.id}:${node.title}`);
        if (options.failWrite) throw Object.assign(new Error("no space"), { code: "ENOSPC" });
      },
    } as Pick<AreaStore, "listPlanFolders" | "loadPlan" | "writeNode"> as AreaStore;
    const writeQueue = {
      write: async <T>(planId: string, jobStamp: PlanStamp, _subject: () => unknown, job: (touch: (relPath: string) => void) => Promise<T>) => {
        log.push(`job:${planId}`);
        const touched: string[] = [];
        try {
          return await job((relPath) => touched.push(relPath));
        } finally {
          await jobStamp.refresh(touched);
        }
      },
    } as unknown as WriteQueue;
    const registry = new PlanRegistry({ areaStore, errorReporter: { report: async () => undefined }, writeQueue });
    return { registry, plan, log };
  }

  it("builds the node inside the write job of the plan, writes nodes/<nodeId>.json and refreshes its stamp", async () => {
    const { registry, log } = setupWrite();
    const built: string[][] = [];
    const result = await registry.writeNode(A, nodeId, (loaded) => {
      built.push(loaded.nodes.map((n) => n.id));
      return child;
    });
    expect(built).toEqual([[rootId]]);
    expect(log).toEqual([`job:${A}`, `write:${A}/${nodeId}:Retrieval`, `refresh:nodes/${nodeId}.json`]);
    expect(result.nodes).toEqual([root, child]);
  });

  it("keeps the written node in the loaded plan; writing it again replaces it", async () => {
    const { registry } = setupWrite();
    await registry.writeNode(A, nodeId, () => child);
    await registry.writeNode(A, nodeId, () => ({ ...child, title: "Reranking" }));
    const { plan } = await registry.getLoaded(A);
    expect(plan.nodes.map((n) => n.title)).toEqual(["RAG", "Reranking"]);
  });

  it("renaming the root also renames the plan (the plan title is the root title, TechSpec 3.1)", async () => {
    const { registry } = setupWrite();
    await registry.writeNode(A, nodeId, () => ({ ...root, title: "RAG im Eigenbetrieb" }));
    expect((await registry.getLoaded(A)).plan.title).toBe("RAG im Eigenbetrieb");
    expect((await registry.list()).map((item) => item.title)).toEqual(["RAG im Eigenbetrieb"]);
    await registry.writeNode(A, nodeId, () => ({ ...child, title: "Reranking" }));
    expect((await registry.getLoaded(A)).plan.title).toBe("RAG im Eigenbetrieb");
  });

  it("a failed write passes the error on, still refreshes the stamp and leaves the loaded plan unchanged", async () => {
    const { registry, log } = setupWrite({ failWrite: true });
    await expect(registry.writeNode(A, nodeId, () => child)).rejects.toMatchObject({ code: "save_failed", details: { cause: "disk_full" } });
    expect(log).toContain(`refresh:nodes/${nodeId}.json`);
    expect((await registry.getLoaded(A)).plan.nodes).toEqual([root]);
  });

  it("an error of build writes nothing (e.g. the parent does not exist)", async () => {
    const { registry, log } = setupWrite();
    await expect(
      registry.writeNode(A, nodeId, () => {
        throw new PlanNotFoundError(A);
      }),
    ).rejects.toBeInstanceOf(PlanNotFoundError);
    expect(log).toEqual([`job:${A}`, "refresh:"]);
  });

  it("writeNodes writes several node files in one write job and keeps them in the loaded plan (TechSpec 2.4, moving)", async () => {
    const { registry, log } = setupWrite();
    const second: NodeFile = { ...child, id: "01JDQ7Z8M3A6Y2W4X5V7T9R1N2", title: "Ingestion", position: "a1" };
    await registry.writeNode(A, nodeId, () => child);
    log.length = 0;

    const result = await registry.writeNodes(A, nodeId, () => [{ ...child, position: "a2" }, second]);

    expect(log).toEqual([
      `job:${A}`,
      `write:${A}/${nodeId}:Retrieval`,
      `write:${A}/${second.id}:Ingestion`,
      `refresh:nodes/${nodeId}.json,nodes/${second.id}.json`,
    ]);
    expect(result.nodes).toEqual([root, { ...child, position: "a2" }, second]);
  });

  it("writeNodes: a failed write passes the error on, refreshes the touched path and leaves the loaded plan unchanged", async () => {
    const { registry, log } = setupWrite({ failWrite: true });
    await expect(registry.writeNodes(A, nodeId, () => [child])).rejects.toMatchObject({ code: "save_failed", details: { cause: "disk_full" } });
    expect(log).toContain(`refresh:nodes/${nodeId}.json`);
    expect((await registry.getLoaded(A)).plan.nodes).toEqual([root]);
  });
});

describe("PlanRegistry.deleteNodes (TechSpec 2.4 \"Löschen\", 2.14)", () => {
  const at = "2026-11-27T09:42:00.000Z";
  const rootId = "01JDQ7Z8M3A6Y2W4X5V7T9R1N0";
  const parentId = "01JDQ7Z8M3A6Y2W4X5V7T9R1N1";
  const leafId = "01JDQ7Z8M3A6Y2W4X5V7T9R1N2";
  const nodeFile = (id: string, parent: string | null): NodeFile => ({ id, parentId: parent, position: "a0", title: id, objective: "", createdAt: at, updatedAt: at });

  function setupDelete(options: { failOn?: string } = {}) {
    const log: string[] = [];
    const plan = {
      planId: A,
      title: "RAG",
      createdAt: at,
      nodes: [nodeFile(rootId, null), nodeFile(parentId, rootId), nodeFile(leafId, parentId)],
      results: new Map([[leafId, []], [parentId, []]]),
      chats: new Map([[leafId, {}], [parentId, {}]]),
    } as unknown as LoadedPlan;
    const stamp = { refresh: async (paths: string[]) => void log.push(`refresh:${paths.join(",")}`) } as PlanStamp;
    const step = (name: string) => {
      log.push(name);
      if (options.failOn === name) throw Object.assign(new Error("injected"), { code: "EACCES" });
    };
    const areaStore = {
      listPlanFolders: async () => [A],
      loadPlan: async () => ({ check: { readable: true, plan } as PlanTreeCheck, stamp }),
      chatFilesByNode: async () => {
        log.push("chats?");
        return new Map([[leafId, ["c1.jsonl", "c2.jsonl"]]]);
      },
      deleteChatFile: async (_: string, name: string) => step(`chat:${name}`),
      resultFiles: async (_: string, nodeId: string) => (nodeId === leafId ? ["v1.json"] : []),
      deleteResultFolder: async (_: string, nodeId: string) => step(`results:${nodeId}`),
      deleteNodeFile: async (_: string, nodeId: string) => step(`node:${nodeId}`),
      syncPlanFolders: async () => step("sync"),
    } as unknown as AreaStore;
    const writeQueue = {
      write: async <T>(planId: string, jobStamp: PlanStamp, _subject: () => unknown, job: (touch: (relPath: string) => void) => Promise<T>) => {
        log.push(`job:${planId}`);
        const touched: string[] = [];
        try {
          return await job((relPath) => touched.push(relPath));
        } finally {
          await jobStamp.refresh(touched);
        }
      },
    } as unknown as WriteQueue;
    const registry = new PlanRegistry({ areaStore, errorReporter: { report: async () => undefined }, writeQueue });
    return { registry, plan, log };
  }

  it("per node in the given order: chats, results, node file; then the folder sync and the stamp of every touched path", async () => {
    const { registry, log } = setupDelete();
    const result = await registry.deleteNodes(A, parentId, () => [leafId, parentId]);
    expect(log).toEqual([
      `job:${A}`,
      "chats?",
      "chat:c1.jsonl",
      "chat:c2.jsonl",
      `results:${leafId}`,
      `node:${leafId}`,
      `results:${parentId}`,
      `node:${parentId}`,
      "sync",
      `refresh:chats/c1.jsonl,chats/c2.jsonl,results/${leafId}/v1.json,nodes/${leafId}.json,nodes/${parentId}.json`,
    ]);
    expect(result.nodes.map((n) => n.id)).toEqual([rootId]);
    expect([...result.chats.keys()]).toEqual([]);
    expect([...result.results.keys()]).toEqual([]);
  });

  it("an error of select deletes nothing", async () => {
    const { registry, log, plan } = setupDelete();
    await expect(
      registry.deleteNodes(A, parentId, () => {
        throw new PlanNotFoundError(A);
      }),
    ).rejects.toBeInstanceOf(PlanNotFoundError);
    expect(log).toEqual([`job:${A}`, "refresh:"]);
    expect(plan.nodes).toHaveLength(3);
  });

  it("a failure midway passes the error on; the loaded plan keeps exactly what is still on disk", async () => {
    const { registry, log } = setupDelete({ failOn: `node:${parentId}` });
    await expect(registry.deleteNodes(A, parentId, () => [leafId, parentId])).rejects.toMatchObject({ code: "save_failed", details: { cause: "no_permission" } });
    expect(log).not.toContain("sync");
    expect(log.at(-1)).toBe(`refresh:chats/c1.jsonl,chats/c2.jsonl,results/${leafId}/v1.json,nodes/${leafId}.json,nodes/${parentId}.json`);
    const { plan } = await registry.getLoaded(A);
    // The leaf is gone; its parent lost chat and results (deleted before the failing node file) but stays in the tree.
    expect(plan.nodes.map((n) => n.id)).toEqual([rootId, parentId]);
    expect([...plan.chats.keys()]).toEqual([]);
    expect([...plan.results.keys()]).toEqual([]);
  });
});
