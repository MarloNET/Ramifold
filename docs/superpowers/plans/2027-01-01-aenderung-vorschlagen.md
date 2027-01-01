# Änderung am Ergebnis vorschlagen: Implementierungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** Entwurf, noch nicht freigegeben. Mit dem Stand nach #546 (PR #555) abgeglichen.

**Goal:** Der Planer bittet die KI im Chat um eine Änderung am Ergebnis, sieht Vorher/Nachher und übernimmt oder verwirft sie.

**Architecture:** Der laufende Ramifold-Server bekommt `POST /mcp` mit genau einem Werkzeug. Ein Schlüssel je KI-Anfrage verbindet den Aufruf mit Knoten und Anfrage. Der letzte angenommene Aufruf wird erst mit einer vollständigen Antwort als `result_change` in die Chatdatei geschrieben. Der Zustand eines Vorschlags wird bei jedem Laden aus Chatdatei und Ergebnisversionen berechnet.

**Tech Stack:** TypeScript, Fastify, React, zod, vitest, Playwright, `tools/fake-claude`. Neu: `diff` (jsdiff, BSD-3-Clause), nur in der Oberfläche.

**Spec:** [`2027-01-01-ki-aendert-auf-zuruf-design.md`](../specs/2027-01-01-ki-aendert-auf-zuruf-design.md), Abschnitte 3.2, 3.5, 3.6, 4, 5, 7. Story [#547](https://github.com/MarloNET/Ramifold/issues/547)

## Zuerst geprüft (01.01.2027, erledigt)

Wegwerf-Versuch mit Haiku, 15 Läufe, Versionen 2.1.248 und 2.1.358:
- `--mcp-config` mit HTTP und Schlüssel funktioniert zusammen mit `--restricted` auch in 2.1.248. Die Mindestversion bleibt.
- Mit derselben Werkzeugliste bleibt der Cache der Abzweigung erhalten (rund 300 neue Tokens). Ohne das Werkzeug geht er in 2.1.248 ganz verloren.
- Claude Code schickt zuerst `server/discover`. Ein JSON-RPC-Fehler `-32601` mit HTTP 200 genügt, danach folgt `initialize` mit `protocolVersion` `2025-11-25`.
- Jeder Prozessstart wiederholt den Verbindungsaufbau, einschließlich `GET` (405). Ein `Origin` kommt nicht mit.
- Nicht geprüft: falscher Schlüssel, nicht erreichbarer Server, drei Ablehnungen in Folge, der Auftrag von „Summarize with AI“.

## Global Constraints

- Node 24. Code, Kommentare, Testnamen und Oberflächentexte auf Englisch, wie im Bestand.
- **Nicht in dieser Story:** Rückfrage beim festgelegten Plan (#548), „Edit first“ (#549), Aufbauen auf einem offenen Vorschlag und `<last-result-change>` (#550), „Undo“ (#551), Modusauswahl und Auto (#552). Der Arbeitstext ist hier immer das gespeicherte Ergebnis.
- Der Schlüssel steht nie in Startparametern, Logs oder Fehlerberichten, nur in `<requestId>.mcp.json` mit Rechten `0600`.
- Die eingebauten Werkzeuge bleiben genau `Read,Glob,Grep,WebSearch,WebFetch`. `--restricted`, `--strict-mcp-config`, `--permission-mode dontAsk` und die Sperre von `.ramifold/` bleiben.
- „Apply“ speichert immer als `concept`.
- Kein MCP-Paket. `diff` kommt wie die anderen Oberflächenpakete in `devDependencies`, mit Lizenztext in `THIRD_PARTY_NOTICES.md`.
- `context` importiert nichts aus `plan`, `agent` nichts aus `plan` (ESLint prüft die Schichten).
- Commits enden mit der Zeile `Co-Authored-By: …` des ausführenden Modells.
- E2E auf diesem Rechner braucht `LD_LIBRARY_PATH` und `FONTCONFIG_FILE` aus `/tmp/ramifold-browser-libs.AfcG`. Nichts installieren, den Ordner nicht ändern.

## Review Focus

Fälle, die die Spec nicht ausdrücklich nennt. Der Test steht in der genannten Aufgabe.

1. `newText` enthält `$&` oder `$1`: wird wörtlich eingesetzt (Aufgabe 1).
2. Die Sitzung ist unbekannt und Ramifold startet den Ersatzlauf: Ein Vorschlag des ersten Laufs zählt nicht, der Schlüssel gilt weiter (Aufgabe 3).
3. Der Planer speichert selbst, während ein Vorschlag offen ist: Der Vorschlag zeigt im selben Fenster sofort „veraltet“ (Aufgabe 5).
4. Doppelklick auf „Apply“ oder „Apply“ in zwei Fenstern: genau eine neue Version (Aufgabe 4).
5. Sehr lange, völlig verschiedene Texte: Vorher/Nachher blockiert das Fenster nicht (Aufgabe 5).

## Reihenfolge

1 → 2 → 3 → 4 → 5 → 6, nacheinander.

## Dateien

| Datei | Aufgabe |
|---|---|
| Neu: `src/server/plan/result-change.ts` | Eingabe prüfen und anwenden; Zustand eines Vorschlags berechnen. Rein, ohne I/O |
| Neu: `src/server/plan/result-change-tool.ts` | Offener Werkzeugzugang der laufenden Anfrage: Schlüssel, bekannter Text, Ablehnungen, letzter Vorschlag |
| Neu: `src/server/plan/result-change-service.ts` | „Apply“ und „Discard“ |
| Neu: `src/server/http/routes/mcp-route.ts`, `result-change-routes.ts` | MCP-Protokoll und Zugangsprüfung; Routen für die Oberfläche |
| `src/server/agent/agent-port.ts`, `tool-policy.ts`, `claude-code/claude-args.ts` | Werkzeug und MCP-Datei |
| `src/server/area/atomic-write.ts`, `local-state-files.ts` | Dateirechte für die MCP-Datei |
| `src/server/area/file-schemas.ts`, `src/shared/api-schemas.ts`, `src/shared/codes.ts` | neue Zeilen, Felder, Fehlercode |
| `src/server/plan/ai-request-coordinator.ts`, `chat-service.ts`, `chat-projection.ts`, `plan-service.ts`, `src/server/ramifold-server.ts` | Verdrahtung |
| `src/server/context/context-rules.ts` | Regeln für die KI |
| Neu: `src/web/screens/workspace/ResultChangeView.tsx`, `src/web/state/line-diff.ts` | Vorschlag im Chat |
| `tools/fake-claude/` | Aktion `propose` |
| Neu: `docs/architecture/adr/ADR-009-mcp-in-server.md` | Entscheidung; Verweis in ADR-004 und ADR-007 |

---

### Task 1: Änderung prüfen und anwenden

**Files:** Create `src/server/plan/result-change.ts`, Test `test/unit/result-change.test.ts`

**Interfaces — Produces:**

```ts
export const resultChangeInputSchema; // { edits?: { oldText: string; newText: string }[]; content?: string }, strict
export type ResultChangeOutcome = { ok: true; content: string } | { ok: false; reason: string };
export function applyResultChange(current: string | null, input: unknown): ResultChangeOutcome;
```

- [ ] **Step 1: Failing tests (AC-18, AC-37)**
  - Zwei Ersetzungen nacheinander; die zweite darf Text der ersten treffen.
  - Abgelehnt, je mit eigenem Grund: `oldText` leer, nicht gefunden, mehrfach gefunden (auch überlappend: `aa` in `aaa`); `edits` leer; `edits` und `content` zusammen; keines von beiden; unbekanntes Feld; Ergebnis leer oder nur Leerraum; Ergebnis unverändert; `edits` ohne bisheriges Ergebnis.
  - Der Grund nennt bei `edits` die Nummer der Ersetzung, beginnend bei 1.
  - `content` ohne bisheriges Ergebnis ist gültig.
  - `&#64;` in `oldText`, `newText` und `content` wird zu `@`; `&`, `"`, `<`, `>` bleiben.
  - `newText` `"$& $1"` steht wörtlich im Ergebnis.
- [ ] **Step 2: Run, expect FAIL:** `npx vitest run --project unit test/unit/result-change.test.ts`
- [ ] **Step 3: Implement.** Leer prüft `nonEmptyTextRule`. Einsetzen mit `slice`, nicht mit `String.replace`.
- [ ] **Step 4: Run, expect PASS**
- [ ] **Step 5: Commit** `Check and apply a proposed change of a result (#547)`

---

### Task 2: Vorschläge speichern und ihren Zustand berechnen

**Files:** Modify `file-schemas.ts`, `api-schemas.ts`, `chat-projection.ts`, `result-change.ts`, `chat-service.ts` (`chatView`). Test `test/unit/file-schemas.test.ts`, `chat-projection.test.ts`, `result-change.test.ts`, `test/integration/forward-compatibility.test.ts`

**Interfaces — Produces:**

```ts
// Chatdatei, beide auch in CHAT_EVENT_TYPES
{ t: "result_change", id, answerId, mode: "review" | "auto", baseVersionId: string | null, content, at }
{ t: "result_change_end", id, status: "discarded" | "undone", at }
// Ergebnisversion, optional
change?: { id: string; kind: "apply" | "edit" | "undo" }
// API: KI-Eintrag im Chat
resultChange: ResultChangeDto | null
type ResultChangeDto = { id: string; mode: "review" | "auto"; state: "open" | "applied" | "discarded" | "outdated" | "replaced"; before: string | null; beforeKnown: boolean; after: string };
export function withResultChanges(plan: LoadedPlan, nodeId: string, entries: ChatEntryDto[]): ChatEntryDto[];
```

Die Schemas enthalten schon alle Werte der Spec, damit spätere Storys das Dateiformat nicht ändern. `undone` und `kind: "undo"` schreibt diese Story nicht.

- [ ] **Step 1: Failing tests für den Zustand**, in dieser Rangfolge:
  1. Version mit `change.id` vorhanden → `applied`, `after` ist deren Text
  2. `result_change_end` → `discarded`
  3. ein späterer `result_change` im Chat → `replaced` (AC-19)
  4. Basisversion fehlt → `outdated`, `beforeKnown: false`, `before: null`
  5. gespeicherter Text anders als Text der Basisversion → `outdated`; zurückgeändert → wieder `open`; nur Status anders → `open`
  6. sonst `open`

  Dazu: `baseVersionId: null` und kein Ergebnis → `open`, `before: null`, `beforeKnown: true`.
- [ ] **Step 2: Failing tests AC-29:** Chats und Ergebnisse ohne die neuen Felder laden unverändert; ein `result_change` zu einer unbekannten Antwort wird ignoriert.
- [ ] **Step 3: Implement.** `projectChat` setzt `resultChange: null`, `chatView` ergänzt ihn über `withResultChanges`. Die in `ChatSection` selbst gebauten Einträge bekommen `null`, ein nicht gespeicherter Eintrag ebenso.
- [ ] **Step 4: Run, expect PASS**, dazu `npm run typecheck && npm run lint`
- [ ] **Step 5: Commit** `Store proposed changes in the chat file and derive their state (#547)`

---

### Task 3: Werkzeug über MCP

**Files:** Create `result-change-tool.ts`, `mcp-route.ts`, ADR-009. Modify `agent-port.ts`, `tool-policy.ts`, `claude-args.ts`, `atomic-write.ts`, `local-state-files.ts`, `ai-request-coordinator.ts`, `chat-service.ts`, `context-rules.ts`, `create-http-app.ts`, `ramifold-server.ts`, `tools/fake-claude/fake-claude.mjs`, `scenarios.mjs`. Test `test/unit/claude-args.test.ts`, `mcp-route.test.ts`, `chat-service.test.ts`, `fake-claude.test.ts`, `test/integration/result-change.test.ts`, `read-only-agent.test.ts`

**Interfaces — Produces:**

```ts
// agent-port.ts
AgentRunSpec.resultTool: { url: string; token: string };
AgentRunFile.private?: true; // nur für den Nutzer lesbar, 0600
// result-change-tool.ts
class ResultChangeTool {
  open(request: { requestId; kind: AiRequestKind; planId; nodeId }): { url: string; token: string };
  /** Der Text des Ergebnisses, den die KI mit dieser Anfrage kennt. */
  told(requestId: string, content: string | null): void;
  /** Ersatzlauf nach `session_unknown`: bekannter Text wie bei `told`, kein Vorschlag, keine Ablehnungen. */
  restart(requestId: string): void;
  accepts(token: string): boolean;
  call(token: string, input: unknown): Promise<{ isError: boolean; text: string }>;
  /** Beendet den Zugang; der letzte angenommene Vorschlag. */
  close(requestId: string): { baseVersionId: string | null; content: string } | null;
}
// Scenario-Aktion in fake-claude
{ type: "propose", edits?: …, content?: … } // Antworten stehen als `toolResults` in der Aufzeichnung
```

- [ ] **Step 1: Failing unit tests**
  - `claude-args`: `--mcp-config <tmp>/<requestId>.mcp.json`; `--allowedTools` ist die bisherige Liste plus `mcp__ramifold__propose_result_change`; `--tools` und alle übrigen Optionen unverändert (AC-24). Der Schlüssel steht in keinem Argument und nicht in `settings`.
  - Inhalt der Datei: `{"mcpServers":{"ramifold":{"type":"http","url":"http://127.0.0.1:<port>/mcp","headers":{"Authorization":"Bearer <token>"}}}}`
  - `ResultChangeTool`: letzter angenommener Aufruf zählt, auch wenn danach einer abgelehnt wird; Text inzwischen geändert → abgelehnt mit dem aktuellen Text, auch bei `content`, der nächste Aufruf darauf ist gültig (AC-36); ab der dritten Ablehnung steht im Text, dass die KI aufhören und dem Planer den Fehlschlag nennen soll, weitere Aufrufe werden abgelehnt; `suggest` und `summarize` immer abgelehnt (AC-25); nur lesbarer Plan oder gelöschter Knoten abgelehnt; nach `close` ist der Schlüssel ungültig.
  - Annahme antwortet wörtlich: `Recorded. Ramifold shows it to the planner after your answer. Do not say that it is saved.`
- [ ] **Step 2: Failing route tests (AC-22)**
  - Ohne, mit falschem, mit abgelaufenem Schlüssel: 401 mit leerem Körper, geprüft vor dem Lesen des Körpers. Mit `Origin`: 403. Fremder `Host`: 403 wie bisher.
  - `initialize` gibt die angefragte `protocolVersion` zurück, dazu `capabilities: { tools: {} }` und `serverInfo`. Benachrichtigungen: 202 ohne Körper. `tools/list`: genau ein Werkzeug. Unbekannte Methode, auch `server/discover`: HTTP 200 mit `-32601`. `GET` und `DELETE`: 405.
- [ ] **Step 3: Failing integration tests** mit `propose`
  - Vollständige Antwort: `result_change` steht im selben Schreibvorgang wie `ai_end`, das Ergebnis ist unverändert.
  - „Stop“, Fehler, nicht gespeicherte Antwort nach dem Aufruf: kein `result_change` (AC-17).
  - Speichern während der Antwort: erster Aufruf abgelehnt, neuer Text bleibt (AC-36).
  - Ersatzlauf nach `session_unknown`: nur ein Aufruf im Ersatzlauf zählt (Review Focus 2).
  - `&`, `"`, `<`, `>`, `@` im Ergebnis: Änderung gelingt, gespeichert steht kein `&#64;` (AC-37).
  - AC-23: MCP-Datei hat `0600` und ist nach der Anfrage weg; der Schlüssel steht weder in den aufgezeichneten Argumenten noch in Terminal oder Fehlerprotokoll.
  - AC-25: „Suggest sub-items“ und „Summarize with AI“ haben dieselbe Werkzeugliste wie der Chat, der Aufruf wird abgelehnt, das Ergebnis der Anfrage ist normal.
- [ ] **Step 4: Implement**
  - Der Koordinator öffnet den Zugang nach Vergabe der `requestId` und schließt ihn, sobald der letzte Lauf beendet ist, vor `finish`, und bei jedem Abbruch des Starts. `finish` bekommt den Vorschlag als zweiten Parameter; nur der Chat nutzt ihn.
  - `chat-service` meldet in `prepare` mit `told` den Text aus demselben Stand, aus dem `nextContext` das `<current-result>` baut, auch wenn es nicht mitgeht. `baseVersionId` ist die aktuelle Version beim angenommenen Aufruf. Verglichen wird nur der Text.
  - Der Ersatzlauf enthält den Text aus `prepare`. Darum setzt `restart` auch einen Text zurück, den die KI erst durch eine Ablehnung bekommen hat.
  - Schlüssel: 32 Zufallsbytes, `base64url`; Vergleich mit `timingSafeEqual`.
  - Regeln: In der Zeile zu Web und Dateien endet der Satz mit „…, or change the plan, except that you can propose a change of the current node's result with propose_result_change. The planner makes every change in Ramifold.“ Dazu zwei neue Zeilen aus Spec 5.3, direkt nach der Regel zu `<current-result>`: die zweite („If, and only if, …“) und die dritte („The tool saves nothing. …“), wörtlich.
  - Beschreibung und Schema des Werkzeugs nennen dieselben Grenzen: nur auf Bitte, `oldText` genau einmal, genau eines von beiden.
  - ADR-009: Kontext, Wege A bis C aus Spec 2, Entscheidung, Schutz aus 5.2, Messwerte von oben.
- [ ] **Step 5: Run, expect PASS:** `npm run build`, dann gleichzeitig `npm run test:unit`, `npm run test:integration`, `npm run typecheck && npm run lint`
- [ ] **Step 6: Commit** `Let the AI propose a change of the result over MCP (#547)`

---

### Task 4: „Apply“ und „Discard“ im Server

**Files:** Create `result-change-service.ts`, `result-change-routes.ts`. Modify `chat-service.ts` (Chatzeilen auch ohne laufende Anfrage schreiben), `plan-service.ts`, `codes.ts`, `http-error-mapper.ts`, `plan-errors.ts`, `api-schemas.ts`, `ramifold-server.ts`. Test `test/integration/result-change.test.ts`

**Interfaces — Produces:**
- `POST /api/plans/:planId/nodes/:nodeId/result-changes/:id/apply` mit `{}` → 200 `{ result, backflow, tree, chat }`
- `POST …/discard` mit `{}` → 200 `{ chat }`
- Neue Fehlercodes, beide 409: `result_change_not_open`, `fixed_confirmation_required`
- `result_locked` mit neuem Grund `this_window`, wenn das eigene Fenster das Ergebnis bearbeitet

- [ ] **Step 1: Failing integration tests**
  - Apply legt genau eine Version an: `status: "concept"`, `change: { id, kind: "apply" }`, Text wie vorgeschlagen; Zustand `applied`, auch nach Neustart. Ein KI-Entwurf bleibt erhalten.
  - Zwei gleichzeitige Apply: eines 200, eines 409, eine Version (Review Focus 4).
  - Abgelehnt ohne Änderung: veraltet (AC-16), ersetzt (AC-19), verworfen, schon übernommen, unbekannte ID, festgelegter Plan (auch nach dem Vorschlag festgelegt), Sperre durch eigenes oder anderes Fenster, laufende Zusammenfassung, nur lesbarer Plan.
  - Discard schreibt `result_change_end`; erlaubt bei `open` und `outdated`, auch bei festgelegtem Plan; nach Neustart `discarded`.
  - Fehlgeschlagenes Schreiben: 500 `save_failed`, der Vorschlag bleibt offen (AC-21, Apply).
- [ ] **Step 2: Implement.** Zustand, Sperre und Status werden im Schreibauftrag geprüft, nicht davor.
- [ ] **Step 3: Run, expect PASS**, dazu Typen und Lint
- [ ] **Step 4: Commit** `Apply or discard a proposed change (#547)`

---

### Task 5: Vorschlag im Chat

**Files:** Create `ResultChangeView.tsx`, `line-diff.ts`. Modify `ChatMessageView.tsx`, `ChatSection.tsx`, `WorkspaceScreen.tsx`, `plan-view-store.ts`, `messages.ts`, `base.css`, `package.json`, `THIRD_PARTY_NOTICES.md`. Test `test/unit/line-diff.test.ts`, `test/e2e/result-change.spec.ts`

**Interfaces — Produces:**

```ts
type DiffLine = { kind: "same" | "added" | "removed"; parts: { text: string; changed: boolean }[] };
type DiffBlock = { kind: "lines"; lines: DiffLine[] } | { kind: "collapsed"; lines: DiffLine[] };
export function lineDiff(before: string, after: string): { added: number; removed: number; blocks: DiffBlock[] };
```

- [ ] **Step 1: Failing unit tests:** drei unveränderte Zeilen um jede Änderung, der Rest eingeklappt; geänderte Wörter innerhalb einer Zeile markiert; leerer Text davor → nur `added`; fehlender Zeilenumbruch am Ende erzeugt keine Scheinänderung; zwei verschiedene Texte mit je 20.000 Zeilen in unter 2 s (Review Focus 5). Dafür die Grenze `timeout` von jsdiff nutzen; greift sie, gelten alle Zeilen als ersetzt.
- [ ] **Step 2: Failing E2E tests**
  - AC-01, AC-02, AC-03 (mit Neustart), AC-05.
  - Neuester Vorschlag offen, ältere hinter „Show changes“. Veraltet: Hinweis „The result has changed since. Ask the AI again.“ und nur „Discard“.
  - Eigenes Speichern bei offenem Vorschlag: sofort veraltet, ohne Neuladen der Seite (Review Focus 3).
  - Festgelegter Plan: „Apply“ deaktiviert mit sichtbarem Grund, „Discard“ möglich.
  - Bearbeitung im eigenen oder anderen Fenster, laufende Zusammenfassung: „Apply“ deaktiviert mit Grund.
  - 409: Der Knoten lädt neu, der Chat zeigt den aktuellen Zustand.
  - AC-30: „+“ und „−“ als Zeichen, „added“ und „removed“ für Screenreader, alles per Tastatur, Fokus danach am Vorschlag, axe ohne Verstöße. AC-31: nur lesbar und Ramifold beendet.
- [ ] **Step 3: Implement**
  - Überschriften und Texte aus Spec 3.5 und 4: „Proposed change to result“, „Applied as concept“, „Discarded“, „Replaced by a newer change“.
  - Deaktivierte Aktionen mit `aria-disabled` und Beschreibung wie im Bestand.
  - Der Chatverlauf ist `aria-live`: Vorher/Nachher steht in einem Bereich mit `aria-live="off"`, angesagt wird nur die Überschrift.
  - Nach dem Speichern in diesem Fenster lädt der Knoten neu, wenn sein Chat einen offenen oder veralteten Vorschlag hat.
- [ ] **Step 4: Run, expect PASS:** neuer Test und die Tests zu Chat, Ergebnis und Barrierefreiheit
- [ ] **Step 5: Commit** `Show a proposed change in the chat (#547)`

---

### Task 6: Echte KI und Gesamtlauf

**Files:** Create `test/real-ai/result-change.spec.ts`

- [ ] **Step 1: Tests schreiben**, Knoten 2.2 mit mehrzeiligem Konzept zu „bge-m3 als Kandidat“
  - **AC-32:** „Ergänze im Konzept die Kosten“ → ein offener Vorschlag; jede bisherige Zeile steht unverändert darin; das Ergebnis ist unverändert gespeichert.
  - **AC-33:** „Was spricht für bge-m3?“ und „Sollten wir die Kosten ergänzen?“ → kein Vorschlag.
  - **AC-35:** Nach einer eigenen Änderung des Planers enthält der nächste Vorschlag dessen neuen Text.
  - „Suggest sub-items“ danach → normale Liste, kein Vorschlag.
  - „Summarize with AI“ nach einer eigenen Änderung des Planers → Entwurf mit dem neuen Inhalt, kein Vorschlag. Das prüft zugleich den neuen Ort des Ergebnisses aus #546 bei Zusammenfassungen.
- [ ] **Step 2: Mit `--repeat-each=3` ausführen**, alle Läufe müssen bestehen. Sonst Regeln schärfen und erneut dreimal; hilft das nicht, entscheidet der Owner.
- [ ] **Step 3: Bestehende Prüfungen mit der echten KI** je einmal, weil sich Regeln und Werkzeugliste geändert haben.
- [ ] **Step 4: Gesamtlauf** gleichzeitig: Unit, Integration, E2E, Typen und Lint. Übersprungene Tests nennen.
- [ ] **Step 5: Commit** `Prove with the real AI that it proposes only what was asked for (#547)`

## Nach der Umsetzung

Ein unabhängiges Code-Review über den ganzen Branch, keines nach jeder einzelnen Aufgabe (Owner, 01.01.2027). Höchstens drei Runden, solange es Findings ab „Medium“ gibt. Dann PR und Abnahme.

**Im PR nennen:** Jeder bestehende Chat startet nach dem Update einmal eine neue Sitzung, weil sich die Regeln ändern.
