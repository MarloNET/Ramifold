import type { CreatePlanResponseDto, PlanListItemDto } from "../../shared/api-schemas";
import { errnoCodeOf, writeCauseOf, type UnreadableCause } from "../../shared/codes";
import type { AreaStore } from "../area/area-store";
import type { PlanStamp } from "../area/plan-stamp";
import type { NodeFile, ResultVersionFile } from "../area/file-schemas";
import type { LoadedPlan } from "../area/plan-validator";
import { ExternalChangeError, WriteQueue } from "../area/write-queue";
import { isoNow, systemClock, type Clock } from "../clock";
import { newId } from "../ids";
import type { ErrorReporter } from "../observability/error-reporter";
import { PlanNotFoundError, PlanReadOnlyError, PlanUnreadableError, SaveFailedError } from "./plan-errors";
import { nodeRefOf } from "./tree-model";

// Loaded plans and their runtime state (TechSpec 2.3 "Laden", 3.3 PlanRuntime, REQ-006, REQ-072, REQ-074). A plan is
// loaded completely at the first listing (or when it is first asked for), checked, and kept until Ramifold ends.
// An unreadable plan stays unreadable until the restart and is reported exactly once (terminal and error log).
// A plan whose files were changed from outside (stamp check, TechSpec 2.12) is read-only until the restart, for all
// windows; it keeps its loaded state and is never loaded again. That is reported nowhere (REQ-063).

const PLAN_ID = /^[0-9A-HJKMNP-TV-Z]{26}$/;

export type PlanRuntime =
  | {
      state: "writable" | "read_only";
      planId: string;
      plan: LoadedPlan;
      stamp: PlanStamp;
      /** When the change from outside was detected; null while the plan is writable. */
      detectedAt: string | null;
    }
  | {
      state: "unreadable";
      planId: string;
      title: string | null;
      createdAt: string | null;
      cause: UnreadableCause;
      location: string;
    };

export class PlanRegistry {
  private readonly plans = new Map<string, PlanRuntime>();
  /** Loads in progress, so that parallel listings load and report a plan only once. */
  private readonly loading = new Map<string, Promise<PlanRuntime | null>>();

  private readonly writeQueue: Pick<WriteQueue, "run" | "write">;
  private readonly clock: Clock;

  constructor(
    private readonly deps: {
      areaStore: Pick<
        AreaStore,
        | "listPlanFolders"
        | "loadPlan"
        | "createPlan"
        | "writeNode"
        | "chatFilesByNode"
        | "deleteChatFile"
        | "resultFiles"
        | "deleteResultFolder"
        | "deleteNodeFile"
        | "syncPlanFolders"
        | "writeResultVersion"
      >;
      errorReporter: Pick<ErrorReporter, "report">;
      /** The write queue shared by all writing services; tests without writes may leave it out. */
      writeQueue?: Pick<WriteQueue, "run" | "write">;
      clock?: Clock;
    },
  ) {
    this.writeQueue = deps.writeQueue ?? new WriteQueue(deps.errorReporter);
    this.clock = deps.clock ?? systemClock;
  }

  /**
   * GET /api/plans: reads `plans/` anew and loads new folders with `plan.json`; folders without it are ignored; a loaded
   * plan whose folder disappeared stays listed. Sorted by `createdAt` ascending, then `planId`; without `createdAt` last.
   */
  async list(): Promise<PlanListItemDto[]> {
    for (const planId of await this.deps.areaStore.listPlanFolders()) await this.ensureLoaded(planId);
    return [...this.plans.values()].map(toListItem).sort(compareListItems);
  }

  /**
   * The only access to a plan (TechSpec 2.3, v0.15, N-10): the loaded plan with its state `writable` or `read_only`;
   * a folder that is new since the last listing is loaded with the same operation as when listing. Throws
   * `PlanUnreadableError` for an unreadable plan and `PlanNotFoundError` for an unknown or invalid id.
   */
  async getLoaded(planId: string): Promise<Extract<PlanRuntime, { state: "writable" | "read_only" }>> {
    if (!PLAN_ID.test(planId)) throw new PlanNotFoundError(planId);
    const runtime = await this.ensureLoaded(planId);
    if (runtime === null) throw new PlanNotFoundError(planId);
    if (runtime.state === "unreadable") {
      throw new PlanUnreadableError({ title: runtime.title, cause: runtime.cause, location: runtime.location });
    }
    return runtime;
  }

  /**
   * GET /api/plans/:planId and GET …/nodes/:nodeId (TechSpec 2.12 "Prüfauftrag beim Öffnen"): like `getLoaded`, and for
   * a writable plan a check job in the plan's WriteQueue compares the stamp with the files; on a deviation the plan
   * becomes read-only (`markReadOnly`). The job runs after all jobs enqueued before, so it never falls between an own
   * write and the refresh of the stamp (FIND-024). A read-only plan is not compared again.
   */
  async getChecked(planId: string): Promise<Extract<PlanRuntime, { state: "writable" | "read_only" }>> {
    const runtime = await this.getLoaded(planId);
    if (runtime.state === "writable") {
      await this.writeQueue.run(planId, async () => {
        if (runtime.state === "writable" && !(await runtime.stamp.matchesDisk())) this.markReadOnly(planId);
      });
    }
    return runtime;
  }

  /**
   * The plan was changed from outside (TechSpec 2.12 "Bei Abweichung"): read-only until Ramifold ends, for all windows,
   * with the time of the detection; the loaded state stays. No terminal line and no error log entry (REQ-063). A plan
   * already read-only keeps its time.
   */
  markReadOnly(planId: string): void {
    const runtime = this.plans.get(planId);
    if (runtime === undefined || runtime.state !== "writable") return;
    runtime.state = "read_only";
    runtime.detectedAt = isoNow(this.clock);
  }

  /**
   * POST /api/plans (TechSpec 2.3): writes the root node (`position: "a0"`) and then `plan.json` in one write job of the
   * new plan, then loads the plan with its stamp in the same job, so it is `writable` before the answer. The title is
   * already checked and trimmed (`titleRule`); same titles of several plans are allowed. Not affected by read-only
   * states of other plans (AC-REQ-074-06).
   */
  async create(input: { title: string; objective: string }): Promise<CreatePlanResponseDto> {
    const now = isoNow(this.clock);
    const planId = newId();
    const rootNodeId = newId();
    await this.writeQueue.write(planId, null, () => ({ nodeId: rootNodeId, nodeNumber: null }), async () => {
      await this.deps.areaStore.createPlan(
        { format: 1, id: planId, createdAt: now, profile: "software" },
        { id: rootNodeId, parentId: null, position: "a0", title: input.title, objective: input.objective, createdAt: now, updatedAt: now },
      );
      await this.ensureLoaded(planId);
    }).catch(rethrowSaveFailed);
    return { planId, rootNodeId };
  }

  /**
   * Write job for one node file of a loaded plan (TechSpec 2.4, 2.12): `build` gets the loaded plan inside the job of
   * the plan's WriteQueue, so it sees all writes enqueued before, and returns the node to write (an error of `build`
   * writes nothing). The node is written atomically and then kept in the loaded plan, replacing a node with the same
   * id; a written root also sets the plan title (the title of the root, TechSpec 3.1). A failed write leaves the loaded
   * plan unchanged. Returns the loaded plan.
   */
  async writeNode(planId: string, nodeId: string, build: (plan: LoadedPlan) => NodeFile): Promise<LoadedPlan> {
    return this.writeNodes(planId, nodeId, (plan) => [build(plan)]);
  }

  /**
   * Like `writeNode` for several node files in one write job (TechSpec 2.0, 2.4: new keys for all siblings when
   * moving). The files are written one after another; each written node is kept in the loaded plan at once, so after
   * a failed write the loaded plan matches the files.
   */
  async writeNodes(planId: string, nodeId: string, build: (plan: LoadedPlan) => NodeFile[]): Promise<LoadedPlan> {
    const runtime = await this.getLoaded(planId);
    const { plan } = runtime;
    return this.write(runtime, nodeId, async (touch) => {
      for (const node of build(plan)) {
        touch(`nodes/${node.id}.json`);
        await this.deps.areaStore.writeNode(planId, node);
        const index = plan.nodes.findIndex((existing) => existing.id === node.id);
        if (index === -1) plan.nodes.push(node);
        else plan.nodes[index] = node;
        if (node.parentId === null) plan.title = node.title;
      }
      return plan;
    });
  }

  /**
   * Deletes nodes in one write job (TechSpec 2.4 "Löschen", 2.14): `select` gets the loaded plan inside the job and
   * returns the node ids in the order to delete, leaves first (an error of `select` deletes nothing). Per node all chat
   * files with its `nodeId`, the folder `results/<nodeId>/` and then `nodes/<nodeId>.json` are removed, and each step
   * is taken over into the loaded plan at once; at the end the folders are synced. A failure midway passes the error
   * on; the loaded plan then matches the files, and with leaves first it is still a valid tree. `onDeleted` gets each
   * node once its node file is deleted, with the ids of its deleted chats. Returns the loaded plan.
   */
  async deleteNodes(
    planId: string,
    nodeId: string,
    select: (plan: LoadedPlan) => string[],
    onDeleted: (nodeId: string, chatIds: string[]) => void = () => undefined,
  ): Promise<LoadedPlan> {
    const runtime = await this.getLoaded(planId);
    const { plan } = runtime;
    const { areaStore } = this.deps;
    return this.write(runtime, nodeId, async (touch) => {
      const nodeIds = select(plan);
      const chatFiles = await areaStore.chatFilesByNode(planId);
      for (const nodeId of nodeIds) {
        for (const name of chatFiles.get(nodeId) ?? []) {
          touch(`chats/${name}`);
          await areaStore.deleteChatFile(planId, name);
        }
        plan.chats.delete(nodeId);
        for (const name of await areaStore.resultFiles(planId, nodeId)) touch(`results/${nodeId}/${name}`);
        await areaStore.deleteResultFolder(planId, nodeId);
        plan.results.delete(nodeId);
        touch(`nodes/${nodeId}.json`);
        await areaStore.deleteNodeFile(planId, nodeId);
        plan.nodes = plan.nodes.filter((node) => node.id !== nodeId);
        onDeleted(nodeId, (chatFiles.get(nodeId) ?? []).map((name) => name.slice(0, -".jsonl".length)));
      }
      await areaStore.syncPlanFolders(planId);
      return plan;
    });
  }

  /**
   * Write job for a new result version of a loaded plan (TechSpec 2.5, 2.12): `build` gets the loaded plan inside the
   * job of the plan's WriteQueue and returns the version to write (an error of `build` writes nothing). The version is
   * written atomically and then added to the versions of its node in the loaded plan; a failed write leaves the loaded
   * plan unchanged. Returns the loaded plan.
   */
  async writeResultVersion(planId: string, nodeId: string, build: (plan: LoadedPlan) => ResultVersionFile): Promise<LoadedPlan> {
    const runtime = await this.getLoaded(planId);
    const { plan } = runtime;
    return this.write(runtime, nodeId, async (touch) => {
      const version = build(plan);
      touch(`results/${version.nodeId}/${version.id}.json`);
      await this.deps.areaStore.writeResultVersion(planId, version);
      plan.results.set(version.nodeId, [...(plan.results.get(version.nodeId) ?? []), version]);
      return plan;
    });
  }

  /**
   * A write job of a loaded plan with `nodeId` as the node of the action (TechSpec 2.0 "Prüfreihenfolge", 2.12, 2.14):
   * a read-only plan is `409 plan_read_only` without a new comparison, before and inside the job; a stamp deviating
   * from the files makes the plan read-only and is `409 plan_read_only` with nothing written; a write error becomes
   * `SaveFailedError` after WriteQueue has reported it.
   */
  private async write<T>(
    runtime: Extract<PlanRuntime, { state: "writable" | "read_only" }>,
    nodeId: string,
    job: (touch: (relPath: string) => void) => Promise<T>,
  ): Promise<T> {
    const { planId, plan } = runtime;
    const readOnly = () => new PlanReadOnlyError(planId, plan.title);
    if (runtime.state === "read_only") throw readOnly();
    try {
      return await this.writeQueue.write(planId, runtime.stamp, () => nodeRefOf(plan, nodeId), async (touch) => {
        if (runtime.state === "read_only") throw readOnly();
        return job(touch);
      });
    } catch (error) {
      if (!(error instanceof ExternalChangeError)) rethrowSaveFailed(error);
      this.markReadOnly(planId);
      throw readOnly();
    }
  }

  /** The runtime of a plan, loaded at most once; null if there is no plan folder with `plan.json`. */
  private async ensureLoaded(planId: string): Promise<PlanRuntime | null> {
    const loaded = this.plans.get(planId);
    if (loaded !== undefined) return loaded;
    let pending = this.loading.get(planId);
    if (pending === undefined) {
      pending = this.load(planId).finally(() => this.loading.delete(planId));
      this.loading.set(planId, pending);
    }
    return pending;
  }

  private async load(planId: string): Promise<PlanRuntime | null> {
    const loaded = await this.deps.areaStore.loadPlan(planId);
    if (loaded === null) return null;
    const { check, stamp } = loaded;
    const runtime: PlanRuntime = check.readable
      ? { state: "writable", planId, plan: check.plan, stamp, detectedAt: null }
      : {
          state: "unreadable",
          planId,
          title: check.title,
          createdAt: check.createdAt,
          cause: check.cause,
          location: check.location,
        };
    this.plans.set(planId, runtime);
    if (runtime.state === "unreadable") {
      await this.deps.errorReporter.report({
        kind: "plan_unreadable",
        cause: runtime.cause,
        planId,
        detail: runtime.location,
      });
    }
    return runtime;
  }
}

function rethrowSaveFailed(error: unknown): never {
  const errno = errnoCodeOf(error);
  if (errno !== null) throw new SaveFailedError(writeCauseOf(errno));
  throw error;
}

function toListItem(runtime: PlanRuntime): PlanListItemDto {
  if (runtime.state === "unreadable") {
    return {
      planId: runtime.planId,
      title: runtime.title,
      createdAt: runtime.createdAt,
      readable: false,
      unreadable: { cause: runtime.cause, location: runtime.location },
    };
  }
  return { planId: runtime.planId, title: runtime.plan.title, createdAt: runtime.plan.createdAt, readable: true, unreadable: null };
}

function compareListItems(a: PlanListItemDto, b: PlanListItemDto): number {
  if (a.createdAt !== b.createdAt) {
    if (a.createdAt === null) return 1;
    if (b.createdAt === null) return -1;
    return a.createdAt < b.createdAt ? -1 : 1;
  }
  return a.planId < b.planId ? -1 : a.planId > b.planId ? 1 : 0;
}
