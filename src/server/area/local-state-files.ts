import fsp from "node:fs/promises";
import type { AreaPaths } from "./area-paths";
import { writeJsonFileAtomic, type AtomicWriteFs } from "./atomic-write";
import {
  consentFileSchema,
  sessionEntrySchema,
  sessionsFileSchema,
  type ConsentFile,
  type SessionEntry,
} from "./file-schemas";
import { assertNoSymlink } from "./symlink-guard";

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
