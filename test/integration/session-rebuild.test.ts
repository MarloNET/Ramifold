import { execFile } from "node:child_process";
import fsp from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AREA_GITIGNORE_CONTENT } from "../../src/server/area/area-initializer";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { withoutOutline } from "../helpers/plan-outline";
import { startRamifold, type RunningRamifold } from "../helpers/ramifold-process";
import { createTempProject, type TempProject } from "../helpers/temp-project";

// A chat goes on when Claude Code no longer knows its session (task #118, story #48, REQ-029; TechSpec 2.7, 2.8, 6):
// AC-REQ-029-01 to -03 with `session_unknown_then_ok` and a copy of the project folder (chats included in Git) on a
// second computer without session data, and the chat continuation F-RES-01 to F-RES-04 (DER-48-02). Every computer is
// its own project folder with its own `.ramifold/local/`, Ramifold runs as built process against fake-claude.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9RRP1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9RRA0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9RRA1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9RRA2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9RRA3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9RRA4",
};
/** A step of a scenario file: init, then one short part of the answer. */
const FAST = { actions: [{ type: "init" }, { type: "reply", parts: 1, partMs: 10 }] };

const run = promisify(execFile);
const projects: TempProject[] = [];
const running: RunningRamifold[] = [];
let scratch: string;

beforeEach(async () => {
  scratch = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-rebuild-")));
});

afterEach(async () => {
  await Promise.all(running.splice(0).map((instance) => instance.stop()));
  await Promise.all(projects.splice(0).map((project) => project.cleanup()));
  await fsp.rm(scratch, { recursive: true, force: true });
});

/** A computer: its project folder (a Git repository) and the record folder of its fake-claude. */
type Computer = { project: TempProject; recordDir: string };

/** The laptop: plan with node 2.2, chats included in Git ("plans/*\/chats/" deleted from .gitignore), committed. */
async function laptop(): Promise<Computer> {
  const project = await createTempProject({ git: true });
  projects.push(project);
  await writeSeedArea(project.dir);
  await fsp.writeFile(areaPaths(project.dir).gitignore, AREA_GITIGNORE_CONTENT.replace("plans/*/chats/\n", ""));
  await writeSeedPlan(project.dir, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding-Modell", objective: "Welches Embedding-Modell nutzen wir?" },
    ],
  });
  await commit(project, "plan");
  return computer(project, "laptop");
}

/** The desktop: a clone of the laptop's repository, without `.ramifold/local/` (no session data of Claude Code). */
async function desktop(from: Computer): Promise<Computer> {
  const project = await createTempProject();
  projects.push(project);
  await run("git", ["clone", "--quiet", from.project.dir, project.dir]);
  await project.git("config", "user.email", "test@example.invalid");
  await project.git("config", "user.name", "Ramifold Test");
  await project.git("config", "commit.gpgsign", "false");
  return computer(project, "desktop");
}

/** The data notice is confirmed on the computer (TechSpec 2.11); `local/` is never in Git. */
async function computer(project: TempProject, name: string): Promise<Computer> {
  const paths = areaPaths(project.dir);
  await fsp.mkdir(paths.local, { recursive: true });
  await fsp.writeFile(paths.consentJson, JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
  return { project, recordDir: path.join(scratch, `record-${name}-${crypto.randomUUID()}`) };
}

async function commit(project: TempProject, message: string): Promise<string> {
  await project.git("add", "-A");
  await project.git("commit", "--quiet", "-m", message);
  return (await project.git("rev-parse", "HEAD")).trim();
}

type SseEvent = { name: string; data: Record<string, unknown> };
type Entry = { kind: string; id: string; text: string; status: string; sessionRebuilt?: boolean; derived?: boolean };
type Run = { args: string[]; stdin: string; context: string; resumeId: string | null; forked: boolean };

/** A running Ramifold on a computer with one window (SSE connection). */
type Session = {
  instance: RunningRamifold;
  events: SseEvent[];
  request(method: "GET" | "POST", url: string, body?: unknown): Promise<{ status: number; body: Record<string, unknown> }>;
  close(): Promise<void>;
};

/** Starts Ramifold on the computer; `scenario` is a shipped scenario name or the steps of a scenario file. */
async function start(computer: Computer, scenario: string | unknown[] = []): Promise<Session> {
  let scenarioEnv: Record<string, string>;
  if (typeof scenario === "string") scenarioEnv = { RAMIFOLD_FAKE_SCENARIO: scenario, RAMIFOLD_FAKE_SCENARIO_FILE: "" };
  else {
    const file = path.join(scratch, `scenario-${crypto.randomUUID()}.json`);
    await fsp.writeFile(file, JSON.stringify({ requests: scenario, default: FAST }));
    scenarioEnv = { RAMIFOLD_FAKE_SCENARIO_FILE: file };
  }
  const instance = await startRamifold({ folder: computer.project.dir, env: { RAMIFOLD_FAKE_RECORD_DIR: computer.recordDir, ...scenarioEnv } });
  running.push(instance);
  const { instanceId } = (await (await fetch(`${instance.url}/api/instance`)).json()) as { instanceId: string };
  const events: SseEvent[] = [];
  const { windowId, req } = await new Promise<{ windowId: string; req: http.ClientRequest }>((resolve, reject) => {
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
          if (name === "connected") resolve({ windowId: event.data.windowId as string, req });
        }
      });
    });
    req.on("error", reject);
  });
  const request: Session["request"] = async (method, url, body) => {
    const response = await fetch(`${instance.url}${url}`, {
      method,
      headers: {
        "x-ramifold-instance": instanceId,
        "x-ramifold-window": windowId,
        ...(method === "POST" ? { "content-type": "application/json", "x-ramifold-request-id": crypto.randomUUID() } : {}),
      },
      body: method === "POST" ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, body: (await response.json()) as Record<string, unknown> };
  };
  return {
    instance,
    events,
    request,
    close: async () => {
      req.destroy();
      await instance.stop();
    },
  };
}

const nodeUrl = `/api/plans/${PLAN_ID}/nodes/${ID.n22}`;

async function finished(session: Session, requestId: unknown): Promise<Record<string, unknown>> {
  let found: SseEvent | undefined;
  await vi.waitFor(
    () => {
      found = session.events.find((event) => event.name === "ai_request_finished" && event.data.requestId === requestId);
      expect(found).toBeDefined();
    },
    { timeout: 15_000, interval: 20 },
  );
  return found!.data;
}

/** Sends a chat message in 2.2 and waits for its end; returns the request id. */
async function chat(session: Session, text: string): Promise<string> {
  const sent = await session.request("POST", `${nodeUrl}/chat/messages`, { text });
  expect(sent.status).toBe(202);
  expect(await finished(session, sent.body.requestId)).toMatchObject({ outcome: "complete", saved: true });
  return sent.body.requestId as string;
}

async function entries(session: Session): Promise<Entry[]> {
  return ((await session.request("GET", nodeUrl)).body.chat as { entries: Entry[] }).entries;
}

async function records(computer: Computer): Promise<Run[]> {
  const names = await fsp.readdir(computer.recordDir).catch(() => [] as string[]);
  const runs = names.filter((name) => /^\d+\.json$/.test(name)).sort((a, b) => parseInt(a) - parseInt(b));
  return Promise.all(runs.map(async (name) => JSON.parse(await fsp.readFile(path.join(computer.recordDir, name), "utf8")) as Run));
}

type SessionEntry = { sessionId: string; historyThroughMessageId: string | null; knownThroughMessageId?: string };

async function sessionEntry(computer: Computer): Promise<SessionEntry | null> {
  const text = await fsp.readFile(areaPaths(computer.project.dir).sessionsJson, "utf8").catch(() => null);
  if (text === null) return null;
  const entries = Object.values((JSON.parse(text) as { sessions: Record<string, SessionEntry> }).sessions);
  expect(entries.length).toBeLessThanOrEqual(1);
  return entries[0] ?? null;
}

async function errorLog(computer: Computer): Promise<Array<Record<string, unknown>>> {
  const text = await fsp.readFile(areaPaths(computer.project.dir).errorsLog, "utf8").catch(() => "");
  return text.split("\n").filter(Boolean).map((line) => JSON.parse(line) as Record<string, unknown>);
}

/** The `<message>` elements of `<previous-conversation>` in a context file, as `from:text`. */
function history(context: string): string[] {
  return [...context.matchAll(/<message from="(planner|ai)" at="[^"]*"(?: status="[^"]*")?>([\s\S]*?)<\/message>/g)].map(([, from, text]) => `${from}:${text}`);
}

/** The text of the answers in 2.2 so far, for the expected history. */
const conversation = (list: Entry[]) => list.map((entry) => `${entry.kind === "planner" ? "planner" : "ai"}:${entry.text}`);

/** Node 2.2 with 4 saved messages (2 rounds) on the computer; Ramifold is stopped again. */
async function fourMessages(computer: Computer): Promise<{ entries: Entry[]; entry: SessionEntry }> {
  const session = await start(computer);
  await chat(session, "Welche Embedding-Modelle kommen in Frage?");
  await chat(session, "Welches passt für deutsche Texte?");
  const list = await entries(session);
  await session.close();
  expect(list).toHaveLength(4);
  return { entries: list, entry: (await sessionEntry(computer))! };
}

describe("session lost: rebuilt from the saved chat (REQ-029)", () => {
  it("AC-REQ-029-01/-02, AC-REQ-036-03, DER-48-01: session_unknown_then_ok → one new session with the 4 earlier messages, the answer appears with sessionRebuilt, the context preview retains the history", async () => {
    const pc = await laptop();
    const { entries: before, entry } = await fourMessages(pc);
    // A new record folder: the shipped scenario counts its requests from 1 there.
    pc.recordDir = path.join(scratch, "record-rebuild");

    const session = await start(pc, "session_unknown_then_ok");
    const sent = await session.request("POST", `${nodeUrl}/chat/messages`, { text: "Und für englische Texte?" });
    expect(sent.status).toBe(202);
    expect(await finished(session, sent.body.requestId)).toMatchObject({ outcome: "complete", cause: null, saved: true });

    const runs = await records(pc);
    expect(runs).toHaveLength(2);
    expect(runs[0]).toMatchObject({ resumeId: entry.sessionId, forked: false, stdin: "Und für englische Texte?" });
    expect(runs[1]).toMatchObject({ resumeId: null, forked: false });
    expect(withoutOutline(runs[1]!.stdin)).toBe("Und für englische Texte?");
    expect(history(runs[1]!.context)).toEqual(conversation(before));
    // One request: one start and one end in the window (the live parts `ai_chunk` in between aside).
    const requestEvents = session.events.filter((event) => event.data.requestId === sent.body.requestId && event.name !== "ai_chunk");
    expect(requestEvents.map((event) => event.name)).toEqual([
      "ai_request_started",
      "ai_request_finished",
    ]);

    const after = await entries(session);
    expect(after.slice(0, 4)).toEqual(before);
    expect(after).toHaveLength(6);
    expect(after[4]).toMatchObject({ kind: "planner", id: sent.body.messageId, status: "sent" });
    expect(after[5]).toMatchObject({ kind: "ai", status: "complete", sessionRebuilt: true, derived: false });
    expect(after[5]!.text).not.toBe("");
    expect(after.filter((item) => item.sessionRebuilt)).toHaveLength(1);

    expect(await errorLog(pc)).toEqual([{ at: expect.any(String), kind: "ai_session_rebuilt", planId: PLAN_ID, nodeId: ID.n22, nodeNumber: "2.2" }]);
    expect(session.instance.stderr()).toMatch(new RegExp(`ai_session_rebuilt plan=${PLAN_ID} node=2\\.2/${ID.n22}`));
    const rebuilt = (await sessionEntry(pc))!;
    expect(rebuilt.sessionId).not.toBe(entry.sessionId);
    expect(rebuilt).toMatchObject({ historyThroughMessageId: before[3]!.id, knownThroughMessageId: after[5]!.id });

    // AC-REQ-036-03: after rebuilding, the next context still carries the four messages handed to the new session.
    const preview = await session.request("GET", `${nodeUrl}/context`);
    expect(preview.status).toBe(200);
    expect(preview.body).toMatchObject({ sessionMode: "resume", includesHistory: true });
    expect(preview.body.text).toContain("<previous-conversation>");
    expect(preview.body.text).toContain("</previous-conversation>");
    expect(history(preview.body.text as string)).toEqual(conversation(before));

    // The next message resumes the new session without MSG-008.
    await chat(session, "Danke.");
    expect((await records(pc)).at(-1)).toMatchObject({ resumeId: rebuilt.sessionId });
    expect((await entries(session)).at(-1)).toMatchObject({ sessionRebuilt: false });
    expect(await errorLog(pc)).toHaveLength(1);
  });

  it("AC-REQ-029-03, F-RES-02: project folder with included chats on a second computer without session data → rebuilt there with MSG-008; back on the laptop the chat goes on without --resume and without MSG-008, then resumes the new session", async () => {
    const pc = await laptop();
    const { entries: four } = await fourMessages(pc);
    await commit(pc.project, "four messages");

    // Desktop: a clone without .ramifold/local/, so without sessions.json.
    const other = await desktop(pc);
    expect(await sessionEntry(other)).toBeNull();
    let session = await start(other);
    expect(await entries(session)).toEqual(four);
    await chat(session, "Frage vom Desktop");
    const [desktopRun] = await records(other);
    expect(desktopRun).toMatchObject({ resumeId: null });
    expect(withoutOutline(desktopRun!.stdin)).toBe("Frage vom Desktop");
    expect(history(desktopRun!.context)).toEqual(conversation(four));
    const six = await entries(session);
    expect(six.slice(0, 4)).toEqual(four);
    expect(six[5]).toMatchObject({ kind: "ai", status: "complete", sessionRebuilt: true });
    expect(await errorLog(other)).toEqual([expect.objectContaining({ kind: "ai_session_rebuilt", planId: PLAN_ID, nodeId: ID.n22, nodeNumber: "2.2" })]);
    await session.close();
    await commit(other.project, "chat on the desktop");

    // Laptop: git pull, restart, next message.
    await pc.project.git("pull", "--quiet", "--no-rebase", other.project.dir, "main");
    const laptopEntry = (await sessionEntry(pc))!;
    const recordedBefore = (await records(pc)).length;
    session = await start(pc);
    await chat(session, "Frage am Laptop");
    const [laptopRun] = (await records(pc)).slice(recordedBefore);
    expect(laptopRun).toMatchObject({ resumeId: null, forked: false });
    expect(history(laptopRun!.context)).toEqual(conversation(six));
    const eight = await entries(session);
    expect(eight.at(-1)).toMatchObject({ kind: "ai", sessionRebuilt: false });
    expect(await errorLog(pc)).toEqual([]);
    const fresh = (await sessionEntry(pc))!;
    expect(fresh.sessionId).not.toBe(laptopEntry.sessionId);
    expect(fresh).toMatchObject({ historyThroughMessageId: six[5]!.id, knownThroughMessageId: eight.at(-1)!.id });

    await chat(session, "Noch eine Frage am Laptop");
    expect((await records(pc)).at(-1)).toMatchObject({ resumeId: fresh.sessionId, forked: false });
    expect((await entries(session)).at(-1)).toMatchObject({ sessionRebuilt: false });
  });
});

describe("chat continuation only when the session knows the chat (DER-48-02, TechSpec 2.8, F-RES)", () => {
  it("F-RES-01: restart without a change to the chat → --resume of the session, context file byte-equal with its last run; no MSG-008, no log entry; entry with the new answer", async () => {
    const pc = await laptop();
    const { entry } = await fourMessages(pc);
    const lastRunOfSession = (await records(pc)).at(-1)!;

    const session = await start(pc);
    await chat(session, "Und für englische Texte?");
    const runAfterRestart = (await records(pc)).at(-1)!;
    expect(runAfterRestart).toMatchObject({ resumeId: entry.sessionId, forked: false });
    expect(runAfterRestart.args).not.toContain("--fork-session");
    expect(runAfterRestart.context).toBe(lastRunOfSession.context);
    const after = await entries(session);
    expect(after.at(-1)).toMatchObject({ kind: "ai", sessionRebuilt: false });
    expect(await errorLog(pc)).toEqual([]);
    expect(await sessionEntry(pc)).toMatchObject({ sessionId: entry.sessionId, knownThroughMessageId: after.at(-1)!.id });
  });

  it("F-RES-03: chat reset by git checkout to an older state, restarted → new session without --resume with exactly the 4 messages of the older state; no MSG-008", async () => {
    const pc = await laptop();
    const { entries: four } = await fourMessages(pc);
    const older = await commit(pc.project, "four messages");
    let session = await start(pc);
    await chat(session, "Dritte Frage");
    await session.close();
    await commit(pc.project, "six messages");
    expect((await sessionEntry(pc))!.knownThroughMessageId).not.toBe(four[3]!.id);

    await pc.project.git("checkout", older, "--", ".ramifold/plans");
    session = await start(pc);
    expect(await entries(session)).toEqual(four);
    await chat(session, "Neue dritte Frage");
    const latest = (await records(pc)).at(-1)!;
    expect(latest).toMatchObject({ resumeId: null, forked: false });
    expect(history(latest.context)).toEqual(conversation(four));
    expect((await entries(session)).at(-1)).toMatchObject({ kind: "ai", sessionRebuilt: false });
    expect(await errorLog(pc)).toEqual([]);
  });

  it("F-RES-04: entry without knownThroughMessageId → (a) suggestions without --resume, nothing saved; (b) chat without --resume with all 4 messages, no MSG-008, then an entry with the field; (c) the next chat resumes the session of (b)", async () => {
    const pc = await laptop();
    const { entries: four } = await fourMessages(pc);
    const sessionsJson = areaPaths(pc.project.dir).sessionsJson;
    const file = JSON.parse(await fsp.readFile(sessionsJson, "utf8")) as { sessions: Record<string, SessionEntry> };
    for (const entry of Object.values(file.sessions)) delete entry.knownThroughMessageId;
    await fsp.writeFile(sessionsJson, JSON.stringify(file));
    const withoutField = await fsp.readFile(sessionsJson, "utf8");

    const session = await start(pc);
    // (a)
    const requested = await session.request("POST", `${nodeUrl}/suggestions/request`, {});
    expect(requested.status).toBe(202);
    expect(await finished(session, requested.body.requestId)).toMatchObject({ outcome: "complete" });
    expect((await records(pc)).at(-1)).toMatchObject({ resumeId: null, forked: false });
    expect(await fsp.readFile(sessionsJson, "utf8")).toBe(withoutField);
    // (b)
    await chat(session, "Und für englische Texte?");
    const chatRun = (await records(pc)).at(-1)!;
    expect(chatRun).toMatchObject({ resumeId: null, forked: false });
    expect(history(chatRun.context)).toEqual(conversation(four));
    const after = await entries(session);
    expect(after.at(-1)).toMatchObject({ kind: "ai", sessionRebuilt: false });
    expect(await errorLog(pc)).toEqual([]);
    const entry = (await sessionEntry(pc))!;
    expect(entry.knownThroughMessageId).toBe(after.at(-1)!.id);
    // (c)
    await chat(session, "Danke.");
    expect((await records(pc)).at(-1)).toMatchObject({ resumeId: entry.sessionId, forked: false });
  });
});
