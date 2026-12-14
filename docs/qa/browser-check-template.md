# Prüfvorlage: Abnahme-Abläufe in den unterstützten Browsern (REQ-067)

Manueller Nachweis zu REQ-067 für das, was die CI nicht prüft (Technical Specification Abschnitt 5, Zeile REQ-067;
FIND-031; Restrisiko TS-R-09). Die CI führt alle End-to-End-Tests bei 1280 × 800 Pixeln in den Playwright-Engines
Chromium, Firefox und WebKit aus; diese entsprechen etwa der aktuellen Hauptversion. WebKit ist die Engine von Safari,
aber nicht Safari selbst.

Diese Vorlage deckt ab:

- Chrome der **vorherigen** Hauptversion (Linux oder macOS),
- Firefox der **vorherigen** Hauptversion (Linux oder macOS),
- Safari der **aktuellen** Version auf macOS, wenn ein Mac verfügbar ist.

Ausgefüllt wird die Vorlage als Protokoll, je Browser ein Exemplar, als Kommentar im Issue #163 (nicht im Pull Request).

## Vorbereitung

1. Ramifold aus einem frischen Klon mit `./start.sh <Projektordner>` starten (Architecture Baseline Abschnitt 11). Für
   Abläufe mit KI genügt der simulierte Modus (`RAMIFOLD_AGENT=fake ./start.sh <Projektordner>`); das Terminal zeigt
   dann „Simulated mode“.
2. Testdaten: ein leerer Projektordner für FLOW-001; für die übrigen Abläufe das Vorhaben aus FLOW-001 weiterverwenden.
   Ohne Ordner startet `./start.sh` mit dem Demo-Vorhaben in `./.demo/rag-projekt`.
3. Browserfenster auf mindestens 1280 Pixel Breite stellen.
4. Jeden Ablauf **zweimal** durchgehen:
   - **Tastatur:** nur mit Tastatur (Tab, Umschalt+Tab, Pfeiltasten, Enter, Leertaste, Esc). Der Fokus ist immer
     sichtbar, jede Aktion ist erreichbar, Dialoge geben den Fokus beim Schließen zurück.
   - **200 % Zoom:** Browser-Zoom auf 200 % (Strg/Cmd und +). Kein Inhalt und keine Aktion geht verloren, nichts
     überdeckt sich unbedienbar; Verhalten bei schmaler Breite wie im Design (`docs/ux/`).
5. Ergebnis je Ablauf: `bestanden`, `nicht bestanden` (mit Beschreibung) oder `nicht geprüft` (mit Grund).

## Abläufe

Die Abläufe sind die Flows des UI/UX Designs (`docs/ux/uiux-design.md`, Abschnitt Flows; Technical Specification 7.2).

| Ablauf | Schritte | Prüfen |
|---|---|---|
| FLOW-001 Start, Vorhaben wählen oder anlegen | Adresse aus dem Terminal öffnen; UI-001 zeigt die Liste (leer: Zustand empty); „New project“, Titel und Auftrag eingeben, „Create project“; zurück zur Liste, Vorhaben per Titel öffnen | UI-001, UI-002 und UI-003 mit Wurzelknoten erscheinen; Validierung bei leerem Titel |
| FLOW-002 Baum bearbeiten und navigieren | Knoten mit Pfeiltasten wählen, ein- und ausklappen; „Add child“, „Rename“, „Edit objective“, „Move up/down“, „Delete“ mit Bestätigung | Nummerierung stimmt; Meldungen und Dialoge UI-006, UI-007 bedienbar |
| FLOW-003 Chat im Knoten | Knoten öffnen, Nachricht schreiben, „Send“; beim ersten Mal UI-009 mit „Continue“ bestätigen; Antwort abwarten; „Show context“ (UI-008) | Laufanzeige, Antwort als Markdown, Kontextansicht lesbar |
| FLOW-004 Unterpunkte vorschlagen | „Suggest sub-items“; in UI-005 Titel einer Karte ändern; „Accept“, „Accept all“, „Discard“, „Discard all“ | Neue Kinder erscheinen im Baum; Validierung bei leerem Titel |
| FLOW-005 Ergebnis festlegen und Rückfluss | „Summarize with AI“; in UI-004 Entwurf bearbeiten; „Save as concept“ bzw. „Save as fixed plan“; Elternknoten öffnen | Laufanzeige mit „Stop“; Ersetzen-Rückfrage UI-010, wenn Ungespeichertes ersetzt würde; Rückfluss-Hinweis beim Elternknoten |
| FLOW-006 Export | „Export“ in der Kopfzeile | Banner „Exported to <Pfad>“; `PLAN.md` liegt im Projektordner |
| FLOW-007 Mehrere Fenster, Änderung von außen | Zweites Fenster mit derselben Adresse; in Fenster A Ergebnis bearbeiten, in Fenster B denselben Knoten öffnen | Fenster B zeigt das Ergebnis nur lesbar (MSG-011), „Check again“ prüft neu |
| FLOW-008 Datenabfluss-Hinweis | Erste KI-Anfrage in einem neuen Vorhaben; UI-009 erscheint; einmal abbrechen, dann „Continue“; später „Data notice“ in der Kopfzeile | Abbrechen sendet nichts, Nachricht bleibt; Ansichtsmodus von UI-009 |
| FLOW-009 Ramifold läuft nicht mehr | Ramifold im Terminal beenden (Strg+C), danach im Fenster eine Aktion ausführen | Dauerhaftes Banner MSG-013; Eingaben bleiben stehen |

## Protokoll (je Browser kopieren und ausfüllen)

```text
Browser: <Chrome | Firefox | Safari>
Version: <z. B. 147.0.7727.55>  (vorherige Hauptversion bei Chrome und Firefox, aktuelle bei Safari)
Betriebssystem: <z. B. Ubuntu 24.04 | macOS 26.1>
Ramifold-Commit: <vollständiger SHA>
Datum, Prüfer: <JJJJ-MM-TT>, <Name>
```

| Ablauf | Tastatur | 200 % Zoom | Ergebnis | Befund |
|---|---|---|---|---|
| FLOW-001 | | | | |
| FLOW-002 | | | | |
| FLOW-003 | | | | |
| FLOW-004 | | | | |
| FLOW-005 | | | | |
| FLOW-006 | | | | |
| FLOW-007 | | | | |
| FLOW-008 | | | | |
| FLOW-009 | | | | |

Gesamtergebnis: `bestanden` nur, wenn alle Abläufe in beiden Durchgängen bestanden sind. Befunde als Bug mit Browser,
Version, Ablauf und Schritt melden.
