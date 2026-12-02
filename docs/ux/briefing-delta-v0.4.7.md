# Freigabe-Briefing (Delta) – UI/UX Design v0.4.7

Nur das Neue gegenüber v0.4.6 (Commit `5f68ce7`). Das Gesamtbriefing in `uiux-design.md` bleibt unverändert gültig.

### Kurzfassung
Slice 0.1, Design-Klarstellung innerhalb REQ-073, keine neuen Screens. Der Planer kann „Summarize with AI“ jetzt auch im Editor (UI-004) auslösen; sein Text bleibt dabei sichtbar und geht bei Fehler oder Abbruch nicht verloren. Ein Knoten mit offener Ergebnisbearbeitung öffnet wieder den Editor. Die wichtigste Folge davon steht unter „Kritische Annahmen“.

### So haben wir dich verstanden
| Deine Vorgabe (Quelle) | Unsere Auslegung | Beispiel |
|---|---|---|
| Eine Ergebnisbearbeitung wird nur nach Bestätigung ersetzt, ihr Text bleibt während der Zusammenfassung lesbar und bei Fehler oder Abbruch erhalten (REQ-073, AC-06/-07) | „Summarize with AI“ steht auch im Editor (UI-004). Gibt es etwas Ungespeichertes zu ersetzen, fragt zuerst „Replace the unsaved draft?“; der Editor bleibt dabei offen, nur lesbar. | Der Planer bearbeitet Knoten 2.2 seit zehn Minuten und klickt in der Fußleiste „Summarize with AI“ → Dialog (Fokus auf „Keep my draft“) → „Summarize and replace“ → der Editor bleibt mit seinem Text sichtbar, gesperrt, darüber „AI request running in 2.2 Embedding-Modell. A summary is being created. The draft stays untouched until it arrives.“ mit „Stop“. Bricht die KI ab, steht dort die Fehlermeldung, sein Text ist unverändert und wieder bearbeitbar; kommt die Zusammenfassung, ersetzt sie den Text („AI draft, not saved yet“). |
| Nur ein ungespeicherter Ergebnisentwurf braucht die Bestätigung (AC-REQ-073-03/-04) | Ist nichts Ungespeichertes da, startet die Anfrage ohne Dialog. | Der Planer öffnet „Edit result“ bei „No result yet“ und klickt bei leerem Feld „Summarize with AI“ → Anfrage startet direkt. Gleiches gilt bei „Edit result“ mit noch unverändertem gespeicherten Text, solange der Knoten keinen KI-Entwurf hat; mit KI-Entwurf fragt der Dialog auch dann. |
| Erneutes Öffnen eines Knotens mit Ergebnisbearbeitung | Der Klick auf den Knoten öffnet wieder den Editor (UI-004) mit dem unveränderten Text, nicht die Ergebnisansicht. | Der Planer wechselt zu Knoten 3 und zurück zu 2.2 („Draft“ im Baum) → Editor mit seinem Text, „Summarize with AI“ in Reichweite. |

![UI-004 Editor mit „Summarize with AI“](screens/UI-004-result-editor/default.png)

![UI-004 während der Zusammenfassung](screens/UI-004-result-editor/summarizing.png)

### Kritische Annahmen – bitte einzeln bestätigen
1. **Annahme:** Solange für einen Knoten eine Ergebnisbearbeitung besteht, öffnet er immer den Editor (UI-004), und UI-004 hat weder Chat noch Knotenaktionen (A-UX-03; der ausgeblendete Chat war schon Owner-Entscheidung).
   *Beispiel:* Der Planer will „2.2 Embedding-Modell“ umbenennen oder nach oben schieben, während sein Text offen ist. Das geht nicht: Rename, Move up/Move down, Delete (des Knotens), Suggest sub-items, Show context, Send und der Chat sind nicht erreichbar. Er muss zuerst „Save as concept“/„Save as fixed plan“ wählen oder „Discard draft“; danach ist wieder die Ansicht UI-003 mit allen Aktionen da. Andere Knoten und deren Aktionen bleiben über den Baum erreichbar.
   **Wenn falsch:** Der Planer wird beim Arbeiten gebremst. Alternative: Editor oberhalb von Kopf und Chat in UI-003 statt UI-004-Ersatz, oder Knotenaktionen auch in UI-004. Beides ändert UI-003/UI-004 und das Mockup; nach der Umsetzung teurer. (`screens/UI-004-result-editor/screen.md`, A-UX-03)

### Weitere Annahmen
- „Unverändert“ heißt: Text gleich dem gespeicherten Ergebnis; leer heißt: nur Leerzeichen oder nichts.

### Entscheidungen der Agenten
| Entscheidung | Verworfene Alternative | Warum | Umkehrbar |
|---|---|---|---|
| Auslöser als Button in der UI-004-Fußleiste | eigene Ansicht, Menüpunkt, Editor oberhalb des Chats | kein neuer Screen, Aktion dort, wo der Text steht | leicht |
| Knoten mit Ergebnisbearbeitung öffnet UI-004 | UI-003 mit Hinweis | AC-REQ-073-02: Arbeit geht dort weiter, wo sie verlassen wurde; Auslöser in Reichweite | mittel (siehe Annahme 1) |
| Dialog UI-010 nur bei Ungespeichertem (KI-Entwurf, geänderter oder eingegebener Text); bei leerem Feld oder unverändertem gespeicherten Text ohne KI-Entwurf direkt starten | Dialog immer | Dialog würde „unsaved draft“ sagen, obwohl nichts verloren geht; Requirements verlangen ihn nur für Ungespeichertes | leicht |

### Bewusst nicht enthalten
- Kein Chat und keine Knotenaktionen im Editor (siehe Annahme 1). *Beispiel:* Im Editor von 2.2 gibt es kein „Rename“.
- Keine neue Meldung außer dem Laufanzeige-Banner; Fehler nutzt die bestehende MSG-016.
- Keine neuen Screens, IDs, Flows, Daten, Wortlaute; Requirements unverändert.

### Was sich geändert hat
- UI-004: neue Aktion „Summarize with AI“ in der Fußleiste; Zustand `disabled` ausformuliert (Bilder oben).
- Erneutes Öffnen: Ergebnisbearbeitung in diesem Fenster → UI-004; nur KI-Entwurf → UI-003 mit Hinweis (wie bisher).
- UI-010 kehrt in die Ursprungsansicht zurück und öffnet nur noch bei Ungespeichertem (Korrektur nach Review, ändert das Verhalten).
- Unverändert: Look, übrige Wortlaute.

### Deine Entscheidungen
Keine. (Annahme 1 bitte bestätigen; Empfehlung: bestätigen.)

### Lesetipps
- `screens/UI-004-result-editor/screen.md`, Abschnitt „Erneut öffnen“ und Aktionstabelle: Folgen und Auslöser-Regel.
- `screens/UI-010-replace-draft/screen.md`: wann der Dialog erscheint.
