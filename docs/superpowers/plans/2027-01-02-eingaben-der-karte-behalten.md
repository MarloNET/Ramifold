# Angefangene Antworten behalten: Implementierungsplan

> **For agentic workers:** Ein Agent setzt den ganzen Plan um, Aufgabe für Aufgabe, Tests zuerst (superpowers:test-driven-development). Kein Review nach einzelnen Aufgaben.

**Status:** freigegeben am 02.01.2027 (Freigabe vom Owner an die Koordination übertragen).

**Goal:** Angefangene Antworten überleben den Wechsel des Knotens. Sind die Fragen inzwischen woanders beantwortet, sieht der Planer das und kann seine getippten Antworten kopieren.

**Architecture:** `OpenQuestions` behält seinen lokalen Zustand, liest ihn beim Erscheinen aus dem `inputStore` und schreibt jede Änderung dorthin. Ein Eintrag je Knoten. Der Browser warnt dadurch vor dem Neuladen wie bei allen Eingaben. Kein Server-Code, keine Regeln für die KI.

**Spec:** [`2027-01-02-ki-stellt-rueckfragen-design.md`](../specs/2027-01-02-ki-stellt-rueckfragen-design.md), Abschnitte 3.3, 3.4, 4, 8. Story [#563](https://github.com/MarloNET/Ramifold/issues/563)

## Global Constraints

- Code, Kommentare, Testnamen und Oberflächentexte auf Englisch, wie im Bestand. Kommentare erklären nur das Warum. Kein neues Paket.
- Commits enden mit der Zeile `Co-Authored-By: …` des ausführenden Modells.
- E2E braucht `LD_LIBRARY_PATH` (`root/usr/lib/x86_64-linux-gnu` und dessen Ordner `gbm`) und `FONTCONFIG_FILE` (`fonts.conf`) aus `/tmp/ramifold-browser-libs.AfcG`. Nichts installieren, den Ordner nicht ändern. 4 Kerne, 7 GB. Jeder Playwright-Lauf startet mit `flock /tmp/ramifold-e2e.lock …`.
- Der Branch sitzt auf #561 und #562.
- **Nicht in dieser Story:** Eingaben über ein Neuladen hinweg behalten.

## Review Focus

1. Zwischen `202` und dem Neuladen des Knotens springt die Karte nicht auf Frage 1 und leere Felder zurück, und nichts landet erneut im `inputStore` (Aufgabe 1).
2. Nach „Send answers“ oder einer normalen Nachricht warnt der Browser beim Neuladen nicht mehr (Aufgabe 1).
3. Zwei Knoten mit offenen Karten: Jede behält ihre eigenen Eingaben (Aufgabe 1).
4. Eine neue Karte im selben Knoten übernimmt nichts von der alten (Aufgabe 1).
5. Die Fragen werden woanders beantwortet, während der Planer in einem anderen Knoten ist: Nach der Rückkehr stehen Meldung und getippte Antwort da (Aufgabe 2).

---

### Task 1: Eingaben je Knoten behalten

**Files:** Modify `src/web/state/input-store.ts`, `src/web/screens/workspace/QuestionsView.tsx`, `ChatMessageView.tsx`, `ChatSection.tsx`, `ChatComposer.tsx`. Test `test/e2e/questions.spec.ts`, vorhandene Unit-Tests des `inputStore`

**Interfaces (Produces):** `questionsInputKey(planId: string, nodeId: string): string` in `input-store.ts`. Wert: JSON `{ questionsId: string; position: number; choices: Choice[] }`.

**Entscheidungen**
- Gespeichert wird bei jeder Änderung von Auswahl, Text, „Skip“ und Position. Ohne jede Eingabe (nichts gewählt, getippt oder übersprungen) gibt es keinen Eintrag, damit der Browser nicht grundlos warnt.
- Ein Eintrag mit anderer `questionsId` gilt nicht für diese Karte.
- Nach `202` von „Send answers“ entfernt `ChatSection` den Eintrag, auch wenn vorher der Datenhinweis kam. Bis zum Neuladen nimmt diese Karte keine Eingaben mehr an und zeigt weiter die gesendeten.
- Nach `202` einer normalen Nachricht entfernt `ChatComposer` den Eintrag des Knotens (Spec 3.3: Sie verwirft die nicht gesendete Auswahl).
- Nach jedem Fehler bleibt er.
- Nach der Rückkehr zum Knoten nimmt die Karte den Fokus nicht.

- [ ] **Step 1: Failing E2E tests**
  - AC-14: vier Fragen mit Option, Mehrfachwahl plus eigener Antwort, „Skip“ und getippter, nicht gewählter Antwort; Knoten wechseln und zurück: gleiche Frage, alles noch da; danach „Send answers“ sendet genau das. Ebenso über die Projektliste.
  - Neuladen mit angefangener Antwort: Dialog `beforeunload` (Muster `chat-send.spec.ts:341`). Ohne Eingabe und nach Review Focus 2: kein Dialog.
  - Review Focus 1 (Antwort auf das Neuladen des Knotens mit `page.route` verzögern), 3 und 4.
- [ ] **Step 2: Implement**
- [ ] **Step 3: Run, expect PASS:** Unit, Typen und Lint gleichzeitig; `questions`, `chat-send`
- [ ] **Step 4: Commit** `Keep started answers when the node changes (#563)`

### Task 2: „These questions are no longer open.“

**Files:** Modify `src/web/screens/workspace/QuestionsView.tsx`, `messages.ts`, `base.css`, `test/helpers/ui-language.ts` falls nötig. Test `test/e2e/questions.spec.ts`

**Entscheidungen**
- Ist die Karte nicht mehr offen und gibt es noch einen Eintrag mit ihrer `questionsId`, übernimmt `QuestionsView` ihn in lokalen Zustand und entfernt ihn aus dem `inputStore`. Ein Effekt deckt beide Fälle ab: Ablehnung beim Senden und Rückkehr zum Knoten. Er muss auch unter `StrictMode` (doppelter Effekt) nichts verlieren.
- An der Karte steht dann `These questions are no longer open.` Darunter je nicht leerer eigener Antwort die Frage und der Text als auswählbarer reiner Text mit Zeilenumbrüchen, unter `Your answers were not sent:`. Das gilt auch für getippten Text, der nicht gewählt war. Beim Verlassen des Knotens verschwindet beides.
- Ging der Fokus mit der Karte verloren, weil sie beim Senden abgelehnt wurde, geht er auf die Meldung. Sonst bewegt er sich nicht.
- `409 ai_request_running` bleibt wie heute: übliche Meldung, Eingaben bleiben.

- [ ] **Step 1: Failing E2E tests**
  - AC-18: zweites Fenster sendet nach der fertigen Folgeantwort des ersten; Meldung, Frage und mehrzeiliger eigener Text mit `*` und `<` wörtlich sichtbar; Fokus auf der Meldung; axe ohne Verstöße. Nach Knotenwechsel und zurück ist beides weg.
  - Dasselbe, wenn das erste Fenster mit einer normalen Nachricht geschlossen hat („Questions closed“).
  - Nur eine Option gewählt: Meldung ohne Textteil.
  - Review Focus 5.
  - Eigenes Senden zeigt die Meldung nie.
- [ ] **Step 2: Implement**
- [ ] **Step 3: Run, expect PASS:** `questions`, `english-ui`, `accessibility`
- [ ] **Step 4: Commit** `Tell the planner that the questions are no longer open (#563)`

### Task 3: Getippte Antwort auch gesperrt kopierbar, Gesamtlauf

**Files:** Modify `QuestionsView.tsx`, `base.css` falls nötig. Test `test/e2e/questions.spec.ts`

- [ ] **Step 1: Failing E2E test:** Bei nur lesbarem Plan und nach dem Ende von Ramifold ist das Textfeld `readonly` statt deaktiviert, sein Text lässt sich markieren, tippen ändert nichts, Enter sendet nichts. Optionen und Aktionen bleiben deaktiviert (AC-21). Die vorhandenen Erwartungen `toBeDisabled` für das Textfeld entsprechend anpassen.
- [ ] **Step 2: Implement:** `disabled` von `fieldset` auf die einzelnen Auswahlfelder verlegen, das Textfeld bekommt `readOnly`.
- [ ] **Step 3:** Gesamtlauf: Unit, Integration, Typen und Lint gleichzeitig, danach alle E2E-Tests. Übersprungene nennen.
- [ ] **Step 4: Commit** `Keep a typed answer readable while the card is locked (#563)`
