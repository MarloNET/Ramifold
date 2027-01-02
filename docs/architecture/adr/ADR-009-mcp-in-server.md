## ADR-009 – Werkzeug für die KI: MCP-Schnittstelle im laufenden Ramifold-Server

- **Slug:** `mcp-in-server`
- **Status:** **angenommen (Owner-Entscheidung 2027-01-01, #547)**
- **Kontext:** Der Planer bittet die KI im Chat um eine Änderung am Ergebnis und will sie vor dem Speichern sehen. Dafür braucht die KI einen Weg, Ramifold eine Änderung zu übergeben. Bisher kann sie nur lesen (ADR-004). ADR-004 sah für später einen eigenen MCP-Server als Kindprozess von Claude Code vor.
- **Optionen:**
  1. **A: Werkzeug über MCP im Ramifold-Server.** Die KI bekommt Fehler zurück und korrigiert sie selbst, der Chattext bleibt sauber, spätere Features können darauf aufbauen. Nachteil: neue lokale Schnittstelle.
  2. B: Block in der Chat-Antwort. Etwas weniger Code, aber Formatfehler bleiben stehen, und der Block muss beim Schreiben ausgeblendet werden.
  3. C: zweite KI-Anfrage. Jedes Mal mehr Wartezeit und Tokens.
- **Entscheidung:** Weg A, als `POST /mcp` am vorhandenen Server, ohne eigenen Prozess und ohne MCP-Paket.
  - **Zwei Werkzeuge:** `propose_result_change` übergibt einen Vorschlag und speichert nichts am Ergebnis. `ask_questions` übergibt Rückfragen an den Planer und wartet nicht auf die Antwort (#558). Beide haben keinen Parameter für den Knoten; er ergibt sich aus der laufenden Anfrage. Der letzte angenommene Aufruf wird erst mit einer vollständigen Antwort in die Chatdatei geschrieben.
  - **Protokoll:** `initialize`, Benachrichtigungen, `tools/list` und `tools/call` mit JSON-Antworten. Unbekannte Methoden ergeben `-32601` mit HTTP 200, `GET` und `DELETE` ergeben 405.
  - **Gleiche Werkzeugliste für alle Anfragen:** Auch „Suggest sub-items“ und „Summarize with AI“ bekommen die Werkzeuge, damit der Cache der abgezweigten Sitzung erhalten bleibt. Aufrufe werden dort abgelehnt.
- **Schutz:**
  - Zufälliger Schlüssel je KI-Anfrage (256 Bit) als `Authorization: Bearer`. Er gilt nur, solange diese Anfrage läuft, auch im Ersatzlauf nach einer unbekannten Sitzung, und nur für ihren Knoten. Ohne gültigen Schlüssel: 401 ohne Daten, geprüft vor dem Lesen des Körpers.
  - Bindung an `127.0.0.1` und Host-Prüfung aus ADR-007 gelten weiter. Anfragen mit `Origin` werden abgelehnt, weil nur Browser ihn senden.
  - Adresse und Schlüssel stehen nur in `.ramifold/local/tmp/<requestId>.mcp.json`. Die Datei hat von Anfang an die Rechte `0600` und wird wie die anderen Laufdateien gelöscht. Der Schlüssel steht nie in Startparametern, Logs oder Fehlerberichten.
  - Zu den Startoptionen kommen nur `--mcp-config` und die Werkzeuge in `--allowedTools`. Die eingebauten Werkzeuge bleiben lesend, `.ramifold/` bleibt für die KI gesperrt, MCP-Server des Nutzers bleiben durch `--strict-mcp-config` außen vor.
- **Beleg:** Wegwerf-Versuch am 2027-01-01 mit Haiku, 15 Läufe, Claude Code 2.1.248 und 2.1.358.
  - `--mcp-config` mit HTTP und Schlüssel funktioniert zusammen mit `--restricted` auch in 2.1.248. Die Mindestversion bleibt.
  - Mit derselben Werkzeugliste bleibt der Cache der Abzweigung erhalten (rund 300 neue Tokens). Ohne das Werkzeug geht er in 2.1.248 ganz verloren.
  - Claude Code schickt zuerst `server/discover`. Nach `-32601` mit HTTP 200 folgt `initialize` mit `protocolVersion` `2025-11-25`.
  - Jeder Prozessstart wiederholt den Verbindungsaufbau, einschließlich `GET` (405). Ein `Origin` kommt nicht mit.
- **Folgen:** Abweichung von ADR-004: HTTP direkt zum laufenden Server statt eines Kindprozesses. Weitere Werkzeuge können dieselbe Schnittstelle nutzen. Ist sie nicht erreichbar, funktioniert der Chat weiter; die KI kann dann keine Änderung vorschlagen.
- **Risiken:** Claude Code kann den Verbindungsaufbau ändern; dann fehlt das Werkzeug, bis Ramifold angepasst ist. Wer als derselbe Nutzer Dateien lesen kann, kann auch den Schlüssel lesen (A-05, akzeptiert); er könnte damit nur einen Vorschlag machen oder eine Rückfrage stellen.
- **Umkehrbarkeit:** leicht. Route, Werkzeugzugang und zwei Startoptionen entfallen; gespeicherte Vorschläge bleiben lesbar.
