# Eigene Antwort auf eine Rückfrage: Implementierungsplan

> **For agentic workers:** Ein Agent setzt den ganzen Plan um, Aufgabe für Aufgabe, Tests zuerst (superpowers:test-driven-development). Kein Review nach einzelnen Aufgaben.

**Status:** freigegeben am 02.01.2027 (Freigabe vom Owner an die Koordination übertragen).

**Goal:** Jede Rückfrage hat als letzte Option „Own answer“ mit einem Textfeld.

**Architecture:** Ramifold ergänzt die Option in der Karte, die KI schickt sie nicht mit. Die Schnittstelle bekommt je Antwort das Feld `own`; der Server baut daraus den Text der Nachricht.

**Spec:** [`2027-01-02-ki-stellt-rueckfragen-design.md`](../specs/2027-01-02-ki-stellt-rueckfragen-design.md), Abschnitte 3.1, 3.2, 4, 5.2, 5.3, 6, 8. Story [#560](https://github.com/MarloNET/Ramifold/issues/560)

## Global Constraints

- Code, Kommentare, Testnamen und Oberflächentexte auf Englisch, wie im Bestand. Kommentare erklären nur das Warum. Kein neues Paket.
- Regeln in `context-rules.ts` und Beschreibung des Werkzeugs in `mcp-route.ts` sagen dasselbe. Die Regel, dass die KI Fragen des Planers vollständig beantwortet, bleibt wörtlich; ohne sie scheitert AC-33.
- Commits enden mit der Zeile `Co-Authored-By: …` des ausführenden Modells.
- E2E braucht `LD_LIBRARY_PATH` (`root/usr/lib/x86_64-linux-gnu` und dessen Ordner `gbm`) und `FONTCONFIG_FILE` (`fonts.conf`) aus `/tmp/ramifold-browser-libs.AfcG`. Nichts installieren, den Ordner nicht ändern. 4 Kerne, 7 GB.
- #559 und #560 entstehen gleichzeitig in getrennten Worktrees. Jeder Playwright-Lauf, auch mit echter KI, startet mit `flock /tmp/ramifold-e2e.lock …`, damit nie zwei zugleich laufen.
- **Nicht in dieser Story:** mehrere Fragen (#559), „Skip“ (#561), Kombination mit mehreren Optionen (#562), Eingaben beim Knotenwechsel behalten und Warnung vor dem Neuladen (#563), Verweise wie `#1` auf der Karte.

## Review Focus

1. Enter während einer IME-Eingabe sendet nicht (Aufgabe 2).
2. Der Planer tippt eine eigene Antwort und wählt dann doch eine Option: Gesendet wird nur die Option, der Text bleibt im Feld (Aufgabe 2).
3. Mehrzeilige eigene Antwort: bleibt in der Nachricht als eine Antwort erkennbar (Aufgabe 1).
4. Eine eigene Antwort, die wie eine Option lautet oder `→` enthält, wird wörtlich gesendet (Aufgabe 1).
5. Pfeiltasten in der Optionsliste erreichen „Own answer“, ohne dass der Fokus ins Textfeld springt (Aufgabe 2).

---

### Task 1: Eigene Antwort in Schnittstelle und Nachricht

**Files:** Modify `src/shared/api-schemas.ts`, `src/server/plan/questions.ts`, `src/server/http/routes/mcp-route.ts`, `src/server/context/context-rules.ts`, `test/helpers/api-endpoints.ts`. Test `test/unit/questions.test.ts`, `test/integration/questions.test.ts`

**Interfaces — Produces:** `AnswerDto = { selected: number[]; own: string | null }`, beide Felder Pflicht.

- [ ] **Step 1: Failing tests**
  - Gültig: genau eine Option mit `own: null`, oder keine Option mit nicht leerem `own`. 422 ohne Speichern: beides, keines, `own` nur aus Leerraum.
  - Text: `Wie wollt ihr übernachten?\n  → Own answer: Im Auto`. Leerraum am Rand entfernt; weitere Zeilen mit vier Leerzeichen eingerückt (Review Focus 3, 4).
  - `*`, `#`, `<`, `&`, `@` in `own`: wörtlich gespeichert; `@` erreicht Claude Code als `&#64;` (AC-27).
- [ ] **Step 2: Implement.** In der Regel und der Werkzeugbeschreibung wird „Do not add an option for an own answer; the planner can write a message instead.“ zu „Do not add an option for an own answer; Ramifold adds it.“
- [ ] **Step 3: Run, expect PASS:** Unit, Integration, Typen und Lint gleichzeitig
- [ ] **Step 4: Commit** `Accept an own answer to a question of the AI (#560)`

### Task 2: „Own answer“ auf der Karte

**Files:** Modify `src/web/screens/workspace/QuestionsView.tsx`, `messages.ts`, `base.css`. Test `test/e2e/questions.spec.ts`

**Aufbau (Grenze zu #559):** #559 verlegt gleichzeitig Auswahl und Aktionen aus `OpenQuestion` in einen neuen Teil darüber. Hier nur `OpenQuestion` selbst ändern und die Auswahl einer Frage als einen Wert `{ selected: number | "own" | null; own: string }` halten, damit sich beides leicht zusammenführen lässt.

- [ ] **Step 1: Failing E2E tests**
  - AC-01: „Own answer“ steht als letzte Option, ohne Vorauswahl und ohne „Recommended“.
  - AC-05: Tippen wählt die Option; nur Leerzeichen → „Send answers“ deaktiviert; gesendete Nachricht enthält `Own answer: …`.
  - Enter sendet, Shift+Enter macht einen Zeilenumbruch (`isSubmitKey` aus `keyboard-submit.ts`, wie das Nachrichtenfeld); Enter bei leerem Text tut nichts. Review Focus 1, 2, 5.
  - AC-27 für die eigene Antwort. Nach gescheitertem Senden bleibt der Text. Nur lesbar oder beendet: Feld deaktiviert. axe ohne Verstöße; das Feld hat einen eigenen Namen für Screenreader.
- [ ] **Step 2: Implement.** Mehrzeiliges Feld unter der Option, immer sichtbar wie in der Skizze in Spec 4. Kein Platzhalter.
- [ ] **Step 3: Run, expect PASS:** `questions`, `accessibility`, `english-ui`
- [ ] **Step 4: Commit** `Answer a question of the AI in own words (#560)`

### Task 3: Echte KI und Gesamtlauf

- [ ] **Step 1:** `test/real-ai/questions.spec.ts` ergänzen: **AC-35 (eigene Antwort):** Auf die Karte mit „Gar keine Übernachtung, wir fahren nachts zurück.“ antworten → die Folgeantwort geht darauf ein und behandelt keine der angebotenen Optionen als gewählt. Dafür eine Aufgabe wählen, bei der die Frage die Übernachtung betrifft, oder den Text an die gestellte Frage anpassen.
- [ ] **Step 2:** Die ganze Datei mit `--repeat-each=3`, alle müssen bestehen. Sonst Regeln schärfen und erneut dreimal; nach zwei Versuchen an die Koordination melden.
- [ ] **Step 3:** Gesamtlauf: Unit, Integration, Typen und Lint gleichzeitig, danach alle E2E-Tests. Übersprungene nennen.
- [ ] **Step 4: Commit** `Prove with the real AI that it uses an own answer (#560)`
