# UI/UX Design – Ramifold

## 1. Metadaten und Grundlage

| Feld | Wert |
|---|---|
| Projekt | Ramifold |
| Slice | 0.1 (erster Slice; kein früheres Design) |
| Version | 0.5-Entwurf (Redesign Workspace, MAR-2096, Branch `design/MAR-2096`, Freigabe ausstehend; freigegeben und gültig bleibt 0.4.8; Runde MAR-2117: an Requirements v0.5 angeglichen, `origin/main` mit Design 0.4.8 zusammengeführt); 0.4.8 („Stop“ der Zusammenfassung in UI-003 „Result“, MAR-1970, auf Basis 0.4.7, Commit `c4801b6`; Klarstellung innerhalb REQ-021, Requirements unverändert); 0.4.7 (Bedienweg „Summarize with AI“ aus UI-004, erneutes Öffnen, MAR-1895, auf Basis 0.4.6, Commit `5f68ce7`; Design-Klarstellung innerhalb REQ-073, Requirements unverändert); 0.4.6 (Wortlaut MSG-015/-016 bei nicht angemeldet, H-01; Satz Planspalte, H-08; MAR-1410/MAR-1411, auf Basis 0.4.5, Commit `e3b6051`; keine Verhaltensänderung); 0.4.5 (Klarstellung FIND-028, MAR-1406/MAR-1407, auf Basis 0.4.4, Commit `3b6215f`; keine Verhaltensänderung); 0.4.4 (Design-Lücke DL-04, Icon-Tabelle vollständig, MAR-1403, auf Basis 0.4.3, Commit `ff5b241`; keine Verhaltensänderung); 0.4.3 (Design-Lücke DL-03, MAR-1400, auf Basis 0.4.2, Commit `4a87ff1`; keine Verhaltensänderung); 0.4.2 (Design-Lücken DL-01, DL-02, X2 (3), MAR-1396, auf Basis 0.4.1, Commit `e68b12d`; keine Verhaltensänderung); 0.4.1 (Review-Befunde FIND-PO-V1/-V2, MAR-1391, auf Basis 0.4, Commit `118b2ea`; 0.4 = visuelle Überarbeitung nach den neuen Design-Regeln, MAR-1390; Basis: 0.3.1, Commit `7e47484`; keine Verhaltensänderung) |
| Status | **Entwurf; Änderung MAR-2096 (Redesign Workspace, Entwurf 0.5, an Requirements v0.5 angeglichen) in Arbeit, siehe Abschnitt 11**, zur Prüfung durch den Product Owner und anschließend Gate „Wie“; Look „Werkbank“ vom Owner gewählt (2026-11-24) |
| Klassifizierung | Material |
| Autor | UI/UX Designer (Agent), Design-Tasks MAR-1372, MAR-1375, MAR-1382, MAR-1388, MAR-1390, MAR-1396, MAR-1403, MAR-1407, MAR-1411, MAR-1895, MAR-1970, MAR-2096, MAR-2117, MAR-2122, MAR-2126, MAR-2127 |
| Datum | 2026-12-14 |
| Branch / PR | `design/MAR-2096` / Pull Request #328 gegen `main` (Commit siehe Übergabe in der Task) |
| Quellen | Product Brief v0.2 (`docs/product/product-brief.md`, Commit `af886be`); Requirements v0.5 (`docs/product/requirements.md`, Commit `ee00ffb`, vom Owner am 2026-12-14 freigegeben; Basis von 0.4.8: v0.4, Commit `3c85c33`); Marktrecherche `docs/product/product-research.md` (nicht verbindlich) |
| `ui-constraints` | **v5** (Revision `74520ace`; Abgleich Delta 0.5 im Cross-Check MAR-2126) und Baseline **v0.10** Rev. 2 (`debc1e1d`); Stand der Grundlage von 0.1 bis 0.4.8: **v3**, Paperclip-Dokument `ui-constraints` an MAR-1379, Revision `40c3d77d-5c9d-428f-bb02-cb564c6123db` (Software Architect, Entwurf); Baseline v0.3 (`architecture-baseline` Revision `b9cbb5f4-110b-4439-80ff-d508511be2bd`, `adrs` Revision `a97d389a-86f0-444b-858f-fdb08a397498`); Frontend: React + TypeScript mit React Aria Components (ADR-001); Abgleich in Abschnitt 8 |
| Werkzeug | Mockups als statisches HTML/CSS, gerendert nach PNG (`mockups/base.css`, `mockups/icons.svg`, `mockups/fonts/`). Die früheren Stitch-Mockups sind ersetzt; `stitch-log.md` bleibt als Historie (Projekt `17557905236438839052`, Budget 26/40, nicht mehr verwendet) |
| Sprache | Dokumente Deutsch; **Oberflächentexte Englisch** (REQ-068, LP-09); Beispielinhalte (Titel, Aufträge, Chat) deutsch, weil der Planer auf Deutsch plant |

## Freigabe-Briefing

*Gilt für den Entwurf 0.5 (Redesign Workspace, MAR-2096), angeglichen an die vom Owner freigegebenen Requirements v0.5 (MAR-2117). Hier steht nur, was gegenüber der freigegebenen Fassung 0.4.8 neu oder geändert ist; deren Briefing liegt in `briefing-v0.4.8.md`. Die Historie 0.3 bis 0.4.8 steht im Changelog (Abschnitt 10 und 11.10). Deine Entscheidungen zu den Requirements (Annahmen 1 bis 4) sind getroffen und werden nicht erneut gefragt.*

### Kurzfassung
Slice 0.1 von Ramifold, Änderung am Arbeitsbereich (UI-003) nach deinen Wünschen: Baum, Chat und Ergebnis stehen als drei Spalten nebeneinander, jede scrollt für sich; das Ergebnis lässt sich in einem großen Dialog lesen und bearbeiten (UI-004); Vorschläge kommen als Dialog (UI-005). Neu ist „Use in result“: Eine KI-Antwort lässt sich direkt in die Ergebnisbearbeitung übernehmen, gespeichert wird erst, wenn du speicherst. Die Oberfläche bleibt Englisch, die Status bleiben Concept / Fixed plan / No result yet. **Zu entscheiden ist die Freigabe des Designs (Gate „Wie“); bitte prüfe dabei die drei neuen Auslegungen 5 bis 7.**

![UI-003 Arbeitsbereich: Baum, Chat, Ergebnis](redesign/UI-003-default.png)

![UI-003 „Use in result“-Menü](redesign/UI-003-use-in-result-menu.png)

![UI-004 Ergebnis bearbeiten im großen Dialog](redesign/UI-004-result-dialog-edit.png)

![UI-005 Vorschläge als Dialog](redesign/UI-005-suggestions-dialog.png)

![UI-010 Rückfrage „Replace the unsaved changes?“](redesign/UI-010-replace-with-chat-answer.png)

![UI-003 unter 1024 px: Ergebnis-Schublade](redesign/UI-003-narrow.800-drawer.png)

Weitere Bilder (z. B. `redesign/UI-003-summarizing.png`: Zusammenfassung läuft, „Use in result“ gesperrt mit Grund) liegen unter `redesign/`.

### So haben wir dich verstanden
| Deine Vorgabe (Quelle) | Unsere Auslegung | Beispiel |
|---|---|---|
| Chat und Ergebnis sollen ohne Hochscrollen nutzbar sein (MAR-2096) | Drei Spalten, Eingabe fest unten, Ergebnis rechts (320 bis 640 px ziehbar, einklappbar) | Langer Chat zu „2.2 Embedding-Modell“: das Ergebnis bleibt rechts sichtbar |
| „Ins Ergebnis übernehmen“ erzeugt einen Entwurf, den ich prüfe (Frage D) | Menü „Use in result“ öffnet die Ergebnisbearbeitung; gespeichert wird erst mit „Save as concept“ / „Save as fixed plan“ | Antwort zu den Kosten → „Append as section“ → Editor zeigt Ergebnis plus neuen Abschnitt |
| Ergebnis größer öffnen können (Chat) | Dialog L (1240 px) mit Lesen und Bearbeiten, Editor und Live-Vorschau nebeneinander | Langer Plan: Stift öffnet den Dialog, links Markdown, rechts Vorschau |
| Vorschläge nicht oben im Chat (Frage H) | Dialog mit Häkchen je Vorschlag, „Add selected (n)“ | Drei von vier Vorschlägen haken, anlegen; der vierte bleibt offen |
| Enter sendet (Frage I) | Enter sendet, Umschalt+Enter = Zeilenumbruch | „Was kostet der Betrieb?“ + Enter geht sofort los |
| Zähler „x of n fixed“ bleibt (Frage M) | Im Baumkopf von UI-003, nicht in der Vorhabenliste | „3 of 12 fixed“ |

### Kritische Annahmen
**Bereits von dir entschieden** (Requirements v0.5, MAR-2101; das Design setzt es um, du musst nichts mehr bestätigen):
1. **„Use in result“ speichert nichts und ruft die KI nicht** (A-UX-20, REQ-075 Regel 5). *Beispiel:* „Append as section“ an der Antwort von 10:31 zeigt im Editor das Konzept „## Auswahl / bge-m3 als Kandidat“, eine Leerzeile und „## Kosten / Selbst gehostet ca. 40 € im Monat“; gespeichert ist erst nach „Save as concept“ etwas (2 Versionen statt 1).
2. **Eine bestätigte Übernahme verwirft den KI-Entwurf samt Änderungen sofort, in allen Fenstern; Ausgangstext ist nie der Text des KI-Entwurfs** (A-UX-30, REQ-073 Regel 5, REQ-075 Regeln 2 und 4). *Beispiel:* Für 2 „Retrieval“ (gespeichert „Hybrid-Suche“) liegt ein KI-Entwurf mit deinem Zusatz „BM25 als Fallback“; du hängst „Reranking mit Cross-Encoder“ an und bestätigst in UI-010 → der Editor zeigt „Hybrid-Suche“, Leerzeile, „Reranking mit Cross-Encoder“; der KI-Entwurf ist weg, auch im zweiten Fenster, das beim erneuten Öffnen das Konzept nur lesbar zeigt („edited in another window“). Lehnst du ab („Keep my changes“), bleibt alles. *Wenn falsch:* Bei Alternative (c) (KI-Entwurf bleibt neben der Übernahme bestehen) müssten zwei Textquellen nebeneinander gepflegt werden; (a) (Übernahme als normale Bearbeitung des KI-Entwurfs) entfiele nur die Ausnahme in REQ-073 Regel 5; (b) sperrt die Übernahme bei KI-Entwurf. Du hast den Vorschlag angenommen.
3. **Die Herkunft wird nicht gespeichert** (A-16): „Started from the message of 10:31“ steht nur im Editor, solange das Fenster mit der Ergebnisbearbeitung offen ist; die Zeile „Saved 10:40“ in UI-003 trägt nie eine Herkunft. *Beispiel:* Nach „Save as concept“ und Neuladen steht dort nur „Saved 10:52“.
4. **Layout-Einstellungen nur im Browser** (A-UX-22, REQ-077). *Beispiel:* Du ziehst das Ergebnis auf 560 px und klappst den Baum ein; nach Neuladen und Neustart unter derselben Adresse bleibt es so; in Firefox startet es mit 400 px und ausgeklapptem Baum. Blockiert der Browser das Speichern, gilt die Einstellung bis zum Neuladen, ohne Meldung.

**Neu in dieser Runde, Auslegung des Designs (bitte bei der Design-Freigabe mit prüfen):**
5. **In „read-only“ (Vorhaben von außen geändert) ist „Use in result“ gesperrt** (A-UX-31, Auslegung von REQ-075 Regel 6, die „read-only“ nicht nennt, und REQ-074). *Beispiel:* Nach `git pull` zeigt UI-003 das Banner „changed outside Ramifold“; an der Antwort von 10:31 ist „Use in result“ abgeblendet, der Grund steht im Tooltip, wie bei „Edit result“ seit 0.4.8. *Wenn falsch:* Die Übernahme wäre auch dort möglich, der Editor liefe mit gesperrtem Speichern (der Text bliebe im Fenster, wäre aber nicht speicherbar, REQ-074).
6. **Zähler bei eingeklapptem Baum nur im Tooltip** (A-UX-32). *Beispiel:* Baum auf 52 px eingeklappt → das Symbol zeigt beim Zeigen und für Screenreader „Expand plan, 3 of 12 fixed“; sichtbar steht der Zähler wieder, sobald der Baum offen ist. *Wenn falsch:* Der Zähler bräuchte einen eigenen Platz im 52-px-Streifen.
7. **„New“ erscheint nur nach „Append as section“ plus Speichern in diesem Fenster** (A-UX-33, Auslegung der Requirements-Formulierung „am zuletzt gespeicherten Abschnitt“, die als Obergrenze gilt; Ramifold speichert keine Abschnittsgrenzen und vergleicht keine Versionen, A-19). *Beispiel:* Du hängst die Antwort von 10:31 an 2 „Retrieval“ an und speicherst → „New“ steht am Anfang des angehängten Abschnitts, bis du „Seen“ klickst oder den Knoten neu öffnest. Nach „Edit“, „Replace result“, Speichern einer KI-Zusammenfassung oder Speichern in einem anderen Fenster erscheint keine Markierung; ebenso nicht, wenn du die Anfangszeile des Abschnitts vor dem Speichern geändert hast (keine geratene Stelle). Die Markierung gibt es nur in diesem Fenster, nirgends gespeichert. *Wenn falsch:* Eine Markierung auch nach anderem Speichern bräuchte gespeicherte Abschnittsgrenzen oder einen Versionsvergleich (nicht in 0.1).

### Weitere Annahmen
- Schließen eines Dialogs (Close, Esc, Kreuz) verwirft nie; „Discard draft“ ist eine eigene, bestätigte Aktion (A-UX-21). *Beispiel:* Esc im Editor schließt das Fenster, deine Änderungen bleiben als „Draft in this window“ stehen.
- Nicht markierte Vorschläge bleiben bei „Add selected“ offen; „Discard“ je Vorschlag und „Discard all“ gibt es extra (A-UX-26). *Beispiel:* Drei von vier haken, „Add selected (3)“ → der vierte bleibt in der Liste.
- Unter 1024 px (Zoom ab 150 %) ist das Ergebnis eine Schublade von rechts, Dialoge füllen das Fenster (A-UX-25). *Beispiel:* Bei 150 % Zoom öffnet „Result“ den Ergebnisbereich von rechts über dem Chat.
- Hinweise für den ganzen Knoten stehen als Streifen über Chat und Ergebnis, Fehler einer Aktion an ihrer Stelle (A-UX-28). *Beispiel:* „AI request running in 2.2 …“ als Streifen; ein Fehler beim Anlegen im Dialog selbst.
- „Use in result“ bleibt nutzbar, während eine Chatanfrage oder eine Anfrage in einem anderen Knoten läuft; gesperrt nur bei laufender Zusammenfassung desselben Knotens, bei Bearbeitung in einem anderen Fenster, bei in einem anderen Fenster gelöschtem Knoten (und in „read-only“, Annahme 5). Der Grund steht sichtbar (REQ-075 Regel 6, A-UX-27). *Beispiel:* Läuft die Zusammenfassung von 2, steht neben „Use in result“ „Summary running“.
- „Discard draft“ fragt nach, sobald der Text vom gespeicherten Ergebnis abweicht, auch bei einem unbearbeiteten KI-Entwurf (bei „No result yet“: sobald der Text nicht leer ist); Verlassen (Chat, anderer Knoten) verwirft nie, Schließen des Fensters und Beenden von Ramifold sind kein Verlassen (REQ-073 Regel 4, A-UX-21). *Beispiel:* Du wechselst von 2 nach 3 und zurück: die Änderungen in 2 sind noch da.
- Zähler „x of n fixed“: n = alle Knoten einschließlich Wurzel und eingeklappter, x = gespeicherte „Fixed plan“; keine Entwürfe oder offenen Vorschläge; im selben Fenster sofort aktuell, in anderen Fenstern beim erneuten Öffnen (REQ-076, A-UX-23). *Beispiel:* Du speicherst 2.3 als „Fixed plan“ → „4 of 12 fixed“ im Fenster, in dem du speicherst; ein zweites Fenster zeigt es nach erneutem Öffnen.
- Breite der Ergebnis-Spalte 320 bis 640 px, Standard 400 px; ungültige gemerkte Werte gelten als nicht vorhanden; 1280 px bei 100 % Zoom ist die Mindestbreite, bei 125/150/200 % Zoom bleiben Baum („Show plan“), Chat mit Eingabe und Ergebnis (Schublade) erreichbar; Übernahme und Trenner sind per Tastatur bedienbar (REQ-077, REQ-062, REQ-067, A-UX-25). *Beispiel:* Ein von Hand auf 900 geänderter Wert → Ramifold startet mit 400 px.

### Entscheidungen der Agenten
| Entscheidung | Verworfene Alternative | Warum | Umkehrbar |
|---|---|---|---|
| UI-004 wird ein Dialog (1240 px) statt einer eigenen Seite | Ergebnis-Spalte füllt den Chatbereich | Chat-Bezug bleibt, Tastatur einfacher | leicht |
| Ergebnis-Schublade unter 1024 px | Ergebnis unter dem Chat | einziger Weg zum Ergebnis bei Zoom ab 150 % | leicht |
| Drei Dialogbreiten (S 480, M 640, L 1240 px), primäre Taste rechts | je Dialog eigene Maße | ruhigere, einheitliche App | leicht |

### Bewusst nicht enthalten
Vorhabenliste UI-001 bleibt unverändert (kein Zähler dort); kein Verlauf früherer Fassungen; keine Sprachumstellung; kein neues Statusmodell; kein Drag & Drop; „Copy“ und „Regenerate“ an Antworten gibt es nicht (nicht in den Requirements). *Beispiel:* Eine Antwort lässt sich nur ganz übernehmen; Teile holst du dir per Kopieren. Nicht gezeichnet, nur als Text festgelegt: UI-003 `loading`, UI-004 Vollbild unter 1024 px (Dialogstandard), „Discard“ je Vorschlag und „Discard all“ in UI-005.

### Was sich geändert hat
Gegenüber 0.4.8 (von dir freigegeben):
- Layout und Dialoge wie oben: drei Spalten, UI-004 und UI-005 als Dialoge, Ergebnis-Schublade unter 1024 px; Enter statt Strg/Cmd+Enter im Chat.
- Neu: „Use in result“ mit Rückfrage UI-010 (Variante „Replace with the chat answer?“); Zähler „x of n fixed“ im Baumkopf; Layout-Einstellungen im Browser.
- Datenabfluss-Hinweis (UI-009) auf einen Satz mit aufklappbaren Details gekürzt, Inhalt vollständig (REQ-030).
- Angleichung an die freigegebenen Requirements v0.5 (MAR-2117): „Use in result“ sperrt nur bei laufender Zusammenfassung desselben Knotens, mit sichtbarem Grund; „Discard draft“ fragt nach, sobald der Text vom gespeicherten Ergebnis abweicht; „Saved 10:40“ ohne Herkunftsangabe; Zählregeln, Regeln zum Merken im Browser und Zuordnung zu REQ- und AC-IDs ergänzt (Abschnitt 9, 11.7).
- Klärung „New“ (MAR-2122): nur nach „Append as section“ plus Speichern (Annahme 7).
- Das Design 0.4.8 mit dem „Stop“ der Zusammenfassung (UI-003 „Result“) bleibt erhalten. Alle neuen Bilder liegen unter `redesign/`; die PNGs unter `screens/*/` zeigen bis zur Freigabe noch 0.4.8.

### Deine Entscheidungen
Das Design (Gate „Wie“) freigeben. Das Requirements-Delta v0.5 und die Annahmen 1 bis 4 hast du am 2026-12-14 entschieden; dazu gibt es keine offene Frage. *Empfehlung:* freigeben; prüfe bei Bedarf nur die drei Auslegungen 5 bis 7.

### Lesetipps
- `screens/UI-003-workspace/screen.md`: Zeile „Use in result“ und Abschnitt Responsive (wichtigste Verhaltensänderung).
- Abschnitt 11.2 dieses Dokuments: Annahmen A-UX-20 bis A-UX-33; Abschnitt 11.7: Abgleich Requirements v0.5 gegen Design.
- `screens/UI-010-replace-draft/screen.md`, Abschnitt „Variante“: der einzige Ort, an dem etwas endgültig verworfen wird.
- `screens/UI-004-result-editor/screen.md`: Verhalten von Close, Esc und „Discard draft“.


## 2. Nutzer, Umfang und Designziele
- **Nutzer:** ein lokaler Planer (Entwickler, erster Nutzer der Owner), Desktop/Laptop mit Tastatur und Maus; lange Sitzungen über mehrere Tage parallel zu Terminal und Coding-Agent (10.5). Die KI und der Coding-Agent sind Systemakteure ohne eigene Oberfläche.
- **Plattformen:** Browser Chrome/Chromium, Firefox, Safari (macOS), ab 1280 px Breite; kein Smartphone/Tablet (REQ-067).
- **Umfang Slice 0.1:** Vorhaben anlegen/wählen, Baum anzeigen/bearbeiten, Chat pro Knoten mit Kontextanzeige, Unterpunkt-Vorschläge, Ergebnis (Zusammenfassen, Konzept/festgelegter Plan), Rückfluss-Hinweis, Export, Datenabfluss-Hinweis, Fehler- und Mehrfenster-Fälle, sechs WCAG-2.2-AA-Kriterien (REQ-062).
- **Nicht-Ziele:** siehe „Bewusst nicht enthalten“; keine früheren Slices vorhanden.
- **Designziele:** ruhig, dicht, lesbar; Aufgabe vor Dekoration; jeder Zustand und jede Meldung verständlich ohne Handbuch; vollständig per Tastatur bedienbar.
- **Randbedingungen:** Oberflächensprache Englisch; keine Konten; nur lokal; keine Marke vorgegeben (10.4).

## 3. User Journeys und Navigation

Übersicht: `flows/flow.svg`.

| ID | Flow | Normaler Pfad | Alternativen / Fehlerpfade | Screens |
|---|---|---|---|---|
| FLOW-001 | Start, Vorhaben wählen oder anlegen | 1 Planer startet Ramifold im Terminal (TERM-001), öffnet die Adresse im Browser → 2 UI-001 zeigt Liste → 3 „Open“ per Titel → UI-003; oder 4 „New project“ → 5 UI-002 (Title, Objective) → „Create project“ → UI-003 mit Wurzelknoten | Leere Liste (UI-001 empty); Vorhaben nicht lesbar → „Details“ → UI-011; Claude Code fehlt oder ist zu alt → Banner MSG-001 (Varianten „nicht gefunden“, „zu alt“); fremde Host-Angabe → Abweisungsseite MSG-014; Start-Fehler nur im Terminal (TERM-002 bis -011) | UI-001, UI-002, UI-011 |
| FLOW-002 | Baum bearbeiten und navigieren | 1 Knoten anklicken/mit Pfeiltasten wählen → 2 ein-/ausklappen → 3 „Add child“ (UI-006) → 4 „Rename“/„Edit objective“ (UI-006) → 5 „Move up/down“ → 6 „Delete“ (UI-007, Bestätigung) | Titel leer/zu lang (Validierung); Knoten in anderem Fenster gelöscht (MSG-004); Speichern scheitert (MSG-002) | UI-003, UI-006, UI-007 |
| FLOW-003 | Chat im Knoten | 1 Knoten öffnen → 2 Nachricht schreiben, „Send“ (beim ersten Mal UI-009 bestätigen) → 3 Laufanzeige → 4 Antwort (Markdown) im Chat → optional „Show context“ (UI-008) | KI läuft anderswo (MSG-003); Claude Code nicht installiert/zu alt (MSG-001, Nachricht bleibt im Feld) oder nicht angemeldet (Nachricht „not sent“, „Send again“); Funktionen ohne KI bleiben nutzbar; Antwort bricht ab (MSG-007, ggf. „Send again“; nur Chat-Nachrichten); Sitzung neu aufgebaut (MSG-008); „Stop“ (Should) | UI-003, UI-008, UI-009 |
| FLOW-004 | Unterpunkte vorschlagen | 1 „Suggest sub-items“ → 2 Laufanzeige → 3 UI-005 mit Vorschlagskarten → 4 Titel/Auftrag ändern → 5 Häkchen setzen, „Add selected (n)“ (nach REQ-040 auch alle mit „Select all“) oder „Discard“ je Vorschlag / „Discard all“; nicht markierte Vorschläge bleiben offen (A-UX-26); „Close“ behält sie → neue Kinder im Baum (Entwurf 0.5; UI-005 ist ein Dialog) | keine verwertbare Liste (MSG-009); Fehler (MSG-015, kein Banner nach „Stop“); Titel leer. **„Suggest sub-items“ bei bereits offenen Vorschlägen verwirft diese sofort, auch geänderte Karten, ohne Rückfrage (KL-05, REQ-037).** | UI-003, UI-005 |
| FLOW-005 | Ergebnis festlegen und Rückfluss | 1 „Summarize with AI“ in UI-003 oder, bei Ergebnisbearbeitung, in UI-004 (UI-010 nur, wenn Ungespeichertes ersetzt würde: bei KI-Entwurf oder geänderter Ergebnisbearbeitung; bei leerem Feld oder unverändertem gespeichertem Text ohne KI-Entwurf des Knotens startet die Anfrage direkt) → 2 Laufanzeige, Ergebnis lesbar gesperrt (aus UI-004 bleibt der Text sichtbar, nur lesbar) → 3 UI-004 mit KI-Entwurf → 4 bearbeiten → 5 „Save as concept“ oder „Save as fixed plan“ → 6 beim Elternknoten erscheint der Rückfluss-Hinweis (Banner) | Fehler oder „Stop“: Entwurf und gespeichertes Ergebnis unverändert, Text wieder bearbeitbar (MSG-016; kein Banner nach „Stop“); Knoten mit Ergebnisbearbeitung öffnet UI-003, die Ergebnis-Spalte bietet „Continue editing“ (Entwurf 0.5, ändert 0.4.7); **Weg „Use in result“ (Entwurf 0.5, REQ-075 vorgeschlagen):** 1 „Use in result“ an einer KI-Antwort in UI-003 (Append as section / Replace result; bei ungespeichertem KI-Entwurf oder bei „Replace result“ mit geänderter Ergebnisbearbeitung zuerst UI-010, Variante „Replace with the chat answer?“) → 2 UI-004 (Bearbeiten-Modus, Marke „Unsaved changes“, kein KI-Aufruf) → 3 „Save as concept“ oder „Save as fixed plan“ oder „Close“ (behält die Ergebnisbearbeitung); leeres Ergebnis (Validierung); „Edit result“ ohne KI direkt; „Discard draft“ | UI-003, UI-004, UI-010 |
| FLOW-006 | Export | 1 „Export“ in der Kopfzeile → 2 Banner „Exported to <Pfad>“ (überschreibt `PLAN.md` vollständig) | Speichern scheitert (MSG-002); Vorhaben von außen geändert: Export abgewiesen (MSG-005) | UI-003 |
| FLOW-007 | Mehrere Fenster, Änderung von außen | Zweites Fenster zeigt dieselbe Instanz; Ergebnis in Fenster A in Bearbeitung → Fenster B zeigt es nur lesbar (MSG-011); nach Speichern in A erneut öffnen; läuft eine KI-Anfrage in A, zeigt B nur „AI request running in <Nr> <Titel>“, die Antwort erscheint in B beim erneuten Öffnen des Knotens | Knoten in A gelöscht → Aktion in B abgewiesen (MSG-004); Bearbeitungssperre endet verzögert (bis etwa 15 s nach Schließen von A): B zeigt weiter MSG-011, „Check again“ prüft neu; `git pull` ändert Plandaten → erkannt beim Speichern, beim Öffnen des Vorhabens oder eines Knotens (nur lesend); ab Erkennung ist das ganze Vorhaben bis zum Neustart nur lesbar (Zustand „read-only“, MSG-005; geladener Stand bleibt sichtbar, kann veraltet sein), Text bleibt zum Kopieren; Änderung nur an `PLAN.md` zählt nicht | UI-003 (permission, read-only), UI-004, UI-002/-005/-006/-007 |
| FLOW-008 | Datenabfluss-Hinweis | 1 Erste KI-Anfrage → 2 UI-009 (Bestätigung) → 3 „Continue“ → Anfrage geht los; später „Data notice“ (Ansichtsmodus) | Abbruch: nichts gesendet, Nachricht bleibt | UI-009 |
| FLOW-009 | Ramifold läuft nicht mehr (Querschnitt) | In jedem Flow: Ramifold im Terminal beendet → nächste Aktion oder Verbindungsverlust → dauerhaftes Banner MSG-013; Eingaben bleiben im Fenster stehen; Planer kopiert Text, startet Ramifold neu, lädt das Fenster neu bzw. öffnet die Adresse; das Fenster verbindet sich nie von selbst neu, auch nicht bei Neustart auf demselben Port | – (jede Aktion scheitert einheitlich; keine Einzelfehler) | UI-001, UI-003 (alle Dialoge) |

**Informationsarchitektur.** Zwei Ebenen: (1) Vorhabenliste des Projektordners (UI-001); (2) Arbeitsbereich eines Vorhabens (UI-003) mit dem Baum als einziger Navigation. **Seit Entwurf 0.5 (Abschnitt 11):** UI-003 hat drei Spalten statt Master-Detail (Baum 260 px, Chat, Ergebnis 400 px, ziehbar 320–640 px), jede mit eigenem Scroll und einklappbar; Ergebnis groß lesen/bearbeiten, Vorschläge, Formulare und Bestätigungen sind Dialoge (S 480, M 640, L 1240 px) über UI-003. Navigation: Brotkrume „Projects / <Titel>“ in der Kopfzeile führt zurück; „Data notice“ in jeder Kopfzeile. Die Kopfzeile hat rechts Platz für weitere Aktionen späterer Slices (Textlinks/Buttons), ohne Umbau; die Bereiche des Arbeitsbereichs (Result, Chat) können später um Abschnitte erweitert werden. Hinweis zur späteren Werkzeuganzeige: sie kann als zusätzliche Textaktion im Chat-Bereich neben „Show context“ stehen; in 0.1 gibt es dafür weder Screen noch Element.

**Navigationsregeln.** Ein Klick auf eine Baumzeile öffnet den Knoten im Arbeitsbereich; die Auswahl bleibt beim Wechsel zur Liste und zurück nicht erhalten (beim Öffnen immer Wurzelknoten). Dialoge sind modal und geben den Fokus an den Auslöser zurück. Nach „Create project“ → UI-003; nach „Add child“ → neuer Knoten ausgewählt; nach Löschen → Elternknoten.

## 4. Screen-Katalog

| ID | Name | Zweck | Rollen | Anforderungen | Zustände (Mockup / Text) | Ordner |
|---|---|---|---|---|---|---|
| UI-001 | Vorhabenliste | Vorhaben listen, öffnen, anlegen | Planer | REQ-005, -006, -072, -004 | default, empty (Mockup); loading, error (inkl. MSG-001, MSG-013), disabled (Text) | `screens/UI-001-project-list/` |
| UI-002 | Vorhaben anlegen (Dialog) | Titel/Auftrag erfassen | Planer | REQ-005 | default (Mockup); loading, error, validation (Text/Muster) | `screens/UI-002-create-project/` |
| UI-003 | Arbeitsbereich (drei Spalten: Baum, Chat, Ergebnis) | Baum bearbeiten, Knoten mit Chat und Ergebnis | Planer | REQ-007–016, -017–024, -027–030, -036, -041–046, -048, -049, -061, -069, -071, -073, -074, -075, -076, -077 (v0.5) | Entwurf 0.5 (`redesign/UI-003-*.png`): default (1440/1280), more-menu, use-in-result-menu, empty, error, permission, summarizing, read-only, server-down, collapsed, narrow.800 (Mockup); loading, Ergebnis-Schublade < 1024 px, success (Text). Stand 0.4.8: `screens/UI-003-workspace/*.png` | `screens/UI-003-workspace/` |
| UI-004 | Ergebnis lesen und bearbeiten (Dialog L, seit Entwurf 0.5; vorher Seite „Ergebnis bearbeiten“) | Ergebnis groß lesen, als Markdown bearbeiten, als Concept oder Fixed plan speichern, Ergebnisbearbeitung verwerfen | Planer | REQ-041–046, -073, -003, -075 (v0.5) | Entwurf 0.5: Lesen, Bearbeiten, Rückfrage „Discard draft“ (Mockup `redesign/UI-004-*.png`); loading, empty, error, validation, disabled, read-only, server-down, Vollbild < 1024 px, success (Text). Stand 0.4.8: Mockup `default` | `screens/UI-004-result-editor/` |
| UI-005 | Unterpunkt-Vorschläge (Dialog M, seit Entwurf 0.5) | Vorschläge prüfen, ändern, übernehmen, verwerfen | Planer | REQ-037–040 | Entwurf 0.5: default (Mockup `redesign/UI-005-suggestions-dialog.png`); „Discard“ je Vorschlag, „Discard all“-Rückfrage, loading, empty, error, validation (Text) | `screens/UI-005-suggestions/` |
| UI-006 | Knoten-Formular (Dialog) | Knoten anlegen, umbenennen, Auftrag ändern | Planer | REQ-011–013 | default, validation (Mockup); loading, error (Text) | `screens/UI-006-node-form/` |
| UI-007 | Knoten löschen (Dialog) | Folgen zeigen, bestätigen | Planer | REQ-015 | default (Mockup); loading, error (Text) | `screens/UI-007-delete-node/` |
| UI-008 | Kontext anzeigen (Panel) | gesendeten Kontext lesen | Planer | REQ-036 | default (Mockup); loading, error (Text) | `screens/UI-008-context/` |
| UI-009 | Datenabfluss-Hinweis (Dialog M) | Bestätigung vor erster KI-Anfrage; Ansicht | Planer | REQ-030 | Entwurf 0.5: aufgeklappt, zugeklappt (Mockup `redesign/UI-009-data-notice*.png`); Ansichtsmodus, loading, error (Text) | `screens/UI-009-data-notice/` |
| UI-010 | Ergebnisentwurf ersetzen (Dialog S) | Ersetzen bestätigen (Zusammenfassung; Variante „Replace with the chat answer?“ bei „Use in result“) | Planer | REQ-073, -075 (v0.5) | default (Mockup, Stand 0.4.8); Variante „Replace with chat answer“ (Mockup `redesign/UI-010-replace-with-chat-answer.png`) | `screens/UI-010-replace-draft/` |
| UI-011 | Vorhaben nicht lesbar (Dialog) | Ursache und nächster Schritt | Planer | REQ-072 | default (Mockup) | `screens/UI-011-project-unreadable/` |

Zählregel: UI-001 bis UI-011 sind stabil; keine zurückgezogenen IDs.

## 5. Interaktion, Zustände und Meldungen

**Querschnittsregeln.**
- *Validierung:* beim Absenden, Fehlertext unter dem Feld (Symbol + Text, `aria-describedby`), Fokus auf das erste fehlerhafte Feld, Eingaben bleiben. Titel: Pflicht, nach Trim 1–200 Zeichen („A title is required.“ / „The title can be at most 200 characters.“); Ergebnis: nicht leer („The result cannot be empty.“); Chat: leer → „Send“ deaktiviert.
- *Feedback:* Banner (bleibt, `role=alert`/`status`), Toast nur für flüchtigen Erfolg (6 s, schließbar), Dialoge modal. Fehler nennen Ursache und nächsten Schritt und enthalten keine Inhaltstexte aus dem Plan.
- *Eingaben bleiben immer erhalten* bei Fehlern (REQ-003, -069, -071, -074).
- *Einzelne KI-Anfrage (REQ-069):* Solange eine läuft, zeigt der Baum „AI running“ am betroffenen Knoten; „Send“, „Suggest sub-items“ und „Summarize with AI“ in jedem Knoten sind `aria-disabled` und erklären beim Aktivieren per MSG-003, warum nichts passiert; alle Funktionen ohne KI bleiben nutzbar.
- *Bestätigung vor Zerstörung:* nur beim Löschen (UI-007), Ersetzen eines Entwurfs (UI-010) und Verwerfen geänderter Texte.
- *Zwei Zustände, die das ganze Fenster betreffen:* **„read-only“** (Vorhaben von außen geändert, MSG-005; REQ-074; `PLAN.md` zählt nicht) und **„server-down“** (Ramifold beendet, MSG-013). Beide zeigen ein dauerhaftes Banner, lassen Eingaben stehen und deaktivieren alle Aktionen, die etwas ändern bzw. Ramifold brauchen; Beschreibung in `screens/UI-003-workspace/screen.md`.
- *Kein Live-Abgleich zwischen Fenstern:* Kein Zustand, keine Meldung und keine Aktion setzt voraus, dass ein zweites Fenster Änderungen sofort sieht; Nachführen geschieht beim erneuten Öffnen des Vorhabens oder Knotens bzw. mit „Check again“ (MSG-011). Ausnahme nach Vorgabe: die Anzeige „AI running“ (REQ-019); andere Fenster bekommen nur die Ereignisse „gestartet“ und „beendet“ (nie Teiltext) und zeigen „AI request running in <Nr> <Titel>“. Die Erkennung einer Änderung von außen läuft beim Speichern sowie beim Öffnen von Vorhaben und Knoten (nur lesend), nicht live.
- *Tastatur:* Strg/Cmd+S speichert im Editor als „Concept“ (A-UX-12); Strg/Cmd+Enter sendet mehrzeilige Formularfelder; **seit Entwurf 0.5 sendet Enter im Chat und in einzeiligen Formularen (UI-002, UI-006), Umschalt+Enter = Zeilenumbruch (A-UX-24; ersetzt die frühere Regel „Strg/Cmd+Enter im Chat“)**; ESC schließt Dialoge (UI-004 behält dabei die Ergebnisbearbeitung).

**Meldungen (Wortlaut, englisch).**
*Symbole der Meldungen (vollständige Icon-Tabelle: `DESIGN.md`, Abschnitt Icons):* Fehlerbanner (MSG-001, -002, -004, -005, -013, -015, -016) `circle-x`; Warnbanner (MSG-003, -007, -009) `triangle-alert`; Info-Banner (MSG-011) `info`; Erfolgsbanner MSG-010 und Toasts **kein Symbol**; Systemzeile MSG-008, Abweisungsseite MSG-014 und Terminal-Meldungen kein Symbol; Marken an Nachrichten: „incomplete“ (MSG-007), „not sent“ und „not saved“ (MSG-012) `circle-x`, „aborted“ `circle-slash`.

| ID | Wo | Typ | Text |
|---|---|---|---|
| MSG-001 | Banner nach Start / bei KI-Anfrage | Fehler | Vier Varianten, je mit Ursache und nächstem Schritt, Funktionen ohne KI bleiben nutzbar (AC-REQ-004-04). **Beim Start, nicht gefunden (KL-03):** „Claude Code was not found. Install Claude Code, then send your message again. If Ramifold still cannot find it, start Ramifold again from a new terminal. Planning without AI still works.“ (Ramifold prüft vor jeder Anfrage erneut; ein Neustart ist nicht zwingend.) · **nicht installiert (bei Anfrage):** „Claude Code is not installed. Install Claude Code, then send your message again. If Ramifold still cannot find it, start Ramifold again from a new terminal.“ · **zu alt (eigener Zustand, Start und Anfrage; kein Neustart nötig):** „Claude Code is too old. Ramifold needs version v2.1.248 or newer. Planning without AI still works. To use AI, open a terminal and run "claude update", then send your message again.“ · **nicht angemeldet (ein Zustand, gilt auch für abgelaufene Anmeldung; kein Neustart):** „Claude Code is not signed in. Open a terminal, run "claude" and sign in, then send your message again.“ „Anmeldung fehlgeschlagen“ ist kein Ramifold-Zustand. Der Neustart-Hinweis bleibt nur bei „nicht gefunden/installiert“ (Suchpfad des Terminals), dort als Rückfall („If Ramifold still cannot find it …“) nach „Install … send your message again“ (KL-03). Ramifold prüft die Version vor jeder Anfrage erneut, solange der Befund negativ ist. **Wo der Befund erscheint:** ein neuer Befund sofort im Fenster, das die Anfrage gestellt hat; andere Fenster erst beim nächsten Laden der Seite. Bei „nicht installiert“ und „zu alt“ ist „Send“ nicht gesperrt: der Versuch endet vor dem Speichern mit dieser Meldung, die Nachricht bleibt im Feld. Bei „nicht angemeldet“ und bei einem nicht startenden Claude Code ist die Nachricht schon gespeichert: Marke „not sent“ mit Ursache und „Send again“ (UI-003). |
| MSG-002 | Banner / im Dialog | Fehler | „Your change was not saved. Cause: <cause>. Your input is still here; you can try again.“ `<cause>` ist der Kurztext aus der Teiltabelle „Ursachen beim Speichern“ (KL-01: `no_permission`, `read_only_file_system`, `disk_full`, `file_system_error`). **Unerwartete Fehler** (auch unerwartete Serverfehler und zu große Eingaben über 10 MiB) zeigen dieselbe Meldung mit dem Kurztext von `unknown`: „An unknown error occurred. Details are in the terminal and the error log.“ (KL-04). |
| MSG-003 | Banner | Warnung | „AI request running in <Nr> <Titel>. Your message was not sent.“ (bei Vorschlägen/Zusammenfassung: „…Your request was not sent.“) |
| MSG-004 | Banner | Fehler | „This node no longer exists. It was deleted in another window. Your text stays here so you can copy it.“ |
| MSG-017 | Banner (R-11, REQ-071 Regel 4) in UI-003 und UI-004 | Info | „This draft was discarded in another window. The node was reloaded. Your text stays here so you can copy it.“ (Button „Dismiss“; kein Zustand „Draft“ mehr) |
| MSG-005 | dauerhaftes Banner (Zustand „read-only“) | Fehler | „"<Vorhaben>" was changed outside Ramifold. What this window shows may be out of date. Nothing was saved, and this project is read-only until you restart Ramifold. Copy any text you want to keep now: restarting discards everything that is not saved, including the text in this window. Reloading this window is not enough. Then restart Ramifold in the terminal to load the changed version.“ (+ „Affected: <Nr> <Titel>“ falls zutreffend). Erscheint bei Erkennung beim Speichern, beim Öffnen des Vorhabens und beim Öffnen eines Knotens (CC-02); beim Öffnen bleibt der geladene Stand sichtbar, es wird nicht neu geladen. Dieselbe Meldung für jede weitere abgelehnte speichernde Aktion, auch „Export“. Eine Änderung nur an `PLAN.md` löst sie nicht aus. |
| MSG-007 | an der Nachricht + Banner (nur **Chat-Nachrichten**; Vorschläge und Zusammenfassung: MSG-015/-016) | Warnung | Marke „incomplete“ oder „aborted“ mit Ursache (Tabelle „Ursachen“ unten); Banner: „The AI answer is incomplete. Cause: <cause>. Your message is kept; use "Send again" to ask again.“ Bei „aborted“ (Planer hat gestoppt) kein Banner und kein „Send again“. Ohne Text vor dem Fehler (z. B. Netzwerk): KI-Nachricht „incomplete“ ohne Textkörper, nur mit Ursache. |
| MSG-008 | Systemzeile im Chat | Info | „Session was rebuilt from the saved chat history.“ |
| MSG-009 | Banner | Warnung | „The AI returned no usable suggestions. The plan is unchanged. Try again.“ (keine verwertbare Liste; bleibt MSG-009, nicht MSG-015) |
| MSG-015 | Banner (KL-02) | Fehler | **Unterpunkt-Vorschläge** gescheitert: „The AI request failed. Cause: <cause>. The plan is unchanged. Try again.“ **Bei Ursache `not_authenticated`** ersetzt der Schritt zur Anmeldung den Schlusssatz (H-01, AC-REQ-004-03): „The AI request failed. Cause: Claude Code is not signed in. The plan is unchanged. Open a terminal, run "claude" and sign in, then try again.“ Kein „Send again“. Nach „Stop“ (`aborted_by_planner`): **kein** Banner. `<cause>` = Kurztext aus der Tabelle „Ursachen“. |
| MSG-016 | Banner (KL-02) | Fehler | **Zusammenfassung** gescheitert: „The AI request failed. Cause: <cause>. Your draft and the saved result are unchanged. Try again.“ **Bei Ursache `not_authenticated`** ersetzt der Schritt zur Anmeldung den Schlusssatz (H-01, AC-REQ-004-03): „The AI request failed. Cause: Claude Code is not signed in. Your draft and the saved result are unchanged. Open a terminal, run "claude" and sign in, then try again.“ Kein „Send again“. Leere oder unbrauchbare Zusammenfassung: dasselbe Banner mit dem Kurztext von `unusable_result` („The AI answer was not in the expected format.“). Nach „Stop“: **kein** Banner. |
| MSG-010 | Banner (success) | Erfolg | „Exported to <Pfad>. Each export overwrites this file.“ (Button „Dismiss“). Verspricht kein Sperren: `PLAN.md` ist abgeleitet und gehört nicht zu den Plandaten (CC-03). |
| MSG-011 | Banner | Info | „This result is being edited in another window. If you closed that window just now, it can take a moment (up to about 15 seconds) until you can edit here.“ + Button „Check again“ (prüft neu, ohne Neuladen). Bearbeiten/Zusammenfassen deaktiviert, Text „being edited in another window“. Es gibt keinen Live-Abgleich: der Hinweis verschwindet erst nach „Check again“ oder erneutem Öffnen des Knotens. |
| MSG-012 | an der eingehenden Antwort | Warnung | Marke „not saved“; die Antwort wird angezeigt, aber nicht gespeichert (REQ-074); das Banner MSG-005 steht bereits (Zustand „read-only“) |
| MSG-013 | dauerhaftes Banner ganz oben im Fenster (über Kopfzeile, `role="alert"`, nicht schließbar) | Fehler | „Ramifold is no longer running. Start it again in the terminal, then reload this window or open the address it shows. This window does not reconnect by itself, even if Ramifold starts again on the same port. Text you typed stays in this window; copy it before you reload or close it.“ Zustand „Server nicht erreichbar“: Das Fenster **bleibt** in diesem Zustand (kein stilles Wiederverbinden, CC-11); weiter nur durch Neuladen bzw. Öffnen der angezeigten Adresse. Eingaben bleiben stehen, solange das Fenster offen ist; alle Aktionen, die Ramifold brauchen, sind `aria-disabled`; bereits geladene Inhalte bleiben lesbar. Ungespeichertes ist nach dem Neuladen verloren (REQ-073). |
| MSG-014 | Abweisungsseite für jede Host-Angabe außer `127.0.0.1` und `localhost` (CC-09) | Fehler | Schlichte Seite **ohne Ramifold-Layout, ohne Skripte, ohne Daten**, nur ein Absatz englischer Text: „This address is not allowed. Open the address shown in the terminal.“ Seitentitel „Address not allowed“. `http://localhost:<port>` ist zulässig, das Terminal nennt weiter `127.0.0.1`. |

**Ursachen (CC-12).** Der Kurztext steht an der Marke bzw. in „Cause: <cause>“ von MSG-007/-015/-016. Abschließende Liste der 14 KI-Codes (Baseline v0.3, Abschnitt 9); die Ursachen beim Speichern (MSG-002) stehen in der Teiltabelle darunter und zählen nicht zu diesen 14; kein Code gibt es für „Sitzung neu aufgebaut“ (MSG-008) und „Knoten gelöscht“ (MSG-004).
| Code | Kurztext (englisch) | Marke / Wo |
|---|---|---|
| `agent_not_found` | Claude Code was not found or could not be started. | vor dem Speichern: MSG-001, Nachricht im Feld; beim Prozessstart: „not sent“ |
| `agent_too_old` | Claude Code is too old (needs v2.1.248 or newer). | MSG-001, Nachricht im Feld |
| `not_authenticated` | Claude Code is not signed in. | „not sent“ + MSG-001; bei Vorschlägen und Zusammenfassung MSG-015/-016 mit dem Schritt zur Anmeldung (H-01) |
| `network` | There is no connection to the AI provider. | „incomplete“ (ggf. ohne Text) |
| `usage_limit` | The usage limit of the AI provider was reached. | „incomplete“ |
| `provider_error` | The AI provider reported an error. | „incomplete“ |
| `agent_exited` | Claude Code stopped unexpectedly. | „incomplete“ |
| `agent_protocol` | Ramifold could not understand the output of Claude Code. | „incomplete“ |
| `timeout` | Claude Code did not respond in time and was stopped. | „incomplete“ |
| `instance_stopped` | Ramifold was stopped during the request. | „incomplete“ (beim nächsten Laden) |
| `unusable_result` | The AI answer was not in the expected format. | nur Vorschläge und Zusammenfassung: Vorschläge: MSG-009 (keine verwertbare Liste); Zusammenfassung: MSG-016; Plan/Ergebnis unverändert |
| `aborted_by_planner` | You stopped the request. | „aborted“ |
| `external_change` | The project was changed outside Ramifold. | nur im Fenster: „not saved“ (MSG-012) |
| `unknown` | An unknown error occurred. Details are in the terminal and the error log. | „incomplete“; auch in MSG-002 bei unerwarteten Fehlern (KL-04) |

**Ursachen beim Speichern (KL-01).** Sie stehen in „Cause: <cause>“ von MSG-002 (nicht an Chat-Nachrichten). Vier Ursachen:
| Code | Kurztext (englisch) | Wo |
|---|---|---|
| `no_permission` | Ramifold has no permission to write to the project folder. | MSG-002 |
| `read_only_file_system` | The project folder is on a read-only file system. | MSG-002 |
| `disk_full` | The disk is full. | MSG-002 |
| `file_system_error` | A file system error occurred. Details are in the terminal and the error log. | MSG-002 |

**Terminal-Ausgaben (nur Text, englisch, keine Mockups).**
| ID | Anlass | Text |
|---|---|---|
| TERM-001 | Start (REQ-001) | `Ramifold is running for <Projektordner>` / `Open http://127.0.0.1:<port> in your browser.` (`http://localhost:<port>` funktioniert ebenso; das Terminal nennt `127.0.0.1`) |
| TERM-002 | Startfehler Ordner (REQ-002) | `Cannot start: <Pfad> does not exist.` / `… is not a folder.` / `… is not writable.` |
| TERM-003 | Zweiter Start (REQ-070) | `Ramifold is already running for <Projektordner> at http://127.0.0.1:<port>.` |
| TERM-004 | Claude Code fehlt (REQ-004) | `Warning: Claude Code was not found. AI features will not work until it is installed.` |
| TERM-005 | Claude Code zu alt (REQ-004) | `Warning: Claude Code is too old (need v2.1.248 or newer). Run "claude update". AI features will not work until then.` |
| TERM-006 | Node.js zu alt (CC-08) | `Cannot start: Node.js <gefunden> is too old (need v24 or newer).` Beispiel: `Cannot start: Node.js v22.1.0 is too old (need v24 or newer).` |
| TERM-007 | Port ungültig (CC-08) | `Cannot start: "<Wert>" is not a valid port. Use a whole number from 0 to 65535.` |
| TERM-008 | Ausdrücklich angegebener Port belegt (CC-08) | `Cannot start: port <Port> is already in use. Choose another port, or start without a port and Ramifold picks a free one.` Ohne Angabe weicht Ramifold still auf einen freien Port aus (keine Meldung). |
| TERM-009 | Sperre durch hängendes Ramifold (CC-08) | `Cannot start: a Ramifold process (PID <pid>) for <Projektordner> is still running but does not respond. End that process, then start Ramifold again.` Ist der Prozess kein Ramifold, übernimmt Ramifold die Sperre still. |
| TERM-010 | Ramifold-Daten beschädigt (CC-04) | `Cannot start: the Ramifold data is damaged: <Pfad>. Ramifold changed nothing. Restore the file (for example with Git), then start Ramifold again.` Gilt auch, wenn `area.json` fehlt, obwohl `.ramifold/plans/` existiert. |
| TERM-011 | Von neuerer Ramifold-Version angelegt (CC-04) | `Cannot start: the Ramifold data in <Pfad> was created by a newer Ramifold version. Update Ramifold, then start it again.` |
| TERM-012 | Simulierter Modus (CC-08) | Zusätzlich zu TERM-001 beim Start: `Simulated mode: AI answers are simulated and do not come from a real AI.` Die Oberfläche zeigt die Marke „Simulated AI“ (UI-001, UI-003). |
| TERM-013 | Unerwarteter Fehler beim Start (KL-04) | `Cannot start: an unexpected error occurred (<code>). Details are in the error log if Ramifold could write it.` |
Port und Adresse legt der Software Architect fest. Ramifold prüft die Version beim Start und vor jeder KI-Anfrage, solange der Befund negativ ist. TERM-006 bis TERM-011 brechen den Start ab; die Reihenfolge der Prüfungen steht in der Baseline v0.3, Abschnitt 9. TERM-013 gilt für unerwartete Fehler beim Start. Die allgemeine Meldung in UI-001.error bleibt für Unerwartetes nach dem Start (Liste nicht ladbar); unerwartete Fehler beim Speichern zeigen MSG-002 mit `unknown`; die Ursachen von TERM-010/-011 haben keinen Zustand in der Oberfläche.

## 6. Responsive Verhalten und Barrierefreiheit

**Geräte.** Nur Desktop/Laptop ab 1280 px (REQ-067); Smartphone/Tablet nicht unterstützt. Breakpoint: **1024 CSS-px** – darunter (insbesondere bei Browser-Zoom ≥ 125 % auf 1280-px-Fenstern) wird der Baum zum aufklappbaren Bereich („Show plan“/„Hide plan“; Anfangszustand **offen**, Schaltfläche „Hide plan“, nur im Fenster, nicht gespeichert, bleibt beim Knotenwechsel), der Arbeitsbereich einspaltig, UI-004 stapelt Quelltext und Vorschau, Dialoge füllen die Breite abzüglich 16 px. Text in rem, damit Browser-Textvergrößerung greift; Markdown-Tabellen/Codeblöcke scrollen horizontal im eigenen Bereich; lange Titel umbrechen im Knotenkopf und werden im Baum gekürzt (Tooltip, voller Titel im Kopf).

**Erfüllung der sechs WCAG-2.2-AA-Kriterien aus REQ-062.**
| Kriterium | Wie das Design es erfüllt | Evidenz / Prüfung |
|---|---|---|
| 1.4.3 Kontrast (Minimum) | Alle Text-/Hintergrundpaare ≥ 4,5:1, UI-Komponenten ≥ 3:1 | berechnet in `DESIGN.md` (Look „Werkbank“: Text 16,5; Sekundärtext 7,6; Primärbutton 7,2; Rand 4,9; Fehler 6,6; Statussymbole im Baum 5,8 bis 6,6). Mockups sind kein Beleg; automatisierte Prüfung bei Umsetzung |
| 1.4.4 Textgröße ändern | rem-Einheiten, Layout reflowt bei < 1024 px (siehe oben), keine festen Höhen für Text | manueller Zoom-Durchlauf 200 % (Chrome/Firefox) bei Umsetzung (REQ-062) |
| 2.1.1 Tastatur | Alle Aktionen per Tastatur: Baum nach ARIA-Tree-Muster (Pfeile, Home/End, Enter), „Move up/Move down“ statt Drag-and-drop, Dialoge mit Fokus-Falle und ESC, Enter sendet im Chat und in einzeiligen Feldern (Entwurf 0.5; Strg/Cmd+Enter nur noch für mehrzeilige Felder) | je Screen im Abschnitt „Responsive und Barrierefreiheit“ |
| 2.4.3 Fokus-Reihenfolge | Reihenfolge folgt Lesereihenfolge: Kopfzeile → Baum → Knotenkopf → Banner → Result → Chat → Eingabe → Aktionen; Dialoge: Titel/erstes Feld → Aktionen; Fokus kehrt zum Auslöser zurück | `screen.md` UI-003 |
| 2.4.7 Fokus sichtbar | 2 px Fokusrahmen (#0B57D0) mit 2 px Abstand an allen Bedienelementen, nie entfernt | `DESIGN.md` |
| 4.1.2 Name, Rolle, Wert | Semantische Elemente (`button`, `table`, `dialog`, `tree`, `log`), sichtbare Labels, `aria-expanded/selected/disabled/invalid/busy`; Statussymbole mit zugänglichem Namen (`aria-label`, Tooltip), Zustandsmarken als Text; Warn- und Fehlerbanner `role=alert`, Info/Erfolg `role=status` | `screen.md` je Screen |
Zusätzlich: Information nie nur durch Farbe (Status im Baum = Symbol mit unterschiedlicher Form und zugänglichem Namen, in der Pille Symbol + Wort; Auswahl = Balken; Fehler = Symbol + Text); Animationen nur dezent, bei `prefers-reduced-motion` aus. Volle AA-Konformität ist nicht zugesagt (A-07).

## 7. Komponenten und visuelle Hinweise
Look und Design-System: `DESIGN.md` (**vom Owner gewählt am 2026-11-24, Look „Werkbank“**; Auswahl und Alternativen in `looks/looks.md`). Mockup-Stylesheet: `mockups/base.css`. Wiederverwendete Muster: Baumzeile mit Statussymbol, Statuspille, Banner (info/warn/error/success), Toast, modaler Dialog (Standard/Alert), Formularfeld mit Label/Fehlertext, Karte (Vorschlag), Chat-Nachricht mit Zustandsmarke, Markdown-Darstellung, Seitenpanel (Kontext). Umsetzung: React mit React Aria Components ohne Fertig-Bibliothek mit eigenem Look; die Tokens aus `DESIGN.md` werden CSS Custom Properties (ADR-001, `ui-constraints` v3). Ob jede Komponente damit machbar ist, beurteilt der Software Architect im Cross-Check.

## 8. Machbarkeit und Übergabehinweise
- **`ui-constraints` v3 (Revision `40c3d77d-5c9d-428f-bb02-cb564c6123db`) und Baseline v0.3 gelesen und abgeglichen**, einschließlich der 13 „Entscheidungen für den Designer“ (Handoff MAR-1379). Übernommen: lokale SPA, React + TypeScript, React Aria Components (Baum als `Tree`, ARIA-Baummuster *treegrid*, Dialoge, Listen), Design-Tokens als CSS Custom Properties; ein Farbschema (hell); 1280 px Mindestbreite und einklappbarer Baum bei 200 % Zoom; kein Login, eine Rolle; Streaming per SSE mit unvollständigem Markdown, Textteile nur an das auslösende Fenster; kein Live-Abgleich zwischen Fenstern; Bearbeitungssperre endet verzögert (MSG-011); Markdown ohne HTML und ohne Bilder; Fehlerzustände MSG-001 (ohne Neustart nach `claude update`; „nicht angemeldet“ = „abgelaufen“), MSG-005 (Erkennung auch beim Öffnen), MSG-013 (ohne stilles Wiederverbinden); „not sent“ nach Variante D3a; 14 Ursachen-Codes; `localhost` zulässig (MSG-014); Schriften und Icons gebündelt ohne CDN (REQ-056, Baseline B2) – **in 0.4 geändert:** IBM Plex Sans 400/500/600/700 und IBM Plex Mono 400 (SIL OFL 1.1, woff2, Latin) statt Inter und JetBrains Mono; Lucide-Icons (ISC) als Inline-SVG statt Material Symbols; Lizenzprüfung und Bündelung beim Software Architect nachzuziehen (Delta-Cross-Check); Sortieren per Tastatur; kein Upload, kein Drag-and-drop.
- **Annahmen, die bleiben:** Echtzeit nur für Streaming (auslösendes Fenster) und die Ereignisse „gestartet/beendet“; Tastaturmuster des ARIA-Baums; Wortlaut der Schritte in MSG-001 ist mit KL-03 festgelegt.
- **Mockups (ab 0.4):** statisches HTML/CSS in `screens/<ID>/<Zustand>.html` und gerendertes PNG (Viewport 1366 px, 2026-11-24); das HTML ist nur visuelle Referenz, kein Umsetzungscode. `screen.md` ist verbindlich. Die Marke „Simulated AI“ ist als Textelement der Kopfzeile in `screen.md` beschrieben, im Mockup nicht gezeichnet.
- **Bekannte Mockup-Abweichungen:** je Screen in „Bekannte Abweichungen im Mockup“.
- **Cross-Check:** Befunde D1 bis D4, B2, B3 und CC-01 bis CC-13 sind in 0.3 aufgelöst (Übersicht im Changelog). Ein Delta-Check von CC-02, CC-03, CC-04 und CC-06 gegen den neuen Commit steht beim Product Owner.

### Ausblick Werkzeugfreigabe (nur Text, ADR-004; in 0.1 keine Bedienung, kein Screen, keine Platzhalter)
Der Owner-Hinweis (`gate-wie-hinweise`) und REQ-024 legen fest: In 0.1 wird von der Werkzeugfreigabe nichts gebaut. Dieser Abschnitt hält nur die Absicht fest, damit ein späterer Slice ohne Umbau anschließen kann; er ist kein Teil der Oberfläche von 0.1 und löst keine Umsetzung aus.
- **Geltungsbereich:** eine Grundrichtlinie je Projektordner, optional je Vorhaben; keine Richtlinie je Knoten.
- **Speicherort:** rechnerbezogen unter `.ramifold/local/tool-policy.json`, nie in Git (ein `git pull` darf keine Rechte freischalten).
- **Rückfrage:** vor jeder einzelnen ändernden oder ausführenden Aktion der KI, nur im Fenster, das die KI-Anfrage gestellt hat, mit Werkzeugname und Argumenten.
- **Gilt als abgelehnt:** bei Ablehnung, geschlossenem oder getrenntem Fenster, wenn kein Fenster verbunden ist, bei Zeitablauf, bei Abbruch der Anfrage und beim Beenden von Ramifold.
- **Zustände der Richtlinie:** „nicht freigegeben“, „freigegeben“, „freigegeben mit Bestätigung“. **Zustände einer Rückfrage:** offen, bestätigt, abgelehnt, abgelaufen, Fehler.
- **Ohne Auswirkung auf 0.1:** Die Kopfzeile, der Chat und UI-009 enthalten keinen Verweis darauf; es gibt keine Anzeige der Werkzeuge der KI (REQ-026 ist entfallen).

## 9. Traceability

| REQ | Flow | Screens | Anmerkung |
|---|---|---|---|
| REQ-001 | FLOW-001 | TERM-001, UI-001 (Projektordner im Kopf), MSG-014 (Adresse) | Terminal |
| REQ-002 | FLOW-001 | TERM-002, TERM-006 bis TERM-011, TERM-013 (Startfehler; TERM-013 unerwartet) | nur Terminal |
| REQ-003 | FLOW-002/-005 | MSG-002 in UI-002/-003/-004/-006/-007 (Ursachen beim Speichern, Teiltabelle KL-01; `unknown` bei Unerwartetem) | |
| REQ-004 | FLOW-001/-003 | MSG-001 (Varianten „nicht gefunden“, „zu alt“ v2.1.248, „nicht angemeldet“ = „abgelaufen“), MSG-015/-016 (Schritt zur Anmeldung, AC-REQ-004-03), TERM-004, TERM-005, UI-001, UI-003 | Funktionen ohne KI bleiben nutzbar (AC-REQ-004-04) |
| REQ-005 | FLOW-001 | UI-002 | |
| REQ-006 | FLOW-001 | UI-001 | |
| REQ-007, -008, -009, -010 | FLOW-002 | UI-003 | |
| REQ-011, -012, -013 | FLOW-002 | UI-003, UI-006 | |
| REQ-014 | FLOW-002 | UI-003 („Move up/down“) | |
| REQ-015 | FLOW-002 | UI-007 | |
| REQ-016 | FLOW-002 | keine eigene UI (Identität zeigt sich im Erhalt von Chat/Ergebnis in UI-003) | ohne UI |
| REQ-017, -018 | FLOW-003 | UI-003 | |
| REQ-019 | FLOW-003 | UI-003 (Laufanzeige, „AI running“) | |
| REQ-020, -021 | FLOW-003, FLOW-005 (Stop der Zusammenfassung) | UI-003 (Teilantwort, „Stop“ in der Chat-Laufanzeige; `UI-003.summarizing`, `summarizing.png`: „Stop“ im Abschnitt „Result“, AC-REQ-021-02, seit 0.4.8), UI-004 `disabled` | Should (OQ-09) |
| REQ-022, -023, -024 | FLOW-003 | keine eigene UI; Quellen erscheinen als Links in der Antwort (UI-003) | ohne UI |
| REQ-025 | – | Text in UI-009 | Should; keine eigene UI |
| REQ-027 | FLOW-003 | UI-008 (Anweisung im Kontext sichtbar) | |
| REQ-028 | FLOW-003 | UI-003 error, MSG-007, MSG-015, MSG-016, Tabelle „Ursachen“ (14 KI-Codes), „not sent“, „Send again“ | |
| REQ-029 | FLOW-003 | UI-003 error, MSG-008 | |
| REQ-030 | FLOW-008 | UI-009 (inkl. Zeilen zu `~/.claude/` und Websuche, CC-06; Entwurf 0.5: ein Satz mit allen Kategorien, Details aufklappbar) | |
| REQ-031–REQ-035 | FLOW-003 | UI-008 (Anzeige); Bildung ohne UI | |
| REQ-036 | FLOW-003 | UI-008 | |
| REQ-037, -038, -039, -040 | FLOW-004 | UI-005 | |
| REQ-041 | FLOW-005 | UI-003, UI-004, UI-010 | Entwurf 0.5: UI-004 als Dialog |
| REQ-042, -043, -044 | FLOW-005 | UI-004 | |
| REQ-075 (v0.5) | FLOW-005 | UI-003 („Use in result“, Menü), UI-004 (Bearbeiten-Modus, Marke „Unsaved changes“), UI-010 (Variante „Replace with the chat answer?“) | Entwurf 0.5; Freigabe mit Requirements-Delta v0.5 | AC-REQ-075-01 bis -16: siehe 11.7
| REQ-076 (v0.5) | – | UI-003 (Zähler „x of n fixed“ im Baumkopf) | AC-REQ-076-01 bis -10: siehe 11.7 |
| REQ-077 (v0.5) | – | UI-003 (Breite und Einklappzustand der Spalten, nur im Browser gemerkt) | AC-REQ-077-01 bis -12: siehe 11.7 |
| REQ-045 | FLOW-005 | keine eigene UI (Version entsteht beim Speichern, nur aktuelle Version sichtbar) | ohne UI |
| REQ-046 | FLOW-005 | UI-003 (Banner) | |
| REQ-048 | FLOW-003/-005 | UI-003, UI-004 (Markdown inkl. Bilddarstellung als Link, `DESIGN.md`) | |
| REQ-049 | FLOW-006 | UI-003 (Export, MSG-010; überschreibt `PLAN.md`, in „read-only“ abgewiesen) | |
| REQ-050, -051, -052 | – | keine UI (Ablage; Anleitung) | ohne UI |
| REQ-053, -054 | alle | Laden-/Laufzustände in `screen.md` (Zeiten) | |
| REQ-055, -056, -057, -058, -059, -060 | – | keine UI (REQ-060: Markdown ohne Skriptausführung, Abschnitt 8) | ohne UI |
| REQ-061 | FLOW-003/-005 | UI-003, UI-004: Markdown-Bilder werden nicht geladen, Link mit Alternativtext; Schriften und Icons gebündelt (`DESIGN.md`) | Darstellungsregel |
| REQ-056 | alle | MSG-013 (Server nicht erreichbar) ist kein Offline-Zustand; ohne Internet bleibt alles ohne KI nutzbar | |
| REQ-062 | alle | Abschnitt 6, `DESIGN.md`, `screen.md` je Screen | |
| REQ-063 | – | TERM nur Terminal; keine UI | ohne UI |
| REQ-064, -065, -066 | – | keine UI | ohne UI |
| REQ-067 | alle | Abschnitt 6 | |
| REQ-068 | alle | alle Oberflächentexte englisch | |
| REQ-069 | FLOW-003/-004/-005 | MSG-003, UI-003 | |
| REQ-070 | FLOW-001 | TERM-003, TERM-009 | nur Terminal |
| REQ-071 | FLOW-007 | UI-003 permission, MSG-004, MSG-011 (verzögerte Freigabe, „Check again“) | |
| (kein REQ) Ramifold beendet | FLOW-009 | MSG-013, UI-003 server-down | Zustand aus `ui-constraints` Abschnitt 5; keine eigene Anforderung |
| REQ-072 | FLOW-001 | UI-001, UI-011 (Ursachenliste, Pfad `.ramifold/plans/<planId>/nodes/<nodeId>.json`) | |
| REQ-073 | FLOW-005 | UI-004 (Auslöser, `disabled`, `summarizing.png`), UI-010, UI-003 („Draft“) | AC-REQ-073-06/-07 erreichbar seit 0.4.7 |
| REQ-074 | FLOW-007 | MSG-005, MSG-012, UI-003 read-only (ganzes Vorhaben; Erkennung auch beim Öffnen), UI-002/-004/-005/-006/-007 | `PLAN.md` ist abgeleitet und zählt nicht |
| REQ-019, REQ-069 (andere Fenster) | FLOW-007 | UI-003: nur „AI request running in <Nr> <Titel>“ ohne Teiltext | CC-07 |
| REQ-024 (Ausblick) | – | nur Text in Abschnitt 8 („Ausblick Werkzeugfreigabe“); keine UI | ohne UI |
Entfallene Anforderungen REQ-026 und REQ-047: kein Design. Nicht abgedeckte Anforderungen: keine.

## 10. Entscheidungen, Annahmen, offene Fragen, Changelog

| ID | Annahme / Entscheidung | Status | Wirkt in |
|---|---|---|---|
| A-UX-01 | Zweispalter Baum + Knoten statt getrennter Seiten | **abgelöst im Entwurf 0.5** durch drei Spalten (Abschnitt 11); bis zur Freigabe gilt v0.4.8 | UI-003 |
| A-UX-02 | „Save as fixed plan“ ohne zusätzliche Bestätigung | vorgeschlagen (kritisch) | UI-004 |
| A-UX-03 | **Abgelöst im Entwurf 0.5** (A-UX-21, Abschnitt 11: Knoten mit Ergebnisbearbeitung öffnet UI-003, Chat bleibt erreichbar). Bis zur Freigabe gilt v0.4.8: Chat beim Bearbeiten des Ergebnisses ausgeblendet; Folge seit 0.4.7: ein Knoten mit Ergebnisbearbeitung öffnet immer UI-004, daher sind Rename, Move up/down, Delete (Knoten), Suggest sub-items, Show context, Send und Chat erst nach Speichern oder „Discard draft“ erreichbar | vorgeschlagen (kritisch) | UI-004 |
| A-UX-04 | Entwürfe/Eingaben bleiben beim Navigieren im Fenster; Browser-Rückfrage bei Neuladen | vorgeschlagen (kritisch) | UI-003, UI-004 |
| A-UX-05 | Titel/Auftrag bleiben änderbar, wenn das Ergebnis in anderem Fenster bearbeitet wird; „Überschrift“ (REQ-071 Beispiel 2) = Ergebnistext | Auslegung | UI-003 |
| A-UX-06 | „Move up/Move down“ statt Drag-and-drop | vorgeschlagen | UI-003 |
| A-UX-07 | Vorhabenliste aufsteigend nach Anlagedatum | vorgeschlagen | UI-001 |
| A-UX-08 | Baum 320 px fest | **abgelöst im Entwurf 0.5**: 260 px, einklappbar (A-UX-22) | UI-003 |
| A-UX-09 | „Accept all“ blockiert bei ungültigem Titel | Auslegung | UI-005 |
| A-UX-10 | Export ohne Rückfrage; Banner mit Pfad | vorgeschlagen (kritisch) | UI-003 |
| A-UX-11 | Datenabfluss-Hinweis mit Checkbox; Zugang über Kopfzeile | vorgeschlagen (kritisch) | UI-009 |
| A-UX-12 | Zusätzliche Elemente, die in den Requirements nicht wörtlich stehen, aber Anforderungen bedienbar machen: Strg/Cmd+S speichert als „Concept“, „Check again“ (MSG-011), Marke „Read-only“ in der Kopfzeile, Bildsymbol an Markdown-Bildlinks, „Move up/down“, „Back to node“/„Show suggestions (n)“, Marke „Draft“, Hinweis „unsaved AI draft“ + „Review AI draft“, „Show plan/Hide plan“ bei Zoom, Projektordner im Kopf von UI-001 | zur Prüfung durch den Product Owner | UI-001, UI-003, UI-004, UI-005 |
| A-UX-13 | Im Zustand „read-only“ bleiben Vorhaben-Liste, Anlegen eines **anderen** Vorhabens, Lesen, Kontext und Datenabfluss-Hinweis nutzbar; alles Ändernde einschließlich „Discard“ von Entwürfen ist deaktiviert (AC-REQ-074-06: andere Vorhaben sind nicht betroffen) | Auslegung | UI-003 |
| A-UX-14 | Das Fenster bleibt nach MSG-013 im Zustand „server-down“ und verbindet nicht von selbst neu (CC-11); weiter durch Neuladen bzw. Öffnen der Adresse (Port kann wechseln) | festgelegt (Baseline v0.3) | UI-003 |
| A-UX-15 | „not sent“ nur bei gespeicherter, von Claude Code abgewiesener Nachricht (D3a); „Send again“ schickt dieselbe Nachricht, nur an der jüngsten Nachricht des Chats | festgelegt (Architect) | UI-003 |
| E-UX-01 | „Send again“ auch an unvollständigen KI-Antworten (`incomplete`), nicht bei `aborted` | Entscheidung Designer | UI-003 |
| E-UX-02 | Marke „Simulated AI“ in der Kopfzeile im simulierten Modus | Entscheidung Designer | UI-001, UI-003 |
| A-UX-16 | Seitentitel `<Vorhabentitel> – <Ordnername> – Ramifold` bzw. `Projects – <Ordnername> – Ramifold`; Präfix „Stopped – “ bei „server-down“; Symbol überall gleich (CC-13) | Entscheidung Designer | UI-001, UI-003 |
| A-UX-17 | „Nicht angemeldet“ und „abgelaufen“ sind ein Zustand mit einer Meldung; kein Neustart nach `claude update` (D1, CC-05) | festgelegt (Architect) | MSG-001, UI-003 |
| A-UX-18 | Erkennung einer Änderung von außen auch beim Öffnen von Vorhaben und Knoten; `PLAN.md` zählt nicht; Export überschreibt `PLAN.md` vollständig (CC-02, CC-03) | festgelegt (Architect, Auslegung Product Owner) | UI-003, MSG-005, MSG-010 |

**Offene Fragen:** (1) Owner: Editor und Chat gleichzeitig? (Briefing). (2) Owner/OQ-09: Should-Funktionen bleiben? (3) Software Architect: Erkennung von „Ramifold läuft nicht mehr“ im Browser, Name des Ramifold-Bereichs (OQ-07, Beispielpfade in Mockups). (4) OQ-01 (Anmeldeart von Claude Code): UI-009 bleibt neutral. (5) Product Owner: Wunsch nach HTML-Exporten (technisch derzeit nicht möglich).

**Changelog.**
- 0.4.8 (2026-12-06, MAR-1970, Anlass Issue #115; Klarstellung innerhalb REQ-021, Requirements v0.4 unverändert, keine neuen Screens, IDs oder Flows): UI-003 erhält im Abschnitt „Result“ das Laufanzeige-Banner der Zusammenfassung mit „Stop“ (nur im auslösenden Fenster; Fokus vor und nach Abbruch festgelegt; Abbruch ohne Banner, Ergebnis unverändert); neuer Zustand `UI-003.summarizing` mit Bild `summarizing.png`; Verhalten in `read-only` (Stop bleibt bedienbar) und `server-down` (Laufanzeige endet, MSG-013) festgehalten; UI-004 `disabled` verweist auf denselben Ablauf; `DESIGN.md` Icon-Tabelle (Zeile „KI läuft“). Geändert: `UI-003/screen.md`, `UI-004/screen.md`, `DESIGN.md`, `uiux-design.md`, `briefing-delta-v0.4.8.md`, `UI-003/summarizing.html|png`.
- 0.4.7 (Klarstellungen aus dem Cross-Check, D-1/D-2; 2026-12-02, MAR-1905; Version bleibt 0.4.7, keine neuen Screens, IDs, Flows oder Mockup-Änderungen): D-1 Direktstart aus UI-004 nur, wenn für den Knoten kein KI-Entwurf besteht; ein KI-Entwurf zählt als zu ersetzender Inhalt, auch wenn der Editor den gespeicherten Text zeigt (REQ-073 Regel 2). D-2 `DESIGN.md` Icon-Tabelle: Laufanzeige-Banner in UI-004 `disabled` (Info-Fläche, `loader-circle` in `info-text`, mit „Stop“) in der Zeile „KI läuft“.
- 0.4.7 (2026-12-02, MAR-1895, Änderungsantrag MAR-1885; Design-Klarstellung innerhalb REQ-073, Requirements v0.4 unverändert, keine neuen Screens, IDs oder Flows): (1) UI-004 erhält die Aktion „Summarize with AI“ (Fußleiste, `sparkles`), die UI-010 öffnet, wenn Ungespeichertes ersetzt würde (bei leerem Feld oder unverändertem gespeichertem Text startet die Anfrage direkt; Korrekturrunde 2, MAR-1900). Folge von (2): Knotenaktionen aus UI-003 sind bei bestehender Ergebnisbearbeitung nicht erreichbar (A-UX-03). (2) Ein Knoten mit Ergebnisbearbeitung in diesem Fenster öffnet beim erneuten Öffnen UI-004 (sonst UI-003). (3) UI-004 `disabled` ausformuliert (Laufanzeige mit „Stop“, Ende bei Eingang/Fehler/Stop, Fokus); UI-010 kehrt in die Ursprungsansicht zurück. (4) Mockups: `UI-004/default.png` neu (Button), `UI-004/summarizing.png` neu. (5) FLOW-005, Traceability REQ-073.
- 0.4.6 (2026-11-25, MAR-1411, auf Anlass MAR-1410; H-01, H-08; keine Verhaltensänderung, keine neuen IDs, Elemente, Screens, Flows, Zustände oder Icons, keine Änderung an Mockups oder PNGs): (1) H-01: bei Ursache `not_authenticated` nennen MSG-015 und MSG-016 den Schritt zur Anmeldung statt „Try again.“ (AC-REQ-004-03), Tabelle „Ursachen“ ergänzt; A-UX-17 unberührt (gleicher Schritt wie MSG-001). (2) H-08: `UI-003/screen.md` Responsive: „und beim Wechsel des Knotens“ gestrichen, es gilt „bleibt beim Knotenwechsel erhalten“ (`DESIGN.md` und Geräte waren schon eindeutig). Geändert: `uiux-design.md` (Kopf, Briefing, MSG-015, MSG-016, Tabelle „Ursachen“, Änderungsliste), `UI-003/screen.md` (Zeilen „Suggest sub-items“, „Summarize with AI“, Responsive), `UI-005/screen.md` (Zeile `error`).
- 0.4.5 (2026-11-25, MAR-1407; FIND-028): Klarstellung FIND-028 (MAR-1406), keine Verhaltensänderung des Designs, keine neuen IDs, Elemente oder Flows, keine Änderung an Mockups oder PNGs. (1) Anfangszustand der Planspalte unter 1024 px ist „offen“ („Hide plan“, `aria-expanded="true"`, nur im Fenster, bleibt beim Knotenwechsel; REQ-062 / WCAG 1.4.4). (2) Warnbanner MSG-003, MSG-007, MSG-009 haben `role="alert"` wie Fehlerbanner; Erfolg und Info `role="status"`. Geändert: `DESIGN.md` (Feedback, Zeile Planspalte), `UI-003/screen.md` (Responsive und Barrierefreiheit), `uiux-design.md` (Kopf, Geräte, WCAG-Zeile 4.1.2, Änderungsliste).
- 0.4.4 (2026-11-25, MAR-1403; DL-04; keine Verhaltensänderung, keine neuen IDs, Elemente oder Flows): `DESIGN.md` Icon-Tabelle vollständig. Die drei Lücken: (a) Warnbanner MSG-003/-007/-009 `triangle-alert` in warning-text (eigene Zeile); (b) Erfolgsbanner MSG-010 und Toasts kein Symbol (`circle-check` bleibt „Fixed plan“); (c) Marke „not saved“ (MSG-012) `circle-x` in die Aufzählung der Marken und die Fehlerzeile. Zusätzlich gefunden und behoben: Fehlerbanner jeweils einzeln benannt (auch UI-001 „Liste nicht ladbar“, Dialog-Banner UI-002/-006/-007/-009, UI-008 Fehlertext `circle-x`); Info-Banner einzeln benannt (MSG-011, Rückfluss-Hinweis, KI-Entwurf-Hinweise); Banner-Symbolfarbe = Textfarbe des Banners (statt Token `info`/`error`); Farbe der Marke „Not readable“ an das Mockup angeglichen (error-text auf error-bg statt „warning“); Laufanzeige „AI request running …“ `loader-circle`; Brotkrumen-Trenner `chevron-right` als dekorative Ausnahme (im Mockup vorhanden, stand nicht in der Tabelle); „Show plan“/„Hide plan“ `chevron-right`/`chevron-down`; Absatz „Bewusst ohne Symbol“ (Toasts, MSG-008, MSG-014/TERM, Lade- und Wartetexte, Leerzustände, Hinweistexte, „You“, Köpfe von UI-002/-005/-006/-008/-009, Text-Schaltflächen, Links, Checkbox, Favicon). `screen.md`: UI-001, -002, -003 (neuer Abschnitt „Symbole der Meldungen“), -004, -005, -006, -008, -009 nennen die Symbole je Zustand. Absatz „Symbole der Meldungen“ vor der Meldungstabelle. Mockups, PNGs und `mockups/icons.svg` unverändert (alle genutzten Symbole sind schon enthalten, kein neues Symbol). Betroffene Komponenten: `Banner` (Symbol nach Art, Erfolg ohne), `StatusBadge`/Marken (neuer Eintrag „not saved“), `ICON_MAP` (kein neues Symbol, nur Zuordnung).
- 0.4.3 (2026-11-25, MAR-1400; DL-03; keine Verhaltensänderung, keine neuen IDs, Elemente oder Flows): `DESIGN.md` Icon-Tabelle: „Löschdialog“ aus der Zeile Fehlerzustand entfernt; Zeile „Warnung“ nennt die Köpfe von UI-007 (`triangle-alert`, rot) und UI-010 (`triangle-alert`, Bernstein); Zeile Fehlerzustand nennt Fehlerbanner im Löschdialog, Fehlerdialog UI-011 und Validierungsfehler (`circle-x`); Zeile „Fixed plan“ nennt die Schaltfläche „Save as fixed plan“ (`circle-check`, gleiche Bedeutung). `screen.md` UI-007, UI-010, UI-011 nennen die Symbole ausdrücklich. Mockups und PNGs unverändert (zeigten bereits diese Zuordnung), daher kein neues Rendern. Betroffene Komponente: Kopf von UI-007 = `triangle-alert`, Fehlerbanner UI-007.error = `circle-x`.
- 0.4.2 (2026-11-24, MAR-1396; DL-01, DL-02, X2 (3); keine Verhaltensänderung, keine neuen IDs, Elemente oder Flows): DL-01 Icon-Tabelle in `DESIGN.md` vollständig (neu: x, circle-slash, flask-conical, file-pen, check, bot, folder-plus, file-x, refresh-cw), Mehrfachbedeutungen aufgelöst, `mockups/icons.svg` angepasst (ungenutzte Symbole entfernt); DL-02 ein Tooltip je Baumzeile; X2 (3) zugänglicher Name der Baumzeile mit „Draft“, „+n“, „AI running“ in fester Reihenfolge. Geändert: `DESIGN.md`, `screens/UI-003-workspace/screen.md`, `mockups/base.css`, `mockups/icons.svg`, alle Mockup-HTML mit Baumzeile (Zeilenattribute), PNG neu für UI-001 (default, empty), UI-002, UI-003 permission, UI-004. Briefing gekürzt. Korrektur MAR-1397 (Review-Befunde FIND-PO-V3 bis -V5): Tooltip „Embedding-Modell · Concept“ im Mockup an der gekürzten Zeile 2.2 statt an der Wurzelzeile (UI-003 `default`, `empty`, UI-004 `default`), Satzfehler in `screen.md` UI-003, Briefing gekürzt; keine Verhaltensänderung.
- 0.4.1 (2026-11-24, MAR-1391; zwei Review-Befunde, keine Verhaltensänderung): FIND-PO-V1 „Rename“ nutzt jetzt `text-cursor-input` statt `pencil` (`pencil` nur noch „Edit result“); FIND-PO-V2 Statuswort im Baum: zugänglicher Name der Zeile enthält das Wort, Tooltip erscheint auch bei Tastaturfokus auf der Zeile. Geändert: `DESIGN.md`, `mockups/icons.svg`, UI-003/-006/-007/-008/-009/-010 (HTML und PNG, nur Icon im Knotenkopf), `screens/UI-003-workspace/screen.md`. Icon-Set (Lucide), Schriften und Tokens unverändert.
- 0.4 (2026-11-24, MAR-1390; visuelle Überarbeitung nach neuen Design-Regeln; keine Verhaltensänderung, keine neuen Screens oder Flows, keine neuen IDs): Look „Werkbank“ vom Owner gewählt (`looks/`); `DESIGN.md` nach neuer Vorlage (IBM Plex, Lucide, Tokens, Kontraste); Screen-Konzept in allen elf `screen.md`; alle Mockups neu als HTML/PNG, zusätzlich UI-006 `default`; Stitch-Mockups ersetzt; Freigabe-Briefing mit Bildern neu gefasst. Darstellungsänderungen in `screen.md` (UI-003): Statussymbole im Baum (Wort als Tooltip), Knotenaktionen als Icon-Zeile, kein sichtbarer Titel „Plan“. Betroffene Screens: alle (Darstellung).
- 0.3.1 (2026-11-24, MAR-1388; nur Wortlaute KL-01 bis KL-05, keine neuen Flows oder Screens, keine Stitch-Generierung, Mockups unverändert): KL-01 Teiltabelle „Ursachen beim Speichern“ (MSG-002); KL-02 MSG-015/-016, MSG-007 auf Chat beschränkt; KL-03 MSG-001 „beim Start, nicht gefunden“; KL-04 MSG-002 mit `unknown`, TERM-013; KL-05 „Suggest sub-items“ ersetzt offene Vorschläge ohne Dialog.
- 0.3 (2026-11-24, MAR-1382, Cross-Check-Auflösung; nur Texte, Zustände, Ergänzungen; keine neuen Flows oder Screens; keine neue Stitch-Generierung): D1/CC-05 MSG-001 (zu alt ohne Neustart, angemeldet/abgelaufen ein Zustand, Rückfall bei „nicht installiert“, Banner nur im anfragenden Fenster); D2 Baumrolle treegrid (UI-003); D3/B3 „not sent“ nach D3a, „Send again“ (UI-003, E-UX-01); D4/CC-10 UI-011 Pfad `.ramifold/plans/<planId>/nodes/<nodeId>.json` und Ursachenliste; CC-01 Abschnitt „Ausblick Werkzeugfreigabe“ (Abschnitt 8); CC-02 Erkennung beim Öffnen (MSG-005, UI-003, FLOW-007); CC-03 `PLAN.md` abgeleitet (MSG-010, UI-003 Export, UI-011); CC-04 TERM-010/-011; CC-06 UI-009 zwei neue Hinweiszeilen, OQ-08-Verweis entfällt; CC-07 andere Fenster nur Laufanzeige (UI-003, FLOW-007); CC-08 TERM-006 bis TERM-009, TERM-012, Marke „Simulated AI“ (E-UX-02); CC-09 MSG-014; CC-11 MSG-013 und UI-003 server-down; CC-12 Tabelle „Ursachen“ mit 14 Kurztexten; CC-13 Seitentitel (A-UX-16); B2 keine Design-Änderung, Verweis auf Lizenzprüfung der Baseline in `DESIGN.md`. Briefing neu gefasst und gekürzt.
- 0.2 (2026-11-24, Runde 2): Behebung FIND-PO-01 bis -09 und Abgleich mit `ui-constraints` v2: MSG-001 „zu alt“ (v2.1.248), MSG-005 neu formuliert (Neustart verwirft), MSG-011 mit Verzögerung und „Check again“, neu MSG-013, TERM-005, FLOW-009; Zustände „read-only“ und „server-down“ in UI-003 (Folgen für UI-001, -002, -004 bis -007); Markdown-Bilder als Link (UI-003, UI-004, `DESIGN.md`); Schriften/Icons gebündelt; Abschnitt 8 und Metadaten auf `ui-constraints` v2; Briefing: A-UX-05 und Strg/Cmd+S aufgenommen. Keine neuen Stitch-Generierungen.
- 0.1 (2026-11-24): Erstfassung, Slice 0.1, UI-001 bis UI-011, FLOW-001 bis FLOW-008.
- Die Briefing-Texte der Fassungen 0.3 bis 0.4.8 (früher im Freigabe-Briefing unter „Was sich geändert hat“) stehen unverändert in Abschnitt 11.10 (MAR-2126).


## 11. Änderung MAR-2096: Redesign Workspace (Entwurf 0.5, Freigabe ausstehend)

**Status:** Entwurf auf `design/MAR-2096`, nach Einordnung des Product Owners (MAR-2097). Bis zur Freigabe gilt Design v0.4.8. Klassifikation „Material“. **Requirements v0.5 sind vom Owner freigegeben (2026-12-14, MAR-2101, Commit `ee00ffb`)**; REQ-075 bis REQ-077 gelten. Das Design (Runde MAR-2117) ist daran angeglichen; die Design-Freigabe (Gate „Wie“) steht aus.

### 11.1 Betroffene Screens (neu gefasst)
| Screen | Änderung |
|---|---|
| UI-003 Workspace | drei Spalten (Baum, Chat, Ergebnis) mit eigenem Scroll; Titel einmal; ⋯-Menü; „Use in result“; Eingabe fest unten, Enter sendet; Ergebnis-Spalte ziehbar/einklappbar; Banner-Streifen für Knoten-/Vorhabenzustände; Ausweichlayout unter 1024 px (Schublade) |
| UI-004 Ergebnis | wird vom Screen zum **Dialog L (1240 px)** mit Lesen- und Bearbeiten-Modus; Schließen behält die Ergebnisbearbeitung; „Discard draft“ eigene Aktion; Knoten mit „Draft“ öffnet UI-003 (ändert 0.4.7, A-UX-03 entfällt) |
| UI-005 Vorschläge | Dialog M statt Panel im Chat; Häkchen, „Add selected (n)“, Einzel- und Gesamtverwerfen, „Close“ behält Vorschläge |
| UI-006, UI-007, UI-008 | Auslöser im ⋯-Menü bzw. „Add child“; Dialoggrößen S/M; Enter-Regel; Kontext überlagert die Ergebnis-Spalte |
| UI-009 Datenabfluss | ein Satz mit allen Kategorien und dem Empfänger, Details aufklappbar (AC-REQ-030-05 bleibt erfüllt) |
| UI-010 | Dialog S, neue Variante „Replace with the chat answer?“ |
UI-001, UI-002, UI-011 unverändert. Der Zähler „x of n fixed“ steht **neu im Baumkopf von UI-003** (A-UX-23, REQ-076); die **Vorhabenliste UI-001** bekommt ihn **nicht**.

### 11.2 Neue Annahmen und Entscheidungen
| ID | Annahme / Entscheidung | Status | Wirkt in |
|---|---|---|---|
| A-UX-20 | „Use in result“ erzeugt eine **Ergebnisbearbeitung dieses Fensters** (kein KI-Entwurf, kein KI-Aufruf, nichts wird gespeichert); „Append as section“ hängt ans Ende, „Replace result“ ersetzt | Empfehlung Product Owner; mit Requirements v0.5 vom Owner freigegeben (REQ-075, A-14) | UI-003, UI-004, UI-010 |
| A-UX-21 | Schließen von UI-004 (Close, Esc, Kreuz) verwirft nie; „Discard draft“ ist eigene, bestätigte Aktion | folgt REQ-073 | UI-004 |
| A-UX-22 | Breite der Ergebnis-Spalte (320–640 px, Standard 400 px) und Einklappzustand von Baum und Ergebnis (Standard ausgeklappt) nur im Browser gemerkt, je Browser und Adresse (REQ-077); ungültige Werte = Standard; ohne Browser-Speicher keine Meldung; „New“-Markierung nicht gespeichert | **Owner bestätigt** (Frage J, L; Requirements v0.5, kritische Annahme 4, A-17) | UI-003 |
| A-UX-23 | Zähler „x of n fixed“ im Baumkopf von UI-003 (n = alle Knoten mit Wurzel, auch eingeklappte; x = gespeicherte „Fixed plan“; keine Entwürfe/Vorschläge); im selben Fenster sofort, in anderen beim erneuten Öffnen; nicht in UI-001 (REQ-076, A-18) | **Owner: Zähler bleibt**; Definition mit Requirements v0.5 freigegeben | UI-003 |
| A-UX-24 | Enter sendet, Umschalt+Enter = Zeilenumbruch; kein Senden während IME-Komposition; Risiko: versehentliches Senden verbraucht Nutzungslimit | Owner (Frage I) | UI-003 |
| A-UX-25 | Ausweichlayout: 1024–1279 px Baum eingeklappt; < 1024 px einspaltig mit Baum-Bereich, Ergebnis-Schublade, Vollbild-Dialoge; Trenner per Tastatur bedienbar (WCAG 2.1.1, 2.5.7) | Design, Vorgabe Product Owner | UI-003, UI-004 |
| A-UX-26 | Nicht markierte Vorschläge in UI-005 bleiben bei „Add selected“ offen (**korrigiert** die frühere Aussage „werden verworfen“) | Auslegung REQ-037/#125 | UI-005 |
| A-UX-27 | Bei bestehendem KI-Entwurf verlangt auch „Append as section“ UI-010; bei „Replace result“ zusätzlich bei einer Ergebnisbearbeitung mit vom gespeicherten Ergebnis abweichendem Text (REQ-075 Regel 4 a/b) | **bestätigt** durch Product Owner (MAR-2098) und Owner (Requirements v0.5) | UI-003, UI-010 |
| A-UX-30 | „Replace with chat answer“ in UI-010 **verwirft den KI-Entwurf (in allen Fenstern) und die Ergebnisbearbeitung dieses Fensters sofort** (ausdrücklich bestätigt). Ausgangstext ist **nie der Text des KI-Entwurfs**: bei „Append as section“ das gespeicherte Ergebnis bzw. der Text einer Ergebnisbearbeitung ohne KI-Entwurf. Entspricht REQ-073 Regel 5 und REQ-075 Regeln 2 und 4 | **vom Owner bestätigt (Requirements v0.5, MAR-2101, kritische Annahme 2: Vorschlag angenommen, keine der Alternativen (a), (b), (c))**; früher „weicht von REQ-073 ab, offen“, erledigt | UI-003, UI-004, UI-010 |
| A-UX-28 | Banner-Streifen oberhalb Chat und Ergebnis für Knoten-/Vorhabenzustände (MSG-005, -011, -013, -001); Aktionsfehler an ihrer Stelle; keine neuen Meldungen | Owner (Frage K) | UI-003 |
| A-UX-29 | Sprache bleibt Englisch (LP-09, REQ-068); Status bleiben Concept / Fixed plan / No result yet; explizites Festlegen bleibt | Owner (Fragen A–C) | alle |
| A-UX-31 | In „read-only“ (REQ-074) bleibt „Use in result“ gesperrt, mit Grund; REQ-075 Regel 6 nennt diesen Fall nicht, verbietet ihn aber nicht (Übernahme wäre nicht speicherbar; wie „Edit result“ seit 0.4.8) | **Auslegung des Designers**, im Freigabe-Briefing Punkt 5 zur Prüfung | UI-003 |
| A-UX-32 | Zähler bei eingeklapptem Baum nur im Tooltip/zugänglichen Namen von „Expand plan“ („Expand plan, 3 of 12 fixed“) | **Auslegung des Designers**, im Freigabe-Briefing Punkt 6 zur Prüfung | UI-003 |
| A-UX-33 | „New“ nach dem Speichern: nur nach „Append as section“ plus Speichern in **diesem** Fenster, am Anfang des angehängten Abschnitts; nicht auffindbar oder nicht eindeutig = keine Markierung; nach jedem anderen Speichern (Edit, Replace result, KI-Zusammenfassung, anderes Fenster) keine; nur Ansicht im Fenster, nirgends gespeichert, nicht in anderen Fenstern; kommt mit dem Text aus, den das Fenster selbst kennt (A-19). Beispiel siehe UI-003 | **Auslegung des Designers** (Vorschlag Software Architect, Product Owner trägt mit; Requirements-Formulierung „am zuletzt gespeicherten Abschnitt“ bleibt Obergrenze; MAR-2122), im Freigabe-Briefing Punkt 7 | UI-003 |

### 11.3 Nicht enthalten
Vorhabenliste UI-001, Verlauf früherer Fassungen (UI-003 „History“), Sprachwechsel, neues Statusmodell, Drag & Drop, „Copy“/„Regenerate“, „In Unterknoten aufteilen“.

### 11.4 Hinweise für die Technical Specification
- Tastenbelegung ändert sich (Enter statt Strg/Cmd+Enter im Chat; Tests nachziehen).
- UI-004 und UI-005 werden Dialoge: Fokusfalle, Fokusrückgabe, `inert`-Hintergrund, Zustand „offene Vorschläge“ und „Ergebnisbearbeitung“ bleiben beim Schließen/Knotenwechsel erhalten.
- Browser-Speicher (nur Layout-Einstellungen, keine Inhalte) braucht Hinweis in der Baseline (REQ-077).
- Betroffene Issues (Hinweis an den Product Owner): UI-003/-004/-005/-009-Issues nach altem Stand, u. a. #259, #243, #133.

### 11.5 Stand der Artefakte
Gezeichnet (Referenz-Mockups, `docs/ux/redesign/`, Look „Werkbank“; seit Runde 2 auch `narrow.800-drawer`, Ergebnis-Schublade offen): UI-003 default (1440 und 1280 px), ⋯-Menü, „Use in result“-Menü, `permission`, `summarizing`, `error` (MSG-001 nicht angemeldet, „not sent“), `empty`, `read-only`, `server-down`, `collapsed` (beide Spalten eingeklappt), `narrow.800` (einspaltig unter 1024 px, Baum als „Show plan“, Ergebnis über Button „Result“); UI-004 Lesen und Bearbeiten (mit „Discard draft“ links in der Fußleiste), Rückfrage „Discard draft“ („Keep editing“ / „Discard draft“); in allen UI-003-Bildern mit Ergebnis-Spalte der Icon-Button „Open result in large view“, im Bild `permission` der Stift sichtbar abgeblendet; UI-005 Dialog; UI-009 aufgeklappt/zugeklappt; UI-010 Variante „Replace with the chat answer“; Dialogstandard. **Noch nicht gezeichnet** (nur Text in den `screen.md`): UI-003 `loading`, Ergebnis-Schublade geöffnet (< 1024 px), UI-004 Vollbild, „Discard“ je Vorschlag in UI-005, „Discard all“-Rückfrage. Die PNGs unter `screens/*/` zeigen weiter den Stand 0.4.8, bis der Entwurf freigegeben ist und sie ersetzt werden.

### 11.6 Changelog
- 0.5-Entwurf (2026-12-14, MAR-2096): Redesign Workspace wie oben. Texte in `screens/UI-003` bis `UI-010` und `DESIGN.md` aktualisiert; Freigabe-Briefing folgt mit der finalen Fassung nach dem Requirements-Delta.
- 0.5-Entwurf Runde 3 (2026-12-14, MAR-2096, Punkte N-01 bis N-05 aus MAR-2099): `permission`-Mockup mit abgeblendeten Aktionen und Kurztext „Edited in another window“ (N-01); „Use in result“-Ausgangstext mit/ohne KI-Entwurf geklärt (N-02); Artefaktspalten UI-005/-009/-010 auf `redesign/` (N-03); UI-010-Variante in den Tabellen verwiesen (N-04); Ergebnis-Schublade gezeichnet (`UI-003-narrow.800-drawer`); Freigabe-Briefing neu nach `approval-briefing` mit Bildern, altes Briefing in `briefing-v0.4.8.md` (N-05).
- 0.5-Entwurf Runde 2 (2026-12-14, MAR-2096, Befunde F-01 bis F-12 der Prüfung MAR-2098): Menütexte „Use in result“ auf „result editor“ umgestellt (kein „AI draft“, F-01); UI-010-Variante in Mockup und `screen.md` vereinheitlicht, Verhalten bei KI-Entwurf festgelegt (A-UX-30, damals offen für das Delta, F-02; inzwischen vom Owner bestätigt, siehe 11.8); UI-009-Mockups nennen „the project files the AI reads“ (F-03); „Open result in large view“ in allen UI-003-Mockups (F-04); Abschnitte 3, 4, 5, 6, 9 und Annahmen A-UX-01/-03/-08 nachgezogen, REQ-075 bis -077 in der Traceability (F-05); A-UX-30 aufgenommen (F-06); UI-004: Feld „Result (Markdown)“, Rückfrage „Keep editing / Discard draft“, „Discard draft“ im Mockup, Artefaktpfade, „Close“ nach „Use in result“ (F-07); A-UX-23 und 11.1 korrigiert (F-08); UI-005 `screen.md` an das Mockup angeglichen (Checkbox „Select all“, Titel „Suggested sub-items for <Nr> <Titel>“, F-09); UI-003 narrow: Baum anfangs zu („Show plan“, F-10); `DESIGN.md` bereinigt (F-11); `permission`: Stift abgeblendet mit Tooltip (F-12). `flows/flow.svg` geprüft: Beschriftungen bleiben gültig, der Weg „Use in result“ ist nicht gezeichnet und folgt mit der finalen Fassung.

### 11.7 Abgleich Requirements v0.5 gegen Design (Runde MAR-2117)
Alle Stellen sind erfüllt; die Spalte „Nachgezogen“ nennt, was in dieser Runde geändert wurde. Konflikte mit den Requirements: **keine**. Auslegungen, die die Requirements offenlassen: A-UX-31, A-UX-32.

| REQ / AC | Erfüllt in (Screen, Zustand) | Nachgezogen |
|---|---|---|
| REQ-075, AC-01, -03 | UI-003 „Use in result“ (Append/Replace), UI-004 Bearbeiten-Modus mit Marke „Unsaved changes“ | Ausgangstext, Leerzeile und Herkunft präzisiert |
| AC-REQ-075-02, -05 | nichts gespeichert; „Save as concept“ in UI-004 erzeugt die Version | – |
| AC-REQ-075-04 | Ausgangstext leer („No result yet“): beide Einträge = Text der Antwort, keine Leerzeile | ergänzt |
| AC-REQ-075-06 | kein „Use in result“ an Nachrichten des Planers und an Antworten „incomplete“, „aborted“, „not saved“ oder ohne Text | „not saved“ ergänzt |
| AC-REQ-075-07 | „Append as section“ an Ergebnisbearbeitung ohne KI-Entwurf: ohne Rückfrage, Text der Bearbeitung ist Ausgangstext | – |
| AC-REQ-075-08, -09 | UI-010-Variante, Fall (b): „Replace result“ bei abweichender Ergebnisbearbeitung; „Keep my changes“ / „Replace with chat answer“ | – |
| AC-REQ-075-10, -11 | UI-010-Variante, Fall (a): KI-Entwurf, auch unbearbeitet; Ausgangstext nie der KI-Entwurf; Entwurf in allen Fenstern verworfen | A-UX-30 entschieden |
| AC-REQ-075-12 | UI-003 `permission`: „Use in result“ gesperrt, Kurztext „Edited in another window“, MSG-011 | – |
| AC-REQ-075-13 | UI-003 `summarizing`: gesperrt mit Kurztext „Summary running“ | **Block E (1)**, Mockup ergänzt |
| AC-REQ-075-14 | gesperrt nur bei Zusammenfassung desselben Knotens; bei Chatanfrage/anderem Knoten nutzbar (`default`: Anfrage läuft, Button aktiv) | **Block E (1)** |
| AC-REQ-075-15 | Übernahme ohne Datenabfluss-Hinweis, keine KI | ausdrücklich ergänzt |
| AC-REQ-075-16 | gelöschter Knoten in anderem Fenster: gesperrt, MSG-004 | ergänzt |
| REQ-076, AC-01 bis -10 | UI-003 Baumkopf „x of n fixed“; Wurzel und eingeklappte Knoten zählen; keine Entwürfe/Vorschläge (-06); aktuell nach Speichern, Anlegen, Übernahme von Vorschlägen, Löschen (-02 bis -05, -07, -08); andere Fenster beim erneuten Öffnen (-09); nicht in UI-001 (-10) | Zählregeln ausgeschrieben, A-UX-32 |
| REQ-077, AC-01 bis -12 | UI-003 Trenner (320–640, Standard 400, Tastatur), „Collapse/Expand plan/result“; Standard ausgeklappt (-01); gemerkt über Neuladen/Neustart (-02, -03); Grenzen (-04); je Browser/Adresse (-05, -06); Knoten-Klappzustand nicht gemerkt (-07, REQ-009); nur Layout im Browser (-08); Browser ohne Speicher: keine Meldung (-09); ungültiger Wert = 400 (-10); Zoom: gemerkte Werte bleiben (-11); andere Fenster nach Neuladen (-12) | Regeln ausgeschrieben |
| REQ-073 Regel 4, AC-08 bis -10 | UI-004 und UI-003 „Discard draft“; Close/Esc, Wechsel von Chat oder Knoten verwerfen nie | **Block E (2)** |
| REQ-073 Regel 5, AC-11 | UI-010-Variante; andere Fenster nach erneutem Öffnen: Ergebnis nur lesbar, MSG-011 | A-UX-30 entschieden |
| REQ-071, AC-09 | UI-003 `permission`; verworfener KI-Entwurf in keinem Fenster verfügbar | ergänzt |
| REQ-042 | UI-004 (Text aus KI-Entwurf, eigener Text oder Übernahme) | – |
| REQ-039, AC-03 | UI-005 „Add selected (n)“, nicht ausgewählte bleiben offen (A-UX-26) | – |
| REQ-062 | Tastatur für Übernahme und Trenner (Pfeile, Umschalt+Pfeile, Home/End); Zoom 125 % (1024–1279 px, Baum eingeklappt, „Expand plan“), 150 % und 200 % (< 1024 px: „Show plan“, Chat mit Eingabe, Ergebnis als Schublade) | Zoomstufen ausdrücklich |
| REQ-067 | 1280 px bei 100 % Zoom als Mindestbreite; darunter nur durch Zoom, ohne Zusage bei 100 % | Wortlaut „bei 100 % Zoom“ |
| REQ-075 A-16 | Metazeile „Saved <Uhrzeit>“ ohne Herkunft; „Started from the message of …“ nur im Editor, solange das Fenster offen ist | **Block E (3)**, Mockups neu gerendert |
| REQ-021 (#259) | „Stop“ in der Laufanzeige der Zusammenfassung (UI-003 Ergebnis-Spalte, UI-004 `disabled`), erhalten aus 0.4.8 | Merge geprüft |

### 11.8 Changelog Runde MAR-2117 (2026-12-14)
- `origin/main` (Design 0.4.8) in `design/MAR-2096` zusammengeführt (Merge-Commit, kein Rebase); Konflikte in `uiux-design.md`, `UI-003/screen.md`, `UI-004/screen.md` so gelöst, dass das „Stop“ der Zusammenfassung und die Zustandsbilder erhalten bleiben; die Versionshistorie 0.4.x bleibt im Briefing.
- Block E: (1) Sperre von „Use in result“ nur bei laufender Zusammenfassung desselben Knotens, Grund sichtbar; (2) „Discard draft“ mit Rückfrage bei abweichendem Text; (3) Herkunft nicht in der Metazeile von UI-003.
- A-UX-30 vom Owner bestätigt; A-UX-22, -23, -27 nachgezogen; A-UX-31 und -32 neu (Auslegung). Briefing: Punkt 2 „Wenn falsch“ trifft nur auf Alternative (c) zu (KI-Entwurf bleibt neben der Übernahme bestehen), nicht auf (a); die Entscheidung des Owners ist getroffen, daher keine „Wenn falsch“-Frage mehr.
- Mockups `redesign/*.html/png` ohne Herkunftsangabe neu gerendert, `UI-003-summarizing` mit „Summary running“.

### 11.9a Changelog Lücken aus dem Cross-Check (2026-12-14, MAR-2127)
- (1) `server-down`: Trenner und Ein-/Ausklappen bleiben bedienbar (REQ-077); (2) H-1: Ablauf „Klick → Server meldet ‚Bestätigung nötig‘ → UI-010“ und erneute Rückfrage bei geändertem KI-Entwurf (UI-003 „Use in result“, UI-010); (3) R-11: Zustand „Draft no longer available“ mit neuer Meldung MSG-017 (UI-003 „Review AI draft“ und Zustand `draft no longer available`, UI-004 `permission`); (4) Metadaten Abschnitt 1 (Branch/PR, Autor, Datum, `ui-constraints` v5, Baseline v0.10). Briefing-Inhalt und Mockups unverändert; Wortlaut zur Herkunft nicht angefasst (Baseline-Angleichung beim Software Architect).

### 11.9 Changelog Klärung H-2 (2026-12-14, MAR-2122)
- „New“-Markierung festgelegt (A-UX-33): nur nach „Append as section“ plus Speichern in diesem Fenster, sonst keine; `UI-003/screen.md` Datentabelle neu gefasst, Briefing Punkt 7. UI-004 unverändert (Speichern setzt die Markierung in UI-003). Mockups unverändert (kein Bild zeigt die Markierung).

### 11.10 Historie aus dem Freigabe-Briefing (verschoben, MAR-2126, 2026-12-14)
Diese Absätze standen bis Commit `b96122b` im Freigabe-Briefing unter „Was sich geändert hat“. Sie sind wörtlich übernommen; das Briefing enthält nur noch das Delta 0.5.

**Runde MAR-2117 (Angleichung an Requirements v0.5, ohne neuen Screen und ohne Änderung am Look):** (1) „Use in result“ sperrt nur noch bei laufender Zusammenfassung desselben Knotens (Grund sichtbar, Bild `redesign/UI-003-summarizing.png`: „Summary running“); (2) „Discard draft“ fragt nach, sobald der Text vom gespeicherten Ergebnis abweicht, auch bei unbearbeitetem KI-Entwurf; (3) „Saved 10:40“ in UI-003 ohne Herkunftsangabe (alle Bilder unter `redesign/` neu gerendert). Außerdem die Zählregeln des Zählers, die Regeln zum Merken im Browser und die Zuordnung zu REQ- und AC-IDs ergänzt (Abschnitt 9, 11.7). Das Design 0.4.8 mit dem „Stop“ der Zusammenfassung (UI-003 „Result“, Bild `redesign/UI-003-summarizing.png`) bleibt erhalten.
**Version 0.4.8 (Delta):** siehe [`briefing-delta-v0.4.8.md`](briefing-delta-v0.4.8.md): „Stop“ in der Laufanzeige der Zusammenfassung im Abschnitt „Result“ von UI-003 (Klarstellung innerhalb REQ-021, AC-REQ-021-02).

**Version 0.4.7 (Delta):** siehe [`briefing-delta-v0.4.7.md`](briefing-delta-v0.4.7.md): Bedienweg „Summarize with AI“ aus dem Editor UI-004 und erneutes Öffnen eines Knotens mit Ergebnisbearbeitung (Design-Klarstellung innerhalb REQ-073).

**Version 0.4.6 (keine Verhaltensänderung):** Meldungen bei Vorschlägen und Zusammenfassung nennen bei nicht angemeldetem Claude Code jetzt den Schritt zur Anmeldung. *Beispiel:* „The AI request failed. Cause: Claude Code is not signed in. The plan is unchanged. Open a terminal, run "claude" and sign in, then try again.“ Alle anderen Ursachen bleiben wie bisher („… Try again.“). Außerdem ein Satz zur Planspalte widerspruchsfrei gemacht: beim Knotenwechsel bleibt der gewählte Zustand erhalten.

**Version 0.4.5 (keine Verhaltensänderung):** Unter 1024 px (starker Zoom) ist der Baum beim Öffnen eines Vorhabens sichtbar („Hide plan“) und bleibt so, wie der Planer ihn gewählt hat. Warnbanner werden Screenreadern wie Fehlerbanner gemeldet.

**Version 0.4.4 (keine Verhaltensänderung):** Die Icon-Tabelle ist jetzt vollständig: jede Stelle mit Symbol hat Symbol und Farbe, jede Stelle ohne Symbol steht ausdrücklich unter „Bewusst ohne Symbol“. Warnbanner (MSG-003, -007, -009) `triangle-alert`; Erfolgsbanner MSG-010 und Toasts kein Symbol; Marke „not saved“ (MSG-012) `circle-x`. Keine neuen Elemente, kein Mockup geändert.

**Version 0.4.3 (keine Verhaltensänderung):** Icon-Zuordnung des Löschdialogs eindeutig: Kopf von UI-007 `triangle-alert` (Warnsymbol, wie im Mockup), Fehlerbanner im Dialog `circle-x`. Weitere Angaben der Icon-Tabelle an die Mockups angeglichen (UI-010, UI-011, „Save as fixed plan“). Keine neuen Elemente, kein Mockup geändert.

**Version 0.4.2 (keine Verhaltensänderung)**, gegenüber 0.4.1 (Commit `e68b12d`), drei Lücken aus Cross-Check und Review:
- **Icon-Tabelle vollständig (DL-01):** Jedes Symbol steht mit Bedeutung in `DESIGN.md`. Drei Doppelbedeutungen aufgelöst: „Check again“ `refresh-cw` (statt `undo-2`, bleibt „Send again“), „New project“ `folder-plus` (statt `plus`, bleibt „Add child“), „Discard draft“ `file-x` (statt `trash-2`, bleibt „Delete“). „Draft“ im Baum bekam ein kleines Symbol (REQ-062). Umsetzung: nur Einträge in `ICON_MAP`.
- **Ein Tooltip je Baumzeile (DL-02):** bei gekürztem Titel „<voller Titel> · <Statuswort>“ (z. B. „Embedding-Modell · Concept“), sonst nur das Statuswort.
- **Zugänglicher Name der Baumzeile (X2 (3)):** feste Reihenfolge „Nummer Titel, Statuswort, Draft, +n, AI running“, nur sichtbare Elemente, z. B. „2.2 Embedding-Modell, Concept, Draft, +3“. Konkretisierung innerhalb REQ-062; keine neuen Elemente, IDs oder Flows.
- Briefing gekürzt: fünf kritische Annahmen; die übrigen stehen unter „Weitere Annahmen“ (nichts entfernt).

**Version 0.4 (Look „Werkbank“, keine Verhaltensänderung)**, gegenüber 0.3.1 (Commit `7e47484`):
- **Look und Schriften:** „Werkbank“ (deine Wahl), IBM Plex statt Inter und JetBrains Mono, Lucide statt Material Symbols, Petrol `#0B6073`; frei lizenziert (OFL 1.1, ISC), mitgeliefert ohne CDN (REQ-056).
- **Mockups und Konzept:** alle Stitch-Mockups durch HTML/PNG ersetzt (neu: UI-006 `default`; Vorher-Bilder: [Stand 0.3.1](https://github.com/MarloNET/Ramifold/tree/7e47484/docs/ux/screens)); Screen-Konzept in jedem `screen.md`.
- **Baum:** Status als Symbol mit Tooltip, Knotenaktionen als Icon-Zeile, Überschrift „Plan“ entfällt sichtbar, Beispielknoten 2.2.1 neu.
- Unverändert: Inventar, Flows, Daten, Aktionen, Zustände, Rollen, Wortlaute, Annahmen und Entscheidungen.

**Version 0.3 und 0.3.1** (letzter Stand, den der Owner sah; nach den Cross-Checks, ohne neue Flows oder Screens): Claude-Code-Fehlerfälle mit „not sent“ und „Send again“, Änderung von außen (Erkennung auch beim Öffnen, `PLAN.md` zählt nicht), Datenabfluss-Hinweis, Terminal-Fehler, Abweisungsseite, „Simulated AI“, Seitentitel je Instanz, Baumrolle treegrid.
