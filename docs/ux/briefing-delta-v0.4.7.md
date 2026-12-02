# Freigabe-Briefing (Delta) – UI/UX Design v0.4.7

Nur das Neue gegenüber v0.4.6 (Commit `5f68ce7`). Das Gesamtbriefing in `uiux-design.md` bleibt unverändert gültig.

## So haben wir dich verstanden
| Deine Vorgabe (Quelle) | Unsere Auslegung | Beispiel |
|---|---|---|
| Eine Ergebnisbearbeitung wird nur nach Bestätigung ersetzt, ihr Text bleibt während der Zusammenfassung lesbar und bei Fehler oder Abbruch erhalten (REQ-073, AC-06/-07) | „Summarize with AI“ steht auch im Editor (UI-004), fragt immer zuerst „Replace the unsaved draft?“, und der Editor bleibt dabei offen, nur lesbar. | Der Planer bearbeitet Knoten 2.2 seit zehn Minuten und klickt in der Fußleiste „Summarize with AI“ → Dialog „Replace the unsaved draft?“ (Fokus auf „Keep my draft“) → „Summarize and replace“ → der Editor bleibt mit seinem Text sichtbar, gesperrt, darüber „AI request running in 2.2 Embedding-Modell. A summary is being created. The draft stays untouched until it arrives.“ mit „Stop“. Bricht die KI ab, steht dort die Fehlermeldung, sein Text ist unverändert und wieder bearbeitbar; kommt die Zusammenfassung, ersetzt sie den Text („AI draft, not saved yet“). |
| Erneutes Öffnen eines Knotens mit Ergebnisbearbeitung | Der Klick auf den Knoten öffnet wieder den Editor (UI-004) mit dem unveränderten Text, nicht die Ergebnisansicht. | Der Planer wechselt zu Knoten 3 und zurück zu 2.2 („Draft“ im Baum) → Editor mit seinem Text, „Summarize with AI“ in Reichweite. |

## Was sich geändert hat
- UI-004: neue Aktion „Summarize with AI“ in der Fußleiste; Zustand `disabled` ausformuliert (Bild `summarizing.png`).
- Erneutes Öffnen: Ergebnisbearbeitung in diesem Fenster → UI-004; nur KI-Entwurf → UI-003 mit Hinweis (wie bisher).
- UI-010 kehrt in die Ansicht zurück, aus der er geöffnet wurde.
- Unverändert: Screens, IDs, Flows, Daten, übrige Wortlaute, Look. Requirements unverändert.

![UI-004 Editor mit „Summarize with AI“](screens/UI-004-result-editor/default.png)

![UI-004 während der Zusammenfassung](screens/UI-004-result-editor/summarizing.png)

## Kritische Annahmen
1. **Chat bleibt beim Bearbeiten ausgeblendet** (bestehende Entscheidung des Owners, Briefing-Frage 1). Folge: Solange eine Ergebnisbearbeitung besteht, öffnet der Knoten immer den Editor; der Chat dieses Knotens ist erst nach Speichern oder Verwerfen wieder erreichbar. Alternative: Editor oberhalb des Chats.
