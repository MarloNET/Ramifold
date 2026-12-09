import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { appendChatLines, ChatFileWithoutNewlineError, createChatFile } from "../../src/server/area/chat-file";
import type { ChatEventLine, ChatHeaderLine } from "../../src/server/area/file-schemas";
import { checksums } from "../helpers/checksums";

// ChatFile (TechSpec 2.7, 2.14 "Abgerissenes Ende vor dem Anhängen bereinigen", N-06; DER-42-04, DER-42-07).
// REQ-055 a (task #157, TechSpec 5 row REQ-055): the prepared files of the crash proof are cases (1) unparsable fragment
// at the end, (2) valid line without `\n` and (4) no `\n` at all; after appending every line of (1) and (2) is parsable.
// A SIGKILL alone does not tear a single `write` (the kernel completes it), so the crash loop
// (test/nfr/crash-loop.test.ts) is not expected to produce these files; a power loss may.

const CHAT = "01JDQ7Z8M3A6Y2W4X5V7T9R6C0";
const HEADER: ChatHeaderLine = { t: "chat", id: CHAT, nodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R6N0", createdAt: "2026-11-24T09:00:00.000Z" };
const Q1: ChatEventLine = { t: "planner_message", id: "01JDQ7Z8M3A6Y2W4X5V7T9R6Q1", text: "Welche Modelle?", at: "2026-11-24T09:01:00.000Z" };
const Q2: ChatEventLine = { t: "planner_message", id: "01JDQ7Z8M3A6Y2W4X5V7T9R6Q2", text: "Und Lizenzen?", at: "2026-11-24T09:02:00.000Z" };
const line = (value: object) => JSON.stringify(value);

let dir: string;
let file: string;
beforeEach(async () => {
  dir = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-chat-file-")));
  file = path.join(dir, "chats", `${CHAT}.jsonl`);
});
afterEach(() => fsp.rm(dir, { recursive: true, force: true }));

/** Every line of the file is parsable JSON and the file ends with `\n`. */
async function parsedLines(): Promise<unknown[]> {
  const text = await fsp.readFile(file, "utf8");
  expect(text.endsWith("\n")).toBe(true);
  return text.slice(0, -1).split("\n").map((value) => JSON.parse(value) as unknown);
}

async function prepare(content: string): Promise<void> {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  await fsp.writeFile(file, content);
}

describe("createChatFile", () => {
  it("creates chats/ and the file with header and question in one write, each line with its newline", async () => {
    await createChatFile(file, HEADER, [Q1]);
    expect(await fsp.readFile(file, "utf8")).toBe(`${line(HEADER)}\n${line(Q1)}\n`);
    expect(await fsp.readdir(path.dirname(file))).toEqual([`${CHAT}.jsonl`]);
  });
});

describe("appendChatLines", () => {
  it("appends whole lines to a clean file", async () => {
    await createChatFile(file, HEADER, [Q1]);
    await appendChatLines(file, [Q2]);
    expect(await parsedLines()).toEqual([HEADER, Q1, Q2]);
  });

  it("DER-42-04 (1): an unparsable fragment at the end is cut off before appending; every line is parsable", async () => {
    await prepare(`${line(HEADER)}\n${line(Q1)}\n{"t":"ai_text","id":"01JDQ7Z8M3A6Y2`);
    await appendChatLines(file, [Q2]);
    expect(await parsedLines()).toEqual([HEADER, Q1, Q2]);
  });

  it("DER-42-04 (2): a complete valid line without newline stays and gets its newline before appending", async () => {
    await prepare(`${line(HEADER)}\n${line(Q1)}`);
    await appendChatLines(file, [Q2]);
    expect(await parsedLines()).toEqual([HEADER, Q1, Q2]);
  });

  it("DER-42-04 (3): a file with only the valid header without newline gets its newline before appending (N-20)", async () => {
    await prepare(line(HEADER));
    await appendChatLines(file, [Q2]);
    expect(await parsedLines()).toEqual([HEADER, Q2]);
  });

  it("DER-42-04 (4): unparsable content without any newline appends nothing and stays byte for byte (N-20)", async () => {
    await prepare('{"t":"cha');
    const before = await checksums(dir);
    await expect(appendChatLines(file, [Q2])).rejects.toBeInstanceOf(ChatFileWithoutNewlineError);
    expect(await checksums(dir)).toEqual(before);
  });

  it("the check runs on every append: a fragment after an earlier append is cleaned up again", async () => {
    await createChatFile(file, HEADER, [Q1]);
    await fsp.appendFile(file, '{"t":"planner_mess');
    await appendChatLines(file, [Q2]);
    await fsp.appendFile(file, line(Q1));
    await appendChatLines(file, [Q2]);
    expect(await parsedLines()).toEqual([HEADER, Q1, Q2, Q1, Q2]);
  });

  it("DER-42-07: the chat file as a link to a file outside → ELOOP, the target stays byte for byte", async () => {
    const outside = path.join(dir, "outside.jsonl");
    await fsp.writeFile(outside, `${line(HEADER)}\n`);
    await fsp.mkdir(path.dirname(file), { recursive: true });
    await fsp.symlink(outside, file);
    const before = await checksums(dir);
    await expect(appendChatLines(file, [Q2])).rejects.toMatchObject({ code: "ELOOP" });
    expect(await checksums(dir)).toEqual(before);
  });
});
