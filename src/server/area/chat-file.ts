import { constants } from "node:fs";
import fsp, { type FileHandle } from "node:fs/promises";
import path from "node:path";
import { syncFolder, writeFileAtomic } from "./atomic-write";
import type { ChatEventLine, ChatHeaderLine } from "./file-schemas";
import { APPEND_NO_FOLLOW } from "./symlink-guard";

// Chat file `plans/<planId>/chats/<chatId>.jsonl` (TechSpec 2.7, 2.14, 3.1; REQ-018, REQ-055): the first question
// creates the file with header and question in one atomic write; afterwards lines are only appended. Before every
// append the torn end of an earlier crash is cleaned up (FIND-025), and a symbolic link is never followed (N-06).

export type ChatFileFs = Pick<typeof fsp, "open" | "rename" | "unlink" | "mkdir">;

/**
 * Thrown when the chat file has no `\n` at all and its content is not parsable; only possible from outside, nothing is
 * cut or appended (TechSpec 2.14, N-20).
 */
export class ChatFileWithoutNewlineError extends Error {
  constructor(file: string) {
    super(`The chat file has no complete line: '${file}'`);
    this.name = "ChatFileWithoutNewlineError";
  }
}

/** One JSON line per event, with its final newline (TechSpec 3.1). */
export function chatLines(lines: readonly (ChatHeaderLine | ChatEventLine)[]): string {
  return lines.map((line) => `${JSON.stringify(line)}\n`).join("");
}

/**
 * Creates the chat file with header and first lines atomically (`writeFileAtomic`); a missing folder `chats/` is
 * created first and synced with its parent.
 */
export async function createChatFile(
  file: string,
  header: ChatHeaderLine,
  lines: readonly ChatEventLine[],
  fs: ChatFileFs = fsp,
): Promise<void> {
  const chatsDir = path.dirname(file);
  if ((await fs.mkdir(chatsDir, { recursive: true })) !== undefined) await syncFolder(fs, path.dirname(chatsDir));
  await writeFileAtomic(file, chatLines([header, ...lines]), fs);
}

/**
 * Appends whole lines in one `write` and fsyncs them (TechSpec 2.14). The file is opened with `APPEND_NO_FOLLOW`, so a
 * link rejects with `ELOOP` and its target stays unchanged. Before appending, in the same call, a torn end is cleaned
 * up: last byte `\n` (or empty file) → append; else the piece after the last `\n` is checked like the read rule: a
 * parsable line gets its `\n`, an unparsable fragment is cut off with `ftruncate`; then `fsync`. A file without any
 * `\n` is checked from byte 0 (N-20): a parsable header gets its `\n` like any valid line; unparsable content rejects
 * with `ChatFileWithoutNewlineError` and nothing is cut or written. The check runs on every append.
 */
export async function appendChatLines(file: string, lines: readonly ChatEventLine[], fs: ChatFileFs = fsp): Promise<void> {
  const writer = await fs.open(file, APPEND_NO_FOLLOW);
  try {
    await cleanTornEnd(file, writer, fs);
    await writer.write(chatLines(lines));
    await writer.sync();
  } finally {
    await writer.close();
  }
}

async function cleanTornEnd(file: string, writer: FileHandle, fs: ChatFileFs): Promise<void> {
  const { size } = await writer.stat();
  if (size === 0) return;
  const reader = await fs.open(file, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    if ((await readBytes(reader, size - 1, 1)).toString("latin1") === "\n") return;
    const lastNewline = await findLastNewline(reader, size);
    // Without any `\n` the piece is the whole file from byte 0 (N-20).
    const tail = (await readBytes(reader, lastNewline + 1, size - lastNewline - 1)).toString("utf8");
    if (isParsable(tail)) await writer.write("\n");
    else if (lastNewline === -1) throw new ChatFileWithoutNewlineError(file);
    else await writer.truncate(lastNewline + 1);
    await writer.sync();
  } finally {
    await reader.close();
  }
}

/** Searches backwards in blocks; -1 if the file has no `\n`. */
async function findLastNewline(reader: FileHandle, size: number): Promise<number> {
  const BLOCK = 64 * 1024;
  for (let end = size; end > 0; end -= BLOCK) {
    const start = Math.max(0, end - BLOCK);
    const index = (await readBytes(reader, start, end - start)).lastIndexOf(0x0a);
    if (index !== -1) return start + index;
  }
  return -1;
}

async function readBytes(reader: FileHandle, position: number, length: number): Promise<Buffer> {
  const buffer = Buffer.alloc(length);
  const { bytesRead } = await reader.read(buffer, 0, length, position);
  return buffer.subarray(0, bytesRead);
}

/** Same as the read rule (TechSpec 2.3 rule 3, 3.1): only a last line that is no JSON counts as torn. */
function isParsable(line: string): boolean {
  try {
    JSON.parse(line);
    return true;
  } catch {
    return false;
  }
}
