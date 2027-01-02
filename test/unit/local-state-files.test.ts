import fsp from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { areaPaths, type AreaPaths } from "../../src/server/area/area-paths";
import { AreaStore } from "../../src/server/area/area-store";
import type { SessionEntry } from "../../src/server/area/file-schemas";
import { LocalStateFiles } from "../../src/server/area/local-state-files";
import { errnoError, faultFs, InjectedFault } from "../helpers/fault-fs";
import { checksums } from "../helpers/checksums";
import { createTempProject, type TempProject } from "../helpers/temp-project";

// sessions.json in .ramifold/local/ (TechSpec 3.2, 2.8).

const CHAT = "01JDZ0000000000000000CHAT1";
const OTHER_CHAT = "01JDZ0000000000000000CHAT2";
const ENTRY: SessionEntry = {
  agent: "claude-code",
  sessionId: "4f1c-session_1",
  contextFingerprint: "a".repeat(64),
  historyThroughMessageId: null,
  knownThroughMessageId: "01JDZ00000000000000000ANS1",
  updatedAt: "2026-11-25T08:00:00.000Z",
};

let project: TempProject;
let paths: AreaPaths;
beforeEach(async () => {
  project = await createTempProject();
  paths = areaPaths(project.dir);
  await fsp.mkdir(paths.local, { recursive: true });
});
afterEach(() => project.cleanup());

const writeRaw = (value: unknown) =>
  fsp.writeFile(paths.sessionsJson, typeof value === "string" ? value : JSON.stringify(value));
const readRaw = async () => fsp.readFile(paths.sessionsJson, "utf8");

describe("LocalStateFiles sessions.json", () => {
  it("reads null while sessions.json does not exist", async () => {
    await expect(new LocalStateFiles(paths).readSession(CHAT)).resolves.toBeNull();
  });

  it("writes the entry to .ramifold/local/sessions.json as indented JSON with a final newline and reads it back", async () => {
    const files = new LocalStateFiles(paths);
    await files.writeSession(CHAT, ENTRY);
    expect(paths.sessionsJson).toBe(`${project.dir}/.ramifold/local/sessions.json`);
    expect(await readRaw()).toBe(`${JSON.stringify({ sessions: { [CHAT]: ENTRY } }, null, 2)}\n`);
    await expect(files.readSession(CHAT)).resolves.toEqual(ENTRY);
    await expect(files.readSession(OTHER_CHAT)).resolves.toBeNull();
  });

  it("replaces only the entry of the chat and keeps other entries unchanged", async () => {
    const other = { ...ENTRY, sessionId: "other", futureField: 1 };
    await writeRaw({ sessions: { [OTHER_CHAT]: other, [CHAT]: { ...ENTRY, sessionId: "old" } } });
    await new LocalStateFiles(paths).writeSession(CHAT, ENTRY);
    expect(JSON.parse(await readRaw())).toEqual({ sessions: { [OTHER_CHAT]: other, [CHAT]: ENTRY } });
  });

  it("reads an entry without knownThroughMessageId (the planner treats it as not matching)", async () => {
    const withoutField: SessionEntry = { ...ENTRY };
    delete withoutField.knownThroughMessageId;
    await writeRaw({ sessions: { [CHAT]: withoutField } });
    const read = await new LocalStateFiles(paths).readSession(CHAT);
    expect(read).toEqual(withoutField);
    expect(read).not.toHaveProperty("knownThroughMessageId");
  });

  it("allows unknown fields in an entry", async () => {
    await writeRaw({ sessions: { [CHAT]: { ...ENTRY, futureField: "x" } } });
    await expect(new LocalStateFiles(paths).readSession(CHAT)).resolves.toMatchObject(ENTRY);
  });

  it.each([
    ["an invalid sessionId", { ...ENTRY, sessionId: "-starts-with-dash" }],
    ["a sessionId with a space", { ...ENTRY, sessionId: "a b" }],
    ["a sessionId longer than 128 characters", { ...ENTRY, sessionId: "a".repeat(129) }],
    ["a missing contextFingerprint", { ...ENTRY, contextFingerprint: undefined }],
    ["a knownThroughMessageId that is no ULID", { ...ENTRY, knownThroughMessageId: "A1" }],
  ])("treats an entry with %s as missing", async (_name, value) => {
    await writeRaw({ sessions: { [CHAT]: value } });
    await expect(new LocalStateFiles(paths).readSession(CHAT)).resolves.toBeNull();
  });

  it.each([
    ["no JSON", "{not json"],
    ["a wrong shape", { sessions: [] }],
  ])("treats an unreadable file (%s) as empty and replaces it on the next write", async (_name, content) => {
    await writeRaw(content);
    const files = new LocalStateFiles(paths);
    await expect(files.readSession(CHAT)).resolves.toBeNull();
    await files.writeSession(CHAT, ENTRY);
    expect(JSON.parse(await readRaw())).toEqual({ sessions: { [CHAT]: ENTRY } });
  });

  it("writes atomically: a failure at any step keeps the previous entry and throws", async () => {
    const previous = { ...ENTRY, sessionId: "previous" };
    await new LocalStateFiles(paths).writeSession(CHAT, previous);
    const before = await readRaw();
    for (const step of [1, 2, 3, 4]) {
      const { fs } = faultFs({ failAtStep: step });
      await expect(new LocalStateFiles(paths, fs).writeSession(CHAT, ENTRY)).rejects.toBeInstanceOf(InjectedFault);
      expect(await readRaw()).toBe(before);
      await expect(new LocalStateFiles(paths).readSession(CHAT)).resolves.toEqual(previous);
    }
    expect((await fsp.readdir(paths.local)).sort()).toEqual(["sessions.json"]);
  });
});

describe("LocalStateFiles.deleteSessions (TechSpec 2.4 \"Löschen\" (3), DER-28-06)", () => {
  it("removes the entries of the given chats and keeps other entries byte-equal in content, also invalid ones", async () => {
    const other = { ...ENTRY, sessionId: "other", futureField: 1 };
    const invalid = { sessionId: "-bad" };
    await writeRaw({ sessions: { [CHAT]: ENTRY, [OTHER_CHAT]: other, "01JDZ0000000000000000CHAT3": invalid } });
    await new LocalStateFiles(paths).deleteSessions([CHAT, "01JDZ0000000000000000CHAT9"]);
    expect(JSON.parse(await readRaw())).toEqual({ sessions: { [OTHER_CHAT]: other, "01JDZ0000000000000000CHAT3": invalid } });
  });

  it("writes nothing without such an entry or without sessions.json", async () => {
    await new LocalStateFiles(paths).deleteSessions([CHAT]);
    await expect(fsp.access(paths.sessionsJson)).rejects.toMatchObject({ code: "ENOENT" });
    await writeRaw({ sessions: { [OTHER_CHAT]: ENTRY } });
    const { fs } = faultFs({ failAtStep: 1 });
    await new LocalStateFiles(paths, fs).deleteSessions([CHAT]);
  });

  it("writes atomically: a failure keeps the previous file and throws", async () => {
    await writeRaw({ sessions: { [CHAT]: ENTRY, [OTHER_CHAT]: ENTRY } });
    const before = await readRaw();
    const { fs } = faultFs({ failAtStep: 1 });
    await expect(new LocalStateFiles(paths, fs).deleteSessions([CHAT])).rejects.toBeInstanceOf(InjectedFault);
    expect(await readRaw()).toBe(before);
  });

  it("AreaStore.deleteSessionEntries removes them through LocalStateFiles", async () => {
    await writeRaw({ sessions: { [CHAT]: ENTRY, [OTHER_CHAT]: ENTRY } });
    await new AreaStore(paths).deleteSessionEntries([CHAT]);
    expect(JSON.parse(await readRaw())).toEqual({ sessions: { [OTHER_CHAT]: ENTRY } });
  });
});

describe("AreaStore session entries", () => {
  it("reads and writes session entries through LocalStateFiles", async () => {
    const store = new AreaStore(paths);
    await store.writeSessionEntry(CHAT, ENTRY);
    await expect(store.readSessionEntry(CHAT)).resolves.toEqual(ENTRY);
  });
});

describe("LocalStateFiles – local/ as a symbolic link (DER-70-04, TechSpec 2.14 N-06)", () => {
  let outside: TempProject;
  beforeEach(async () => {
    outside = await createTempProject();
    await fsp.writeFile(path.join(outside.dir, "sessions.json"), JSON.stringify({ sessions: {} }));
    await fsp.rmdir(paths.local);
  });
  afterEach(() => outside.cleanup());

  it.each([
    ["local/ is a link to a folder outside", () => fsp.symlink(outside.dir, paths.local)],
    ["the area is a link to a folder outside", () => fsp.rmdir(paths.root).then(() => fsp.symlink(outside.dir, paths.root))],
  ])("writeSession rejects like a write error with ELOOP when %s, the target stays byte-equal", async (_name, link) => {
    await link();
    const before = await checksums(outside.dir);
    await expect(new LocalStateFiles(paths).writeSession(CHAT, ENTRY)).rejects.toMatchObject({ code: "ELOOP" });
    expect(await checksums(outside.dir)).toEqual(before);
  });

  it("AreaStore.writeSessionEntry passes the ELOOP write error on", async () => {
    await fsp.symlink(outside.dir, paths.local);
    await expect(new AreaStore(paths).writeSessionEntry(CHAT, ENTRY)).rejects.toMatchObject({ code: "ELOOP" });
  });
});

// consent.json in .ramifold/local/ (TechSpec 3.2, 2.11).

describe("LocalStateFiles consent.json", () => {
  const CONSENT = { confirmedAt: "2026-11-30T08:00:00.000Z", noticeVersion: 1 };
  const readConsentRaw = () => fsp.readFile(paths.consentJson, "utf8");

  it("reads null while consent.json does not exist", async () => {
    await expect(new LocalStateFiles(paths).readConsent()).resolves.toBeNull();
  });

  it("writes the confirmation to .ramifold/local/consent.json as indented JSON with a final newline and reads it back", async () => {
    const files = new LocalStateFiles(paths);
    await files.writeConsent(CONSENT);
    expect(paths.consentJson).toBe(`${project.dir}/.ramifold/local/consent.json`);
    expect(await readConsentRaw()).toBe(`${JSON.stringify(CONSENT, null, 2)}\n`);
    await expect(files.readConsent()).resolves.toEqual(CONSENT);
  });

  it.each([
    ["no JSON", "{not json"],
    ["a missing confirmedAt", JSON.stringify({ noticeVersion: 1 })],
    ["a confirmedAt that is no timestamp", JSON.stringify({ confirmedAt: "yesterday", noticeVersion: 1 })],
    ["a noticeVersion 0", JSON.stringify({ confirmedAt: CONSENT.confirmedAt, noticeVersion: 0 })],
    ["an array", "[]"],
  ])("treats an unreadable file (%s) as missing", async (_name, content) => {
    await fsp.writeFile(paths.consentJson, content);
    await expect(new LocalStateFiles(paths).readConsent()).resolves.toBeNull();
  });

  it("writes atomically: a failure at any step leaves no consent.json and throws", async () => {
    for (const step of [1, 2, 3, 4]) {
      const { fs } = faultFs({ failAtStep: step });
      await expect(new LocalStateFiles(paths, fs).writeConsent(CONSENT)).rejects.toBeInstanceOf(InjectedFault);
      await expect(new LocalStateFiles(paths).readConsent()).resolves.toBeNull();
    }
    expect(await fsp.readdir(paths.local)).toEqual([]);
  });

  it("AreaStore reads and writes the confirmation through LocalStateFiles", async () => {
    const store = new AreaStore(paths);
    await expect(store.readConsent()).resolves.toBeNull();
    await store.writeConsent(CONSENT);
    await expect(store.readConsent()).resolves.toEqual(CONSENT);
  });

  it("writeConsent rejects like a write error with ELOOP when local/ is a link, the target stays byte-equal", async () => {
    const outside = await createTempProject();
    try {
      await fsp.rmdir(paths.local);
      await fsp.symlink(outside.dir, paths.local);
      const before = await checksums(outside.dir);
      await expect(new LocalStateFiles(paths).writeConsent(CONSENT)).rejects.toMatchObject({ code: "ELOOP" });
      expect(await checksums(outside.dir)).toEqual(before);
    } finally {
      await outside.cleanup();
    }
  });
});

describe("LocalStateFiles run files in local/tmp/ (TechSpec 2.6 N-07)", () => {
  const REQUEST = "01JDZ000000000000000REQ001";
  const OTHER_REQUEST = "01JDZ000000000000000REQ002";
  const FILES = [
    { name: `${REQUEST}.settings.json`, content: '{"permissions":{}}' },
    { name: `${REQUEST}.context.md`, content: "# Context" },
  ];
  const tmpEntries = async () => (await fsp.readdir(paths.localTmp)).sort();

  beforeEach(() => fsp.mkdir(paths.localTmp, { recursive: true }));

  it("writes every file with its content to local/tmp/<name>", async () => {
    await new LocalStateFiles(paths).writeRunFiles(REQUEST, FILES);
    expect(await tmpEntries()).toEqual([`${REQUEST}.context.md`, `${REQUEST}.settings.json`]);
    expect(await fsp.readFile(path.join(paths.localTmp, `${REQUEST}.context.md`), "utf8")).toBe("# Context");
    expect(await fsp.readFile(path.join(paths.localTmp, `${REQUEST}.settings.json`), "utf8")).toBe('{"permissions":{}}');
  });

  it("writes only a private file with mode 0600, also when it replaces an earlier one", async () => {
    const files = new LocalStateFiles(paths);
    const mcp = { name: `${REQUEST}.mcp.json`, content: "{}", private: true as const };
    const modeOf = async (name: string) => (await fsp.stat(path.join(paths.localTmp, name))).mode & 0o777;
    await fsp.writeFile(path.join(paths.localTmp, "plain"), "");
    for (let run = 0; run < 2; run += 1) {
      await files.writeRunFiles(REQUEST, [...FILES, mcp]);
      expect(await modeOf(mcp.name)).toBe(0o600);
      expect(await modeOf(FILES[0]!.name)).toBe(await modeOf("plain"));
    }
  });

  it("passes an injected ENOSPC on as the write error and leaves no temp file of the atomic write", async () => {
    const fs = faultFs({ override: { open: () => Promise.reject(errnoError("ENOSPC")) } }).fs;
    await expect(new LocalStateFiles(paths, fs).writeRunFiles(REQUEST, FILES)).rejects.toMatchObject({ code: "ENOSPC" });
    expect(await tmpEntries()).toEqual([]);
  });

  it("rejects with ELOOP when local/tmp is a symbolic link and writes nothing at the target", async () => {
    const outside = await createTempProject();
    try {
      await fsp.rm(paths.localTmp, { recursive: true });
      await fsp.symlink(outside.dir, paths.localTmp);
      await expect(new LocalStateFiles(paths).writeRunFiles(REQUEST, FILES)).rejects.toMatchObject({ code: "ELOOP" });
      expect(await fsp.readdir(outside.dir)).toEqual([]);
    } finally {
      await outside.cleanup();
    }
  });

  it("rejects with ELOOP when local/ is a symbolic link", async () => {
    const outside = await createTempProject();
    try {
      await fsp.rm(paths.local, { recursive: true });
      await fsp.mkdir(path.join(outside.dir, "tmp"));
      await fsp.symlink(outside.dir, paths.local);
      await expect(new LocalStateFiles(paths).writeRunFiles(REQUEST, FILES)).rejects.toMatchObject({ code: "ELOOP" });
      expect(await fsp.readdir(path.join(outside.dir, "tmp"))).toEqual([]);
    } finally {
      await outside.cleanup();
    }
  });

  it.each([
    ["a path upwards", "../x"],
    ["a path with a folder", "a/b"],
    ["a backslash", `${REQUEST}.a\\b`],
    ["dots only", `${REQUEST}..`],
    ["the name of another request", `${OTHER_REQUEST}.context.md`],
    ["the request id without an extension", REQUEST],
    ["upper-case letters in the extension", `${REQUEST}.MD`],
  ])("rejects %s as name and writes no file", async (_label, name) => {
    const files = [FILES[0]!, { name, content: "x" }];
    await expect(new LocalStateFiles(paths).writeRunFiles(REQUEST, files)).rejects.toThrow(/run file name/);
    expect(await tmpEntries()).toEqual([]);
  });

  it("rejects a request id that is no ULID and writes no file", async () => {
    const files = [{ name: "../../x.json", content: "x" }];
    await expect(new LocalStateFiles(paths).writeRunFiles("../..", files)).rejects.toThrow(/request id/);
    expect(await tmpEntries()).toEqual([]);
  });

  it("deleteRunFiles deletes only <requestId>.* and keeps the files of other requests", async () => {
    const files = new LocalStateFiles(paths);
    await files.writeRunFiles(REQUEST, FILES);
    await files.writeRunFiles(OTHER_REQUEST, [{ name: `${OTHER_REQUEST}.context.md`, content: "other" }]);
    await fsp.writeFile(path.join(paths.localTmp, `x${REQUEST}.md`), "not of the request");
    await files.deleteRunFiles(REQUEST);
    expect(await tmpEntries()).toEqual([`${OTHER_REQUEST}.context.md`, `x${REQUEST}.md`]);
  });

  it("deleteRunFiles: a missing file or a missing local/tmp is no error", async () => {
    const files = new LocalStateFiles(paths);
    await expect(files.deleteRunFiles(REQUEST)).resolves.toBeUndefined();
    await fsp.rm(paths.localTmp, { recursive: true });
    await expect(files.deleteRunFiles(REQUEST)).resolves.toBeUndefined();
  });

  it("deleteRunFiles removes no folder and follows no link, and touches nothing when local/tmp is a link", async () => {
    const outside = await createTempProject();
    try {
      await fsp.writeFile(path.join(outside.dir, `${REQUEST}.context.md`), "outside");
      await fsp.mkdir(path.join(paths.localTmp, `${REQUEST}.folder`));
      await new LocalStateFiles(paths).deleteRunFiles(REQUEST);
      expect(await tmpEntries()).toEqual([`${REQUEST}.folder`]);

      await fsp.rm(paths.localTmp, { recursive: true });
      await fsp.symlink(outside.dir, paths.localTmp);
      await new LocalStateFiles(paths).deleteRunFiles(REQUEST);
      expect(await fsp.readdir(outside.dir)).toEqual([`${REQUEST}.context.md`]);
    } finally {
      await outside.cleanup();
    }
  });

  it("clearTempDir deletes all files in local/tmp/ and no error escapes", async () => {
    const files = new LocalStateFiles(paths);
    await files.writeRunFiles(REQUEST, FILES);
    await fsp.writeFile(path.join(paths.localTmp, "leftover.tmp-1a2b3c4d"), "x");
    await files.clearTempDir();
    expect(await tmpEntries()).toEqual([]);
    await fsp.rm(paths.localTmp, { recursive: true });
    await expect(files.clearTempDir()).resolves.toBeUndefined();
  });

  it("AreaStore passes writeRunFiles, deleteRunFiles and clearTempDir on to LocalStateFiles", async () => {
    const store = new AreaStore(paths);
    await store.writeRunFiles(REQUEST, FILES);
    expect(await tmpEntries()).toHaveLength(2);
    await store.deleteRunFiles(REQUEST);
    expect(await tmpEntries()).toEqual([]);
    await store.writeRunFiles(REQUEST, FILES);
    await store.clearTempDir();
    expect(await tmpEntries()).toEqual([]);
  });
});
