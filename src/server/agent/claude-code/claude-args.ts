import path from "node:path";
import { areaPaths } from "../../area/area-paths";
import { SESSION_ID_PATTERN } from "../../area/file-schemas";
import type { AgentRunFile, AgentRunSpec, AgentSession } from "../agent-port";
import type { ToolPolicy } from "../tool-policy";

// Policy and run -> argument list and settings of Claude Code (TechSpec 2.6, 2.15; REQ-024, REQ-025).
// Everything except `--resume`/`--fork-session` at the end comes only from the policy, never from the session.

/** Write, delete and command tools, always denied (REQ-024, AC-REQ-024-03). */
const DENIED_TOOLS = ["Edit", "Write", "Bash", "NotebookEdit"] as const;

export type ClaudeSettings = {
  permissions: {
    allow: string[];
    deny: string[];
    blockReadsOutsideWorkingDirectories: boolean;
  };
};

export type ClaudeRun = { requestId: string; projectFolder: string; context: string; session: AgentSession; resultTool: AgentRunSpec["resultTool"] };

export type ClaudeArgs = {
  args: string[];
  settings: ClaudeSettings;
  /** `<requestId>.settings.json`, `.context.md` and `.mcp.json` (the only place of the token); written by LocalStateFiles to `local/tmp/` (N-07). */
  files: AgentRunFile[];
};

const REQUEST_ID_PATTERN = /^[0-9A-HJKMNP-TV-Z]{26}$/;

/** Throws on an invalid request or session id before anything else (TechSpec 2.6, N-08). */
export function buildClaudeArgs(policy: ToolPolicy, run: ClaudeRun): ClaudeArgs {
  // The request id becomes part of file names and paths; checked before any of them is built.
  if (!REQUEST_ID_PATTERN.test(run.requestId)) throw new Error("Invalid request id; expected a ULID.");
  const resume = sessionArgs(run.session);
  const settingsName = `${run.requestId}.settings.json`;
  const contextName = `${run.requestId}.context.md`;
  const mcpName = `${run.requestId}.mcp.json`;
  const tmp = areaPaths(run.projectFolder).localTmp;
  const tools = policy.allowedTools.join(",");
  const args = [
    "-p",
    ...["--output-format", "stream-json", "--verbose", "--include-partial-messages"],
    "--restricted",
    ...["--tools", tools],
    ...["--allowedTools", [...policy.allowedTools, ...policy.ramifoldTools].join(",")],
    ...["--permission-mode", "dontAsk"],
    // Only the server of this file, never one of the planner.
    ...["--mcp-config", path.join(tmp, mcpName)],
    "--strict-mcp-config",
    "--disable-slash-commands",
    ...["--settings", path.join(tmp, settingsName)],
    ...["--append-system-prompt-file", path.join(tmp, contextName)],
    ...resume,
  ];
  const settings: ClaudeSettings = {
    permissions: {
      allow: [...policy.allowedTools],
      deny: [...policy.deniedReadPaths.map((relative) => `Read(./${relative})`), ...DENIED_TOOLS],
      blockReadsOutsideWorkingDirectories: policy.readScope === "project_folder",
    },
  };
  const { url, token } = run.resultTool;
  const mcp = { mcpServers: { ramifold: { type: "http", url, headers: { Authorization: `Bearer ${token}` } } } };
  const files: AgentRunFile[] = [
    { name: settingsName, content: JSON.stringify(settings) },
    { name: contextName, content: run.context },
    { name: mcpName, content: JSON.stringify(mcp), private: true },
  ];
  return { args, settings, files };
}

function sessionArgs(session: AgentSession): string[] {
  if (session.mode === "new") return [];
  // Never passed: an invalid id could be read as an option (LocalStateFiles treats it as missing).
  if (!SESSION_ID_PATTERN.test(session.sessionId)) throw new Error("Invalid session id; it is never passed to Claude Code.");
  return session.mode === "resume" ? ["--resume", session.sessionId] : ["--resume", session.sessionId, "--fork-session"];
}
