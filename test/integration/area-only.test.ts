import fsp from "node:fs/promises";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { checksums } from "../helpers/checksums";
import { startRamifold, type RunningRamifold } from "../helpers/ramifold-process";
import { createTempProject, type TempProject } from "../helpers/temp-project";

// Only the Ramifold area changes, and the area can be copied (task #154, story #70, REQ-052, TechSpec 2.14): the built
// server with the simulated Claude Code runs every flow of Requirements section 5.2 once over HTTP, like the browser
// does. Before and after, the files outside `.ramifold/` and the home folder of the test user are compared by SHA-256
// (AC-REQ-052-01, DER-70-01). Then `.ramifold/` is copied into an empty project folder and started there with another
// home folder; every plan comes back with tree, objectives, results and chats (AC-REQ-052-02).

const AREA = ".ramifold";
const PROJECT_FILES: Record<string, string> = {
  "README.md": "# RAG-Projekt\n\nInterne Dokumente durchsuchen.\n",
  ".gitignore": "node_modules/\n",
  "src/index.ts": 'export const name = "rag";\n',
  "docs/notes.md": "Notizen zum Projekt.\n",
};

type Response = { status: number; body: Record<string, unknown> };
type Client = {
  request(method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", url: string, body?: unknown): Promise<Response>;
  /** Waits until the AI request ended and returns its outcome. */
  finished(requestId: unknown): Promise<string>;
  close(): void;
};

/** A window of the instance: SSE connection for the window id and the end events, and requests with its headers. */
async function connect(instance: RunningRamifold): Promise<Client> {
  const { instanceId } = (await (await fetch(`${instance.url}/api/instance`)).json()) as { instanceId: string };
  const outcomes = new Map<string, string>();
  let events: http.ClientRequest | undefined;
  const windowId = await new Promise<string>((resolve, reject) => {
    events = http.get(`${instance.url}/api/events`, (res) => {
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
          if (name === "ai_request_finished") outcomes.set(data!.requestId!, data!.outcome!);
        }
      });
    });
    events.on("error", reject);
  });
  return {
    async request(method, url, body) {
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
    async finished(requestId) {
      await vi.waitFor(() => expect(outcomes.has(String(requestId))).toBe(true), { timeout: 15_000, interval: 20 });
      return outcomes.get(String(requestId))!;
    },
    close: () => events?.destroy(),
  };
}

/** Checksums of everything below `dir` except the Ramifold area. */
async function outsideArea(dir: string): Promise<Record<string, string>> {
  const sums = await checksums(dir);
  return Object.fromEntries(Object.entries(sums).filter(([key]) => key !== AREA && !key.startsWith(`${AREA}${path.sep}`)));
}

type Tree = Array<{ id: string; number: string | null; title: string }>;
type PlanState = { title: string; tree: unknown; nodes: Record<string, unknown> };

/** Everything the planner sees of every plan: list entry, tree, and per node objective, result, backflow and chat. */
async function plansState(client: Client): Promise<Record<string, PlanState>> {
  const list = await client.request("GET", "/api/plans");
  expect(list.status).toBe(200);
  const plans = list.body.plans as Array<{ planId: string; title: string; unreadable: unknown }>;
  const state: Record<string, PlanState> = {};
  for (const plan of plans) {
    expect(plan.unreadable).toBeNull();
    const view = await client.request("GET", `/api/plans/${plan.planId}`);
    expect(view.status).toBe(200);
    const tree = view.body.nodes as Tree;
    const nodes: Record<string, unknown> = {};
    for (const node of tree) {
      const detail = await client.request("GET", `/api/plans/${plan.planId}/nodes/${node.id}`);
      expect(detail.status).toBe(200);
      const { node: info, result, backflow, chat } = detail.body;
      nodes[node.id] = { node: info, result, backflow, chat };
    }
    state[plan.planId] = { title: plan.title, tree, nodes };
  }
  return state;
}

describe("only the Ramifold area changes and it can be copied (REQ-052, TechSpec 2.14)", () => {
  let project: TempProject;
  let copy: TempProject;
  let scratch: string;
  let homeBefore: Record<string, string>;
  let projectBefore: Record<string, string>;
  let projectAfter: Record<string, string>;
  let homeAfter: Record<string, string>;
  let stateAfterFlows: Record<string, PlanState>;

  beforeAll(async () => {
    project = await createTempProject({ git: true });
    copy = await createTempProject();
    // Home folders of the test user on both computers and the record folder of fake-claude, outside both projects.
    scratch = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-area-only-")));
    for (const dir of ["home", "home-copy", "record"]) await fsp.mkdir(path.join(scratch, dir));
    await fsp.writeFile(path.join(scratch, "home", ".profile"), "# test user\n");
    for (const [file, content] of Object.entries(PROJECT_FILES)) {
      await fsp.mkdir(path.dirname(path.join(project.dir, file)), { recursive: true });
      await fsp.writeFile(path.join(project.dir, file), content);
    }
    await project.git("add", ".");
    await project.git("commit", "--quiet", "-m", "Initial commit");
    projectBefore = await outsideArea(project.dir);
    homeBefore = await checksums(path.join(scratch, "home"));

    const running = await startRamifold({
      folder: project.dir,
      env: { HOME: path.join(scratch, "home"), RAMIFOLD_FAKE_SCENARIO: "demo", RAMIFOLD_FAKE_RECORD_DIR: path.join(scratch, "record") },
    });
    const client = await connect(running);
    try {
      await runAllFlows(client);
      stateAfterFlows = await plansState(client);
    } finally {
      client.close();
      await running.stop();
    }
    projectAfter = await outsideArea(project.dir);
    homeAfter = await checksums(path.join(scratch, "home"));
  }, 120_000);

  afterAll(async () => {
    await project?.cleanup();
    await copy?.cleanup();
    if (scratch) await fsp.rm(scratch, { recursive: true, force: true });
  });

  /** Every flow of Requirements 5.2 once, and the cross-cutting parts that write (data notice, export). */
  async function runAllFlows(client: Client): Promise<void> {
    const ok = (response: Response, status = 200) => {
      expect(response.status, JSON.stringify(response.body)).toBe(status);
      return response.body;
    };
    const finishedComplete = async (response: Response) => expect(await client.finished(ok(response, 202).requestId)).toBe("complete");

    // 1. Instance, plan list, create and open plans; data notice confirmed (REQ-030).
    ok(await client.request("GET", "/api/instance"));
    ok(await client.request("GET", "/api/plans"));
    ok(await client.request("GET", "/api/consent"));
    ok(await client.request("PUT", "/api/consent", { confirmed: true }));
    const rag = ok(await client.request("POST", "/api/plans", { title: "Eigenes produktives RAG", objective: "RAG für interne Dokumente planen" }), 201);
    const second = ok(await client.request("POST", "/api/plans", { title: "Monitoring", objective: "" }), 201);
    const plan = `/api/plans/${rag.planId}`;
    ok(await client.request("GET", plan));
    const node = (id: unknown) => `${plan}/nodes/${id}`;
    const add = async (planUrl: string, parentId: unknown, title: string, objective = "") =>
      ok(await client.request("POST", `${planUrl}/nodes`, { parentId, title, objective }), 201).nodeId;

    // 2. Edit the tree: add, rename, change objective, move among siblings, delete with warning.
    const n1 = await add(plan, rag.rootNodeId, "Datenquellen und Ingestion");
    const n2 = await add(plan, rag.rootNodeId, "Retrival", "Retrieval planen");
    const n21 = await add(plan, n2, "Chunking", "Wie schneiden wir Texte?");
    const n22 = await add(plan, n2, "Embedding-Modell");
    const gone = await add(plan, rag.rootNodeId, "Verworfen");
    await add(plan, gone, "Kind von Verworfen");
    await add(`/api/plans/${second.planId}`, second.rootNodeId, "Metriken", "Welche Metriken brauchen wir?");
    ok(await client.request("PATCH", node(n2), { title: "Retrieval" }));
    ok(await client.request("PATCH", node(n22), { objective: "Welches Embedding-Modell nutzen wir?" }));
    ok(await client.request("POST", `${node(n2)}/move`, { direction: "up" }));
    ok(await client.request("POST", `${node(n2)}/move`, { direction: "down" }));
    ok(await client.request("GET", `${node(gone)}/deletion-impact`));
    ok(await client.request("DELETE", node(gone), {}));

    // 3. and 4. Chat in a node (new and resumed session) and the context the AI gets.
    ok(await client.request("GET", `${node(n22)}/context`));
    await finishedComplete(await client.request("POST", `${node(n22)}/chat/messages`, { text: "Welche Modelle kommen in Frage?" }));
    await finishedComplete(await client.request("POST", `${node(n22)}/chat/messages`, { text: "Und welches ist am günstigsten?" }));
    ok(await client.request("GET", `${node(n22)}/context`));

    // 5. Suggestions for child nodes: accept one changed, discard one, keep the rest.
    await finishedComplete(await client.request("POST", `${node(n1)}/suggestions/request`, {}));
    const suggestions = (ok(await client.request("GET", node(n1))).suggestions ?? []) as Array<{ suggestionId: string; title: string; objective: string }>;
    expect(suggestions.length).toBeGreaterThanOrEqual(3);
    const [accepted, discarded] = suggestions;
    ok(await client.request("POST", `${node(n1)}/suggestions/accept`, { items: [{ ...accepted, title: `${accepted!.title} (geändert)` }] }), 201);
    ok(await client.request("POST", `${node(n1)}/suggestions/discard`, { suggestionIds: [discarded!.suggestionId] }));

    // 6. Concept and fixed plan, AI summary, backflow into the parent.
    const save = async (nodeId: unknown, body: Record<string, unknown>) => {
      ok(await client.request("POST", `${node(nodeId)}/result-lock`, {}));
      ok(await client.request("POST", `${node(nodeId)}/results`, { aiDraftId: null, basis: "empty", ...body }), 201);
      ok(await client.request("DELETE", `${node(nodeId)}/result-lock`, { discardAiDraftId: null }));
    };
    await save(n21, { status: "concept", content: "Absätze mit Überlappung." });
    await finishedComplete(await client.request("POST", `${node(n2)}/summary/request`, { replaceConfirmed: false }));
    const draft = ok(await client.request("GET", node(n2))).aiDraft as { draftId: string; content: string };
    await save(n2, { status: "concept", content: draft.content, basis: "ai_draft", aiDraftId: draft.draftId });
    await save(n21, { status: "fixed", content: "Absätze mit **10 %** Überlappung." });
    await save(n22, { status: "fixed", content: "Wir nutzen bge-m3." });
    const detail2 = ok(await client.request("GET", node(n2)));
    expect((detail2.backflow as unknown[]).length).toBe(2);

    // 7. Export of the whole tree as a Markdown document (REQ-049: inside the area, REQ-052).
    const exported = ok(await client.request("POST", `${plan}/export`, {}));
    expect(String(exported.relativePath).startsWith(`${AREA}/`)).toBe(true);

  }

  it("AC-REQ-052-01, DER-70-01: after all flows of 5.2, files outside .ramifold/ are unchanged, none are new, and the home folder is untouched", () => {
    expect(Object.keys(projectBefore)).toEqual(expect.arrayContaining(Object.keys(PROJECT_FILES)));
    expect(projectAfter).toEqual(projectBefore);
    expect(homeAfter).toEqual(homeBefore);
  });

  it("AC-REQ-052-02: .ramifold/ copied into an empty project folder on another computer shows every plan with tree, objectives, results and chats", async () => {
    // The flows really produced data: two plans, eight nodes, one chat with two answers, three current results.
    expect(Object.keys(stateAfterFlows)).toHaveLength(2);
    const allNodes = Object.values(stateAfterFlows).flatMap((plan) => Object.values(plan.nodes)) as Array<{
      result: unknown;
      chat: { entries: unknown[] };
    }>;
    expect(allNodes).toHaveLength(8);
    expect(allNodes.filter((node) => node.chat.entries.length === 4)).toHaveLength(1);
    expect(allNodes.filter((node) => node.result !== null).length).toBe(3);

    // Another computer: an empty project folder, another home folder, the area copied as files.
    expect(await fsp.readdir(copy.dir)).toEqual([]);
    await fsp.cp(path.join(project.dir, AREA), path.join(copy.dir, AREA), { recursive: true });
    const plansBefore = await checksums(path.join(copy.dir, AREA, "plans"));
    const running = await startRamifold({ folder: copy.dir, env: { HOME: path.join(scratch, "home-copy"), RAMIFOLD_FAKE_SCENARIO: "demo" } });
    const client = await connect(running);
    try {
      expect(await plansState(client)).toEqual(stateAfterFlows);
    } finally {
      client.close();
      await running.stop();
    }
    // Opening changes no plan data; the copy holds every result version and the export document as before.
    expect(await checksums(path.join(copy.dir, AREA, "plans"))).toEqual(plansBefore);
    expect(await checksums(path.join(copy.dir, AREA, "plans"))).toEqual(await checksums(path.join(project.dir, AREA, "plans")));
  }, 60_000);
});
