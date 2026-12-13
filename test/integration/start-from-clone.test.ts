import { execFile, spawn } from "node:child_process";
import fsp from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { areaPaths } from "../../src/server/area/area-paths";
import { loadPlanFromDisk } from "../../src/server/area/plan-loader";
import { DEFAULT_SEED } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { createTempProject, type TempProject } from "../helpers/temp-project";

// Acceptance start from a fresh clone (TechSpec 6 "Start aus frischem Klon", 4.3 `start.sh`, N-15; task #159):
// `./start.sh` in a real `git clone` of this repository checks Node.js and Git, runs `npm ci` (network only for the
// npm cache) and `npm run build`, creates `./.demo/rag-projekt` once (Git repository, seed `default`, first commit) and
// starts Ramifold on it. The clone contains the committed state of the repository (HEAD).

const run = promisify(execFile);
const ROOT = path.resolve(import.meta.dirname, "../..");
const READY_LINE = /^Open (http:\/\/127\.0\.0\.1:\d+) in your browser\.$/m;
const TERM_012 = "Simulated mode: AI answers are simulated and do not come from a real AI.";

type Started = { url: string; stdout(): string; stop(): Promise<void> };

/** Runs `./start.sh` in `cwd` until TERM-001 names the address; rejects when it ends before. */
function startScript(cwd: string, args: string[], env: Record<string, string>, timeoutMs: number): Promise<Started> {
  const child = spawn(path.join(cwd, "start.sh"), args, {
    cwd,
    env: { ...process.env, npm_config_prefer_offline: "true", ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let stdout = "";
  let stderr = "";
  const exited = new Promise<void>((resolve) => child.once("exit", () => resolve()));
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`start.sh not ready within ${timeoutMs} ms.\nstdout: ${stdout}\nstderr: ${stderr}`));
    }, timeoutMs);
    child.stderr!.setEncoding("utf8").on("data", (chunk: string) => (stderr += chunk));
    child.stdout!.setEncoding("utf8").on("data", (chunk: string) => {
      stdout += chunk;
      const match = READY_LINE.exec(stdout);
      if (!match) return;
      clearTimeout(timer);
      resolve({
        url: match[1]!,
        stdout: () => stdout,
        stop: async () => {
          child.kill("SIGTERM");
          await exited;
        },
      });
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`start.sh ended with code ${code}.\nstdout: ${stdout}\nstderr: ${stderr}`));
    });
  });
}

describe("./start.sh in a fresh clone (TechSpec 6)", () => {
  let base: TempProject;
  let clone: string;
  let demo: string;
  beforeAll(async () => {
    base = await createTempProject();
    clone = path.join(base.dir, "clone");
    demo = path.join(clone, ".demo", "rag-projekt");
    await run("git", ["clone", "--quiet", ROOT, clone]);
  });
  afterAll(() => base.cleanup());

  /** Plan data and Git state of the demo folder; machine-local `.ramifold/local/` is left out. */
  async function demoState(): Promise<Record<string, string>> {
    const sums = Object.fromEntries(Object.entries(await checksums(demo)).filter(([key]) => !key.startsWith(path.join(".ramifold", "local"))));
    const { stdout } = await run("git", ["log", "--format=%H"], { cwd: demo });
    return { ...sums, log: stdout };
  }

  let firstState: Record<string, string>;

  it("first call: builds, creates ./.demo/rag-projekt with seed default and one commit, names the local address", async () => {
    const started = await startScript(clone, [], { PORT: "0", RAMIFOLD_AGENT: "fake" }, 540_000);
    try {
      expect(started.stdout()).toContain(`Ramifold is running for ${demo}\n`);
      // TERM-012 follows TERM-001 (TechSpec 2.1 step 8).
      await expect.poll(() => started.stdout()).toContain(`${TERM_012}\n`);
      expect(await (await fetch(`${started.url}/`)).text()).toContain('<div id="root"></div>');
    } finally {
      await started.stop();
    }
    // The demo plans load without "not readable" (opening in the browser: test/e2e/demo-walkthrough.spec.ts).
    for (const planId of [DEFAULT_SEED.rag.planId, DEFAULT_SEED.monitoring.planId]) {
      expect(await loadPlanFromDisk(areaPaths(demo), planId)).toMatchObject({ readable: true });
    }
    const { stdout: log } = await run("git", ["log", "--format=%s"], { cwd: demo });
    expect(log.trim().split("\n")).toHaveLength(1);
    const { stdout: status } = await run("git", ["status", "--porcelain"], { cwd: demo });
    expect(status).toBe("");
    // The demo folder is never part of the repository of Ramifold.
    const { stdout: repoStatus } = await run("git", ["status", "--porcelain"], { cwd: clone });
    expect(repoStatus).toBe("");
    firstState = await demoState();
  }, 600_000);

  it("second call: creates nothing new and starts on the same demo folder", async () => {
    const started = await startScript(clone, [], { PORT: "0", RAMIFOLD_AGENT: "fake" }, 120_000);
    try {
      expect(started.stdout()).toContain(`Ramifold is running for ${demo}\n`);
    } finally {
      await started.stop();
    }
    expect(await demoState()).toEqual(firstState);
  }, 180_000);

  it("./start.sh <folder> starts for that folder and creates no demo data there", async () => {
    const own = path.join(base.dir, "own");
    await fsp.mkdir(own);
    const started = await startScript(clone, [own], { PORT: "0", RAMIFOLD_AGENT: "fake" }, 120_000);
    try {
      expect(started.stdout()).toContain(`Ramifold is running for ${own}\n`);
      expect(await fsp.readdir(path.join(own, ".ramifold", "plans"))).toEqual([]);
    } finally {
      await started.stop();
    }
  }, 180_000);
});

describe("./start.sh checks Node.js and Git before npm ci (N-15)", () => {
  let bin: TempProject;
  beforeAll(async () => (bin = await createTempProject()));
  afterAll(() => bin.cleanup());

  /** A PATH with only the named tools (links to the real ones) and the given scripts. */
  async function pathWith(tools: string[], scripts: Record<string, string> = {}): Promise<string> {
    const dir = await fsp.mkdtemp(path.join(bin.dir, "bin-"));
    for (const tool of tools) {
      const { stdout } = await run("sh", ["-c", `command -v ${tool}`]);
      await fsp.symlink(stdout.trim(), path.join(dir, tool));
    }
    for (const [name, content] of Object.entries(scripts)) await fsp.writeFile(path.join(dir, name), content, { mode: 0o755 });
    return dir;
  }

  async function expectCheckAbort(pathDir: string, message: RegExp) {
    const result = await run(path.join(ROOT, "start.sh"), [], { env: { PATH: pathDir } }).then(
      ({ stdout, stderr }) => ({ code: 0, stdout, stderr }),
      (error: { code: number; stdout: string; stderr: string }) => error,
    );
    expect(result.code).toBe(1);
    expect(result.stdout).toBe("");
    expect(result.stderr).toMatch(message);
    expect(result.stderr.split("\n")).toHaveLength(2);
  }

  it("without node: one line 'start.sh: …' on stderr, exit code 1", async () => {
    await expectCheckAbort(await pathWith(["bash", "dirname", "git"]), /^start\.sh: .*node.*\n$/i);
  });

  it("with Node.js older than 24: one line 'start.sh: …' on stderr, exit code 1", async () => {
    const oldNode = "#!/bin/sh\nif [ \"$1\" = \"-p\" ]; then echo 22; else echo v22.1.0; fi\n";
    await expectCheckAbort(await pathWith(["bash", "dirname", "git"], { node: oldNode }), /^start\.sh: .*v22\.1\.0.*\n$/);
  });

  it("without git: one line 'start.sh: …' on stderr, exit code 1", async () => {
    await expectCheckAbort(await pathWith(["bash", "dirname", "node"]), /^start\.sh: .*git.*\n$/i);
  });
});
