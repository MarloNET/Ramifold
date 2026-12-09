import fsp from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { startRamifold, type RunningRamifold } from "../helpers/ramifold-process";
import { createTempProject, type TempProject } from "../helpers/temp-project";

// Own writes are never a change from outside (TechSpec 2.12 "Prüfhinweise", FIND-024; task #139, DER-63-04): window A
// opens the plan and a node at least 20 times per second while a chat run with scenario `parts_5x2s` appends its parts
// and window B creates nodes and deletes a subtree. Check and writes of the plan run one after another in its
// WriteQueue, and every write job refreshes the stamp in the same job, so the plan never becomes read-only.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R8P1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R8A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R8A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R8A2",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9R8A4",
};

let project: TempProject;
let recordDir: string;
let running: RunningRamifold | undefined;
let windows: Window[] = [];

beforeEach(async () => {
  project = await createTempProject({ git: true });
  recordDir = await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-record-"));
  await writeSeedArea(project.dir);
  await writeSeedPlan(project.dir, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding-Modell" },
    ],
  });
  await project.git("add", "-A");
  await project.git("commit", "--quiet", "-m", "plan");
  const paths = areaPaths(project.dir);
  await fsp.mkdir(paths.local, { recursive: true });
  await fsp.writeFile(paths.consentJson, JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
});

afterEach(async () => {
  for (const window of windows) window.close();
  windows = [];
  await running?.stop();
  running = undefined;
  await project.cleanup();
  await fsp.rm(recordDir, { recursive: true, force: true });
});

type SseEvent = { name: string; data: Record<string, unknown> };
type Window = {
  windowId: string;
  events: SseEvent[];
  close(): void;
  request(method: string, url: string, body?: unknown): Promise<{ status: number; body: Record<string, unknown> }>;
};

/** A real SSE connection to GET /api/events with requests carrying its headers; resolves after `connected`. */
function openWindow(url: string, port: number, instanceId: string): Promise<Window> {
  return new Promise((resolve, reject) => {
    const events: SseEvent[] = [];
    const req = http.get({ host: "127.0.0.1", port, path: "/api/events" }, (res) => {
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
          if (name !== "connected") continue;
          const windowId = event.data.windowId as string;
          resolve({
            windowId,
            events,
            close: () => req.destroy(),
            async request(method, route, body) {
              const changing = method !== "GET";
              const response = await fetch(`${url}${route}`, {
                method,
                headers: {
                  "x-ramifold-instance": instanceId,
                  "x-ramifold-window": windowId,
                  ...(changing ? { "content-type": "application/json", "x-ramifold-request-id": crypto.randomUUID() } : {}),
                },
                body: changing ? JSON.stringify(body ?? {}) : undefined,
              });
              return { status: response.status, body: (await response.json()) as Record<string, unknown> };
            },
          });
        }
      });
    });
    req.on("error", reject);
  });
}

describe("DER-63-04: own writes never make the plan read-only (TechSpec 2.12, FIND-024)", () => {
  it("window A opens plan and node ≥ 20 times per second during a parts_5x2s chat run, node creation and subtree deletion in window B: never readOnly", async () => {
    running = await startRamifold({ folder: project.dir, env: { RAMIFOLD_FAKE_SCENARIO: "parts_5x2s", RAMIFOLD_FAKE_RECORD_DIR: recordDir } });
    const { instanceId } = (await (await fetch(`${running.url}/api/instance`)).json()) as { instanceId: string };
    const a = await openWindow(running.url, running.port, instanceId);
    const b = await openWindow(running.url, running.port, instanceId);
    windows.push(a, b);
    expect((await a.request("GET", `/api/plans/${PLAN_ID}`)).body.readOnly).toBeNull();

    const sent = await b.request("POST", `/api/plans/${PLAN_ID}/nodes/${ID.n22}/chat/messages`, { text: "Welche Modelle sind lokal nutzbar?" });
    expect(sent.status).toBe(202);
    const requestId = sent.body.requestId;
    const finished = () => b.events.find((event) => event.name === "ai_request_finished" && event.data.requestId === requestId);

    // Window A: plan and node alternately, one after another, until the run has ended.
    const opens: Array<{ status: number; readOnly: unknown }> = [];
    const startedAt = performance.now();
    const opening = (async () => {
      while (finished() === undefined) {
        for (const route of [`/api/plans/${PLAN_ID}`, `/api/plans/${PLAN_ID}/nodes/${ID.n22}`]) {
          const response = await a.request("GET", route);
          opens.push({ status: response.status, readOnly: response.body.readOnly });
        }
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
    })();

    // Window B: create nodes and delete a subtree with chat-free children, again and again during the run.
    const writes: number[] = [];
    while (finished() === undefined) {
      const parent = await b.request("POST", `/api/plans/${PLAN_ID}/nodes`, { parentId: ID.n1, title: "Quelle", objective: "" });
      writes.push(parent.status);
      const parentId = parent.body.nodeId as string;
      for (const title of ["PDF", "Wiki"]) writes.push((await b.request("POST", `/api/plans/${PLAN_ID}/nodes`, { parentId, title, objective: "" })).status);
      writes.push((await b.request("DELETE", `/api/plans/${PLAN_ID}/nodes/${parentId}`, {})).status);
    }
    await vi.waitFor(() => expect(finished()).toBeDefined(), { timeout: 20_000, interval: 50 });
    await opening;
    const seconds = (performance.now() - startedAt) / 1000;

    expect(finished()!.data).toMatchObject({ outcome: "complete", saved: true });
    expect(b.events.filter((event) => event.name === "ai_chunk").map((event) => event.data.saved)).toEqual([true, true, true, true, true]);
    expect(opens.length / seconds).toBeGreaterThanOrEqual(20);
    expect(opens.every((open) => open.status === 200 && open.readOnly === null)).toBe(true);
    expect(writes.length).toBeGreaterThanOrEqual(8);
    expect(writes.every((status) => status === 201 || status === 200)).toBe(true);
    expect((await a.request("GET", `/api/plans/${PLAN_ID}`)).body.readOnly).toBeNull();
    expect((await a.request("POST", `/api/plans/${PLAN_ID}/nodes`, { parentId: ID.n1, title: "Danach", objective: "" })).status).toBe(201);
  }, 60_000);
});
