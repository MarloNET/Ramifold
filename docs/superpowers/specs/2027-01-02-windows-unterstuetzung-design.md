# Ramifold unter Windows (experimentell): Spezifikation für das ganze Feature

- Feature: [#580](https://github.com/MarloNET/Ramifold/issues/580), Storys: [#578](https://github.com/MarloNET/Ramifold/issues/578), [#579](https://github.com/MarloNET/Ramifold/issues/579)
- Baut auf: Dateiablage und Startprüfungen aus Slice 0.1, MCP-Zugang aus [#547](https://github.com/MarloNET/Ramifold/issues/547)
- Stand: **Entwurf vom 02.01.2027, noch nicht freigegeben**

**[Owner]** = vom Owner entschieden. **[Annahme]** = Festlegung dieser Spec, wird mit ihr freigegeben.

## 1. Ziel und Warum

Ramifold läuft heute unter Linux. Unter Windows bricht voraussichtlich schon der erste Start ab, obwohl Node.js selbst dort läuft. Künftig soll man Ramifold unter Windows **erst einmal ausprobieren** können. **[Owner]**

**Ziele**
- Mit npm installieren, starten, planen und mit der KI chatten, ohne WSL
- Claude Code wird gefunden, egal ob mit dem nativen Installer oder mit npm installiert **[Owner]**
- Ein Pull Request, der Windows grundsätzlich kaputt macht, fällt vor dem Merge auf **[Owner]**

**Nicht im Umfang**
- Offizielle, mit Linux gleichwertige Unterstützung **[Owner]**
- WSL2 als unterstützter Weg **[Owner]**
- Wiederholtes Speichern, wenn Virenscanner oder OneDrive eine Datei kurz sperren; der vorhandene Speicherfehler erscheint **[Owner: seltene Fälle später]**
- Vorhandene Tests auf Windows umstellen **[Owner]**
- `start.sh`, `npm run start:test` und Entwicklung unter Windows **[Annahme]**
- Claude Code aus anderen Quellen (pnpm, Volta, eigene Wrapper), sofern keine `claude.exe` im `PATH` liegt **[Annahme]**
- Eigenes Installationsprogramm, Autostart, Windows-Dienst **[Annahme]**

**Darf nicht passieren**
- Die KI liest unter Windows `.ramifold/` oder Dateien außerhalb des Projektordners.
- Zwei Instanzen schreiben unbemerkt in denselben Projektordner.
- Das Verhalten unter Linux und macOS ändert sich.

## 2. Lösungswege und Entscheidung

| Weg | Bewertung |
|---|---|
| **A: Nativ** | **Vom Owner gewählt.** Für Nutzer am einfachsten, Projekte bleiben in normalen Windows-Ordnern. Braucht wenige Änderungen bei Dateisystem und Prozessen. |
| B: Nur WSL2 | Voraussichtlich kaum Code, aber Nutzer müssen Node.js und Claude Code in Linux einrichten. |
| C: Beides | Doppelter Aufwand für Test und Anleitung. |

**Umsetzung im Code [Annahme]:** kleine Windows-Zweige direkt an den betroffenen Stellen. Eine eigene Plattformschicht lohnt sich für drei Stellen nicht. Umfang: klein, geschätzt unter 100 Zeilen Produktcode plus Tests, CI-Job und README.

## 3. Verhalten und Änderungen

| Bereich | Heute unter Windows | Künftig |
|---|---|---|
| **Speichern** (`atomic-write.ts`) | `fsync` auf einen Ordner schlägt mit `EPERM` fehl, der Start meldet „not writable“. | Ordner-`fsync` entfällt unter Windows. Datei-`fsync` und `rename` bleiben. Fehler werden nicht pauschal geschluckt. |
| **Claude Code finden** (`src/server/agent/`) | `claude.exe` im `PATH` geht, `claude.cmd` von npm nicht. | Reihenfolge: `claude.exe` im `PATH`, sonst neben einer `claude.cmd` im `PATH` die Datei `node_modules\@anthropic-ai\claude-code\bin\claude.exe`. Nie über eine Shell. |
| **Chat nach Absturz** (`chat-file.ts`) | Eine halbe letzte Zeile lässt sich nicht abschneiden, der Chat ist nicht fortsetzbar. | Zum Abschneiden wird ein Handle ohne Append-Modus benutzt, auf allen Systemen gleich. |
| **Hängende Instanz** (`running-instance-probe.ts`) | `ps` fehlt, die Instanz gilt als beendet. | PowerShell liest die Befehlszeile des Prozesses. Enthält sie `ramifold.cjs`, erscheint die vorhandene Meldung zur hängenden Instanz. |

Dazu gilt:
- Die Suche nach Claude Code läuft bei jeder Prüfung neu. So stimmt der vorhandene Hinweis „Install Claude Code, then send your message again“ weiter. **[Annahme]**
- Versionsprüfung und KI-Anfragen benutzen dieselbe gefundene Datei. **[Annahme]**
- Wird nichts gefunden, erscheint die heutige Meldung. Es gibt keine neuen Texte in der Oberfläche. **[Annahme]**
- `RAMIFOLD_CLAUDE_CMD` und `RAMIFOLD_AGENT=fake` verhalten sich wie heute. **[Annahme]**
- Ctrl+C beendet Ramifold geordnet. Beim Schließen des Terminalfensters kann die Lock-Datei liegen bleiben; der nächste Start ersetzt sie. **[Annahme]**

### Bekannte Grenzen [Annahme]

- **Token-Datei:** Windows kennt die Dateirechte `0600` nicht. Die MCP-Datei einer KI-Anfrage erbt die Rechte des Projektordners. Wer diesen Ordner lesen darf, kann während der Anfrage das Token lesen. Das README empfiehlt deshalb einen Ordner im eigenen Benutzerprofil.
- **Symlinks:** `O_NOFOLLOW` fehlt unter Windows. Die vorhandenen Prüfungen beim Start, Laden und Speichern bleiben. Offen ist nur ein Link, der genau zwischen Prüfung und Schreiben entsteht.

### README

- Linux bleibt das unterstützte System, Windows 11 (x64) steht als **experimentell** daneben. **[Annahme]**
- Die Windows-Hinweise nennen beide Installationsarten von Claude Code, den empfohlenen Projektordner und mögliche Speicherfehler durch Virenscanner oder OneDrive.

## 4. Absicherung

**Je Pull Request [Owner]:** ein eigener Job auf `windows-latest`. Er baut, packt und installiert Ramifold mit npm, startet es einmal über den Befehl `ramifold` und führt einen neuen kurzen Integrationstest aus. Der Test nutzt die simulierte KI und läuft auch in den vorhandenen Jobs unter Linux und macOS. **[Annahme]**

**Vor der Freigabe von Hand:** auf einem echten Windows-11-PC mit angemeldetem Claude Code. Ergebnis, Windows- und Claude-Code-Version werden im Issue festgehalten. **Scheitert der Leseschutz (AK 9), wird Windows nicht freigegeben.**

## 5. Akzeptanzkriterien

**Automatisch im Windows-Job**
1. `npm install -g` mit dem gebauten Paket gelingt, und `ramifold <Ordner>` zeigt danach die lokale Adresse. Der Ordner war vorher leer, sein Pfad enthält ein Leerzeichen und einen Umlaut.
2. Plan anlegen, Ergebnis speichern und eine Chat-Nachricht mit simulierter KI beantworten gelingt. Nach einem Neustart ist alles unverändert da, und der Plan ist beschreibbar.
3. Nach einem harten Abbruch startet Ramifold im selben Ordner wieder, ohne dass jemand die Lock-Datei löscht.
4. Endet eine Chatdatei mit einer halben Zeile, wird beim nächsten Senden nur diese entfernt. Alle vollständigen Zeilen bleiben, und die neue Nachricht steht in der Datei.
5. Ein zweiter Start im selben Ordner meldet die laufende Instanz und beendet sich.
6. Die Prozessprüfung erkennt eine laufende Ramifold-Instanz als Ramifold und einen anderen Node-Prozess nicht.

**Automatisch auf jedem System**

7. Die Suche findet `claude.exe` im `PATH`, sonst die `claude.exe` neben `claude.cmd`. Ohne beides meldet sie „not found“. Wird Claude Code danach an einem dieser Orte installiert, findet es die nächste Prüfung ohne Neustart.
8. Alle vorhandenen Tests unter Linux bleiben grün. Ein fehlgeschlagenes Ordner-`fsync` gilt dort weiter als Speicherfehler.

**Von Hand unter Windows 11**

9. **Leseschutz:** Auf ausdrückliche Bitte liest die KI eine normale Projektdatei. Den Inhalt von je einer Testdatei in `.ramifold/` und außerhalb des Projektordners gibt sie nicht wieder, weder bei relativem noch bei absolutem Windows-Pfad mit `\` oder `/`.
10. Mit dem nativen Installer und mit der npm-Installation von Claude Code (jeweils nur eine vorhanden) gelingt eine Chat-Antwort.
11. Eine Rückfrage der KI als Karte und ein Vorschlag zur Änderung des Ergebnisses funktionieren (MCP-Zugang).
12. „Stop“ beendet eine laufende Antwort, und danach läuft kein zugehöriger Claude-Prozess weiter.
13. Ctrl+C beendet Ramifold, und die Lock-Datei ist weg.
14. Ein Plan bleibt bei 15 Minuten Arbeit mit aktivem Windows Defender beschreibbar und wird nicht fälschlich als extern geändert gemeldet.
15. Das README nennt Windows als experimentell und enthält die Hinweise aus Abschnitt 3.

## 6. Risiken

- Die Aussagen zum heutigen Verhalten stammen aus dem Code und dem Quelltext von libuv, nicht aus einem Lauf unter Windows. Der Windows-Job zeigt früh, ob weitere Stellen betroffen sind.
- Der Ort der `claude.exe` im npm-Paket gehört nicht zu einer zugesagten Schnittstelle (Stand 2.1.358). Ändert er sich, erscheint „not found“, und der native Installer bleibt als Ausweg.
- Ändert ein Virenscanner Zeitstempel, kann ein Plan als extern geändert gelten. AK 14 prüft das nur stichprobenartig.

## 7. Schnitt

1. **Ramifold startet und speichert unter Windows:** Speichern, Chat-Reparatur, Prozessprüfung, Windows-Job (AK 1 bis 6, 8, 13, 14)
2. **KI unter Windows nutzen:** Suche nach Claude Code, Prüfung des Leseschutzes, README (AK 7, 9 bis 12, 15)

Windows wird erst nach der zweiten Story im README genannt.
