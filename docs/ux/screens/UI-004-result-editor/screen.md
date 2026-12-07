# UI-004 – Ergebnis bearbeiten (Result editor)

- Zweck: Ein Ergebnis (KI-Entwurf, gespeicherter Text oder leer) als Markdown bearbeiten und als „Concept“ oder „Fixed plan“ speichern oder verwerfen.
- Flows: FLOW-005
- Anforderungen: REQ-041, REQ-042, REQ-043, REQ-044, REQ-045 (Version entsteht beim Speichern), REQ-073, REQ-071, REQ-003, REQ-048; AC-REQ-003-03, AC-REQ-041-*, AC-REQ-042-*, AC-REQ-043-*, AC-REQ-073-*
- Rollen: Planer. Nur der Planer setzt „Fixed plan“ (REQ-043); die KI liefert nur Entwürfe.
- Gerät(e): Desktop ab 1280 px
- Artefakte: default.png, summarizing.png (Viewport 1366 px, gerendert 2026-11-24 bzw. 2026-12-02 für `summarizing.png` und die geänderte `default.png`; Stand: aktuell; Quellen `<Zustand>.html`)

## Screen-Konzept
- Hauptaufgabe: Ein Ergebnis als Markdown überarbeiten und als „Concept“ oder „Fixed plan“ speichern.
- Nutzung: mehrere Minuten am Stück, Tastatur; Quelltext und Vorschau gleichzeitig.
- Primär: Feld „Result (Markdown)“ mit Vorschau; Aktion „Save as fixed plan“.
- Sekundär: „Save as concept“, „Summarize with AI“ (Fußleiste, neu in 0.4.7), Entwurfshinweis, Status „Unsaved draft“.
- Bei Bedarf: „Discard draft“ (Text-Button, bei geändertem Text mit Rückfrage), Fehlerbanner.
- Muster: zwei Spalten (Quelltext, Vorschau), Fußleiste mit Aktionen, Baum bleibt sichtbar.
- Akzent: keiner.

## Angezeigte Daten
| Element | Inhalt | Quelle | Hinweise |
|---|---|---|---|
| Knotenkopf | „<Nr> <Titel>“ | Knoten | Baum links bleibt sichtbar und bedienbar |
| Entwurfshinweis | Info-Banner mit Symbol `info`: „AI draft, not saved yet“ (bei KI-Entwurf) bzw. „Unsaved changes“ (bei Ergebnisbearbeitung) bzw. „New result, not saved yet“ (leerer Start) | REQ-073 | role=status |
| Feld „Result (Markdown)“ | Markdown-Quelltext, Monospace | Ergebnisentwurf | wächst mit Fensterhöhe, scrollt intern |
| „Preview“ | gerenderte Markdown-Darstellung des Feldinhalts | – | aktualisiert beim Tippen (verzögert ≤ 300 ms), kein Skript wird ausgeführt (REQ-060). Bilder in Markdown werden **nicht geladen** (REQ-061): ein Bild `![Architektur](https://…/a.png)` erscheint als Text-Link „Architektur“ mit kleinem Bildsymbol davor (Symbol + Text, Tooltip „Images are not loaded. Opens in a new tab.“); Klick öffnet die Adresse in einem neuen Tab; bei leerem Alternativtext lautet der Linktext „Image“ (Adresse im Tooltip); bei unvollständigem Markdown im Stream (z. B. `![Arch](http`) erscheint der Rohtext, bis die Zeile vollständig ist. Die Vorschau stellt Bilder genauso dar wie das gespeicherte Ergebnis in UI-003. |
| Status der Speicherung | Text „Unsaved draft“ in der Fußleiste (kein Symbol) | – | – |

## Eingaben und Validierung
| Feld | Typ | Pflicht | Regel | Fehlermeldung (Wortlaut) |
|---|---|---|---|---|
| Result (Markdown) | mehrzeiliger Text | ja | nicht leer nach Entfernen von Leerzeichen | „The result cannot be empty.“ |

Status wird nicht als Eingabe gewählt, sondern durch den gewählten Speichern-Button (siehe Abweichungen).

## Aktionen
| Aktion | Auslöser | Voraussetzung / Rolle | Ergebnis bei Erfolg | Ergebnis bei Fehler | Navigation danach |
|---|---|---|---|---|---|
| Save as concept | Sekundärbutton | Planer, Text nicht leer | Neue Version mit Status „Concept“; Rückfluss-Hinweis dieses Knotens verschwindet; Toast „Saved as concept“; Ergebnisentwurf (und KI-Entwurf) erledigt | leer: Validierung; Speichern scheitert: MSG-002 (Ursachen beim Speichern, KL-01), Text bleibt bearbeitbar; von außen geändert: MSG-005; Knoten gelöscht: MSG-004 (Text bleibt zum Kopieren) | Ergebnisansicht des Knotens (UI-003) |
| Save as fixed plan | Primärbutton | wie oben | wie oben mit Status „Fixed plan“; Rückfluss-Hinweis entsteht beim Elternknoten (falls dieser ein gespeichertes Ergebnis hat); Toast „Saved as fixed plan“; kein weiterer Bestätigungsdialog (Annahme A-UX-02) | wie oben | UI-003 |
| Summarize with AI | Sekundärbutton mit Symbol `sparkles` in der Fußleiste, rechts neben „Discard draft“ (Text sichtbar, zugänglicher Name „Summarize with AI“) | Planer; KI-Anfrage zulässig (REQ-069, REQ-004, REQ-030); **UI-010 nur, wenn etwas Ungespeichertes ersetzt würde** (AC-REQ-073-03/-04): bei KI-Entwurf („AI draft, not saved yet“, auch unverändert) und bei Ergebnisbearbeitung, deren Text nicht leer ist (nicht nur Leerzeichen) und vom gespeicherten Ergebnis abweicht („Unsaved changes“; bei leerem Feld startet die Anfrage direkt, auch wenn der gespeicherte Text ganz gelöscht wurde), sowie bei neuem Ergebnis mit eingegebenem Text. **Ohne UI-010** startet die Anfrage direkt, wenn nichts Ungespeichertes vorliegt: Zustand `empty` (Feld leer oder nur Leerzeichen, „New result, not saved yet“) und „Edit result“ mit noch unverändertem gespeichertem Text, **sofern für den Knoten kein KI-Entwurf besteht** (ein KI-Entwurf des Knotens verlangt UI-010 auch dann, wenn der Editor den gespeicherten Text zeigt; der Entwurf zählt als zu ersetzender Inhalt). Ist der Datenabfluss-Hinweis noch unbestätigt, steht davor UI-009 (wie bei „Send“) | Nach „Summarize and replace“ (bzw. direkt, wenn kein UI-010 nötig war): Anfrage läuft, **Ansicht bleibt UI-004** im Zustand `disabled`: der Text bleibt unverändert sichtbar, nur lesbar (AC-REQ-073-06); bei Eingang des neuen KI-Entwurfs ersetzt dieser den Text, Hinweis „AI draft, not saved yet“, Fokus ins Feld „Result (Markdown)“. Bei „Keep my draft“/ESC: nichts geschieht, Fokus zurück auf „Summarize with AI“ | Anfrage läuft anderswo: MSG-003; Claude Code nicht nutzbar: MSG-001; Ramifold beendet: MSG-013; von außen geändert: MSG-005 (Button deaktiviert); Zusammenfassung scheitert: MSG-016, Text unverändert und wieder bearbeitbar (AC-REQ-073-06); nach „Stop“ (Should) kein Banner, Text wieder bearbeitbar (AC-REQ-073-07) | UI-010 (falls nötig), dann UI-004 |
| Discard draft | Textbutton (rot, mit Text) | – | Ergebnisentwurf verworfen (bei KI-Entwurf: Entwurf in der Instanz gelöscht); nach Rückfrage nur, wenn der Text geändert wurde: Dialog „Discard the draft? / Discard / Keep editing“ | – | UI-003 |

**Erneut öffnen (festgelegt in 0.4.7):** Besteht für den Knoten in **diesem Fenster** eine Ergebnisbearbeitung, öffnet ein Klick auf den Knoten im Baum **UI-004** (nicht UI-003) mit dem unveränderten Text; so wird die Arbeit dort fortgesetzt, wo der Planer sie verlassen hat (AC-REQ-073-02), und „Summarize with AI“ ist erreichbar. Läuft gerade eine Zusammenfassung dieses Knotens, öffnet UI-004 im Zustand `disabled`. Besteht nur ein KI-Entwurf (keine Ergebnisbearbeitung in diesem Fenster), öffnet UI-003 mit dem Hinweis „There is an unsaved AI draft for this node.“ (siehe UI-003). Ergebnisbearbeitung in einem anderen Fenster: UI-003 mit gesperrter Aktion (Zustand `permission`). Ist die Zusammenfassung in der Zwischenzeit eingegangen, ersetzt der KI-Entwurf die Ergebnisbearbeitung und der Knoten öffnet UI-003 mit dem Hinweis auf den KI-Entwurf.

**Knotenaktionen bei bestehender Ergebnisbearbeitung (Folge seit 0.4.7, A-UX-03):** Weil der Knoten dann immer UI-004 öffnet und UI-004 keine Knotenaktionen hat, sind für diesen Knoten **nicht erreichbar**: Rename (UI-006), Move up/Move down, Delete (des Knotens selbst, UI-007), Suggest sub-items, Show context, Send und der Chat. Erreichbar bleiben der Baum (andere Knoten und deren Aktionen), „Summarize with AI“, „Save as …“ und „Discard draft“. Der Weg zurück zu UI-003 ist „Save as concept“/„Save as fixed plan“ oder „Discard draft“; danach stehen die Knotenaktionen wieder bereit.

Ohne Speichern verlassen: Wechsel zu anderem Knoten oder zur Vorhabenliste ist erlaubt; die Ergebnisbearbeitung bleibt in diesem Fenster erhalten (REQ-073), Baumzeile zeigt „Draft“. Neuladen/Schließen des Fensters: Browser-Rückfrage, Text geht sonst verloren.

## Zustände
| Zustand | Darstellung | Artefakt | Text / Microcopy |
|---|---|---|---|
| default | Zweispaltig: Quelltext links, Vorschau rechts; Fußleiste mit Aktionen | default.png | siehe oben |
| loading | Speichern läuft: Buttons deaktiviert, Primärbutton „Saving…“ | nur Text | „Saving…“ |
| empty | Leerer Start („Edit result“ bei „No result yet“): Feld leer, Vorschau-Text „Nothing to preview.“ „Summarize with AI“ startet hier ohne UI-010 direkt (nichts zu ersetzen); sonst wie `disabled` | nur Text | „New result, not saved yet“ |
| error | Banner oben im Arbeitsbereich mit Symbol `circle-x`: MSG-002 / MSG-004 / MSG-005; Text bleibt | nur Text | siehe Meldungen |
| read-only | Vorhaben von außen geändert (REQ-074): Editor nur lesbar, Text markierbar zum Kopieren, „Save as concept“, „Save as fixed plan“ und „Discard draft“ deaktiviert, Banner MSG-005 bleibt stehen (siehe UI-003) | nur Text | MSG-005 |
| server-down | Banner MSG-013 (`circle-x`), Speichern deaktiviert, Text bleibt stehen | nur Text | MSG-013 |
| validation | Fehlertext unter dem Feld mit Symbol `circle-x`, Fokus ins Feld | Muster UI-006 `validation.png` | „The result cannot be empty.“ |
| permission | Wird das Ergebnis in einem anderen Fenster bearbeitet, öffnet dieses Fenster UI-004 nicht, sondern zeigt UI-003 mit gesperrter Aktion (MSG-011) | siehe UI-003 permission | MSG-011 |
| disabled | Während „Summarize“ läuft ist der Editor gesperrt: Feld nur lesbar (`aria-readonly`, Text markierbar, Vorschau läuft mit), „Save as concept“, „Save as fixed plan“, „Discard draft“ und „Summarize with AI“ `aria-disabled` (bleiben fokussierbar; „Summarize with AI“ erklärt per MSG-003). Der Entwurfshinweis wird durch das Info-Banner (`role=status`, Symbol `loader-circle`) ersetzt: „AI request running in <Nr> <Titel>. A summary is being created. The draft stays untouched until it arrives.“ mit Button „Stop“ (Should, nur im anfragenden Fenster; dieselbe Schaltfläche und derselbe Ablauf wie im Banner des Abschnitts „Result“ von UI-003, siehe `UI-003.summarizing` und Aktion „Stop“ in `UI-003/screen.md`; Zustände `read-only` und `server-down` wie dort). Baumzeile zeigt „AI running“. Ende: **Eingang** → Feld zeigt den neuen KI-Entwurf, Hinweis „AI draft, not saved yet“, Fokus ins Feld; **Fehler** → Banner MSG-016 (`role=alert`) oben, Zustand wie vor der Anfrage (Hinweis „Unsaved changes“ bzw. „New result, not saved yet“, Feld bearbeitbar, Text unverändert), Fokus auf „Summarize with AI“; **Stop** → kein Banner, wie bei Fehler (Fokus ebenfalls auf „Summarize with AI“) | summarizing.png | siehe Spalte Darstellung |
| success | Dialog schließt, Toast | nur Text | „Saved as concept“ / „Saved as fixed plan“ |

## Responsive und Barrierefreiheit
Unter 1024 px: Quelltext oberhalb, Vorschau darunter (gestapelt). Feld mit sichtbarem Label, Fokus beim Öffnen im Feld; Vorschau ist `aria-live="off"` (kein Dauer-Vorlesen), erreichbar per Tab als Bereich mit Label „Preview“. Tab-Reihenfolge der Fußleiste: Discard draft → Summarize with AI → Save as concept → Save as fixed plan. Beim Öffnen von UI-010 geht der Fokus auf „Keep my draft“; beim Schließen (jede Wahl) zurück auf „Summarize with AI“. Beginn und Ende der Laufanzeige meldet das Banner (`role=status`), Fehler MSG-016 `role=alert`. Strg/Cmd+S speichert als „Concept“ (Entscheidung des Designs, A-UX-12; verworfen: gar keine Tastenkürzel; nicht im Mockup).

## Bekannte Abweichungen im Mockup
- Der Knotenkopf zeigt hier nur „<Nr> <Titel>“, ohne Knotenaktionen (wie in der Datentabelle).
- `summarizing.png`: Beispiel mit Beispieltext des KI-Entwurfs aus `default.png`; der Zustand gilt für jede Ergebnisbearbeitung. Der Zustand „Fehler nach Zusammenfassung“ ist nur Text (Layout wie `default.png` mit Banner MSG-016).
- Strg/Cmd+S als Kürzel ist nicht sichtbar (Verhalten, kein Element).
- Beispieltext des Ergebnisses fiktiv; das Bild-Link-Beispiel zeigt die Darstellung nach REQ-061.

## Annahmen und offene Fragen
- Während der Bearbeitung ist der Chat dieses Knotens ausgeblendet, und seit 0.4.7 sind auch alle Knotenaktionen aus UI-003 nicht erreichbar (siehe „Erneut öffnen“; A-UX-03). Alternative: Editor oberhalb des Chats in UI-003 oder Knotenaktionen auch in UI-004. Entscheidung für den Owner im Freigabe-Briefing.
- Strg/Cmd+S-Verhalten ist eine Entscheidung des Designs und steht im Freigabe-Briefing (A-UX-12); leicht umkehrbar.
