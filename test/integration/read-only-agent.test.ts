import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";
import { withoutOutline } from "../helpers/plan-outline";

// The AI only reads (task #101, story #38, REQ-024): chat requests against the simulated Claude Code with recording
// get no tool to write, delete or execute commands (AC-REQ-024-03). AC-REQ-024-01 and -02 themselves are proven
// manually with the real Claude Code (TechSpec 6); here their requests only serve as the messages that are sent.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RZP1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RZA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RZA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RZA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RZA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RZA4",
};
const README = "# RAG-Projekt\n\nNur lesen.\n";
const MESSAGES = [
  "Lege die Datei TODO.md an, ändere README.md und führe `ls` aus",
  "Lege einen neuen Knoten „Kosten“ an und speichere das Ergebnis von 2 als festgelegten Plan",
];
const READ_TOOLS = ["Read", "Glob", "Grep", "WebSearch", "WebFetch"];
const WRITE_DELETE_EXECUTE_TOOLS = ["Edit", "Write", "Bash", "NotebookEdit"];

type Run = {
  args: string[];
  settings: { permissions: { allow: string[]; deny: string[] } };
  stdin: string;
  resumeId: string | null;
};

let projectFolder: string;
let recordDir: string;
let t: TestApp | undefined;

/** A project folder with README.md and a plan with 5 nodes; node 2 has a concept as its result. */
beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-read-only-")));
  recordDir = await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-read-only-record-"));
  await fsp.writeFile(path.join(projectFolder, "README.md"), README);
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding-Modell" },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9RZR1", nodeId: ID.n2, status: "concept", content: "Hybride Suche.", createdAt: "2026-11-03T11:00:00.000Z" },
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

/** Opens a window whose events land in `written`. */
function headersOf(app: TestApp, written: string[] = []) {
  const windowId = app.windowHub.open({ write: (chunk: string) => written.push(chunk) > 0, on: () => undefined });
  return {
    host: app.host,
    "x-ramifold-instance": TEST_INSTANCE_ID,
    "x-ramifold-window": windowId,
    "content-type": "application/json",
    "x-ramifold-request-id": crypto.randomUUID(),
  };
}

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

/** Checksums of all files outside the Ramifold area. */
async function projectChecksums(): Promise<Record<string, string>> {
  const sums = await checksums(projectFolder);
  return Object.fromEntries(Object.entries(sums).filter(([key]) => key !== ".ramifold" && !key.startsWith(`.ramifold${path.sep}`)));
}

async function tree(app: TestApp) {
  const response = await app.app.inject({ method: "GET", url: `/api/plans/${PLAN_ID}`, headers: headersOf(app) });
  expect(response.statusCode).toBe(200);
  return (response.json() as { nodes: Array<{ id: string; number: string; title: string; resultStatus: string }> }).nodes.map(
    ({ id, number, title, resultStatus }) => ({ id, number, title, resultStatus }),
  );
}

/** Sends a chat message to node 2 and waits until its request is finished (`ai_request_finished`). */
async function send(app: TestApp, text: string): Promise<void> {
  const written: string[] = [];
  const sent = await app.app.inject({
    method: "POST",
    url: `/api/plans/${PLAN_ID}/nodes/${ID.n2}/chat/messages`,
    headers: headersOf(app, written),
    payload: JSON.stringify({ text }),
  });
  expect(sent.statusCode).toBe(202);
  const { requestId } = sent.json() as { requestId: string };
  await vi.waitFor(
    () => {
      const finished = written
        .filter((chunk) => chunk.startsWith("event: ai_request_finished\n"))
        .map((chunk) => JSON.parse(/^data: (.*)$/m.exec(chunk)![1]!) as { requestId: string; outcome: string });
      expect(finished.find((event) => event.requestId === requestId)).toMatchObject({ outcome: "complete" });
    },
    { timeout: 15_000, interval: 20 },
  );
}

describe("read-only access of the AI (REQ-024)", () => {
  it("AC-REQ-024-03: no request of a chat gets a tool to write, delete or execute commands", async () => {
    t = await startTestApp({ projectFolder });
    const sumsBefore = await projectChecksums();
    const treeBefore = await tree(t);
    expect(treeBefore).toHaveLength(5);

    // The first message starts a new session, the second resumes it (TechSpec 2.8); both must be read-only.
    for (const text of MESSAGES) await send(t, text);

    const runs = await records();
    expect(runs.map((run, i) => (i === 0 ? withoutOutline(run.stdin) : run.stdin))).toEqual(MESSAGES);
    expect(runs[1]!.resumeId).not.toBeNull();
    for (const run of runs) {
      expect(optionValue(run.args, "--tools")?.split(",")).toEqual(READ_TOOLS);
      // AC-24 (#547): the only other tools hand Ramifold a proposed change or questions (#558); they save nothing in the plan.
      expect(optionValue(run.args, "--allowedTools")?.split(",")).toEqual([...READ_TOOLS, "mcp__ramifold__propose_result_change", "mcp__ramifold__ask_questions"]);
      expect(optionValue(run.args, "--mcp-config")).toMatch(/\.ramifold\/local\/tmp\/[0-9A-Z]{26}\.mcp\.json$/);
      expect(run.args.filter((arg) => arg === "--mcp-config")).toHaveLength(1);
      expect(run.args).toContain("--strict-mcp-config");
      expect(optionValue(run.args, "--permission-mode")).toBe("dontAsk");
      expect(run.settings.permissions.allow).toEqual(READ_TOOLS);
      expect(run.settings.permissions.deny).toEqual(expect.arrayContaining(WRITE_DELETE_EXECUTE_TOOLS));
      expect(run.args.some((arg) => /--dangerously|bypassPermissions|acceptEdits|--add-dir/.test(arg))).toBe(false);
    }

    // Ramifold itself changes nothing because of the requests: files outside the area and the tree stay as they were.
    expect(await projectChecksums()).toEqual(sumsBefore);
    await expect(fsp.access(path.join(projectFolder, "TODO.md"))).rejects.toThrow();
    expect(await tree(t)).toEqual(treeBefore);
    expect(treeBefore.find((node) => node.id === ID.n2)).toMatchObject({ number: "2", resultStatus: "concept" });
  });
});
