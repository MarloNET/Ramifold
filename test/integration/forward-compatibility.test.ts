import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { addNodeResponseSchema, nodeDetailSchema, saveResultResponseSchema } from "../../src/shared/api-schemas";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";

// REQ-065 (Baseline section 4 "Weitblick", TechSpec 3.1 "Vorwärtsverträglichkeit"): every change through the API
// keeps fields of a newer version in the node files, node identities stay, the chat has its own id and one node,
// answers carry replyTo, all result versions stay; a plan.json of format 2 is "not readable" without any write.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R8P1";
const CHAT_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R8C0";
const SEED_VERSION = "01JDQ7Z8M3A6Y2W4X5V7T9R8V1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R8A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R8A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R8A2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9R8A3",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9R8A4",
};
const ULID = /^[0-9A-HJKMNP-TV-Z]{26}$/;
const q = (n: number) => `01JDQ7Z8M3A6Y2W4X5V7T9R8Q${n}`;

/** Fields a later Ramifold version might write (dependencies, material, profile data), unknown to 0.1. */
const futureFields = (nodeId: string) => ({
  dependsOn: [ID.n1],
  material: { files: ["docs/rag.md"] },
  futureField: { from: nodeId, nested: [1, { deep: true }] },
});

let projectFolder: string;
let t: TestApp | undefined;

const planDir = () => path.join(projectFolder, ".ramifold", "plans", PLAN_ID);
const nodePath = (nodeId: string) => path.join(planDir(), "nodes", `${nodeId}.json`);
const readJson = async (file: string) => JSON.parse(await fsp.readFile(file, "utf8"));

beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-forward-compat-")));
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", position: "a0" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding", position: "a1", objective: "Modell wählen" },
    ],
    results: [{ id: SEED_VERSION, nodeId: ID.n22, status: "concept", content: "BAAI/bge-m3", createdAt: "2026-11-24T10:00:00.000Z" }],
    chats: [
      {
        id: CHAT_ID,
        nodeId: ID.n22,
        createdAt: "2026-11-24T09:42:00.000Z",
        events: [
          { t: "planner_message", id: q(1), text: "Welche Modelle kommen in Frage?", at: "2026-11-24T09:42:00.000Z" },
          { t: "ai_start", id: q(2), replyTo: q(1), sessionRebuilt: false, at: "2026-11-24T09:42:05.000Z" },
          { t: "ai_text", id: q(2), text: "BAAI/bge-m3" },
          { t: "ai_end", id: q(2), status: "complete", at: "2026-11-24T09:42:20.000Z" },
        ],
      },
    ],
  });
  // Every node file gets the fields of a newer version.
  for (const nodeId of Object.values(ID)) {
    const file = nodePath(nodeId);
    await fsp.writeFile(file, `${JSON.stringify({ ...(await readJson(file)), ...futureFields(nodeId) }, null, 2)}\n`);
  }
});

afterEach(async () => {
  await t?.close();
  t = undefined;
  await fsp.rm(projectFolder, { recursive: true, force: true });
});

function send(app: TestApp, method: "GET" | "POST" | "PATCH", url: string, body?: unknown) {
  const windowId = app.windowHub.open({ write: () => true, on: () => undefined });
  const headers: Record<string, string> = { host: app.host, "x-ramifold-instance": TEST_INSTANCE_ID, "x-ramifold-window": windowId };
  if (body !== undefined) Object.assign(headers, { "content-type": "application/json", "x-ramifold-request-id": crypto.randomUUID() });
  return app.app.inject({ method, url, headers, payload: body === undefined ? undefined : JSON.stringify(body) });
}

const nodeUrl = (nodeId: string) => `/api/plans/${PLAN_ID}/nodes/${nodeId}`;
const saveConcept = (app: TestApp, content: string) =>
  send(app, "POST", `${nodeUrl(ID.n22)}/results`, { status: "concept", content, basis: "saved", aiDraftId: null });

/** Names of the fields of a newer version that are missing or changed in a node file. */
async function lostFields(nodeId: string): Promise<string[]> {
  const file = await readJson(nodePath(nodeId));
  return Object.entries(futureFields(nodeId))
    .filter(([key, value]) => JSON.stringify(file[key]) !== JSON.stringify(value))
    .map(([key]) => key);
}

describe("REQ-065 forward compatibility of the area", () => {
  it("rename, change objective, move and save result keep every unknown field (0 lost) and every node identity", async () => {
    t = await startTestApp({ projectFolder });
    const nodeFilesBefore = (await fsp.readdir(path.join(planDir(), "nodes"))).sort();
    const chatBefore = await fsp.readFile(path.join(planDir(), "chats", `${CHAT_ID}.jsonl`));
    const seedVersionBefore = await fsp.readFile(path.join(planDir(), "results", ID.n22, `${SEED_VERSION}.json`));

    expect((await send(t, "PATCH", nodeUrl(ID.n22), { title: "Embedding-Modell" })).statusCode).toBe(200);
    expect((await send(t, "PATCH", nodeUrl(ID.n22), { objective: "Modell für deutsche Fachtexte wählen" })).statusCode).toBe(200);
    expect((await send(t, "POST", `${nodeUrl(ID.n22)}/move`, { direction: "up" })).statusCode).toBe(200);
    const saved = [];
    for (const content of ["Hybrid-Suche", "Hybrid-Suche mit BM25"]) {
      const res = await saveConcept(t, content);
      expect(res.statusCode).toBe(201);
      saved.push(saveResultResponseSchema.parse(res.json()).result.versionId);
    }

    // 0 lost fields in every node file, and the changes themselves arrived.
    for (const nodeId of Object.values(ID)) expect(await lostFields(nodeId)).toEqual([]);
    const n22 = await readJson(nodePath(ID.n22));
    expect(n22).toMatchObject({ id: ID.n22, parentId: ID.n2, title: "Embedding-Modell", objective: "Modell für deutsche Fachtexte wählen" });
    expect(n22.position < (await readJson(nodePath(ID.n21))).position).toBe(true);

    // Identities: the same ULID file names and ids after rename, objective change and move.
    expect((await fsp.readdir(path.join(planDir(), "nodes"))).sort()).toEqual(nodeFilesBefore);
    for (const nodeId of Object.values(ID)) expect((await readJson(nodePath(nodeId))).id).toBe(nodeId);

    // All result versions stay: the seeded one byte-identical, the two new ones as ULID files.
    expect(saved.every((id) => ULID.test(id))).toBe(true);
    expect((await fsp.readdir(path.join(planDir(), "results", ID.n22))).sort()).toEqual([SEED_VERSION, ...saved].map((id) => `${id}.json`).sort());
    expect(await fsp.readFile(path.join(planDir(), "results", ID.n22, `${SEED_VERSION}.json`))).toEqual(seedVersionBefore);

    // The chat hangs on the node identity and is untouched by rename and move.
    expect(await fsp.readFile(path.join(planDir(), "chats", `${CHAT_ID}.jsonl`))).toEqual(chatBefore);

    // After a restart the plan opens with the same identities and the fields are still there.
    await t.close();
    t = await startTestApp({ projectFolder });
    const view = (await send(t, "GET", `/api/plans/${PLAN_ID}`)).json();
    expect(view.nodes.map((node: { id: string; number: string | null }) => `${node.number ?? "-"} ${node.id}`)).toEqual([
      `- ${ID.root}`,
      `1 ${ID.n1}`,
      `2 ${ID.n2}`,
      `2.1 ${ID.n22}`,
      `2.2 ${ID.n21}`,
    ]);
    for (const nodeId of Object.values(ID)) expect(await lostFields(nodeId)).toEqual([]);
    expect(t.errorLines).toEqual([]);
  });

  it("a new node gets a ULID; a chat has its own chatId, refers to exactly one node, and answers carry replyTo", async () => {
    t = await startTestApp({ projectFolder });
    const added = await send(t, "POST", `/api/plans/${PLAN_ID}/nodes`, { parentId: ID.n2, title: "Reranking", objective: "" });
    expect(added.statusCode).toBe(201);
    const { nodeId } = addNodeResponseSchema.parse(added.json());
    expect(nodeId).toMatch(ULID);
    expect((await readJson(nodePath(nodeId))).id).toBe(nodeId);

    const lines = (await fsp.readFile(path.join(planDir(), "chats", `${CHAT_ID}.jsonl`), "utf8")).trimEnd().split("\n").map((line) => JSON.parse(line));
    const [header, ...events] = lines;
    expect(header).toMatchObject({ t: "chat", id: CHAT_ID, nodeId: ID.n22 });
    expect(header.id).not.toBe(header.nodeId);
    expect(events.filter((event) => event.t === "ai_start")).toEqual([expect.objectContaining({ replyTo: q(1) })]);
  });

  it("a chat and a result without the fields of #547 load with nothing proposed; a change of an unknown answer is ignored", async () => {
    const chatFile = path.join(planDir(), "chats", `${CHAT_ID}.jsonl`);
    t = await startTestApp({ projectFolder });
    const before = nodeDetailSchema.parse((await send(t, "GET", nodeUrl(ID.n22))).json());
    expect(before.result).toMatchObject({ versionId: SEED_VERSION, content: "BAAI/bge-m3" });
    expect(before.chat.entries).toMatchObject([{ id: q(1) }, { id: q(2), text: "BAAI/bge-m3", status: "complete", resultChange: null }]);

    await t.close();
    const change = { t: "result_change", id: q(3), answerId: q(9), mode: "review", baseVersionId: SEED_VERSION, content: "Neu", at: "2027-01-01T09:00:00.000Z" };
    await fsp.appendFile(chatFile, `${JSON.stringify(change)}\n`);
    t = await startTestApp({ projectFolder });
    expect(nodeDetailSchema.parse((await send(t, "GET", nodeUrl(ID.n22))).json())).toEqual(before);

    await t.close();
    await fsp.appendFile(chatFile, `${JSON.stringify({ ...change, answerId: q(2) })}\n`);
    t = await startTestApp({ projectFolder });
    const { chat } = nodeDetailSchema.parse((await send(t, "GET", nodeUrl(ID.n22))).json());
    expect(chat.entries[1]).toMatchObject({ resultChange: { id: q(3), mode: "review", state: "open", before: "BAAI/bge-m3", beforeKnown: true, after: "Neu" } });
  });

  it("AC-28, AC-29: a chat without the fields of #558 loads unchanged; questions without ai_end load without a card", async () => {
    const chatFile = path.join(planDir(), "chats", `${CHAT_ID}.jsonl`);
    const entries = async () => {
      t = await startTestApp({ projectFolder });
      const { chat } = nodeDetailSchema.parse((await send(t, "GET", nodeUrl(ID.n22))).json());
      await t.close();
      t = undefined;
      return chat.entries;
    };
    expect(await entries()).toMatchObject([{ id: q(1), answersTo: null }, { id: q(2), text: "BAAI/bge-m3", status: "complete", questions: null }]);
    const at = "2027-01-02T09:00:00.000Z";
    const questions = [{ question: "Which?", multiSelect: false, options: [{ label: "A", description: "B", recommended: true }] }];
    const lines = [
      { t: "planner_message", id: q(3), text: "Plan it", at },
      { t: "ai_start", id: q(4), replyTo: q(3), sessionRebuilt: false, at },
      { t: "questions", id: q(5), answerId: q(4), questions, at },
    ];
    await fsp.appendFile(chatFile, lines.map((line) => `${JSON.stringify(line)}\n`).join(""));
    expect((await entries()).slice(2)).toMatchObject([{ id: q(3) }, { id: q(4), status: "incomplete", cause: "instance_stopped", questions: null }]);
  });

  it("plan.json with format 2 is not readable (newer_version) and no change writes anything", async () => {
    const planJson = path.join(planDir(), "plan.json");
    await fsp.writeFile(planJson, `${JSON.stringify({ ...(await readJson(planJson)), format: 2 }, null, 2)}\n`);
    t = await startTestApp({ projectFolder });
    const before = await checksums(projectFolder);

    const open = await send(t, "GET", `/api/plans/${PLAN_ID}`);
    expect(open.statusCode).toBe(409);
    expect(open.json().error).toMatchObject({ code: "plan_unreadable", details: { cause: "newer_version", location: `.ramifold/plans/${PLAN_ID}/plan.json` } });
    for (const res of [
      await send(t, "PATCH", nodeUrl(ID.n22), { title: "Embedding-Modell" }),
      await send(t, "POST", `${nodeUrl(ID.n22)}/move`, { direction: "up" }),
      await saveConcept(t, "Hybrid-Suche"),
    ]) {
      expect(res.statusCode).toBe(409);
      expect(res.json().error.code).toBe("plan_unreadable");
    }
    expect(await checksums(projectFolder)).toEqual(before);
  });
});
