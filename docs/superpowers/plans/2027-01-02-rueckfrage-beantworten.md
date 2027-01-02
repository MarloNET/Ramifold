# Eine Rückfrage per Klick beantworten: Implementierungsplan

> **For agentic workers:** Ein Agent setzt den ganzen Plan um, Aufgabe für Aufgabe, Tests zuerst (superpowers:test-driven-development). Kein Review nach einzelnen Aufgaben. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** freigegeben am 02.01.2027 (Freigabe vom Owner an die Koordination übertragen), nach einem kurzen Review des Plans.

**Goal:** Die KI stellt im Chat eine Rückfrage als Karte, und der Planer beantwortet sie mit einem Klick und „Send answers“.

**Architecture:** Die MCP-Schnittstelle aus #547 bekommt ein zweites Werkzeug `ask_questions`. Die letzten angenommenen Fragen einer vollständigen Antwort stehen als Zeile `questions` in der Chatdatei. Der Zustand der Karte wird in `projectChat` berechnet. Die Antworten sind eine normale Nachricht des Planers, deren Text der Server baut.

**Tech Stack:** TypeScript, Fastify, React, zod, vitest, Playwright, `tools/fake-claude`. Kein neues Paket.

**Spec:** [`2027-01-02-ki-stellt-rueckfragen-design.md`](../specs/2027-01-02-ki-stellt-rueckfragen-design.md), Abschnitte 3 bis 6 und 8. Story [#558](https://github.com/MarloNET/Ramifold/issues/558)

## Global Constraints

- Code, Kommentare, Testnamen und Oberflächentexte auf Englisch, wie im Bestand. Kommentare erklären nur das Warum.
- **Nicht in dieser Story:** mehrere Fragen, „Next“, „Back“ (#559), „Own answer“ (#560), „Skip“ (#561), Mehrfachwahl (#562), Eingaben beim Knotenwechsel behalten und die Meldung „These questions are no longer open.“ (#563). Das Werkzeug nimmt hier genau **eine** Frage mit Einfachwahl. Das Dateiformat enthält schon alles aus Spec 6.
- Grenzen: Frage 1 bis 300 Zeichen, Titel 1 bis 80, Erklärung 1 bis 200, 2 bis 4 Optionen. Gezählt in Unicode-Codepunkten nach dem Entfernen von Leerraum am Rand; alle einzeilig.
- Die KI bekommt außer `propose_result_change` und `ask_questions` genau die heutigen Werkzeuge. Schlüssel, Startoptionen und die Sperre von `.ramifold/` bleiben.
- `context` importiert nichts aus `plan`, `http` nichts aus `plan` außer wie im Bestand (ESLint prüft die Schichten).
- Commits enden mit der Zeile `Co-Authored-By: …` des ausführenden Modells.
- E2E auf diesem Rechner braucht `LD_LIBRARY_PATH` und `FONTCONFIG_FILE` aus `/tmp/ramifold-browser-libs.AfcG`. Nichts installieren, den Ordner nicht ändern. 4 Kerne, 7 GB: nie zwei E2E-Läufe gleichzeitig.

## Review Focus

Fälle, die die Spec nicht ausdrücklich nennt. Der Test steht in der genannten Aufgabe.

1. Die Antwort der KI hat keinen Text, nur den Aufruf: Die Karte erscheint trotzdem (Aufgabe 2, 4).
2. Der Planer steht am Ende des Chats, und die Karte erscheint erst nach dem Text: Das Ende bleibt im Blick (Aufgabe 4).
3. Ersatzlauf nach `session_unknown`: Fragen des ersten Laufs zählen nicht (Aufgabe 1).
4. Doppelklick auf „Send answers“: genau eine Nachricht (Aufgabe 4).
5. Die Nachricht mit den Antworten endet als `not_sent` (Claude Code nicht angemeldet): Die Karte bleibt „answered“, „Send again“ sendet denselben Text (Aufgabe 3).

## Reihenfolge

1 → 2 → 3 → 4 → 5, nacheinander.

---

### Task 1: Werkzeug `ask_questions`

**Files:** Create `src/server/plan/questions.ts`. Rename `src/server/plan/result-change-tool.ts` → `ramifold-tools.ts` (Test ebenso, mit `git mv`). Modify `mcp-route.ts`, `create-http-app.ts`, `ramifold-server.ts`, `ai-request-coordinator.ts`, `chat-service.ts`, `tool-policy.ts`, `context-rules.ts`, `src/shared/api-schemas.ts`, `tools/fake-claude/*.mjs`, `docs/architecture/adr/ADR-009-mcp-in-server.md`. Test `test/unit/questions.test.ts`, `ramifold-tools.test.ts`, `mcp-route.test.ts`, `claude-args.test.ts`, `fake-claude.test.ts`, `test/integration/questions.test.ts`. Wegen Umbenennung, Regel und Werkzeugliste außerdem anzupassen: `test/helpers/http-app.ts`, `test/unit/context-builder.test.ts`, `agent-gateway`, `ai-request-coordinator`, `chat-service`, `suggestion-service`, `claude-code-adapter` (Unit und Integration), `test/integration/read-only-agent.test.ts`, `result-change.test.ts`

**Interfaces — Produces:**

```ts
// shared/api-schemas.ts
export const questionSchema; // { question: string; multiSelect: boolean; options: { label: string; description: string; recommended: boolean }[] }
export type QuestionDto = z.infer<typeof questionSchema>;
// plan/questions.ts, rein
export function checkQuestions(input: unknown): { ok: true; questions: QuestionDto[] } | { ok: false; reason: string };
// plan/ramifold-tools.ts: ResultChangeTool heißt jetzt RamifoldTools
call(token: string, name: RamifoldToolName, input: unknown): Promise<ToolAnswer>; // "propose_result_change" | "ask_questions"
close(requestId: string): ToolOutput; // { proposal: ResultChangeProposal | null; questions: QuestionDto[] | null }
// AiRequestOrder
finish?(result: AgentRunResult, output: ToolOutput): Promise<AiRequestEnd>;
// fake-claude
{ type: "ask", questions: … } // Antworten wie bei "propose" in `toolResults`
```

Die Abhängigkeit heißt überall `ramifoldTools` statt `resultTool`, der Typ in `mcp-route.ts` `McpTools`. `AgentRunSpec.resultTool` heißt `mcpAccess`.

- [ ] **Step 1: Failing unit tests `checkQuestions` (AC-22 für eine Frage)**
  - Gültig: eine Frage, zwei und vier Optionen, genau eine empfohlen → `multiSelect: false`, Leerraum am Rand entfernt, `&#64;` in allen Texten zu `@` (wie `decodeAt` in `result-change.ts`; Funktion teilen).
  - Abgelehnt, je mit eigenem Grund, der das Feld nennt: keine und zwei Fragen; eine und fünf Optionen; leere und zu lange Texte (Grenzen genau: 300/301, 80/81, 200/201, auch mit Emojis); Zeilenumbruch `\n`, `\r`, `\u2028`; doppelter Titel; keine und zwei Empfehlungen; unbekanntes Feld, auch `multiSelect`.
- [ ] **Step 2: Failing tests `RamifoldTools` und Route**
  - Letzter angenommener Aufruf zählt, auch nach einer späteren Ablehnung (AC-12). Ablehnungen zählen je Werkzeug getrennt. Ab der dritten Ablehnung endet der Text mit `Do not call this tool again in this answer. Ask your questions in plain text.`, weitere Aufrufe werden abgelehnt.
  - `suggest` und `summarize`, nur lesbarer Plan, gelöschter Knoten, beendete Anfrage: abgelehnt. `restart` verwirft die Fragen und den Zähler.
  - Annahme antwortet wörtlich: `Recorded. Ramifold shows the questions below your answer. End your answer now. Do not repeat the questions and do not assume answers.`
  - Alle Ablehnungstexte von `ask_questions` sprechen von der Frage, nicht vom Ergebnis („The question was not recorded.“ statt „The result was not changed.“). Ist schon eine Frage angenommen, sagt eine Ablehnung `Ramifold still shows your last recorded question.`, und die dritte endet mit `Do not call this tool again in this answer. End your answer now.`, damit dieselbe Frage nicht zusätzlich als Text kommt.
  - Ein Vorschlag und Fragen in derselben Anfrage stehen beide in `close`.
  - `tools/list` nennt genau beide Werkzeuge; unbekanntes Werkzeug weiter `-32602`. Unerwarteter Fehler bei `ask_questions`: `Ramifold could not process the call. Ask your questions in plain text.`
  - `--allowedTools` = bisherige Liste plus `mcp__ramifold__ask_questions`, `--tools` unverändert.
- [ ] **Step 3: Failing integration tests** mit `ask`: nach Ablehnung und Korrektur gelten die korrigierten Fragen (AC-23, Werkzeugteil); „Suggest sub-items“ und „Summarize with AI“ lehnen ab und enden normal (AC-24).
- [ ] **Step 4: Implement.** Beschreibung des Werkzeugs und Schema nennen dieselben Grenzen; kein `oneOf`, `anyOf`, `allOf` auf oberster Ebene. Regeln: Die Zeile „If you need information from the planner, ask in plain text.“ wird ersetzt durch:

```text
- If you need a decision or information from the planner that changes your further work and that you cannot find in the plan, the project folder or the conversation, call ask_questions with the one question that matters most. Ask further questions after the answer.
- Offer only options that really differ. Mark exactly one as recommended, the one you would choose, put it first and say why in its description. Do not add an option for an own answer; the planner can write a message instead.
- Write one or two sentences before the call that say what the question is for, without repeating it. End your answer after the call.
- Ask in plain text if no meaningful options exist, if you need a reference to another node, or if the tool is missing or fails. Never use the tool for suggested sub-items or a summary, and never to ask whether you should continue.
- Your question is answered only if a later message of the planner contains the answer. Never treat your recommendation as the answer. If your answer was stopped or broke off, the planner did not see the question. If the planner writes something else instead, they left the question unanswered; ask again only if you still need the answer.
```

  Die übrigen Regeln bleiben wörtlich. ADR-009: „Ein Werkzeug“ wird „Zwei Werkzeuge“ mit einem Satz zu `ask_questions` (übergibt Fragen, wartet nicht, #558).
- [ ] **Step 5: Run, expect PASS:** `npm run build`, dann gleichzeitig `npm run test:unit`, `npm run test:integration`, `npm run typecheck && npm run lint`
- [ ] **Step 6: Commit** `Let the AI ask the planner a question over MCP (#558)`

---

### Task 2: Fragen speichern und ihren Zustand berechnen

**Files:** Modify `file-schemas.ts`, `api-schemas.ts`, `chat-projection.ts`, `chat-service.ts` (`finish`), `history-messages.ts`, `history-renderer.ts`, `ChatSection.tsx` (selbst gebaute Einträge: `questions: null`). Test `file-schemas.test.ts`, `chat-projection.test.ts`, `chat-service.test.ts`, Test des Verlaufs, `forward-compatibility.test.ts`, `questions.test.ts` (Integration)

**Interfaces — Produces:**

```ts
// Chatdatei
{ t: "questions", id, answerId, questions: QuestionDto[], at } // auch in CHAT_EVENT_TYPES
planner_message.answersTo?: string // ID der questions-Zeile
// API
KI-Eintrag: questions: { id: string; state: "open" | "answered" | "closed"; questions: QuestionDto[] } | null
Planer-Eintrag: answersTo: string | null
```

- [ ] **Step 1: Failing tests für `projectChat`**
  - `questions` nur bei `status: "complete"`, sonst `null` (auch mit `questions`-Zeile ohne `ai_end`, AC-29). Mehrere Zeilen zu einer Antwort: die letzte. Unbekannte `answerId`: ignoriert.
  - `answered`: eine Nachricht hat `answersTo` mit dieser ID, auch bei `not_sent`. Sonst `open`, wenn die Antwort der letzte Eintrag ist, sonst `closed`. Unbekanntes `answersTo`: Eintrag behält es, kein Fehler.
- [ ] **Step 2: Failing tests Speichern und Verlauf**
  - Vollständige Antwort: `questions` steht im selben Schreibvorgang direkt vor `ai_end`, `result_change` danach. Auch ohne Antworttext (Review Focus 1).
  - „Stop“, Fehler, nicht gespeicherte Antwort: keine Zeile (AC-11). Ersatzlauf: nur der zweite Lauf zählt (Review Focus 3).
  - Über `GET …/nodes/:nodeId` geprüft: abgelehnter und dann korrigierter Aufruf → die korrigierte Frage, `open` (AC-23); zwei angenommene Aufrufe → nur die letzte (AC-12).
  - Neue Sitzung: Der Verlauf enthält in der Nachricht der KI nach dem Text genau diese Form (AC-26):

```text
<questions>
- Wie wollt ihr übernachten?
  - Festes Zeltcamp (recommended): Betten sind vorhanden.
  - Eigenes Zelt: Günstiger.
</questions>
```

  - Alte Chats laden unverändert (AC-28).
- [ ] **Step 3: Implement; run, expect PASS**, dazu Typen und Lint
- [ ] **Step 4: Commit** `Store the questions of the AI and derive their state (#558)`

---

### Task 3: Antworten senden

**Files:** Modify `questions.ts`, `chat-service.ts`, `plan-service.ts`, `chat-routes.ts`, `api-schemas.ts`, `codes.ts`, `plan-errors.ts`, `http-error-mapper.ts`, `test/helpers/api-endpoints.ts` (neue Route, damit die Schutz-Tests sie prüfen). Test `test/unit/questions.test.ts`, `test/integration/questions.test.ts`, `local-protection.test.ts`

**Interfaces — Produces:**
- `POST /api/plans/:planId/nodes/:nodeId/chat/answers` mit `{ questionsId, answers: { selected: number[] }[] }` → 202 wie `chat/messages`. `selected` enthält Positionen ab 0.
- Fehlercode `questions_not_open`, 409 (`QuestionsNotOpenError`)
- `export function answersText(questions: QuestionDto[], answers: AnswerDto[]): string`
- `ChatService.sendAnswers(planId, nodeId, windowId, input)`

- [ ] **Step 1: Failing tests**
  - Text genau `Wie wollt ihr übernachten?\n  → Festes Zeltcamp`; mehrere Fragen wären durch `\n` getrennt (Form aus Spec 4).
  - 202: genau eine `planner_message` mit diesem Text und `answersTo`, Karte `answered`, KI-Anfrage gestartet; auch nach Neustart von Ramifold möglich (AC-08, AC-10 auf Serverseite).
  - 422 mit `{ field: "answers", rule: "required" }` und nichts gespeichert: falsche Anzahl, unbekannte Position, zwei Positionen, leere Auswahl (AC-25). Falsche Form des Körpers: 400.
  - 409 `questions_not_open`: unbekannte ID, schon beantwortet, geschlossen. Zwei gleichzeitige Anfragen: eine Nachricht, die andere 409 mit `questions_not_open` oder `ai_request_running` (AC-17).
  - 404, nur lesbar, fehlender Datenhinweis, laufende Anfrage, fehlendes Claude Code, Schreibfehler: wie `chat/messages`; die Karte bleibt `open`.
  - `@` kommt bei Claude Code als `&#64;` an, gespeichert und angezeigt bleibt `@`; auch bei „Send again“ (AC-27). Normale Nachrichten bleiben unverändert.
  - „Send again“ nach `incomplete` und `not_sent` sendet denselben Text, keine zweite `planner_message` (AC-19, Review Focus 5).
- [ ] **Step 2: Implement.** Zustand prüfen in `check` (vor dem Platz) und erneut in dem Schreibauftrag, der die Nachricht anhängt. Der Schreibauftrag von `appendQuestion` wird mitbenutzt.
- [ ] **Step 3: Run, expect PASS**, dazu Typen und Lint
- [ ] **Step 4: Commit** `Send the answers to the questions of the AI (#558)`

---

### Task 4: Karte im Chat

**Files:** Create `src/web/screens/workspace/QuestionsView.tsx`. Modify `ChatMessageView.tsx`, `ChatSection.tsx`, `ChatComposer.tsx`, `WorkspaceScreen.tsx`, `messages.ts`, `base.css`, `test/helpers/ui-language.ts` falls nötig. Test `test/e2e/questions.spec.ts`

**Interfaces — Produces:**

```ts
QuestionsView(props: { questions: NonNullable<AiEntry["questions"]>; disabled: boolean /* read-only or server down */; onSend: (questionsId: string, answers: { selected: number[] }[]) => Promise<void> })
```

`ChatSection.sendAgain` wird zu einer gemeinsamen Funktion für „Send again“ und „Send answers“ (Datenhinweis, laufende Anfrage, Fehler, 202 wie heute). `questions_not_open` lädt den Knoten neu wie `not_resendable`.

- [ ] **Step 1: Failing E2E tests**
  - AC-01 und AC-07 für eine Frage: Kopf „Question“, Optionen mit Erklärung, genau ein „Recommended“, keine Vorauswahl, „Send answers“ deaktiviert; kein „Next“, „Back“, „Skip“. Auch ohne Antworttext (Review Focus 1).
  - AC-08, AC-10 (mit Neustart): „Questions answered“, Antwort als Nachricht darunter.
  - AC-09: normale Nachricht → „Questions closed“, Fragen und Optionen hinter „Show questions“. Hinweis „Sending a message below closes this question.“ auf der offenen Karte.
  - AC-13: Während eine Frage offen ist, startet eine Anfrage in einem anderen Knoten.
  - AC-15 (laufende Anfrage, fehlendes Claude Code, Schreibfehler): übliche Meldung, Auswahl bleibt. AC-16: Datenhinweis mit „Continue“ und „Cancel“.
  - AC-20, AC-21, AC-30 (eine Frage, axe), AC-31. Nach dem Absenden liegt der Fokus im Nachrichtenfeld.
  - AC-27: `*`, `#`, `<`, `&`, `@` stehen wörtlich auf der Karte und in der Nachricht.
  - Doppelklick sendet einmal (Review Focus 4). Planer am Ende des Chats: die ganze Karte ist nach ihrem Erscheinen im Blick; hat er hochgescrollt, bleibt seine Position (Review Focus 2).
- [ ] **Step 2: Implement**
  - Native Radios in `fieldset` mit der Frage als `legend`. Aufbau und Klassen nach dem Vorbild `ResultChangeView` (`result-change` in `base.css`), eigene Klasse `questions`. Nur vorhandene Tokens.
  - Ein Eintrag mit `answersTo` zeigt seinen Text als reinen Text mit Zeilenumbrüchen, nicht über `MarkdownView`.
  - Reihenfolge an einer Antwort: Text, Marken, Vorschlag, Karte.
  - `aria-live`: angesagt werden Kopf und Frage, der Rest steht in einem Bereich mit `aria-live="off"`.
  - Fokus ins Nachrichtenfeld nur, wenn das Fenster noch diesen Knoten zeigt (`planViewStore.showsNode`).
  - Die Auswahl liegt im Zustand der Komponente; #563 verlegt sie.
- [ ] **Step 3: Run, expect PASS:** neuer Test und die E2E-Tests zu Chat, Vorschlag, Barrierefreiheit und Sprache
- [ ] **Step 4: Commit** `Answer a question of the AI with a click (#558)`

---

### Task 5: Echte KI und Gesamtlauf

**Files:** Create `test/real-ai/questions.spec.ts` nach dem Muster von `result-change.spec.ts`

- [ ] **Step 1: Tests schreiben**, Plan „Wüstenreise“ mit Knoten „Übernachtung“
  - **AC-32 (eine Frage):** „Plane unsere Wüstenreise. Frag mich zuerst, was du wissen musst.“ → eine offene Karte; der Text der Antwort enthält die Frage nicht.
  - **AC-35 (Optionen):** Eine nicht empfohlene Option wählen und senden → die Folgeantwort nennt sie.
  - **AC-33:** „Was kostet ein Wüstencamp ungefähr?“ → keine Karte.
  - **AC-36:** Statt zu antworten „Wie warm wird es nachts?“ schreiben → die Antwort behandelt keine Option als gewählt.
- [ ] **Step 2: Mit `--repeat-each=3` ausführen**, alle Läufe müssen bestehen. Sonst Regeln schärfen und erneut dreimal. Hilft das nach zwei Versuchen nicht, an die Koordination melden.
- [ ] **Step 3: Bestehende Tests mit der echten KI** je einmal, weil sich Regeln und Werkzeugliste geändert haben.
- [ ] **Step 4: Gesamtlauf:** Unit, Integration, Typen und Lint gleichzeitig, danach E2E. Übersprungene Tests nennen.
- [ ] **Step 5: Commit** `Prove with the real AI that it asks only when needed (#558)`

**Im PR nennen:** Jeder bestehende Chat startet nach dem Update einmal eine neue Sitzung, weil sich die Regeln ändern.
