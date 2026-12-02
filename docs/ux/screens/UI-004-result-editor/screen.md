# UI-004 – Ergebnis bearbeiten (Result editor)

- Zweck: Ein Ergebnis (KI-Entwurf, gespeicherter Text oder leer) als Markdown bearbeiten und als „Concept“ oder „Fixed plan“ speichern oder verwerfen.
- Flows: FLOW-005 (Schritte 1 und 3; ab 0.4.7 auch der erneute Aufruf von „Summarize with AI“ aus dem Editor)
- Anforderungen: REQ-041, REQ-042, REQ-043, REQ-044, REQ-045 (Version entsteht beim Speichern), REQ-073, REQ-071, REQ-003, REQ-048; AC-REQ-003-03, AC-REQ-041-*, AC-REQ-042-*, AC-REQ-043-*, AC-REQ-073-* (insbesondere -03, -04, -06, -07), AC-REQ-021-02, AC-REQ-041-03
- Rollen: Planer. Nur der Planer setzt „Fixed plan“ (REQ-043); die KI liefert nur Entwürfe.
- Gerät(e): Desktop ab 1280 px
- Artefakte: default.png, running.png (Viewport 1366 px, gerendert 2026-12-02; Stand: aktuell; Quellen `default.html`, `running.html`; seit 0.4.7 mit „Summarize with AI“ bzw. Laufanzeige)

## Screen-Konzept
- Hauptaufgabe: Ein Ergebnis als Markdown überarbeiten und als „Concept“ oder „Fixed plan“ speichern.
- Nutzung: mehrere Minuten am Stück, Tastatur; Quelltext und Vorschau gleichzeitig.
- Primär: Feld „Result (Markdown)“ mit Vorschau; Aktion „Save as fixed plan“.
- Sekundär: „Save as concept“, „Summarize with AI“ (seit 0.4.7), Entwurfshinweis, Status „Unsaved draft“. „Summarize with AI“ ist ein ruhiger Text-Button mit Symbol `sparkles` **über dem Quelltext-Feld, rechts in der Zeile des Labels „Result (Markdown)“**: dort gehört er fachlich hin (er betrifft den Feldinhalt), er konkurriert nicht mit der Primäraktion „Save as fixed plan“ in der Fußleiste und steht nicht neben dem roten „Discard draft“ (keine Verwechslung von Ersetzen und Verwerfen). Die eine Hauptaktion des Screens bleibt „Save as fixed plan“.
- Bei Bedarf: „Discard draft“ (Text-Button, bei geändertem Text mit Rückfrage), Fehlerbanner.
- Muster: zwei Spalten (Quelltext, Vorschau), Fußleiste mit Aktionen, Baum bleibt sichtbar; Laufanzeige als Info-Banner mit „Stop“ (Zustand „running“).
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
| Summarize with AI (seit 0.4.7) | Text-Button mit Symbol `sparkles` in der Zeile des Labels „Result (Markdown)“ (Tooltip entfällt, Text steht daneben) | Planer; keine KI-Anfrage läuft (REQ-069); Ergebnis nicht in anderem Fenster gesperrt (REQ-071); Vorhaben nicht „read-only“; Speichern läuft nicht. Der Editor selbst bedeutet, dass in diesem Fenster eine Ergebnisbearbeitung besteht: **es öffnet immer zuerst UI-010** (REQ-073 Regel 2) | Nach „Summarize and replace“ in UI-010: Anfrage läuft, Zustand „running“ (Editor nur lesbar, Text unverändert sichtbar, Laufanzeige mit „Stop“). Bei Eingang des Entwurfs ersetzt er den Editorinhalt, Hinweis „AI draft, not saved yet“, Fokus ins Feld. „Keep my draft“ / ESC in UI-010: nichts geschieht, Fokus zurück auf „Summarize with AI“ | Fehler (MSG-016 mit Kurztext der Ursache, auch `unusable_result`; bei nicht angemeldet mit Schritt zur Anmeldung) oder Abbruch („Stop“, kein Banner): Text **unverändert und wieder bearbeitbar**, Buttons wieder aktiv, Fokus auf „Summarize with AI“; läuft schon eine Anfrage: MSG-003 („…Your request was not sent.“); gesperrt/read-only: deaktiviert (siehe Zustände) | bleibt in UI-004 (über UI-010 als Dialog) |
| Stop (Should, seit 0.4.7 auch hier) | Button im Laufanzeige-Banner | Zusammenfassung läuft, in diesem Fenster angefordert (REQ-021) | Anfrage endet, kein Banner; Text unverändert und bearbeitbar; Fokus auf „Summarize with AI“ | – | bleibt in UI-004 |
| Discard draft | Textbutton (rot, mit Text) | – | Ergebnisentwurf verworfen (bei KI-Entwurf: Entwurf in der Instanz gelöscht); nach Rückfrage nur, wenn der Text geändert wurde: Dialog „Discard the draft? / Discard / Keep editing“ | – | UI-003 |

Ohne Speichern verlassen: Wechsel zu anderem Knoten oder zur Vorhabenliste ist erlaubt; die Ergebnisbearbeitung bleibt in diesem Fenster erhalten (REQ-073), Baumzeile zeigt „Draft“. **Erneutes Öffnen (seit 0.4.7, Entscheidung des Designs):** Öffnet der Planer in demselben Fenster einen Knoten, für den in diesem Fenster eine Ergebnisbearbeitung besteht, erscheint **UI-004** mit dem Text so, wie er ihn verlassen hat (AC-REQ-073-02), auch wenn die Zusammenfassung währenddessen lief und fehlschlug. UI-003 mit dem Hinweis „There is an unsaved AI draft for this node.“ erscheint nur, wenn für den Knoten ein KI-Entwurf besteht, dessen Bearbeitung in diesem Fenster noch nicht begonnen hat. Der Chat des Knotens ist erst nach Speichern oder Verwerfen wieder erreichbar (siehe Annahmen). Läuft die Zusammenfassung beim Öffnen noch, zeigt UI-004 den Zustand „running“. Neuladen/Schließen des Fensters: Browser-Rückfrage, Text geht sonst verloren.

## Zustände
| Zustand | Darstellung | Artefakt | Text / Microcopy |
|---|---|---|---|
| default | Zweispaltig: Quelltext links, Vorschau rechts; Fußleiste mit Aktionen | default.png | siehe oben |
| loading | Speichern läuft: Buttons deaktiviert, Primärbutton „Saving…“ | nur Text | „Saving…“ |
| empty | Leerer Start („Edit result“ bei „No result yet“): Feld leer, Vorschau-Text „Nothing to preview.“ | nur Text | „New result, not saved yet“ |
| error | Banner oben im Arbeitsbereich mit Symbol `circle-x`: MSG-002 / MSG-004 / MSG-005; Text bleibt | nur Text | siehe Meldungen |
| read-only | Vorhaben von außen geändert (REQ-074): Editor nur lesbar, Text markierbar zum Kopieren, „Save as concept“, „Save as fixed plan“, „Discard draft“ und „Summarize with AI“ deaktiviert, Banner MSG-005 bleibt stehen (siehe UI-003) | nur Text | MSG-005 |
| server-down | Banner MSG-013 (`circle-x`), Speichern und „Summarize with AI“ deaktiviert, Text bleibt stehen; eine laufende Zusammenfassung endet ohne Ergebnis, der Text bleibt unverändert | nur Text | MSG-013 |
| validation | Fehlertext unter dem Feld mit Symbol `circle-x`, Fokus ins Feld | Muster UI-006 `validation.png` | „The result cannot be empty.“ |
| permission | Wird das Ergebnis in einem anderen Fenster bearbeitet, öffnet dieses Fenster UI-004 nicht, sondern zeigt UI-003 mit gesperrter Aktion (MSG-011) | siehe UI-003 permission | MSG-011 |
| running (= disabled, seit 0.4.7) | Solange die Zusammenfassung dieses Knotens läuft (in diesem Fenster angefordert, auch nach erneutem Öffnen): Editor nur lesbar (markierbar zum Kopieren, Vorschau bleibt), der Text bleibt unverändert sichtbar (AC-REQ-073-06). Info-Banner (`role=status`) mit Symbol `loader-circle` und Text „A summary is being created. The draft stays untouched until it arrives.“ und Button „Stop“; „Summarize with AI“, „Save as concept“, „Save as fixed plan“ und „Discard draft“ sind `aria-disabled`; Baumzeile zeigt „Draft“ und „AI running“; Wechsel zu anderen Knoten bleibt möglich. Fokus: bleibt auf „Stop“, bis die Anfrage endet | running.png | „A summary is being created. The draft stays untouched until it arrives.“ |
| error (Zusammenfassung, seit 0.4.7) | Nach Fehler oder leerer/unbrauchbarer Antwort: Banner MSG-016 (`circle-x`) oben im Arbeitsbereich; Text, Status „Unsaved draft“ und alle Buttons wie vor der Anfrage | nur Text | MSG-016 |
| disabled (Summarize with AI, seit 0.4.7) | `aria-disabled` (bleibt fokussierbar, Erklärung beim Aktivieren): **läuft eine KI-Anfrage** (hier oder in anderem Fenster, REQ-069): MSG-003; **„read-only“** (REQ-074): Grund = Banner MSG-005; **„server-down“**: Grund = Banner MSG-013; **Speichern läuft**: kurz deaktiviert. **Ergebnis in anderem Fenster gesperrt (REQ-071):** in diesem Zustand öffnet UI-004 gar nicht (siehe „permission“); dieses Fenster hält die Sperre | nur Text | MSG-003 / MSG-005 / MSG-013 |
| success | Dialog schließt, Toast | nur Text | „Saved as concept“ / „Saved as fixed plan“ |

## Responsive und Barrierefreiheit
Unter 1024 px: Quelltext oberhalb, Vorschau darunter (gestapelt); „Summarize with AI“ bleibt in der Zeile des Labels. Feld mit sichtbarem Label, Fokus beim Öffnen im Feld; **Tab-Reihenfolge:** Baum → Banner (ggf. „Stop“) → „Summarize with AI“ → Feld → Vorschau → „Discard draft“ → „Save as concept“ → „Save as fixed plan"; **Fokus nach UI-010:** schließt der Dialog ohne Anfrage („Keep my draft“, ESC), kehrt der Fokus zu „Summarize with AI“ zurück; nach „Summarize and replace“ geht er auf „Stop“ im Banner (der Auslöser ist dann deaktiviert); endet die Anfrage mit Fehler oder Abbruch, geht er zurück auf „Summarize with AI"; trifft der Entwurf ein, ins Feld. **Ansage:** Das Laufanzeige-Banner ist `role=status`: das Erscheinen wird einmal angesagt („A summary is being created. …"), ebenso der Wechsel auf „AI draft, not saved yet"; ein Fehler als MSG-016 (`role=alert`). Das Feld trägt im Zustand „running" `aria-readonly="true"`.  Vorschau ist `aria-live="off"` (kein Dauer-Vorlesen), erreichbar per Tab als Bereich mit Label „Preview“. Strg/Cmd+S speichert als „Concept“ (Entscheidung des Designs, A-UX-12; verworfen: gar keine Tastenkürzel; nicht im Mockup).

## Bekannte Abweichungen im Mockup
- Der Knotenkopf zeigt hier nur „<Nr> <Titel>“, ohne Knotenaktionen (wie in der Datentabelle).
- Strg/Cmd+S als Kürzel ist nicht sichtbar (Verhalten, kein Element).
- Beispieltext des Ergebnisses fiktiv; das Bild-Link-Beispiel zeigt die Darstellung nach REQ-061.

## Annahmen und offene Fragen
- **Neu 0.4.7 (A-UX-19):** Beim erneuten Öffnen eines Knotens mit Ergebnisbearbeitung in diesem Fenster erscheint UI-004 (nicht UI-003). Verworfen: UI-003 mit Hinweis „Continue editing“ (zwei Orte für denselben Text, zusätzliches Element, Weg zurück in den Editor wäre selbst ein neuer Schritt). Folge: Der Chat des Knotens ist erst nach Speichern oder Verwerfen erreichbar (Entscheidung (a) im Briefing, unverändert).
- **Offen für den Software Architect:** siehe Handoff (Zählt ein frisch geöffneter, unveränderter Editor als Ergebnisbearbeitung für UI-010? Kann dieses Fenster die Sperre verlieren?).
- Während der Bearbeitung ist der Chat dieses Knotens ausgeblendet (Vereinfachung); Alternative: Editor oberhalb des Chats. Entscheidung für den Owner im Freigabe-Briefing.
- Strg/Cmd+S-Verhalten ist eine Entscheidung des Designs und steht im Freigabe-Briefing (A-UX-12); leicht umkehrbar.
