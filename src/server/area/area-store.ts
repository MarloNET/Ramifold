import { constants } from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import type { AreaPaths } from "./area-paths";
import { syncFolder, writeAndSync, writeFileAtomic, writeJsonFileAtomic } from "./atomic-write";
import { appendChatLines, createChatFile } from "./chat-file";
import { chatHeaderLineSchema, type ChatEventLine, type ChatHeaderLine, type ConsentFile, type NodeFile, type PlanFile, type ResultVersionFile, type SessionEntry } from "./file-schemas";
import { LocalStateFiles, type RunFile } from "./local-state-files";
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

  /** Confirmation of the data notice from `local/consent.json` (TechSpec 2.11, 3.2); null if missing or unreadable. */
  readConsent(): Promise<ConsentFile | null> {
    return this.localState.readConsent();
  }

  /** Writes `local/consent.json` atomically; a failed write is passed on (TechSpec 2.11). */
  writeConsent(consent: ConsentFile): Promise<void> {
    return this.localState.writeConsent(consent);
  }

  /** Session entry of a chat from `local/sessions.json` (TechSpec 2.8, 3.2); null if missing or invalid. */
  readSessionEntry(chatId: string): Promise<SessionEntry | null> {
    return this.localState.readSession(chatId);
  }

  /** Writes the session entry of a chat atomically; if writing fails, the previous entry stays (TechSpec 2.7). */
  writeSessionEntry(chatId: string, entry: SessionEntry): Promise<void> {
    return this.localState.writeSession(chatId, entry);
  }

  /** Removes the session entries of the chats of deleted nodes (TechSpec 2.4 "Löschen" (3)); other entries stay. */
  deleteSessionEntries(chatIds: readonly string[]): Promise<void> {
    return this.localState.deleteSessions(chatIds);
  }

  /** Writes the files of a run to `local/tmp/` before the agent starts (TechSpec 2.6 N-07); a failed write is passed on. */
  writeRunFiles(requestId: string, files: readonly RunFile[]): Promise<void> {
    return this.localState.writeRunFiles(requestId, files);
  }

  /** Deletes `local/tmp/<requestId>.*` at the end of a request; a missing file is no error (TechSpec 2.6). */
  deleteRunFiles(requestId: string): Promise<void> {
    return this.localState.deleteRunFiles(requestId);
  }

  /** Deletes leftovers in `local/tmp/` at the start, after the lock is created (TechSpec 2.1 step 7); never throws. */
  clearTempDir(): Promise<void> {
    return this.localState.clearTempDir();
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
   * Names of the chat files in `chats/` per `nodeId` of their header line (TechSpec 2.4 "Löschen", 2.14: a node can
   * have several chats via Git). Only regular files are read, links never; a file without a valid header is skipped.
   */
  async chatFilesByNode(planId: string): Promise<Map<string, string[]>> {
    const chatsDir = path.join(this.paths.planDir(planId), "chats");
    const byNode = new Map<string, string[]>();
    for (const entry of await readdirOrEmpty(chatsDir)) {
      if (!entry.isFile() || !entry.name.endsWith(".jsonl")) continue;
      const text = await fsp.readFile(path.join(chatsDir, entry.name), "utf8");
      const end = text.indexOf("\n");
      const header = chatHeaderLineSchema.safeParse(parseJsonOrNull(end === -1 ? text : text.slice(0, end)));
      if (header.success) byNode.set(header.data.nodeId, [...(byNode.get(header.data.nodeId) ?? []), entry.name]);
    }
    return byNode;
  }

  /**
   * Creates the chat file `chats/<chatId>.jsonl` of a loaded plan with header and first lines in one atomic write
   * (TechSpec 2.7); the folder `chats/` is created if it is missing.
   */
  async createChat(planId: string, header: ChatHeaderLine, lines: readonly ChatEventLine[]): Promise<void> {
    await createChatFile(this.chatFile(planId, header.id), header, lines);
  }

  /**
   * Appends whole lines to `chats/<chatId>.jsonl` after cleaning up a torn end (TechSpec 2.14, ChatFile); a link
   * rejects with `ELOOP` (N-06).
   */
  async appendChat(planId: string, chatId: string, lines: readonly ChatEventLine[]): Promise<void> {
    await appendChatLines(this.chatFile(planId, chatId), lines);
  }

  /** Deletes `chats/<name>`; a missing file is fine (TechSpec 2.4 "Löschen"). */
  async deleteChatFile(planId: string, name: string): Promise<void> {
    await unlinkIfPresent(path.join(this.paths.planDir(planId), "chats", name));
  }

  /** Names of the entries in `results/<nodeId>/`, empty if the folder does not exist. */
  async resultFiles(planId: string, nodeId: string): Promise<string[]> {
    return (await readdirOrEmpty(path.join(this.paths.planDir(planId), "results", nodeId))).map((entry) => entry.name);
  }

  /** Deletes the folder `results/<nodeId>/` with all versions; a link there is removed, never followed. */
  async deleteResultFolder(planId: string, nodeId: string): Promise<void> {
    await fsp.rm(path.join(this.paths.planDir(planId), "results", nodeId), { recursive: true, force: true });
  }

  /** Deletes `nodes/<nodeId>.json`; a missing file is fine (TechSpec 2.4 "Löschen"). */
  async deleteNodeFile(planId: string, nodeId: string): Promise<void> {
    await unlinkIfPresent(path.join(this.paths.nodesDir(planId), `${nodeId}.json`));
  }

  /** Folder fsync after deleting (TechSpec 2.4, 2.14): `nodes/`, and `chats/` and `results/` if they exist. */
  async syncPlanFolders(planId: string): Promise<void> {
    const planDir = this.paths.planDir(planId);
    for (const folder of ["nodes", "chats", "results"]) {
      try {
        await syncFolder(fsp, path.join(planDir, folder));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }
  }

  /**
   * Writes a new result version `results/<nodeId>/<versionId>.json` of a loaded plan atomically (TechSpec 2.5, 2.14,
   * 3.1); a missing folder of the node is created first and synced with its parents. Versions are only created, never
   * changed.
   */
  async writeResultVersion(planId: string, version: ResultVersionFile): Promise<void> {
    const resultsDir = path.join(this.paths.planDir(planId), "results");
    const nodeDir = path.join(resultsDir, version.nodeId);
    if ((await fsp.mkdir(nodeDir, { recursive: true })) !== undefined) {
      await syncFolder(fsp, this.paths.planDir(planId));
      await syncFolder(fsp, resultsDir);
    }
    await writeJsonFileAtomic(path.join(nodeDir, `${version.id}.json`), version);
  }

  /**
   * Replaces the export `plans/<planId>/PLAN.md` of a loaded plan completely and atomically (TechSpec 2.13: temp file,
   * `rename`); a file changed by hand or a link with this name is replaced, a link target never written. Returns the
   * path relative to the project folder, with `/`.
   */
  async writeExport(planId: string, content: string): Promise<string> {
    await writeFileAtomic(path.join(this.paths.planDir(planId), EXPORT_FILE), content);
    return path.posix.join(".ramifold", "plans", planId, EXPORT_FILE);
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

  private chatFile(planId: string, chatId: string): string {
    return path.join(this.paths.planDir(planId), "chats", `${chatId}.jsonl`);
  }
}

const PLAN_ID = /^[0-9A-HJKMNP-TV-Z]{26}$/;

/** The export of a plan (TechSpec 2.13, 3.1); never read by Ramifold and not part of the stamp (PlanStamp). */
const EXPORT_FILE = "PLAN.md";

async function readdirOrEmpty(dir: string) {
  try {
    return await fsp.readdir(dir, { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function unlinkIfPresent(file: string): Promise<void> {
  try {
    await fsp.unlink(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

function parseJsonOrNull(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
