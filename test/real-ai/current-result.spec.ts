import fsp from "node:fs/promises";
import type { Page } from "@playwright/test";
import { areaPaths } from "../../src/server/area/area-paths";
import { writeSeedArea, writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { expect, ramifoldTest as test } from "../e2e/fixtures";
import { ANSWER_TIMEOUT_MS, ask, realClaudeVersion } from "./real-claude";

// Proof with the real Claude Code that the AI uses the latest own result of its node (#546), although older messages of
// the same session have another state. Three AI requests. Never with fake-claude: RAMIFOLD_AGENT and
// RAMIFOLD_CLAUDE_CMD are removed from the environment.

test.use({ ramifoldEnv: { RAMIFOLD_AGENT: undefined, RAMIFOLD_CLAUDE_CMD: undefined } });

let claudeVersion = "";
test.beforeAll(() => {
  claudeVersion = realClaudeVersion();
});

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R0P1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R000",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R010",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R020",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9R021",
};
const AT = "2027-01-01T09:00:00.000Z";

async function seed(projectDir: string) {
  await writeSeedArea(projectDir);
  await writeSeedPlan(projectDir, {
    planId: PLAN_ID,
    createdAt: AT,
    nodes: [
      { id: ID.root, parentId: null, title: "Lagerverwaltung", position: "a0" },
      { id: ID.n1, parentId: ID.root, title: "Wareneingang", position: "a0" },
      { id: ID.n2, parentId: ID.root, title: "Kennzeichnung", position: "a1" },
      { id: ID.n21, parentId: ID.n2, title: "Etiketten", position: "a0" },
    ],
    results: [{ id: "01JDQ7Z8M3A6Y2W4X5V7T9R0V1", nodeId: ID.n21, status: "concept", content: "Etikettengröße: 62 x 29 mm", createdAt: AT }],
  });
  const { local, consentJson } = areaPaths(projectDir);
  await fsp.mkdir(local, { recursive: true });
  await fsp.writeFile(consentJson, JSON.stringify({ confirmedAt: AT, noticeVersion: 1 }));
}

async function sessionId(projectDir: string): Promise<string> {
  const file = JSON.parse(await fsp.readFile(areaPaths(projectDir).sessionsJson, "utf8")) as { sessions: Record<string, { sessionId: string }> };
  return Object.values(file.sessions)[0]!.sessionId;
}

/** Saves a concept of the node from another window; the open page and its chat stay as they are. */
async function saveConcept(page: Page, nodeId: string, content: string) {
  const status = await page.evaluate(
    async ({ url, content }) => {
      const { instanceId } = (await (await fetch("/api/instance")).json()) as { instanceId: string };
      const events = new EventSource("/api/events");
      const windowId = await new Promise<string>((resolve) =>
        events.addEventListener("connected", (event) => resolve((JSON.parse((event as MessageEvent).data) as { windowId: string }).windowId)),
      );
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", "x-ramifold-instance": instanceId, "x-ramifold-window": windowId, "x-ramifold-request-id": crypto.randomUUID() },
        body: JSON.stringify({ status: "concept", content, basis: "saved", aiDraftId: null }),
      });
      events.close();
      return response.status;
    },
    { url: `/api/plans/${PLAN_ID}/nodes/${nodeId}/results`, content },
  );
  expect(status).toBe(201);
}

test("#546 (real AI): after a change of the own result the AI uses only the latest one, in the same session", async ({ page, project }) => {
  test.setTimeout(3 * ANSWER_TIMEOUT_MS + 60_000);
  await seed(project.dir);
  await page.goto(`/plans/${PLAN_ID}`);
  // The instance runs the real Claude Code, not a simulated agent.
  await expect(page.getByRole("banner").getByText("Simulated AI")).toHaveCount(0);
  await page.getByRole("treegrid", { name: "Plan" }).getByRole("row", { name: "2.1 Etiketten, Concept", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2.1 Etiketten");
  const chat = { projectDir: project.dir, planId: PLAN_ID, nodeId: ID.n21, claudeVersion };

  expect(await ask(page, chat, "Welche Etikettengröße steht im Ergebnis dieses Knotens?")).toContain("62");
  const session = await sessionId(project.dir);
  console.log(`SESSION ${session}`);

  await saveConcept(page, ID.n21, "Etikettengröße: 100 x 150 mm");
  const changed = await ask(page, chat, "Welche Etikettengröße gilt jetzt? Antworte nur mit der Größe.");
  expect(changed).toContain("100");
  expect(changed).not.toContain("62");

  const again = await ask(page, chat, "Nenne die aktuelle Größe noch einmal. Antworte nur mit der Größe.");
  expect(again).toContain("100");
  expect(again).not.toContain("62");
  expect(await sessionId(project.dir)).toBe(session);
});
