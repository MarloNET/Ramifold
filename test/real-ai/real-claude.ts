import { execFileSync } from "node:child_process";
import fsp from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { areaPaths } from "../../src/server/area/area-paths";
import { expect } from "../e2e/fixtures";

export const ANSWER_TIMEOUT_MS = 300_000;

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

/**
 * Sends the message in the open node and waits for the end of its answer; returns the answer text saved in the chat of `nodeId`.
 * With `submit` the message is sent another way, for example with "Send answers" (#558); `text` is then only for the protocol.
 */
export async function ask(
  page: Page,
  chat: { projectDir: string; planId: string; nodeId: string; claudeVersion: string },
  text: string,
  submit = async () => {
    await page.getByRole("textbox", { name: "Message" }).fill(text);
    await page.getByRole("button", { name: "Send", exact: true }).click();
  },
): Promise<string> {
  const messages = page.getByRole("log").locator(".chat-message");
  const before = await messages.count();
  await submit();
  await expect(messages).toHaveCount(before + 2);
  await expect(page.getByRole("button", { name: "Stop" })).toHaveCount(0, { timeout: ANSWER_TIMEOUT_MS });
  const chatsDir = path.join(areaPaths(chat.projectDir).planDir(chat.planId), "chats");
  const chats = await Promise.all(
    (await fsp.readdir(chatsDir)).map(async (file) =>
      (await fsp.readFile(path.join(chatsDir, file), "utf8"))
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line) as { t: string; id: string; nodeId?: string; text?: string; status?: string }),
    ),
  );
  const events = chats.find(([header]) => header!.nodeId === chat.nodeId)!;
  // A proposed change of the result stands after it (#547).
  const end = events.findLast((event) => event.t === "ai_end")!;
  const answer = events.filter((event) => event.t === "ai_text" && event.id === end.id).map((event) => event.text).join("");
  console.log(`PROTOCOL ${JSON.stringify({ date: new Date().toISOString(), claudeCode: chat.claudeVersion, question: text, answer }, null, 2)}`);
  expect(end, "the AI answer ended complete").toMatchObject({ t: "ai_end", status: "complete" });
  return answer;
}
