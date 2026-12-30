import fsp from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest as test } from "../e2e/fixtures";
import { realClaudeVersion } from "./real-claude";

// Proof with the real Claude Code that the AI knows the outline of the whole plan (#527): the nodes of other branches,
// the position of the current node over all levels, and a change in another branch in the same session. Three AI
// requests. Never with fake-claude: RAMIFOLD_AGENT and RAMIFOLD_CLAUDE_CMD are removed from the environment.

test.use({ ramifoldEnv: { RAMIFOLD_AGENT: undefined, RAMIFOLD_CLAUDE_CMD: undefined } });

const ANSWER_TIMEOUT_MS = 300_000;

let claudeVersion = "";
test.beforeAll(() => {
  claudeVersion = realClaudeVersion();
});

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9Q0P1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9Q000",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9Q010",
  n11: "01JDQ7Z8M3A6Y2W4X5V7T9Q011",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9Q020",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9Q021",
  n22: "01JDQ7Z8M3A6Y2W4X5V7T9Q022",
  n211: "01JDQ7Z8M3A6Y2W4X5V7T9Q023",
  n2111: "01JDQ7Z8M3A6Y2W4X5V7T9Q024",
};
const AT = "2026-12-30T09:00:00.000Z";

async function seed(projectDir: string) {
  await writeSeedArea(projectDir);
  await writeSeedPlan(projectDir, {
    planId: PLAN_ID,
    createdAt: AT,
    nodes: [
      { id: ID.root, parentId: null, title: "Lagerverwaltung", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Wareneingang", position: "a0" },
      { id: ID.n11, parentId: ID.n1, title: "Prüfung", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Kennzeichnung", position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Etiketten", position: "a0" },
      { id: ID.n22, parentId: ID.n2, title: "Drucker", position: "a1" },
      { id: ID.n211, parentId: ID.n21, title: "Formate", position: "a0" },
      { id: ID.n2111, parentId: ID.n211, title: "Schriftgrößen", position: "a0" },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9Q0V1", nodeId: ID.n1, status: "fixed", content: "Annahme an Tor 1.", createdAt: AT }],
  });
  const { local, consentJson } = areaPaths(projectDir);
  await fsp.mkdir(local, { recursive: true });
  await fsp.writeFile(consentJson, JSON.stringify({ confirmedAt: AT, noticeVersion: 1 }));
}

/** Sends the message in the open node and waits for the end of its answer; returns the saved answer text. */
async function ask(page: Page, projectDir: string, text: string): Promise<string> {
  const messages = page.getByRole("log").locator(".chat-message");
  const before = await messages.count();
  await page.getByRole("textbox", { name: "Message" }).fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(messages).toHaveCount(before + 2);
  await expect(page.getByRole("button", { name: "Stop" })).toHaveCount(0, { timeout: ANSWER_TIMEOUT_MS });
  const chatsDir = path.join(areaPaths(projectDir).planDir(PLAN_ID), "chats");
  const [chatFile] = await fsp.readdir(chatsDir);
  const events = (await fsp.readFile(path.join(chatsDir, chatFile!), "utf8"))
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as { t: string; id: string; text?: string; status?: string });
  const end = events.at(-1)!;
  const answer = events.filter((event) => event.t === "ai_text" && event.id === end.id).map((event) => event.text).join("");
  console.log(`PROTOCOL ${JSON.stringify({ date: new Date().toISOString(), claudeCode: claudeVersion, question: text, answer }, null, 2)}`);
  expect(end, "the AI answer ended complete").toMatchObject({ t: "ai_end", status: "complete" });
  return answer;
}

async function sessionId(projectDir: string): Promise<string> {
  const file = JSON.parse(await fsp.readFile(areaPaths(projectDir).sessionsJson, "utf8")) as { sessions: Record<string, { sessionId: string }> };
  return Object.values(file.sessions)[0]!.sessionId;
}

/** Renames a node from another window; the open page and its chat stay as they are. */
async function renameNode(page: Page, nodeId: string, title: string) {
  const status = await page.evaluate(
    async ({ url, title }) => {
      const { instanceId } = (await (await fetch("/api/instance")).json()) as { instanceId: string };
      const events = new EventSource("/api/events");
      const windowId = await new Promise<string>((resolve) =>
        events.addEventListener("connected", (event) => resolve((JSON.parse((event as MessageEvent).data) as { windowId: string }).windowId)),
      );
      const response = await fetch(url, {
        method: "PATCH",
        headers: { "content-type": "application/json", "x-ramifold-instance": instanceId, "x-ramifold-window": windowId, "x-ramifold-request-id": crypto.randomUUID() },
        body: JSON.stringify({ title }),
      });
      events.close();
      return response.status;
    },
    { url: `/api/plans/${PLAN_ID}/nodes/${nodeId}`, title },
  );
  expect(status).toBe(200);
}

test("#527 (real AI): in 2.1 the AI knows all nodes of the plan, the position of its node, and a new title in another branch in the same session", async ({
  page,
  project,
}) => {
  test.setTimeout(3 * ANSWER_TIMEOUT_MS + 60_000);
  await seed(project.dir);
  await page.goto(`/plans/${PLAN_ID}`);
  // The instance runs the real Claude Code, not a simulated agent.
  await expect(page.getByRole("banner").getByText("Simulated AI")).toHaveCount(0);
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.1 Etiketten, No result yet", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.1 Etiketten");

  const nodes = await ask(page, project.dir, "Welche Knoten hat der ganze Plan? Nenne je Knoten Nummer, Titel und den Status wörtlich wie in der Gliederung.");
  for (const part of ["1.1", "Prüfung", "2.1.1.1", "Schriftgrößen", "fixed plan"]) expect(nodes).toContain(part);

  const position = await ask(page, project.dir, "Welche Knoten liegen über, neben und unter dem aktuellen Knoten, über alle Ebenen? Nenne die Titel.");
  for (const title of ["Kennzeichnung", "Drucker", "Formate", "Schriftgrößen"]) expect(position).toContain(title);

  const session = await sessionId(project.dir);
  console.log(`SESSION ${session}`);
  await renameNode(page, ID.n11, "Stichproben");
  const renamed = await ask(page, project.dir, "Wie heißt Knoten 1.1 jetzt?");
  expect(renamed).toContain("Stichproben");
  expect(await sessionId(project.dir)).toBe(session);
});
