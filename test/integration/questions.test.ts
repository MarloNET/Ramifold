import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths, type AreaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { errnoError } from "../helpers/fault-fs";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";

// The AI asks the planner a question over MCP (#558): the simulated Claude Code calls the tool in the running server.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9P0P1";
const NODE = "01JDQ7Z8M3A6Y2W4X5V7T9P010";
const AT = "2026-12-30T09:00:00.000Z";
const init = { type: "init" };
const reply = { type: "reply", text: "I need one decision.", parts: 1, partMs: 10 };
const option = (label: string, description: string, recommended = false) => ({ label, description, recommended });
const CAMP = [option("Festes Zeltcamp", "Betten sind vorhanden.", true), option("Eigenes Zelt", "Günstiger.")];
const ask = (question: string, options = CAMP) => ({ type: "ask", questions: [{ question, multiSelect: false, options }] });
const RECORDED = {
  isError: false,
  text: "Recorded. Ramifold shows the questions below your answer. End your answer now. Do not repeat the questions and do not assume answers.",
};

const networkError = { type: "error", message: "Connection error: fetch failed" };

let projectFolder: string;
let paths: AreaPaths;
let recordDir: string;
let t: TestApp;

/** The actions of fake-claude for the runs 1, 2, … of the test; then the plain answer. */
const scenario = (...runs: unknown[][]) =>
  fsp.writeFile(
    path.join(projectFolder, "scenario.json"),
    JSON.stringify({ requests: runs.map((actions) => ({ actions })), default: { actions: [init, reply] } }),
  );

beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-questions-")));
  paths = areaPaths(projectFolder);
  recordDir = path.join(projectFolder, "record");
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, { planId: PLAN_ID, createdAt: AT, nodes: [{ id: NODE, parentId: null, title: "Übernachtung", position: "a0" }] });
  await fsp.mkdir(paths.localTmp, { recursive: true });
  await fsp.writeFile(paths.consentJson, JSON.stringify({ confirmedAt: AT, noticeVersion: 1 }));
  await scenario();
  vi.stubEnv("RAMIFOLD_FAKE_RECORD_DIR", recordDir);
  vi.stubEnv("RAMIFOLD_FAKE_SCENARIO_FILE", path.join(projectFolder, "scenario.json"));
  t = await startTestApp({ projectFolder });
});

afterEach(async () => {
  await t.close();
  vi.unstubAllEnvs();
  await fsp.rm(projectFolder, { recursive: true, force: true });
});

const nodeUrl = `/api/plans/${PLAN_ID}/nodes/${NODE}`;

const openWindow = () => t.windowHub.open({ write: () => true, on: () => undefined });
async function request(method: "GET" | "POST", url: string, body?: unknown, windowId = openWindow()) {
  const headers = {
    host: t.host,
    "x-ramifold-instance": TEST_INSTANCE_ID,
    "x-ramifold-window": windowId,
    ...(method === "GET" ? {} : { "content-type": "application/json", "x-ramifold-request-id": crypto.randomUUID() }),
  };
  const response = await t.app.inject({ method, url, headers, payload: body === undefined ? undefined : JSON.stringify(body) });
  return { status: response.statusCode, body: response.json() as Record<string, unknown> };
}
/** A request that must succeed; the parsed body. */
async function call(method: "GET" | "POST", url: string, body?: unknown): Promise<Record<string, unknown>> {
  const response = await request(method, url, body);
  expect(response.status, `${method} ${url}: ${JSON.stringify(response.body)}`).toBeLessThan(300);
  return response.body;
}
const ended = () => vi.waitFor(() => expect(t.aiRequestCoordinator.running).toBeNull(), { timeout: 15_000, interval: 20 });
async function send(text: string): Promise<void> {
  await call("POST", `${nodeUrl}/chat/messages`, { text });
  await ended();
}

type Run = { args: string[]; stdin: string; context: string; toolResults?: Array<{ isError: boolean; text: string }> };
const record = async (run: number) => JSON.parse(await fsp.readFile(path.join(recordDir, `${run}.json`), "utf8")) as Run;

type Questions = { id: string; state: string; questions: Array<{ question: string }> };
const entries = async () => ((await call("GET", nodeUrl)) as { chat: { entries: Array<Record<string, unknown>> } }).chat.entries;
/** The questions of the latest answer as the web view gets them. */
const latestQuestions = async () => (await entries()).findLast((entry) => entry.kind === "ai")!.questions as Questions | null;
async function chatLines(): Promise<Array<Record<string, unknown>>> {
  const dir = path.join(paths.planDir(PLAN_ID), "chats");
  const [file] = await fsp.readdir(dir);
  return (await fsp.readFile(path.join(dir, file!), "utf8")).trim().split("\n").map((line) => JSON.parse(line) as Record<string, unknown>);
}
const questionLines = async () => (await chatLines()).filter((line) => line.t === "questions");

describe("the tool ask_questions (#558)", () => {
  it("AC-23: after a rejected call the AI can correct it", async () => {
    await scenario([init, reply, ask("Wie?", CAMP.slice(0, 1)), ask("Wie wollt ihr übernachten?")]);
    await send("Plane die Reise");
    const [rejected, recorded] = (await record(1)).toolResults!;
    expect(rejected).toMatchObject({ isError: true, text: expect.stringMatching(/^Rejected: .*options/) });
    expect(recorded).toEqual(RECORDED);
    expect(await latestQuestions()).toEqual({
      id: expect.stringMatching(/^[0-9A-Z]{26}$/),
      state: "open",
      questions: [{ question: "Wie wollt ihr übernachten?", multiSelect: false, options: CAMP }],
    });
  });

  it("AC-12: of two recorded calls only the last one is shown", async () => {
    await scenario([init, ask("Erste?"), ask("Zweite?"), reply]);
    await send("Plane die Reise");
    expect((await record(1)).toolResults).toEqual([RECORDED, RECORDED]);
    expect(await latestQuestions()).toMatchObject({ questions: [{ question: "Zweite?" }] });
    expect(await questionLines()).toHaveLength(1);
  });

  it("the question is saved in the same write as ai_end, also without a text of the answer", async () => {
    await scenario([init, ask("Wie?"), { ...reply, text: "" }]);
    const append = vi.spyOn(t.areaStore, "appendChat");
    await send("Plane die Reise");
    const end = append.mock.calls.map(([, , lines]) => lines).find((lines) => lines.some((line) => line.t === "ai_end"))!;
    expect(end.slice(-2).map((line) => line.t)).toEqual(["questions", "ai_end"]);
    expect((await entries()).at(-1)).toMatchObject({ text: "", status: "complete", questions: { state: "open" } });
  });

  it("AC-11: after Stop there is no question, although the tool was called", async () => {
    await scenario([init, ask("Wie?"), { type: "hang" }]);
    const { requestId } = await call("POST", `${nodeUrl}/chat/messages`, { text: "Plane die Reise" });
    await vi.waitFor(async () => expect((await record(1)).toolResults).toEqual([RECORDED]), { timeout: 15_000, interval: 20 });
    await call("POST", `/api/ai-requests/${String(requestId)}/abort`, {});
    await ended();
    expect((await chatLines()).at(-1)).toMatchObject({ t: "ai_end", status: "aborted" });
    expect(await questionLines()).toEqual([]);
    expect(await latestQuestions()).toBeNull();
  });

  it("AC-11: after an error and with an answer that could not be saved there is no question, also not with the next one", async () => {
    await scenario([init, ask("Wie?"), networkError], [init, ask("Wie?"), reply]);
    await send("Plane die Reise");
    expect((await chatLines()).at(-1)).toMatchObject({ t: "ai_end", status: "incomplete" });
    const write = t.areaStore.appendChat.bind(t.areaStore);
    const append = vi.spyOn(t.areaStore, "appendChat").mockImplementation(async (...args) => {
      if (args[2].some((line) => line.t === "ai_end")) throw errnoError("EIO");
      return write(...args);
    });
    await send("Noch einmal");
    expect((await record(2)).toolResults).toEqual([RECORDED]);
    append.mockRestore();
    await send("Und jetzt?");
    expect(await questionLines()).toEqual([]);
  });

  it.each([
    ["without a call", [init, reply], null],
    ["with a call", [init, ask("Zweite?"), reply], { questions: [{ question: "Zweite?" }] }],
  ])("after session_unknown only a call of the new run counts: %s", async (_label, secondRun, shown) => {
    await scenario([init, reply], [ask("Erste?"), { type: "session_unknown" }], secondRun);
    await send("Hello");
    await send("Plane die Reise");
    expect((await record(2)).toolResults).toEqual([RECORDED]);
    if (shown === null) expect(await latestQuestions()).toBeNull();
    else expect(await latestQuestions()).toMatchObject(shown);
  });

  it("AC-26: a new session gets the question with its options in the history", async () => {
    await scenario([init, reply, ask("Wie wollt ihr übernachten?")], [{ type: "session_unknown" }]);
    await send("Plane die Reise");
    await send("Wie warm wird es nachts?");
    expect((await record(3)).context).toContain(
      [
        "I need one decision.",
        "<questions>",
        "- Wie wollt ihr übernachten?",
        "  - Festes Zeltcamp (recommended): Betten sind vorhanden.",
        "  - Eigenes Zelt: Günstiger.",
        "</questions></message>",
      ].join("\n"),
    );
    expect((await entries())[1]).toMatchObject({ questions: { state: "closed" } });
  });

  it("AC-24: suggestions and summary have the tool, but reject the call and end as usual", async () => {
    const demo = { type: "reply", parts: 1, partMs: 10 };
    const run = [init, ask("Wie wollt ihr übernachten?"), demo];
    await scenario([init, reply], run, run);
    // Before the chat request: its event comes only after `ended`.
    const finished = vi.spyOn(t.windowHub, "aiRequestFinished");
    await send("Hello");
    await call("POST", `${nodeUrl}/suggestions/request`, {});
    await ended();
    await call("POST", `${nodeUrl}/summary/request`, { replaceConfirmed: true });
    await ended();
    await vi.waitFor(() => expect(finished).toHaveBeenCalledTimes(3));
    for (const [event] of finished.mock.calls) expect(event).toMatchObject({ outcome: "complete" });
    for (const number of [2, 3]) {
      expect((await record(number)).toolResults).toEqual([{ isError: true, text: expect.stringContaining("The questions were not recorded.") }]);
    }
    expect(await questionLines()).toEqual([]);
  });
});

describe("POST …/chat/answers (#558)", () => {
  const TEXT = "Wie wollt ihr übernachten?\n  → Festes Zeltcamp";
  const UNKNOWN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9P0ZZ";
  const answersUrl = `${nodeUrl}/chat/answers`;
  const answer = (questionsId: string, answers: unknown = [{ selected: [0], own: null }], windowId?: string) =>
    request("POST", answersUrl, { questionsId, answers }, windowId);
  const error = (status: number, code: string, details?: unknown) => ({ status, body: { error: details === undefined ? { code } : { code, details } } });
  const notOpen = error(409, "questions_not_open");
  const messageLines = async () => (await chatLines()).filter((line) => line.t === "planner_message");
  /** The AI asks a question; its id. The runs after it get `next`. */
  async function asked(next: unknown[][] = [], question = "Wie wollt ihr übernachten?", options = CAMP): Promise<string> {
    await scenario([init, reply, ask(question, options)], ...next);
    await send("Plane die Reise");
    return (await latestQuestions())!.id;
  }
  async function restart(agent?: { command: string[] }): Promise<void> {
    await t.close();
    t = await startTestApp({ projectFolder, agent });
  }
  /** The answer is refused with exactly this body, saves nothing and leaves the question open. */
  async function refused(action: () => ReturnType<typeof request>, expected: unknown, state = "open"): Promise<void> {
    const before = await chatLines();
    expect(await action()).toEqual(expected);
    expect(await chatLines()).toEqual(before);
    expect((await entries()).find((entry) => entry.questions)).toMatchObject({ questions: { state } });
  }

  it.each([false, true])("AC-08, AC-10: saves one message with the answer and starts the AI request; after a restart: %s", async (restarted) => {
    const id = await asked();
    if (restarted) await restart();
    const { status, body } = await answer(id);
    expect(status).toBe(202);
    expect(body).toEqual({ requestId: expect.any(String), messageId: expect.any(String) });
    await ended();
    expect((await messageLines()).slice(1)).toEqual([{ t: "planner_message", id: body.messageId, text: TEXT, answersTo: id, at: expect.any(String) }]);
    expect((await record(2)).stdin).toBe(TEXT);
    const states = [{ kind: "planner" }, { questions: { id, state: "answered" } }, { text: TEXT, answersTo: id }, { text: reply.text, questions: null }];
    expect(await entries()).toMatchObject(states);
    await restart();
    expect(await entries()).toMatchObject(states);
  });

  it("AC-25: wrong answers are 422, a wrong form is 400; nothing is saved", async () => {
    const id = await asked();
    const invalid = error(422, "validation_failed", { fields: [{ field: "answers", rule: "required" }] });
    const chosen = (...selected: number[]) => ({ selected, own: null });
    const wrong = [chosen(2), chosen(-1), chosen(0, 1), chosen(), { selected: [0], own: "Im Auto" }, { selected: [], own: " \n\t" }];
    for (const answers of [[], [chosen(0), chosen(0)], ...wrong.map((entry) => [entry])]) {
      await refused(() => answer(id, answers), invalid);
    }
    for (const body of [{}, { questionsId: id }, { questionsId: "x", answers: [] }, { questionsId: id, answers: [{ selected: ["0"], own: null }] }, { questionsId: id, answers: [{ selected: [0] }] }, { questionsId: id, answers: [{ selected: [0], own: null, note: "x" }] }]) {
      expect(await request("POST", answersUrl, body)).toMatchObject({ status: 400, body: { error: { code: "bad_request" } } });
    }
    expect(await messageLines()).toHaveLength(1);
  });

  it("AC-03, AC-25: four questions need four answers, which are one message in the order of the questions", async () => {
    const texts = ["Wie wollt ihr übernachten?", "Wer kocht?", "Wann?", "Wie lange?"];
    const questions = texts.map((question) => ({ question, multiSelect: false, options: CAMP }));
    await scenario([init, reply, { type: "ask", questions }]);
    await send("Plane die Reise");
    const { id, questions: shown } = (await latestQuestions())!;
    expect(shown).toEqual(questions);
    const answers = [0, 1, 1, 0].map((selected) => ({ selected: [selected], own: null }));
    for (const wrong of [answers.slice(1), [...answers, answers[0]]]) {
      await refused(() => answer(id, wrong), error(422, "validation_failed", { fields: [{ field: "answers", rule: "required" }] }));
    }
    expect((await answer(id, answers)).status).toBe(202);
    await ended();
    const text = texts.map((question, index) => `${question}\n  → ${CAMP[[0, 1, 1, 0][index]!]!.label}`).join("\n");
    expect((await messageLines()).slice(1)).toMatchObject([{ text, answersTo: id }]);
    expect((await record(2)).stdin).toBe(text);
  });

  it("AC-25: with every question skipped nothing is sent; one answer and three skipped questions are one message (#561)", async () => {
    const texts = ["Wie wollt ihr übernachten?", "Wer kocht?", "Wann?", "Wie lange?"];
    await scenario([init, reply, { type: "ask", questions: texts.map((question) => ({ question, multiSelect: false, options: CAMP })) }]);
    await send("Plane die Reise");
    const { id } = (await latestQuestions())!;
    await refused(() => answer(id, [null, null, null, null]), error(422, "validation_failed", { fields: [{ field: "answers", rule: "required" }] }));
    expect((await answer(id, [null, { selected: [1], own: null }, null, null])).status).toBe(202);
    await ended();
    const text = texts.map((question, index) => `${question}\n  → ${index === 1 ? CAMP[1]!.label : "Skipped"}`).join("\n");
    expect((await messageLines()).slice(1)).toMatchObject([{ text, answersTo: id }]);
    // The second AI request at all: the refused answers started none.
    expect((await record(2)).stdin).toBe(text);
  });

  it("AC-04 (#562): several options and an own answer to a question with multiSelect are one message", async () => {
    const options = [option("Schlafsack", "Warm.", true), option("Zelt", "Trocken.", true), option("Kocher", "Satt.")];
    await scenario([init, reply, { type: "ask", questions: [{ question: "Was nehmt ihr mit?", multiSelect: true, options }] }]);
    await send("Plane die Reise");
    const { id, questions } = (await latestQuestions())!;
    expect(questions).toEqual([{ question: "Was nehmt ihr mit?", multiSelect: true, options }]);
    await refused(() => answer(id, [{ selected: [0, 3], own: null }]), error(422, "validation_failed", { fields: [{ field: "answers", rule: "required" }] }));
    expect((await answer(id, [{ selected: [2, 0], own: "Karte" }])).status).toBe(202);
    await ended();
    expect((await record(2)).stdin).toBe("Was nehmt ihr mit?\n  → Schlafsack\n  → Kocher\n  → Own answer: Karte");
  });

  it("an unknown, an answered and a closed question are 409 questions_not_open", async () => {
    const id = await asked();
    await refused(() => answer(UNKNOWN_ID), notOpen);
    expect((await answer(id)).status).toBe(202);
    await ended();
    await refused(() => answer(id), notOpen, "answered");
    await scenario([], [], [init, ask("Wann?"), reply]);
    await send("Weiter");
    const closed = (await latestQuestions())!.id;
    await send("Etwas anderes");
    await refused(() => answer(closed), notOpen, "answered");
    expect((await entries()).filter((entry) => entry.questions).map((entry) => (entry.questions as Questions).state)).toEqual(["answered", "closed"]);
  });

  it("AC-17: of two windows that answer at the same time one message is saved", async () => {
    const id = await asked();
    const answers = await Promise.all([answer(id), answer(id, [{ selected: [1], own: null }])]);
    expect(answers.map(({ status }) => status).sort()).toEqual([202, 409]);
    const { body } = answers.find(({ status }) => status === 409)!;
    expect(["questions_not_open", "ai_request_running"]).toContain((body.error as { code: string }).code);
    await ended();
    expect(await messageLines()).toHaveLength(2);
  });

  it("the question is checked again in the write job of the message", async () => {
    const id = await asked();
    const { plan } = await t.planRegistry.getLoaded(PLAN_ID);
    const read = t.areaStore.readConsent.bind(t.areaStore);
    // After the first check, before the message is written.
    vi.spyOn(t.areaStore, "readConsent").mockImplementation(async () => {
      plan.chats.get(NODE)!.events.push({ t: "planner_message", id: UNKNOWN_ID, text: "x", at: AT });
      return read();
    });
    await refused(() => answer(id), notOpen, "closed");
    expect(t.aiRequestCoordinator.running).toBeNull();
  });

  it("the preconditions of a message apply, and the question stays open", async () => {
    const id = await asked([[init, { type: "hang" }]]);
    const consent = await fsp.readFile(paths.consentJson, "utf8");
    await fsp.rm(paths.consentJson);
    await refused(() => answer(id), error(409, "consent_required"));
    await fsp.writeFile(paths.consentJson, consent);

    const append = vi.spyOn(t.areaStore, "appendChat").mockRejectedValue(errnoError("ENOSPC"));
    await refused(() => answer(id), error(500, "save_failed", { cause: "disk_full" }));
    append.mockRestore();

    const other = `/api/plans/${PLAN_ID}/nodes/${UNKNOWN_ID}/chat/answers`;
    expect(await request("POST", other, { questionsId: id, answers: [{ selected: [0], own: null }] })).toMatchObject({ status: 404, body: { error: { code: "node_not_found" } } });

    await restart({ command: ["/does/not/exist"] });
    await refused(() => answer(id), error(409, "agent_unavailable", { cause: "agent_not_found" }));
    await restart();
    expect((await answer(id)).status).toBe(202);
  });

  it("AC-13, AC-15: an open question blocks no request in another node; while that runs, the answer is 409 ai_request_running", async () => {
    await asked();
    const child = ((await call("POST", `/api/plans/${PLAN_ID}/nodes`, { parentId: NODE, title: "Zelt", objective: "" })) as { nodeId: string }).nodeId;
    const id = (await latestQuestions())!.id;
    await scenario([], [init, { type: "hang" }]);
    const { requestId } = await call("POST", `/api/plans/${PLAN_ID}/nodes/${child}/chat/messages`, { text: "Hallo" });
    const rejected = await answer(id);
    expect(rejected).toMatchObject({ status: 409, body: { error: { code: "ai_request_running", details: { nodeId: child } } } });
    expect(await latestQuestions()).toMatchObject({ state: "open" });
    await call("POST", `/api/ai-requests/${String(requestId)}/abort`, {});
  });

  it("a read-only plan refuses the answer", async () => {
    const id = await asked();
    const file = path.join(paths.planDir(PLAN_ID), "nodes", `${NODE}.json`);
    await fsp.writeFile(file, (await fsp.readFile(file, "utf8")).replace("Übernachtung", "Von Hand"));
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await refused(() => answer(id), error(409, "plan_read_only", { planId: PLAN_ID, planTitle: "Übernachtung" }));
    }
  });

  it("AC-27: special characters stay as they are, and @ reaches Claude Code only masked, also with Send again", async () => {
    const special = "Mail an <me&you>@x.org? *a* #1 [#1](node:x)";
    const id = await asked([[init, networkError]], special, [option("@README.md *b* #2 & <c>", "@ d", true), option("Nein", "e")]);
    await answer(id);
    await ended();
    const text = `${special}\n  → @README.md *b* #2 & <c>`;
    const masked = text.replaceAll("@", "&#64;");
    expect((await record(2)).stdin).toBe(masked);
    const [, questions, message] = await entries();
    expect(questions).toMatchObject({ questions: { questions: [{ question: special }] } });
    expect(message).toMatchObject({ text, references: [] });

    await call("POST", `${nodeUrl}/chat/resend`, { messageId: message!.id });
    await ended();
    expect((await record(3)).stdin).toContain(masked);
    await send("Normal @x.org");
    expect((await record(4)).stdin).toBe("Normal @x.org");
  });

  it("AC-27 (#560): an own answer is saved as typed, and @ reaches Claude Code only masked", async () => {
    const id = await asked();
    expect((await answer(id, [{ selected: [], own: " *a* #1 <b> & @README.md\n→ Eigenes Zelt " }])).status).toBe(202);
    await ended();
    const text = "Wie wollt ihr übernachten?\n  → Own answer: *a* #1 <b> & @README.md\n    → Eigenes Zelt";
    expect((await messageLines()).at(-1)).toMatchObject({ text, answersTo: id });
    expect((await entries()).at(-2)).toMatchObject({ text, references: [] });
    expect((await record(2)).stdin).toBe(text.replace("@", "&#64;"));
  });

  it.each([
    ["an incomplete answer", networkError, "incomplete"],
    ["a message that was not sent", { type: "error", message: "Invalid API key · Please run /login" }, "not_sent"],
  ])("AC-19: Send again after %s sends the same answers once more without a second message", async (_label, failure, status) => {
    const id = await asked([[init, failure]]);
    const { messageId } = (await answer(id)).body;
    await ended();
    expect((await entries()).at(-1)).toMatchObject({ status, resendable: true });
    expect((await entries())[1]).toMatchObject({ questions: { state: "answered" } });
    await call("POST", `${nodeUrl}/chat/resend`, { messageId });
    await ended();
    expect((await record(3)).stdin.endsWith(TEXT)).toBe(true);
    expect(await messageLines()).toHaveLength(2);
    expect(await entries()).toMatchObject([{}, { questions: { state: "answered" } }, { text: TEXT, status: "sent" }, ...(status === "incomplete" ? [{}] : []), { status: "complete" }]);
  });

  it("AC-26: a new session after the answer gets question and answer", async () => {
    const id = await asked([[init, reply], [{ type: "session_unknown" }]]);
    await answer(id);
    await ended();
    await send("Weiter");
    const { context } = await record(4);
    expect(context).toContain("  - Eigenes Zelt: Günstiger.\n</questions></message>");
    expect(context).toContain(`>${TEXT}</message>`);
  });
});
