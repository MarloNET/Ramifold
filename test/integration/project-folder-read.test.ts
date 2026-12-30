import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";
import { withoutOutline } from "../helpers/plan-outline";

// The AI may read files in the project folder and its subfolders (task #100, story #37, REQ-023): a chat request
// against the simulated Claude Code with recording shows the project folder as working directory and the read
// tools allowed for it. AC-REQ-023-01 and -02 themselves are proven manually with the real Claude Code (TechSpec 6).

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RYP1";
const ROOT_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RYA0";
const NODE_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RYA1";
const README = "# RAG-Projekt\n\nCodename: BLAUER-FALKE-17\n";
const DOCS_FILE = path.join("docs", "architektur.md");
const DOCS = "# Architektur\n\nVektordatenbank: GRUEN-OTTER-4\n";
const QUESTION = "Welcher Codename steht in unserer README?";

type Run = {
  args: string[];
  cwd: string;
  settings: { permissions: { allow: string[]; deny: string[]; blockReadsOutsideWorkingDirectories: boolean } };
  stdin: string;
};

let projectFolder: string;
let recordDir: string;
let t: TestApp | undefined;

/** The project folder of the manual check: `README.md` with the codename, `docs/` with the vector database. */
beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-project-read-")));
  recordDir = await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-project-read-record-"));
  await fsp.writeFile(path.join(projectFolder, "README.md"), README);
  await fsp.mkdir(path.join(projectFolder, "docs"));
  await fsp.writeFile(path.join(projectFolder, DOCS_FILE), DOCS);
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ROOT_ID, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: NODE_ID, parentId: ROOT_ID, title: "Retrieval", position: "a0" },
    ],
  });
  // Data notice confirmed (TechSpec 2.11), so that the message is sent at once.
  const paths = areaPaths(projectFolder);
  await fsp.mkdir(paths.localTmp, { recursive: true });
  await fsp.writeFile(paths.consentJson, JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
  vi.stubEnv("RAMIFOLD_FAKE_RECORD_DIR", recordDir);
  vi.stubEnv("RAMIFOLD_FAKE_SCENARIO_FILE", "");
  vi.stubEnv("RAMIFOLD_FAKE_SCENARIO", "demo");
});

afterEach(async () => {
  await t?.close();
  t = undefined;
  vi.unstubAllEnvs();
  await fsp.rm(projectFolder, { recursive: true, force: true });
  await fsp.rm(recordDir, { recursive: true, force: true });
});

function headersOf(app: TestApp) {
  const windowId = app.windowHub.open({ write: () => true, on: () => undefined });
  return {
    host: app.host,
    "x-ramifold-instance": TEST_INSTANCE_ID,
    "x-ramifold-window": windowId,
    "content-type": "application/json",
    "x-ramifold-request-id": crypto.randomUUID(),
  };
}

const chatDir = () => path.join(projectFolder, ".ramifold", "plans", PLAN_ID, "chats");

async function records(): Promise<Run[]> {
  const names = await fsp.readdir(recordDir).catch(() => [] as string[]);
  const runs = names.filter((name) => /^\d+\.json$/.test(name)).sort((a, b) => parseInt(a) - parseInt(b));
  return Promise.all(runs.map(async (name) => JSON.parse(await fsp.readFile(path.join(recordDir, name), "utf8")) as Run));
}

/** Value of option `name` in the recorded argument list. */
function optionValue(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
}

describe("reading the project folder (REQ-023)", () => {
  it("a chat request runs Claude Code in the project folder with read rights for it and its subfolders", async () => {
    t = await startTestApp({ projectFolder });

    const sent = await t.app.inject({
      method: "POST",
      url: `/api/plans/${PLAN_ID}/nodes/${NODE_ID}/chat/messages`,
      headers: headersOf(t),
      payload: JSON.stringify({ text: QUESTION }),
    });
    expect(sent.statusCode).toBe(202);
    await vi.waitFor(
      async () => {
        const [chat] = await fsp.readdir(chatDir());
        expect(await fsp.readFile(path.join(chatDir(), chat!), "utf8")).toMatch(/"t":"ai_end"[^\n]*"status":"complete"[^\n]*\n$/);
      },
      { timeout: 15_000, interval: 20 },
    );

    const runs = await records();
    expect(runs).toHaveLength(1);
    const run = runs[0]!;
    expect(withoutOutline(run.stdin)).toBe(QUESTION);

    // Working directory: the project folder itself, so that README.md and docs/ lie inside it.
    expect(run.cwd).toBe(projectFolder);
    expect(await fsp.readFile(path.join(run.cwd, "README.md"), "utf8")).toBe(README);
    expect(await fsp.readFile(path.join(run.cwd, DOCS_FILE), "utf8")).toBe(DOCS);

    // Read rights: the read tools are available and allowed without a question.
    for (const option of ["--tools", "--allowedTools"]) {
      expect(optionValue(run.args, option)?.split(",")).toEqual(expect.arrayContaining(["Read", "Glob", "Grep"]));
    }
    expect(optionValue(run.args, "--permission-mode")).toBe("dontAsk");
    expect(run.settings.permissions.allow).toEqual(expect.arrayContaining(["Read", "Glob", "Grep"]));
    // Reads stay within the working directory, and no rule denies README.md or docs/; only .ramifold/ is denied.
    expect(run.settings.permissions.blockReadsOutsideWorkingDirectories).toBe(true);
    expect(run.settings.permissions.deny.filter((rule) => /^(Read|Glob|Grep)\b/.test(rule))).toEqual(["Read(./.ramifold/**)"]);
    expect(run.args).not.toContain("--add-dir");
  });
});
