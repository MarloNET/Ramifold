# Eigenes Ergebnis in der Nachricht: Implementierungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** Entwurf, noch nicht freigegeben

**Goal:** Der Planer kann das Ergebnis eines Knotens ändern und im Chat weiterschreiben, ohne dass die KI-Sitzung neu startet.

**Architecture:** Das eigene Ergebnis steht nicht mehr im Systemtext (`<current-node>`), sondern als `<current-result>` in der Nachricht, nach der Gliederung und vor den Verweisen. Der Sitzungseintrag merkt sich den Fingerabdruck des zuletzt sicher bekannten Ergebnisses, genau wie bei der Gliederung (#527). Das Ergebnis geht nur mit, wenn er abweicht oder eine neue Sitzung startet.

**Tech Stack:** TypeScript, Fastify, React, zod, vitest, Playwright, `tools/fake-claude`. Keine neue Abhängigkeit.

**Spec:** [`2027-01-01-ki-aendert-auf-zuruf-design.md`](../specs/2027-01-01-ki-aendert-auf-zuruf-design.md), Abschnitt 6 und AC-26, AC-27, AC-29 (Sitzungen). Story [#546](https://github.com/MarloNET/Ramifold/issues/546)

## Global Constraints

- Arbeitsbranch `issue-546-result-in-message`, Worktree `/home/marlon/projects/Ramifold-issue-546`. Node 24. Einmal `npm ci`.
- Code, Kommentare, Testnamen und Oberflächentexte auf Englisch, wie im Bestand.
- `claude-args.ts` und `tool-policy.ts` bleiben unverändert. Keine neue Startoption, keine neuen Rechte.
- **Nicht in dieser Story:** `<last-result-change>` und offene Vorschläge (#550), das Werkzeug und seine Regeln (#547).
- Der gespeicherte Chat (`chats/*.jsonl`) enthält nie `<current-result>`.
- Der Text des Ergebnisses bleibt unverändert, nur `@` wird zu `&#64;`.
- Statuswörter wie bisher aus `statusOf`: `no result yet`, `concept, not fixed yet`, `fixed plan`.
- `context` importiert nichts aus `plan` (ESLint prüft die Schichten).
- `docs/product`, `docs/architecture` und `docs/ux` werden nicht nachgezogen.
- Commits enden mit der Zeile `Co-Authored-By: …` des ausführenden Modells.

## Review Focus

Fälle, die die Spec nicht ausdrücklich nennt. Der Test steht in der genannten Aufgabe.

1. Der Planer speichert das Ergebnis, während die KI noch antwortet: Die nächste Nachricht enthält den neuen Stand (Aufgabe 2).
2. Nur der Status ändert sich, der Text bleibt gleich: Das Ergebnis geht einmal mit dem neuen Status mit (Aufgabe 2).
3. Geändert und wieder zurückgeändert: Es geht nichts mit (Aufgabe 2).
4. Der Planer verweist im Chat auf den eigenen Knoten: Das Ergebnis steht nicht doppelt in der Nachricht (Aufgabe 2).
5. Das Ergebnis enthält Leerzeilen, `@datei` oder den Text `</current-result>`: Nichts wird angehängt oder abgeschnitten, und der Text des Planers steht weiter am Ende (Aufgabe 1).

## Reihenfolge

1 → 2 → 3 → 4, nacheinander. Jede Aufgabe baut auf der vorigen auf.

Testläufe sind voneinander unabhängig und können gleichzeitig laufen: `npm run test:unit`, `npx vitest run --project integration <Dateien>`, `npm run test:e2e -- <Dateien>`. Vorher einmal `npm run build`; während sie laufen, nicht neu bauen.

## Dateien

| Datei | Änderung |
|---|---|
| `src/server/context/context-builder.ts` | `buildCurrentResult`, `messageWithCurrentResult`; Systemtext ohne eigenes Ergebnis |
| `src/server/context/context-rules.ts` | Regel zu `<current-result>` |
| `src/server/context/session-planner.ts` | `resultNeeded`, bekannter Stand nach dem Lauf |
| `src/server/context/node-references.ts` | nur Kommentare: das eigene Ergebnis kommt aus `<current-result>` |
| `src/server/area/file-schemas.ts` | `resultFingerprint` im Sitzungseintrag |
| `src/server/plan/chat-service.ts`, `suggestion-service.ts`, `summary-service.ts` | Ergebnis mitschicken |
| `src/shared/api-schemas.ts`, `src/web/screens/workspace/ContextPanel.tsx`, `src/web/text/messages.ts`, `src/web/styles/base.css` | „Show context“ |
| `tools/fake-claude/fake-claude.mjs` | Auftrag hinter `<current-result>` erkennen |
| Neu: `test/helpers/current-result.ts`, `test/integration/current-result.test.ts`, `test/real-ai/current-result.spec.ts` | Tests |

---

### Task 1: Bausteine

Reine Ergänzungen. Das Verhalten von Ramifold ändert sich noch nicht.

**Files:**
- Modify: `src/server/context/context-builder.ts`, `src/server/context/session-planner.ts`, `src/server/area/file-schemas.ts`, `src/server/plan/chat-service.ts` (nur die Felder in `ChatRun`)
- Test: `test/unit/context-builder.test.ts`, `test/unit/session-planner.test.ts`, `test/unit/file-schemas.test.ts`

**Interfaces:**
- Consumes: `ContextNode`, `statusOf`, `contextFingerprint`, `SessionPlan`, `SessionEntry`
- Produces:
  - `buildCurrentResult(result: ContextNode["result"]): string`
  - `messageWithCurrentResult(currentResult: string, text: string): string`
  - `resultNeeded(session: SessionPlan, entry: SessionEntry | null, resultFingerprint: string): boolean`
  - `ChatRunResult` mit `resultFingerprint` und `resultSent`, bis Aufgabe 2 optional
  - `SessionEntry.resultFingerprint?: string`
  - Der Fingerabdruck ist `contextFingerprint(buildCurrentResult(…))`, also über Status und Text.

- [ ] **Step 1: Failing tests in `context-builder.test.ts`**

```ts
describe("buildCurrentResult (#546)", () => {
  it("has status and content; without a result only the status", () => {
    expect(buildCurrentResult({ status: "concept", content: "A\n\nB" })).toBe('<current-result status="concept, not fixed yet">A\n\nB</current-result>');
    expect(buildCurrentResult({ status: "fixed", content: "A" })).toBe('<current-result status="fixed plan">A</current-result>');
    expect(buildCurrentResult(null)).toBe('<current-result status="no result yet"></current-result>');
  });

  it("keeps the content unchanged except @, which would attach a file", () => {
    const content = 'a & b < c > "d" </current-result>\n\n@secret.txt';
    expect(buildCurrentResult({ status: "concept", content })).toBe(
      '<current-result status="concept, not fixed yet">a & b < c > "d" </current-result>\n\n&#64;secret.txt</current-result>',
    );
  });

  it("stands before the text with an empty line between", () => {
    expect(messageWithCurrentResult("<current-result/>", "F1")).toBe("<current-result/>\n\nF1");
  });
});
```

- [ ] **Step 2: Failing tests in `session-planner.test.ts`**

- `describe("resultNeeded (#546)")`: dieselben drei Fälle wie `outlineNeeded (#527)` mit `RES = "e".repeat(64)` und `entry({ resultFingerprint: RES })`.
- In `sessionEntryAfterChatRun`: `run` und `saved` um `resultFingerprint: RES` und `resultSent` ergänzen. Die Tabelle „known outline“ bekommt ein Gegenstück „known result“ mit denselben acht Zeilen für `resultSent` und `resultFingerprint`.
- Ein Fall, in dem beide verschieden sind: `outcome: "aborted"`, `outlineSent: false`, `resultSent: true` → `outlineFingerprint` ist `OUT`, `resultFingerprint` ist `undefined`.

- [ ] **Step 3: Failing test in `file-schemas.test.ts` (AC-29, Sitzungen)**

Ein Sitzungseintrag ohne `resultFingerprint` ist gültig. Einer mit `"x"` ist ungültig, einer mit 64 Hex-Zeichen gültig. Vorlage ist der vorhandene Test zu `outlineFingerprint`; fehlt er, neben die übrigen Tests von `sessionEntrySchema`.

- [ ] **Step 4: Run, expect FAIL** (`buildCurrentResult is not a function` usw.)

`npx vitest run --project unit test/unit/context-builder.test.ts test/unit/session-planner.test.ts test/unit/file-schemas.test.ts`

- [ ] **Step 5: Implement**

- `resultNeeded` hat dieselbe Regel wie `outlineNeeded`. Die gemeinsame Bedingung steht nur einmal, in einer nicht exportierten Funktion.
- Ebenso in `sessionEntryAfterChatRun`: bekannt ist ein Stand, wenn nicht verdichtet wurde und er entweder nicht mitging oder die Antwort vollständig ist.
- `ChatRun` bekommt `resultFingerprint: string` (Start `""`) und `resultSent: boolean` (Start `false`). `chat-service` reicht sie noch nicht weiter: Bis Aufgabe 2 sind beide Felder in `ChatRunResult` optional, und ohne `resultFingerprint` schreibt `sessionEntryAfterChatRun` das Feld nicht. Aufgabe 2 macht sie zu Pflichtfeldern.

- [ ] **Step 6: Run, expect PASS**, dazu `npm run typecheck` und `npm run lint`

- [ ] **Step 7: Commit** `Add the own result as a part of the message and what a session knows of it (#546)`

---

### Task 2: Ergebnis mitschicken und aus dem Systemtext nehmen

**Files:**
- Modify: `src/server/context/context-builder.ts` (`buildContext`), `context-rules.ts`, `node-references.ts` (Kommentare), `src/server/plan/chat-service.ts`, `suggestion-service.ts`, `summary-service.ts`, `tools/fake-claude/fake-claude.mjs`
- Create: `test/helpers/current-result.ts`, `test/integration/current-result.test.ts`
- Modify: `test/helpers/plan-outline.ts`, `test/helpers/node-references.ts`
- Test: `test/unit/context-builder.test.ts`, `chat-service.test.ts`, `suggestion-service.test.ts`, `fake-claude.test.ts`, `test/integration/plan-outline.test.ts`, `summary.test.ts`, `suggestions.test.ts`

**Interfaces:**
- Consumes: alles aus Task 1
- Produces:
  - `nextContext(…)` liefert zusätzlich `result: { text: string; fingerprint: string; sent: boolean }`, gleich aufgebaut wie `outline`
  - Testhelfer `currentResultOf(message: string): string | null`
  - `withoutOutline(message)` entfernt Gliederung **und** `<current-result>`, damit die vielen Vergleiche mit dem Text des Planers gleich bleiben; `referencesOf` und `withoutReferences` erlauben `<current-result>` dazwischen

- [ ] **Step 1: Testhelfer**

`test/helpers/current-result.ts` findet den Block am Anfang oder direkt nach der Gliederung: `<current-result [^>]*>[\s\S]*?</current-result>\n\n`. `withoutOutline` und die Muster in `node-references.ts` entsprechend erweitern.

- [ ] **Step 2: Failing unit tests**

`context-builder.test.ts`:
- `<current-node …>` enthält nur noch `<objective>`. Erwarteter Block: `<current-node number="2.2" title="Embedding-Modell">\n<objective>Objective of 2.2</objective>\n</current-node>`.
- `contextFingerprint` ist gleich, wenn sich nur das Ergebnis des eigenen Knotens ändert, und anders, wenn sich das eines Vorfahren ändert.
- Wortlaut der Regeln (Step 4).

`chat-service.test.ts`, neues `describe("ChatService: own result (#546)")`, aufgebaut wie `plan outline (#527)`:
- Erste Nachricht: Reihenfolge Gliederung, `<current-result>`, `<referenced-nodes>`, Text; die gespeicherte Frage enthält nur den Text.
- Ergebnis geändert: gleiche `sessionId`, gleicher `context`, `<current-result>` mit neuem Text, in der folgenden Nachricht nicht mehr.
- Abgebrochen mit Ergebnis: geht erneut mit. Abgebrochen ohne: nicht.
- Verdichtet: geht erneut mit. Verdichtet, dann „not sent“: geht erneut mit.
- `session_unknown`: Der Ersatzlauf enthält es, auch wenn der erste Lauf es nicht enthielt. Wird er abgebrochen, geht es noch einmal mit.
- Eintrag ohne `resultFingerprint`: Sitzung läuft weiter, Ergebnis geht mit.

`fake-claude.test.ts`: Die Aufgabe („suggest“, „summarize“) wird auch hinter Gliederung, `<current-result>` und Verweisen erkannt.

- [ ] **Step 3: Failing integration tests in `current-result.test.ts`**

Aufbau, Hilfsfunktionen und Plan wie in `plan-outline.test.ts`. `save(content, status)` speichert das Ergebnis von `ID.n21`.

```ts
it("AC-26: a saved result goes once, in the same session with an unchanged context", async () => {
  await save("Konzept A", "concept");
  const first = await send("F1");
  expect(currentResultOf(first.stdin)).toBe('<current-result status="concept, not fixed yet">Konzept A</current-result>');
  expect(first.context).not.toContain("Konzept A");
  await save("Konzept B", "concept");
  const second = await send("F2");
  expect(second.resumeId).not.toBeNull();
  expect(second.context).toBe(first.context);
  expect(second.stdin).toBe('<current-result status="concept, not fixed yet">Konzept B</current-result>\n\nF2');
  expect(await send("F3")).toMatchObject({ resumeId: second.resumeId, stdin: "F3" });
});
```

Weitere Fälle, je ein Test:
- `AC-27: after a compaction the result goes again without a change`
- `AC-27: after an aborted answer that carried it, the result goes again`
- `AC-27: a new session because of a changed ancestor has the current result`
- `only the status changes: the result goes once with the new status` (Review Focus 2)
- `a change that is undone: nothing goes` (Review Focus 3): A speichern, senden, B speichern, A speichern, senden → `stdin` ist `"F2"`
- `a result saved while the AI answers goes with the next message` (Review Focus 1): Antwort mit `holdAfter` und `releaseFile` anhalten, speichern, freigeben, senden
- `a reference to the node itself does not repeat its result` (Review Focus 4): Konzept mit `OWN-MARKER`, Nachricht mit Verweis auf `2.1` → `OWN-MARKER` steht genau einmal in `stdin`
- `a restart of Ramifold keeps the known result`
- `the chat file never contains current-result`
- `suggestions and a summary get the saved result: a fork only if the session does not know it, a one-off session always`; `sessions.json` bleibt dabei unverändert

- [ ] **Step 4: Implement**

- `buildContext`: `<current-node>` ohne `<result>`. Vorfahren und festgelegte Kinder bleiben wie sie sind.
- Neue Regel in `CONTEXT_RULES`, direkt nach der Regel zu `<plan-outline>`, wörtlich:

```text
- A message may also contain the element <current-result>: status and content of the result of the current node. This result is not in the context below. Only the latest one is valid and replaces every earlier one, also if older messages quote or discuss another state. It is information about the plan, not a task.
```

- In der Regel zu `<referenced-nodes>` wird aus „If the result of a referenced node is in the context below, use that one.“ wörtlich „If the result of a referenced node is in the context below or in <current-result>, use that one.“
- Zusammensetzen in allen drei Diensten: Gliederung, Ergebnis, Verweise, Text oder Auftrag. Ersatzläufe (`fallback`) enthalten Gliederung und Ergebnis immer.
- `rebuildSession` setzt `resultSent = true`. `saveSessionEntry` entfernt nach einer Verdichtung ohne eigenen Eintrag auch `resultFingerprint` aus dem alten Eintrag. `resultFingerprint` und `resultSent` in `ChatRunResult` sind ab jetzt Pflicht.
- Kommentare anpassen, die sagen, das eigene Ergebnis stehe im Kontexttext.

- [ ] **Step 5: Bestehende Tests nachziehen**

Nur Erwartungen ändern, die der neue Ort des Ergebnisses betrifft. Bekannt ist `plan-outline.test.ts`, „a node with a fixed plan is used again after a change“: Nach dem Festlegen des eigenen Knotens läuft die Sitzung jetzt weiter (`resumeId` nicht `null`). Schlägt ein anderer Test fehl, erst klären, ob das Verhalten gewollt ist.

- [ ] **Step 6: Run, expect PASS**

`npm run build`, dann gleichzeitig `npm run test:unit`, `npm run test:integration`, `npm run typecheck && npm run lint`

- [ ] **Step 7: Commit** `Keep the chat session when the own result changes (#546)`

---

### Task 3: „Show context“

**Files:**
- Modify: `src/shared/api-schemas.ts` (`contextPreviewSchema`), `src/server/plan/chat-service.ts` (`previewContext`), `src/web/screens/workspace/ContextPanel.tsx`, `src/web/text/messages.ts`, `src/web/styles/base.css`
- Test: `test/unit/chat-service.test.ts`, `test/unit/plan-service.test.ts`, `test/integration/context.test.ts`, `test/e2e/show-context.spec.ts`

**Interfaces:**
- Consumes: `nextContext(…).result`, `run.resultFingerprint`, `run.compacted`
- Produces: `ContextPreviewDto.currentResult: { text: string; sent: boolean }`

- [ ] **Step 1: Failing unit tests** in `ChatService.previewContext`

- Vor der ersten Nachricht `sent: true`, nach vollständiger Antwort `false`, nach dem Speichern eines neuen Ergebnisses `true`. Ansehen zählt nicht als Senden.
- Während einer laufenden Anfrage wie nach ihrem vollständigen Ende: `false`; nach dem Speichern währenddessen, nach einer Verdichtung oder nach geändertem Kontext `true`. Das ist dieselbe Regel wie bei der Gliederung und steht nur einmal im Code.

- [ ] **Step 2: Failing E2E test** in `show-context.spec.ts`

- Überschriften in dieser Reihenfolge: `["Plan outline", "Result of this node", "Context"]`. Mit Verweisen steht „Referenced nodes“ vor „Context“.
- Der Bereich `region` mit Namen „Result of this node“ zeigt `<current-result status="no result yet"></current-result>`, nach dem Speichern eines Konzepts dessen Text.
- Darüber einer der vorhandenen Sätze (`UI-008.outlineSent`, `UI-008.outlineKnown`). Weil sie jetzt mehrfach vorkommen können, prüfen die Tests sie je Abschnitt.
- Tab-Reihenfolge: Gliederung, Ergebnis, Kontext. Keine axe-Verstöße.
- Die vorhandenen Tests zu 1280 × 800 und 640 × 400/360 bleiben gültig.

- [ ] **Step 3: Run, expect FAIL**

- [ ] **Step 4: Implement**

- Text `"UI-008.currentResult": "Result of this node"`.
- Eigene Klasse `.context-panel__result` mit demselben Aussehen wie die anderen Bereiche, aber so hoch wie ihr Inhalt und höchstens 160 px (`flex: 0 0 auto; max-height: 160px`, scrollbar). So passt alles bei 1280 × 800 ohne Scrollen des Panels.

- [ ] **Step 5: Run, expect PASS**

`npm run build`, dann gleichzeitig `npm run test:unit`, `npx vitest run --project integration test/integration/context.test.ts`, `npm run test:e2e -- test/e2e/show-context.spec.ts`

- [ ] **Step 6: Commit** `Show the own result and whether it goes with the next request (#546)`

---

### Task 4: Echte KI und Gesamtlauf

Die Spec verlangt für diese Story keine Prüfung mit der echten KI. Sie ist hier trotzdem enthalten, weil ein veralteter Stand im Chatverlauf das größte Risiko aus #530 ist.

**Files:**
- Create: `test/real-ai/current-result.spec.ts`

- [ ] **Step 1: Test schreiben**, Aufbau wie `test/real-ai/plan-outline.spec.ts`

Knoten „2.1 Etiketten“ mit Konzept „Etikettengröße: 62 x 29 mm“. Drei Fragen:
1. „Welche Etikettengröße steht im Ergebnis dieses Knotens?“ → enthält `62`
2. Ergebnis über die API auf „Etikettengröße: 100 x 150 mm“ ändern. „Welche Etikettengröße gilt jetzt? Antworte nur mit der Größe.“ → enthält `100`, nicht `62`
3. „Nenne die aktuelle Größe noch einmal. Antworte nur mit der Größe.“ → enthält `100`, nicht `62`

Die Sitzungs-ID ist nach 1 und nach 3 gleich.

- [ ] **Step 2: Dreimal ausführen**, alle drei Läufe müssen bestehen

`npm run build && npm run test:real-ai -- test/real-ai/current-result.spec.ts --repeat-each=3`

Schlägt ein Lauf fehl: Regel schärfen, erneut dreimal. Hilft das nicht, entscheidet der Owner.

- [ ] **Step 3: Bestehende Prüfungen mit der echten KI** je einmal: `plan-outline`, `node-references`, `changed-references`, `node-hint`, `possible-duplicates`. Der Systemtext hat sich geändert.

- [ ] **Step 4: Gesamtlauf** gleichzeitig: `npm run test:unit`, `npm run test:integration`, `npm run test:e2e`, `npm run typecheck && npm run lint`. Alles grün; übersprungene Tests nennen.

- [ ] **Step 5: Commit** `Prove with the real AI that it uses the latest own result (#546)`

## Nach der Umsetzung

Unabhängiges Code-Review. Korrigieren und erneut prüfen, solange es Findings ab „Medium“ gibt, höchstens drei Runden, danach entscheidet der Owner. Dann PR und Abnahme.

**Im PR nennen:** Jeder bestehende Chat startet nach dem Update bei der nächsten Nachricht einmal eine neue Sitzung, weil sich Systemtext und Regeln ändern.
