# KI ändert auf Zuruf: Spezifikation für das ganze Feature

- Epic: [#526](https://github.com/MarloNET/Ramifold/issues/526) (Slice 0.2). Ein eigenes Feature-Issue gibt es noch nicht.
- Enthält den Teil „eigenes Ergebnis“ aus [#530](https://github.com/MarloNET/Ramifold/issues/530). Der Rest von #530 bleibt zurückgestellt.
- Baut auf: [Gliederung im Knoten (#527)](2026-12-30-gliederung-im-knoten-design.md), [Verweis auf Knoten (#534)](2026-12-31-verweis-auf-knoten-design.md)
- Stand: **Entwurf vom 01.01.2027, noch nicht freigegeben**

**[Owner]** = vom Owner entschieden. **[Annahme]** = Festlegung dieser Spec, wird mit ihr freigegeben.

## 1. Ziel und Warum

Der Planer bittet die KI im Chat, das Ergebnis des Knotens zu ändern, z. B. „Ergänze im Konzept die Kosten“. Heute muss er Änderungen aus dem Chat selbst einarbeiten.

**Ziele**
- Gezielte Änderungen am Ergebnis, ohne dass der Rest des Textes neu geschrieben wird
- Der Planer sieht jede Änderung als Vorher/Nachher, vor oder nach dem Speichern
- Jede gespeicherte Änderung lässt sich direkt zurücknehmen

**Nicht im Umfang**
- Titel, Beschreibung, andere Knoten, Projektdateien ändern
- Änderungen, um die der Planer nicht gebeten hat
- Einzelne Stellen eines Vorschlags annehmen oder ablehnen
- Alte Versionen ansehen oder wiederherstellen (0.3), außer dem direkten „Undo“
- Weitere Werkzeuge, Plan-Zugriff für fremde Programme, einstellbare Rechte
- Meldung an andere offene Fenster; sie zeigen den neuen Stand beim nächsten Öffnen des Knotens

**Darf nicht passieren**
- Ungespeicherter Text des Planers geht verloren.
- Ein festgelegter Plan ändert sich ohne Rückfrage oder bleibt nach einer KI-Änderung festgelegt.
- Ein Vorschlag überschreibt ein Ergebnis, das sich inzwischen geändert hat.

## 2. Lösungswege und Entscheidung

| Weg | Bewertung |
|---|---|
| **A: Werkzeug über MCP im Ramifold-Server** | **Vom Owner gewählt.** Die KI bekommt Fehler zurück und korrigiert sie selbst, der Chattext bleibt sauber, spätere Features können darauf aufbauen. Nachteil: neue lokale Schnittstelle. |
| B: Block in der Chat-Antwort | Etwas weniger Code. Formatfehler bleiben stehen, der Block muss beim Schreiben ausgeblendet werden. |
| C: zweite KI-Anfrage | Jedes Mal mehr Wartezeit und Tokens. |

**Versuch am 01.01.2027** (Claude Code 2.1.358, Haiku, Beispieldaten, je ein Lauf): Mit den heutigen Startoptionen plus `--mcp-config` rief die KI das Werkzeug bei einer Bitte richtig auf, korrigierte sich nach einer Ablehnung in derselben Antwort und rief es bei einer normalen Frage nicht auf. Beim Fortsetzen der Sitzung mit anderem Port und neuem Aufruf kamen 22.500 Tokens aus dem Cache.

Abweichung von ADR-004: kein eigener Prozess, sondern HTTP direkt zum laufenden Server.

## 3. Verhalten

### 3.1 Zwei Modi [Owner]

| Modus | Verhalten |
|---|---|
| **Review** (Standard) | Die KI macht einen Vorschlag. Gespeichert wird erst mit „Apply“. |
| **Auto** | Die Änderung wird am Ende der Antwort gespeichert. Im Chat stehen danach Vorher/Nachher und „Undo“. |

- Die Auswahl steht neben „Send“ und ist immer sichtbar. **[Annahme]**
- Sie gilt für alle Knoten und wird im Browser gemerkt wie die Layout-Einstellungen. Fehlt der Wert oder ist er ungültig, gilt Review. **[Annahme]**
- Maßgeblich ist der Modus beim Senden. „Send again“ nimmt den dann gewählten. **[Annahme]**

### 3.2 Regeln für jede Änderung

- **Nur auf Bitte des Planers.** Eine Frage oder Diskussion ist keine Bitte. Ist es unklar, fragt die KI nach. **[Annahme]**
- **Nur nach vollständiger Antwort.** Bei „Stop“, Fehler oder nicht gespeicherter Antwort entsteht kein Vorschlag, und nichts wird gespeichert. **[Annahme]**
- **Höchstens ein Vorschlag je Antwort.** Ruft die KI das Werkzeug mehrmals erfolgreich auf, zählt der letzte Aufruf. **[Annahme]**
- **Immer als Konzept.** „Apply“ und Auto speichern nie als festgelegten Plan.
- **Auch ohne bisheriges Ergebnis.** Die KI kann auf Bitte ein erstes Konzept anlegen. **[Annahme]**
- **Nur der neueste Vorschlag eines Knotens ist offen.** Ein neuer ersetzt ihn. **[Annahme]**
- **Ein neuer Vorschlag baut auf dem offenen auf.** Sagt der Planer „nimm 50 € statt 40 €“, enthält der neue Vorschlag die bisherige Änderung mit der Korrektur. Auch bei einem anderen Thema geht der offene Vorschlag so nicht verloren. Vorher/Nachher vergleicht immer mit dem gespeicherten Ergebnis. Das gilt auch, wenn der Planer inzwischen auf Auto gewechselt hat: Dann wird beides gespeichert. **[Annahme]**

### 3.3 Festgelegter Plan [Owner]

Ist das Ergebnis ein „Fixed plan“, steht am Vorschlag in beiden Modi zuerst die Rückfrage, noch ohne Vorher/Nachher:

```text
┌ This plan is fixed. Let the AI change it? ─────────────┐
│ After the change it is a concept until you fix it      │
│ again.                                                 │
│                        [No, keep it]  [Yes, change it] │
└────────────────────────────────────────────────────────┘
```

- **Nein:** Der Vorschlag ist verworfen, der Plan bleibt unverändert.
- **Ja in Auto:** Die Änderung wird als Konzept gespeichert, mit Vorher/Nachher und „Undo“.
- **Ja in Review:** Vorher/Nachher erscheint. Gespeichert wird erst mit „Apply“.
- **Undo** stellt Text und Status „Fixed plan“ wieder her.

Die Änderung ist beim Fragen schon vorbereitet, „Ja“ startet keine zweite Anfrage. Maßgeblich ist der Status beim Klick: Wird ein Konzept festgelegt, während ein Vorschlag offen ist, kommt die Rückfrage ebenfalls. Das „Ja“ in Review wird nicht gespeichert; nach Neuladen fragt Ramifold erneut. **[Annahme]**

### 3.4 Wann Auto nicht speichert [Annahme]

Der Vorschlag bleibt offen und wird wie in Review geprüft, mit dem Hinweis „Not applied automatically. Please review.“, wenn am Ende der Antwort

- ein Fenster das Ergebnis bearbeitet, auch das eigene,
- ein ungespeicherter KI-Entwurf des Knotens besteht oder
- das Speichern fehlschlägt (dazu die übliche Meldung MSG-002).

Für den festgelegten Plan gilt 3.3. Hat sich der Text des Ergebnisses inzwischen geändert, ist der Vorschlag veraltet (3.5).

### 3.5 Zustände eines Vorschlags

| Zustand | Wann | Anzeige und Aktionen |
|---|---|---|
| offen | neuester Vorschlag, gespeicherter Text wie beim Erstellen | Discard, Edit first, Apply; bei „Fixed plan“ zuerst 3.3 |
| übernommen | gespeichert | „Applied“; „Undo“, solange genau diese Version die aktuelle ist, nicht nach „Edit first“ |
| verworfen | „Discard“ oder „No, keep it“ | „Discarded“ |
| zurückgenommen | „Undo“ | „Undone“ |
| veraltet | gespeicherter Text ist anders als beim Erstellen | „The result has changed since. Ask the AI again.“; nur Discard |
| ersetzt | ein neuerer Vorschlag besteht | „Replaced by a newer change“ |

Für „veraltet“ zählt nur der Text, nicht Status oder Versions-ID. Wird er wieder zurückgeändert, ist der Vorschlag wieder offen.

### 3.6 Aktionen

- **Apply** speichert den Vorschlag als neue Version. Bearbeitet ein Fenster das Ergebnis oder läuft eine Zusammenfassung für den Knoten, ist es deaktiviert und nennt den Grund. Ein KI-Entwurf bleibt dabei erhalten. **[Annahme]**
- **Edit first** öffnet „Edit result“ mit dem vorgeschlagenen Text. Sperre und Rückfrage bei ungespeichertem Text funktionieren wie bei „Use in result“ > „Replace result“. Speichert der Planer dort, gilt der Vorschlag als übernommen, und Vorher/Nachher zeigt den tatsächlich gespeicherten Text. „Undo“ gibt es dann nicht, weil es eigenen Text des Planers entfernen könnte. Ist der Vorschlag beim Speichern nicht mehr offen, wird trotzdem normal gespeichert, nur ohne Verbindung zum Vorschlag. Hier darf er auch direkt als festgelegten Plan speichern, weil er es selbst tut. Verwirft er die Bearbeitung, bleibt der Vorschlag offen. **[Annahme]**
- **Discard** verwirft ohne Rückfrage. Der Vorschlag bleibt im Chat lesbar. **[Annahme]**
- **Undo** speichert Text und Status von vorher als neue Version. Gab es vorher kein Ergebnis, entfernt es die eben angelegte Version, und der Knoten hat wieder „No result yet“. Der Text bleibt am Vorschlag lesbar. Es ist unter denselben Bedingungen deaktiviert wie „Apply“. **[Annahme]**

**Hinweis auf neu festgelegte Kinder:** „Apply“ und Auto lassen ihn verschwinden wie jedes Speichern heute. Nach „Undo“ ist er wieder da, als hätte es die Änderung nicht gegeben. **[Annahme]**

Ist der Plan nur lesbar oder Ramifold beendet, sind alle Aktionen deaktiviert.

## 4. Oberfläche

```text
You  Jan 1, 10:42
Ergänze im Konzept die Kosten.

AI  Jan 1, 10:42
Ich habe einen Abschnitt zu den Kosten vorgeschlagen.
┌ Proposed change to result ───────────────── +3 −1 ┐
│   ## Auswahl                                      │
│ − bge-m3 als Kandidat                             │
│ + bge-m3, selbst gehostet                         │
│ +                                                 │
│ + Kosten: ca. 40 € im Monat                       │
│ [Discard]              [Edit first]      [Apply]  │
└───────────────────────────────────────────────────┘

┌ Applied as concept ──────────────────────── +3 −1 ┐
│ …                                          [Undo] │
└───────────────────────────────────────────────────┘

[ Message …                       ]  (Review ▾) [Send]
```

- **Ort:** unter der Antwort, zu der der Vorschlag gehört. Er erscheint, wenn die Antwort fertig ist.
- **Vorher/Nachher:** zeilenweise im Markdown-Text, geänderte Wörter innerhalb einer Zeile hervorgehoben. Um jede Änderung stehen drei unveränderte Zeilen, der Rest ist eingeklappt und lässt sich öffnen. **[Annahme]**
- **Nicht nur Farbe:** „+“ und „−“ stehen als Zeichen davor, für Screenreader als „added“ und „removed“.
- Beim neuesten Vorschlag ist Vorher/Nachher offen, bei älteren hinter „Show changes“. **[Annahme]**
- **Modusauswahl:** „Review – You check every change before it is saved.“ und „Auto – Changes are saved right away. You can undo them.“
- Nach dem Speichern und nach „Undo“ zeigen Ergebnisbereich und Baum im selben Fenster sofort den neuen Stand.
- Nach einer Aktion bleibt der Fokus am Vorschlag. Alles ist per Tastatur bedienbar.

## 5. Werkzeug für die KI

### 5.1 `propose_result_change`

Genau ein Werkzeug auf dem MCP-Server `ramifold`. Es speichert nichts, sondern übergibt Ramifold einen Vorschlag. Es hat keinen Parameter für den Knoten: Er ergibt sich aus der laufenden Anfrage.

| Eingabe | Bedeutung |
|---|---|
| `edits: [{ oldText, newText }]` | Gezielte Ersetzungen, nacheinander angewendet. `oldText` muss genau einmal vorkommen. |
| `content` | Ganzer Text, für ein erstes Ergebnis oder wenn der Planer eine Neufassung verlangt. |

Genau eines von beiden ist erlaubt. Ausgangspunkt ist der **Arbeitstext**: der Text des offenen Vorschlags, sonst das gespeicherte Ergebnis. Ein früherer Aufruf in derselben Antwort zählt nicht dazu.

Ramifold merkt sich je Anfrage, welchen Arbeitstext die KI zuletzt bekommen hat. Hat er sich seitdem geändert, z. B. weil der Planer während der Antwort gespeichert hat, wird der Aufruf abgelehnt. So überschreibt die KI keinen Stand, den sie nicht kennt.

**Abgelehnt** wird mit verständlichem Grund und dem aktuellen Arbeitstext, außerdem wenn `oldText` fehlt oder mehrfach vorkommt, das neue Ergebnis leer oder unverändert wäre oder die Eingabe ungültig ist. Nach drei Ablehnungen in einer Antwort sagt Ramifold der KI, dass sie aufhören und dem Planer den Fehlschlag nennen soll. **[Annahme]**

**Annahme** antwortet sinngemäß: „Recorded. Ramifold shows it to the planner after your answer. Do not say that it is saved.“

### 5.2 Schnittstelle und Schutz

- `POST /mcp` am vorhandenen Server, nur auf `127.0.0.1`. Nötig sind `initialize`, `notifications/initialized`, `tools/list` und `tools/call`; `GET` ergibt 405, unbekannte Methoden einen JSON-RPC-Fehler. Kein MCP-Paket nötig. **[Annahme]**
- **Zufälliger Schlüssel je KI-Anfrage** (256 Bit) als `Authorization: Bearer`. Er gilt nur, solange diese Anfrage läuft, und nur für ihren Knoten. Ohne gültigen Schlüssel: 401 ohne Daten.
- Die Host-Prüfung gilt weiter. Anfragen mit `Origin` werden abgelehnt, weil nur Browser ihn senden.
- Adresse und Schlüssel stehen in `<requestId>.mcp.json` in `.ramifold/local/tmp/`, nur für den Nutzer lesbar, und werden wie die anderen Laufdateien gelöscht. Sie stehen nie in Startparametern, Logs oder Fehlerberichten.
- Die Startoptionen bleiben, dazu kommen `--mcp-config` und das Werkzeug in `--allowedTools`. Alle anderen Werkzeuge bleiben lesend, `.ramifold/` bleibt für die KI gesperrt, MCP-Server des Nutzers bleiben außen vor.
- **Vorschläge für Unterpunkte und Zusammenfassungen** bekommen dieselbe Werkzeugliste, damit der Cache der abgezweigten Sitzung erhalten bleibt. Aufrufe werden dort abgelehnt. **[Annahme]**
- Ist die Schnittstelle nicht erreichbar, funktioniert der Chat weiter. Die KI sagt dann, dass sie das Ergebnis gerade nicht ändern kann.

### 5.3 Regeln im Systemtext

Der Satz, dass die KI den Plan nicht ändern kann, wird angepasst. Neu, sinngemäß:

```text
- The result of the current node is in the element <current-result> of a message. Only the latest one is valid and replaces every earlier one. With <last-result-change outcome="open"/> it already contains your latest proposal, which is not saved yet; build on it.
- If, and only if, the planner asks you to change, extend, shorten or write the result of the current node, call propose_result_change. A question or discussion is not such a request; if you are unsure, ask. Change only what the planner asked for and leave everything else as it is. Use edits; use content only if there is no result yet or the planner wants a complete rewrite.
- The tool saves nothing. Say in one or two sentences what you propose and never claim that it is saved. Never call it for suggested sub-items or a summary. If it is missing or fails, say that the result was not changed.
- <last-result-change> says what became of your latest proposal. Never bring back content of a proposal that was discarded or undone, unless the planner asks for it.
```

**Folge:** Jeder bestehende Chat startet nach dem Update bei der nächsten Nachricht einmal eine neue Sitzung, wie bei #527 und #528. Gespeicherte Chats bleiben erhalten.

## 6. Eigenes Ergebnis in der Nachricht (Teil von #530) [Owner]

Heute steht das eigene Ergebnis im Systemtext. Jede übernommene Änderung würde deshalb eine neue Sitzung mit dem ganzen Chat starten.

- `<current-node>` im Systemtext behält Nummer, Titel und Beschreibung, aber nicht Status und Ergebnis.
- Das Ergebnis geht als `<current-result status="…">…</current-result>` mit der Nachricht mit, nach der Gliederung und vor den Verweisen. Ohne Ergebnis steht dort „no result yet“.
- **Inhalt im Chat** ist der Arbeitstext (5.1), bei Vorschlägen für Unterpunkte und Zusammenfassungen immer das gespeicherte Ergebnis. Der Status ist immer der gespeicherte.
- **Unverändert bis auf `@`:** Der Text geht wie heute im Systemtext unmaskiert mit, damit `oldText` passt. Nur `@` wird zu `&#64;`, weil Claude Code sonst Dateien anhängt. In Eingaben des Werkzeugs wird `&#64;` wieder zu `@`. Ablehnungen enthalten den Text ganz unverändert.
- **Wann es mitgeht**, folgt genau den Regeln der Gliederung (#527, 3.1 bis 3.4): bei neuer Sitzung immer, sonst nur, wenn die Sitzung diesen Stand nicht sicher kennt. Das gilt für Chat, Vorschläge und Zusammenfassung.
- Der Sitzungseintrag bekommt dafür das optionale Feld `resultFingerprint`.
- „Show context“ zeigt das Ergebnis und ob es mit der nächsten Nachricht mitgeht.

**Was aus dem letzten Vorschlag wurde:** Ist der neueste Vorschlag offen, verworfen, zurückgenommen oder veraltet, steht bei jeder Chat-Nachricht eine Zeile dabei: `<last-result-change outcome="discarded"/>` (oder `open`, `undone`, `outdated`). Das braucht keine Buchführung und übersteht Abbruch und Verdichtung. Bei „übernommen“ entfällt sie, weil das Ergebnis selbst den neuen Stand zeigt. **[Annahme]**

Neue Sitzungen wegen übergeordneter Knoten, festgelegter Kinder oder verschobener Nummern bleiben wie heute.

## 7. Daten und Schnittstellen

**Chatdatei**, zwei neue Zeilenarten. Ältere Ramifold-Versionen ignorieren sie:

| Zeile | Felder |
|---|---|
| `result_change` | `id`, `answerId`, `mode`, `baseVersionId` (oder `null`), `content` (ganzer neuer Text), `at`; wird zusammen mit `ai_end` geschrieben |
| `result_change_end` | `id`, `status` (`discarded` oder `undone`), `at`; `undone` nur, wenn „Undo“ ein erstes Ergebnis entfernt hat |

**Ergebnisversion:** optionales Feld `change: { id, kind: "apply" | "edit" | "undo" }` (`edit`: über „Edit first“ gespeichert). So stehen gespeicherter Text und Zustand in einem Schreibvorgang, und ein Absturz hinterlässt keinen Widerspruch. Beim Entfernen eines ersten Ergebnisses wird zuerst die Version gelöscht, dann `undone` geschrieben; nach einem Absturz dazwischen ist der Vorschlag wieder offen.

Der Zustand aus 3.5 wird bei jedem Laden daraus berechnet, an einer Stelle im Server. Der Text davor kommt aus der Version `baseVersionId`, der Text danach aus der gespeicherten Version des Vorschlags, sonst aus `content`. Fehlt sie, z. B. nach einem Git-Merge, zeigt der Vorschlag nur den neuen Text und gilt als veraltet, falls er noch offen war.

**API**
- `chat/messages` und `chat/resend` bekommen `changeMode: "review" | "auto"`.
- `POST …/nodes/:nodeId/result-changes/:id/apply` mit `fixedConfirmed`, dazu `/discard` und `/undo`.
- Speichern aus „Edit first“ schickt die ID des Vorschlags mit. Anders als die drei Aktionen scheitert es nicht, wenn der Vorschlag nicht mehr offen ist (3.6).
- KI-Einträge im Chat bekommen `resultChange` mit ID, Modus, Zustand, Text davor und danach und ob „Undo“ möglich ist, sonst `null`.
- Der Server prüft Zustand, Sperre und Status beim Speichern erneut, im selben Schreibauftrag. Ist ein festgelegter Plan nicht bestätigt, der Vorschlag nicht mehr offen oder das Ergebnis gesperrt, antwortet er mit 409 und ändert nichts. Das Fenster lädt den Knoten neu.

## 8. Betroffene Stellen

| Stelle | Änderung |
|---|---|
| `src/server/http/` | MCP-Route mit eigener Prüfung, Routen für Vorschläge |
| `src/server/agent/tool-policy.ts`, `agent-port.ts`, `claude-code/claude-args.ts` | Werkzeug, MCP-Datei, Startoptionen |
| `src/server/plan/` | neuer Dienst für Vorschläge; `chat-service`, `chat-projection`, `result-service`, `suggestion-service`, `summary-service`, `plan-registry` |
| `src/server/context/` | Regeln, `<current-result>`, `<last-result-change>`, Sitzungsplanung |
| `src/server/area/file-schemas.ts`, `src/shared/api-schemas.ts` | neue Zeilen und Felder |
| `src/web/screens/workspace/` | Vorschlag im Chat, Modusauswahl, „Edit first“, „Show context“ |
| `src/web/state/layout-settings-store.ts`, `src/web/text/messages.ts` | gemerkter Modus, Texte |
| `tools/fake-claude/` | Aktion, die das Werkzeug über HTTP aufruft |
| `docs/architecture/adr/` | neues ADR-009 (MCP im Server), Verweis in ADR-004 und ADR-007 |

**Neues Paket:** `diff` (jsdiff) für Zeilen- und Wortvergleich, mit Eintrag in `THIRD_PARTY_NOTICES.md`. Selbst schreiben lohnt nicht. **[Annahme]**

## 9. Akzeptanzkriterien

U = Unit, I = Integration mit fake-claude, E = E2E im Browser, R = echte KI (`test/real-ai`, nicht in der CI). Ausgangslage, wo nicht anders genannt: Knoten 2.2 mit Konzept „bge-m3 als Kandidat“.

**Review**
- **AC-01** (E) Bittet der Planer in Review um eine Änderung, zeigt der Chat nach der Antwort Vorher/Nachher, und das gespeicherte Ergebnis ist unverändert.
- **AC-02** (E) „Apply“ speichert genau den Vorschlag als Konzept. Ergebnisbereich und Baum zeigen ihn ohne Neuladen.
- **AC-03** (E) „Discard“ ändert das Ergebnis nicht. Der Vorschlag steht als „Discarded“ im Chat, auch nach Neustart von Ramifold.
- **AC-04** (E) „Edit first“ öffnet den Editor mit dem Vorschlag. Nach dem Speichern steht er mit dem gespeicherten Text auf „Applied“ ohne „Undo“, nach dem Verwerfen ist er weiter offen.
- **AC-05** (E) Ohne bisheriges Ergebnis zeigt der Vorschlag nur hinzugefügte Zeilen, und „Apply“ legt das erste Konzept an.

**Auto**
- **AC-06** (E) In Auto ist die Änderung nach der Antwort ohne weiteren Klick als Konzept gespeichert, und der Chat zeigt Vorher/Nachher und „Undo“.
- **AC-07** (E) „Undo“ stellt Text und Status wieder her. Gab es vorher kein Ergebnis, hat der Knoten wieder keines.
- **AC-08** (I) Nach einer weiteren Speicherung gibt es kein „Undo“ mehr, und der Server lehnt es ab.
- **AC-09** (E) Bei einer offenen Bearbeitung im eigenen oder einem anderen Fenster oder einem KI-Entwurf speichert Auto nicht. Der Vorschlag ist offen, der ungespeicherte Text unverändert.
- **AC-10** (E) Ohne gespeicherte Auswahl gilt Review. Nach Neuladen gilt die letzte Auswahl.

**Festgelegter Plan**
- **AC-11** (E) In beiden Modi erscheint zuerst die Rückfrage, und der Plan ist bis dahin unverändert festgelegt.
- **AC-12** (E) „No, keep it“ lässt Text und Status unverändert und verwirft den Vorschlag.
- **AC-13** (E) „Yes, change it“ speichert in Auto sofort als Konzept. In Review zeigt es Vorher/Nachher, und erst „Apply“ speichert als Konzept.
- **AC-14** (E) „Undo“ danach stellt den Text als „Fixed plan“ wieder her.
- **AC-15** (I) `apply` ohne Bestätigung wird bei festgelegtem Plan abgelehnt, auch wenn er erst nach dem Vorschlag festgelegt wurde.

**Schutz vor falschen Änderungen**
- **AC-16** (I) Wird das Ergebnis nach dem Vorschlag anders gespeichert, ist dieser veraltet, und `apply` wird abgelehnt.
- **AC-17** (I) Nach „Stop“, Fehler oder nicht gespeicherter Antwort gibt es keinen Vorschlag und keine neue Version, auch wenn das Werkzeug schon aufgerufen war.
- **AC-18** (U) Fehlender, mehrfacher oder leerer `oldText`, leeres und unverändertes Ergebnis sowie `edits` zusammen mit `content` werden mit Grund abgelehnt.
- **AC-19** (I) Nach einem neuen Vorschlag ist der ältere offene ersetzt und nicht mehr anwendbar.
- **AC-20** (I) Scheitert das Speichern in Auto, bleibt das alte Ergebnis, der Vorschlag ist offen, und MSG-002 erscheint.
- **AC-21** (I) Ein Absturz zwischen zwei Schreibvorgängen hinterlässt nie eine gespeicherte Änderung, die als offen gilt.

- **AC-36** (I) Speichert der Planer während der Antwort, wird ein Aufruf auf dem alten Stand abgelehnt, auch mit `content`. Der neue Text bleibt erhalten.
- **AC-37** (I) Ergebnisse mit `&`, `"`, `<`, `>` und `@` lassen sich ändern, und das gespeicherte Ergebnis enthält keine Ersatzzeichen wie `&#64;`.
- **AC-38** (I) Ist der Vorschlag nicht mehr offen, speichert „Edit first“ den Text des Planers trotzdem.
- **AC-39** (I) Ein zweiter Vorschlag enthält die Änderung des offenen ersten, und Vorher/Nachher vergleicht mit dem gespeicherten Ergebnis.
- **AC-40** (I) Nach „Undo“ erscheint der Hinweis auf neu festgelegte Kinder wieder wie vor der Änderung.

**Schnittstelle**
- **AC-22** (I) Ohne Schlüssel, mit falschem oder abgelaufenem Schlüssel, mit `Origin` oder fremdem `Host` wird die MCP-Anfrage abgelehnt und ändert nichts.
- **AC-23** (I) Der Schlüssel steht nicht in Startparametern, Logs oder Fehlerberichten. Seine Datei ist nach der Anfrage gelöscht.
- **AC-24** (I) Außer `propose_result_change` bekommt die KI genau die heutigen Werkzeuge.
- **AC-25** (I) Aufrufe bei „Suggest sub-items“ und „Summarize with AI“ werden abgelehnt und ändern nichts.

**Sitzung**
- **AC-26** (I) Nach einer übernommenen Änderung läuft die Sitzung weiter (gleiche ID, gleicher Systemtext). Das neue Ergebnis geht genau einmal mit, danach erst wieder nach einer Änderung.
- **AC-27** (I) Nach Abbruch, Verdichtung und bei neuer Sitzung geht das aktuelle Ergebnis erneut mit.
- **AC-28** (I) Nach Verwerfen oder „Undo“ enthält die nächste Nachricht `<last-result-change>` mit dem passenden Wert, nach „Apply“ nicht.
- **AC-29** (I) Alte Chats, Sitzungseinträge und Ergebnisse ohne die neuen Felder laden unverändert.

**Bedienung**
- **AC-30** (E) Hinzugefügt und Entfernt sind ohne Farbe erkennbar. Alle Aktionen gehen per Tastatur, axe meldet keine Verstöße.
- **AC-31** (E) Bei nur lesbarem Plan oder beendetem Ramifold sind alle Aktionen deaktiviert.

**Echte KI** (jeder Ablauf muss dreimal bestehen; sonst Regeln schärfen und erneut dreimal prüfen)
- **AC-32** (R) Auf „Ergänze im Konzept die Kosten“ entsteht ein Vorschlag, der nur ergänzt. Alle übrigen Zeilen bleiben gleich.
- **AC-33** (R) „Was spricht für bge-m3?“ und „Sollten wir die Kosten ergänzen?“ führen zu keinem Vorschlag.
- **AC-34** (R) Nach einem verworfenen Vorschlag enthält der nächste zu einem anderen Thema den verworfenen Inhalt nicht.
- **AC-35** (R) Nach einer eigenen Änderung des Planers am Ergebnis baut der nächste Vorschlag auf dem neuen Stand auf.
- **AC-41** (R) Auf „nimm 50 € statt 40 €“ zu einem offenen Vorschlag enthält der neue den Kostenabschnitt mit 50 €.

## 10. Zuerst prüfen

1. **Älteste unterstützte Version 2.1.248:** Funktioniert `--mcp-config` mit HTTP und Schlüssel zusammen mit `--restricted`? Wenn nicht, steigt die Mindestversion auf die älteste, mit der es geht.
2. **Cache der Abzweigung:** Bleibt er bei „Suggest sub-items“ und „Summarize with AI“ mit gleicher Werkzeugliste erhalten?

## 11. Vorschlag für den Zuschnitt in Storys

1. Eigenes Ergebnis in der Nachricht (Abschnitt 6, ohne `<last-result-change>`)
2. Vorschlag mit Vorher/Nachher in Review, einschließlich MCP und Rückfrage beim festgelegten Plan
3. Auto und „Undo“

## 12. Risiken

- **Keine Garantie bei der KI:** Sie kann das Werkzeug ungefragt aufrufen oder zu viel ändern. In Review fällt das vor dem Speichern auf, in Auto erst danach.
- **Manipulierte Webseiten** können die KI zu einer Änderung verleiten. Betroffen sein kann nur das Ergebnis des eigenen Knotens, sichtbar im Chat und mit „Undo“.
- **Tokens:** Nach jeder Änderung geht das ganze Ergebnis einmal mit und bleibt bis zur Verdichtung in der Sitzung. Bei sehr langen Ergebnissen und vielen Änderungen summiert sich das.
- **Dateigröße:** Jeder Vorschlag speichert den ganzen neuen Text in der Chatdatei.
- **Auto speichert ohne vorherige Prüfung.** Das ist vom Owner so gewollt **[Owner]** und steht seit dem 01.01.2027 auch im Epic #526.
