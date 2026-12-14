# Archiv: Freigabe-Briefing Design v0.4.8 (ersetzt durch das Briefing des Entwurfs 0.5, MAR-2096)

## Freigabe-Briefing (v0.4.8)

### Kurzfassung
Slice 0.1 von Ramifold: Ein einzelner Entwickler plant ein Vorhaben als Baum (Vorhabenliste, Arbeitsbereich mit Baum links und Auftrag, Ergebnis und Chat rechts, dazu Dialoge; elf Screens). Diese Version 0.4 ändert **nur die Darstellung**: Du hast den Look „Werkbank“ gewählt; alle Screens sind neu als Mockups gebaut, jeder `screen.md` hat ein Screen-Konzept. Verhalten, Screens, Flows, Zustände und Wortlaute sind gegenüber 0.3.1 unverändert, die bisherigen Annahmen und Entscheidungen bleiben (die alten Annahmen-Karten zu 0.3.1 sind zurückgezogen). Version 0.4.2 schließt drei kleine Lücken (Icon-Tabelle, ein Tooltip je Baumzeile, zugänglicher Name der Baumzeile), siehe „Was sich geändert hat“. Stand jetzt ist Version 0.4.6 (Wortlaute und Klarstellungen, keine Verhaltensänderung). Die Bilder unten zeigen die wichtigsten Screens.

![UI-003 Arbeitsbereich: Baum links, Knoten mit Ergebnis und Chat rechts](screens/UI-003-workspace/default.png)

![UI-001 Vorhabenliste](screens/UI-001-project-list/default.png)

![UI-004 Ergebnis bearbeiten](screens/UI-004-result-editor/default.png)

![UI-005 Unterpunkt-Vorschläge](screens/UI-005-suggestions/default.png)

Jeder Screen hat ein aktuelles Bild; alle elf Screens (UI-001 bis UI-011) und die Zustände `empty`, `error`, `permission` (UI-003), `empty` (UI-001) und `validation` (UI-006) liegen unter `screens/`. Ohne Bild (nur Text in `screen.md`): die Zustände „read-only“ und „server-down“ (Layout wie `permission.png` mit dem jeweiligen Banner), „loading“, der Ansichtsmodus von UI-009 und die Zustände ohne eigenes Layout.

### So haben wir dich verstanden
| Deine Vorgabe (Quelle) | Unsere Auslegung | Beispiel |
|---|---|---|
| „Baum anzeigen, navigieren, ein-/ausklappen“ (Brief 9, REQ-007 bis -010) | Baum und Knotenansicht stehen auf **einer** Seite nebeneinander (UI-003). | Der Planer klickt links „2.2 Embedding-Modell – Concept“ und sieht rechts Auftrag, Ergebnis, Chat. |
| „Auf derselben Ebene sortieren“ (REQ-014) | „Move up“ / „Move down“ im Knotenkopf, kein Ziehen. | „Reranking“ steht als 2.3; zweimal „Move up“ macht es zu 2.1. |
| „Hinweis, wenn ein Kind neu festgelegt wurde“ (REQ-046) | Info-Banner im geöffneten Elternknoten, keine Markierung im Baum. | „Child 2.1 Chunking was fixed after this result was last saved.“ |
| „Datenabfluss-Hinweis vor der ersten KI-Anfrage“ (REQ-030) | Dialog mit Checkbox; **neu:** zwei Zeilen mehr (siehe Annahme 8); danach über „Data notice“ jederzeit lesbar. | Erste Frage → Dialog → „Continue“ → Frage geht los; „Cancel“ lässt sie im Feld stehen. |
| „Ergebnis gesperrt, wenn es in einem anderen Fenster bearbeitet wird“ (REQ-071) | Gesperrt ist nur das **Ergebnis**; Titel und Auftrag bleiben änderbar (A-UX-05). | In Fenster B lässt sich „Embedding“ umbenennen, obwohl A das Ergebnis bearbeitet. |
| „Änderung von außen: darf keine Änderung speichern“ (REQ-074) | Ab Erkennung ist das ganze Vorhaben bis zum Neustart nur lesbar; erkannt wird beim Speichern **und** beim Öffnen von Vorhaben und Knoten. Der Export `PLAN.md` zählt nicht als Änderung. | `git pull` ändert einen Knoten; beim nächsten Öffnen eines Knotens zeigt das Fenster „Read-only“. Ändert `git pull` nur `PLAN.md`, bleibt alles bedienbar. |
| Look: „Werkbank“ gewählt (deine Antwort auf MAR-1390) | Kompakt, nüchtern, kühles Grau, ein Petrol-Akzent nur für Auswahl und Hauptaktion; IBM Plex; Statussymbole statt Statuswörtern im Baum (`DESIGN.md`). | Im Baum steht „2.3 Reranking“ mit einem gestrichelten Kreis; „No result yet“ erscheint als Tooltip. |
| „Oberfläche Englisch“ (REQ-068) | Alle Oberflächentexte englisch, Beispielinhalte deutsch. | Schaltfläche „Export“; der Knotentitel „Retrieval“ bleibt Inhalt. |

### Kritische Annahmen – bitte einzeln bestätigen
1. **Entwürfe bleiben im Fenster.** Ungespeicherte Ergebnistexte und Chat-Eingaben bleiben beim Wechsel zwischen Knoten und Liste erhalten, nicht beim Neuladen (der Browser fragt vorher). *Beispiel:* 10 Minuten am Ergebnis von „2 Retrieval“ gearbeitet, kurz „3 Evaluation“ geöffnet, zurück: Text da. F5 und „Leave site?“ bestätigt: Text weg. *Wenn falsch:* Erhalt beim Neuladen wäre eine neue Funktion mit Datenschutzfolgen. (UI-003/-004; REQ-071, -073)
2. **Festlegen mit einem Klick.** „Save as fixed plan“ speichert ohne Bestätigungsdialog. *Beispiel:* Fehlklick bei 2.2 lässt sich durch erneutes Bearbeiten und „Save as concept“ korrigieren (REQ-044). *Wenn falsch:* ein Dialog kommt hinzu. (UI-004)
3. **Export ohne Rückfrage, überschreibt vollständig.** „Export“ überschreibt `PLAN.md` des Vorhabens ohne Rückfrage, auch wenn sie von Hand geändert wurde; Banner mit Pfad. Im gesperrten Vorhaben („read-only“) ist Export abgewiesen. *Beispiel:* Montag exportiert, Dienstag von Hand ergänzt, Mittwoch wieder „Export“: die Handänderung ist weg (nur Git hat sie noch). (UI-003; REQ-049)
4. **Chat beim Bearbeiten ausgeblendet.** Solange der Editor offen ist, ist der Chat des Knotens ausgeblendet; der Entwurf bleibt beim Knotenwechsel. *Beispiel:* Rückfrage an die KI mitten im Überarbeiten: erst speichern oder Editor verlassen. *Wenn falsch:* UI-003/-004 werden umgebaut. (siehe „Deine Entscheidungen“)
5. **Neu – „not sent“ und „Send again“ (D3a).** „not sent“ erscheint nur, wenn die Nachricht schon gespeichert ist, Claude Code sie aber vor der Antwort abweist (nicht angemeldet, Prozess startet nicht). Sie bleibt mit Ursache im Verlauf; „Send again“ schickt **dieselbe** Nachricht erneut (keine Kopie), nur solange sie die jüngste des Chats ist. Alle anderen Abweisungen (andere Anfrage läuft, Hinweis unbestätigt, Claude Code nicht installiert oder zu alt, read-only, Ramifold beendet) geschehen vor dem Speichern: die Nachricht bleibt im Eingabefeld. Fehler vor dem ersten Textteil (Netzwerk, Limit) ergeben eine KI-Antwort „incomplete“ ohne Text mit Ursache. *Beispiel:* Anmeldung abgelaufen; im Chat steht „not sent – Claude Code is not signed in“; nach Anmeldung im Terminal klickt der Planer „Send again“, die Antwort folgt. (UI-003; REQ-004, -028)

### Weitere Annahmen
**Ebenfalls kritisch** (schon Teil früherer, vom Product Owner geprüfter Fassungen; keine einzelne Antwort nötig, Widerspruch jederzeit möglich):
- **Datenabfluss-Hinweis mit Checkbox**, „Data notice“ dauerhaft in der Kopfzeile. *Beispiel:* Wer das Repo klont, sieht den Hinweis bei der ersten Frage. (UI-009; REQ-030)
- **„nicht angemeldet“ = „abgelaufen“.** Ramifold unterscheidet beides nicht: **eine** Meldung, Schritt „im Terminal `claude` starten, anmelden, erneut senden“, kein Neustart; nach `claude update` genügt erneut senden. *Beispiel:* „Claude Code is not signed in. Open a terminal, run "claude" …“ (MSG-001)
- **Wortlaute KL-01 bis KL-05** (v0.3.1, vom Product Owner geprüft, keine neuen Flows oder Screens): Speichern scheitert mit Ursache (MSG-002); Vorschläge und Zusammenfassung haben eigene Fehlerbanner ohne „Send again“ (MSG-015/-016); unerwartete Fehler verweisen aufs Terminal (TERM-013); „Suggest sub-items“ ersetzt offene Vorschläge ohne Rückfrage. *Beispiel:* Zwei Karten umbenannt, erneut „Suggest sub-items“: Änderungen weg. *Wenn falsch:* ein Bestätigungsdialog kommt hinzu.
- **Datenabfluss-Hinweis nennt zwei weitere Tatsachen (CC-06, Entscheidung Product Owner).** (1) Claude Code legt Sitzungsprotokolle der Gespräche lokal in `~/.claude/` ab; (2) die KI kann im Web suchen und Seiten öffnen. Die Anmeldeart bleibt ungenannt (OQ-01 offen). *Beispiel:* Der Planer sieht vor der ersten Frage, dass seine Gespräche auch lokal liegen. (UI-009; REQ-030)
- **Anzeige „Simulated AI“.** Im simulierten Modus (`RAMIFOLD_AGENT=fake`, Abnahmetests) zeigt die Kopfzeile dauerhaft „Simulated AI“, damit eine erfundene Antwort nicht für echt gehalten wird; im Normalbetrieb fehlt die Marke. (UI-001, UI-003; TERM-012)
- **Andere Fenster sehen nur „läuft“.** Ein zweites Fenster zeigt während einer KI-Anfrage nur „AI request running in 2.2 Embedding“ ohne Teiltext; die Antwort erscheint dort erst nach erneutem Öffnen des Knotens. *Beispiel:* A streamt in 2.2, B zeigt nur die Laufanzeige. (UI-003; REQ-019, -069)
- **Geöffnete Stände können veraltet sein.** Erkennt Ramifold beim Öffnen eines Vorhabens oder Knotens eine Änderung von außen, bleibt der zuvor geladene (möglicherweise veraltete) Stand sichtbar, mit „Read-only“ und Ursache, ohne automatisches Neuladen; andere Fenster erfahren es erst bei ihrer nächsten Öffnen- oder Speicheraktion. *Beispiel:* Nach `git pull` zeigt Knoten 3 „Read-only“; Neustart lädt den neuen Stand. (UI-003; REQ-074)
- **Adresse.** `http://localhost:<port>` funktioniert wie `http://127.0.0.1:<port>`; jede andere Adresse bekommt eine schlichte englische Abweisungsseite ohne Ramifold-Layout („This address is not allowed. …“, MSG-014).

**Übrige:**
- Vorhabenliste nach Anlagedatum aufsteigend (A-UX-07); Baum 260 px, einklappbar (Entwurf 0.5, löst A-UX-08 ab); die Should-Funktionen aus OQ-09 (schrittweise Antwort, Abbrechen) sind enthalten.
- Seitentitel unterscheidet Instanzen: `<Vorhabentitel> – <Ordnername> – Ramifold`, in der Liste `Projects – <Ordnername> – Ramifold`; das Symbol ist überall gleich (CC-13).
- Neustart-Hinweis nur noch bei „Claude Code nicht installiert“ (Rückfall: erst installieren und erneut senden, sonst Ramifold aus einem neuen Terminal starten; Ramifold prüft vor jeder Anfrage erneut, ein Neustart ist nicht zwingend; Wortlaut festgelegt in MSG-001, KL-03).

### Entscheidungen der Agenten
| Entscheidung | Verworfene Alternative | Warum | Umkehrbar |
|---|---|---|---|
| **DL-01:** Doppelbedeutungen aufgelöst durch neue Symbole `refresh-cw`, `folder-plus`, `file-x` (Vorschlag des Software Architects war nur `refresh-cw` und Ergänzungen; die anderen zwei Auflösungen sind unsere Ergänzung) | dasselbe Symbol mit Begründung „gleiche Aktion“ | Die Aktionen sind verschieden („New project“ ≠ „Add child“; „Discard draft“ löscht nichts am Knoten). *Beispiel:* Papierkorb steht nur für „Delete“. | leicht |
| Statuswort im Baum: Name der Zeile + Tooltip der Zeile (auch bei Tastaturfokus) | eigener Fokuspunkt am Symbol | kein neues Element, keine Zusatzbedienung (FIND-PO-V2) | leicht |
| Baum und Knoten auf einer Seite | getrennte Seiten | Baum bleibt beim Arbeiten sichtbar (REQ-053) | mittel |
| „Move up/Move down“ statt Drag-and-drop | Ziehen | Tastatur Pflicht (REQ-062) | leicht |
| Vorschläge als Panel mit Karten; Kontext als Seitenpanel | Dialog / eigene Seite | Prüfen braucht Platz, schneller Rückweg | mittel |
| Status im Baum als Symbol (Form unterscheidet), das Wort als Tooltip und zugänglicher Name; in der Pille im Abschnitt „Result“ Symbol + Wort | Symbol + Wort in jeder Zeile (v0.3.1) | Neue Regel „Icons statt Wörter“, mehr Baum sichtbar; „nicht nur Farbe“ ist durch die Form erfüllt. *Beispiel:* der Haken-Kreis bei „2.1 Chunking“ heißt für Screenreader „Fixed plan“. Darstellung, keine Verhaltensänderung | leicht |
| Knotenaktionen „Rename“, „Edit objective“, „Add child“, „Move up/down“ als Icon-Zeile mit Tooltip; „Delete“ bleibt Text | Text-Buttons (v0.3.1) | Frequente Zeilenaktionen als Icons; die Aktion mit Folgen behält das Wort. Gleiche Aktionen, gleiche Namen | leicht |
| Chat bleibt unter dem Ergebnis im Arbeitsbereich (Platzierung unverändert) | Chat als Tab oder Seitenpanel | Das wäre eine Verhaltensänderung; nicht geändert | – |
| „read-only“ und „Ramifold läuft nicht mehr“ als dauerhafte Banner, Eingaben bleiben stehen | Einzelfehler je Aktion | Text lässt sich vor dem Neustart sichern | leicht |
| **E-UX-01:** „Send again“ auch an einer unvollständigen KI-Antwort („incomplete“), nicht bei „aborted“; nur an der jüngsten Nachricht | nur bei „not sent“ | REQ-028 verlangt „erneut senden“; „aborted“ hat der Planer selbst gewollt. Die unvollständige Antwort bleibt stehen, die neue folgt darunter. *Beispiel:* Antwort bricht nach zwei Teilen mit „Usage limit reached“ ab; nach dem Limit klickt der Planer „Send again“. | leicht |
| **E-UX-02:** Marke „Simulated AI“ in der Kopfzeile | nur im Terminal | Gefahr, simulierte Antworten für echt zu halten; kleines Element, nur im Testmodus | leicht |
| Ein Zustand „nicht angemeldet“ (auch abgelaufen) | zwei Meldungen | gleicher Schritt, Baseline v0.3 | leicht |

### Bewusst nicht enthalten
- Keine Anzeige und keine Bedienung für Werkzeuge, Skills, MCP-Server oder Werkzeugfreigaben, auch kein ausgegrautes Feld (*Beispiel:* kein Menüpunkt „Tools“). Nur ein Textabschnitt „Ausblick Werkzeugfreigabe“ in Abschnitt 8 beschreibt die spätere Absicht (Owner-Hinweis, REQ-024).
- Keine Versionsansicht, Verweise, Verschieben in andere Eltern, mehrere Chats, Material, Einstellungen, Suche, Konto, Dark Mode, Mobil-/Tablet-Layout, Mockups für Terminal-Ausgaben und Banner-Zustände.

### Was sich geändert hat
**Version 0.4.8 (Delta):** siehe [`briefing-delta-v0.4.8.md`](briefing-delta-v0.4.8.md): „Stop“ in der Laufanzeige der Zusammenfassung im Abschnitt „Result“ von UI-003 (Klarstellung innerhalb REQ-021, AC-REQ-021-02).

**Version 0.4.7 (Delta):** siehe [`briefing-delta-v0.4.7.md`](briefing-delta-v0.4.7.md): Bedienweg „Summarize with AI“ aus dem Editor UI-004 und erneutes Öffnen eines Knotens mit Ergebnisbearbeitung (Design-Klarstellung innerhalb REQ-073).

**Version 0.4.6 (keine Verhaltensänderung):** Meldungen bei Vorschlägen und Zusammenfassung nennen bei nicht angemeldetem Claude Code jetzt den Schritt zur Anmeldung. *Beispiel:* „The AI request failed. Cause: Claude Code is not signed in. The plan is unchanged. Open a terminal, run "claude" and sign in, then try again.“ Alle anderen Ursachen bleiben wie bisher („… Try again.“). Außerdem ein Satz zur Planspalte widerspruchsfrei gemacht: beim Knotenwechsel bleibt der gewählte Zustand erhalten.

**Version 0.4.5 (keine Verhaltensänderung; erster Satz abgelöst durch Design 0.5, MAR-2129: Anfangszustand unter 1024 px ist jetzt „zu“):** Unter 1024 px (starker Zoom) ist der Baum beim Öffnen eines Vorhabens sichtbar („Hide plan“) und bleibt so, wie der Planer ihn gewählt hat. Warnbanner werden Screenreadern wie Fehlerbanner gemeldet.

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

### Deine Entscheidungen
1. **Editor und Chat gleichzeitig?** (a) Chat beim Bearbeiten ausgeblendet (Entwurf); (b) Editor über dem Chat. Empfehlung: (a).
2. **Festlegen mit Bestätigung?** (a) ein Klick (Entwurf); (b) Bestätigungsdialog. Empfehlung: (a).
3. **Should-Funktionen aus OQ-09** (REQ-020/-021) sind enthalten; Entscheidung zum Slice-Zuschnitt steht aus; das Design lässt sich ohne Umbau kürzen.
4. **Look:** beantwortet (Werkbank, 2026-11-24); keine neue Frage. Du siehst das Ergebnis mit dieser Freigabe; eine andere Wahl wäre eine Neugestaltung.

### Lesetipps
`DESIGN.md` (der gewählte Look, Icons, Kontraste), `screens/UI-003-workspace/screen.md` (Kern mit Screen-Konzept), Abschnitt 5 unten (Meldungen im Wortlaut), Abschnitt 8 (Ausblick Werkzeugfreigabe).
