import fsp from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { TerminalOutput } from "../../src/server/cli/terminal-output";
import type { StartOptions } from "../../src/server/cli/parse-start-args";
import { AreaInitializer, type AreaCheck } from "../../src/server/area/area-initializer";
import { areaPaths } from "../../src/server/area/area-paths";
import { AreaStore } from "../../src/server/area/area-store";
import { systemClock } from "../../src/server/clock";
import type { InstanceLockFile } from "../../src/server/area/file-schemas";
import { InstanceGuard, type HttpListener } from "../../src/server/startup/instance-guard";
import { InstanceLock, type LockReading } from "../../src/server/startup/instance-lock";
import type { ProbeAnswer } from "../../src/server/startup/running-instance-probe";
import { errnoError } from "../helpers/fault-fs";
import { createTempProject, type TempProject } from "../helpers/temp-project";

let project: TempProject;
beforeEach(async () => (project = await createTempProject()));
afterEach(async () => {
  await fsp.chmod(project.dir, 0o755).catch(() => undefined);
  await project.cleanup();
});

type Events = string[];

/** Fake HTTP listener: records calls, answers listen() from a queue of results. */
function fakeHttp(events: Events, results: Array<number | NodeJS.ErrnoException> = []): HttpListener {
  return {
    async listen(port) {
      events.push(`listen ${port}`);
      const result = results.shift() ?? (port === 0 ? 50123 : port);
      if (typeof result !== "number") throw result;
      return result;
    },
    async close() {
      events.push("close");
    },
  };
}

type LockFake = {
  reading?: LockReading | LockReading[];
  /** Results of acquire(): true, false (EEXIST) or an error. */
  acquire?: Array<boolean | Error>;
};

type ProbeFake = {
  alive?: boolean;
  answers?: ProbeAnswer[];
  ramifold?: boolean;
};

const LOCK: InstanceLockFile = {
  pid: 4242,
  port: 6420,
  instanceId: "5b1d2c3e-1111-4222-8333-944455556666",
  projectFolder: "/home/planner/code/rag",
  startedAt: "2026-11-24T09:42:00.000Z",
};
const present = (lock: InstanceLockFile = LOCK): LockReading => ({ state: "present", lock, raw: JSON.stringify(lock) });

const realLock = (projectFolder: string) =>
  new InstanceLock({
    store: new AreaStore(areaPaths(projectFolder)),
    clock: systemClock,
    instanceId: "00000000-0000-4000-8000-000000000000",
    projectFolder,
    pid: process.pid,
  });

function setup(
  options: {
    listenResults?: Array<number | NodeJS.ErrnoException>;
    areaError?: unknown;
    areaCheck?: AreaCheck;
    /** Thrown by checkArea() instead of returning a result. */
    areaCheckError?: unknown;
    /** Real lock reading and area check on disk instead of the fakes; the probe stays a fake that records its calls. */
    realArea?: boolean;
    lock?: LockFake;
    probe?: ProbeFake;
  } = {},
) {
  const out = { stdout: "", stderr: "" };
  const events: Events = [];
  const readings = [options.lock?.reading ?? { state: "missing" }].flat();
  const acquireResults = [...(options.lock?.acquire ?? [])];
  const answers = [...(options.probe?.answers ?? [])];
  const guard = new InstanceGuard({
    terminal: new TerminalOutput({
      stdout: { write: (s: string) => ((out.stdout += s), events.push("stdout"), true) },
      stderr: { write: (s: string) => ((out.stderr += s), events.push("stderr"), true) },
    }),
    openHttp: (projectFolder) => {
      events.push(`openHttp ${projectFolder}`);
      return fakeHttp(events, options.listenResults);
    },
    createAreaInitializer: (projectFolder) => ({
      async checkArea() {
        events.push("checkArea");
        if (options.areaCheckError) throw options.areaCheckError;
        if (options.realArea) return new AreaInitializer(areaPaths(projectFolder), systemClock).checkArea();
        return options.areaCheck ?? { status: "ok" };
      },
      async ensureArea() {
        events.push(`area ${projectFolder}`);
        if (options.areaError) throw options.areaError;
      },
    }),
    createInstanceLock: (projectFolder) => ({
      async read() {
        events.push("readLock");
        if (options.realArea) return realLock(projectFolder).read();
        return readings.length > 1 ? readings.shift()! : readings[0]!;
      },
      async acquire(port, orphan) {
        events.push(`acquire ${port} ${orphan.state}`);
        const result = acquireResults.shift() ?? true;
        if (result instanceof Error) throw result;
        return result;
      },
      async release() {
        events.push("release");
      },
    }),
    probe: {
      isAlive(pid) {
        events.push(`alive ${pid}`);
        return options.probe?.alive ?? true;
      },
      async queryInstanceId(port) {
        events.push(`query ${port}`);
        return answers.shift() ?? { status: "no_answer" };
      },
      async isRamifoldProcess(pid) {
        events.push(`ps ${pid}`);
        return options.probe?.ramifold ?? false;
      },
    },
    createErrorReporter: (projectFolder) => ({
      async recordStartupFailure(cause) {
        events.push(`record ${projectFolder} ${cause}`);
      },
    }),
    onRunning: ({ http, lock }) => {
      events.push(`onRunning ${typeof http.close} ${typeof lock.release}`);
    },
    sleep: async (ms) => events.push(`sleep ${ms}`),
  });
  const start = (o: Partial<StartOptions>) =>
    guard.start({ folderArg: project.dir, portArg: null, simulated: false, cwd: project.dir, ...o });
  return { out, events, start };
}

describe("InstanceGuard – step 2, port", () => {
  it.each(["abc", "-1", "65536", "123456", "", "1.5", " 80"])("rejects %j with TERM-007 and opens nothing", async (port) => {
    const { out, events, start } = setup();
    await expect(start({ portArg: port })).resolves.toEqual({ status: "aborted" });
    expect(out.stderr).toBe(`Cannot start: "${port}" is not a valid port. Use a whole number from 0 to 65535.\n`);
    expect(events).toEqual(["stderr", `record ${project.dir} invalid_port`]);
  });

  it.each([
    ["0", 0],
    ["65535", 65535],
    ["7000", 7000],
  ])("accepts %j", async (port, value) => {
    const { events, start } = setup();
    await expect(start({ portArg: port })).resolves.toMatchObject({ status: "running" });
    expect(events).toContain(`listen ${value}`);
  });

  it("checks the port before the folder", async () => {
    const { out, start } = setup();
    await start({ portArg: "x", folderArg: path.join(project.dir, "missing") });
    expect(out.stderr).toContain('"x" is not a valid port');
    expect(out.stderr).not.toContain("does not exist");
  });
});

describe("InstanceGuard – step 3, project folder", () => {
  it("reports a missing folder with the given path (TERM-002)", async () => {
    const { out, events, start } = setup();
    await expect(start({ folderArg: "missing/rag" })).resolves.toEqual({ status: "aborted" });
    expect(out.stderr).toBe("Cannot start: missing/rag does not exist.\n");
    expect(events).toEqual(["stderr", `record ${path.join(project.dir, "missing/rag")} folder_missing`]);
    expect(await fsp.readdir(project.dir)).toEqual([]);
  });

  it("reports a file as not a folder", async () => {
    await fsp.writeFile(path.join(project.dir, "notes.txt"), "x");
    const { out, start } = setup();
    await start({ folderArg: "notes.txt" });
    expect(out.stderr).toBe("Cannot start: notes.txt is not a folder.\n");
  });

  it.skipIf(process.getuid?.() === 0)("reports a folder without write permission as not writable", async () => {
    await fsp.chmod(project.dir, 0o555);
    const { out, start } = setup();
    await start({});
    expect(out.stderr).toBe(`Cannot start: ${project.dir} is not writable.\n`);
  });

  it("uses the current folder when no folder is given", async () => {
    const { events, start } = setup();
    await start({ folderArg: null });
    expect(events).toContain(`openHttp ${project.dir}`);
  });

  it("resolves the folder against the current folder and uses the canonical path", async () => {
    await fsp.mkdir(path.join(project.dir, "real"));
    await fsp.symlink(path.join(project.dir, "real"), path.join(project.dir, "link"));
    const { out, events, start } = setup();
    await expect(start({ folderArg: "link" })).resolves.toMatchObject({ projectFolder: path.join(project.dir, "real") });
    expect(events).toContain(`openHttp ${path.join(project.dir, "real")}`);
    expect(out.stdout).toContain(`Ramifold is running for ${path.join(project.dir, "real")}\n`);
  });
});

describe("InstanceGuard – step 6, port binding", () => {
  it("binds 6420 without a port", async () => {
    const { events, start } = setup();
    await expect(start({})).resolves.toMatchObject({ status: "running", port: 6420 });
    expect(events.filter((e) => e.startsWith("listen"))).toEqual(["listen 6420"]);
  });

  it("silently falls back to a free port when 6420 is in use", async () => {
    const { out, events, start } = setup({ listenResults: [errnoError("EADDRINUSE")] });
    await expect(start({})).resolves.toMatchObject({ status: "running", port: 50123 });
    expect(events.filter((e) => e.startsWith("listen"))).toEqual(["listen 6420", "listen 0"]);
    expect(out.stderr).toBe("");
  });

  it("stops with TERM-008 when an explicit port is in use and creates no area", async () => {
    const { out, events, start } = setup({ listenResults: [errnoError("EADDRINUSE")] });
    await expect(start({ portArg: "7000" })).resolves.toEqual({ status: "aborted" });
    expect(out.stderr).toContain("Cannot start: port 7000 is already in use.");
    expect(events.some((e) => e.startsWith("area"))).toBe(false);
  });

  it("stops with TERM-013 for any other bind error", async () => {
    const { out, start } = setup({ listenResults: [errnoError("EACCES")] });
    await start({ portArg: "80" });
    expect(out.stderr).toBe(
      "Cannot start: an unexpected error occurred (EACCES). Details are in the error log if Ramifold could write it.\n",
    );
  });
});

describe("InstanceGuard – step 7 and 8", () => {
  it("creates the area after binding the port and then prints TERM-001", async () => {
    const { out, events, start } = setup();
    await start({});
    expect(events).toEqual([
      "readLock",
      "checkArea",
      `openHttp ${project.dir}`,
      "listen 6420",
      `area ${project.dir}`,
      "acquire 6420 missing",
      "onRunning function function",
      "stdout",
      "stdout",
    ]);
    expect(out.stdout).toBe(`Ramifold is running for ${project.dir}\nOpen http://127.0.0.1:6420 in your browser.\n`);
  });

  it("adds TERM-012 in the simulated mode", async () => {
    const { out, start } = setup();
    await start({ simulated: true });
    expect(out.stdout).toBe(
      `Ramifold is running for ${project.dir}\nOpen http://127.0.0.1:6420 in your browser.\n` +
        "Simulated mode: AI answers are simulated and do not come from a real AI.\n",
    );
  });

  it("reports a failed area creation as TERM-002 with the path of .ramifold and closes the server", async () => {
    const { out, events, start } = setup({ areaError: errnoError("EACCES") });
    await expect(start({})).resolves.toEqual({ status: "aborted" });
    expect(out.stderr).toBe(`Cannot start: ${path.join(project.dir, ".ramifold")} is not writable.\n`);
    expect(out.stdout).toBe("");
    expect(events).toContain("close");
  });

  it("reports an error without errno code as TERM-013 with the error class", async () => {
    const { out, start } = setup({ areaError: new RangeError("boom") });
    await start({});
    expect(out.stderr).toBe(
      "Cannot start: an unexpected error occurred (RangeError). Details are in the error log if Ramifold could write it.\n",
    );
    expect(out.stderr).not.toContain("boom");
  });
});

describe("InstanceGuard – step 4, running instance (REQ-070)", () => {
  const TERM_003 = `Ramifold is already running for ${LOCK.projectFolder} at http://127.0.0.1:${LOCK.port}.\n`;
  const TERM_009 =
    `Cannot start: a Ramifold process (PID ${LOCK.pid}) for ${LOCK.projectFolder} is still running but does not respond. ` +
    "End that process, then start Ramifold again.\n";

  it("(a) stops with TERM-003 when the owner lives and answers with the same instance id, before binding (DER-17-01)", async () => {
    const { out, events, start } = setup({
      lock: { reading: present() },
      probe: { answers: [{ status: "answered", instanceId: LOCK.instanceId }] },
    });
    await expect(start({})).resolves.toEqual({ status: "aborted" });
    expect(out).toEqual({ stdout: "", stderr: TERM_003 });
    // The second start is no error case: no log entry (REQ-063, REQ-070).
    expect(events).toEqual(["readLock", `alive ${LOCK.pid}`, `query ${LOCK.port}`, "stderr"]);
  });

  it("(a) also after the owner answers only on the second question 3 s later", async () => {
    const { out, events, start } = setup({
      lock: { reading: present() },
      probe: { answers: [{ status: "no_answer" }, { status: "answered", instanceId: LOCK.instanceId }] },
    });
    await start({});
    expect(out.stderr).toBe(TERM_003);
    expect(events).toContain("sleep 3000");
  });

  it("(b) stops with TERM-009 when a living ramifold-server does not answer, also not after 3 s (DER-17-02)", async () => {
    const { out, events, start } = setup({ lock: { reading: present() }, probe: { ramifold: true } });
    await expect(start({})).resolves.toEqual({ status: "aborted" });
    expect(out).toEqual({ stdout: "", stderr: TERM_009 });
    expect(events).toEqual([
      "readLock",
      `alive ${LOCK.pid}`,
      `query ${LOCK.port}`,
      "sleep 3000",
      `query ${LOCK.port}`,
      `ps ${LOCK.pid}`,
      "stderr",
      `record ${project.dir} instance_hanging`,
    ]);
  });

  it("(b) silently takes over the lock when the silent process is not a Ramifold (DER-17-02)", async () => {
    const { out, events, start } = setup({ lock: { reading: present() }, probe: { ramifold: false } });
    await expect(start({})).resolves.toMatchObject({ status: "running" });
    expect(out.stderr).toBe("");
    expect(events).toContain("acquire 6420 present");
  });

  it("(c) takes over the lock of a dead process without asking the port", async () => {
    const { out, events, start } = setup({ lock: { reading: present() }, probe: { alive: false } });
    await expect(start({})).resolves.toMatchObject({ status: "running" });
    expect(events).not.toContain(`query ${LOCK.port}`);
    expect(events).toContain("acquire 6420 present");
    expect(out.stderr).toBe("");
  });

  it("(c) takes over the lock when the port answers with another instance id", async () => {
    const { events, start } = setup({
      lock: { reading: present() },
      probe: { answers: [{ status: "answered", instanceId: "other" }] },
    });
    await expect(start({})).resolves.toMatchObject({ status: "running" });
    expect(events).not.toContain("sleep 3000");
  });

  it("(c) takes over an unreadable lock", async () => {
    const { events, start } = setup({ lock: { reading: { state: "unreadable", raw: "{" } } });
    await expect(start({})).resolves.toMatchObject({ status: "running" });
    expect(events).toContain("acquire 6420 unreadable");
    expect(events.some((e) => e.startsWith("alive"))).toBe(false);
  });

  it("checks the lock after the folder and before the area", async () => {
    const { events, start } = setup({ areaCheck: { status: "damaged", path: "/x/.ramifold/area.json" } });
    await start({});
    expect(events.slice(0, 2)).toEqual(["readLock", "checkArea"]);
  });
});

describe("InstanceGuard – step 5, area (CC-04)", () => {
  it("stops with TERM-010 and the path of area.json before binding and creating anything (DER-17-03)", async () => {
    const file = path.join(project.dir, ".ramifold", "area.json");
    const { out, events, start } = setup({ areaCheck: { status: "damaged", path: file } });
    await expect(start({})).resolves.toEqual({ status: "aborted" });
    expect(out).toEqual({
      stdout: "",
      stderr: `Cannot start: the Ramifold data is damaged: ${file}. Ramifold changed nothing. Restore the file (for example with Git), then start Ramifold again.\n`,
    });
    expect(events).toEqual(["readLock", "checkArea", "stderr", `record ${project.dir} area_damaged`]);
  });

  it("stops with TERM-011 and the path of .ramifold (DER-17-04)", async () => {
    const area = path.join(project.dir, ".ramifold");
    const { out, events, start } = setup({ areaCheck: { status: "newer_version", path: area } });
    await expect(start({})).resolves.toEqual({ status: "aborted" });
    expect(out.stderr).toBe(
      `Cannot start: the Ramifold data in ${area} was created by a newer Ramifold version. Update Ramifold, then start it again.\n`,
    );
    expect(events).toEqual(["readLock", "checkArea", "stderr", `record ${project.dir} area_newer_version`]);
  });
});

describe("InstanceGuard – step 4 does not read the lock through a symbolic link (DER-70-05, TechSpec v0.17 N-12)", () => {
  let other: TempProject;
  beforeEach(async () => {
    // Another project folder with a running instance: a valid lock whose owner lives and answers.
    other = await createTempProject();
    const otherLock = { ...LOCK, projectFolder: other.dir };
    await new AreaInitializer(areaPaths(other.dir), systemClock).ensureArea();
    await fsp.writeFile(areaPaths(other.dir).instanceLock, `${JSON.stringify(otherLock)}\n`);
    await new AreaInitializer(areaPaths(project.dir), systemClock).ensureArea();
  });
  afterEach(() => other.cleanup());

  const running = { alive: true, answers: [{ status: "answered", instanceId: LOCK.instanceId }] as ProbeAnswer[] };

  it.each([
    [".ramifold/", (dir: string) => areaPaths(dir).root],
    ["local/", (dir: string) => areaPaths(dir).local],
    ["instance.lock", (dir: string) => areaPaths(dir).instanceLock],
  ])("%s as a link: RunningInstanceProbe is not called, step 5 stops with TERM-010 and the path of the link", async (_name, at) => {
    await fsp.rm(at(project.dir), { recursive: true, force: true });
    await fsp.symlink(at(other.dir), at(project.dir));
    const { out, events, start } = setup({ realArea: true, probe: running });
    await expect(start({})).resolves.toEqual({ status: "aborted" });
    expect(events.filter((e) => /^(alive|query|ps) /.test(e))).toEqual([]);
    expect(out).toEqual({
      stdout: "",
      stderr: `Cannot start: the Ramifold data is damaged: ${at(project.dir)}. Ramifold changed nothing. Restore the file (for example with Git), then start Ramifold again.\n`,
    });
  });

  it("counter-check: a regular lock of a running instance in the same folder still gives TERM-003", async () => {
    await fsp.writeFile(areaPaths(project.dir).instanceLock, `${JSON.stringify({ ...LOCK, projectFolder: project.dir })}\n`);
    const { out, events, start } = setup({ realArea: true, probe: running });
    await expect(start({})).resolves.toEqual({ status: "aborted" });
    expect(events.slice(0, 3)).toEqual(["readLock", `alive ${LOCK.pid}`, `query ${LOCK.port}`]);
    expect(out.stderr).toBe(`Ramifold is already running for ${project.dir} at http://127.0.0.1:${LOCK.port}.\n`);
  });
});

describe("InstanceGuard – step 5, file system error while checking the area (DER-70-06, TechSpec v0.17 N-13)", () => {
  it.each(["EACCES", "EIO", "ELOOP"])(
    "reports %s from checkArea as TERM-002 with the path of .ramifold and records folder_not_writable",
    async (code) => {
      const { out, events, start } = setup({ areaCheckError: errnoError(code) });
      await expect(start({})).resolves.toEqual({ status: "aborted" });
      expect(out).toEqual({ stdout: "", stderr: `Cannot start: ${path.join(project.dir, ".ramifold")} is not writable.\n` });
      expect(events).toEqual(["readLock", "checkArea", "stderr", `record ${project.dir} folder_not_writable`]);
    },
  );

  it("a code that is no errno code (ERR_INVALID_ARG_VALUE) from checkArea is TERM-013, not TERM-002 (N-24)", async () => {
    const error = Object.assign(new TypeError("private"), { code: "ERR_INVALID_ARG_VALUE" });
    const { out, events, start } = setup({ areaCheckError: error });
    await expect(start({})).resolves.toEqual({ status: "aborted" });
    expect(out.stderr).toBe(
      "Cannot start: an unexpected error occurred (TypeError). Details are in the error log if Ramifold could write it.\n",
    );
    expect(events).toEqual(["readLock", "checkArea", "stderr", `record ${project.dir} unexpected`]);
  });

  it("reports an error without errno code from checkArea as TERM-013 (unexpected)", async () => {
    const { out, events, start } = setup({ areaCheckError: new RangeError("boom") });
    await expect(start({})).resolves.toEqual({ status: "aborted" });
    expect(out.stderr).toBe(
      "Cannot start: an unexpected error occurred (RangeError). Details are in the error log if Ramifold could write it.\n",
    );
    expect(events).toEqual(["readLock", "checkArea", "stderr", `record ${project.dir} unexpected`]);
  });
});

describe("InstanceGuard – step 7, lock", () => {
  it("hands server and lock to the shutdown before TERM-001 and only when the lock is held", async () => {
    const { events, start } = setup({ lock: { acquire: [errnoError("EACCES")] } });
    await start({});
    expect(events.some((e) => e.startsWith("onRunning"))).toBe(false);
  });

  it("on EEXIST frees the port, repeats step 4 once and stops with TERM-003 if the other start runs", async () => {
    const { out, events, start } = setup({
      lock: { reading: [{ state: "missing" }, present()], acquire: [false] },
      probe: { answers: [{ status: "answered", instanceId: LOCK.instanceId }] },
    });
    await expect(start({})).resolves.toEqual({ status: "aborted" });
    expect(events).toEqual([
      "readLock",
      "checkArea",
      `openHttp ${project.dir}`,
      "listen 6420",
      `area ${project.dir}`,
      "acquire 6420 missing",
      "close",
      "readLock",
      `alive ${LOCK.pid}`,
      `query ${LOCK.port}`,
      "stderr",
    ]);
    expect(out.stderr).toBe(`Ramifold is already running for ${LOCK.projectFolder} at http://127.0.0.1:${LOCK.port}.\n`);
  });

  it("on EEXIST binds again and takes over when the repeated step 4 finds an orphaned lock", async () => {
    const { events, start } = setup({
      lock: { reading: [{ state: "missing" }, present()], acquire: [false, true] },
      probe: { alive: false },
    });
    await expect(start({})).resolves.toMatchObject({ status: "running" });
    expect(events.filter((e) => e.startsWith("acquire"))).toEqual(["acquire 6420 missing", "acquire 6420 present"]);
    expect(events.filter((e) => e === "close")).toHaveLength(1);
  });

  it("stops with TERM-013 (EEXIST) when the lock exists again after the repetition", async () => {
    const { out, events, start } = setup({ lock: { acquire: [false, false] } });
    await expect(start({})).resolves.toEqual({ status: "aborted" });
    expect(out.stderr).toBe(
      "Cannot start: an unexpected error occurred (EEXIST). Details are in the error log if Ramifold could write it.\n",
    );
    expect(events.filter((e) => e === "close")).toHaveLength(2);
  });

  it("reports a failed lock creation as TERM-002 with the path of .ramifold and closes the server", async () => {
    const { out, events, start } = setup({ lock: { acquire: [errnoError("ENOSPC")] } });
    await expect(start({})).resolves.toEqual({ status: "aborted" });
    expect(out.stderr).toBe(`Cannot start: ${path.join(project.dir, ".ramifold")} is not writable.\n`);
    expect(out.stdout).toBe("");
    expect(events).toContain("close");
  });
});

describe("InstanceGuard – error log entry per abort (DER-16-07, TechSpec v0.13 N-05)", () => {
  const records = (events: Events) => events.filter((e) => e.startsWith("record"));

  it("writes the TERM text first and records the entry afterwards", async () => {
    const { events, start } = setup({ listenResults: [errnoError("EADDRINUSE")] });
    await start({ portArg: "7000" });
    expect(events.slice(-3)).toEqual(["stderr", "close", `record ${project.dir} port_in_use`]);
  });

  it("records an invalid port for the folder resolved against the current folder", async () => {
    const { events, start } = setup();
    await start({ portArg: "abc", folderArg: "sub", cwd: project.dir });
    expect(records(events)).toEqual([`record ${path.join(project.dir, "sub")} invalid_port`]);
  });

  it("records not_a_folder for step 3", async () => {
    await fsp.writeFile(path.join(project.dir, "notes.txt"), "x");
    const { events, start } = setup();
    await start({ folderArg: "notes.txt" });
    expect(records(events)).toEqual([`record ${path.join(project.dir, "notes.txt")} not_a_folder`]);
  });

  it.skipIf(process.getuid?.() === 0)("records folder_not_writable for step 3", async () => {
    await fsp.chmod(project.dir, 0o555);
    const { events, start } = setup();
    await start({});
    expect(records(events)).toEqual([`record ${project.dir} folder_not_writable`]);
  });

  it("records folder_not_writable for a failed area or lock creation in step 7, with the canonical folder", async () => {
    await fsp.mkdir(path.join(project.dir, "real"));
    await fsp.symlink(path.join(project.dir, "real"), path.join(project.dir, "link"));
    const area = setup({ areaError: errnoError("EACCES") });
    await area.start({ folderArg: "link" });
    expect(records(area.events)).toEqual([`record ${path.join(project.dir, "real")} folder_not_writable`]);

    const lock = setup({ lock: { acquire: [errnoError("ENOSPC")] } });
    await lock.start({});
    expect(records(lock.events)).toEqual([`record ${project.dir} folder_not_writable`]);
  });

  it.each([
    ["a bind error", { listenResults: [errnoError("EACCES")] }],
    ["an error without errno code", { areaError: new RangeError("boom") }],
    ["a second EEXIST", { lock: { acquire: [false, false] } }],
  ])("records unexpected for TERM-013 after %s", async (_name, options) => {
    const { out, events, start } = setup(options);
    await start({});
    expect(out.stderr).toMatch(/^Cannot start: an unexpected error occurred \(\w+\)\./);
    expect(records(events)).toEqual([`record ${project.dir} unexpected`]);
  });

  it("records nothing for the second start after EEXIST (TERM-003) and nothing for a successful start", async () => {
    const second = setup({
      lock: { reading: [{ state: "missing" }, present()], acquire: [false] },
      probe: { answers: [{ status: "answered", instanceId: LOCK.instanceId }] },
    });
    await second.start({});
    expect(records(second.events)).toEqual([]);

    const ok = setup();
    await ok.start({ simulated: true });
    expect(records(ok.events)).toEqual([]);
  });
});
