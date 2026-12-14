import fsp from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AREA_GITIGNORE_CONTENT } from "../../src/server/area/area-initializer";
import { startRamifold, type RunningRamifold } from "../helpers/ramifold-process";
import { createTempProject, type TempProject } from "../helpers/temp-project";

// Chats stay out of Git, plan data can be versioned (REQ-050, TechSpec 2.14; task #152): the built Ramifold with the
// simulated Claude Code creates a plan with chats, result versions and PLAN.md over the API; real `git status` then
// shows the plan data but no chat, nothing of local/ and no *.tmp-* file. AC-REQ-050-01, AC-REQ-050-02, DER-68-01,
// DER-68-02.

let projects: TempProject[] = [];
afterEach(async () => {
  await Promise.all(projects.map((project) => project.cleanup()));
  projects = [];
});

async function tempProject(options: { git?: boolean } = {}): Promise<TempProject> {
  const project = await createTempProject(options);
  projects.push(project);
  return project;
}

type Api = {
  call(method: "GET" | "POST" | "PUT", url: string, body?: unknown): Promise<Record<string, unknown>>;
  /** Sends a chat message and waits until the answer of the simulated Claude Code is finished. */
  chat(planId: string, nodeId: string, text: string): Promise<void>;
};

/** Runs `use` against a started Ramifold with one window (real SSE connection), then stops the instance. */
async function withRamifold<T>(folder: string, use: (api: Api) => Promise<T>): Promise<T> {
  const running: RunningRamifold = await startRamifold({ folder, env: { RAMIFOLD_FAKE_SCENARIO: "demo" } });
  const finished = new Set<string>();
  let request: http.ClientRequest | undefined;
  try {
    const { instanceId } = (await (await fetch(`${running.url}/api/instance`)).json()) as { instanceId: string };
    const windowId = await new Promise<string>((resolve, reject) => {
      request = http.get({ host: "127.0.0.1", port: running.port, path: "/api/events" }, (res) => {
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
            if (name === "ai_request_finished") finished.add(data!.requestId!);
          }
        });
      });
      request.on("error", reject);
    });
    const call: Api["call"] = async (method, url, body) => {
      const response = await fetch(`${running.url}${url}`, {
        method,
        headers: {
          "x-ramifold-instance": instanceId,
          "x-ramifold-window": windowId,
          ...(method === "GET" ? {} : { "content-type": "application/json", "x-ramifold-request-id": crypto.randomUUID() }),
        },
        body: method === "GET" ? undefined : JSON.stringify(body),
      });
      const json = (await response.json()) as Record<string, unknown>;
      expect(response.ok, `${method} ${url}: ${response.status} ${JSON.stringify(json)}`).toBe(true);
      return json;
    };
    const chat: Api["chat"] = async (planId, nodeId, text) => {
      const { requestId } = await call("POST", `/api/plans/${planId}/nodes/${nodeId}/chat/messages`, { text });
      await vi.waitFor(() => expect(finished.has(requestId as string)).toBe(true), { timeout: 15_000, interval: 20 });
    };
    return await use({ call, chat });
  } finally {
    request?.destroy();
    await running.stop();
  }
}

type PlanFiles = { planId: string; rootNodeId: string; nodeId: string; versions: string[] };

/** A plan with two nodes, chats in both, two result versions and the export document PLAN.md. */
async function createPlanWithChats(folder: string): Promise<PlanFiles> {
  return withRamifold(folder, async ({ call, chat }) => {
    await call("PUT", "/api/consent", { confirmed: true });
    const { planId, rootNodeId } = (await call("POST", "/api/plans", { title: "Eigenes produktives RAG", objective: "" })) as {
      planId: string;
      rootNodeId: string;
    };
    const { nodeId } = (await call("POST", `/api/plans/${planId}/nodes`, { parentId: rootNodeId, title: "Retrieval", objective: "" })) as {
      nodeId: string;
    };
    await chat(planId, rootNodeId, "Wie gehen wir vor?");
    await chat(planId, nodeId, "Brauchen wir eine hybride Suche?");
    const versions: string[] = [];
    for (const [status, basis] of [["concept", "empty"], ["fixed", "saved"]] as const) {
      const saved = await call("POST", `/api/plans/${planId}/nodes/${nodeId}/results`, { status, content: `Hybride Suche (${status})`, basis, aiDraftId: null });
      versions.push((saved.result as { versionId: string }).versionId);
    }
    await call("POST", `/api/plans/${planId}/export`, {});
    return { planId, rootNodeId, nodeId, versions };
  });
}

/** `git status` as sorted porcelain lines, with every untracked file listed on its own. */
async function gitStatus(project: TempProject): Promise<string[]> {
  return (await project.git("status", "--porcelain", "--untracked-files=all")).split("\n").filter(Boolean).sort();
}

const planFile = (planId: string, relPath: string) => `.ramifold/plans/${planId}/${relPath}`;

/** The plan data Git must offer: area files, plan.json, node files, result versions and the export document. */
function versionedFiles({ planId, rootNodeId, nodeId, versions }: PlanFiles): string[] {
  return [
    ".ramifold/.gitignore",
    ".ramifold/area.json",
    planFile(planId, "PLAN.md"),
    planFile(planId, `nodes/${nodeId}.json`),
    planFile(planId, `nodes/${rootNodeId}.json`),
    planFile(planId, "plan.json"),
    ...versions.map((version) => planFile(planId, `results/${nodeId}/${version}.json`)),
  ].sort();
}

/** The chat files really exist on disk, so their absence in `git status` is no empty proof. */
async function expectChatsOnDisk(project: TempProject, planId: string): Promise<void> {
  const chats = await fsp.readdir(path.join(project.dir, planFile(planId, "chats")));
  expect(chats).toHaveLength(2);
  expect(chats.every((name) => name.endsWith(".jsonl"))).toBe(true);
}

describe("REQ-050: chats stay out of Git, plan data can be versioned (built server, real git)", () => {
  it("AC-REQ-050-01, DER-68-02: git status shows plan.json, node, result, version and export files as new or changed, never chats/, local/ or *.tmp-*", async () => {
    const project = await tempProject({ git: true });
    const plan = await createPlanWithChats(project.dir);
    await expectChatsOnDisk(project, plan.planId);
    // Machine-local files exist (consent, sessions, lock folder) and a left-over temp file in the plan.
    expect(await fsp.readdir(path.join(project.dir, ".ramifold/local"))).toEqual(expect.arrayContaining([".gitignore", "consent.json", "sessions.json", "tmp"]));
    await fsp.writeFile(path.join(project.dir, planFile(plan.planId, "PLAN.md.tmp-1a2b3c4d")), "partial");

    expect(await gitStatus(project)).toEqual(versionedFiles(plan).map((file) => `?? ${file}`));

    // Committed and changed again: the changed export and the new version appear, the grown chat does not.
    await project.git("add", "-A");
    await project.git("commit", "--quiet", "-m", "plan");
    expect((await project.git("ls-files")).split("\n").filter((file) => /chats\/|local\/|\.tmp-/.test(file))).toEqual([]);
    const version = await withRamifold(project.dir, async ({ call, chat }) => {
      await chat(plan.planId, plan.nodeId, "Und das Reranking?");
      const saved = await call("POST", `/api/plans/${plan.planId}/nodes/${plan.nodeId}/results`, { status: "fixed", content: "Mit Reranking", basis: "saved", aiDraftId: null });
      await call("POST", `/api/plans/${plan.planId}/export`, {});
      return (saved.result as { versionId: string }).versionId;
    });

    expect(await gitStatus(project)).toEqual(
      [` M ${planFile(plan.planId, "PLAN.md")}`, `?? ${planFile(plan.planId, `results/${plan.nodeId}/${version}.json`)}`].sort(),
    );
  }, 60_000);

  it("AC-REQ-050-02: a project folder without Git, versioned afterwards with git init, shows no chat file", async () => {
    const project = await tempProject();
    const plan = await createPlanWithChats(project.dir);
    await expectChatsOnDisk(project, plan.planId);

    await project.git("init", "--quiet", "--initial-branch=main");

    expect(await gitStatus(project)).toEqual(versionedFiles(plan).map((file) => `?? ${file}`));
  }, 60_000);
});

describe("DER-68-01: the ignore files of the Ramifold area (TechSpec 2.14)", () => {
  it("a freshly created area has .ramifold/.gitignore with the comment and the three lines and local/.gitignore with *", async () => {
    const project = await tempProject({ git: true });
    await withRamifold(project.dir, async () => undefined);

    const gitignore = await fsp.readFile(path.join(project.dir, ".ramifold/.gitignore"), "utf8");
    expect(gitignore).toBe(AREA_GITIGNORE_CONTENT);
    expect(gitignore.split("\n")).toEqual([
      '# Created once by Ramifold. Delete the line "plans/*/chats/" to include chats in Git.',
      "local/",
      "*.tmp-*",
      "plans/*/chats/",
      "",
    ]);
    expect(await fsp.readFile(path.join(project.dir, ".ramifold/local/.gitignore"), "utf8")).toBe("*\n");
  });

  it("an existing .gitignore stays unchanged at the start: the planner's own in the project and a changed one of the area", async () => {
    const project = await tempProject({ git: true });
    const own = "node_modules/\n# no trailing newline";
    await fsp.writeFile(path.join(project.dir, ".gitignore"), own);
    await withRamifold(project.dir, async () => undefined);
    expect(await fsp.readFile(path.join(project.dir, ".gitignore"), "utf8")).toBe(own);

    // The planner deleted the chats line to include chats in Git; later starts keep the file byte for byte.
    const changed = AREA_GITIGNORE_CONTENT.replace("plans/*/chats/\n", "");
    await fsp.writeFile(path.join(project.dir, ".ramifold/.gitignore"), changed);
    await withRamifold(project.dir, async () => undefined);

    expect(await fsp.readFile(path.join(project.dir, ".ramifold/.gitignore"), "utf8")).toBe(changed);
    expect(await fsp.readFile(path.join(project.dir, ".gitignore"), "utf8")).toBe(own);
  });
});
