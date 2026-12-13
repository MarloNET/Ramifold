import fsp from "node:fs/promises";
import path from "node:path";
import { AREA_FORMAT, AREA_GITIGNORE_CONTENT } from "../../src/server/area/area-initializer";
import { positionKeysBetween } from "../../src/server/plan/position-keys";

// Test data scenarios for `npm run seed` (TechSpec 4.3, 6). Each scenario fills an empty project folder with
// synthetic data.

export type SeedScenario = (projectFolder: string) => Promise<void>;

export type SeedNode = { id: string; parentId: string | null; title: string; objective?: string; position?: string };
export type SeedResult = { id: string; nodeId: string; status: "concept" | "fixed"; content: string; createdAt: string };
export type SeedChat = { id: string; nodeId: string; createdAt: string; events: Record<string, unknown>[] };
export type SeedPlan = {
  planId: string;
  createdAt: string;
  nodes: SeedNode[];
  results?: SeedResult[];
  chats?: SeedChat[];
};

const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;

/** Writes `.ramifold/area.json` and `.ramifold/.gitignore` like the first start does (TechSpec 2.14). */
export async function writeSeedArea(projectFolder: string): Promise<void> {
  const area = path.join(projectFolder, ".ramifold");
  await fsp.mkdir(path.join(area, "plans"), { recursive: true });
  await fsp.writeFile(path.join(area, ".gitignore"), AREA_GITIGNORE_CONTENT);
  await fsp.writeFile(path.join(area, "area.json"), json({ format: AREA_FORMAT, createdAt: "2026-11-01T08:00:00.000Z" }));
}

/**
 * Writes a plan in format 1 (TechSpec 3.1): node files, result versions, chat files, then plan.json. Nodes without own
 * `position` get ascending keys in the order of the node list (valid also from the eleventh node on, N-17).
 */
export async function writeSeedPlan(projectFolder: string, plan: SeedPlan): Promise<void> {
  const planDir = path.join(projectFolder, ".ramifold", "plans", plan.planId);
  await fsp.mkdir(path.join(planDir, "nodes"), { recursive: true });
  const defaultKeys = positionKeysBetween(null, null, plan.nodes.length);
  for (const [index, node] of plan.nodes.entries()) {
    const file = {
      id: node.id,
      parentId: node.parentId,
      position: node.position ?? defaultKeys[index],
      title: node.title,
      objective: node.objective ?? "",
      createdAt: plan.createdAt,
      updatedAt: plan.createdAt,
    };
    await fsp.writeFile(path.join(planDir, "nodes", `${node.id}.json`), json(file));
  }
  for (const result of plan.results ?? []) {
    await fsp.mkdir(path.join(planDir, "results", result.nodeId), { recursive: true });
    await fsp.writeFile(path.join(planDir, "results", result.nodeId, `${result.id}.json`), json(result));
  }
  for (const chat of plan.chats ?? []) {
    await fsp.mkdir(path.join(planDir, "chats"), { recursive: true });
    const header = { t: "chat", id: chat.id, nodeId: chat.nodeId, createdAt: chat.createdAt };
    const lines = [header, ...chat.events].map((line) => `${JSON.stringify(line)}\n`).join("");
    await fsp.writeFile(path.join(planDir, "chats", `${chat.id}.jsonl`), lines);
  }
  await fsp.writeFile(
    path.join(planDir, "plan.json"),
    json({ format: 1, id: plan.planId, createdAt: plan.createdAt, profile: "software" }),
  );
}

/** Ids of scenario `unreadable`, for tests. */
export const UNREADABLE_SEED = {
  rag: {
    planId: "01JDQ7Z8M3A6Y2W4X5V7T9R1P1",
    title: "Eigenes produktives RAG",
    rootId: "01JDQ7Z8M3A6Y2W4X5V7T9R1A1",
    /** Node "Datenquellen und Ingestion" with Git conflict markers. */
    conflictNodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R1A2",
    /** Node "Retrieval" with a result and a chat. */
    resultNodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R1A3",
  },
  monitoring: { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R1P2", title: "Monitoring-Konzept", rootId: "01JDQ7Z8M3A6Y2W4X5V7T9R1B1" },
  inconsistent: {
    planId: "01JDQ7Z8M3A6Y2W4X5V7T9R1P3",
    title: "Altes Experiment",
    rootId: "01JDQ7Z8M3A6Y2W4X5V7T9R1C1",
    /** Node whose parent does not exist (edited by hand). */
    orphanNodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R1C2",
  },
  damaged: { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R1P4", rootId: "01JDQ7Z8M3A6Y2W4X5V7T9R1D1" },
  newer: { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R1P5", title: "Zukunftsplan", rootId: "01JDQ7Z8M3A6Y2W4X5V7T9R1E1" },
} as const;

const RAG_CREATED_AT = "2026-11-03T10:00:00.000Z";

function ragConflictNode(objective: string): Record<string, unknown> {
  const { rag } = UNREADABLE_SEED;
  return {
    id: rag.conflictNodeId,
    parentId: rag.rootId,
    position: "a1",
    title: "Datenquellen und Ingestion",
    objective,
    createdAt: RAG_CREATED_AT,
    updatedAt: RAG_CREATED_AT,
  };
}

/** Content of the conflicted node file after the planner resolved the conflict (AC-REQ-072-03). */
export function resolvedRagConflictNode(): string {
  return json(ragConflictNode("Quellen festlegen"));
}

async function seedUnreadable(projectFolder: string): Promise<void> {
  const { rag, monitoring, inconsistent, damaged, newer } = UNREADABLE_SEED;
  await writeSeedArea(projectFolder);

  // git_conflict: a node file of "Eigenes produktives RAG" contains Git conflict markers (AC-REQ-072-01).
  await writeSeedPlan(projectFolder, {
    planId: rag.planId,
    createdAt: RAG_CREATED_AT,
    nodes: [
      { id: rag.rootId, parentId: null, title: rag.title, objective: "Produktives RAG für interne Dokumente planen" },
      { id: rag.conflictNodeId, parentId: rag.rootId, title: "Datenquellen und Ingestion" },
      { id: rag.resultNodeId, parentId: rag.rootId, title: "Retrieval" },
    ],
    results: [
      {
        id: "01JDQ7Z8M3A6Y2W4X5V7T9R1F1",
        nodeId: rag.resultNodeId,
        status: "concept",
        content: "Hybride Suche",
        createdAt: "2026-11-04T10:00:00.000Z",
      },
    ],
    chats: [
      {
        id: "01JDQ7Z8M3A6Y2W4X5V7T9R1G1",
        nodeId: rag.resultNodeId,
        createdAt: "2026-11-04T09:00:00.000Z",
        events: [
          { t: "planner_message", id: "01JDQ7Z8M3A6Y2W4X5V7T9R1G2", text: "Welche Suche passt?", at: "2026-11-04T09:00:00.000Z" },
        ],
      },
    ],
  });
  const ours = json(ragConflictNode(""));
  const theirs = json(ragConflictNode("Quellen festlegen"));
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "plans", rag.planId, "nodes", `${rag.conflictNodeId}.json`),
    `<<<<<<< HEAD\n${ours}=======\n${theirs}>>>>>>> origin/main\n`,
  );

  // Readable, with a chat whose node does not exist: no read error (TechSpec 2.3, Owner-Hinweis 2).
  await writeSeedPlan(projectFolder, {
    planId: monitoring.planId,
    createdAt: "2026-11-12T08:00:00.000Z",
    nodes: [{ id: monitoring.rootId, parentId: null, title: monitoring.title }],
    chats: [
      {
        id: "01JDQ7Z8M3A6Y2W4X5V7T9R1H1",
        nodeId: "01JDQ7Z8M3A6Y2W4X5V7T9R1Z9",
        createdAt: "2026-11-12T09:00:00.000Z",
        events: [{ t: "planner_message", id: "01JDQ7Z8M3A6Y2W4X5V7T9R1H2", text: "Verwaist", at: "2026-11-12T09:00:00.000Z" }],
      },
    ],
  });

  // inconsistent: a node points to a parent that does not exist (AC-REQ-072-04).
  await writeSeedPlan(projectFolder, {
    planId: inconsistent.planId,
    createdAt: "2026-11-20T08:00:00.000Z",
    nodes: [
      { id: inconsistent.rootId, parentId: null, title: inconsistent.title },
      { id: inconsistent.orphanNodeId, parentId: "01JDQ7Z8M3A6Y2W4X5V7T9R1Z8", title: "Verwaister Knoten" },
    ],
  });

  // damaged: the root node file cannot be parsed, so the title is not readable ("(untitled)").
  await writeSeedPlan(projectFolder, {
    planId: damaged.planId,
    createdAt: "2026-11-21T08:00:00.000Z",
    nodes: [{ id: damaged.rootId, parentId: null, title: "Kaputt" }],
  });
  await fsp.writeFile(path.join(projectFolder, ".ramifold", "plans", damaged.planId, "nodes", `${damaged.rootId}.json`), '{"id": ');

  // newer_version: plan.json with format 2.
  await writeSeedPlan(projectFolder, {
    planId: newer.planId,
    createdAt: "2026-11-22T08:00:00.000Z",
    nodes: [{ id: newer.rootId, parentId: null, title: newer.title }],
  });
  await fsp.writeFile(
    path.join(projectFolder, ".ramifold", "plans", newer.planId, "plan.json"),
    json({ format: 2, id: newer.planId, createdAt: "2026-11-22T08:00:00.000Z", profile: "software" }),
  );
}

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** A ULID-shaped id from a 22-character prefix and a number below 32^4, ascending with the number. */
function seedId(prefix: string, n: number): string {
  let suffix = "";
  for (let rest = n, i = 0; i < 4; i++, rest = Math.floor(rest / 32)) suffix = CROCKFORD[rest % 32] + suffix;
  return prefix + suffix;
}

/** Ids of scenario `default`, for tests. */
export const DEFAULT_SEED = {
  rag: {
    planId: "01JDQ7Z8M3A6Y2W4X5V7T9R2P1",
    title: "Eigenes produktives RAG",
    rootId: "01JDQ7Z8M3A6Y2W4X5V7T9R2A0",
    /** Node 1 "Datenquellen und Ingestion": no result. */
    n1: "01JDQ7Z8M3A6Y2W4X5V7T9R2A1",
    /** Node 2 "Retrieval": concept, older than the fixed plan of 2.1 (backflow note). */
    n2: "01JDQ7Z8M3A6Y2W4X5V7T9R2A2",
    /** Node 2.1 "Chunking": fixed plan. */
    n21: "01JDQ7Z8M3A6Y2W4X5V7T9R2A3",
    /** Node 2.2 "Embedding-Modell": concept "Hybrid-Suche". */
    n22: "01JDQ7Z8M3A6Y2W4X5V7T9R2A4",
    /** Node 2.3 with a title that is shortened in the 320 px tree column. */
    n23: "01JDQ7Z8M3A6Y2W4X5V7T9R2A5",
    longTitle: "Reranking mit Cross-Encoder und Schwellenwert für die Relevanz der Treffer",
  },
  monitoring: { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R2P2", title: "Monitoring-Konzept" },
  twoHundred: { planId: "01JDQ7Z8M3A6Y2W4X5V7T9R3P1", title: "200 Knoten" },
} as const;

const DEMO_CREATED_AT = "2026-11-03T10:00:00.000Z";
const at = (day: number, time: string) => `2026-11-${String(day).padStart(2, "0")}T${time}.000Z`;

/** One question and one complete answer as chat lines (TechSpec 3.1). */
function exchange(questionId: string, answerId: string, question: string, answer: string, when: string): Record<string, unknown>[] {
  return [
    { t: "planner_message", id: questionId, text: question, at: when },
    { t: "ai_start", id: answerId, replyTo: questionId, sessionRebuilt: false, at: when },
    { t: "ai_text", id: answerId, text: answer },
    { t: "ai_end", id: answerId, status: "complete", at: when },
  ];
}

async function seedDefault(projectFolder: string): Promise<void> {
  const { rag, monitoring } = DEFAULT_SEED;
  const n = (k: number) => seedId("01JDQ7Z8M3A6Y2W4X5V7T9", 0x1000 + k);
  const ids = { n11: n(11), n12: n(12), n13: n(13), n221: n(221), n222: n(222), n24: n(24) };
  const [n3, n31, n32, n33, n331] = [n(3), n(31), n(32), n(33), n(331)];
  const [n4, n41, n411, n412, n42, n43, n5, n51] = [n(4), n(41), n(411), n(412), n(42), n(43), n(5), n(51)];
  const id = (k: number) => seedId("01JDQ7Z8M3A6Y2W4X5V7T9", 0x2000 + k);
  await writeSeedArea(projectFolder);

  // 25 nodes in 4 levels (root, 1, 1.1, 1.1.1); node list in tree order.
  await writeSeedPlan(projectFolder, {
    planId: rag.planId,
    createdAt: DEMO_CREATED_AT,
    nodes: [
      { id: rag.rootId, parentId: null, title: rag.title, objective: "Ein produktives RAG für die internen Dokumente planen." },
      { id: rag.n1, parentId: rag.rootId, title: "Datenquellen und Ingestion", objective: "Klären, welche Quellen wie ins RAG kommen." },
      { id: ids.n11, parentId: rag.n1, title: "Quellen inventarisieren" },
      { id: ids.n12, parentId: rag.n1, title: "Parser für PDF und Confluence" },
      { id: ids.n13, parentId: rag.n1, title: "Aktualisierung und Löschung" },
      { id: rag.n2, parentId: rag.rootId, title: "Retrieval", objective: "Retrieval planen: Zerlegung, Einbettung, Suche." },
      { id: rag.n21, parentId: rag.n2, title: "Chunking", objective: "Chunk-Größe und Überlappung festlegen." },
      { id: rag.n22, parentId: rag.n2, title: "Embedding-Modell", objective: "Welches Embedding-Modell nutzen wir?" },
      { id: ids.n221, parentId: rag.n22, title: "Quantisierung" },
      { id: ids.n222, parentId: rag.n22, title: "Mehrsprachigkeit" },
      { id: rag.n23, parentId: rag.n2, title: rag.longTitle },
      { id: ids.n24, parentId: rag.n2, title: "Hybride Suche (BM25 und Vektor)" },
      { id: n3, parentId: rag.rootId, title: "Evaluation", objective: "Festlegen, wie wir die Antwortqualität messen." },
      { id: n31, parentId: n3, title: "Testfragen sammeln" },
      { id: n32, parentId: n3, title: "Metriken festlegen" },
      { id: n33, parentId: n3, title: "Automatisierte Auswertung" },
      { id: n331, parentId: n33, title: "Regressionstests im CI" },
      { id: n4, parentId: rag.rootId, title: "Betrieb und Monitoring" },
      { id: n41, parentId: n4, title: "Hosting" },
      { id: n411, parentId: n41, title: "GPU oder CPU" },
      { id: n412, parentId: n41, title: "Kosten" },
      { id: n42, parentId: n4, title: "Zugriffsrechte" },
      { id: n43, parentId: n4, title: "Protokollierung" },
      { id: n5, parentId: rag.rootId, title: "Sicherheit und Datenschutz" },
      { id: n51, parentId: n5, title: "Personenbezogene Daten" },
    ],
    // All three result states: open (no version), concept, fixed. 2.1 was fixed after the concept of 2 (backflow note).
    results: [
      {
        id: id(1),
        nodeId: rag.n2,
        status: "concept",
        content: "## Retrieval\n\n- Chunks mit **512 Tokens**\n- Hybride Suche aus BM25 und Vektor\n- Reranking der besten 20 Treffer",
        createdAt: at(9, "10:00:00"),
      },
      {
        id: id(2),
        nodeId: rag.n21,
        status: "fixed",
        content: "## Chunking\n\n| Parameter | Wert |\n| --- | --- |\n| Größe | 512 Tokens |\n| Überlappung | 64 Tokens |",
        createdAt: at(10, "10:00:00"),
      },
      { id: id(3), nodeId: rag.n22, status: "concept", content: "Hybrid-Suche", createdAt: at(10, "11:00:00") },
      { id: id(4), nodeId: n42, status: "fixed", content: "Zugriff nur für Mitarbeitende über SSO.", createdAt: at(11, "09:00:00") },
    ],
    chats: [
      {
        id: id(10),
        nodeId: rag.n1,
        createdAt: at(5, "09:00:00"),
        events: exchange(
          id(11),
          id(12),
          "Welche Quellen sollten wir zuerst anbinden?",
          "## Vorschlag\n\n1. **Confluence** – größter Bestand\n2. PDF-Handbücher\n3. Tickets erst später\n\n> Beginne mit einer Quelle und miss die Qualität.",
          at(5, "09:00:00"),
        ),
      },
      {
        id: id(20),
        nodeId: rag.n2,
        createdAt: at(8, "09:00:00"),
        events: [
          ...exchange(
            id(21),
            id(22),
            "Brauchen wir eine hybride Suche?",
            "Ja, für Fachbegriffe hilft **BM25**:\n\n| Verfahren | Stärke |\n| --- | --- |\n| BM25 | exakte Begriffe |\n| Vektor | Bedeutung |",
            at(8, "09:00:00"),
          ),
          ...exchange(
            id(23),
            id(24),
            "Und wie viele Treffer geben wir ans Reranking?",
            "Etwa `top_k = 20`; danach bleiben die **besten 5** für die Antwort.",
            at(8, "09:10:00"),
          ),
        ],
      },
      {
        id: id(30),
        nodeId: rag.n21,
        createdAt: at(10, "09:00:00"),
        events: exchange(
          id(31),
          id(32),
          "Welche Chunk-Größe passt zu unseren Dokumenten?",
          "Für Handbücher mit kurzen Abschnitten:\n\n- 512 Tokens je Chunk\n- 64 Tokens Überlappung\n\n```yaml\nchunk_size: 512\nchunk_overlap: 64\n```",
          at(10, "09:00:00"),
        ),
      },
    ],
  });

  // Second plan with 5 nodes.
  const m = (k: number) => seedId("01JDQ7Z8M3A6Y2W4X5V7T9", 0x3000 + k);
  await writeSeedPlan(projectFolder, {
    planId: monitoring.planId,
    createdAt: "2026-11-12T08:00:00.000Z",
    nodes: [
      { id: m(0), parentId: null, title: monitoring.title, objective: "Überwachung des RAG im Betrieb planen." },
      { id: m(1), parentId: m(0), title: "Metriken" },
      { id: m(2), parentId: m(0), title: "Alarme" },
      { id: m(3), parentId: m(0), title: "Dashboards" },
      { id: m(4), parentId: m(0), title: "Bereitschaft" },
    ],
  });
}

/** Scenario `two-hundred`: 200 nodes in 6 levels (A-06) and one chat with 200 messages. */
async function seedTwoHundred(projectFolder: string): Promise<void> {
  const { twoHundred } = DEFAULT_SEED;
  const id = (k: number) => seedId("01JDQ7Z8M3A6Y2W4X5V7T9", 0x4000 + k);
  await writeSeedArea(projectFolder);

  // Breadth first with 3 children per node: levels of 1, 3, 9, 27, 81 nodes, the sixth level takes the rest.
  const nodes: SeedNode[] = [{ id: id(0), parentId: null, title: twoHundred.title }];
  for (let parent = 0; nodes.length < 200; parent++) {
    for (let child = 0; child < 3 && nodes.length < 200; child++) {
      nodes.push({ id: id(nodes.length), parentId: nodes[parent]!.id, title: `Punkt ${nodes.length}` });
    }
  }
  const chatNode = nodes[1]!.id;
  const message = (k: number) => id(1000 + k);
  const events = Array.from({ length: 100 }, (_, i) =>
    exchange(message(2 * i), message(2 * i + 1), `Frage ${i + 1}`, `Antwort ${i + 1} mit **Markdown**:\n\n- Punkt A\n- Punkt B`, at(20, "09:00:00")),
  ).flat();
  await writeSeedPlan(projectFolder, {
    planId: twoHundred.planId,
    createdAt: "2026-11-20T08:00:00.000Z",
    nodes,
    chats: [{ id: id(999), nodeId: chatNode, createdAt: at(20, "09:00:00"), events }],
  });
}

export const SEED_SCENARIOS: Readonly<Record<string, SeedScenario>> = {
  /** Demo plan "Eigenes produktives RAG" (25 nodes) and "Monitoring-Konzept" (5 nodes) (TechSpec 6 Testdaten). */
  default: seedDefault,
  /** An empty project folder: no Ramifold area, no plans (UI-001.empty). */
  empty: async () => {},
  /** One plan per unreadable cause and a readable plan with a chat without node (TechSpec 2.3 Prüfhinweise). */
  unreadable: seedUnreadable,
  /** Plan "200 Knoten" for performance checks (TechSpec 5, REQ-053). */
  "two-hundred": seedTwoHundred,
};
