# Mögliche Duplikate bei Vorschlägen: Technische Spezifikation

- Story: [#529](https://github.com/MarloNET/Ramifold/issues/529), Feature [#525](https://github.com/MarloNET/Ramifold/issues/525)
- Baut auf: [Gliederung im Knoten (#527)](2026-12-30-gliederung-im-knoten-design.md)
- Stand: **Entwurf vom 31.12.2026, wartet auf Freigabe**

**[Owner]** = vom Owner entschieden (im Gespräch oder im Ticket). **[Festlegung]** = Vorschlag dieser Spezifikation, wird mit ihr freigegeben.

## 1. Ziel und Warum

Der Planer sieht bei vorgeschlagenen Unterpunkten sofort, welche es ähnlich schon gibt, und übernimmt so keine doppelten Knoten.

**Nicht im Umfang**
- Prüfung des ganzen Baums oder von Hand angelegter Knoten
- Vergleich der Vorschläge untereinander
- Neue Prüfung, wenn der Planer einen Vorschlag ändert oder sich der Plan ändert
- Link von der Markierung zum ähnlichen Knoten

**Darf nicht passieren**
- Die KI lässt einen Vorschlag weg, nur weil es einen ähnlichen Knoten gibt.
- Eine falsche oder fehlende Angabe der KI macht die Vorschläge unbrauchbar.
- Die Markierung gelangt in Titel, Objective oder Plandateien.

## 2. Lösungswege und Entscheidung

| Weg | Bewertung |
|---|---|
| **A: KI nennt den ähnlichen Knoten gleich beim Vorschlagen** | **Vom Owner gewählt.** Erkennt auch andere Formulierungen, keine zusätzliche Anfrage, kleinste Änderung. Nachteil: Die KI kann ein Duplikat übersehen. |
| B: zweite KI-Anfrage prüft die Vorschläge | Vermutlich etwas zuverlässiger, aber jedes Mal mehr Wartezeit und Tokens. Ausweg, falls A nicht reicht. |
| C: A plus Vergleich gleicher Titel | Übersieht gleiche Titel nie, markiert aber allgemeine Titel wie „Tests“ in verschiedenen Zweigen fälschlich. |

## 3. Was als ähnlich gilt

- Ein vorhandener Knoten plant **im Kern dasselbe Thema**, auch mit anderen Worten. **[Owner]** Beispiel zu „4 Betrieb und Kosten“: „Laufende Ausgaben und Hosting“ ja, „Kosten der Embeddings“ nein.
- Verglichen wird mit allen Knoten mit Nummer, in jedem Zweig und auf jeder Ebene. Der Wurzelknoten hat keine Nummer und wird nie genannt. **[Festlegung]**
- Passen mehrere, nennt die KI nur den ähnlichsten. **[Festlegung]**

## 4. Oberfläche (UI-005)

```text
[x] Title (required)
    [ Abfrage umformulieren                    ]   [Discard]
    Objective
    [ …                                        ]
------------------------------------------------------------
[ ] Title (required)
    [ Laufende Ausgaben und Hosting            ]   [Discard]
    /!\ Possible duplicate of 4 Betrieb und Kosten
    Objective
    [ …                                        ]
------------------------------------------------------------
[-] Select all  1 of 2 selected   Discard all   Close  Add selected (1)
```

- Text „Possible duplicate of <Nr> <Titel>“ mit Warnsymbol, unter dem Titelfeld. Er ist am Wortlaut erkennbar, nicht nur an der Farbe, und als Beschreibung mit dem Häkchen verbunden. **[Festlegung]**
- **Bei jedem Öffnen** sind markierte Vorschläge nicht ausgewählt, alle anderen schon. **[Owner]** Eigene Häkchen gelten wie heute, bis der Dialog schließt.
- Sind alle Vorschläge markiert, ist nichts ausgewählt und „Add selected (0)“ wie heute deaktiviert.
- „Select all“ wählt auch markierte aus. **[Festlegung]**
- Auswählen, ändern, übernehmen und verwerfen geht wie bei jedem Vorschlag. Die Markierung bleibt stehen, auch wenn der Planer den Titel ändert. **[Festlegung]**

## 5. Auftrag an die KI

Nur `suggestSubItemsTask` ändert sich, wörtlich:

```text
Suggest sub-items for the current node <Nr> <Titel>. Base them on the context and the previous conversation. Reply only with a JSON object in this form, without any other text:
{"suggestions":[{"title":"...","objective":"...","similarTo":""}]}
Suggest at least one sub-item. Each title has at most 200 characters.
Compare each sub-item with all nodes of the latest plan outline, in every branch. If an existing node plans essentially the same topic, even in other words, set similarTo to the number of that node, for example "4"; if several fit, use the most similar one. Otherwise leave similarTo empty. A node that is only related, broader, or covers the topic in part does not count. Never leave out a sub-item because a similar node exists, and never mention the similar node in title or objective.
```

`CONTEXT_RULES` bleibt unverändert. **Bestehende Chats starten deshalb nach dem Update nicht neu.**

## 6. Verarbeitung und Daten

1. **Beim Start** der Anfrage hält Ramifold fest, welche Nummer zu welchem Knoten gehört, aus demselben Stand wie die Gliederung. Ändert sich der Plan während der Anfrage, trifft die Nummer trotzdem den richtigen Knoten.
2. **`parseSuggestions`** liest `similarTo`, wenn es Text ist. Alles andere zählt als leer. JSON-Zahlen gelten nicht, weil aus `2.10` sonst `2.1` würde.
3. **Am Ende** wird die Nummer zur Knoten-ID. Ist sie leer oder unbekannt, bleibt der Vorschlag ohne Markierung.
4. **`SuggestionStore`** merkt sich je Vorschlag die ID (`similarNodeId`), nur im Speicher.
5. **Bei jeder Antwort** an die Oberfläche ermittelt der Server Nummer und Titel neu. Nach Umbenennen oder Verschieben stimmt die Markierung also beim nächsten Laden. Ist der Knoten gelöscht, entfällt sie, und der Vorschlag gilt als nicht markiert.

**Schnittstelle:** `SuggestionDto` bekommt `similarNode: { number: string, title: string } | null`. Das gilt überall, wo offene Vorschläge geliefert werden: Knotendetail und `remaining` nach Übernehmen und Verwerfen. Die Anfrage zum Übernehmen bleibt bei `suggestionId`, `title` und `objective`. Damit kann die Markierung nicht im neuen Knoten landen. Plan-, Chat- und Sitzungsdateien ändern sich nicht.

## 7. Betroffene Stellen

| Stelle | Änderung |
|---|---|
| `src/server/context/context-rules.ts` | Auftrag nach Abschnitt 5 |
| `src/server/plan/suggestion-parser.ts` | `similarTo` lesen |
| `src/server/plan/suggestion-service.ts` | Nummern beim Start festhalten, in IDs auflösen, `similarNode` für alle Antworten bilden |
| `src/server/plan/suggestion-store.ts` | `similarNodeId` |
| `src/server/plan/plan-service.ts` | Aufruf von `openSuggestions` anpassen, falls es den Plan braucht |
| `src/shared/api-schemas.ts` | `similarNode` |
| `src/web/screens/workspace/SuggestionsPanel.tsx`, `src/web/text/messages.ts`, `src/web/styles/base.css` | Markierung und Vorauswahl |
| `tools/fake-claude/scenarios.mjs` | Szenario mit ähnlichem, unbekanntem und leerem `similarTo` |
| Bestehende Tests | Auftragstext und Form der Vorschläge anpassen |

## 8. Tests

U = Unit, I = Integration mit fake-claude, E = E2E im Browser, R = echte KI (`test/real-ai`, nicht in der CI)

| Akzeptanzkriterium aus #529 | Nachweis |
|---|---|
| Ähnlicher Vorschlag ist sichtbar markiert | E; R |
| Markierung nennt Nummer und Titel | E; I: auch nach Umbenennen, Verschieben und Löschen des ähnlichen Knotens |
| Markierte sind beim Öffnen nicht ausgewählt, andere schon | E: auch nach Schließen und erneutem Öffnen |
| Markierten auswählen, ändern, übernehmen | E |
| Im neuen Knoten steht nichts von der Markierung | I: Knotendatei enthält nur die bisherigen Felder |
| Ohne ähnlichen Knoten keine Markierung | U: fehlend, leer, unbekannte Nummer, Zahl statt Text; E |

**Dazu:** Planänderung während der Anfrage (I), `remaining` nach Übernehmen und Verwerfen enthält die Markierung (I), Barrierefreiheit des Dialogs mit Markierung (E).

**Echte KI:** Der Testplan enthält „4 Betrieb und Kosten“. In einem anderen Knoten bittet der Planer im Chat um Unterpunkte, darunter laufende Ausgaben und Hosting sowie ein Thema, das es noch nicht gibt. Erwartet: Der erste Vorschlag kommt und nennt Knoten 4, der andere hat keine Markierung, und kein Titel oder Objective erwähnt den ähnlichen Knoten. Der Ablauf muss **dreimal** bestehen. Sonst wird der Auftrag geschärft und erneut dreimal geprüft; hilft das nicht, entscheidet der Owner über Weg B.

## 9. Risiken

- **Keine Garantie:** Die KI kann ein Duplikat übersehen oder zu viel markieren. Drei Läufe belegen das nur für kleine Pläne und ein Modell.
- **Gekürzte Beschreibungen:** Die KI sieht von anderen Knoten höchstens 500 Zeichen Beschreibung und keine Ergebnisse. Überschneidungen, die nur dort stehen, erkennt sie nicht.
