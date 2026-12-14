import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { exportPlanResponseSchema, planViewSchema } from "../../src/shared/api-schemas";
import { writeSeedArea, writeSeedPlan, type SeedChat, type SeedNode } from "../../tools/seed/seed-scenarios";
import { checksums } from "../helpers/checksums";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";

// POST /api/plans/:planId/export (TechSpec 2.13, task #148) on a real project folder: `200 {relativePath, exportedAt}`,
// PLAN.md replaced completely and atomically without asking, exactly one export document per plan, no chat sentence,
// no other file touched; a hand-changed PLAN.md is overwritten and never makes the plan read-only. 404 for an unknown
// plan, 409 plan_read_only after a change from outside, 400 for a body other than {}. Duration with 200 nodes ≤ 5 s.
// AC-REQ-049-01, AC-REQ-049-02, DER-66-01, DER-66-02.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R8P1";
const ID = {
  root: "01JDQ7Z8M3A6Y2W4X5V7T9R8A0",
  n1: "01JDQ7Z8M3A6Y2W4X5V7T9R8A1",
  n2: "01JDQ7Z8M3A6Y2W4X5V7T9R8A2",
  n21: "01JDQ7Z8M3A6Y2W4X5V7T9R8A3",
};
const RELATIVE_PATH = `.ramifold/plans/${PLAN_ID}/PLAN.md`;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

let projectFolder: string;
let t: TestApp | undefined;

/** A chat with one question and one answer whose sentences must never reach the export. */
function chatOf(nodeId: string, index: number): SeedChat {
  const q = (n: number) => `01JDQ7Z8M3A6Y2W4X5V7T9RM${index}${n}`;
  return {
    id: `01JDQ7Z8M3A6Y2W4X5V7T9R8C${index}`,
    nodeId,
    createdAt: "2026-11-24T09:42:00.000Z",
    events: [
      { t: "planner_message", id: q(1), text: `Chatfrage im Knoten ${index}.`, at: "2026-11-24T09:42:00.000Z" },
      { t: "ai_start", id: q(2), replyTo: q(1), sessionRebuilt: false, at: "2026-11-24T09:42:05.000Z" },
      { t: "ai_text", id: q(2), text: `Chatantwort im Knoten ${index}.` },
      { t: "ai_end", id: q(2), status: "complete", at: "2026-11-24T09:42:20.000Z" },
    ],
  };
}

/** The fixture of AC-REQ-049-01: "Eigenes produktives RAG" with 1 open, 2 concept, 2.1 fixed plan and chats in all nodes. */
beforeEach(async () => {
  projectFolder = await fsp.realpath(await fsp.mkdtemp(path.join(os.tmpdir(), "ramifold-export-")));
  await writeSeedArea(projectFolder);
  await writeSeedPlan(projectFolder, {
    planId: PLAN_ID,
    createdAt: "2026-11-03T10:00:00.000Z",
    nodes: [
      { id: ID.root, parentId: null, title: "Eigenes produktives RAG", objective: "Produktives RAG für interne Dokumente planen" },
      { id: ID.n1, parentId: ID.root, title: "Datenquellen und Ingestion" },
      { id: ID.n2, parentId: ID.root, title: "Retrieval", objective: "Retrieval planen" },
      { id: ID.n21, parentId: ID.n2, title: "Chunking" },
    ],
    results: [
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R8V2", nodeId: ID.n2, status: "concept", content: "Hybrid-Suche.\n\n## Ziel\n\nGute Treffer.", createdAt: "2026-11-24T10:00:00.000Z" },
      { id: "01JDQ7Z8M3A6Y2W4X5V7T9R8V3", nodeId: ID.n21, status: "fixed", content: "Absätze, höchstens 512 Tokens.", createdAt: "2026-11-24T10:00:00.000Z" },
    ],
    chats: [chatOf(ID.root, 0), chatOf(ID.n1, 1), chatOf(ID.n2, 2), chatOf(ID.n21, 3)],
  });
  vi.stubEnv("TZ", "Europe/Berlin");
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await t?.close();
  t = undefined;
  await fsp.rm(projectFolder, { recursive: true, force: true });
});

function headersOf(app: TestApp) {
  const windowId = app.windowHub.open({ write: () => true, on: () => undefined });
  return {
    host: app.host,
    "x-ramifold-instance": TEST_INSTANCE_ID,
    "x-ramifold-window": windowId,
    "content-type": "application/json",
    "x-ramifold-request-id": crypto.randomUUID(),
  };
}

function exportPlan(app: TestApp, body: unknown = {}, planId = PLAN_ID) {
  return app.app.inject({ method: "POST", url: `/api/plans/${planId}/export`, headers: headersOf(app), payload: JSON.stringify(body) });
}

function saveFixed(app: TestApp, nodeId: string, content: string) {
  return app.app.inject({
    method: "POST",
    url: `/api/plans/${PLAN_ID}/nodes/${nodeId}/results`,
    headers: headersOf(app),
    payload: JSON.stringify({ status: "fixed", content, basis: "empty", aiDraftId: null }),
  });
}

const planDir = () => path.join(projectFolder, ".ramifold", "plans", PLAN_ID);
const readExport = () => fsp.readFile(path.join(projectFolder, RELATIVE_PATH), "utf8");

describe("POST /api/plans/:planId/export", () => {
  it("AC-REQ-049-01 / DER-66-01: answers with the path in the Ramifold area; the document has title, objective, time, nodes 1, 2, 2.1 and no chat sentence", async () => {
    t = await startTestApp({ projectFolder });

    const res = await exportPlan(t);

    expect(res.statusCode).toBe(200);
    const answer = exportPlanResponseSchema.parse(res.json());
    expect(answer.relativePath).toBe(RELATIVE_PATH);
    expect(answer.exportedAt).toMatch(ISO);
    const markdown = await readExport();
    const exportedAt = new Date(answer.exportedAt);
    const local = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short" }).format(exportedAt);
    const offset = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Berlin", timeZoneName: "longOffset" })
      .formatToParts(exportedAt)
      .find((part) => part.type === "timeZoneName")!
      .value.replace("GMT", "UTC");
    expect(markdown).toBe(
      [
        "# Eigenes produktives RAG",
        "",
        `Exported by Ramifold on ${local} (${offset}). Each export overwrites this file.`,
        "",
        "**Objective**",
        "",
        "Produktives RAG für interne Dokumente planen",
        "",
        "**Result: No result yet**",
        "",
        "## 1 Datenquellen und Ingestion",
        "",
        "**Objective**",
        "",
        "No objective.",
        "",
        "**Result: No result yet**",
        "",
        "## 2 Retrieval",
        "",
        "**Objective**",
        "",
        "Retrieval planen",
        "",
        "**Result: Concept**",
        "",
        "Hybrid-Suche.",
        "",
        "#### Ziel",
        "",
        "Gute Treffer.",
        "",
        "### 2.1 Chunking",
        "",
        "**Objective**",
        "",
        "No objective.",
        "",
        "**Result: Fixed plan**",
        "",
        "Absätze, höchstens 512 Tokens.",
        "",
      ].join("\n"),
    );
    expect(markdown).not.toMatch(/Chatfrage|Chatantwort/);
  });

  it("AC-REQ-049-02: after 1 is saved as fixed plan a new export replaces the only export document and contains the fixed plan of 1", async () => {
    t = await startTestApp({ projectFolder });
    expect((await exportPlan(t)).statusCode).toBe(200);
    expect((await saveFixed(t, ID.n1, "Confluence und Git als Quellen.")).statusCode).toBe(201);

    expect((await exportPlan(t)).statusCode).toBe(200);

    expect((await fsp.readdir(planDir())).filter((name) => !["nodes", "results", "chats", "plan.json"].includes(name))).toEqual(["PLAN.md"]);
    expect(await readExport()).toContain(
      "## 1 Datenquellen und Ingestion\n\n**Objective**\n\nNo objective.\n\n**Result: Fixed plan**\n\nConfluence und Git als Quellen.\n\n## 2 Retrieval",
    );
  });

  it("DER-66-02: replaces a PLAN.md changed by hand completely without asking; the plan stays writable", async () => {
    t = await startTestApp({ projectFolder });
    expect((await exportPlan(t)).statusCode).toBe(200);
    await fsp.appendFile(path.join(planDir(), "PLAN.md"), "\nHandnotiz, die beim nächsten Export verschwindet.\n");

    expect((await exportPlan(t)).statusCode).toBe(200);

    expect(await readExport()).not.toContain("Handnotiz");
    expect((await saveFixed(t, ID.n1, "Weiter beschreibbar.")).statusCode).toBe(201);
  });

  it("touches no other file: the checksums of everything except PLAN.md stay the same", async () => {
    t = await startTestApp({ projectFolder });
    const before = await checksums(projectFolder);

    expect((await exportPlan(t)).statusCode).toBe(200);

    const after = await checksums(projectFolder);
    expect(after[RELATIVE_PATH]).toBeDefined();
    delete after[RELATIVE_PATH];
    expect(after).toEqual(before);
  });

  it("an unknown plan is 404 plan_not_found; nothing is written", async () => {
    t = await startTestApp({ projectFolder });
    const before = await checksums(projectFolder);

    const res = await exportPlan(t, {}, "01JDQ7Z8M3A6Y2W4X5V7T9R8P9");

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ error: { code: "plan_not_found" } });
    expect(await checksums(projectFolder)).toEqual(before);
  });

  it("a body other than {} is 400 bad_request; nothing is written", async () => {
    t = await startTestApp({ projectFolder });
    const before = await checksums(projectFolder);

    const res = await exportPlan(t, { format: "html" });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: { code: "bad_request" } });
    expect(await checksums(projectFolder)).toEqual(before);
  });

  it("after a change from outside: 409 plan_read_only, nothing written, nothing reported; the plan is read-only", async () => {
    t = await startTestApp({ projectFolder });
    expect((await exportPlan(t)).statusCode).toBe(200);
    const exported = await readExport();
    await fsp.writeFile(path.join(planDir(), "nodes", `${ID.n1}.json`), (await fsp.readFile(path.join(planDir(), "nodes", `${ID.n1}.json`), "utf8")).replace("Datenquellen", "Quellen"));
    const before = await checksums(projectFolder);

    const res = await exportPlan(t);

    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: { code: "plan_read_only", details: { planId: PLAN_ID, planTitle: "Eigenes produktives RAG" } } });
    expect(await readExport()).toBe(exported);
    expect(await checksums(projectFolder)).toEqual(before);
    expect(t.errorLines).toEqual([]);
    const view = await t.app.inject({ url: `/api/plans/${PLAN_ID}`, headers: { host: t.host, "x-ramifold-instance": TEST_INSTANCE_ID, "x-ramifold-window": t.windowHub.open({ write: () => true, on: () => undefined }) } });
    expect(planViewSchema.parse(view.json()).readOnly).toMatchObject({ cause: "external_change" });
    // A second export of the read-only plan is rejected without a new comparison.
    expect((await exportPlan(t)).statusCode).toBe(409);
  });
});

describe("export of a plan with 200 nodes (TechSpec 2.13 Prüfhinweise, REQ-049)", () => {
  it("takes at most 5 s and lists all 200 nodes", async () => {
    const bigPlanId = "01JDQ7Z8M3A6Y2W4X5V7T9R8P2";
    const nodeId = (index: number) => `01JDQ7Z8M3A6Y2W4X5V7T9${String(index).padStart(4, "0")}`;
    const nodes: SeedNode[] = [{ id: nodeId(0), parentId: null, title: "Großes Vorhaben" }];
    for (let index = 1; index < 200; index++) {
      // Ten top-level nodes with 19 children each.
      const parent = index <= 10 ? nodeId(0) : nodeId(((index - 11) % 10) + 1);
      nodes.push({ id: nodeId(index), parentId: parent, title: `Knoten ${index}`, objective: `Auftrag ${index}` });
    }
    await writeSeedPlan(projectFolder, {
      planId: bigPlanId,
      createdAt: "2026-11-04T10:00:00.000Z",
      nodes,
      results: nodes.map((node, index) => ({
        id: `01JDQ7Z8M3A6Y2W4X5V7T9V${String(index).padStart(3, "0")}`,
        nodeId: node.id,
        status: index % 2 === 0 ? ("fixed" as const) : ("concept" as const),
        content: `## Abschnitt\n\n${"Inhalt des Ergebnisses. ".repeat(40)}`,
        createdAt: "2026-11-24T10:00:00.000Z",
      })),
    });
    t = await startTestApp({ projectFolder });

    const started = performance.now();
    const res = await exportPlan(t, {}, bigPlanId);
    const elapsed = performance.now() - started;

    expect(res.statusCode).toBe(200);
    expect(elapsed).toBeLessThanOrEqual(5000);
    const markdown = await fsp.readFile(path.join(projectFolder, exportPlanResponseSchema.parse(res.json()).relativePath), "utf8");
    expect(markdown.match(/^#{1,6} (\d+(\.\d+)* )?(Knoten \d+|Großes Vorhaben)$/gm)).toHaveLength(200);
  });
});
