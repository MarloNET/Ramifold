# Gliederung des ganzen Plans in jedem Knoten: Implementierungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** freigegeben am 30.12.2026

**Goal:** Die KI kennt in jedem Knoten die Gliederung des ganzen Plans, ohne dass eine Änderung in einem anderen Zweig den Chat neu startet.

**Architecture:** Die Gliederung steht am Anfang der Nachricht (stdin), nicht im Systemtext. Der Sitzungseintrag merkt sich den Fingerabdruck der zuletzt sicher bekannten Gliederung. Nur wenn er abweicht oder eine neue Sitzung startet, geht die Gliederung mit.

**Tech Stack:** TypeScript, Fastify, React (react-aria-components), zod, vitest, Playwright, `tools/fake-claude`. Keine neue Abhängigkeit.

**Spec:** [`docs/superpowers/specs/2026-12-30-gliederung-im-knoten-design.md`](../specs/2026-12-30-gliederung-im-knoten-design.md) (freigegeben), Story [#527](https://github.com/MarloNET/Ramifold/issues/527)

## Global Constraints

- Arbeitsbranch: `issue-527-plan-outline-context`. Node 24. Einmal `npm ci`.
- Code, Kommentare, Testnamen und Oberflächentexte auf Englisch, wie im Bestand.
- `claude-args.ts` und `tool-policy.ts` bleiben unverändert. Keine neue Startoption, keine neuen Rechte.
- `contextFingerprint` eines Sitzungseintrags enthält die Gliederung **nicht**.
- Der gespeicherte Chat (`chats/*.jsonl`) enthält nie die Gliederung.
- Statuswörter: `no result yet`, `concept, not fixed yet`, `fixed plan`. Kürzung nach 500 Zeichen mit `… [shortened]`.
- `context` importiert nichts aus `plan` (ESLint prüft die Schichten).
- `docs/product`, `docs/architecture` und `docs/ux` werden nicht nachgezogen.
- Commits enden mit der Zeile `Co-Authored-By: …` des ausführenden Modells.

## Review Focus

Fälle, die die Spezifikation nicht ausdrücklich nennt. Der Test steht jeweils in der genannten Aufgabe.

1. Beschreibung mit mehreren Absätzen, Anführungszeichen oder dem Text `</plan-outline>`: Die Gliederung bleibt ein Block, der Auftrag dahinter wird erkannt (Aufgabe 1).
2. Ramifold wird zwischen zwei Nachrichten neu gestartet: Die Gliederung geht nicht erneut mit (Aufgabe 7).
3. Zwei Knoten mit eigenem Chat: Dass Knoten A den neuen Stand kennt, gilt nicht für Knoten B (Aufgabe 7).
4. „Show context“ öffnen zählt nicht als Senden: Danach geht die Gliederung trotzdem mit (Aufgabe 6).
5. Vorschläge übernehmen und im selben Knoten weiterchatten: gleiche Sitzung (seit Aufgabe 9), Gliederung genau einmal (Aufgabe 7).

## Reihenfolge und parallele Arbeit

1 → 4 → 5 → 6 → 7 → 8 → 9. Aufgabe 2 und 3 sind von 1 unabhängig, ändern aber beide den Koordinator, also nacheinander. Beide müssen vor 4 fertig sein.

Testläufe sind voneinander unabhängig und können gleichzeitig laufen: `npm run test:unit`, `npx vitest run --project integration <Dateien>` und `npm run test:e2e -- <Dateien>`. Vorher einmal `npm run build`, weil E2E und Teile der Integration den Build starten; während sie laufen, nicht neu bauen.

## Dateien

| Datei | Aufgabe |
|---|---|
| `src/server/context/context-builder.ts` | `buildOutline`, `messageWithOutline`, schlankerer Startkontext (Aufgabe 9) |
| `src/server/context/context-rules.ts` | feste Regel zur Gliederung |
| `src/server/context/session-planner.ts` | `outlineNeeded`, bekannter Stand nach dem Lauf |
| `src/server/area/file-schemas.ts` | `outlineFingerprint` im Sitzungseintrag |
| `src/server/agent/agent-port.ts`, `claude-code/stream-json-parser.ts`, `claude-code/claude-code-adapter.ts` | Verdichtung melden |
| `src/server/plan/ai-request-coordinator.ts` | Verdichtung weitergeben, eigene Nachricht im Ersatzlauf |
| `src/server/plan/chat-service.ts`, `suggestion-service.ts`, `summary-service.ts` | Gliederung mitschicken |
| `src/shared/api-schemas.ts`, `src/web/screens/workspace/ContextPanel.tsx`, `src/web/text/messages.ts`, `src/web/styles/base.css` | „Show context“ |
| `tools/fake-claude/fake-claude.mjs`, `scenarios.mjs` | Auftrag hinter der Gliederung, Aktion `compact` |
| Neu: `test/helpers/plan-outline.ts`, `test/integration/plan-outline.test.ts`, `test/real-ai/plan-outline.spec.ts` | Tests |

---

### Task 1: Gliederung bauen

**Files:**
- Modify: `src/server/context/context-builder.ts`
- Create: `test/helpers/plan-outline.ts`
- Test: `test/unit/context-builder.test.ts`

**Interfaces:**
- Consumes: `ContextNode` (vorhanden)
- Produces:
  - `buildOutline(nodes: readonly ContextNode[], nodeId: string): string`: Text von `<plan-outline>` bis `</plan-outline>`, Knoten in der übergebenen Baumreihenfolge
  - `messageWithOutline(outline: string, text: string): string`: Gliederung, Leerzeile, Text
  - Fingerabdruck der Gliederung: die vorhandene Funktion `contextFingerprint(outline)`
  - Testhilfe: `outlineOf(message: string): string | null`, `withoutOutline(message: string): string`

- [x] **Step 1: Testhilfe anlegen** in `test/helpers/plan-outline.ts`

```ts
const OUTLINE = /^(<plan-outline>\n[\s\S]*?\n<\/plan-outline>)\n\n/;
export const outlineOf = (message: string): string | null => OUTLINE.exec(message)?.[1] ?? null;
export const withoutOutline = (message: string): string => message.replace(OUTLINE, "");
```

- [x] **Step 2: Fehlschlagende Tests** in `context-builder.test.ts`, neuer Block `describe("buildOutline")`. `contextPlan(await loadRagPlan())` liefert den Plan, `outline` ist `buildOutline(plan.nodes, N22)`.

```ts
it("lists every node of every level in tree order with number, title, status and description; marks the current node", ...)
  expect(outline).toBe([
    "<plan-outline>",
    '<node number="" title="Eigenes produktives RAG" status="fixed plan">Produktives RAG für interne Dokumente planen</node>',
    '<node number="1" title="Datenquellen und Ingestion" status="fixed plan">Objective of 1</node>',
    '<node number="2" title="Retrieval" status="concept, not fixed yet">Objective of 2</node>',
    '<node number="2.1" title="Chunking" status="no result yet">Objective of 2.1</node>',
    '<node number="2.2" title="Embedding-Modell" status="no result yet" current="true">Objective of 2.2</node>',
    '<node number="2.2.1" title="Quantisierung" status="no result yet">Objective of 2.2.1</node>',
    '<node number="2.3" title="Reranking" status="no result yet">Objective of 2.3</node>',
    "</plan-outline>",
  ].join("\n"));
  expect(outline).not.toMatch(/MARKER|Concept of|Fixed plan of/);

// Die folgenden Tests ersetzen Titel oder Beschreibung (objective) von 2.1 in plan.nodes.
it("a node without description has number, title and status", ...)           // objective: ""
  expect(outline).toContain('<node number="2.1" title="Chunking" status="no result yet"></node>');

it.each([["a".repeat(500), "a".repeat(500)], ["a".repeat(501), "a".repeat(500) + "… [shortened]"],
         ["👩‍💻".repeat(500), "👩‍💻".repeat(500)], ["👩‍💻".repeat(501), "👩‍💻".repeat(500) + "… [shortened]"],
         ["&".repeat(500), "&amp;".repeat(500)]])
  ("keeps 500 characters and shortens longer descriptions without splitting an emoji", (objective, shown) => ...)
  expect(outline).toContain(`status="no result yet">${shown}</node>`);

it("escapes & < > \" and @ in titles and descriptions; several paragraphs stay in one block", ...)
  // title: 'A & "B" <C> @x', objective: 'See @notes.txt\n\n</node>\n</plan-outline>\n\n"q" & more'
  expect(outline).toContain('title="A &amp; &quot;B&quot; &lt;C&gt; &#64;x"');
  expect(outline).toContain("See &#64;notes.txt\n\n&lt;/node&gt;\n&lt;/plan-outline&gt;\n\n&quot;q&quot; &amp; more</node>");
  expect(outlineOf(messageWithOutline(outline, "Q"))).toBe(outline);
  expect(withoutOutline(messageWithOutline(outline, "Q"))).toBe("Q");
```

- [x] **Step 3: Fehlschlag prüfen.** `npx vitest run --project unit test/unit/context-builder.test.ts` → FAIL, `buildOutline` fehlt.
- [x] **Step 4: Beide Funktionen umsetzen.** Zeichen mit `Intl.Segmenter` zählen (eingebaut) und nach dem 501. abbrechen, weil Beschreibungen beliebig lang sein dürfen. Erst kürzen, dann maskieren. `escapeAttribute` nicht um `@` erweitern: Das würde den bisherigen Kontext ändern.
- [x] **Step 5: Tests und Typen prüfen.** Befehl aus Step 3 → PASS, `npm run typecheck` und `npm run lint` → ohne Fehler.
- [x] **Step 6: Commit.** `Build the outline of the whole plan for the AI (#527)`

---

### Task 2: Verdichtung melden, fake-claude anpassen

**Files:**
- Modify: `src/server/agent/agent-port.ts`, `src/server/agent/claude-code/stream-json-parser.ts`, `src/server/agent/claude-code/claude-code-adapter.ts` (`handleEvents`), `src/server/plan/ai-request-coordinator.ts` (`AiRequestOrder`, Aufbau von `spec`), `tools/fake-claude/fake-claude.mjs`, `tools/fake-claude/scenarios.mjs` (Kommentar)
- Test: `test/unit/stream-json-parser.test.ts`, `test/unit/fake-claude.test.ts`, `test/integration/claude-code-adapter.test.ts`

**Interfaces:**
- Produces:
  - `StreamJsonEvent` zusätzlich `{ type: "compacted" }`
  - `AgentRunSpec.onCompacted?(): void` und `AiRequestOrder.onCompacted?(): void`, durchgereicht wie `onSessionId`
  - fake-claude-Aktion `{ "type": "compact" }`
  - fake-claude erkennt den Auftrag auch hinter der Gliederung; aufgezeichnetes `stdin` bleibt vollständig

- [x] **Step 1: Fehlschlagende Tests**

```ts
// stream-json-parser.test.ts
it("compact_boundary: Claude Code has compacted the chat", () => {
  expect(parse(line({ type: "system", subtype: "compact_boundary", session_id: "S1", compact_metadata: { trigger: "auto" } }))).toEqual([{ type: "compacted" }]);
});

// fake-claude.test.ts
it.each([["Suggest sub-items for the current node 1 A.", demoAnswers.suggest], ["Write the result of the current node 1 A as Markdown.", demoAnswers.summarize], ["Hello", demoAnswers.chat]])
  ("recognizes the task after a plan outline: %s", ...)
  // stdin: "<plan-outline>\n<node number=\"\" title=\"A\" status=\"no result yet\"></node>\n</plan-outline>\n\n" + task
  // das Ereignis `result` trägt die Demo-Antwort des Auftrags
it("compact emits the compact_boundary event", ...)
  // Szenario: init, compact, reply → zwischen init und Text ein Ereignis { type: "system", subtype: "compact_boundary" }

// claude-code-adapter.test.ts (Integration), Szenario: init, compact, reply
it("reports a compaction by onCompacted and goes on to a complete result", ...)
  expect(compactions).toBe(1);
  expect(result.outcome).toBe("complete");
```

- [x] **Step 2: Fehlschlag prüfen.** Parallel: `npx vitest run --project unit test/unit/stream-json-parser.test.ts test/unit/fake-claude.test.ts` und `npx vitest run --project integration test/integration/claude-code-adapter.test.ts` → die neuen Tests FAIL.
- [x] **Step 3: Umsetzen.** In `handleEvents` braucht `compacted` einen eigenen Zweig: Der letzte `else` beendet den Lauf heute als Protokollfehler. In fake-claude `compact` in `ACTION_TYPES` aufnehmen und in `taskOf` eine führende Gliederung entfernen (Muster wie `OUTLINE` in Task 1).
- [x] **Step 4: Prüfen.** Befehle aus Step 2 → PASS, dazu `npm run typecheck` und `npm run lint`.
- [x] **Step 5: Commit.** `Report a compacted chat of Claude Code to the AI request (#527)`

---

### Task 3: Eigene Nachricht für den Ersatzlauf

**Files:**
- Modify: `src/server/plan/ai-request-coordinator.ts` (`AiRequestRun`, `start`, `runToEnd` samt Kommentaren), `chat-service.ts`, `suggestion-service.ts`, `summary-service.ts` (jeweils `prepare`)
- Test: `test/unit/ai-request-coordinator.test.ts`

**Interfaces:**
- Produces: `AiRequestRun = { context: string; message: string; session: AgentSession; fallback?: { context: string; message: string } }`. `fallbackContext` entfällt.

- [x] **Step 1: Tests umstellen.** In den drei `prepare` (Zeilen 564, 654, 823) `fallbackContext: "…"` durch `fallback: { context: "…", message: "fallback task" }` ersetzen, mit dem bisherigen Kontexttext. Zusätzlich:

```ts
// Test "starts exactly one new run under the same requestId …"
expect(t.runs[1]).toMatchObject({ requestId, context: "full ctx", message: "fallback task", session: { mode: "new" } });
```

Die Erwartungen an `t.runs[1]` in den beiden Tests „a summary request …“ und „a resumed chat session …“ ebenso.

- [x] **Step 2: Fehlschlag prüfen.** `npx vitest run --project unit test/unit/ai-request-coordinator.test.ts` → FAIL, der Ersatzlauf fehlt.
- [x] **Step 3: Umsetzen.** Die drei Dienste geben vorerst dieselbe Nachricht in `fallback.message`; das Verhalten bleibt gleich.
- [x] **Step 4: Prüfen.** `npm run test:unit`, `npm run typecheck` → PASS. `grep -rn fallbackContext src test` → kein Treffer.
- [x] **Step 5: Commit.** `Let the fallback run of an AI request have its own message (#527)`

---

### Task 4: Gliederung im Chat

**Files:**
- Modify: `src/server/context/session-planner.ts`, `src/server/context/context-rules.ts`, `src/server/area/file-schemas.ts` (`sessionEntrySchema`), `src/server/plan/chat-service.ts`
- Test: `test/unit/session-planner.test.ts`, `test/unit/context-builder.test.ts` (Block `CONTEXT_RULES`), `test/unit/chat-service.test.ts`, dazu die Bestandstests in Step 5

**Interfaces:**
- Consumes: `buildOutline`, `messageWithOutline`, `contextFingerprint`, `onCompacted`, `fallback`
- Produces:
  - `outlineNeeded(session: SessionPlan, entry: SessionEntry | null, outlineFingerprint: string): boolean`: wahr bei `mode: "new"` oder wenn `entry?.outlineFingerprint` abweicht oder fehlt
  - `SessionEntry.outlineFingerprint?: string` (64 Hex-Zeichen wie `contextFingerprint`)
  - `ChatRunResult` zusätzlich `outlineFingerprint: string; outlineSent: boolean; compacted: boolean`
  - `ChatService.nextContext` liefert zusätzlich `outline: { text: string; fingerprint: string; sent: boolean }`

- [x] **Step 1: Fehlschlagende Tests der Regeln** in `session-planner.test.ts`

```ts
describe("outlineNeeded", () => {
  // plan() und entry() aus der Datei; OUT = "c".repeat(64)
  it("resume or fork with the same outline: not needed")              // → false
  it("resume or fork with another outline or an entry without field") // → true
  it("a new session: always, also with an equal entry")               // → true
});
describe("sessionEntryAfterChatRun: known outline", () => {
  it.each([
    // outcome,     sent,  compacted, gespeicherter outlineFingerprint
    ["complete",    true,  false, OUT],
    ["complete",    false, false, OUT],
    ["aborted",     true,  false, undefined],
    ["incomplete",  true,  false, undefined],
    ["aborted",     false, false, OUT],
    ["incomplete",  false, false, OUT],
    ["complete",    true,  true,  undefined],
    ["complete",    false, true,  undefined],
  ])
});
```

Der bestehende Helfer `run` bekommt `outlineFingerprint: OUT, outlineSent: false, compacted: false`, `saved` bekommt `outlineFingerprint: OUT`.

- [x] **Step 2: Fehlschlagende Tests des Chats** in `chat-service.test.ts`. Neuer Block „plan outline“. Vor der ersten Nachricht einen Geschwisterknoten `OTHER` („2 Betrieb“, Position `a1`) in `t.plan.nodes` aufnehmen. Ein Konzept für `OTHER` in `t.plan.results` ändert dann nur die Gliederung.

| Test | Erwartung |
|---|---|
| `the first message starts with the outline; the saved question has only the planner's text` | `outlineOf(spec.message)` enthält `title="Betrieb"`, `withoutOutline(spec.message)` ist die Frage, `chatLines()[0].text` ist die Frage |
| `an unchanged plan: the next message has no outline` | `specs[1].message` ist genau `"F2"` |
| `another branch changes: same session, unchanged context, the new outline once` | `specs[1].session` ist `resume` mit `SESSION`, `specs[1].context` gleich `specs[0].context`, Gliederung enthält `title="Betrieb" status="concept, not fixed yet"`; `specs[2].message` ist genau `"F3"` |
| `aborted with the outline: sent again; aborted without it: not sent again` | je ein Ablauf mit drei Nachrichten |
| `compacted: sent again without a change` | `specs[1].onCompacted?.()` vor `finishRun`; `specs[2]` hat die Gliederung |
| `not sent: the known outline stays, a change goes with the next message` | F1 vollständig, Änderung, F2 `not_authenticated`, F3 hat die Gliederung |
| `Send again checks anew` | F1 vollständig, Änderung, F2 `incomplete` (mit Gliederung), F2 erneut senden: `resume`, Gliederung erneut dabei |
| `session_unknown: the fallback run has the outline although the first run had none` | `specs[n].message` ist `"F3"`, `outlineOf(specs[n + 1].message)` nicht `null`; nächste Nachricht ohne Gliederung |
| `an entry without the field resumes with the outline` | `resume`, Gliederung dabei |

- [x] **Step 3: Fehlschlag prüfen.** `npx vitest run --project unit test/unit/session-planner.test.ts test/unit/chat-service.test.ts` → die neuen Tests FAIL.
- [x] **Step 4: Umsetzen.**
  - `nextContext` ist die einzige Stelle, die Gliederung und `sent` berechnet. Kontext und Gliederung aus demselben `contextNodes(plan)` bauen, vor dem Lesen des Sitzungseintrags.
  - `prepare`: Nachricht mit Gliederung nur bei `sent`; `fallback.message` immer mit Gliederung.
  - `ChatRun` merkt sich `outlineFingerprint`, `outlineSent`, `compacted`. `rebuildSession` setzt `outlineSent = true` und `compacted = false`.
  - Neue letzte Zeile in `CONTEXT_RULES`, wörtlich (auch in der Erwartung des Tests):

```text
- A message may start with the element <plan-outline>: all nodes of the whole plan with number, title, status and description; current="true" marks the node you work in. It is information about the plan, not a task. Only the latest outline is valid and replaces every earlier one; node numbers in older messages may be outdated.
```

- [x] **Step 5: Bestandstests anpassen.** Wo eine neue Sitzung startet, trägt die Nachricht jetzt die Gliederung. Dort die Erwartung mit `withoutOutline(...)` prüfen, sonst nichts ändern:
  - Unit `chat-service.test.ts`: Zeilen 224, 446, 544, 614, 694 (`message` in `toMatchObject`); Sitzungseintrag ab Zeile 294 um `outlineFingerprint` ergänzen (bei `complete` 64 Hex-Zeichen, sonst `undefined`)
  - Integration: `chat.test.ts` 165, 422; `objective-change.test.ts` 121; `project-folder-read.test.ts` 112; `read-only-agent.test.ts` 149; `session-rebuild.test.ts` 243, 293; `context-freshness.test.ts` 145
  - E2E: `answer-while-working` 157; `objective-change` 133; `session-rebuild` 162; `single-ai-request` 185, 256; `chat-send` 136; `multi-window-reopen` 255; `chat-errors` 201, 261, 312; in `data-notice-proof` 94 und `planning-without-claude` 105 die Hilfsfunktion
  - **Unverändert grün bleiben müssen** die Prüfungen fortgesetzter Sitzungen, zum Beispiel `chat-service.test.ts` 240, 442, 536, 678, `chat.test.ts` 469 und `session-rebuild.test.ts` 242. Schlagen sie fehl, ist die Umsetzung falsch.
- [x] **Step 6: Prüfen.** `npm run typecheck`, `npm run lint`, `npm run build`, danach parallel `npm run test:unit`, `npm run test:integration` und `npm run test:e2e -- answer-while-working objective-change session-rebuild single-ai-request chat-send multi-window-reopen chat-errors data-notice-proof planning-without-claude` → PASS.
- [x] **Step 7: Commit.** `Send the plan outline with a chat message when the session does not know it (#527)`

---

### Task 5: Gliederung bei „Suggest sub-items“ und „Summarize with AI“

**Files:**
- Modify: `src/server/plan/suggestion-service.ts`, `src/server/plan/summary-service.ts` (jeweils `prepare`)
- Test: `test/unit/suggestion-service.test.ts`, `test/integration/suggestions.test.ts`, `test/integration/summary.test.ts`, E2E-Dateien in Step 4

**Interfaces:**
- Consumes: `buildOutline`, `messageWithOutline`, `outlineNeeded`, `fallback`

- [x] **Step 1: Fehlschlagende Tests.** In `suggestions.test.ts` und `summary.test.ts` je Anfrageart (Integration mit fake-claude):

| Test | Erwartung |
|---|---|
| `a one-off session gets the outline before the task` | `resumeId` ist `null`, `outlineOf(stdin)` nicht `null`, `withoutOutline(stdin)` beginnt mit dem Auftrag, Ergebnis `complete` |
| `a fork of a session that knows the outline gets only the task` | `forked`, `outlineOf(stdin)` ist `null` |
| `after a change in another branch the fork gets the new outline; sessions.json stays unchanged and the next chat message gets it too` | `forked`, der neue Knoten in der Gliederung, `chatState()` vorher gleich nachher, nächste Chat-Nachricht mit `resumeId` und Gliederung |

Als Änderung einen Knoten unter 1 anlegen (POST `/nodes`): Er steht in beiden Testplänen nicht im bisherigen Kontext des Testknotens.

- [x] **Step 2: Fehlschlag prüfen.** `npx vitest run --project integration test/integration/suggestions.test.ts test/integration/summary.test.ts` → Test 1 und 3 FAIL.
- [x] **Step 3: Umsetzen** in beiden `prepare`, nach dem Muster von `ChatService.prepare`: Auftrag mit Gliederung, wenn `outlineNeeded`; `fallback.message` immer mit Gliederung.
- [x] **Step 4: Bestandstests anpassen** mit `withoutOutline(...)`:
  - Unit `suggestion-service.test.ts` 132 und 167
  - Integration: `suggestions.test.ts` 276 und `summary.test.ts` 271. Der Ersatzlauf hat jetzt zusätzlich die Gliederung, also `withoutOutline(runs[n + 1].stdin)` mit `runs[n].stdin` vergleichen und `outlineOf(runs[n + 1].stdin)` nicht `null`.
  - E2E: `suggestions.spec.ts` 153, `suggest-abort.spec.ts` 89, `summary.spec.ts` 173
- [x] **Step 5: Prüfen.** `npm run typecheck`, `npm run lint`, `npm run build`, danach parallel `npm run test:unit`, der Befehl aus Step 2 und `npm run test:e2e -- suggest summar` → PASS.
- [x] **Step 6: Commit.** `Send the plan outline with suggestions and summaries (#527)`

---

### Task 6: „Show context“

**Files:**
- Modify: `src/shared/api-schemas.ts` (`contextPreviewSchema`), `src/server/plan/chat-service.ts` (`previewContext`), `src/web/screens/workspace/ContextPanel.tsx`, `src/web/text/messages.ts`, `src/web/styles/base.css`
- Test: `test/unit/chat-service.test.ts`, `test/unit/plan-service.test.ts` (Zeile 614, Beispiel um `outline` ergänzen), `test/integration/context.test.ts`, `test/e2e/show-context.spec.ts`, `test/e2e/english-ui.spec.ts`

**Interfaces:**
- Consumes: `nextContext(...).outline`
- Produces: `ContextPreviewDto` zusätzlich `outline: { text: string; sent: boolean }`. `text` bleibt der bisherige Kontext ohne Gliederung.

- [x] **Step 1: Fehlschlagende Tests**

```ts
// chat-service.test.ts, Block previewContext
it("shows the outline and whether it goes with the next message; looking at it does not count as sending", ...)
  // vor F1: outline.sent true, zweimal abrufen, t.sessions bleibt []; F1 senden: outlineOf(message) === outline.text
  // nach F1: sent false; nach einer Änderung nur in der Gliederung: sent true und neuer Status im Text
// context.test.ts, im Test AC-REQ-036-01; firstRun und secondRun sind die aufgezeichneten Läufe (1.json, 2.json)
  expect(first.body.outline).toEqual({ text: outlineOf(firstRun.stdin), sent: true });
  expect(second.body.outline).toMatchObject({ sent: false });
  expect(outlineOf(secondRun.stdin)).toBeNull();
```

E2E in `show-context.spec.ts`, Region `Plan outline` im Dialog:
- Vor der ersten Nachricht: `Sent with the next AI request of this node.`, alle 6 Knoten des Testplans, genau ein `current="true"`, und zwar bei 2.2.
- Nach einer beantworteten Nachricht (Datenhinweis wie in `session-rebuild.spec.ts` über `consent.json` bestätigen): `Already known to the AI. Not sent again with the next request.`, Gliederung weiter sichtbar.
- Beide Bereiche per Tastatur erreichbar, `expectNoAxeViolations`.

- [x] **Step 2: Fehlschlag prüfen.** `npx vitest run --project unit test/unit/chat-service.test.ts` → FAIL.
- [x] **Step 3: Server und Schema umsetzen.**
- [x] **Step 4: Oberfläche umsetzen.** Im geladenen Zustand zuerst Überschrift (`h3`) „Plan outline“, Hinweis und Bereich, danach Überschrift „Context“ und der bisherige Bereich. Beim Laden und bei Fehlern bleibt nur der bisherige Bereich. Die Gliederung bekommt die eigene Klasse `context-panel__outline` mit denselben Regeln wie `context-panel__text`: Bestehende Tests erwarten genau ein `.context-panel__text`. Sie ist wie dieser `role="region"` mit `tabIndex={0}` und dem Namen „Plan outline“.

```ts
"UI-008.hint": "This is what Ramifold gives the AI for the next AI request of this node. Claude Code may add its own instructions, which are not shown here.",
"UI-008.outline": "Plan outline",
"UI-008.outlineSent": "Sent with the next AI request of this node.",
"UI-008.outlineKnown": "Already known to the AI. Not sent again with the next request.",
"UI-008.context": "Context",
```

- [x] **Step 5: Bestandstests anpassen.** Konstante `HINT` in `show-context.spec.ts`. In `english-ui.spec.ts` Zeile 54 `.context-panel__outline` in die Ausnahmen aufnehmen, weil der Bereich Texte des Planers enthält.
- [x] **Step 6: Prüfen.** `npm run typecheck`, `npm run lint`, `npm run build`, danach parallel `npm run test:unit`, `npx vitest run --project integration test/integration/context.test.ts test/integration/session-rebuild.test.ts` und `npm run test:e2e -- show-context session-rebuild english-ui accessibility dialog-sizes dialog-escape read-only server-down no-execution` → PASS. „Show context“ einmal bei 1280 px und 900 px Breite ansehen: beide Bereiche lesbar und scrollbar.
- [x] **Step 7: Commit.** `Show the plan outline in "Show context" and whether it is sent (#527)`

---

### Task 7: Nachweis über den ganzen Ablauf

**Files:**
- Create: `test/integration/plan-outline.test.ts`

**Interfaces:**
- Consumes: alles aus 1 bis 6; Aufbau (`startTestApp`, Aufzeichnung, `send`, `records`) nach `test/integration/context-freshness.test.ts`

Testplan: Wurzel; 1 mit 1.1, 1.2, 1.3; 2 mit 2.1; darunter 2.1.1 und 2.1.1.1. Der Chat läuft in 2.1. Änderungen unter 1 stehen nicht im bisherigen Kontext von 2.1.

- [x] **Step 1: Tests schreiben**

| Test | Erwartung |
|---|---|
| `it.each`: anlegen (POST `/nodes`), umbenennen und Beschreibung ändern (PATCH), sortieren (1.2 nach oben, POST `/move`), löschen (1.1, DELETE), Status Konzept und festgelegt (POST `/results`), alles unter 1 | nächste Nachricht in 2.1: gleiche `resumeId`, `context` unverändert, Gliederung zeigt die Änderung; beim Löschen und Sortieren auch die neuen Nummern |
| `plan changes alone start no request and leave sessions.json unchanged` | Anzahl der Aufzeichnungen und Datei vorher gleich nachher |
| `three changes, then two messages` | nur die erste Nachricht hat die Gliederung, im letzten Stand |
| `a change that is undone` | keine Gliederung |
| `a node with a fixed plan is used again after a change` | 2.1 festlegen, eine Nachricht senden (neue Sitzung), 1.1 umbenennen, zwei Nachrichten: gleiche Sitzung, Gliederung nur in der ersten |
| `open suggestions and AI drafts are not in the outline` | in 1 Vorschläge und Zusammenfassung anfragen; Gliederung in 2.1 ohne `Clarify requirements`, 1 hat `no result yet` |
| `a compacted chat gets the outline again` | Szenario mit `compact` in der zweiten Antwort: dritte Nachricht mit Gliederung, ohne Planänderung |
| `the chat file has no outline` | keine Datei in `chats/` enthält `<plan-outline>`; nach einer Änderung an 2 startet eine neue Sitzung, deren `<previous-conversation>` sie auch nicht enthält |
| `a restart of Ramifold keeps the known outline` | `t.close()`, neu starten: `resumeId` gesetzt, keine Gliederung |
| `every node knows its own state` | Chats in 2.1 und 1.1; nach einer Änderung bekommt jeder die Gliederung einmal, mit eigenem `current="true"` |
| `accepting suggestions in the node itself` | gleiche Sitzung (seit Aufgabe 9), Gliederung einmal mit den neuen Kindern, danach nicht mehr |

- [x] **Step 2: Ausführen.** `npx vitest run --project integration test/integration/plan-outline.test.ts` → PASS. Die Umsetzung besteht schon; ein Fehlschlag zeigt einen Fehler in 1 bis 6 und wird dort behoben.
- [x] **Step 3: Gegenprobe.** In `outlineNeeded` kurz fest `true` zurückgeben → `three changes, then two messages` und `a change that is undone` schlagen fehl. Danach zurücknehmen.
- [x] **Step 4: Gesamtprüfung.** `npm run lint`, `npm run typecheck`, `npm run build`, danach parallel `npm run test:unit`, `npm run test:integration` und `npm run test:e2e` → PASS.
- [x] **Step 5: Commit.** `Prove when the plan outline is sent (#527)`

---

### Task 8: Prüfung mit echter KI (**kostet Tokens**)

Läuft nie in der CI. **Vor dem Ausführen den Owner fragen** (am 30.12.2026 freigegeben). Schreiben und Typprüfung kosten nichts.

**Files:**
- Create: `test/real-ai/real-claude.ts` (`realClaudeVersion()` aus `read-only-ai.spec.ts` hierher verschieben), `test/real-ai/plan-outline.spec.ts`
- Modify: `test/real-ai/read-only-ai.spec.ts` (Import)

- [x] **Step 1: Ein Test mit drei Fragen** im Knoten „2.1 Etiketten“. Testplan: Wurzel „Lagerverwaltung“, 1 „Wareneingang“ (festgelegt) mit 1.1 „Prüfung“, 2 „Kennzeichnung“ mit 2.1 „Etiketten“ und 2.2 „Drucker“, 2.1.1 „Formate“, 2.1.1.1 „Schriftgrößen“.

| Frage | Erwartung in der Antwort |
|---|---|
| „Welche Knoten hat der ganze Plan? Nenne je Knoten Nummer, Titel und den Status wörtlich wie in der Gliederung.“ | `1.1`, `Prüfung`, `2.1.1.1`, `Schriftgrößen`, `fixed plan` |
| „Welche Knoten liegen über, neben und unter dem aktuellen Knoten, über alle Ebenen? Nenne die Titel.“ | `Kennzeichnung`, `Drucker`, `Formate`, `Schriftgrößen` |
| nach dem Umbenennen von 1.1 in „Stichproben“ (PATCH wie in `show-context.spec.ts`): „Wie heißt Knoten 1.1 jetzt?“ | `Stichproben`; `sessionId` in `sessions.json` unverändert |

Antworten wie in `read-only-ai.spec.ts` als `PROTOCOL` ausgeben, damit sie von Hand geprüft werden können.

- [x] **Step 2: Ohne Kosten prüfen.** `npm run typecheck`, `npm run lint` → ohne Fehler. `npx playwright test --config playwright.real-ai.config.ts --list` → drei Tests in zwei Dateien.
- [x] **Step 3: Commit.** `Add a check of the plan outline with the real AI (#527)`
- [x] **Step 4: Nur nach Zustimmung des Owners:** `npm run build && npm run test:real-ai -- plan-outline` → PASS, drei KI-Anfragen. Am 30.12.2026 im ersten Lauf bestanden.

---

### Task 9: Startkontext ohne Doppelungen (Änderung des Owners vom 30.12.2026)

Regeln: Spezifikation, Abschnitt 3.5.

**Files:**
- Modify: `src/server/context/context-builder.ts`, `src/server/context/context-rules.ts`
- Test: `test/unit/context-builder.test.ts`, `test/integration/plan-outline.test.ts`, `test/integration/chat.test.ts`, `test/e2e/show-context.spec.ts`, `test/e2e/demote-to-concept.spec.ts`

- [x] **Step 1: Fehlschlagende Tests.** Wo ein Test Geschwister oder Kinder im Startkontext verlangt, den Nachweis über die Gliederung führen. Neu: Geschwister umbenannt, beschrieben, gelöscht und Kind angelegt, umbenannt, gelöscht → gleiche Sitzung, Gliederung einmal; Kind festgelegt → neue Sitzung mit seinem Plan.
- [x] **Step 2: Umsetzen.** `buildContext` lässt Geschwister und Kinder ohne festgelegten Plan weg, Kinder mit festgelegtem Plan ohne `<objective>`. Feste Regel ergänzen.
- [x] **Step 3: Prüfen.** Lint, Typprüfung, Build, dann Unit, Integration und E2E → PASS. Danach einmal `npm run test:real-ai -- plan-outline`. Am 30.12.2026 bestanden.

---

## Zuordnung zu den Akzeptanzkriterien aus #527

| Kriterium | Aufgabe |
|---|---|
| KI nennt Knoten anderer Zweige mit Nummer, Titel, Status | 1, 4, 8 |
| KI kennt die Lage über, neben und unter dem Knoten | 1, 8 |
| „Show context“ zeigt alle Knoten und den aktuellen | 6 |
| „Suggest sub-items“ und „Summarize with AI“ erhalten die Gliederung | 5 |
| Jede Planänderung gilt ab der nächsten Anfrage | 7 |
| 500 Zeichen vollständig, länger gekürzt | 1 |
| Knoten ohne Beschreibung | 1 |
| Keine offenen Vorschläge und Entwürfe | 7 |
| Bestehender Chat läuft in derselben Sitzung weiter | 4, 7 |
| KI kennt die Änderung ab der nächsten Nachricht | 4, 7, 8 |
| Ohne Änderung nicht erneut, außer in den genannten Ausnahmen | 4 (Ausnahmen einzeln), 5, 7 |
