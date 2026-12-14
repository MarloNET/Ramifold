import fsp from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { runRamifoldToExit, startRamifold, type RunningRamifold } from "../helpers/ramifold-process";
import { createTempProject, type TempProject } from "../helpers/temp-project";

// REQ-063, the ten provoked cases (task #156; TechSpec 2.14, start cases 2.1 with v0.13 N-05). Ramifold runs as built
// process against fake-claude without network. Every case runs in its own "outside" folder that holds the project
// folder and the home folder of the test user (HOME of the process); both are compared file by file before and after
// the case. Terminal output and error log must not contain any content text (titles, objectives, results, messages,
// output of Claude Code).

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RE01";
const ROOT = "01JDQ7Z8M3A6Y2W4X5V7T9REA0";
const N1 = "01JDQ7Z8M3A6Y2W4X5V7T9REA1";
const N2 = "01JDQ7Z8M3A6Y2W4X5V7T9REA2";

/** Content of the plan and of the requests; none of it may appear in terminal output or error log. */
const CONTENT = {
  planTitle: "Vorhaben Roter Luchs",
  planObjective: "Auftrag Blauer Falke",
  n1Title: "Knoten Gruene Eule",
  n1Objective: "Auftrag Gelber Dachs",
  n2Title: "Knoten Weisser Hase",
  message: "Nachricht Schwarzer Biber",
  result: "Ergebnis Silberner Fuchs",
  changedTitle: "Titel von Hand Brauner Bär",
};
/** Output of the simulated Claude Code (answers and error texts of scenarios.mjs), also content text. */
const AGENT_OUTPUT = [
  "Simulated answer",
  "This answer comes from",
  "point to consider",
  "Simulated draft",
  "Connection error",
  "fetch failed",
  "Invalid API key",
  "/login",
  "No conversation found",
];
const CONTENT_TEXTS = [...Object.values(CONTENT), ...AGENT_OUTPUT];

const isRoot = process.getuid?.() === 0;
const ISO = String.raw`\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z`;
const TERM_001_012 = (folder: string, port: number) =>
  `Ramifold is running for ${folder}\nOpen http://127.0.0.1:${port} in your browser.\n` +
  "Simulated mode: AI answers are simulated and do not come from a real AI.\n";

let outside: TempProject;
let scratch: TempProject;
let projectDir: string;
let homeDir: string;
let session: Session | undefined;
const instances: RunningRamifold[] = [];

beforeEach(async () => {
  outside = await createTempProject();
  scratch = await createTempProject();
  projectDir = path.join(outside.dir, "project");
  homeDir = path.join(outside.dir, "home");
  await fsp.mkdir(projectDir);
  await fsp.mkdir(homeDir);
});

afterEach(async () => {
  session?.closeWindow();
  session = undefined;
  await Promise.all(instances.splice(0).map((instance) => instance.stop()));
  await fsp.chmod(projectDir, 0o755).catch(() => undefined);
  await fsp.chmod(path.join(projectDir, ".ramifold"), 0o755).catch(() => undefined);
  await outside.cleanup();
  await scratch.cleanup();
});

/**
 * Environment of every Ramifold process: HOME is the home folder of the test user inside the compared folder. The
 * record folder of fake-claude (test tool, counts the requests of a scenario) lies in a separate scratch folder.
 */
const env = (extra: Record<string, string> = {}) => ({ HOME: homeDir, RAMIFOLD_FAKE_RECORD_DIR: path.join(scratch.dir, "record"), ...extra });

/** Project folder with a complete area, confirmed data notice and a plan: root with nodes 1 and 2. */
async function seedPlan(): Promise<void> {
  await writeSeedArea(projectDir);
  const paths = areaPaths(projectDir);
  await fsp.mkdir(paths.local, { recursive: true });
  await fsp.writeFile(paths.consentJson, JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
  await writeSeedPlan(projectDir, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ROOT, parentId: null, title: CONTENT.planTitle, objective: CONTENT.planObjective },
      { id: N1, parentId: ROOT, title: CONTENT.n1Title, objective: CONTENT.n1Objective },
      { id: N2, parentId: ROOT, title: CONTENT.n2Title },
    ],
  });
}

const nodeFile = (nodeId: string) => path.join(areaPaths(projectDir).planDir(PLAN_ID), "nodes", `${nodeId}.json`);
const nodeRoute = (nodeId: string) => `/api/plans/${PLAN_ID}/nodes/${nodeId}`;
const lines = (text: string) => text.split("\n").filter(Boolean);

async function errorLogText(): Promise<string> {
  return fsp.readFile(areaPaths(projectDir).errorsLog, "utf8").catch(() => "");
}

async function errorLogEntries(): Promise<Array<Record<string, unknown>>> {
  return lines(await errorLogText()).map((line) => JSON.parse(line) as Record<string, unknown>);
}

/** K3: no content text in stdout, stderr and error log. */
async function expectNoContentText(stdout: string, stderr: string): Promise<void> {
  const log = await errorLogText();
  for (const text of CONTENT_TEXTS) {
    expect(stdout, text).not.toContain(text);
    expect(stderr, text).not.toContain(text);
    expect(log, text).not.toContain(text);
  }
}

/** The snapshot without the Ramifold area of the project folder: everything Ramifold must never touch. */
function outsideArea(sums: Record<string, string>): Record<string, string> {
  const area = path.join("project", ".ramifold");
  return Object.fromEntries(Object.entries(sums).filter(([key]) => key !== area && !key.startsWith(area + path.sep)));
}

type SseEvent = { name: string; data: Record<string, unknown> };
type Session = {
  instance: RunningRamifold;
  request(method: "GET" | "POST" | "DELETE", url: string, body?: unknown): Promise<{ status: number; body: Record<string, unknown> }>;
  finished(requestId: unknown): Promise<Record<string, unknown>>;
  closeWindow(): void;
};

/** Starts Ramifold for the project folder and opens one window (SSE connection). */
async function start(scenario: string | unknown[]): Promise<Session> {
  let scenarioEnv: Record<string, string>;
  if (typeof scenario === "string") scenarioEnv = { RAMIFOLD_FAKE_SCENARIO: scenario };
  else {
    const file = path.join(scratch.dir, "scenario.json");
    await fsp.writeFile(file, JSON.stringify({ requests: scenario, default: FAST }));
    scenarioEnv = { RAMIFOLD_FAKE_SCENARIO_FILE: file };
  }
  const instance = await startRamifold({ folder: projectDir, env: env(scenarioEnv) });
  instances.push(instance);
  const events: SseEvent[] = [];
  const { instanceId, windowId, req } = await new Promise<{ instanceId: string; windowId: string; req: http.ClientRequest }>((resolve, reject) => {
    const req = http.get({ host: "127.0.0.1", port: instance.port, path: "/api/events" }, (res) => {
      let buffer = "";
      res.setEncoding("utf8").on("data", (chunk: string) => {
        buffer += chunk;
        let end;
        while ((end = buffer.indexOf("\n\n")) !== -1) {
          const block = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          const name = /^event: (.*)$/m.exec(block)?.[1];
          const data = /^data: (.*)$/m.exec(block)?.[1];
          if (name === undefined || data === undefined) continue;
          const event = { name, data: JSON.parse(data) as Record<string, unknown> };
          events.push(event);
          if (name === "connected") resolve({ instanceId: event.data.instanceId as string, windowId: event.data.windowId as string, req });
        }
      });
    });
    req.on("error", reject);
  });
  session = {
    instance,
    request: async (method, url, body) => {
      const response = await fetch(`${instance.url}${url}`, {
        method,
        headers: {
          "x-ramifold-instance": instanceId,
          "x-ramifold-window": windowId,
          ...(method === "GET" ? {} : { "content-type": "application/json", "x-ramifold-request-id": crypto.randomUUID() }),
        },
        body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
      });
      return { status: response.status, body: (await response.json()) as Record<string, unknown> };
    },
    finished: async (requestId) => {
      let found: SseEvent | undefined;
      await vi.waitFor(
        () => {
          found = events.find((event) => event.name === "ai_request_finished" && event.data.requestId === requestId);
          expect(found).toBeDefined();
        },
        { timeout: 15_000, interval: 20 },
      );
      return found!.data;
    },
    closeWindow: () => req.destroy(),
  };
  return session;
}

/** A scenario step: init, then one short part of the answer. */
const FAST = { actions: [{ type: "init" }, { type: "reply", parts: 1, partMs: 10 }] };

/** Sends a chat message in the node and waits for the end of the AI request. */
async function chat(client: Session, nodeId: string): Promise<Record<string, unknown>> {
  const sent = await client.request("POST", `${nodeRoute(nodeId)}/chat/messages`, { text: CONTENT.message });
  expect(sent.status).toBe(202);
  return client.finished(sent.body.requestId);
}

/**
 * Runs a case in a running instance and checks the rules for all cases with Ramifold running: the instance is stopped
 * so that the whole run is covered; nothing outside the Ramifold area changed (home folder included); no content text.
 * Returns stdout and stderr of the whole run.
 */
async function runningCase(scenario: string | unknown[], provoke: (client: Session) => Promise<void>) {
  await seedPlan();
  const before = outsideArea(await checksums(outside.dir));
  const client = await start(scenario);
  await provoke(client);
  client.closeWindow();
  await client.instance.stop();
  const stdout = client.instance.stdout();
  const stderr = client.instance.stderr();
  expect(stdout).toBe(TERM_001_012(projectDir, client.instance.port));
  expect(outsideArea(await checksums(outside.dir))).toEqual(before);
  await expectNoContentText(stdout, stderr);
  return { stdout, stderr };
}

/** K1/K2: exactly one `[ramifold]` line on stderr and exactly one entry in the error log, both of `kind`. */
async function expectOneLineAndOneEntry(stderr: string, line: RegExp, entry: Record<string, unknown>): Promise<void> {
  expect(lines(stderr)).toHaveLength(1);
  expect(stderr).toMatch(line);
  expect(await errorLogEntries()).toEqual([{ at: expect.stringMatching(new RegExp(`^${ISO}$`)), ...entry }]);
}

/** K1: 0 lines in the terminal output (stderr empty, stdout only TERM-001 and TERM-012) and 0 error log entries. */
async function expectNoLineAndNoEntry(stderr: string): Promise<void> {
  expect(stderr).toBe("");
  expect(await errorLogText()).toBe("");
}

describe("REQ-063: start cases with a Ramifold area that is not writable (TERM text only, N-05)", () => {
  it.skipIf(isRoot)("REQ-002: a project folder without write permission → exactly the TERM text, 0 new files inside and outside the project folder", async () => {
    await fsp.chmod(projectDir, 0o555);
    const before = await checksums(outside.dir);

    const result = await runRamifoldToExit({ folder: projectDir, env: env() });

    expect(result).toEqual({ code: 1, stdout: "", stderr: `Cannot start: ${projectDir} is not writable.\n` });
    expect(lines(result.stderr)).toHaveLength(1);
    expect(result.stderr).not.toContain("[ramifold]");
    expect(await checksums(outside.dir)).toEqual(before);
    await expectNoContentText(result.stdout, result.stderr);
  });

  it.skipIf(isRoot)("REQ-003: a Ramifold area without write permission (no local/) → exactly the TERM text, 0 new files inside and outside the project folder", async () => {
    await seedPlan();
    const area = path.join(projectDir, ".ramifold");
    await fsp.rm(areaPaths(projectDir).local, { recursive: true });
    await fsp.chmod(area, 0o555);
    const before = await checksums(outside.dir);

    const result = await runRamifoldToExit({ folder: projectDir, env: env() });

    expect(result).toEqual({ code: 1, stdout: "", stderr: `Cannot start: ${area} is not writable.\n` });
    expect(lines(result.stderr)).toHaveLength(1);
    expect(result.stderr).not.toContain("[ramifold]");
    expect(await checksums(outside.dir)).toEqual(before);
    await expectNoContentText(result.stdout, result.stderr);
  });
});

describe("REQ-063: failures in operation → one terminal line and one error log entry", () => {
  it("REQ-004: Claude Code not signed in, a chat message → one line and one entry ai_request_failed not_authenticated", async () => {
    const { stderr } = await runningCase("not_authenticated", async (client) => {
      expect(await chat(client, N1)).toMatchObject({ cause: "not_authenticated" });
    });
    await expectOneLineAndOneEntry(
      stderr,
      new RegExp(`^\\[ramifold\\] ${ISO} ai_request_failed cause=not_authenticated plan=${PLAN_ID} node=1/${N1}( \\S+)?\\n$`),
      { kind: "ai_request_failed", cause: "not_authenticated", planId: PLAN_ID, nodeId: N1, nodeNumber: "1", requestKind: "chat", detail: "exit=1" },
    );
  });

  it("REQ-028: the agent stops after two of five parts with a network error → one line and one entry ai_request_failed network", async () => {
    const { stderr } = await runningCase("network_after_2", async (client) => {
      expect(await chat(client, N1)).toMatchObject({ outcome: "incomplete", cause: "network" });
    });
    await expectOneLineAndOneEntry(
      stderr,
      new RegExp(`^\\[ramifold\\] ${ISO} ai_request_failed cause=network plan=${PLAN_ID} node=1/${N1}( \\S+)?\\n$`),
      { kind: "ai_request_failed", cause: "network", planId: PLAN_ID, nodeId: N1, nodeNumber: "1", requestKind: "chat", detail: "exit=1" },
    );
  });

  it("REQ-029: the agent no longer knows the session → one line and one entry ai_session_rebuilt", async () => {
    const { stderr } = await runningCase([FAST, { actions: [{ type: "session_unknown" }] }], async (client) => {
      expect(await chat(client, N1)).toMatchObject({ outcome: "complete", saved: true });
      expect(await chat(client, N1)).toMatchObject({ outcome: "complete", saved: true });
    });
    await expectOneLineAndOneEntry(
      stderr,
      new RegExp(`^\\[ramifold\\] ${ISO} ai_session_rebuilt plan=${PLAN_ID} node=1/${N1}\\n$`),
      { kind: "ai_session_rebuilt", planId: PLAN_ID, nodeId: N1, nodeNumber: "1" },
    );
  });

  it("REQ-072: a plan file with Git conflict markers, opening the plan → one line and one entry plan_unreadable", async () => {
    const location = path.relative(projectDir, nodeFile(N1));
    const { stderr } = await runningCase("demo", async (client) => {
      const file = nodeFile(N1);
      const node = await fsp.readFile(file, "utf8");
      await fsp.writeFile(file, `<<<<<<< HEAD\n${node}=======\n${node.replace(CONTENT.n1Title, CONTENT.changedTitle)}>>>>>>> other\n`);
      expect((await client.request("GET", "/api/plans")).status).toBe(200);
      const opened = await client.request("GET", `/api/plans/${PLAN_ID}`);
      expect(opened).toMatchObject({ status: 409, body: { error: { code: "plan_unreadable" } } });
    });
    await expectOneLineAndOneEntry(
      stderr,
      new RegExp(`^\\[ramifold\\] ${ISO} plan_unreadable cause=\\w+ plan=${PLAN_ID} ${location.replaceAll(".", "\\.")}\\n$`),
      { kind: "plan_unreadable", cause: expect.any(String), planId: PLAN_ID, detail: location },
    );
  });
});

describe("REQ-063: rejections by rule → no terminal line and no error log entry", () => {
  it("REQ-069: a second AI request while one is running → 409 ai_request_running, 0 lines, 0 entries", async () => {
    const { stderr } = await runningCase("slow_10s", async (client) => {
      const running = await client.request("POST", `${nodeRoute(N1)}/chat/messages`, { text: CONTENT.message });
      expect(running.status).toBe(202);
      const second = await client.request("POST", `${nodeRoute(N2)}/chat/messages`, { text: CONTENT.message });
      expect(second).toMatchObject({ status: 409, body: { error: { code: "ai_request_running" } } });
      // End the running request by the planner (no failure, TechSpec 2.14) so that the case leaves nothing running.
      expect((await client.request("POST", `/api/ai-requests/${running.body.requestId as string}/abort`, {})).status).toBe(200);
      expect(await client.finished(running.body.requestId)).toMatchObject({ cause: "aborted_by_planner" });
    });
    await expectNoLineAndNoEntry(stderr);
  });

  it("REQ-071: saving a result of a node deleted in another window → 404 node_not_found, 0 lines, 0 entries", async () => {
    const { stderr } = await runningCase("demo", async (client) => {
      expect((await client.request("DELETE", nodeRoute(N2), {})).status).toBe(200);
      const saved = await client.request("POST", `${nodeRoute(N2)}/results`, { status: "concept", content: CONTENT.result, basis: "empty", aiDraftId: null });
      expect(saved).toMatchObject({ status: 404, body: { error: { code: "node_not_found" } } });
    });
    await expectNoLineAndNoEntry(stderr);
  });

  it("REQ-074: saving after a change from outside → 409 plan_read_only, 0 lines, 0 entries", async () => {
    const { stderr } = await runningCase("demo", async (client) => {
      expect((await client.request("GET", `/api/plans/${PLAN_ID}`)).status).toBe(200);
      const file = nodeFile(N2);
      const node = JSON.parse(await fsp.readFile(file, "utf8")) as Record<string, unknown>;
      await fsp.writeFile(file, `${JSON.stringify({ ...node, title: CONTENT.changedTitle }, null, 2)}\n`);
      const saved = await client.request("POST", `${nodeRoute(N1)}/results`, { status: "concept", content: CONTENT.result, basis: "empty", aiDraftId: null });
      expect(saved).toMatchObject({ status: 409, body: { error: { code: "plan_read_only" } } });
    });
    await expectNoLineAndNoEntry(stderr);
  });

  it("REQ-070: a second start for the same project folder → exactly one line in its terminal, 0 new or changed files", async () => {
    await seedPlan();
    const first = await startRamifold({ folder: projectDir, env: env() });
    instances.push(first);
    const before = await checksums(outside.dir);

    const second = await runRamifoldToExit({ folder: projectDir, env: env() });

    expect(second).toEqual({ code: 1, stdout: "", stderr: `Ramifold is already running for ${projectDir} at ${first.url}.\n` });
    expect(lines(second.stderr)).toHaveLength(1);
    expect(await checksums(outside.dir)).toEqual(before);
    expect(await errorLogText()).toBe("");
    expect((await fetch(`${first.url}/api/instance`)).status).toBe(200);
    await expectNoContentText(second.stdout + first.stdout(), second.stderr + first.stderr());
  });
});
