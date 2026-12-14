# UI-004 – Ergebnis lesen und bearbeiten (Result dialog)

- Zweck: Das Ergebnis eines Knotens groß lesen und als Markdown bearbeiten (KI-Entwurf, gespeicherter Text, Übernahme aus dem Chat oder leer) und als „Concept“ oder „Fixed plan“ speichern oder verwerfen.
- Flows: FLOW-005
- Anforderungen: REQ-041, REQ-042, REQ-043, REQ-044, REQ-045 (Version entsteht beim Speichern), REQ-073, REQ-071, REQ-003, REQ-048, REQ-062, REQ-075 (v0.5); AC-REQ-003-03, AC-REQ-041-*, AC-REQ-042-*, AC-REQ-043-*, AC-REQ-073-* (auch -08 bis -11), AC-REQ-075-01 bis -11, AC-REQ-071-09, AC-REQ-042-*
- Rollen: Planer. Nur der Planer setzt „Fixed plan“ (REQ-043); die KI liefert nur Entwürfe.
- Gerät(e): Desktop ab 1280 px; darunter Vollbild (siehe Responsive)
- Stand: **Entwurf zur Änderung MAR-2096**, Freigabe ausstehend; bis dahin gilt v0.4.8. **UI-004 ist kein eigener Screen (Seite) mehr, sondern ein großer Dialog über UI-003** (Größe L, 1240 px, bei kleinen Fenstern 92 % der Breite, 90 % der Höhe); Baum und Chat bleiben dahinter abgedunkelt stehen.
- Artefakte: `../../redesign/UI-004-result-dialog-read.png`, `../../redesign/UI-004-result-dialog-edit.png`, `../../redesign/UI-004-discard-draft-confirm.png` (Quellen `.html`, Viewport 1440 px, Look „Werkbank“)

## Screen-Konzept
- Hauptaufgabe: Ein langes Ergebnis lesen oder als Markdown überarbeiten, ohne den Plan zu verlassen.
- Nutzung: mehrere Minuten am Stück, Tastatur; Quelltext und Vorschau gleichzeitig.
- Primär: im Lesen-Modus der Ergebnistext (Lesebreite 860 px), im Bearbeiten-Modus Editor und Live-Vorschau in voller Dialoghöhe; Aktion „Save as fixed plan“ ganz rechts.
- Sekundär: „Save as concept“, „Summarize with AI“ (links in der Fußleiste), „Close“, Marke „Unsaved changes“.
- Bei Bedarf: „Discard draft“ (Textbutton mit Rückfrage), Fehlerbanner, Rückfluss-Hinweis, UI-009/-010.
- Muster: großer Dialog (L) mit zwei Modi, Zweispalter Quelltext/Vorschau, Fußleiste mit Aktionen rechts (primär ganz rechts).
- Akzent: keiner; Status nach `DESIGN.md` (Grün nur „Fixed plan“).

## Aufbau
Dialogkopf: „Result“ (Lesen) bzw. „Edit result“ (Bearbeiten), Knoten „<Nr> <Titel>“, Statuspille (bei Bearbeiten-Modus der **gespeicherte** Status, daneben die Marke „Unsaved changes“ bzw. „AI draft, not saved yet“ bzw. „New result, not saved yet“), Schließen-Kreuz. Inhalt: **Lesen:** Rückfluss-Hinweis (REQ-046, falls zutreffend), Metazeile, Ergebnistext zentriert in 860 px. **Bearbeiten:** links Feld „Result (Markdown)“, rechts „Preview“, beide in voller Höhe, jeder Teil scrollt für sich. Fußleiste: links „Summarize with AI“ (und im Bearbeiten-Modus „Discard draft“), rechts die Buttons, **primär ganz rechts**.

## Angezeigte Daten
| Element | Inhalt | Quelle | Hinweise |
|---|---|---|---|
| Kopf | „Result“/„Edit result“, „<Nr> <Titel>“, Statuspille | Knoten, Ergebnisstatus | der Knotentitel steht hier als Kontext, weil der Dialog den Rest abdunkelt |
| Marke der Bearbeitung | Symbol `file-pen` + Text „AI draft, not saved yet“ (KI-Entwurf), „Unsaved changes“ (Ergebnisbearbeitung, auch aus „Use in result“), „New result, not saved yet“ (leerer Start) | REQ-073 | `role=status`; bei Übernahme aus dem Chat zusätzlich Metazeile „Started from the message of <Uhrzeit>“ (<Uhrzeit> = **die zuletzt übernommene Nachricht**, auch bei mehrfachem Anhängen vor dem Speichern oder Anhängen an eine bestehende Ergebnisbearbeitung; K-04) **nur, solange das Fenster mit dieser Ergebnisbearbeitung geöffnet ist** (A-16); sie wird nicht gespeichert (nicht im Ergebnis, nicht in Versionen); nach dem Speichern und in einem neu geladenen Fenster gibt es sie nicht |
| Feld „Result (Markdown)“ | Markdown-Quelltext, Monospace | Ergebnisentwurf | wächst mit der Dialoghöhe, scrollt intern |
| „Preview“ | gerenderte Markdown-Darstellung des Feldinhalts | – | aktualisiert beim Tippen (verzögert ≤ 300 ms), kein Skript wird ausgeführt (REQ-060). Bilder werden **nicht geladen** (REQ-061): Text-Link mit Bildsymbol, Tooltip „Images are not loaded. Opens in a new tab.“; Darstellung wie das gespeicherte Ergebnis in UI-003 |
| Lesen-Modus | gespeicherter Ergebnistext wie in UI-003, Metazeile „Saved <Uhrzeit>“ | aktuelle Version | besteht eine Ergebnisbearbeitung, zeigt der Lesen-Modus weiter den **gespeicherten** Text und oben das Info-Banner „You have unsaved changes to this result.“ mit „Continue editing“ |
| Rückfluss-Hinweis | wie in UI-003 | REQ-046 | im Lesen-Modus sichtbar |

## Eingaben und Validierung
| Feld | Typ | Pflicht | Regel | Fehlermeldung (Wortlaut) |
|---|---|---|---|---|
| Result (Markdown) | mehrzeiliger Text | ja | nicht leer nach Entfernen von Leerzeichen; Enter = Zeilenumbruch (Editor) | „The result cannot be empty.“ |

Status wird nicht als Eingabe gewählt, sondern durch den gewählten Speichern-Button.

## Aktionen
| Aktion | Auslöser | Voraussetzung / Rolle | Ergebnis bei Erfolg | Ergebnis bei Fehler | Navigation danach |
|---|---|---|---|---|---|
| Open (Lesen) | „Open result in large view“ in UI-003 | – | Dialog im **Lesen-Modus**; Fokus auf den Schließen-Button | – | UI-004 |
| Open (Bearbeiten) | „Edit result“, „Continue editing“, „Review AI draft“, „Use in result“ | Ergebnis nicht in anderem Fenster in Bearbeitung | Dialog im **Bearbeiten-Modus**, Fokus im Feld „Result (Markdown)“ | – | UI-004 |
| Edit | Button „Edit“ (primär) in der Fußleiste des Lesen-Modus | wie „Open (Bearbeiten)“ | wechselt im selben Dialog in den Bearbeiten-Modus mit dem gespeicherten Text bzw. der Ergebnisbearbeitung | – | UI-004 |
| Save as concept | Sekundärbutton, Strg/Cmd+S | Planer, Text nicht leer | Neue Version mit Status „Concept“; Rückfluss-Hinweis dieses Knotens verschwindet; Toast „Saved as concept“; Ergebnisbearbeitung (und KI-Entwurf) erledigt; Dialog schließt | leer: Validierung; Speichern scheitert: MSG-002 (Ursachen beim Speichern, KL-01), Text bleibt bearbeitbar; von außen geändert: MSG-005; Knoten gelöscht: MSG-004 (Text bleibt zum Kopieren) | UI-003 |
| Save as fixed plan | Primärbutton ganz rechts | wie oben | wie oben mit Status „Fixed plan“; Rückfluss-Hinweis entsteht beim Elternknoten (falls dieser ein gespeichertes Ergebnis hat); Toast „Saved as fixed plan“; kein Bestätigungsdialog (A-UX-02) | wie oben | UI-003 |
| Summarize with AI | Sekundärbutton mit Symbol `sparkles` links in der Fußleiste des Dialogs (Bearbeiten- und Lesen-Modus) (Text sichtbar, zugänglicher Name „Summarize with AI“) | Planer; KI-Anfrage zulässig (REQ-069, REQ-004, REQ-030); **UI-010 nur, wenn etwas Ungespeichertes ersetzt würde** (AC-REQ-073-03/-04): bei KI-Entwurf („AI draft, not saved yet“, auch unverändert) und bei Ergebnisbearbeitung, deren Text vom gespeicherten Ergebnis abweicht („Unsaved changes“), sowie bei neuem Ergebnis mit eingegebenem Text. **Ohne UI-010** startet die Anfrage direkt, wenn nichts Ungespeichertes vorliegt: Zustand `empty` (Feld leer oder nur Leerzeichen, „New result, not saved yet“) und „Edit result“ mit noch unverändertem gespeichertem Text, **sofern für den Knoten kein KI-Entwurf besteht** (ein KI-Entwurf des Knotens verlangt UI-010 auch dann, wenn der Editor den gespeicherten Text zeigt; der Entwurf zählt als zu ersetzender Inhalt). Ist der Datenabfluss-Hinweis noch unbestätigt, steht davor UI-009 (wie bei „Send“) | Nach „Summarize and replace“ (bzw. direkt, wenn kein UI-010 nötig war): Anfrage läuft, **Dialog bleibt offen** im Zustand `disabled` (Editor nur lesbar): der Text bleibt unverändert sichtbar, nur lesbar (AC-REQ-073-06); bei Eingang des neuen KI-Entwurfs ersetzt dieser den Text, Hinweis „AI draft, not saved yet“, Fokus ins Feld „Result (Markdown)“. Bei „Keep my draft“/ESC: nichts geschieht, Fokus zurück auf „Summarize with AI“ | Anfrage läuft anderswo: MSG-003; Claude Code nicht nutzbar: MSG-001; Ramifold beendet: MSG-013; von außen geändert: MSG-005 (Button deaktiviert); Zusammenfassung scheitert: MSG-016, Text unverändert und wieder bearbeitbar (AC-REQ-073-06); nach „Stop“ (Should) kein Banner, Text wieder bearbeitbar (AC-REQ-073-07) | UI-010 (falls nötig), dann UI-004 |
| Close | Button „Close“, Schließen-Kreuz, Esc | – | Dialog schließt. **Eine Ergebnisbearbeitung wird dabei nie stillschweigend verworfen (REQ-073):** sie bleibt in diesem Fenster erhalten, die Baumzeile zeigt „Draft“, UI-003 zeigt „You have unsaved changes to this result.“ Ohne Änderungen entsteht keine Ergebnisbearbeitung; **Ausnahme:** eine Ergebnisbearbeitung aus „Use in result“ gilt schon vor der ersten Eingabe als Ergebnisbearbeitung (ihr Text weicht vom gespeicherten Ergebnis ab) und bleibt beim Schließen erhalten. Fokus kehrt zum Auslöser zurück | – | UI-003 |
| Discard draft | Textbutton (rot, mit Text) links in der Fußleiste des Bearbeiten-Modus | Ergebnisbearbeitung oder KI-Entwurf vorhanden | **Rückfrage, sobald der Text vom gespeicherten Ergebnis abweicht** (REQ-073 Regel 4), **auch bei einem unbearbeiteten KI-Entwurf** (sein Text weicht vom gespeicherten Ergebnis ab); bei Ergebnisstatus „No result yet“: sobald der Text nicht leer ist. Weicht der Text nicht ab, wird ohne Rückfrage verworfen. Rückfrage (Größe S, Bild `../../redesign/UI-004-discard-draft-confirm.png`) „Discard the draft? / Keep editing / Discard draft“ (derselbe Wortlaut in UI-003). Danach Ergebnisbearbeitung verworfen (bei KI-Entwurf: Entwurf in der Instanz gelöscht, in allen Fenstern nicht mehr verfügbar, AC-REQ-071-09); „Keep editing“ ändert nichts (AC-REQ-073-08); gespeichertes Ergebnis und Versionen bleiben unverändert (AC-REQ-073-09); Dialog schließt. **Verwerfen nur auf ausdrücklichen Wunsch** (diese Aktion oder bestätigte Übernahme aus dem Chat); **Verlassen** (Chat, anderer Knoten, im selben Fenster) verwirft nie, Schließen des Fensters und Beenden von Ramifold sind kein Verlassen | – | UI-003 |

**Erneut öffnen (ändert 0.4.7):** Ein Klick auf einen Knoten mit „Draft“ öffnet **UI-003** (nicht mehr UI-004); die Ergebnis-Spalte bietet „Continue editing“. Damit bleiben Knotenaktionen und Chat immer erreichbar (A-UX-03 entfällt). Ergebnisbearbeitung in einem anderen Fenster: UI-003 mit gesperrter Aktion (Zustand `permission`; „Open result in large view“ bleibt zum Lesen erreichbar). Ist die Zusammenfassung in der Zwischenzeit eingegangen, ersetzt der KI-Entwurf die Ergebnisbearbeitung nur nach UI-010; sonst zeigt UI-003 den Hinweis auf den KI-Entwurf.

Neuladen/Schließen des Browser-Fensters: Browser-Rückfrage, Text geht sonst verloren.

## Zustände
| Zustand | Darstellung | Artefakt | Text / Microcopy |
|---|---|---|---|
| default (Lesen) | Dialog L mit Lesetext, Fußleiste „Edit“, „Summarize with AI“, „Close“ | ../../redesign/UI-004-result-dialog-read.png | siehe oben |
| default (Bearbeiten) | Zweispaltig: Quelltext links, Vorschau rechts; Fußleiste mit Aktionen | ../../redesign/UI-004-result-dialog-edit.png | siehe oben |
| loading | Speichern läuft: Buttons deaktiviert, Primärbutton „Saving…“ | nur Text | „Saving…“ |
| empty | Leerer Start („Edit result“ bei „No result yet“): Feld leer, Vorschau-Text „Nothing to preview.“, Lesen-Modus: „No result yet.“ mit Button „Edit“. „Summarize with AI“ startet hier ohne UI-010 | nur Text | „New result, not saved yet“ |
| error | Banner oben im Dialog mit Symbol `circle-x`: MSG-002 / MSG-004 / MSG-005 / MSG-016; Text bleibt | nur Text | siehe Meldungen |
| read-only | Vorhaben von außen geändert (REQ-074): Editor nur lesbar, markierbar, „Edit“, „Save as …“, „Discard draft“ und „Summarize with AI“ deaktiviert, Banner MSG-005 im Dialog; „Close“ aktiv | nur Text | MSG-005 |
| server-down | Banner MSG-013 (`circle-x`), Speichern deaktiviert, Text bleibt stehen | nur Text | MSG-013 |
| validation | Fehlertext unter dem Feld mit Symbol `circle-x`, Fokus ins Feld | Muster UI-006 | „The result cannot be empty.“ |
| permission | Ergebnis in anderem Fenster in Bearbeitung: nur der **Lesen-Modus** ist erreichbar, „Edit“ deaktiviert mit sichtbarem Text „being edited in another window“ (MSG-011) | nur Text | MSG-011 |
| permission (Entwurf verworfen) | Der KI-Entwurf wurde in einem anderen Fenster verworfen (R-11): beim Öffnen, bei „Discard draft“ oder beim Speichern erscheint Banner MSG-017 im Dialog; der Text im Feld bleibt stehen und lässt sich kopieren; „Save as …“ und „Discard draft“ sind deaktiviert; „Close“ aktiv, danach zeigt UI-003 das neu geladene gespeicherte Ergebnis (REQ-071 Regel 4) | nur Text | MSG-017 |
| disabled | Während „Summarize“ läuft ist der Editor gesperrt (der Dialog bleibt offen oder kann mit „Close“ geschlossen werden; die Anfrage läuft weiter): Feld nur lesbar (`aria-readonly`, Text markierbar, Vorschau läuft mit), „Save as concept“, „Save as fixed plan“, „Discard draft“ und „Summarize with AI“ `aria-disabled` (bleiben fokussierbar; „Summarize with AI“ erklärt per MSG-003). Die Marke wird durch das Info-Banner (`role=status`, Symbol `loader-circle`) ersetzt: „AI request running in <Nr> <Titel>. A summary is being created. The draft stays untouched until it arrives.“ mit Button „Stop“ (Should, nur im anfragenden Fenster; dieselbe Schaltfläche und derselbe Ablauf wie im Banner des Abschnitts „Result“ von UI-003, siehe `UI-003.summarizing` und Aktion „Stop“ in `UI-003/screen.md`; Zustände `read-only` und `server-down` wie dort). Baumzeile zeigt „AI running“. Ende: **Eingang** → Feld zeigt den neuen KI-Entwurf, Hinweis „AI draft, not saved yet“, Fokus ins Feld; **Fehler** → Banner MSG-016 (`role=alert`) oben, Zustand wie vor der Anfrage (Hinweis „Unsaved changes“ bzw. „New result, not saved yet“, Feld bearbeitbar, Text unverändert), Fokus auf „Summarize with AI“; **Stop** → kein Banner, wie bei Fehler (Fokus ebenfalls auf „Summarize with AI“) | summarizing.png | siehe Spalte Darstellung |
| success | Dialog schließt, Toast | nur Text | „Saved as concept“ / „Saved as fixed plan“ |

## Responsive und Barrierefreiheit
- Ab 1024 px: Dialog L wie beschrieben. Darunter (Zoom 150 % und 200 %, REQ-062, UI-003 „Responsive“): Dialog füllt das Fenster (Vollbild; 1024–1279 px: 92 % der Breite), Editor und Vorschau stehen hinter den Tabs „Edit“ / „Preview“ (`role=tablist`), die Fußleiste bricht um, die primäre Aktion bleibt zuerst im Lesefluss der Fußleiste rechts bzw. unten.
- Dialog: `role=dialog`, `aria-modal`, Fokusfalle, Hintergrund `inert`, Titel per `aria-labelledby`. Fokus beim Öffnen: Lesen → Schließen-Button; Bearbeiten → Feld „Result (Markdown)“. Beim Schließen zurück zum Auslöser.
- Feld mit sichtbarem Label; Vorschau `aria-live="off"`, per Tab als Bereich „Preview“ erreichbar. Tab-Reihenfolge der Fußleiste (Bearbeiten): Summarize with AI → Discard draft → Close → Save as concept → Save as fixed plan. Beim Öffnen von UI-010 geht der Fokus auf „Keep my draft“ (Zusammenfassung) bzw. „Keep my changes“ (Variante „Use in result“); beim Schließen zurück auf „Summarize with AI“. Beginn und Ende der Laufanzeige meldet das Banner (`role=status`), Fehler MSG-016 `role=alert`.
- Strg/Cmd+S speichert als „Concept“ (A-UX-12; nicht im Mockup). Esc = „Close“ (behält die Ergebnisbearbeitung).

## Bekannte Abweichungen im Mockup
- Das Mockup des Bearbeiten-Modus zeigt „Close“ statt „Cancel“, „Save as fixed plan“ ausgeschrieben und „Discard draft“ links neben „Summarize with AI“ (Runde 2).
- Nicht gezeichnet (Dialogstandard L, Text legt es fest): Vollbild-Variante unter 1024 px, `empty`, `error`, `disabled` (Layout wie Bearbeiten-Modus mit Banner).
- Beispieltext fiktiv; das Bild-Link-Beispiel zeigt die Darstellung nach REQ-061 (nur Text).

## Annahmen und offene Fragen
- Die Ergebnisbearbeitung bleibt beim Schließen erhalten (Vorgabe Product Owner nach REQ-073); „Close“ ist deshalb nie „Cancel“.
- Strg/Cmd+S-Verhalten ist eine Entscheidung des Designs (A-UX-12), leicht umkehrbar.
