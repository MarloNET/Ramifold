# KI stellt Rückfragen zum Anklicken: Spezifikation für das ganze Feature

- Epic: [#526](https://github.com/MarloNET/Ramifold/issues/526) (Slice 0.2), Feature: [#557](https://github.com/MarloNET/Ramifold/issues/557)
- Baut auf: [KI ändert auf Zuruf (#545)](2027-01-01-ki-aendert-auf-zuruf-design.md), dort auf dem MCP-Zugang aus [#547](https://github.com/MarloNET/Ramifold/issues/547)
- Stand: **freigegeben am 02.01.2027**

**[Owner]** = vom Owner entschieden. **[Annahme]** = Festlegung dieser Spec, mit ihr freigegeben.

## 1. Ziel und Warum

Die KI stellt im Chat oft mehrere Fragen auf einmal, z. B. „Nehmt ihr ein eigenes Zelt mit oder ein festes Camp?“. Heute sind sie Fließtext. Der Planer tippt jede Antwort selbst und muss dazuschreiben, welche Frage er meint. **Das Antworten ist mühsam. [Owner]**

Künftig zeigt Ramifold solche Fragen als Karte mit Antwortoptionen, ähnlich wie Claude Code.

**Ziele**
- Mit wenigen Klicks antworten, ohne zu tippen
- Mehrere Fragen nacheinander beantworten und gemeinsam absenden
- Immer auch eine eigene Antwort geben können

**Nicht im Umfang**
- Karten bei „Suggest sub-items“ und „Summarize with AI“ **[Owner]**
- Abgesendete Antworten ändern; eine Korrektur ist eine normale Nachricht **[Owner]**
- Ergebnis oder Baum durch Antworten automatisch ändern; sie gehen nur an die KI **[Owner]**
- Vorschauen, Bilder oder Codebeispiele an Optionen **[Owner]**
- Auf der Karte mit `#1` auf andere Knoten verweisen **[Annahme]**
- Fragen, die vom Planer oder von Ramifold selbst angelegt werden **[Annahme]**

**Darf nicht passieren**
- Die KI arbeitet mit einer Antwort weiter, die der Planer nicht gegeben hat.
- Wartende Fragen blockieren andere KI-Anfragen.
- Ausgewählte oder getippte Antworten gehen beim Wechsel des Knotens oder nach einem Fehler beim Senden verloren.

## 2. Lösungswege und Entscheidung

| Weg | Bewertung |
|---|---|
| **A: Werkzeug über MCP, ohne Warten** | **Vom Owner gewählt.** Ramifold prüft die Fragen, die KI korrigiert Fehler selbst. Der Planer kann auch Stunden später antworten. Nachteil: braucht den MCP-Zugang aus #547. |
| B: Werkzeug mit Warten, wie in Claude Code | Die KI pausiert mitten in der Antwort. Solange liefe keine andere KI-Anfrage, nach 5 Minuten ohne Ausgabe bricht Ramifold heute ab, und ein Neustart beendet die Fragen. |
| C: Block im Antworttext | Unabhängig von #547. Bei Formatfehlern erscheint keine Karte, und der Block muss beim Schreiben ausgeblendet werden. |

Das in Claude Code eingebaute `AskUserQuestion` bleibt gesperrt, weil es auf eine Antwort im laufenden Prozess wartet.

## 3. Verhalten

### 3.1 Fragen und Optionen

- Eine Karte hat **1 bis 4 Fragen** mit je **2 bis 4 Optionen**, wie in Claude Code. **[Annahme]**
- Eine Option hat einen kurzen Titel und einen Satz Erklärung. **[Owner]**
- Je Frage legt die KI fest, ob **genau eine** oder **mehrere** Optionen wählbar sind. **[Owner]**
- **Jede Frage hat eine Empfehlung [Owner]:** bei Einfachwahl genau eine Option, bei Mehrfachwahl mindestens eine. Sie ist mit „Recommended“ markiert, aber nicht vorausgewählt. **[Annahme]**
- **„Own answer“** steht immer als letzte Option da. **[Owner]** Ramifold ergänzt sie, nicht die KI. Bei Mehrfachwahl lässt sie sich mit anderen Optionen kombinieren. **[Annahme]**

### 3.2 Ablauf

1. Die KI beendet ihre Antwort. Erst dann erscheint darunter die Karte mit der ersten Frage. **[Owner: unter der Antwort]**
2. Der Planer wählt und klickt „Next“. „Next“ ist erst mit einer Auswahl aktiv. Ein Klick auf eine Option springt nicht von selbst weiter. **[Annahme]**
3. „Back“ führt zurück, die Auswahl bleibt erhalten.
4. Bei der letzten Frage steht „Send answers“ statt „Next“.
5. Alle Antworten gehen zusammen als eine Chat-Nachricht an die KI, und sie arbeitet weiter.

**„Skip“ [Owner]** überspringt eine Frage, entfernt ihre Auswahl und geht zur nächsten. Bei der letzten Frage bleibt die Karte stehen, zeigt „Skipped“ und macht „Send answers“ verfügbar. Wählt der Planer danach doch etwas, gilt die Frage als beantwortet. Mindestens eine Frage muss beantwortet sein, sonst ist „Send answers“ deaktiviert und nennt den Grund. Bei nur einer Frage gibt es kein „Skip“. **[Annahme]**

**„Own answer“:** Tippen wählt die Option aus. Ein leerer Text zählt nicht als Antwort. Enter wirkt wie „Next“ oder „Send answers“, Shift+Enter macht einen Zeilenumbruch, wie im Nachrichtenfeld. **[Annahme]**

### 3.3 Zustände

| Zustand | Wann | Anzeige |
|---|---|---|
| offen | Die Antwort mit den Fragen ist vollständig und der letzte Eintrag im Chat | Karte zum Beantworten |
| beantwortet | Eine Nachricht des Planers gehört zu diesen Fragen | „Questions answered“, ohne Aktionen. Fragen und Antworten stehen in der Nachricht darunter. |
| geschlossen | Der Planer hat stattdessen eine normale Nachricht gesendet | „Questions closed“, Fragen und Optionen hinter „Show questions“ lesbar |

- **Normal schreiben geht immer.** Das Nachrichtenfeld bleibt frei. Wer dort sendet, schließt die Karte samt noch nicht gesendeter Auswahl. Die Karte sagt das vorher. **[Annahme]**
- **Keine Karte** entsteht bei „Stop“, Fehler oder nicht gespeicherter Antwort. **[Annahme]**
- **Höchstens eine Karte je Antwort.** Bei mehreren erfolgreichen Aufrufen zählt der letzte. **[Annahme]**
- Fragen und ein Änderungsvorschlag (#545) können an derselben Antwort stehen. Der Vorschlag steht zuerst, beide sind unabhängig. **[Annahme]**
- Offene Fragen sind nach einem Neustart von Ramifold weiter beantwortbar.

### 3.4 Senden und Fehler

„Send answers“ verhält sich wie „Send“: Datenhinweis, laufende KI-Anfrage, fehlendes Claude Code und Speicherfehler führen zu denselben Meldungen. Die Karte bleibt dann offen und behält alle Eingaben.

- Text im Nachrichtenfeld bleibt beim Absenden der Karte unverändert.
- Ist die Nachricht gespeichert, kommt die KI aber nicht zum Antworten, hilft das vorhandene „Send again“ mit denselben Antworten. Nach „Stop“ gibt es wie heute kein „Send again“; der Planer schreibt dann eine normale Nachricht.
- Mit #552 gilt für die Folgeantwort der beim Absenden gewählte Modus (Review oder Auto).
- Eingaben auf der Karte bleiben beim Wechsel des Knotens erhalten, nicht beim Neuladen der Seite. Davor warnt der Browser, wie bei allen ungespeicherten Eingaben. **[Annahme]**
- Wurden die Fragen in einem anderen Fenster schon beantwortet oder geschlossen, lehnt der Server ab. Das Fenster zeigt „These questions are no longer open.“ und lädt den Knoten neu. Getippte eigene Antworten stehen dort weiter zum Kopieren, bis der Planer den Knoten verlässt. Läuft die Folgeanfrage des ersten Fensters noch, erscheint stattdessen die übliche Meldung zur laufenden KI-Anfrage, und die Karte behält ihre Eingaben. **[Annahme]**
- Ist der Plan nur lesbar oder Ramifold beendet, lässt sich nichts auswählen oder absenden.

## 4. Oberfläche

```text
AI  Jan 2, 10:42
Für die Planung der Reise brauche ich noch vier Angaben.
┌ Question 1 of 4 ──────────────────────────────────┐
│ Wie wollt ihr übernachten?                        │
│                                                   │
│ (•) Festes Zeltcamp              Recommended      │
│     Betten sind vorhanden, weniger Gepäck.        │
│ ( ) Eigenes Zelt                                  │
│     Günstiger, aber ihr tragt alles selbst.       │
│ ( ) Wüstencamp                                    │
│     Besonderes Erlebnis, früh buchen.             │
│ ( ) Own answer                                    │
│     [                                         ]   │
│                                                   │
│ [Back]                          [Skip]   [Next]   │
│ Sending a message below closes these questions.   │
└───────────────────────────────────────────────────┘

[ Message …                                ] [Send]
```

Nach dem Absenden:

```text
AI  Jan 2, 10:42
Für die Planung der Reise brauche ich noch vier Angaben.
✓ Questions answered

You  Jan 2, 10:45
Wie wollt ihr übernachten?
  → Festes Zeltcamp
Welche Ausrüstung nehmt ihr mit?
  → Schlafsack
  → Own answer: Gaskocher, falls erlaubt
Wie hoch ist das Budget?
  → Skipped
```

- „Back“ fehlt bei der ersten Frage. Bei nur einer Frage lautet der Kopf „Question“.
- Oberflächentexte sind englisch wie überall. Fragen und Optionen schreibt die KI in der Sprache des Planers.
- Fragen, Titel und Erklärungen sind reiner Text, kein Markdown. **[Annahme]**
- **Tastatur und Screenreader:** Einfachwahl ist eine Radiogruppe, Mehrfachwahl eine Gruppe von Checkboxen, jeweils mit der Frage als Namen. „Recommended“ und „Skipped“ sind Text, nicht nur Farbe.
- **Fokus:** Eine neue Karte nimmt dem Planer den Fokus nicht weg. Nach „Next“, „Back“ und „Skip“ liegt er auf der angezeigten Frage, nach dem Absenden im Nachrichtenfeld. **[Annahme]**

## 5. Werkzeug für die KI

### 5.1 `ask_questions`

Zweites Werkzeug auf dem MCP-Server `ramifold` aus #547, mit demselben Schutz (Schlüssel je Anfrage, nur lokal). Es gilt für den Knoten der laufenden Anfrage und wartet nicht auf den Planer.

| Eingabe | Regel |
|---|---|
| `questions` | 1 bis 4 Fragen |
| `questions[].question` | einzeilig, 1 bis 300 Zeichen, innerhalb der Karte eindeutig |
| `questions[].multiSelect` | `true` oder `false` |
| `questions[].options` | 2 bis 4 Optionen |
| `options[].label` | einzeilig, 1 bis 80 Zeichen, innerhalb der Frage eindeutig |
| `options[].description` | einzeilig, 1 bis 200 Zeichen |
| `options[].recommended` | `true` oder `false`, Anzahl nach 3.1 |

Die Grenzwerte sind **[Annahme]**. Leerraum am Rand wird vor der Prüfung entfernt.

- **Ungültig:** Der Aufruf wird mit verständlichem Grund abgelehnt, die KI kann ihn korrigieren. Nach drei Ablehnungen in einer Antwort sagt Ramifold ihr, dass sie die Fragen als Text stellen soll. Gezählt wird getrennt vom Werkzeug aus #547. **[Annahme]**
- **Gültig:** Antwort sinngemäß: „Recorded. Ramifold shows the questions below your answer. End your answer now. Do not repeat the questions and do not assume answers.“
- **Bei Vorschlägen und Zusammenfassungen** ist das Werkzeug wie in #547 sichtbar, damit der Cache erhalten bleibt. Aufrufe werden dort abgelehnt.
- Ist die Schnittstelle nicht erreichbar, stellt die KI ihre Fragen als Text wie heute.

### 5.2 Regeln im Systemtext

Der Satz „If you need information from the planner, ask in plain text.“ wird ersetzt, sinngemäß:

```text
- If you need a decision or information from the planner that changes your further work and that you cannot find in the plan, the project folder or the conversation, call ask_questions. Put all questions that do not depend on each other into one call, at most four. Ask a question that depends on an answer later.
- If the planner asks you a question, for example about facts, costs or your opinion, answer it completely and do not call ask_questions in that answer. If details are missing, answer for the usual cases and say in the text what it depends on. You may ask when the planner gives you a task or answers your question.
- Offer only options that really differ. Set multiSelect to true if several options can apply together, for example equipment; otherwise false. Mark what you would choose as recommended, put it first and say why in its description: exactly one option, with multiSelect one or more. Do not add an option for an own answer; Ramifold adds it.
- Write one or two sentences before the call that say what the questions are for, without repeating them. End your answer after the call.
- Ask in plain text if no meaningful options exist, if you need a reference to another node, or if the tool is missing or fails. Never use the tool for suggested sub-items or a summary, and never to ask whether you should continue.
- A skipped question means that the planner gave no answer. Never treat your recommendation as the answer. If you continue with an assumption, name it.
- Your questions are answered only if a later message of the planner contains the answers. If your answer was stopped or broke off, the planner did not see them. If the planner writes something else instead, they left the questions unanswered; ask again only if you still need the answer.
```

**Folge:** Jeder bestehende Chat startet nach dem Update bei der nächsten Nachricht einmal eine neue Sitzung, wie bei früheren Regeländerungen. Gespeicherte Chats bleiben erhalten.

### 5.3 Was die KI zurückbekommt

- Die Antworten sind eine normale Nachricht des Planers. Ihr Text enthält jede Frage in der Reihenfolge der Karte mit den Titeln der gewählten Optionen, der eigenen Antwort (`Own answer: …`) oder `Skipped`.
- Diesen Text baut der Server, und er wird so gespeichert. Deshalb funktionieren „Send again“, Chatverlauf und neue Sitzungen ohne Sonderfall. Gespeichert wird reiner Text ohne Maskierung. Der Chat zeigt diese Nachrichten deshalb als reinen Text, nicht als Markdown, und Sonderzeichen erscheinen wörtlich. **[Annahme]**
- Beim Übergeben an Claude Code wird `@` in dieser Nachricht zu `&#64;`, damit ein Optionstitel keine Datei anhängt. Gespeichert bleibt `@`. **[Annahme]**
- **Neue Sitzung:** Der mitgegebene Chatverlauf enthält an der Antwort der KI auch ihre Fragen und Optionen, weil sie nicht im Antworttext stehen.

## 6. Daten und Schnittstellen

**Chatdatei.** Ältere Ramifold-Versionen ignorieren beides und zeigen die Antworten als normale Nachricht:

| Stelle | Inhalt |
|---|---|
| neue Zeile `questions` | `id`, `answerId`, `questions` (wie 5.1), `at`; im selben Schreibvorgang direkt vor `ai_end` |
| `planner_message`, neues optionales Feld `answersTo` | ID der `questions`-Zeile |

Der Zustand aus 3.3 wird bei jedem Laden daraus berechnet, an einer Stelle im Server. Fehlt `ai_end` nach einem Absturz, ist die Antwort unvollständig, und es gibt keine Karte. Ein `answersTo` mit unbekannter ID wird ignoriert.

**API**
- `POST …/nodes/:nodeId/chat/answers` mit `questionsId` und je Frage `{ selected: number[], own: string | null }` oder `null` für übersprungen. Antwort `202` wie beim Senden einer Nachricht.
- Der Server prüft Anzahl, Optionsnummern, höchstens eine Wahl bei Einfachwahl und mindestens eine beantwortete Frage, sonst `422`.
- Dass die Fragen noch offen sind, prüft er vor dem Start der KI-Anfrage und erneut im Schreibauftrag der Nachricht, wie bei „Send again“, sonst `409 questions_not_open`. Senden zwei Fenster genau gleichzeitig, kann das zweite stattdessen `409 ai_request_running` bekommen. Gespeichert wird immer nur eine Nachricht.
- KI-Einträge im Chat bekommen `questions` mit ID, Zustand und Fragen, sonst `null`.

## 7. Betroffene Stellen

| Stelle | Änderung |
|---|---|
| MCP-Route und Werkzeugliste aus #547 | zweites Werkzeug mit Prüfung |
| `src/server/plan/chat-service.ts`, `chat-projection.ts` | Fragen speichern, Zustand, Antworten senden |
| `src/server/context/` | Regeln, Fragen im Chatverlauf |
| `src/server/http/routes/chat-routes.ts` | Route `chat/answers` |
| `src/server/area/file-schemas.ts`, `src/shared/api-schemas.ts`, `src/shared/codes.ts` | neue Zeile, Felder, Fehlercode |
| `src/web/screens/workspace/` | Karte unter der Antwort; die Prüfungen vor „Send“ gemeinsam nutzen |
| `src/web/state/input-store.ts`, `src/web/text/messages.ts` | Eingaben der Karte, Texte |
| `tools/fake-claude/` | Aktion, die `ask_questions` aufruft |

Kein neues Paket.

## 8. Akzeptanzkriterien

U = Unit, I = Integration mit fake-claude, E = E2E im Browser, R = echte KI (`test/real-ai`, nicht in der CI). Ausgangslage, wo nicht anders genannt: Die KI hat vier Fragen gestellt, Frage 2 mit Mehrfachwahl.

**Beantworten**
- **AC-01** (E) Nach der vollständigen Antwort steht darunter „Question 1 of 4“ mit allen Optionen, genau einer Markierung „Recommended“, „Own answer“ als letzter Option und ohne Vorauswahl.
- **AC-02** (E) „Next“ ist ohne Auswahl deaktiviert. Mit Auswahl erscheint Frage 2, und „Back“ zeigt Frage 1 mit der vorherigen Auswahl.
- **AC-03** (E) Nur bei Frage 4 steht „Send answers“. Es sendet genau eine Nachricht mit allen vier Fragen und Antworten, und die KI-Anfrage startet.
- **AC-04** (E) Bei Einfachwahl ersetzt eine neue Wahl die alte. Bei Mehrfachwahl lassen sich mehrere Optionen und „Own answer“ zusammen senden.
- **AC-05** (E) Tippen in „Own answer“ wählt die Option aus. Nur Leerzeichen zählen nicht als Antwort.
- **AC-06** (E) Eine übersprungene Frage steht als „Skipped“ in der Nachricht, auch wenn vorher etwas gewählt war. Sind alle übersprungen, ist „Send answers“ deaktiviert und nennt den Grund.
- **AC-07** (E) Bei einer einzelnen Frage gibt es weder „Skip“ noch „Back“ noch „Next“, nur „Send answers“.

**Zustände**
- **AC-08** (E) Nach dem Absenden steht an der Antwort „Questions answered“ ohne Aktionen, auch nach einem Neustart von Ramifold.
- **AC-09** (E) Eine normale Nachricht schließt die Karte. Sie zeigt „Questions closed“, und Fragen und Optionen bleiben lesbar.
- **AC-10** (E) Offene Fragen lassen sich nach einem Neustart von Ramifold beantworten.
- **AC-11** (I) Nach „Stop“, Fehler oder nicht gespeicherter Antwort gibt es keine Karte, auch wenn das Werkzeug schon aufgerufen war.
- **AC-12** (I) Ruft die KI das Werkzeug zweimal erfolgreich auf, zeigt die Karte nur die Fragen des letzten Aufrufs.
- **AC-13** (I) Während Fragen offen sind, lassen sich in anderen Knoten KI-Anfragen starten.

**Fehler und mehrere Fenster**
- **AC-14** (E) Nach einem Wechsel zu einem anderen Knoten und zurück sind alle Eingaben der Karte noch da.
- **AC-15** (E) Scheitert das Senden wegen einer laufenden Anfrage, fehlendem Claude Code oder eines Speicherfehlers, erscheint die übliche Meldung, und alle Eingaben bleiben.
- **AC-16** (E) Ist der Datenhinweis nicht bestätigt, erscheint er zuerst. Nach „Continue“ werden die Antworten gesendet, nach „Cancel“ nicht.
- **AC-17** (I) Senden zwei Fenster Antworten auf dieselben Fragen, wird genau eine Nachricht gespeichert. Das zweite bekommt `409 questions_not_open`, bei gleichzeitigem Senden auch `409 ai_request_running`.
- **AC-18** (E) Sendet ein zweites Fenster, nachdem die Folgeantwort des ersten fertig ist, zeigt es „These questions are no longer open.“, und die getippte eigene Antwort ist noch lesbar.
- **AC-19** (I) „Send again“ nach einer durch Fehler unvollständigen Folgeantwort sendet dieselben Antworten, ohne sie zu verdoppeln.
- **AC-20** (E) Text im Nachrichtenfeld ist nach „Send answers“ unverändert.
- **AC-21** (E) Bei nur lesbarem Plan oder beendetem Ramifold sind alle Eingaben und Aktionen der Karte deaktiviert.

**Werkzeug und Daten**
- **AC-22** (U) Jede Verletzung der Regeln aus 5.1 wird mit Grund abgelehnt: Anzahl der Fragen oder Optionen, Länge, Zeilenumbruch, doppelte Frage, doppelter Titel, fehlende oder bei Einfachwahl mehrfache Empfehlung.
- **AC-23** (I) Nach einem abgelehnten und einem korrigierten Aufruf erscheint die Karte mit den korrigierten Fragen.
- **AC-24** (I) Aufrufe bei „Suggest sub-items“ und „Summarize with AI“ werden abgelehnt und erzeugen keine Karte.
- **AC-25** (I) `chat/answers` mit falscher Anzahl, unbekannter Optionsnummer, zwei Optionen bei Einfachwahl oder ohne eine beantwortete Frage ergibt `422` und speichert nichts.
- **AC-26** (I) Eine neue Sitzung bekommt im Chatverlauf die Fragen mit Optionen und die Antworten.
- **AC-27** (I) Fragen und Antworten mit `*`, `#`, `<`, `&` und `@` erscheinen im Chat wörtlich, und `@` erreicht Claude Code nur maskiert.
- **AC-28** (I) Alte Chats ohne die neuen Felder laden unverändert.
- **AC-29** (I) Bricht das Schreiben nach der `questions`-Zeile ab, lädt der Chat ohne Karte und ohne Fehler.

**Bedienung**
- **AC-30** (E) Alle vier Fragen lassen sich nur mit der Tastatur beantworten und absenden. Der Fokus folgt Abschnitt 4, und axe meldet keine Verstöße.
- **AC-31** (E) Erscheint die Karte, während der Planer im Nachrichtenfeld tippt, bleibt der Fokus dort.

**Echte KI** (jeder Ablauf muss dreimal bestehen; sonst Regeln schärfen und erneut dreimal prüfen)
- **AC-32** (R) Auf „Plane unsere Wüstenreise. Frag mich zuerst, was du wissen musst.“ stellt die KI ihre Fragen über das Werkzeug und wiederholt sie nicht im Text.
- **AC-33** (R) Auf eine Wissensfrage wie „Was kostet ein Wüstencamp ungefähr?“ erscheint keine Karte.
- **AC-34** (R) Nach einer übersprungenen Frage gibt die KI ihre Empfehlung nicht als Entscheidung des Planers aus.
- **AC-35** (R) Die Folgeantwort berücksichtigt die gewählten Optionen und die eigene Antwort.
- **AC-36** (R) Schreibt der Planer statt zu antworten eine normale Nachricht, behandelt die KI keine ihrer Fragen als beantwortet.

## 9. Abhängigkeiten und Einordnung

- Der MCP-Zugang aus #547 ist gemergt (02.01.2027). #548 bis #552 sind nicht nötig.
- Das Feature gehört zu Epic #526, Slice 0.2. **[Owner]**
- Die Storys #558 bis #563 und ihre Abhängigkeiten stehen im Feature [#557](https://github.com/MarloNET/Ramifold/issues/557).

## 10. Risiken

- **Keine Garantie bei der KI:** Sie kann weiter im Text fragen oder zu oft Karten zeigen. Dann ist der Chat so nutzbar wie heute.
- **Empfehlung bei reinen Faktenfragen:** Auch bei „Habt ihr schon ein Zelt?“ muss die KI etwas empfehlen, das kann unpassend wirken. Die Regel, im Zweifel als Text zu fragen, mildert das.
- **Tokens:** Die Beschreibung des Werkzeugs geht mit jeder Sitzung mit.
