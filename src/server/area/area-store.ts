import { constants } from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import type { AreaPaths } from "./area-paths";
import { syncFolder, writeAndSync, writeJsonFileAtomic } from "./atomic-write";
import type { NodeFile, PlanFile, SessionEntry } from "./file-schemas";
import { LocalStateFiles } from "./local-state-files";
import { loadPlanFromDisk } from "./plan-loader";
import { PlanStamp } from "./plan-stamp";
import { assertNoSymlink, findSymlink } from "./symlink-guard";
import type { PlanTreeCheck } from "./plan-validator";

// The only interface to the files in `.ramifold/` (TechSpec 4.3, REQ-052), plus the check of the project folder
// itself (start step 3), because only `area` may use node:fs (TechSpec 4.1).

export type ProjectFolderCheck =
  | { status: "ok"; canonicalPath: string }
  | { status: "missing" | "not_a_folder" | "not_writable" };

/** Start step 3: `stat`, `access(W_OK | X_OK)`, then `realpath` (TechSpec 2.1). */
export async function inspectProjectFolder(absolutePath: string): Promise<ProjectFolderCheck> {
  let stats;
  try {
    stats = await fsp.stat(absolutePath);
  } catch (error) {
    // ENOTDIR: a part of the path is a file (`notes.txt/plan`), so the folder does not exist either (v0.18, N-16).
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR") return { status: "missing" };
    throw error;
  }
  if (!stats.isDirectory()) return { status: "not_a_folder" };
  try {
    await fsp.access(absolutePath, constants.W_OK | constants.X_OK);
  } catch {
    return { status: "not_writable" };
  }
  return { status: "ok", canonicalPath: await fsp.realpath(absolutePath) };
}

export class AreaStore {
  constructor(
    private readonly paths: AreaPaths,
    private readonly localState: LocalStateFiles = new LocalStateFiles(paths),
  ) {}

  /** Session entry of a chat from `local/sessions.json` (TechSpec 2.8, 3.2); null if missing or invalid. */
  readSessionEntry(chatId: string): Promise<SessionEntry | null> {
    return this.localState.readSession(chatId);
  }

  /** Writes the session entry of a chat atomically; if writing fails, the previous entry stays (TechSpec 2.7). */
  writeSessionEntry(chatId: string, entry: SessionEntry): Promise<void> {
    return this.localState.writeSession(chatId, entry);
  }

  /**
   * Names of the entries in `plans/` that can be plans, sorted: folders and symbolic links (never followed; a link is
   * unreadable by rule 0, TechSpec 2.3) with a plan id as name. Read anew on every listing.
   */
  async listPlanFolders(): Promise<string[]> {
    let entries;
    try {
      entries = await fsp.readdir(this.paths.plans, { withFileTypes: true });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
    return entries
      .filter((entry) => (entry.isDirectory() || entry.isSymbolicLink()) && PLAN_ID.test(entry.name))
      .map((entry) => entry.name)
      .sort();
  }

  /**
   * Raw text of `local/instance.lock`; null if the file does not exist or if `.ramifold/`, `local/` or the lock is a
   * symbolic link, which is never read (start step 4, v0.17 N-12; step 5 then reports the link). Other errors, also
   * of the link check, are passed on.
   */
  async readInstanceLock(): Promise<string | null> {
    if ((await findSymlink(this.paths.root, "local/instance.lock")) !== null) return null;
    try {
      return await fsp.readFile(this.paths.instanceLock, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  /**
   * Creates `local/instance.lock` exclusively (`wx`), writes the content and fsyncs it (start step 7, TechSpec 2.1).
   * Rejects with EEXIST if the file exists; after any other error no lock file stays behind. `local/` as a link
   * rejects with `ELOOP` before anything is written (N-06).
   */
  async createInstanceLock(content: string): Promise<void> {
    const file = this.paths.instanceLock;
    await assertNoSymlink(this.paths.root, "local");
    try {
      await writeAndSync(fsp, file, content, "wx");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") await fsp.unlink(file).catch(() => undefined);
      throw error;
    }
    await syncFolder(fsp, this.paths.local);
  }

  /** Deletes `local/instance.lock`; a missing file is fine. `local/` as a link rejects with `ELOOP` (N-06). */
  async deleteInstanceLock(): Promise<void> {
    await assertNoSymlink(this.paths.root, "local");
    try {
      await fsp.unlink(this.paths.instanceLock);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }

  /**
   * Creates a plan (TechSpec 2.3, Baseline 9): folder `plans/<planId>/nodes/`, the root node, then `plan.json`, each
   * atomically. Until `plan.json` exists the folder counts as an aborted creation and is ignored when listing. Nothing
   * is written if `.ramifold/` or `plans/` is a symbolic link (`ELOOP`, REQ-052, N-06).
   */
  async createPlan(plan: PlanFile, root: NodeFile): Promise<void> {
    await assertNoSymlink(this.paths.root, "plans");
    const nodesDir = this.paths.nodesDir(plan.id);
    await fsp.mkdir(nodesDir, { recursive: true });
    await syncFolder(fsp, this.paths.plans);
    await syncFolder(fsp, this.paths.planDir(plan.id));
    await writeJsonFileAtomic(path.join(nodesDir, `${root.id}.json`), root);
    await writeJsonFileAtomic(this.paths.planJson(plan.id), plan);
  }

  /** Writes a node file `nodes/<nodeId>.json` of a loaded plan atomically (TechSpec 2.4, 2.14, 3.1). */
  async writeNode(planId: string, node: NodeFile): Promise<void> {
    await writeJsonFileAtomic(path.join(this.paths.nodesDir(planId), `${node.id}.json`), node);
  }

  /**
   * Loads a plan completely and checks it (TechSpec 2.3); the file stamp is recorded before reading, so that a change
   * during loading shows up as a deviation (TechSpec 2.12). null if the folder has no `plan.json` (aborted creation).
   */
  async loadPlan(planId: string): Promise<{ check: PlanTreeCheck; stamp: PlanStamp } | null> {
    const stamp = await PlanStamp.capture(this.paths, planId);
    const check = await loadPlanFromDisk(this.paths, planId);
    return check === null ? null : { check, stamp };
  }
}

const PLAN_ID = /^[0-9A-HJKMNP-TV-Z]{26}$/;
