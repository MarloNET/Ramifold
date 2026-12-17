import path from "node:path";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

// Negative tests of the import rules (TechSpec 4.1, 2.15, 2.16; FIND-026). The files need not exist.
const eslint = new ESLint({ cwd: path.resolve(import.meta.dirname, "../..") });

async function restrictedImportErrors(filePath: string, code: string): Promise<number> {
  const [result] = await eslint.lintText(code, { filePath });
  return result!.messages.filter((m) => m.ruleId === "no-restricted-imports").length;
}

describe("ESLint import rules", () => {
  it.each([
    ["a route imports a service from src/server/plan", "src/server/http/routes/x-routes.ts", 'import { PlanRegistry } from "../../plan/plan-registry";'],
    ["web imports from src/server", "src/web/screens/x/X.tsx", 'import { newId } from "../../../server/ids";'],
    ["shared imports from src/web", "src/shared/x.ts", 'import { messages } from "../web/text/messages";'],
    ["a module outside area uses node:fs", "src/server/plan/x.ts", 'import fsp from "node:fs/promises";'],
    ["http uses fs", "src/server/http/x.ts", 'import { readFileSync } from "fs";'],
    ["events imports http", "src/server/events/x.ts", 'import { createHttpApp } from "../http/create-http-app";'],
    ["agent imports plan", "src/server/agent/x.ts", 'import { PlanService } from "../plan/plan-service";'],
    // Direction of dependencies (TechSpec 4.1, CR-165-02): http reaches area, agent and context only via plan-service.
    ["http imports area", "src/server/http/routes/x-routes.ts", 'import { AreaStore } from "../../area/area-store";'],
    ["http imports agent", "src/server/http/x.ts", 'import { AgentRunner } from "../agent/agent-runner";'],
    ["http imports context", "src/server/http/x.ts", 'import { buildContext } from "../context/context-builder";'],
    ["plan imports http", "src/server/plan/x.ts", 'import { createHttpApp } from "../http/create-http-app";'],
    ["area imports http", "src/server/area/x.ts", 'import { errorBody } from "../http/http-error-mapper";'],
    ["area imports plan", "src/server/area/x.ts", 'import { PlanService } from "../plan/plan-service";'],
    ["area imports events", "src/server/area/x.ts", 'import { WindowHub } from "../events/window-hub";'],
    ["agent imports http", "src/server/agent/x.ts", 'import { errorBody } from "../http/http-error-mapper";'],
    ["agent imports events", "src/server/agent/claude-code/x.ts", 'import { WindowHub } from "../../events/window-hub";'],
    ["context imports http", "src/server/context/x.ts", 'import { errorBody } from "../http/http-error-mapper";'],
    ["context imports plan", "src/server/context/x.ts", 'import { PlanService } from "../plan/plan-service";'],
    ["context imports events", "src/server/context/x.ts", 'import { WindowHub } from "../events/window-hub";'],
    ["context does I/O", "src/server/context/x.ts", 'import { spawn } from "node:child_process";'],
    ["lucide-react outside Icon.tsx", "src/web/components/X.tsx", 'import { X } from "lucide-react";'],
    ["Icon.tsx imports the alias TriangleAlert", "src/web/components/Icon.tsx", 'import { TriangleAlert } from "lucide-react";'],
    ["Icon.tsx imports the alias Trash2", "src/web/components/Icon.tsx", 'import { Trash2 } from "lucide-react";'],
    // Only ClaudeCodeAdapter knows Claude Code; everything else uses AgentPort (REQ-065 no. 8, TechSpec 2.6).
    ["agent-gateway imports the Claude Code adapter", "src/server/agent/agent-gateway.ts", 'import { ClaudeCodeAdapter } from "./claude-code/claude-code-adapter";'],
    ["plan imports claude-args", "src/server/plan/x.ts", 'import { buildClaudeArgs } from "../agent/claude-code/claude-args";'],
    ["context imports the stream parser", "src/server/context/x.ts", 'import { StreamJsonParser } from "../agent/claude-code/stream-json-parser";'],
    ["area imports the version check", "src/server/area/x.ts", 'import { checkClaudeVersion } from "../agent/claude-code/version-check";'],
    ["startup imports the failure classifier", "src/server/startup/x.ts", 'import { classifyAgentFailure } from "../agent/claude-code/failure-classifier";'],
  ])("fails when %s", async (_name, filePath, code) => {
    expect(await restrictedImportErrors(filePath, code)).toBe(1);
  });

  it.each([
    ["a route imports plan-service", "src/server/http/routes/x-routes.ts", 'import { PlanService } from "../../plan/plan-service";'],
    ["a route imports events", "src/server/http/routes/x-routes.ts", 'import { WindowHub } from "../../events/window-hub";'],
    ["plan-service imports area", "src/server/plan/plan-service.ts", 'import { AreaStore } from "../area/area-store";'],
    ["plan imports events", "src/server/plan/x.ts", 'import { WindowHub } from "../events/window-hub";'],
    ["area uses node:fs", "src/server/area/x.ts", 'import fsp from "node:fs/promises";'],
    ["web imports src/shared", "src/web/x.ts", 'import { codes } from "../shared/codes";'],
    ["the composition root wires the Claude Code adapter", "src/server/ramifold-server.ts", 'import { ClaudeCodeAdapter } from "./agent/claude-code/claude-code-adapter";'],
    ["the adapter imports its own folder", "src/server/agent/claude-code/claude-code-adapter.ts", 'import { buildClaudeArgs } from "./claude-args";'],
    ["agent-gateway imports AgentPort", "src/server/agent/agent-gateway.ts", 'import type { AgentPort } from "./agent-port";'],
    ["Icon.tsx imports canonical exports", "src/web/components/Icon.tsx", 'import { TriangleExclamationPoint, Trash } from "lucide-react";'],
  ])("allows that %s", async (_name, filePath, code) => {
    expect(await restrictedImportErrors(filePath, code)).toBe(0);
  });
});

// Browser storage only in layoutSettingsStore (TechSpec 2.19 "Layout-Einstellungen", 4.1; task #368).
async function storageErrors(filePath: string, code: string): Promise<number> {
  const [result] = await eslint.lintText(code, { filePath });
  return result!.messages.filter((m) => m.ruleId === "no-restricted-globals" || m.ruleId === "no-restricted-properties").length;
}

describe("ESLint browser storage rules", () => {
  it.each([
    ["localStorage as a global", "src/web/screens/x/X.tsx", 'localStorage.getItem("a");'],
    ["sessionStorage as a global", "src/web/state/x.ts", 'sessionStorage.setItem("a", "b");'],
    ["window.localStorage", "src/web/x.ts", 'window.localStorage.getItem("a");'],
    ["window.sessionStorage", "src/web/components/X.tsx", "const s = window.sessionStorage;"],
    ["globalThis.localStorage", "src/web/x.ts", "const s = globalThis.localStorage;"],
  ])("fails in src/web when it uses %s", async (_name, filePath, code) => {
    expect(await storageErrors(filePath, code)).toBe(1);
  });

  it("allows layout-settings-store.ts to use window.localStorage", async () => {
    expect(await storageErrors("src/web/state/layout-settings-store.ts", 'window.localStorage.getItem("a"); localStorage.setItem("a", "b");')).toBe(0);
  });
});
