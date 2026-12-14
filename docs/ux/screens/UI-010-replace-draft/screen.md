# UI-010 – Ergebnisentwurf ersetzen? (Bestätigungsdialog)

- Öffnet nur, wenn etwas Ungespeichertes ersetzt würde: in UI-003 bei KI-Entwurf, in UI-004 bei KI-Entwurf oder bei Ergebnisbearbeitung mit geändertem bzw. eingegebenem Text. Das gilt auch, wenn der Editor in UI-004 den unveränderten gespeicherten Text zeigt, der Knoten aber einen KI-Entwurf hat. Bei leerem Feld oder unverändertem gespeichertem Text in UI-004 ohne KI-Entwurf startet die Anfrage ohne diesen Dialog (FIND-2, Korrekturrunde 2).
- Zweck: Vor einer neuen Zusammenfassung bestätigen lassen, dass ein vorhandener Ergebnisentwurf ersetzt werden darf.
- Flows: FLOW-005 (geöffnet aus UI-003 oder UI-004, seit 0.4.7)
- Anforderungen: REQ-073 (Regel 2), REQ-041; AC-REQ-073-*
- Rollen: Planer
- Gerät(e): Desktop ab 1280 px
- Stand: **Entwurf zur Änderung MAR-2096**: Dialog Größe S (480 px), Buttons rechts, die sichere Wahl „Keep my draft“ links neben dem Primärbutton (Initialfokus auf der sicheren Wahl). Neue Variante „Replace with the chat answer?“ (REQ-075, vorgeschlagen): Titel „Replace the unsaved changes?“, Text „<Nr> <Titel> has unsaved changes (or an unsaved AI draft). If you continue, the chat answer replaces them. Until then nothing changes.“, Primärbutton „Replace“, sichere Wahl „Keep my draft“; Auslöser „Use in result“ (UI-003). Bei „Replace“ öffnet UI-004 im Bearbeiten-Modus mit dem Text der Antwort.
- Artefakte: default.png (Stand v0.4.8, wird mit dem Redesign neu gerendert) (Viewport 1366 px, gerendert 2026-11-24; Stand: aktuell; Quelle `default.html`)

## Screen-Konzept
- Hauptaufgabe: Bestätigen, dass ein vorhandener Entwurf durch eine neue Zusammenfassung ersetzt werden darf.
- Nutzung: selten; Initialfokus auf der sicheren Wahl „Keep my draft“.
- Primär: der Erklärtext; Aktion „Summarize and replace“.
- Sekundär: „Keep my draft“.
- Bei Bedarf: nichts.
- Muster: Bestätigungsdialog (`alertdialog`) mit Warnsymbol `triangle-alert` im Kopf (Bernstein, `status-concept`).
- Akzent: keiner.

## Angezeigte Daten
Titel „Replace the unsaved draft?“; Text „<Nr> <Titel> has an unsaved draft. If you summarize again, the new AI draft replaces it as soon as it arrives. Until then your draft stays untouched.“ (im Mockup mit „2 Retrieval“).

## Eingaben und Validierung
Keine.

## Aktionen
| Aktion | Auslöser | Voraussetzung / Rolle | Ergebnis bei Erfolg | Ergebnis bei Fehler | Navigation danach |
|---|---|---|---|---|---|
| Summarize and replace | Primärbutton | KI-Anfrage zulässig (REQ-069, REQ-004, REQ-030) | Zusammenfassung wird angefordert; Entwurf bleibt bis zum Eingang des neuen KI-Entwurfs unverändert, Ergebnis in allen Fenstern nur lesbar | MSG-001 / MSG-003 / MSG-005; Fehler der Zusammenfassung: MSG-016 (Entwurf bleibt) | **die Ansicht, aus der UI-010 geöffnet wurde:** UI-004 (Zustand `disabled`, Text bleibt lesbar sichtbar, AC-REQ-073-06) bzw. UI-003 (Laufanzeige; nur bei KI-Entwurf ohne Ergebnisbearbeitung) |
| Keep my draft / ESC | Button (Initialfokus), Taste | – | keine Anfrage, Entwurf unverändert | – | Ursprungsansicht (UI-004 bzw. UI-003); Fokus zurück auf „Summarize with AI“ |

## Zustände
| Zustand | Darstellung | Artefakt | Text / Microcopy |
|---|---|---|---|
| default | Dialog mit Warnsymbol | default.png | siehe oben |
| loading / error / empty / validation / permission / success / disabled | nicht anwendbar (Dialog schließt sofort, Folgezustände in UI-003/UI-004) | – | – |

## Responsive und Barrierefreiheit
`role="alertdialog"`, Initialfokus auf „Keep my draft“ (sichere Wahl), Fokus-Falle; beim Schließen Fokus zurück auf den auslösenden Button „Summarize with AI“ (in UI-004 oder UI-003).

## Bekannte Abweichungen im Mockup
keine. Der Hintergrund zeigt Beispielinhalt (abgedunkelt); der Dialog nennt im Mockup „2 Retrieval“ als Beispiel.

## Annahmen und offene Fragen
Keine.

## Ergänzung Runde 2
Zustand „read-only“ (MSG-005): „Summarize and replace“ deaktiviert. Siehe UI-003.
