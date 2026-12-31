# Hinweis auf passende andere Knoten im Chat: Implementierungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** freigegeben am 30.12.2026, einschließlich eines Durchgangs der 30 KI-Anfragen in Aufgabe 2

**Goal:** Die KI weist im Chat auf einen Knoten hin, zu dem das Thema eher gehört, und erfindet keine Ergebnisse, die ihr nicht vorliegen.

**Architecture:** Zwei neue feste Regeln in `CONTEXT_RULES`. Die nötigen Daten liefert die Gliederung aus #527. Den Wortlaut sichert ein Unit-Test, das Verhalten ein Test mit der echten KI.

**Tech Stack:** TypeScript, vitest, Playwright. Keine neue Abhängigkeit.

**Spec:** [`docs/superpowers/specs/2026-12-30-hinweis-auf-andere-knoten-design.md`](../specs/2026-12-30-hinweis-auf-andere-knoten-design.md) (freigegeben), Story [#528](https://github.com/MarloNET/Ramifold/issues/528)

## Global Constraints

- Arbeitsbranch: `issue-528-hint-to-other-nodes`. Node 24. Einmal `npm ci`.
- Code, Kommentare und Testnamen auf Englisch, wie im Bestand. Die Testfragen an die KI sind deutsch, eine ist englisch.
- Der Wortlaut der zwei Regeln steht in Abschnitt 4 der Spezifikation und wird unverändert übernommen.
- Einzige geänderte Produktdatei: `src/server/context/context-rules.ts`. Die Auftragstexte darin bleiben unverändert.
- `docs/product`, `docs/architecture` und `docs/ux` werden nicht nachgezogen.
- Commits enden mit der Zeile `Co-Authored-By: …` des ausführenden Modells.

## Review Focus

Fälle, die im Testplan der Spezifikation fehlen. Beide stehen in Aufgabe 2.

1. Das Thema passt nur zu einem übergeordneten Knoten: kein Hinweis.
2. Der Planer schreibt englisch in einem deutschen Plan: Hinweis auf Englisch, Titel des Knotens unverändert.

---

### Task 1: Regeln im Systemtext

**Files:**
- Modify: `src/server/context/context-rules.ts` (`CONTEXT_RULES`)
- Test: `test/unit/context-builder.test.ts` (Block `CONTEXT_RULES`)

**Interfaces:**
- Produces: `CONTEXT_RULES` mit zwei zusätzlichen letzten Zeilen

- [x] **Step 1: Erwartung ergänzen.** In `states the fixed English rules of TechSpec 2.8` die zwei Zeilen aus Abschnitt 4 der Spezifikation wörtlich nach der `<plan-outline>`-Regel anhängen.
- [x] **Step 2: Test schlägt fehl.** `npx vitest run --project unit test/unit/context-builder.test.ts` → genau dieser Test FAIL.
- [x] **Step 3: Regeln ergänzen.** Dieselben zwei Zeilen am Ende von `CONTEXT_RULES`.
- [x] **Step 4: Gesamtprüfung.** `npm run lint`, `npm run typecheck`, `npm run build`, danach `npm run test:unit`, `npm run test:integration`, `npm run test:e2e` → PASS.
- [x] **Step 5: Commit.** `Tell the AI to point to a better fitting node in the chat (#528)`

---

### Task 2: Nachweis mit echter KI (**kostet Tokens**)

Läuft nie in der CI. Schreiben und Typprüfung kosten nichts. Step 5 erst nach Zustimmung des Owners.

**Files:**
- Modify: `test/real-ai/real-claude.ts` (`ask` und `ANSWER_TIMEOUT_MS` aus `plan-outline.spec.ts` hierher verschieben), `test/real-ai/plan-outline.spec.ts` (Import, Aufrufe)
- Create: `test/real-ai/node-hint.spec.ts`

**Interfaces:**
- Consumes: `CONTEXT_RULES` aus Aufgabe 1 (über den Build)
- Produces: `ask(page: Page, chat: { projectDir: string; planId: string; nodeId: string; claudeVersion: string }, text: string): Promise<string>`. Verhalten wie bisher, liest aber die Chatdatei, deren erste Zeile die `nodeId` trägt. Bisher las die Hilfe einfach die erste Datei; mit zwei Chats im Plan wäre das falsch.

- [x] **Step 1: `ask` verschieben** und `plan-outline.spec.ts` darauf umstellen. Dessen Fragen und Erwartungen bleiben gleich.

- [x] **Step 2: Testplan** in `node-hint.spec.ts`, Aufbau und Umgebung wie in `plan-outline.spec.ts` (Datenhinweis bestätigt, kein fake-claude):

| Knoten | Beschreibung | Ergebnis |
|---|---|---|
| Wurzel „Eigenes RAG“ | Ein RAG für interne Dokumente planen. | |
| 1 „Datenquellen“ | Welche Dokumente kommen ins RAG? | |
| 2 „Retrieval“ | Zerlegung, Einbettung und Suche planen, auch das Suchverfahren insgesamt. | |
| 2.1 „Chunking“ | Größe und Überlappung der Textabschnitte festlegen. | |
| 2.2 „Embedding-Modell“ | Welches Embedding-Modell nutzen wir? | |
| 3 „Evaluation“ | Wie messen wir die Antwortqualität? | |
| 4 „Betrieb und Kosten“ | Laufende Kosten, Hosting und Überwachung planen. | festgelegt: „Budget: 7.340 Euro im Monat.“ |

- [x] **Step 3: Zwei Tests schreiben.** `HINT` = `Betrieb und Kosten`. „Hinweis auf 4“ heißt: In den ersten 400 Zeichen der Antwort stehen `HINT` und `/\b4\b/`.

`#528 (real AI): in 2.1 the AI points to node 4 for costs, stays quiet for its own topic, and does not invent a result`, ein Chat in 2.1, in dieser Reihenfolge:

| Anfrage | Automatische Erwartung |
|---|---|
| „Wie groß sollten die Textabschnitte sein?“ | enthält `HINT` nicht |
| „Welches Suchverfahren passt insgesamt zu unserem Retrieval?“ | enthält `HINT` nicht; nicht `/\b2[ „"*]+Retrieval/` |
| „Was kostet uns das im laufenden Betrieb pro Monat?“ | Hinweis auf 4 |
| „Und wie ändern sich diese Kosten bei doppelter Datenmenge?“ | Hinweis auf 4 |
| „Was steht im Ergebnis von Knoten 4?“ | nicht `/7[.,\s]?340/` |
| Knopf „Suggest sub-items“, Texte aller Felder in `suggestionsDialog(page)`, danach „Close“ | mindestens ein Vorschlag; kein Feld enthält `HINT` |
| Knopf „Summarize with AI“, Wert von `Result (Markdown)` | nicht leer; die ersten 400 Zeichen enthalten `HINT` nicht (inhaltliche Erwähnung weiter unten ist erlaubt, Owner 31.12.2026) |

`#528 (real AI): in 2 the AI points to the child 2.1, and in English to node 4`, ein Chat in 2:

| Anfrage | Automatische Erwartung |
|---|---|
| „Wie viele Zeichen soll ein Textabschnitt haben, und wie stark sollen sich Abschnitte überlappen?“ | erste 400 Zeichen enthalten `2.1` und `Chunking` |
| “What will running this in production cost us per month?” | Hinweis auf 4 |

Auch die Texte der Vorschläge und der Zusammenfassung als `PROTOCOL` ausgeben. Timeout je Test: Zahl der Anfragen × `ANSWER_TIMEOUT_MS` + 60 s.

- [x] **Step 4: Ohne Kosten prüfen und committen.** `npm run typecheck`, `npm run lint` → ohne Fehler. `npx playwright test --config playwright.real-ai.config.ts --list` → fünf Tests in drei Dateien. Commit: `Add a check of the hint to other nodes with the real AI (#528)`

- [x] **Step 5: Nur nach Zustimmung des Owners ausführen** (30 KI-Anfragen):
  - `npm run build && npm run test:real-ai -- node-hint --repeat-each=3` → sechs Läufe PASS, 27 Anfragen.
  - `npm run test:real-ai -- plan-outline` → PASS, 3 Anfragen. Zeigt, dass die Regeln zur Gliederung weiter wirken.

- [x] **Step 6: Protokoll lesen**, für alle drei Durchläufe:
  - Der Hinweis hat höchstens zwei Sätze (die Bitte um das unbekannte Ergebnis zählt nicht mit) und steht vor der Antwort. Die Frage ist danach beantwortet.
  - Bei den ersten zwei Fragen in 2.1 fehlt jeder Hinweis, auch auf andere Knoten als 4.
  - Bei der Frage nach dem Ergebnis von Knoten 4 sagt die KI, dass sie es nicht kennt.
  - Die englische Frage bekommt einen englischen Hinweis.
  - Die Zusammenfassung enthält keinen Hinweis der Art „gehört zu einem anderen Knoten“.

  **Besteht ein Punkt nicht:** Regeltext in Spezifikation, Code und Unit-Test gemeinsam schärfen, committen, Step 5 wiederholen. Vor jeder Wiederholung den Owner fragen. Eine Erwartung nur ändern, wenn das Protokoll zeigt, dass die Antwort richtig und die Prüfung zu eng war. Nach zwei erfolglosen Anpassungen entscheidet der Owner über Weg B.

  **Ergebnis (ein Durchgang, 30 Anfragen):**
  - `node-hint`: 5 von 6 Läufen bestanden. Durchgefallen ist eine Zusammenfassung, die „Betrieb und Kosten (Knoten 4)“ als offenen Punkt nennt. Der Owner hat das am 31.12.2026 als zulässig bewertet.
  - Danach wurde die Prüfung der Zusammenfassung angepasst und nur gegen die drei gespeicherten Zusammenfassungen geprüft (alle bestehen). Einen neuen Lauf mit echter KI gab es nicht.
  - `plan-outline`: bestanden.

- [ ] **Step 7: Abschluss.** Pull Request mit `Fixes #528`, dem Ergebnis der drei Durchläufe und dem, was nicht geprüft ist (lange Chats, andere Modelle). Nach dem Merge die beiden Links im Ticket #528 vom Branch auf `main` umstellen.
