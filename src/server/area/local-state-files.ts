import fsp from "node:fs/promises";
import path from "node:path";
import type { AreaPaths } from "./area-paths";
import { writeFileAtomic, writeJsonFileAtomic, type AtomicWriteFs } from "./atomic-write";
import {
  consentFileSchema,
  sessionEntrySchema,
  sessionsFileSchema,
  type ConsentFile,
  type SessionEntry,
} from "./file-schemas";
import { assertNoSymlink, findSymlink } from "./symlink-guard";

/**
 * A file of an agent run as the adapter returns it (TechSpec 2.6 N-07); `area` does not import from `agent/`.
 * `private`: readable only for the user (0600).
 */
export type RunFile = { name: string; content: string; private?: true };

const REQUEST_ID = /^[0-9A-HJKMNP-TV-Z]{26}$/;
/** After `<requestId>.`: lower-case letters and digits in dot-separated parts, so never `/`, `\\` or `..`. */
const RUN_FILE_EXTENSION = /^[a-z0-9]+(\.[a-z0-9]+)*$/;

export type LocalStateFs = AtomicWriteFs & Pick<typeof fsp, "readFile">;

/** Machine-local files in `.ramifold/local/`, never versioned (TechSpec 3.2). */
export class LocalStateFiles {
  constructor(
    private readonly paths: AreaPaths,
    private readonly fs: LocalStateFs = fsp,
  ) {}

  /** The confirmation of the data notice (TechSpec 2.11); null if `consent.json` is missing or unreadable. */
  async readConsent(): Promise<ConsentFile | null> {
    try {
      const file = consentFileSchema.safeParse(JSON.parse(await this.fs.readFile(this.paths.consentJson, "utf8")));
      return file.success ? file.data : null;
    } catch {
      return null;
    }
  }

  /**
   * Writes the confirmation atomically; if writing fails, the error is passed on and no new file stays. `local/` as a
   * link rejects with `ELOOP` (N-06).
   */
  async writeConsent(consent: ConsentFile): Promise<void> {
    await assertNoSymlink(this.paths.root, "local");
    await writeJsonFileAtomic(this.paths.consentJson, consent, this.fs);
  }

  /** The session entry of a chat; null if it is missing or invalid (for example an invalid `sessionId`). */
  async readSession(chatId: string): Promise<SessionEntry | null> {
    const sessions = await this.readSessions();
    const entry = sessionEntrySchema.safeParse(Object.hasOwn(sessions, chatId) ? sessions[chatId] : undefined);
    return entry.success ? entry.data : null;
  }

  /**
   * Replaces the session entry of a chat, other entries stay unchanged. Written atomically: if writing fails, the
   * previous file stays and the error is passed on. `local/` as a link rejects with `ELOOP` (N-06).
   */
  async writeSession(chatId: string, entry: SessionEntry): Promise<void> {
    const sessions = await this.readSessions();
    await assertNoSymlink(this.paths.root, "local");
    await writeJsonFileAtomic(this.paths.sessionsJson, { sessions: { ...sessions, [chatId]: entry } }, this.fs);
  }

  /**
   * Removes the session entries of the given chats (TechSpec 2.4 "Löschen" (3), DER-28-06), other entries stay
   * unchanged. Without such an entry nothing is written. Written atomically: if writing fails, the previous file stays
   * and the error is passed on. `local/` as a link rejects with `ELOOP` (N-06).
   */
  async deleteSessions(chatIds: readonly string[]): Promise<void> {
    const sessions = await this.readSessions();
    const rest = Object.fromEntries(Object.entries(sessions).filter(([chatId]) => !chatIds.includes(chatId)));
    if (Object.keys(rest).length === Object.keys(sessions).length) return;
    await assertNoSymlink(this.paths.root, "local");
    await writeJsonFileAtomic(this.paths.sessionsJson, { sessions: rest }, this.fs);
  }

  /**
   * Writes the files of a run to `local/tmp/<name>` (TechSpec 2.6 N-07), each with `writeFileAtomic`; done when all
   * are saved. Checks the request id (ULID) and every name (`<requestId>.<extension>`) before anything is written; a
   * link at `local/` or `local/tmp/` rejects like a write error with `ELOOP` (N-06). A failed write is passed on; files
   * written before stay for `deleteRunFiles`.
   */
  async writeRunFiles(requestId: string, files: readonly RunFile[]): Promise<void> {
    if (!REQUEST_ID.test(requestId)) throw new Error("Invalid request id of the run files; expected a ULID.");
    for (const { name } of files) {
      if (!name.startsWith(`${requestId}.`) || !RUN_FILE_EXTENSION.test(name.slice(requestId.length + 1))) {
        throw new Error("Invalid run file name; expected <requestId>.<extension>.");
      }
    }
    await assertNoSymlink(this.paths.root, "local/tmp");
    for (const file of files) {
      await writeFileAtomic(path.join(this.paths.localTmp, file.name), file.content, this.fs, file.private ? 0o600 : undefined);
    }
  }

  /**
   * Deletes all regular files `local/tmp/<requestId>.*` at the end of a request (TechSpec 2.6); a missing file is no
   * error. Folders are never removed, links never followed; nothing is touched if `local/` or `local/tmp/` is a link.
   */
  async deleteRunFiles(requestId: string): Promise<void> {
    if (!REQUEST_ID.test(requestId)) return;
    await this.deleteTempFiles((name) => name.startsWith(`${requestId}.`));
  }

  /**
   * Deletes the leftovers of earlier runs in `local/tmp/` at the start, only while the lock is held (TechSpec 2.1
   * step 7). Best effort: never throws; what stays is removed by the next start.
   */
  async clearTempDir(): Promise<void> {
    await this.deleteTempFiles(() => true).catch(() => undefined);
  }

  private async deleteTempFiles(matches: (name: string) => boolean): Promise<void> {
    if ((await findSymlink(this.paths.root, "local/tmp")) !== null) return;
    let entries;
    try {
      entries = await fsp.readdir(this.paths.localTmp, { withFileTypes: true });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
      throw error;
    }
    for (const entry of entries) {
      if (!entry.isFile() || !matches(entry.name)) continue;
      await fsp.unlink(path.join(this.paths.localTmp, entry.name)).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== "ENOENT") throw error;
      });
    }
  }

  /** All raw entries; a missing or unreadable file counts as empty and is replaced on the next write. */
  private async readSessions(): Promise<Record<string, unknown>> {
    try {
      const file = sessionsFileSchema.safeParse(JSON.parse(await this.fs.readFile(this.paths.sessionsJson, "utf8")));
      return file.success ? file.data.sessions : {};
    } catch {
      return {};
    }
  }
}
