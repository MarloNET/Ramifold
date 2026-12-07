# Freigabe-Briefing (Delta) – UI/UX Design v0.4.8

Nur das Neue gegenüber v0.4.7 (Commit `c4801b6`). Das Gesamtbriefing in `uiux-design.md` bleibt unverändert gültig.

### Kurzfassung
Slice 0.1, Klarstellung innerhalb REQ-021 (AC-REQ-021-02, Should), keine neuen Screens, IDs oder Flows. Die Laufanzeige der Zusammenfassung im Abschnitt „Result“ (UI-003) bekommt einen Button „Stop“, damit der Planer eine laufende Zusammenfassung abbrechen kann. Bisher gab es ihn nur bei der Chat-Antwort.

### So haben wir dich verstanden
| Deine Vorgabe (Quelle) | Unsere Auslegung | Beispiel |
|---|---|---|
| Der Planer kann eine laufende Zusammenfassung abbrechen; das gespeicherte Konzept bleibt unverändert, es entsteht kein Entwurf (AC-REQ-021-02) | Im Abschnitt „Result“ erscheint während der Zusammenfassung ein Info-Banner mit „Stop“, direkt über dem Ergebnistext. „Stop“ beendet die Anfrage ohne Banner, Toast oder Chat-Eintrag; das Ergebnis bleibt wie vor der Anfrage. | Der Planer klickt bei „2.2 Embedding-Modell“ (Concept) auf „Summarize with AI“. Im Result steht „AI request running in 2.2 Embedding-Modell. A summary is being created. The saved result stays untouched until it arrives.“ mit „Stop“. Er klickt „Stop“: das Banner verschwindet, das Konzept ist unverändert, der Fokus liegt auf „Summarize with AI“. |
| Andere Fenster dürfen nur „läuft“ sehen (REQ-019, REQ-069, CC-07) | Nur das Fenster, das die Zusammenfassung ausgelöst hat, zeigt „Stop“. Andere Fenster zeigen weiter nur „AI request running in …“ ohne Button. | Fenster B zeigt bei 2.2 nur die Laufanzeige; „Stop“ gibt es nur in Fenster A. |

![UI-003 während der Zusammenfassung](screens/UI-003-workspace/summarizing.png)

### Kritische Annahmen – bitte einzeln bestätigen
1. **Annahme:** Das Banner mit „Stop“ steht nur in dem Knoten, in dem die Zusammenfassung läuft. In anderen Knoten ist es nicht zu sehen; dort erklärt MSG-003, was läuft.
   *Beispiel:* Der Planer wechselt während der Zusammenfassung von 2.2 zu 2.3 und will abbrechen. Er muss zuerst zu 2.2 zurück; dort steht das Banner wieder.
   **Wenn falsch:** „Stop“ müsste knotenübergreifend erreichbar sein (z. B. in der Kopfzeile). Das wäre ein neues Element in UI-003 und ändert das Mockup. (`screens/UI-003-workspace/screen.md`, Zeile „Laufanzeige der Zusammenfassung“)

### Weitere Annahmen
- Fokus: Er bleibt nach dem Start auf „Summarize with AI“, damit Enter am Auslöser nicht sofort abbricht. „Stop“ ist der nächste Tab-Stopp. Nach Abbruch oder Fehler geht der Fokus auf „Summarize with AI“, wenn er auf „Stop“ lag; lag er woanders (z. B. im Message-Feld), bleibt er dort.
- `read-only`: „Stop“ bleibt bedienbar, weil er nichts speichert. `server-down`: Die Laufanzeige endet, das Ergebnis bleibt wie geladen, MSG-013 erklärt es.
- Kommt die Zusammenfassung im Moment des Klicks schon an, gilt, was zuerst eintrat.
- Neuer Text: „The saved result stays untouched until it arrives.“ (Gegenstück zum Text in UI-004).

### Entscheidungen der Agenten
| Entscheidung | Verworfene Alternative | Warum | Umkehrbar |
|---|---|---|---|
| Banner im Abschnitt „Result“ statt in der Chat-Nachricht | Laufanzeige im Chat | Es gibt bei der Zusammenfassung keine KI-Nachricht; das Banner steht dort, wo das Ergebnis gesperrt ist, und entspricht dem Banner in UI-004 | leicht |
| Kein automatischer Fokus auf „Stop“ | Fokus auf „Stop“ beim Start | Versehentlicher Abbruch durch Enter am Auslöser | leicht |

### Bewusst nicht enthalten
- Keine neue Meldung für den Abbruch (kein MSG-016, kein Toast). *Beispiel:* Nach „Stop“ erscheint nichts außer dem verschwundenen Banner.
- Keine Änderung an „Suggest sub-items“ oder dem Bedienweg „Summarize with AI“ (v0.4.7); keine neuen Screens, IDs, Flows, Daten; Requirements unverändert.

### Was sich geändert hat
- UI-003: Laufanzeige-Banner mit „Stop“ im Abschnitt „Result“, neuer Zustand `UI-003.summarizing` (Bild oben), Aktion „Stop“ ausformuliert (Fokus, Ergebnis), `read-only` und `server-down` ergänzt.
- UI-004 `disabled`: verweist auf denselben Ablauf. `DESIGN.md`: Zeile „KI läuft“ ergänzt.
- Unverändert: Look, übrige Wortlaute und Mockups.

### Deine Entscheidungen
Keine. (Annahme 1 bitte bestätigen; Empfehlung: bestätigen.)

### Lesetipps
- `screens/UI-003-workspace/screen.md`: Zeilen „Laufanzeige der Zusammenfassung“ und „Stop (Should)“, Zustände `summarizing`, `read-only`, `server-down`.
