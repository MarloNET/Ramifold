import { execFile } from "node:child_process";
import fsp from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { afterEach, describe, expect, it } from "vitest";
import { createTempProject, type TempProject } from "../helpers/temp-project";

// Bug #496: after a commit, Git starts its automatic maintenance as a detached background process. It writes
// `.git/objects/maintenance.lock` (and may repack) while a test takes checksums of the project folder, so the
// "folder unchanged" snapshots raced against it (area-only.test.ts on macOS, Git 2.56). Test repositories
// therefore never start automatic maintenance.

const run = promisify(execFile);

let project: TempProject | undefined;
afterEach(() => project?.cleanup());

describe("createTempProject with git", () => {
  it("a commit in the test repository starts no automatic Git maintenance in the background (#496)", async () => {
    project = await createTempProject({ git: true });
    await fsp.writeFile(path.join(project.dir, "README.md"), "# test\n");
    await project.git("add", ".");
    // GIT_TRACE lists every Git command the commit starts, also the detached `maintenance run --auto` / `gc --auto`.
    const { stderr } = await run("git", ["commit", "--quiet", "-m", "Initial commit"], {
      cwd: project.dir,
      env: { ...process.env, GIT_TRACE: "1" },
    });
    expect(stderr).toContain("built-in: git commit");
    expect(stderr).not.toMatch(/maintenance run|gc --auto/);
  });
});
