# Mehrere Rückfragen nacheinander beantworten: Implementierungsplan

> **For agentic workers:** Ein Agent setzt den ganzen Plan um, Aufgabe für Aufgabe, Tests zuerst (superpowers:test-driven-development). Kein Review nach einzelnen Aufgaben.

**Status:** freigegeben am 02.01.2027 (Freigabe vom Owner an die Koordination übertragen).

**Goal:** Die KI stellt bis zu vier Fragen auf einmal. Der Planer geht sie mit „Next“ und „Back“ durch und sendet alle Antworten gemeinsam.

**Architecture:** Werkzeug, Speicherung, Schnittstelle und Text der Antworten können seit #558 schon Listen. Hier fallen nur die Grenze von einer Frage und die Karte für eine Frage weg.

**Spec:** [`2027-01-02-ki-stellt-rueckfragen-design.md`](../specs/2027-01-02-ki-stellt-rueckfragen-design.md), Abschnitte 3.2, 4, 5.1, 5.2, 8. Story [#559](https://github.com/MarloNET/Ramifold/issues/559)

## Global Constraints

- Code, Kommentare, Testnamen und Oberflächentexte auf Englisch, wie im Bestand. Kommentare erklären nur das Warum. Kein neues Paket.
- Regeln in `context-rules.ts` und Beschreibung des Werkzeugs in `mcp-route.ts` sagen dasselbe. Die Regel, dass die KI Fragen des Planers vollständig beantwortet, bleibt wörtlich; ohne sie scheitert AC-33.
- Commits enden mit der Zeile `Co-Authored-By: …` des ausführenden Modells.
- E2E braucht `LD_LIBRARY_PATH` (`root/usr/lib/x86_64-linux-gnu` und dessen Ordner `gbm`) und `FONTCONFIG_FILE` (`fonts.conf`) aus `/tmp/ramifold-browser-libs.AfcG`. Nichts installieren, den Ordner nicht ändern. 4 Kerne, 7 GB.
- #559 und #560 entstehen gleichzeitig in getrennten Worktrees. Jeder Playwright-Lauf, auch mit echter KI, startet mit `flock /tmp/ramifold-e2e.lock …`, damit nie zwei zugleich laufen.
- **Nicht in dieser Story:** „Own answer“ (#560), „Skip“ (#561), Mehrfachwahl (#562), Eingaben beim Knotenwechsel behalten (#563).

## Review Focus

1. Die nächste Frage ist deutlich länger: Frage und Fokus sind nach „Next“ und „Back“ im Blick (Aufgabe 2).
2. Zwei Fragen haben Optionen mit gleichem Titel: Die Auswahl der einen ändert die andere nicht (Aufgabe 2).
3. Das Senden scheitert bei Frage 4: Die Karte bleibt bei Frage 4, alle vier Antworten bleiben (Aufgabe 2).
4. Nach „Back“ und geänderter Auswahl sendet „Send answers“ die geänderte (Aufgabe 2).
5. Chats mit einer einzelnen Frage aus #558 sehen aus wie vorher (Aufgabe 2).

---

### Task 1: Bis zu vier Fragen je Aufruf

**Files:** Modify `src/shared/validation-rules.ts` (`QUESTION_LIMITS.maxQuestions: 4`), `src/server/plan/questions.ts`, `ramifold-tools.ts`, `src/server/http/routes/mcp-route.ts`, `src/server/context/context-rules.ts`, `docs/architecture/adr/ADR-009-mcp-in-server.md` falls dort „eine Frage“ steht. Test: die vorhandenen Dateien dazu, `test/integration/questions.test.ts`

- [ ] **Step 1: Failing tests**
  - `checkQuestions`: eine und vier Fragen gültig; keine und fünf abgelehnt („must have 1 to 4 questions“); zwei gleiche Fragen nach dem Entfernen von Leerraum abgelehnt („every question must be different“); gleiche Titel in verschiedenen Fragen erlaubt (AC-22).
  - `chat/answers` mit vier Fragen: Text aller vier in Reihenfolge, genau eine Nachricht; drei oder fünf Antworten 422 ohne Speichern (AC-25).
  - Schema des Werkzeugs: `maxItems: 4`. Texte von `ramifold-tools.ts` in der Mehrzahl, z. B. `Ramifold still shows your last recorded questions.`
- [ ] **Step 2: Implement.** In den Regeln wird die erste Zeile zu:

```text
- If you need a decision or information from the planner that changes your further work and that you cannot find in the plan, the project folder or the conversation, call ask_questions. Put all questions that do not depend on each other into one call, at most four. Ask a question that depends on an answer later.
```

  Die übrigen Zeilen zu `ask_questions` in die Mehrzahl setzen, wo sie von „the question“ sprechen: je Frage genau eine empfohlene Option; „Your questions are answered only if …“ wie Spec 5.2, ohne den Satz zu übersprungenen Fragen (#561).
- [ ] **Step 3: Run, expect PASS:** Unit, Integration, Typen und Lint gleichzeitig
- [ ] **Step 4: Commit** `Let the AI ask up to four questions at once (#559)`

### Task 2: Karte mit „Next“ und „Back“

**Files:** Modify `src/web/screens/workspace/QuestionsView.tsx`, `messages.ts`, `base.css`, `test/helpers/ui-language.ts`. Test `test/e2e/questions.spec.ts`

**Aufbau (Grenze zu #560):** Ein neuer Teil `OpenQuestions` hält die Position und die Auswahl aller Fragen und zeigt die Aktionen. `OpenQuestion` zeigt nur noch eine Frage und bekommt Auswahl und Änderung als Props.

- [ ] **Step 1: Failing E2E tests**
  - AC-01: „Question 1 of 4“; bei einer Frage weiter „Question“ ohne „Next“ und „Back“ (Review Focus 5).
  - AC-02: „Next“ ohne Auswahl deaktiviert (`aria-disabled`); „Back“ erst ab Frage 2; die Auswahl bleibt.
  - AC-03: „Send answers“ nur bei der letzten Frage; eine Nachricht mit allen vier Fragen und Antworten; eine KI-Anfrage.
  - AC-30: alle vier nur mit der Tastatur; nach „Next“ und „Back“ liegt der Fokus auf der angezeigten Frage; axe ohne Verstöße bei Frage 1 und 4.
  - Review Focus 1 bis 4.
  - „Show questions“ einer geschlossenen Karte zeigt alle vier Fragen.
- [ ] **Step 2: Implement.** Hinweis bei mehreren Fragen: „Sending a message below closes these questions.“ Der Fokus geht auf die Frage (`legend`, `tabIndex={-1}`), nicht auf eine Option. Beim ersten Erscheinen der Karte wandert der Fokus nicht.
- [ ] **Step 3: Run, expect PASS:** `questions`, `result-change`, `accessibility`, `english-ui`
- [ ] **Step 4: Commit** `Go through several questions of the AI and answer them together (#559)`

### Task 3: Echte KI und Gesamtlauf

- [ ] **Step 1:** `test/real-ai/questions.spec.ts` erweitern: **AC-32 (mehrere):** Auf „Plane unsere Wüstenreise. Frag mich zuerst alles auf einmal, was du wissen musst.“ hat die Karte mindestens zwei Fragen, und keine steht im Text der Antwort. Die bestehenden Abläufe müssen mit mehreren Fragen umgehen (bis zur letzten durchklicken).
- [ ] **Step 2:** Mit `--repeat-each=3`, alle müssen bestehen. Sonst Regeln schärfen und erneut dreimal; nach zwei Versuchen an die Koordination melden. Danach `result-change.spec.ts` einmal.
- [ ] **Step 3:** Gesamtlauf: Unit, Integration, Typen und Lint gleichzeitig, danach alle E2E-Tests. Übersprungene nennen.
- [ ] **Step 4: Commit** `Prove with the real AI that it bundles its questions (#559)`
