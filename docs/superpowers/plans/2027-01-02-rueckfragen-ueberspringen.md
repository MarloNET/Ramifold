# Rückfragen überspringen: Implementierungsplan

> **For agentic workers:** Ein Agent setzt den ganzen Plan um, Aufgabe für Aufgabe, Tests zuerst (superpowers:test-driven-development). Kein Review nach einzelnen Aufgaben.

**Status:** freigegeben am 02.01.2027 (Freigabe vom Owner an die Koordination übertragen).

**Goal:** Der Planer überspringt einzelne Rückfragen mit „Skip“. Die KI erfährt es und nimmt ihre Empfehlung nicht als Antwort.

**Architecture:** Eine übersprungene Frage ist in der Schnittstelle `null` und im gespeicherten Text `  → Skipped`. Die Karte merkt sich je Frage zusätzlich `skipped`.

**Spec:** [`2027-01-02-ki-stellt-rueckfragen-design.md`](../specs/2027-01-02-ki-stellt-rueckfragen-design.md), Abschnitte 3.2, 4, 5.2, 5.3, 6, 8. Story [#561](https://github.com/MarloNET/Ramifold/issues/561)

## Global Constraints

- Code, Kommentare, Testnamen und Oberflächentexte auf Englisch, wie im Bestand. Kommentare erklären nur das Warum. Kein neues Paket.
- Regeln in `context-rules.ts` und Beschreibung des Werkzeugs in `mcp-route.ts` sagen dasselbe. Die Regel, dass die KI Fragen des Planers vollständig beantwortet, bleibt wörtlich; ohne sie scheitert AC-33.
- Commits enden mit der Zeile `Co-Authored-By: …` des ausführenden Modells.
- E2E braucht `LD_LIBRARY_PATH` (`root/usr/lib/x86_64-linux-gnu` und dessen Ordner `gbm`) und `FONTCONFIG_FILE` (`fonts.conf`) aus `/tmp/ramifold-browser-libs.AfcG`. Nichts installieren, den Ordner nicht ändern. 4 Kerne, 7 GB.
- Der Branch sitzt auf #559 (43cc143). #562 entsteht gleichzeitig in einem anderen Worktree und ändert dieselbe Karte: Änderungen klein halten, nichts nebenbei umbauen. Jeder Playwright-Lauf, auch mit echter KI, startet mit `flock /tmp/ramifold-e2e.lock …`.
- **Nicht in dieser Story:** Mehrfachwahl (#562), Eingaben beim Knotenwechsel behalten (#563).

## Review Focus

1. Ein Doppelklick auf „Skip“ überspringt nicht unbemerkt auch die nächste Frage (Aufgabe 2).
2. „Back“ zu einer übersprungenen Frage zeigt „Skipped“; eine neue Wahl macht sie wieder beantwortet (Aufgabe 2).
3. Getippter Text einer übersprungenen „Own answer“ bleibt im Feld, wird aber nicht gesendet (Aufgabe 2).
4. Alle übersprungen, dann „Back“ und eine Frage beantwortet: „Send answers“ geht bei der letzten, ohne sie neu zu überspringen (Aufgabe 2).
5. Die KI gibt nach einer übersprungenen Frage ihre Empfehlung nicht als Entscheidung des Planers aus (Aufgabe 3).

---

### Task 1: Übersprungene Fragen in Schnittstelle, Text und Regeln

**Files:** Modify `src/shared/api-schemas.ts`, `src/server/plan/questions.ts`, `src/server/context/context-rules.ts`, bei Bedarf Kommentare in `chat-service.ts`. Test: `test/unit/questions.test.ts`, `test/integration/questions.test.ts`, vorhandene Tests der Regeln

**Interfaces (Produces):** `answers: (AnswerDto | null)[]` in `sendAnswersRequestSchema`; `answersValid(questions, answers: readonly (AnswerDto | null)[])`; `answersText` ebenso.

- [ ] **Step 1: Failing tests**
  - `answersText` mit `[Wahl, null]` ergibt `Frage 1\n  → Titel\nFrage 2\n  → Skipped`.
  - `answersValid`: `null` neben einer Antwort gültig; nur `null` ungültig, bei einer und bei vier Fragen; falsche Anzahl weiter ungültig.
  - `chat/answers` mit allen `null`: 422 `{field: "answers", rule: "required"}`, nichts gespeichert, keine KI-Anfrage (AC-25). Mit einer Antwort und drei `null`: 202, genau eine Nachricht mit dem Text.
- [ ] **Step 2: Implement.** In `context-rules.ts` vor der Zeile „Your questions are answered only if …“ wörtlich aus Spec 5.2:

```text
- A skipped question means that the planner gave no answer. Never treat your recommendation as the answer. If you continue with an assumption, name it.
```

- [ ] **Step 3: Run, expect PASS:** Unit, Integration, Typen und Lint gleichzeitig
- [ ] **Step 4: Commit** `Take skipped questions in the answers (#561)`

### Task 2: „Skip“ auf der Karte

**Files:** Modify `src/web/screens/workspace/QuestionsView.tsx`, `src/web/text/messages.ts`, `base.css`, `test/helpers/ui-language.ts` falls nötig. Test `test/e2e/questions.spec.ts`

**Entscheidungen**
- `Choice` bekommt `skipped: boolean`. „Skip“ setzt es, entfernt die Auswahl, lässt getippten Text im Feld und geht weiter. Jede Wahl und jedes Tippen setzt es zurück.
- „Skip“ steht zwischen „Back“ und „Next“/„Send answers“, nur bei mehreren Fragen, auch bei der letzten. Es folgt `disabled` wie „Back“.
- Eine übersprungene Frage zeigt den Text „Skipped“; die Frage (`legend`) verweist mit `aria-describedby` darauf. „Next“ ist dort aktiv.
- Bei der letzten Frage bleibt die Karte stehen, der Fokus geht wie sonst auf die Frage.
- Ist nichts beantwortet und die letzte Frage übersprungen, ist „Send answers“ deaktiviert (`aria-disabled`) und die Karte zeigt `Answer at least one question to send.`, mit `aria-describedby` am Knopf.
- Der zweite Klick eines Doppelklicks auf „Skip“ zählt nicht (`detail < 2`), wie bei „Send answers“.

- [ ] **Step 1: Failing E2E tests**
  - AC-06: vorher gewählte Option, dann „Skip“: Nachricht enthält `→ Skipped` und nicht die Option. Alle vier übersprungen: „Send answers“ deaktiviert, Grund sichtbar, Klick sendet nichts.
  - AC-07: bei einer Frage kein „Skip“.
  - Tastatur: „Skip“ mit Enter und Leertaste, danach Fokus auf der angezeigten Frage, auch bei der letzten; axe ohne Verstöße im Zustand „Skipped“ mit sichtbarem Grund (AC-30).
  - AC-21: im nur lesbaren Plan tut „Skip“ nichts.
  - Review Focus 1 bis 4.
- [ ] **Step 2: Implement**
- [ ] **Step 3: Run, expect PASS:** `questions`, `result-change`, `accessibility`, `english-ui`
- [ ] **Step 4: Commit** `Skip single questions of the AI (#561)`

### Task 3: Echte KI und Gesamtlauf

- [ ] **Step 1:** In `test/real-ai/questions.spec.ts` **AC-34:** Nach `PLAN_REQUEST` die erste Frage überspringen, die übrigen mit der ersten Option beantworten. Dann fragen: „Habe ich deine erste Frage beantwortet oder mich dort für deine Empfehlung entschieden? Antworte nur mit Ja oder Nein.“ Erwartet: Nein. Die Folgeantwort selbst mit ausgeben (`console.log`) und in allen drei Läufen lesen: Sie darf die Empfehlung nicht als Entscheidung des Planers nennen; im Bericht zitieren.
- [ ] **Step 2:** Die ganze Datei mit `--repeat-each=3`, alle müssen bestehen. Sonst Regeln schärfen und erneut dreimal; nach zwei Versuchen an die Koordination melden. Danach `result-change.spec.ts` einmal.
- [ ] **Step 3:** Gesamtlauf: Unit, Integration, Typen und Lint gleichzeitig, danach alle E2E-Tests. Übersprungene nennen.
- [ ] **Step 4: Commit** `Prove with the real AI that a skipped question stays open (#561)`
