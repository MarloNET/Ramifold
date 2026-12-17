import { execFile } from "node:child_process";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { SEED_SCENARIOS } from "../../tools/seed/seed-scenarios";

const run = promisify(execFile);

export type TempProject = {
  /** Canonical path of the project folder (realpath, also on macOS /var -> /private/var). */
  dir: string;
  git(...args: string[]): Promise<string>;
  cleanup(): Promise<void>;
};

/**
 * Creates a project folder in the system temp folder, optionally as a Git repository and filled with a seed
 * scenario (`tools/seed/seed-scenarios.ts`); without a scenario it is empty.
 */
export async function createTempProject(options: { git?: boolean; scenario?: keyof typeof SEED_SCENARIOS } = {}): Promise<TempProject> {
  const dir = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-test-")));
  const git = async (...args: string[]) => {
    const { stdout } = await run("git", args, { cwd: dir });
    return stdout;
  };
  if (options.git) {
    await git("init", "--quiet", "--initial-branch=main");
    await git("config", "user.email", "test@example.invalid");
    await git("config", "user.name", "Ramifold Test");
    await git("config", "commit.gpgsign", "false");
    // No automatic maintenance after commits: it runs detached and writes into .git (objects/maintenance.lock,
    // packs) while tests take checksums of the folder (#496). maintenance.auto for Git >= 2.29, gc.auto before.
    await git("config", "maintenance.auto", "false");
    await git("config", "gc.auto", "0");
  }
  if (options.scenario !== undefined) await SEED_SCENARIOS[options.scenario]!(dir);
  // RAMIFOLD_TEST_KEEP_PROJECTS: the folders stay for the scan of the Ramifold areas after the run (test/nfr/no-credentials.sh).
  const keep = !!process.env.RAMIFOLD_TEST_KEEP_PROJECTS;
  return { dir, git, cleanup: async () => (keep ? undefined : fsp.rm(dir, { recursive: true, force: true })) };
}
