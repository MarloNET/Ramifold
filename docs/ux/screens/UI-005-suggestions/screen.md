# UI-005 – Unterpunkt-Vorschläge prüfen (Dialog „Suggested sub-items“)

- Zweck: Von der KI vorgeschlagene Unterpunkte prüfen, ändern, übernehmen oder verwerfen.
- Flows: FLOW-004
- Anforderungen: REQ-037, REQ-038, REQ-039, REQ-040, REQ-005 (Regeln), REQ-069; AC-REQ-037-* bis AC-REQ-040-*
- Rollen: Planer. Nur der Planer macht Vorschläge zu Knoten (LP-03).
- Gerät(e): Desktop ab 1280 px; darunter Dialog füllt die Breite
- Stand: **Design 0.5 (Änderung MAR-2096), freigegeben mit Gate „Wie“ MAR-2115** (PR #328, Merge-Commit `4e25a26`); löst v0.4.8 ab. UI-005 ist ein **Dialog der Größe M (640 px)** über UI-003 und liegt nicht mehr als Panel im Chat.
- Artefakte: `../../redesign/UI-005-suggestions-dialog.png` (Quelle `.html`, Viewport 1440 px, Look „Werkbank“)

## Screen-Konzept
- Hauptaufgabe: KI-Vorschläge für Unterpunkte prüfen, anpassen und gezielt übernehmen.
- Nutzung: gelegentlich, wenige Vorschläge, Tastatur; der Chat dahinter bleibt stabil.
- Primär: Liste der Vorschläge mit Häkchen; Aktion „Add selected (n)“ ganz rechts.
- Sekundär: Checkbox „Select all“, „Close“, „Discard“ je Vorschlag, „Discard all“.
- Bei Bedarf: Fehlertexte unter dem Titel, Rückfrage bei „Discard all“ mit geänderten Vorschlägen.
- Muster: Dialog M mit Auswahlliste (Zeile = Häkchen, Titel und Auftrag direkt bearbeitbar), Fußleiste rechts mit primär ganz rechts.
- Akzent: keiner.

## Aufbau
Kopf: Titel „Suggested sub-items for <Nr> <Titel>“, Schließen-Kreuz. Hinweiszeile: „<n> suggestions from the AI. Nothing is added to the plan until you add it. Suggestions you do not add stay open.“ Liste: je Vorschlag eine Zeile mit Häkchen („Select suggestion <n>“), Feld „Title“, Feld „Objective“ und Icon-Button „Discard“ (`file-x`, zugänglicher Name und Tooltip „Discard“). Fußleiste: links die Checkbox „Select all“ mit Zähler „<k> of <n> selected“ (Zustand gemischt, wenn nur ein Teil markiert ist; Klick markiert alle bzw. entfernt alle Häkchen) und „Discard all“, rechts „Close“ und **„Add selected (n)“** (primär). Beim Öffnen sind **alle Vorschläge markiert**.

## Angezeigte Daten
| Element | Inhalt | Quelle | Hinweise |
|---|---|---|---|
| Kopf | „Suggested sub-items for <Nr> <Titel>“ | Knoten | – |
| Hinweiszeile | siehe Aufbau; n aktualisiert sich | Vorschlagsliste der Instanz | zeigt Vorschläge in jedem Fenster der Instanz (REQ-071) |
| Vorschlag | Häkchen, Feld „Title (required)“, Feld „Objective“ (vorbelegt mit KI-Vorschlag), „Discard“ | Vorschlag | Reihenfolge der KI |

## Eingaben und Validierung
| Feld | Typ | Pflicht | Regel | Fehlermeldung (Wortlaut) |
|---|---|---|---|---|
| Title (je Karte) | einzeiliger Text | ja | nach Trim 1–200 Zeichen | „A title is required.“ / „The title can be at most 200 characters.“ |
| Objective (je Karte) | mehrzeiliger Text | nein | keine Begrenzung | – |

Änderungen an Karten bleiben Eingaben dieses Fensters, bis die Karte übernommen oder verworfen wird. **„Suggest sub-items“ (UI-003) bei bereits offenen Vorschlägen ersetzt alle offenen Vorschläge sofort, auch geänderte Karten, ohne Rückfrage und ohne Dialog (KL-05, REQ-037).**

## Aktionen
| Aktion | Auslöser | Voraussetzung / Rolle | Ergebnis bei Erfolg | Ergebnis bei Fehler | Navigation danach |
|---|---|---|---|---|---|
| Add selected (n) | Primärbutton ganz rechts (Tastatur: Strg/Cmd+Enter; Enter im Feld „Title“ macht keinen Zeilenwechsel und löst nichts aus) | n ≥ 1 markiert, alle markierten Titel gültig | Die markierten Knoten werden **in Reihenfolge der Vorschläge** als letzte Kinder angelegt (Status „No result yet“, leerer Chat; REQ-038/-039); sie verschwinden aus der Liste; **nicht markierte bleiben offen**; Statusmeldung „Added <n> sub-items“; sind keine mehr offen, schließt der Dialog (Toast „No suggestions left“) | mindestens ein markierter Titel ungültig: nichts wird angelegt, Fokus auf das erste ungültige Feld, Meldung „Fix the titles marked above to add the selection.“; Speichern scheitert: MSG-002; von außen geändert: MSG-005; n = 0: Button `aria-disabled` | bleibt; nach dem letzten Vorschlag UI-003 |
| Select all | Checkbox „Select all“ mit Zähler („<k> of <n> selected“), Zustand gemischt (`aria-checked="mixed"`) | – | alle Häkchen gesetzt bzw. entfernt (entspricht „Accept all“ nach REQ-040 mit anschließendem „Add selected“) | – | – |
| Discard (je Vorschlag) | Icon-Button (Symbol `file-x`, zugänglicher Name und Tooltip „Discard“) | – | Vorschlag entfernt, ohne Rückfrage; Fokus auf den nächsten Vorschlag | – | – |
| Discard all | Textbutton (`btn text`, roter Text, ohne Symbol), in der Fußleiste **direkt nach „Select all“** (links; „Close“ und „Add selected (n)“ stehen rechts) | – | alle Vorschläge entfernt; Rückfrage (Größe S: „Discard all suggestions? / Keep / Discard all“) **nur wenn Vorschläge geändert wurden**; danach Dialog schließt | – | UI-003 |
| Close | Button, Schließen-Kreuz, Esc | – | Dialog schließt, **alle offenen Vorschläge bleiben erhalten** (REQ-037, #125); in UI-003 steht „Show suggestions (n)“ neben „Suggest sub-items“; auch beim Knotenwechsel bleiben sie erhalten | – | UI-003 |

Änderungen an Titel und Objective bleiben Eingaben dieses Fensters, bis der Vorschlag übernommen oder verworfen wird. **„Suggest sub-items“ (UI-003) bei bereits offenen Vorschlägen ersetzt alle offenen Vorschläge sofort, auch geänderte, ohne Rückfrage (KL-05, REQ-037).**

## Öffnen von UI-005 (seit MAR-2214)
**Öffnungsregel (Owner-Entscheidung Option B, MAR-2214, Inbox #464):** Kommen die Vorschläge in dem Fenster an, das „Suggest sub-items“ ausgelöst hat, und das Fenster zeigt noch den Knoten der Anfrage, öffnet UI-005 **sofort**, wenn weder UI-004 noch ein Unterdialog von UI-004 (UI-009, UI-010, Rückfrage „Discard draft“) offen ist. Ist UI-004 offen, **wartet** UI-005: es öffnet erst, wenn UI-004 **und alle seine Unterdialoge** geschlossen sind (Save as concept, Save as fixed plan, Close, Discard draft mit Bestätigung, Esc; Esc in einem Unterdialog schließt nur diesen). Beim Öffnen enthält UI-005 die dann offenen Vorschläge. Fokus beim automatischen Öffnen: auf den Dialogtitel (wie beim Öffnen per „Show suggestions (n)“). „Show suggestions (n)“ in UI-003 steht schon mit dem Eintreffen (n ≥ 1) neben „Suggest sub-items“; sonst kein neuer Hinweis, keine neuen Texte, keine Ansage. **Sonderfälle:** (a) Beim Schließen von UI-004 sind keine Vorschläge mehr offen (in einem anderen Fenster verworfen oder übernommen): UI-005 öffnet nicht, „Show suggestions (n)“ ist weg. Der Fokus geht dann dorthin, wohin er beim Schließen von UI-004 ohnehin ginge: auf den Auslöser von UI-004, wie in `UI-004/screen.md` beschrieben (UI-004 ändert sich dadurch nicht). (b) Ersetzt eine neue Anfrage die Vorschläge (KL-05), während UI-005 wartet, gibt es weiter nur **ein** wartendes Öffnen; es zeigt die neueste Liste. (c) Knotenwechsel: das Öffnen gilt nur, solange das Fenster den Knoten der Vorschläge zeigt; sonst öffnet UI-005 nicht von selbst, „Show suggestions (n)“ steht beim Rückkehren zum Knoten da. Das gilt auch, wenn UI-004 für einen anderen Knoten offen war. (d) `server-down`, `read-only`: UI-005 öffnet nach dem Schließen wie sonst, Aktionen wie im Abschnitt „Ergänzung“ deaktiviert. (e) Neuladen des Fensters verwirft das wartende Öffnen; die Vorschläge bleiben, „Show suggestions (n)“ ist da. (f) Andere Fenster der Instanz öffnen UI-005 nicht von selbst; sie zeigen „Show suggestions (n)“ (REQ-071). (g) Nach „Close“ in UI-005 gilt wie bisher: Vorschläge bleiben, Fokus auf „Show suggestions (n)“.

## Zustände
| Zustand | Darstellung | Artefakt | Text / Microcopy |
|---|---|---|---|
| default | Liste mit Karten | `../../redesign/UI-005-suggestions-dialog.png` | siehe oben |
| loading | Nach „Suggest sub-items“: in der Chat-Spalte Status „AI request running in <Nr> <Titel>“ + „Stop“ (Should); der Dialog öffnet erst, wenn Vorschläge da sind, und bei offenem UI-004 erst nach dessen Schließen (siehe „Öffnen von UI-005“) | nur Text | – |
| empty | Alle Vorschläge übernommen/verworfen: Dialog schließt, UI-003 dahinter | – | Toast „No suggestions left“ |
| error | Keine verwertbare Liste: Warnbanner MSG-009 (`triangle-alert`); Fehler: Fehlerbanner MSG-015 (in der Chat-Spalte, nicht im Dialog) (`circle-x`) („The AI request failed. Cause: <cause>. The plan is unchanged. Try again.“; bei Ursache `not_authenticated` statt „Try again.“ der Schritt zur Anmeldung, Wortlaut siehe MSG-015; kein „Send again“), nach „Stop“ kein Banner; Claude Code: MSG-001 (`circle-x`); läuft anderswo: MSG-003 (`triangle-alert`) | nur Text | siehe Meldungen |
| validation | Fehlertext unter Titel mit Symbol `circle-x` | Muster UI-006 | siehe oben |
| permission / disabled | „Add selected“ bleibt aktiv; während Speichern „Adding…“ und Buttons deaktiviert | nur Text | – |
| success | Statusmeldung „Added …“ | nur Text | – |

## Responsive und Barrierefreiheit
- Beim automatischen Öffnen nach UI-004 liegt UI-005 über UI-003 (UI-004 ist bereits zu); der Hintergrund wird erst mit UI-005 `inert`. Dialog: `role=dialog`, `aria-modal`, Fokusfalle, Esc = „Close“, Hintergrund `inert`, Titel per `aria-labelledby`. Fokus beim Öffnen: auf den Dialogtitel (Hinweisdialog-Schema), nicht auf „Add selected“; beim Schließen zurück auf „Show suggestions (n)“ bzw. „Suggest sub-items“.
- Zeilen sind `role="group"` mit Beschriftung „Suggestion <n>“; Tab-Reihenfolge je Zeile: Häkchen → Title → Objective → Discard; dann Select all → Discard all → Close → Add selected (n). Unter 1024 px füllt der Dialog die Breite, Buttons der Fußleiste brechen um.

## Bekannte Abweichungen im Mockup
- Das Mockup zeigt „Cancel“; festgelegt ist **„Close“** (behält die Vorschläge), „Discard all“ ist ergänzt; der Icon-Button „Discard“ je Vorschlag (REQ-039) ist im Mockup noch **nicht gezeichnet**, aber hier festgelegt.
- Nicht gezeichnet: ungültiger Titel, Rückfrage „Discard all“. Beispieltexte fiktiv.

## Annahmen und offene Fragen
- **Korrektur gegenüber dem Chat-Stand:** Nicht markierte Vorschläge werden bei „Add selected“ **nicht** verworfen, sondern bleiben offen (sonst wäre „Close“ widersprüchlich zu REQ-037/#125). Einzelverwerfen und „Discard all“ sind eigene Aktionen.
- Strg/Cmd+Enter für „Add selected“ ist eine Entscheidung des Designs.
- „Add selected“ blockiert bei ungültigem markiertem Titel (Auslegung; REQ-038: Übernahme dieses Vorschlags nicht zulässig).

## Ergänzung
Zustand „read-only“ (MSG-005): Vorschläge lesbar, „Add selected“, „Discard“, „Discard all“ deaktiviert; „Close“ aktiv; „server-down“ (MSG-013): Eingaben bleiben, Aktionen deaktiviert. Siehe UI-003.
