# UI-010 – Ergebnisentwurf ersetzen? (Bestätigungsdialog)

- Öffnet nur, wenn etwas Ungespeichertes ersetzt würde: in UI-003 (Ergebnis-Spalte, „Summarize with AI“) bei KI-Entwurf **oder** bei Ergebnisbearbeitung, deren Text vom gespeicherten Ergebnis abweicht, auch bei geschlossenem Editor (AL-23; z. B. 2.2 mit Bearbeitung „Hybrid-Suche, überarbeitet“, Editor geschlossen; und bei „Use in result“, siehe Variante), in UI-004 bei KI-Entwurf oder bei Ergebnisbearbeitung mit geändertem bzw. eingegebenem Text. Das gilt auch, wenn der Editor in UI-004 den unveränderten gespeicherten Text zeigt, der Knoten aber einen KI-Entwurf hat. Bei leerem Feld oder unverändertem gespeichertem Text in UI-004 ohne KI-Entwurf startet die Anfrage ohne diesen Dialog (FIND-2, Korrekturrunde 2).
- Zweck: Vor einer neuen Zusammenfassung bestätigen lassen, dass ein vorhandener Ergebnisentwurf ersetzt werden darf.
- Flows: FLOW-005 (geöffnet aus UI-003 oder UI-004, seit 0.4.7)
- Anforderungen: REQ-073 (Regeln 2, 4, 5), REQ-041, REQ-075 (Regeln 2, 4); AC-REQ-073-*, AC-REQ-075-07 bis -11
- Rollen: Planer
- Gerät(e): Desktop ab 1280 px
- Stand: **Design 0.5 (Änderung MAR-2096), freigegeben mit Gate „Wie“ MAR-2115**: Dialog Größe S (480 px), Buttons rechts, die sichere Wahl „Keep my draft“ links neben dem Primärbutton (Initialfokus auf der sicheren Wahl). Neue Variante „Replace with the chat answer?“ (REQ-075, Requirements v0.5, freigegeben), siehe Abschnitt „Variante“.
- Artefakte: Zusammenfassung: `default.png` (Stand v0.4.8, wird mit der Freigabe des Redesigns neu gerendert; Quelle `default.html`, Viewport 1366 px, gerendert 2026-11-24); Variante „Use in result“: `../../redesign/UI-010-replace-with-chat-answer.png` (Quelle `.html`, Viewport 1440 px, Entwurf 0.5)

## Variante „Replace with the chat answer?“ (Entwurf 0.5, REQ-075 freigegeben mit Requirements v0.5)
- **Öffnet**, wenn „Use in result“ (UI-003) etwas Ungespeichertes ersetzen würde: (a) bei **„Append as section“ und „Replace result“**, wenn für den Knoten ein **ungespeicherter KI-Entwurf** besteht, auch unbearbeitet (A-UX-27/-30; AC-REQ-075-10, -11); (b) bei **„Replace result“**, wenn in diesem Fenster eine Ergebnisbearbeitung besteht, deren Text vom gespeicherten Ergebnis abweicht (AC-REQ-075-08, -09). „Append as section“ an eine bestehende Ergebnisbearbeitung ohne KI-Entwurf hängt ohne Rückfrage an.
- **Wortlaut (einziger):** Titel „Replace the unsaved changes?“; Text „<Nr> <Titel> has unsaved changes or an unsaved AI draft. If you continue, the chat answer replaces them in the editor. Nothing is saved yet.“; Buttons: sichere Wahl „Keep my changes“ (Initialfokus), Primärbutton „Replace with chat answer“. Größe S (480 px), `role="alertdialog"`.
- **„Replace with chat answer“:** Mit der Bestätigung werden der KI-Entwurf des Knotens (**in allen Fenstern**; ein anderes Fenster zeigt ihn nach erneutem Öffnen nicht mehr, sondern das gespeicherte Ergebnis nur lesbar mit MSG-011, AC-REQ-073-11) und die Ergebnisbearbeitung dieses Fensters **sofort verworfen** (REQ-073 Regel 5; nichts Gespeichertes geht verloren, Versionen unverändert). Ausgangstext im Editor: bei „Replace result“ der Text der Antwort; bei „Append as section“ das **gespeicherte Ergebnis** (nicht der Text des KI-Entwurfs) plus die Antwort am Ende. UI-004 öffnet im Bearbeiten-Modus mit der Marke „Unsaved changes“ und der Metazeile „Started from the message of <Uhrzeit>“. Nichts wird gespeichert.
- **Ablauf mit dem Server (Baseline Abschn. 9, „Bestätigter Stand“):** UI-010 öffnet erst, nachdem der Server auf den Klick „Bestätigung nötig“ gemeldet hat. „Replace with chat answer“ bestätigt genau diesen Stand. Hat sich der KI-Entwurf inzwischen geändert, lehnt der Server ab, UI-010 bleibt offen und fragt erneut mit dem aktuellen Stand (Text unverändert; Fokus bleibt auf „Keep my changes“). Ist der Entwurf inzwischen verworfen, schließt UI-010 und UI-003 zeigt MSG-017.
- **„Keep my changes“ / Esc:** nichts geschieht, KI-Entwurf und Ergebnisbearbeitung bleiben unverändert; Fokus zurück auf den Auslöser „Use in result“ in UI-003.
- **Entschieden (A-UX-30, vom Owner bestätigt mit Requirements v0.5, MAR-2101):** Die Ausnahme von REQ-073 Regel 1 steht jetzt in REQ-073 Regel 5: die bestätigte Übernahme verwirft den KI-Entwurf samt Änderungen sofort, weil Dialogtext und Ausgangstext sonst zwei Quellen mischen würden. Der Text eines KI-Entwurfs ist nie Ausgangstext (REQ-075 Regel 2).

## Screen-Konzept
- Hauptaufgabe: Bestätigen, dass ein vorhandener Entwurf durch eine neue Zusammenfassung ersetzt werden darf.
- Nutzung: selten; Initialfokus auf der sicheren Wahl „Keep my draft“.
- Primär: der Erklärtext; Aktion „Summarize and replace“.
- Sekundär: „Keep my draft“.
- Bei Bedarf: nichts.
- Muster: Bestätigungsdialog (`alertdialog`) mit Warnsymbol `triangle-alert` im Kopf (Bernstein, `status-concept`).
- Akzent: keiner.

## Angezeigte Daten
Die Variante „Replace with the chat answer?“ hat dieselbe Struktur; Wortlaut, Auslöser und Aktionen stehen im Abschnitt „Variante“ oben und gelten hier ebenso („Variante: siehe oben“).

Zusammenfassung: Titel „Replace the unsaved draft?“; Text „<Nr> <Titel> has an unsaved draft. If you summarize again, the new AI draft replaces it as soon as it arrives. Until then your draft stays untouched.“ (im Mockup mit „2 Retrieval“).

## Eingaben und Validierung
Keine.

## Aktionen
(Variante „Replace with the chat answer?“: siehe Abschnitt „Variante“ oben; dort stehen „Keep my changes“ (Initialfokus, Esc) und „Replace with chat answer“.)

| Aktion | Auslöser | Voraussetzung / Rolle | Ergebnis bei Erfolg | Ergebnis bei Fehler | Navigation danach |
|---|---|---|---|---|---|
| Summarize and replace | Primärbutton | KI-Anfrage zulässig (REQ-069, REQ-004, REQ-030) | Zusammenfassung wird angefordert; Entwurf bleibt bis zum Eingang des neuen KI-Entwurfs unverändert, Ergebnis in allen Fenstern nur lesbar | MSG-001 / MSG-003 / MSG-005; Fehler der Zusammenfassung: MSG-016 (Entwurf bleibt) | **die Ansicht, aus der UI-010 geöffnet wurde:** UI-004 (im Bearbeiten-Modus Zustand `disabled`, im Lesen-Modus Zustand „Lesen-Modus, Anfrage läuft“, siehe UI-004; Text bleibt lesbar sichtbar, AC-REQ-073-06) bzw. UI-003 (Laufanzeige `UI-003.summarizing`; bei KI-Entwurf oder bei Ergebnisbearbeitung mit abweichendem Text, AL-23) |
| Keep my draft / ESC | Button (Initialfokus), Taste (nur Zusammenfassung; in der Variante „Keep my changes“, siehe oben) | – | keine Anfrage, Entwurf unverändert | – | Ursprungsansicht (UI-004 bzw. UI-003); Fokus zurück auf „Summarize with AI“ |

## Zustände
| Zustand | Darstellung | Artefakt | Text / Microcopy |
|---|---|---|---|
| default (Zusammenfassung) | Dialog mit Warnsymbol | `default.png` (Stand 0.4.8; Variante „Use in result“: `../../redesign/UI-010-replace-with-chat-answer.png`) | siehe oben |
| loading / error / empty / validation / permission / success / disabled | nicht anwendbar (Dialog schließt sofort, Folgezustände in UI-003/UI-004) | – | – |

## Responsive und Barrierefreiheit
`role="alertdialog"`, Initialfokus auf „Keep my draft“ (sichere Wahl), Fokus-Falle; beim Schließen Fokus zurück auf den auslösenden Button „Summarize with AI“ (in UI-004 oder UI-003).

## Bekannte Abweichungen im Mockup
keine. Der Hintergrund zeigt Beispielinhalt (abgedunkelt); der Dialog nennt im Mockup „2 Retrieval“ als Beispiel.

## Annahmen und offene Fragen
- A-UX-27/-30 (Variante „Use in result“): Rückfrage auch bei „Append as section“ mit KI-Entwurf; **vom Owner mit den Requirements v0.5 bestätigt**.
- Verwerfen des KI-Entwurfs bei „Replace with chat answer“: entschieden (REQ-073 Regel 5), siehe Variante. Keine offene Frage.

## Ergänzung Runde 2
Zustand „read-only“ (MSG-005): „Summarize and replace“ deaktiviert. Siehe UI-003.
