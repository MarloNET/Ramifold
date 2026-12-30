import { execFileSync } from "node:child_process";

/** Fails with a clear message unless the real Claude Code is on the PATH and logged in; returns its version. */
export function realClaudeVersion(): string {
  if (process.env.RAMIFOLD_AGENT === "fake") {
    throw new Error("The real-AI proof needs the real Claude Code: RAMIFOLD_AGENT=fake selects fake-claude. Unset RAMIFOLD_AGENT.");
  }
  const custom = process.env.RAMIFOLD_CLAUDE_CMD?.trim();
  const program = custom ? custom.split(/\s+/)[0]! : "claude";
  let version: string;
  try {
    version = execFileSync(program, ["--version"], { encoding: "utf8", timeout: 30_000 }).trim();
  } catch (error) {
    throw new Error(
      `Claude Code not found: "${program} --version" failed (${(error as Error).message.split("\n")[0]}). ` +
        "The real-AI proof needs Claude Code from v2.1.248, installed and logged in (Architecture Baseline section 11).",
      { cause: error },
    );
  }
  if (custom) {
    throw new Error(`The real-AI proof runs only with the real Claude Code from the PATH: RAMIFOLD_CLAUDE_CMD ("${custom}") makes Ramifold use a simulated agent. Unset it.`);
  }
  let loggedIn = false;
  try {
    loggedIn = (JSON.parse(execFileSync("claude", ["auth", "status"], { encoding: "utf8", timeout: 30_000 })) as { loggedIn?: unknown }).loggedIn === true;
  } catch {
    // Not logged in, or an older Claude Code without `auth status`: reported below.
  }
  if (!loggedIn) throw new Error(`Claude Code ${version} is not logged in ("claude auth status"). Log in with "claude" and run again.`);
  return version;
}
