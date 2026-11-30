import http from "node:http";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startRamifold, type RunningRamifold } from "../helpers/ramifold-process";
import { createTempProject, type TempProject } from "../helpers/temp-project";
import { connectedEventSchema, type ConnectedEvent } from "../../src/shared/sse-events";

// Start step 8 (TechSpec 2.1, 2.6, REQ-004): the check of Claude Code runs after TERM-001 without delaying the start;
// a negative finding prints TERM-004 or TERM-005 and Ramifold keeps running.

const TERM_004 = "Warning: Claude Code was not found. AI features will not work until it is installed.\n";
const TERM_005 = 'Warning: Claude Code is too old (need v2.1.248 or newer). Run "claude update". AI features will not work until then.\n';

let project: TempProject;
let running: RunningRamifold | undefined;
beforeEach(async () => (project = await createTempProject()));
afterEach(async () => {
  await running?.stop();
  running = undefined;
  await project.cleanup();
});

async function expectStillRunning(instance: RunningRamifold) {
  const response = await fetch(`${instance.url}/api/instance`);
  expect(response.status).toBe(200);
}

describe("check of Claude Code at the start", () => {
  it("DER-35-02: prints TERM-004 when Claude Code is not found (RAMIFOLD_CLAUDE_CMD=/nicht/vorhanden) and keeps running", async () => {
    running = await startRamifold({ folder: project.dir, env: { RAMIFOLD_CLAUDE_CMD: "/nicht/vorhanden" } });
    await vi.waitFor(() => expect(running!.stderr()).toBe(TERM_004), { timeout: 10_000 });
    await expectStillRunning(running);
  });

  it("DER-35-02: prints TERM-005 when Claude Code is too old (scenario version_old) and keeps running", async () => {
    running = await startRamifold({ folder: project.dir, env: { RAMIFOLD_FAKE_SCENARIO: "version_old" } });
    await vi.waitFor(() => expect(running!.stderr()).toBe(TERM_005), { timeout: 10_000 });
    await expectStillRunning(running);
  });

  it("prints no warning when Claude Code is recent enough", async () => {
    running = await startRamifold({ folder: project.dir, env: { RAMIFOLD_FAKE_SCENARIO: "demo" } });
    await vi.waitFor(() => expect(running!.stdout()).toContain("Simulated mode"));
    await new Promise((resolve) => setTimeout(resolve, 1500));
    expect(running.stderr()).toBe("");
  });

  it("treats RAMIFOLD_CLAUDE_CMD as simulated mode (TERM-012)", async () => {
    running = await startRamifold({ folder: project.dir, env: { RAMIFOLD_AGENT: undefined, RAMIFOLD_CLAUDE_CMD: "/nicht/vorhanden" } });
    await vi.waitFor(() => expect(running!.stdout()).toContain("Simulated mode: AI answers are simulated and do not come from a real AI.\n"));
    const info = (await (await fetch(`${running.url}/api/instance`)).json()) as { simulated: boolean };
    expect(info.simulated).toBe(true);
  });
});

/** Opens GET /api/events and resolves with the data of the first event `connected`. */
function firstConnected(instance: RunningRamifold): Promise<ConnectedEvent> {
  return new Promise((resolve, reject) => {
    const req = http.get(`${instance.url}/api/events`, (res) => {
      let buffer = "";
      res.setEncoding("utf8").on("data", (chunk: string) => {
        buffer += chunk;
        const match = /event: connected\ndata: (.*)\n\n/.exec(buffer);
        if (!match) return;
        req.destroy();
        resolve(connectedEventSchema.parse(JSON.parse(match[1]!)));
      });
    });
    req.once("error", reject);
  });
}

describe("finding of the start in `connected` (TechSpec 2.2, 2.6)", () => {
  it.each([
    ["not_found", { RAMIFOLD_CLAUDE_CMD: "/nicht/vorhanden" }, { status: "not_found", version: null }],
    ["too_old", { RAMIFOLD_FAKE_SCENARIO: "version_old" }, { status: "too_old", version: "2.1.247" }],
    ["ok", { RAMIFOLD_FAKE_SCENARIO: "demo" }, { status: "ok", version: "2.1.300" }],
  ] as const)("a window connecting right after the start gets agent %s", async (_status, env, agent) => {
    running = await startRamifold({ folder: project.dir, env });
    expect((await firstConnected(running)).agent).toEqual(agent);
  });
});
