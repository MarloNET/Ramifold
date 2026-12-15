import fsp from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { areaPaths } from "../../src/server/area/area-paths";
import { RESULT_LOCK_RELEASE_DELAY_MS } from "../../src/server/plan/edit-lock-registry";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";

// The result lock between windows over HTTP (TechSpec 2.5 "Bearbeitungssperre", 2.10; REQ-071; task #136): POST and
// GET …/result-lock, `resultLock` in the node detail from the view of each window, `409 result_locked` for taking the
// lock and saving (`other_window`, `summary_running` with precedence); title and objective stay editable (A-UX-05).

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9S8P1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9S8A0",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9S8A2",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9S8A4",
  concept22: "01JDQ7Z8M3A6Y2W4X5V7T9S8R1",
};
const CONCEPT_22 = "## Embedding\nOpen-Source-Modell";

let projectFolder: string;
let t: TestApp | undefined;

beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-result-lock-")));
  const paths = areaPaths(projectFolder);
  await writeSeedArea(projectFolder);
  await fsp.mkdir(paths.localTmp, { recursive: true });
  await fsp.writeFile(paths.consentJson, JSON.stringify({ confirmedAt: "2026-11-24T09:00:00.000Z", noticeVersion: 1 }));
  const scenarioFile = path.join(projectFolder, "scenario.json");
  // Every summary answers in three parts 400 ms apart, so it is still running while the test checks the lock.
  await fsp.writeFile(scenarioFile, JSON.stringify({ requests: [], default: { actions: [{ type: "init" }, { type: "reply", parts: 3, partMs: 400 }] } }));
  vi.stubEnv("RAMIFOLD_FAKE_SCENARIO", "");
  vi.stubEnv("RAMIFOLD_FAKE_SCENARIO_FILE", scenarioFile);
  vi.stubEnv("RAMIFOLD_FAKE_RECORD_DIR", path.join(projectFolder, "record"));
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval" },
      { id: ID.n22, parentId: ID.n2, title: "Embedding-Modell", objective: "Modell wählen" },
    ],
    results: [{ id: ID.concept22, nodeId: ID.n22, status: "concept", content: CONCEPT_22, createdAt: "2026-11-21T10:00:00.000Z" }],
  });
  t = await startTestApp({ projectFolder });
});

afterEach(async () => {
  await t?.close();
  t = undefined;
  vi.unstubAllEnvs();
  await fsp.rm(projectFolder, { recursive: true, force: true });
});

type SseEvent = { name: string; data: Record<string, unknown> };
type Window = { windowId: string; events: SseEvent[]; close(): void };

/** A real SSE connection to GET /api/events; resolves after `connected`. */
function openWindow(port: number): Promise<Window> {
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
          if (name === "connected") resolve({ windowId: event.data.windowId as string, events, close: () => req.destroy() });
        }
      });
    });
    req.on("error", reject);
  });
}

/** A request with the headers of the window (TechSpec 2.0). */
async function request(window: Window, method: "GET" | "POST" | "PATCH" | "DELETE", url: string, body?: unknown) {
  const response = await fetch(`http://127.0.0.1:${t!.port}${url}`, {
    method,
    headers: {
      "x-ramifold-instance": TEST_INSTANCE_ID,
      "x-ramifold-window": window.windowId,
      ...(method === "GET" ? {} : { "content-type": "application/json", "x-ramifold-request-id": crypto.randomUUID() }),
    },
    body: method === "GET" ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

const nodeUrl = (nodeId: string) => `/api/plans/${PLAN_ID}/nodes/${nodeId}`;
const lockUrl = (nodeId: string) => `${nodeUrl(nodeId)}/result-lock`;
const openNode = async (window: Window, nodeId: string) =>
  (await request(window, "GET", nodeUrl(nodeId))).body as { result: { content: string } | null; resultLock: string };
const locked = (reason: string) => ({ status: 409, body: { error: { code: "result_locked", details: { reason } } } });
const save = { status: "concept", content: `${CONCEPT_22}\nBM25 als Fallback`, basis: "saved", aiDraftId: null };

async function finished(window: Window, requestId: unknown): Promise<void> {
  await vi.waitFor(
    () => expect(window.events.some((event) => event.name === "ai_request_finished" && event.data.requestId === requestId)).toBe(true),
    { timeout: 15_000, interval: 20 },
  );
}

describe("result lock between windows (TechSpec 2.5, REQ-071)", () => {
  it("AC-REQ-071-05, DER-62-01, DER-62-03: window A takes the lock; window B sees other_window, cannot take it or save, and can still rename the node", async () => {
    const a = await openWindow(t!.port);
    const b = await openWindow(t!.port);
    expect((await openNode(a, ID.n22)).resultLock).toBe("free");
    expect((await openNode(b, ID.n22)).resultLock).toBe("free");

    expect(await request(a, "POST", lockUrl(ID.n22), {})).toEqual({ status: 200, body: { resultLock: "mine" } });
    expect((await openNode(a, ID.n22)).resultLock).toBe("mine");
    const inB = await openNode(b, ID.n22);
    expect(inB).toMatchObject({ resultLock: "other_window", result: { content: CONCEPT_22 } });
    expect(await request(b, "GET", lockUrl(ID.n22))).toEqual({ status: 200, body: { resultLock: "other_window" } });
    expect(await request(a, "GET", lockUrl(ID.n22))).toEqual({ status: 200, body: { resultLock: "mine" } });

    expect(await request(b, "POST", lockUrl(ID.n22), {})).toEqual(locked("other_window"));
    expect(await request(b, "POST", `${nodeUrl(ID.n22)}/results`, save)).toEqual(locked("other_window"));
    expect((await openNode(b, ID.n22)).result?.content).toBe(CONCEPT_22);
    // Other results stay free, and title and objective are never locked (A-UX-05).
    expect((await openNode(b, ID.n2)).resultLock).toBe("free");
    expect((await request(b, "PATCH", nodeUrl(ID.n22), { title: "Embedding" })).status).toBe(200);
    expect((await request(b, "PATCH", nodeUrl(ID.n22), { objective: "Modell und Lizenz wählen" })).status).toBe(200);

    // The holder saves.
    expect((await request(a, "POST", `${nodeUrl(ID.n22)}/results`, save)).status).toBe(201);
    a.close();
    b.close();
  });

  it("DER-62-04: while a summary runs, summary_running takes precedence over the held lock for every window", async () => {
    const a = await openWindow(t!.port);
    const b = await openWindow(t!.port);
    expect((await request(a, "POST", lockUrl(ID.n22), {})).status).toBe(200);
    const requested = await request(a, "POST", `${nodeUrl(ID.n22)}/summary/request`, { replaceConfirmed: true });
    expect(requested.status).toBe(202);

    for (const window of [a, b]) {
      expect((await openNode(window, ID.n22)).resultLock).toBe("summary_running");
      expect(await request(window, "GET", lockUrl(ID.n22))).toEqual({ status: 200, body: { resultLock: "summary_running" } });
      expect(await request(window, "POST", lockUrl(ID.n22), {})).toEqual(locked("summary_running"));
      expect(await request(window, "POST", `${nodeUrl(ID.n22)}/results`, save)).toEqual(locked("summary_running"));
    }

    await finished(a, requested.body.requestId);
    expect((await openNode(a, ID.n22)).resultLock).toBe("mine");
    expect((await openNode(b, ID.n22)).resultLock).toBe("other_window");
    a.close();
    b.close();
  });

  it("an unknown node is 404 for taking and checking the lock; a body other than {} is 400", async () => {
    const a = await openWindow(t!.port);
    const unknown = "01JDQ7Z8M3A6Y2W4X5V7T9S8Z9";
    expect((await request(a, "POST", lockUrl(unknown), {})).status).toBe(404);
    expect((await request(a, "GET", lockUrl(unknown))).status).toBe(404);
    expect((await request(a, "POST", lockUrl(ID.n22), { windowId: a.windowId })).status).toBe(400);
    expect((await openNode(a, ID.n22)).resultLock).toBe("free");
    a.close();
  });
});

describe("releasing the result lock (TechSpec 2.5 Freigabe, DER-62-05)", () => {
  it("AC-REQ-071-06, DER-62-05: after window A saved, window B opens the node, sees the saved concept and takes the lock", async () => {
    const [a, b] = [await openWindow(t!.port), await openWindow(t!.port)];
    await request(a, "POST", lockUrl(ID.n22), {});
    expect((await request(a, "POST", `${nodeUrl(ID.n22)}/results`, save)).status).toBe(201);
    expect(await openNode(b, ID.n22)).toMatchObject({ resultLock: "free", result: { content: save.content } });
    expect((await openNode(a, ID.n22)).resultLock).toBe("free");
    expect(await request(b, "POST", lockUrl(ID.n22), {})).toEqual({ status: 200, body: { resultLock: "mine" } });
    a.close();
    b.close();
  });

  it("DER-62-05: DELETE …/result-lock of the holder frees the lock; from another window it leaves the lock with the holder", async () => {
    const [a, b] = [await openWindow(t!.port), await openWindow(t!.port)];
    await request(a, "POST", lockUrl(ID.n22), {});
    expect(await request(b, "DELETE", lockUrl(ID.n22), { discardAiDraftId: null })).toEqual({ status: 200, body: {} });
    expect((await openNode(b, ID.n22)).resultLock).toBe("other_window");
    expect(await request(a, "DELETE", lockUrl(ID.n22), { discardAiDraftId: null })).toEqual({ status: 200, body: {} });
    expect((await openNode(b, ID.n22)).resultLock).toBe("free");
    expect(await request(b, "POST", lockUrl(ID.n22), {})).toEqual({ status: 200, body: { resultLock: "mine" } });
    a.close();
    b.close();
  });

  it("DER-62-05: deleting the node frees its lock", async () => {
    const [a, b] = [await openWindow(t!.port), await openWindow(t!.port)];
    await request(a, "POST", lockUrl(ID.n22), {});
    expect((await request(b, "DELETE", nodeUrl(ID.n22), {})).status).toBe(200);
    expect(t!.editLockRegistry.view(PLAN_ID, ID.n22, b.windowId)).toBe("free");
    a.close();
    b.close();
  });

  it("AC-REQ-071-07, DER-62-05: once window A is closed without saving, its lock is free about 2 s later (at most 15 s)", async () => {
    const [a, b] = [await openWindow(t!.port), await openWindow(t!.port)];
    await request(a, "POST", lockUrl(ID.n22), {});
    a.close();
    const closedAt = Date.now();
    expect((await openNode(b, ID.n22)).resultLock).toBe("other_window");
    await vi.waitFor(async () => expect((await request(b, "GET", lockUrl(ID.n22))).body).toEqual({ resultLock: "free" }), {
      timeout: 15_000,
      interval: 100,
    });
    const releasedAfter = Date.now() - closedAt;
    expect(releasedAfter).toBeGreaterThanOrEqual(RESULT_LOCK_RELEASE_DELAY_MS - 100);
    expect(releasedAfter).toBeLessThanOrEqual(15_000);
    expect(await openNode(b, ID.n22)).toMatchObject({ resultLock: "free", result: { content: CONCEPT_22 } });
    expect(await request(b, "POST", lockUrl(ID.n22), {})).toEqual({ status: 200, body: { resultLock: "mine" } });
    b.close();
  });
});

describe("result lock by purpose and discarding on the server (TechSpec 2.5, 2.17; REQ-063, REQ-071, REQ-073; task #341)", () => {
  const DRAFT = { draftId: "01JDQ7Z8M3A6Y2W4X5V7T9S8D1", content: "## KI-Entwurf", createdAt: "2026-12-14T10:00:00.000Z" };
  const OLD_DRAFT_ID = "01JDQ7Z8M3A6Y2W4X5V7T9S8D0";
  const adopt = (discardAiDraftId: string | null) => ({ purpose: "adopt", discardAiDraftId });
  const gone = { status: 409, body: { error: { code: "ai_draft_gone" } } };
  const confirm = { status: 409, body: { error: { code: "replace_confirmation_required", details: { aiDraftId: DRAFT.draftId } } } };
  const mine = { status: 200, body: { resultLock: "mine" } };
  const draftOf = async (window: Window) => ((await request(window, "GET", nodeUrl(ID.n22))).body as { aiDraft: { draftId: string } | null }).aiDraft;
  const errorLog = () => fsp.readFile(areaPaths(projectFolder).errorsLog, "utf8").catch(() => "");

  it("F-ADO-05: adopt without confirmation is 409 replace_confirmation_required {aiDraftId}; with it the draft is gone for every window and B is locked out", async () => {
    const [a, b] = [await openWindow(t!.port), await openWindow(t!.port)];
    t!.aiDraftStore.set(PLAN_ID, ID.n22, DRAFT);
    const before = await checksums(projectFolder);

    expect(await request(a, "POST", lockUrl(ID.n22), adopt(null))).toEqual(confirm);
    expect(await request(a, "POST", lockUrl(ID.n22), adopt(OLD_DRAFT_ID))).toEqual(confirm);
    expect((await openNode(b, ID.n22)).resultLock).toBe("free");
    expect(await draftOf(b)).toMatchObject({ draftId: DRAFT.draftId });

    expect(await request(a, "POST", lockUrl(ID.n22), adopt(DRAFT.draftId))).toEqual(mine);
    expect(await draftOf(b)).toBeNull();
    expect((await openNode(b, ID.n22)).resultLock).toBe("other_window");
    expect(await request(b, "POST", lockUrl(ID.n22), adopt(null))).toEqual(locked("other_window"));
    // Without an AI draft, adopt with null goes through for the holder, again.
    expect(await request(a, "POST", lockUrl(ID.n22), adopt(null))).toEqual(mine);

    expect(await checksums(projectFolder)).toEqual(before);
    expect(t!.errorLines).toEqual([]);
    expect(await errorLog()).toBe("");
    a.close();
    b.close();
  });

  it("F-ADO-06, F-DIS-05: a vanished AI draft is 409 ai_draft_gone for adopt and review_ai_draft; nothing changes", async () => {
    const [a, b] = [await openWindow(t!.port), await openWindow(t!.port)];
    expect(await request(a, "POST", lockUrl(ID.n22), adopt(DRAFT.draftId))).toEqual(gone);
    expect(await request(a, "POST", lockUrl(ID.n22), { purpose: "review_ai_draft", aiDraftId: DRAFT.draftId })).toEqual(gone);
    t!.aiDraftStore.set(PLAN_ID, ID.n22, DRAFT);
    expect(await request(b, "POST", lockUrl(ID.n22), { purpose: "review_ai_draft", aiDraftId: OLD_DRAFT_ID })).toEqual(gone);
    expect((await openNode(a, ID.n22)).resultLock).toBe("free");
    expect(await request(b, "POST", lockUrl(ID.n22), { purpose: "review_ai_draft", aiDraftId: DRAFT.draftId })).toEqual(mine);
    expect(await draftOf(a)).toMatchObject({ draftId: DRAFT.draftId });
    expect(t!.errorLines).toEqual([]);
    expect(await errorLog()).toBe("");
    a.close();
    b.close();
  });

  it("F-DIS-03: DELETE …/result-lock {discardAiDraftId} deletes the draft only for the holder with the current id; else 409 without change", async () => {
    const [a, b] = [await openWindow(t!.port), await openWindow(t!.port)];
    t!.aiDraftStore.set(PLAN_ID, ID.n22, DRAFT);
    expect(await request(a, "POST", lockUrl(ID.n22), { purpose: "review_ai_draft", aiDraftId: DRAFT.draftId })).toEqual(mine);
    const before = await checksums(projectFolder);

    expect(await request(b, "DELETE", lockUrl(ID.n22), { discardAiDraftId: DRAFT.draftId })).toEqual(locked("other_window"));
    expect(await request(a, "DELETE", lockUrl(ID.n22), { discardAiDraftId: OLD_DRAFT_ID })).toEqual(gone);
    expect(await draftOf(b)).toMatchObject({ draftId: DRAFT.draftId });
    expect((await openNode(b, ID.n22)).resultLock).toBe("other_window");

    expect(await request(a, "DELETE", lockUrl(ID.n22), { discardAiDraftId: DRAFT.draftId })).toEqual({ status: 200, body: {} });
    expect(await draftOf(b)).toBeNull();
    expect((await openNode(b, ID.n22)).resultLock).toBe("free");
    expect(await request(b, "POST", lockUrl(ID.n22), { purpose: "edit" })).toEqual(mine);

    expect(await checksums(projectFolder)).toEqual(before);
    expect(t!.errorLines).toEqual([]);
    expect(await errorLog()).toBe("");
    a.close();
    b.close();
  });

  it("404 and 400 for the purpose bodies", async () => {
    const a = await openWindow(t!.port);
    expect((await request(a, "POST", lockUrl("01JDQ7Z8M3A6Y2W4X5V7T9S8Z9"), adopt(null))).status).toBe(404);
    expect((await request(a, "POST", lockUrl(ID.n22), { purpose: "adopt" })).status).toBe(400);
    expect((await openNode(a, ID.n22)).resultLock).toBe("free");
    a.close();
  });
});
