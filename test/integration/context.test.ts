import fsp from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { currentResultOf } from "../helpers/current-result";
import { outlineOf } from "../helpers/plan-outline";
import { startRamifold, type RunningRamifold } from "../helpers/ramifold-process";
import { createTempProject, type TempProject } from "../helpers/temp-project";

// Show context (TechSpec 2.8, F-08; task #121) against the built server and the simulated Claude Code: GET …/context
// shows byte for byte the context file fake-claude records for the next message of 2.2 (AC-REQ-036-01), and it is
// built anew on every call, so a changed objective of 2 shows at once (AC-REQ-036-02).

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9CX00";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9CX01",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9CX10",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9CX20",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9CX21",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9CX22",
  n23: "01JDQ7Z8M3A6Y2W4X5V7T9CX23",
};
const AT = "2026-11-24T09:00:00.000Z";

let project: TempProject | undefined;
let running: RunningRamifold | undefined;

afterEach(async () => {
  await running?.stop();
  running = undefined;
  await project?.cleanup();
  project = undefined;
});

/** The plan of AC-REQ-031-01: root (fixed plan), 1, 2 "Retrieval" (concept) with 2.1, 2.2 and 2.3; consent confirmed. */
async function start(): Promise<{ recordDir: string; client: Client }> {
  project = await createTempProject();
  await writeSeedArea(project.dir);
  await writeSeedPlan(project.dir, {
    planId: PLAN_ID,
    createdAt: AT,
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG", objective: "Produktives RAG für interne Dokumente planen" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion", objective: "Quellen anbinden" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", objective: "Retrieval planen" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking", objective: "Wie schneiden wir Texte?" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding-Modell", objective: "Welches Embedding-Modell nutzen wir?" },
      { id: ID.n23, parentId: ID.n2, title: "Reranking", objective: "Brauchen wir Reranking?" },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9CR00", nodeId: ID.root, status: "fixed", content: "Lokales RAG mit Open-Source-Modellen.", createdAt: AT },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9CR01", nodeId: ID.n2, status: "concept", content: "Hybride Suche.", createdAt: AT },
    ],
  });
  const paths = areaPaths(project.dir);
  await fsp.mkdir(path.dirname(paths.consentJson), { recursive: true });
  await fsp.writeFile(paths.consentJson, JSON.stringify({ confirmedAt: AT, noticeVersion: 1 }));
  const recordDir = path.join(project.dir, "record");
  running = await startRamifold({ folder: project.dir, env: { RAMIFOLD_FAKE_SCENARIO: "demo", RAMIFOLD_FAKE_RECORD_DIR: recordDir } });
  return { recordDir, client: await connect(running) };
}

type Client = {
  request(method: "GET" | "POST" | "PATCH" | "DELETE", url: string, body?: unknown): Promise<{ status: number; body: Record<string, unknown> }>;
  /** Sends a message in the node and waits for the end of its request. */
  send(nodeId: string, text: string): Promise<void>;
};

/** A window of the instance: SSE connection for the window id and the end events, and requests with its headers. */
async function connect(instance: RunningRamifold): Promise<Client> {
  const { instanceId } = (await (await fetch(`${instance.url}/api/instance`)).json()) as { instanceId: string };
  const finished: string[] = [];
  const windowId = await new Promise<string>((resolve, reject) => {
    const req = http.get(`${instance.url}/api/events`, (res) => {
      let buffer = "";
      res.setEncoding("utf8").on("data", (chunk: string) => {
        buffer += chunk;
        let end;
        while ((end = buffer.indexOf("\n\n")) !== -1) {
          const block = buffer.slice(0, end);
          buffer = buffer.slice(end + 2);
          const name = /^event: (.*)$/m.exec(block)?.[1];
          const data = JSON.parse(/^data: (.*)$/m.exec(block)?.[1] ?? "null") as Record<string, string> | null;
          if (name === "connected") resolve(data!.windowId!);
          if (name === "ai_request_finished") finished.push(data!.requestId!);
        }
      });
    });
    req.on("error", reject);
  });
  const request: Client["request"] = async (method, url, body) => {
    const response = await fetch(`${instance.url}${url}`, {
      method,
      headers: {
        "x-ramifold-instance": instanceId,
        "x-ramifold-window": windowId,
        ...(method === "GET" ? {} : { "content-type": "application/json", "x-ramifold-request-id": crypto.randomUUID() }),
      },
      body: method === "GET" ? undefined : JSON.stringify(body),
    });
    return { status: response.status, body: (await response.json()) as Record<string, unknown> };
  };
  return {
    request,
    async send(nodeId, text) {
      const sent = await request("POST", `/api/plans/${PLAN_ID}/nodes/${nodeId}/chat/messages`, { text });
      expect(sent.status).toBe(202);
      await vi.waitFor(() => expect(finished).toContain(sent.body.requestId), { timeout: 15_000, interval: 20 });
    },
  };
}

const contextOf = (client: Client, nodeId: string) => client.request("GET", `/api/plans/${PLAN_ID}/nodes/${nodeId}/context`);

/** The runs fake-claude recorded, in their order. */
async function recordedRuns(recordDir: string): Promise<Array<{ context: string; stdin: string }>> {
  const names = (await fsp.readdir(recordDir)).filter((name) => /^\d+\.json$/.test(name)).sort((a, b) => parseInt(a) - parseInt(b));
  return Promise.all(names.map(async (name) => JSON.parse(await fsp.readFile(path.join(recordDir, name), "utf8")) as { context: string; stdin: string }));
}

const recordedContexts = async (recordDir: string) => (await recordedRuns(recordDir)).map((run) => run.context);

describe("GET …/context (TechSpec 2.8; built server, fake-claude)", () => {
  it("AC-REQ-036-01: shows the same text the simulated agent gets with the next message from 2.2, for a new and a resumed session", async () => {
    const { recordDir, client } = await start();

    const first = await contextOf(client, ID.n22);
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ sessionMode: "new", includesHistory: false });
    expect(first.body.text).toContain('<current-node number="2.2" title="Embedding-Modell">');
    await client.send(ID.n22, "Welche Modelle kommen in Frage?");
    expect((await recordedContexts(recordDir))[0]).toBe(first.body.text);

    // The session entry of the first run makes the next message resume it (TechSpec 2.8).
    const second = await contextOf(client, ID.n22);
    expect(second.body).toMatchObject({ sessionMode: "resume" });
    await client.send(ID.n22, "Nur Open Source, bitte.");
    expect((await recordedContexts(recordDir))[1]).toBe(second.body.text);

    // The plan outline (#527): shown as sent with the first message, and as known with the second.
    const [firstRun, secondRun] = await recordedRuns(recordDir);
    expect(first.body.outline).toEqual({ text: outlineOf(firstRun!.stdin), sent: true });
    expect(second.body.outline).toEqual({ text: outlineOf(firstRun!.stdin), sent: false });
    expect(outlineOf(secondRun!.stdin)).toBeNull();

    // The own result (#546): the same rule, with the block of the recorded message.
    const block = currentResultOf(firstRun!.stdin);
    expect(first.body.currentResult).toEqual({ text: block, sent: true });
    expect(second.body.currentResult).toEqual({ text: block, sent: false });
    expect(currentResultOf(secondRun!.stdin)).toBeNull();
  });

  it("AC-REQ-036-02: after the planner changes the objective of 2, the context of 2.2 shows the changed objective", async () => {
    const { recordDir, client } = await start();
    expect((await contextOf(client, ID.n22)).body.text).toContain("<objective>Retrieval planen</objective>");

    const changed = await client.request("PATCH", `/api/plans/${PLAN_ID}/nodes/${ID.n2}`, { objective: "Retrieval mit hybrider Suche planen" });
    expect(changed.status).toBe(200);

    const after = await contextOf(client, ID.n22);
    expect(after.body.text).toContain('<ancestor number="2" title="Retrieval">\n<objective>Retrieval mit hybrider Suche planen</objective>');
    expect(after.body.text).not.toContain("<objective>Retrieval planen</objective>");
    await client.send(ID.n22, "Welche Modelle kommen in Frage?");
    expect((await recordedContexts(recordDir))[0]).toBe(after.body.text);
  });

  it("an unknown or deleted node is 404 node_not_found", async () => {
    const { client } = await start();
    expect(await contextOf(client, "01JDQ7Z8M3A6Y2W4X5V7T9CXZZ")).toMatchObject({ status: 404, body: { error: { code: "node_not_found" } } });
    expect((await client.request("DELETE", `/api/plans/${PLAN_ID}/nodes/${ID.n23}`, {})).status).toBe(200);
    expect(await contextOf(client, ID.n23)).toMatchObject({ status: 404, body: { error: { code: "node_not_found" } } });
  });
});
