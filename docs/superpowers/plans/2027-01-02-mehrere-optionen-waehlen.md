# Mehrere Optionen wählen: Implementierungsplan

> **For agentic workers:** Ein Agent setzt den ganzen Plan um, Aufgabe für Aufgabe, Tests zuerst (superpowers:test-driven-development). Kein Review nach einzelnen Aufgaben.

**Status:** freigegeben am 02.01.2027 (Freigabe vom Owner an die Koordination übertragen).

**Goal:** Die KI legt je Frage fest, ob mehrere Optionen wählbar sind. Der Planer kreuzt sie an, auch zusammen mit „Own answer“.

**Architecture:** `multiSelect` steht schon in der gespeicherten Frage und ist bisher immer `false`. Jetzt kommt es aus dem Werkzeug, und Prüfung und Karte richten sich danach. Schnittstelle und Text der Antworten können mehrere Optionen schon.

**Spec:** [`2027-01-02-ki-stellt-rueckfragen-design.md`](../specs/2027-01-02-ki-stellt-rueckfragen-design.md), Abschnitte 3.1, 3.2, 4, 5.1, 8. Story [#562](https://github.com/MarloNET/Ramifold/issues/562)

## Global Constraints

- Code, Kommentare, Testnamen und Oberflächentexte auf Englisch, wie im Bestand. Kommentare erklären nur das Warum. Kein neues Paket.
- Regeln in `context-rules.ts` und Beschreibung des Werkzeugs in `mcp-route.ts` sagen dasselbe. Die Regel, dass die KI Fragen des Planers vollständig beantwortet, bleibt wörtlich; ohne sie scheitert AC-33.
- Commits enden mit der Zeile `Co-Authored-By: …` des ausführenden Modells.
- E2E braucht `LD_LIBRARY_PATH` (`root/usr/lib/x86_64-linux-gnu` und dessen Ordner `gbm`) und `FONTCONFIG_FILE` (`fonts.conf`) aus `/tmp/ramifold-browser-libs.AfcG`. Nichts installieren, den Ordner nicht ändern. 4 Kerne, 7 GB.
- Der Branch sitzt auf #559 (43cc143). #561 entsteht gleichzeitig in einem anderen Worktree und ändert dieselbe Karte: Änderungen klein halten, nichts nebenbei umbauen. Jeder Playwright-Lauf, auch mit echter KI, startet mit `flock /tmp/ramifold-e2e.lock …`.
- **Nicht in dieser Story:** „Skip“ (#561), Eingaben beim Knotenwechsel behalten (#563).

## Review Focus

1. „Own answer“ ist angekreuzt, aber leer, daneben ist eine Option gewählt: Gesendet wird nur die Option. Ohne Option bleibt „Next“ deaktiviert (Aufgabe 2).
2. „Own answer“ nach dem Tippen abgewählt: Der Text bleibt im Feld, wird aber nicht gesendet (Aufgabe 2).
3. Optionen in anderer Reihenfolge angekreuzt: Die Nachricht nennt sie in der Reihenfolge der Karte (Aufgaben 1 und 2).
4. Einfach- und Mehrfachwahl auf derselben Karte: „Next“ und „Back“ behalten jede Auswahl (Aufgabe 2).
5. Chats von vorher mit `multiSelect: false` sehen aus wie bisher (bestehende Tests).

---

### Task 1: `multiSelect` im Werkzeug, in Prüfung und Regeln

**Files:** Modify `src/server/plan/questions.ts`, `src/server/http/routes/mcp-route.ts`, `src/server/context/context-rules.ts`, Spec 5.2 (gleicher Wortlaut). Test: `test/unit/questions.test.ts`, `test/integration/questions.test.ts`, Tests der Route und der Regeln

**Interfaces (Produces):** `checkQuestions` verlangt `multiSelect: boolean` je Frage und gibt es unverändert weiter. `answersValid` und `answersText` behalten ihre Signatur.

- [ ] **Step 1: Failing tests**
  - `checkQuestions`: `multiSelect` fehlt: abgelehnt. `false`: genau eine Empfehlung („exactly one option must be recommended“). `true`: eine oder mehrere gültig, keine abgelehnt („at least one option must be recommended“) (AC-22).
  - `answersValid`: bei `false` zwei Optionen oder Option plus eigene Antwort ungültig; bei `true` beides gültig; nichts gewählt, doppelte Nummer, unbekannte Nummer und leere eigene Antwort ungültig, auch neben gültigen Optionen.
  - `answersText`: `selected: [2, 0]` plus eigene Antwort nennt Option 0, Option 2, dann `Own answer: …`.
  - `chat/answers`: zwei Optionen bei Einfachwahl 422 ohne Speichern (AC-25); bei Mehrfachwahl 202.
  - Schema des Werkzeugs: `multiSelect` ist Pflicht.
- [ ] **Step 2: Implement.** In den Regeln wird „Mark exactly one option of each question as recommended, the one you would choose, put it first and say why in its description.“ zu:

```text
Set multiSelect to true if several options can apply together, for example equipment; otherwise false. Mark what you would choose as recommended, put it first and say why in its description: exactly one option, with multiSelect one or more.
```

  Die Beschreibung des Werkzeugs sagt dasselbe. Testdaten ohne `multiSelect` bekommen `multiSelect: false` in ihren Hilfsfunktionen.
- [ ] **Step 3: Run, expect PASS:** Unit, Integration, Typen und Lint gleichzeitig
- [ ] **Step 4: Commit** `Let the AI ask questions with several answers (#562)`

### Task 2: Checkboxen auf der Karte

**Files:** Modify `src/web/screens/workspace/QuestionsView.tsx`, `base.css` falls nötig. Test `test/e2e/questions.spec.ts`

**Entscheidungen**
- `Choice` wird zu `{ selected: number[]; ownSelected: boolean; own: string }`. `answerOf` liefert die Nummern aufsteigend und `own` nur, wenn es gewählt und nicht leer ist; `null`, wenn beides leer bleibt.
- Bei Einfachwahl ersetzt jede Wahl die andere, auch „Own answer“. Bei Mehrfachwahl schaltet jede Checkbox nur sich selbst um; Tippen kreuzt „Own answer“ an und lässt die Optionen stehen.
- Mehrfachwahl ist eine Gruppe (`fieldset` ohne `role="radiogroup"`) mit der Frage als Namen.
- Enter im Textfeld wirkt wie bisher nur, wenn „Own answer“ gewählt ist.

- [ ] **Step 1: Failing E2E tests**
  - AC-04: zwei Optionen und „Own answer“ zusammen senden; die Nachricht enthält alle drei Zeilen. Bei Einfachwahl ersetzt eine neue Wahl die alte.
  - AC-30: Checkboxen mit Tab und Leertaste an- und abwählen, axe ohne Verstöße. Alle abgewählt: „Next“ wieder deaktiviert.
  - AC-21: im nur lesbaren Plan lässt sich nichts ankreuzen.
  - Zwei Empfehlungen sind beide mit „Recommended“ markiert.
  - Review Focus 1 bis 4.
- [ ] **Step 2: Implement**
- [ ] **Step 3: Run, expect PASS:** `questions`, `result-change`, `accessibility`, `english-ui`
- [ ] **Step 4: Commit** `Choose several options of a question (#562)`

### Task 3: Echte KI und Gesamtlauf

- [ ] **Step 1:** `test/real-ai/questions.spec.ts`: Die bestehenden Abläufe kommen mit Checkboxen zurecht (Radio oder Checkbox je nach `multiSelect`). Neuer Ablauf: Auf „Plane unsere Ausrüstung für die Wüste. Frag mich zuerst, was wir davon schon haben.“ hat mindestens eine Frage `multiSelect: true`; zwei ihrer Optionen ankreuzen, und die Folgeantwort greift beide auf (AC-35).
- [ ] **Step 2:** Die ganze Datei mit `--repeat-each=3`, alle müssen bestehen. Sonst Regeln schärfen und erneut dreimal; nach zwei Versuchen an die Koordination melden. Danach `result-change.spec.ts` einmal.
- [ ] **Step 3:** Gesamtlauf: Unit, Integration, Typen und Lint gleichzeitig, danach alle E2E-Tests. Übersprungene nennen.
- [ ] **Step 4: Commit** `Prove with the real AI that several chosen options count (#562)`
