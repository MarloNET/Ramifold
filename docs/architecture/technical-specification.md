# Technical Specification – Ramifold

| Feld | Wert |
|---|---|
| Projekt | Ramifold (https://github.com/MarloNET/Ramifold) |
| Dokumenttyp | Technical Specification (Paperclip-Dokument `technical-specification`; v0.1 und v0.2 an MAR-1383, v0.3 an MAR-1392, v0.4 an MAR-1398, v0.5 an MAR-1401, v0.6 an MAR-1404, v0.7 an MAR-1408, v0.8 an MAR-1412, v0.9 an MAR-1414, v0.10 an MAR-1416, v0.11 an MAR-1436, v0.12 an MAR-1455, v0.13 an MAR-1459, v0.14 an MAR-1484, v0.15 an MAR-1495, v0.16 an MAR-1515, v0.17 an MAR-1534, v0.18 an MAR-1546, v0.19 an MAR-1597, v0.20 an MAR-1698, v0.21 an MAR-1719, v0.22 an MAR-1764, v0.23 an MAR-1798, v0.24 an MAR-1823, v0.25 an MAR-1906, überarbeitet an MAR-1915, v0.26 an MAR-1939, v0.27 an MAR-1974; nach Freigabe `docs/architecture/technical-specification.md`) |
| Version | **v0.27** (Delta zu Design v0.4.8, Change Management, Gate MAR-1967, Auftrag und Cross-Check MAR-1974, Anlass Issue #115 und Task #259: „Stop“ in der Laufanzeige der Zusammenfassung im Abschnitt „Result“ von UI-003, neuer Zustand `UI-003.summarizing`; Klarstellung innerhalb REQ-021 (AC-REQ-021-02), Requirements v0.4 unverändert; Abbruch über den vorhandenen Endpunkt, keine neue Einheit, neue Abfrage `windowStore.ownSummaryIn`; Laufanzeige endet bei server-down in UI-003 und UI-004; Fokusregel nach dem Ende in UI-003; Auslegungen AL-10 bis AL-12; geändert: Metadaten, Freigabe-Briefing (Delta v0.27), 1, 2.5, 2.7, 2.10, 2.16, 4.3, 4.4, 4.6, 6, 7, 8.6, 9, 10; Baseline v0.9 und ADRs v0.7 unverändert). **v0.26** (Klarstellungs-Nachtrag N-26 und N-27, MAR-1939, Anlass Code Review Runde 1 von PR #250, Issue #236, MAR-1935/MAR-1936, Hinweis des QA Lead: Einen unerwarteten Fehler nach der `202`-Antwort einer KI-Anfrage meldet `AiRequestCoordinator` genau einmal als `internal_error`, wenn das Speichern der Art am Ende ihn weitergibt (N-26) oder wenn er den Start des Rückfall-Laufs nach `session_unknown` verhindert (N-27). Bei N-26 leitet der Koordinator den Ausgang je Art ab: Ein vollständiger Lauf endet bei Vorschlägen und Zusammenfassung dann mit `failed` und `unknown`, nicht mit `complete`; 2.6, 2.14, 4.3 und 10 sind angeglichen; keine freigegebene Entscheidung geändert, Abschnitt 10; sonst Inhalt wie v0.25, überarbeitet). **v0.25, überarbeitet** (Korrektur für Architecture Review Runde 2, Auftrag MAR-1915, nach Runde 1 MAR-1912: FIND-041 „Fenster zeigt den Knoten“ eindeutig über `planViewStore.showsNode` mit Zustand „kein Vorhaben“ (`planViewStore.close`, aufgerufen von `WorkspaceScreen` beim Aushängen), Ende ohne Eintrag in der Vorhabenliste ohne `POST …/result-lock`; FIND-042 eigene Sequenz „Ende im auslösenden Fenster“; H-16 Auslegung AL-09 zum leeren Feld; H-17 Metadaten; H-18 Vormerkung für das nächste Baseline-Delta; geändert: Metadaten, Freigabe-Briefing (Delta), 2.4, 2.5, 2.7, 2.10, 4.3, 4.6, 6, 7, 8.5, 9, 10; Baseline v0.9 und ADRs v0.7 unverändert). **v0.25** (Delta zu Design v0.4.7, Change Management, Gate MAR-1892, Auftrag MAR-1906, Grundlage Cross-Check MAR-1902: Bedienweg „Summarize with AI“ in UI-004, Öffnungsregel „Eintrag → UI-004“, Begriff „ungespeichert“ mit `needsReplaceConfirmation` (D-1), UI-004.disabled, Serverregel nach Option E, fensterweite Behandlung des Endes einer eigenen Zusammenfassung, Banner-Art `running` (D-2), neue Einheiten `SummarizeAction` und `ownSummaryEnd`; geändert: Metadaten, Freigabe-Briefing (Delta), 1, 2.5, 2.10, 2.11, 2.16, 4.3, 4.4, 4.6, 6, 7, 8.5, 9, 10; Baseline v0.9 und ADRs v0.7 unverändert). v0.24 (Klarstellungs-Nachtrag N-24 und N-25, MAR-1823, Anlass Code Review Runde 1 von PR #234, Issue #150, MAR-1809, Finding CR-234-02, und Rückfrage zu `internal_error`: Ein `errno`-Code ist ein `code` nach `^E[A-Z0-9]{1,15}$`, erkannt an jeder Stelle nur mit `errnoCodeOf` in `codes`; Codes wie `ERR_INVALID_ARG_VALUE` sind keine Schreibfehler, sondern unerwartete Fehler; jeden Fehler, den `toHttpError` auf `500 internal_error` abbildet, meldet genau einmal der Fehlerbehandler von `createHttpApp`, `AiRequestCoordinator` meldet ihn nicht mehr selbst; 2.0, 2.1, 2.6, 2.14, 4.3 und 5 sind angeglichen; keine freigegebene Entscheidung geändert, Abschnitt 10). v0.23 (Klarstellungs-Nachtrag N-22 und N-23, MAR-1798, Anlass Rückfrage des Developers zu Issue #150, MAR-1794: Einen gescheiterten Schreibauftrag eines Vorhabens meldet genau einmal `WriteQueue`; die Antwort `500 save_failed` bildet der Besitzer des Auftrags (`PlanRegistry`, `ChatService`), ohne selbst zu melden; `local/consent.json` und die Dateien eines Laufs melden wie bisher `ConsentService` und `AiRequestCoordinator`; `IdempotencyCache` hält auch Fehlerantworten, ein neuer Versuch ist eine neue Anfrage; 2.0, 2.12, 2.14, 4.3 und 5 sind angeglichen; keine freigegebene Entscheidung geändert, Abschnitt 10). v0.22 (Klarstellungs-Nachtrag N-21, MAR-1764, Anlass Code Review von PR #223, Issue #121, MAR-1752: Den Kontext der nächsten Chat-Nachricht bildet nur `ChatService.nextContext`, für Schritt 7 des Chat-Laufs und für `GET …/context`; `PlanService.previewContext` delegiert an `ChatService.previewContext`; 2.7 und 2.8 (Sequenzen F-07 und F-08) sowie 4.3 und 7.1 sind angeglichen; keine freigegebene Entscheidung geändert, Abschnitt 10). v0.21 (Klarstellungs-Nachtrag N-20, MAR-1719, Anlass Code Review Runde 1 von PR #214, Issue #109, MAR-1718, CR-214-01: Eine Chat-Datei, die nur aus der gültigen Kopfzeile ohne `\n` besteht, ist nach 2.3 Regel 3 und 3.1 lesbar und erhält vor dem nächsten Anhängen ihr `\n` wie jede gültige letzte Zeile; 2.14 Schritt 2 ist angeglichen; keine freigegebene Entscheidung geändert, Abschnitt 10). v0.20 (Klarstellungs-Nachtrag N-18 und N-19, MAR-1698, Anlass Code Review und QA von PR #208, Issue #105, MAR-1685/MAR-1691, CR-208-02: Erfasst das geordnete Beenden eine KI-Anfrage in den Schritten 4 bis 7 von 2.6, startet kein Prozess mehr, die Anfrage endet ohne Antwort mit einem Eintrag `ai_request_failed` `instance_stopped`, und `stopForShutdown` wartet auf sie; `detail` von `save_failed` ist der bloße `errno`-Code; keine freigegebene Entscheidung geändert, Abschnitt 10). v0.19: Klarstellungs-Nachtrag N-17, MAR-1597, Anlass Code Review Runde 1 von PR #193, Issue #81, MAR-1594: Ein Positionsschlüssel, den `fractional-indexing` nicht annimmt, verletzt das Schema, das Vorhaben ist dann `damaged` (2.3 Regel 3); Standardschlüssel des Seeds über `positionKeys`; keine freigegebene Entscheidung geändert, Abschnitt 10). v0.18: Klarstellungs-Nachtrag N-14 bis N-16, MAR-1546, Anlass Story-Abnahme #16 MAR-1535, OBS-4 bis OBS-6: Abbruch mitten in Startschritt 7 lässt die bis dahin angelegten Teile des Bereichs stehen; Vorprüfung von `start.sh` mit eigenem Wortlaut statt TERM-006; Pfad unter einer Datei (`ENOTDIR`) in Schritt 3 → „does not exist“ statt TERM-013; keine freigegebene Entscheidung geändert, Abschnitt 10). v0.17: Klarstellungs-Nachtrag N-12 und N-13, MAR-1534, Anlass Gate-Report MAR-1527 zu PR #180, Issue #173, QA-O-01 und CR-180-01: Schritt 4 liest die Sperre nicht über einen symbolischen Link, Dateisystemfehler beim Prüfen des Bereichs in Schritt 5 → TERM-002 statt TERM-010; keine freigegebene Entscheidung geändert, Abschnitt 10). v0.16: Klarstellungs-Nachtrag N-11, MAR-1515, Anlass Code Review PR #178, Issue #72, Finding CR-178-03: Spalte „Fehlerprotokoll“ von 2.1 Schritt 7 an den Einleitungssatz der Startprüfungen und an REQ-063 angeglichen, TERM-002 in Schritt 7 mit Eintrag `folder_not_writable`, sofern `.ramifold/local/` beschreibbar ist; keine freigegebene Entscheidung geändert, Abschnitt 10). v0.15: Klarstellungs-Nachtrag N-10, MAR-1495, Anlass Rückfrage zu Issue #74/#75: Ort von `DomainError` und der Fehlerklassen des Plans, `PlanRegistry.getLoaded` mit Nachladen eines neuen Ordners, Öffnen eines nicht lesbaren Vorhabens zeigt UI-011 über UI-001, Zuordnung zu T-02 und T-04; keine freigegebene Entscheidung geändert, Abschnitt 10). v0.14: Klarstellungs-Nachtrag N-07 bis N-09, MAR-1484, Anlass Code Review PR #174: Dateien eines Agent-Laufs liefert der Adapter über `AgentPort.runFiles`, geschrieben und gelöscht werden sie vom Koordinator über `LocalStateFiles` vor Start und `202`; Fehlerweg im Vertrag von `AgentPort`; Inaktivitätsgrenze und Ursache im Adapter; TERM-004/-005 auf `stderr`; keine freigegebene Entscheidung geändert, Abschnitt 10). v0.13: Klarstellungs-Nachtrag N-05 und N-06, MAR-1459, Anlass Code Review PR #167: Fehlerzeile beim Startabbruch ist der TERM-Text, `startup_failed` nur im Fehlerprotokoll; keine symbolischen Links im Ramifold-Bereich; keine freigegebene Entscheidung geändert, Abschnitt 10). v0.12: Klarstellungs-Nachtrag N-03 und N-04, MAR-1455: Leistungsmessungen in `test/perf` außerhalb des CI-Gates, Zeitmessung zu REQ-054 nach `test/perf`; keine freigegebene Entscheidung geändert, Abschnitt 10). v0.11: Klarstellungs-Nachtrag N-01 und N-02 aus Code Review PR #165, MAR-1436: Antwort auf unbekannte `/api`-Route, Schlüssel gemeinsamer Komponenten in `messages`; keine freigegebene Entscheidung geändert, Abschnitt 10). Inhalt sonst wie v0.10 (Korrekturrunde 5 nach Architecture Review Runde 4: Owner-Entscheidung a vom 2026-11-25 zu TS-R-12, Chat-Fortsetzung und Abzweigung nur, wenn die Sitzung den ganzen Chat kennt, dauerhaft geprüft über das Feld `knownThroughMessageId` in `sessions.json`; FIND-037, FIND-038, FIND-039, H-09 bis H-12). v0.9: Owner-Entscheidung b vom 2026-11-25 (Vorschläge und Zusammenfassungen zweigen die Chat-Sitzung ab, mit Rückfall auf die einmalige Sitzung) |
| Status | **v0.27: approved** (Revision `5d996b32-dd23-4703-a980-349ce95b52b9` an MAR-1974), Delta zu Design v0.4.8 im Change-Management-Gate MAR-1967 (Delta-Verfahren); Architecture Review Runde 1 von 3: `pass` (MAR-1983); Owner-Freigabe am 2026-12-07 (siehe „Menschliche Freigabe“). Die Fassung ändert sichtbares Verhalten (UI-003.summarizing, Laufanzeige bei server-down) und ist deshalb kein Klarstellungs-Nachtrag. Seit der Freigabe gilt v0.27. **v0.26: Klarstellungs-Nachtrag N-26 und N-27 ohne erneutes Gate „Wie“ (Abschnitt 10)** auf Grundlage von v0.25, überarbeitet (Revision `2cebbe56-3f8d-4ac1-b980-da7f7cf2bacb` an MAR-1915), das der Owner im Gate MAR-1892 am 2026-12-03 freigegeben hat. N-26 und N-27 hängen nicht vom Delta v0.25 ab. **v0.25 (überarbeitet): approved**, Delta zu Design v0.4.7 im Change-Management-Gate MAR-1892 (Delta-Verfahren; Architecture Review Runde 1 `changes_requested`, MAR-1912; Runde 2 `pass`, MAR-1917; Owner-Freigabe am 2026-12-03 für die freigegebene Revision `2cebbe56-3f8d-4ac1-b980-da7f7cf2bacb`, siehe Zeile „Menschliche Freigabe“). Bisheriger Stand: approved (Gate „Wie“ Slice 0.1, MAR-1369; Owner-Freigabe 2026-11-25 mit „Stimmt“ bei allen 13 kritischen Annahmen; freigegebene Revision `7f032bb8-8d66-4e12-82bf-ca9517c3cac2`); v0.11 ist ein Klarstellungs-Nachtrag ohne erneutes Gate „Wie“ (Abschnitt 10); Owner-Bestätigung am 2026-11-26 auf Gate: Backlog (Slice 0.1), MAR-1418; veröffentlichte Revision `3cf63d16-e505-4c8f-8aca-4650590d3a26`. v0.12 ist ein Klarstellungs-Nachtrag ohne erneutes Gate „Wie“ (Abschnitt 10); er setzt die Owner-Entscheidung zu Leistungsmessungen auf MAR-1418 technisch um. v0.13 ist ein Klarstellungs-Nachtrag ohne erneutes Gate „Wie“ (Abschnitt 10): er löst einen Widerspruch zwischen 2.1 und 2.14 zugunsten von 2.1 und REQ-063 auf und setzt REQ-052 für symbolische Links um, nur mit vorhandenen Texten, Zuständen und Codes. v0.14 ist ein Klarstellungs-Nachtrag ohne erneutes Gate „Wie“ (Abschnitt 10): er legt eine von 2.6 Schritt 7 und 4.3 offen gelassene Schnittstelle innerhalb der Komponente `agent-gateway` fest und gleicht 4.3 an 2.6 an, nur mit vorhandenen Texten, Zuständen und Codes. v0.15 ist ein Klarstellungs-Nachtrag ohne erneutes Gate „Wie“ (Abschnitt 10): er benennt fehlende Einheiten innerhalb der freigegebenen Komponenten und legt die Aufteilung zwischen zwei Aufgaben-Kandidaten fest, nur mit vorhandenen Endpunkten, Texten, Zuständen und Codes. v0.16 ist ein Klarstellungs-Nachtrag ohne erneutes Gate „Wie“ (Abschnitt 10): er beseitigt eine mehrdeutige Tabellenzelle in 2.1 Schritt 7 zugunsten der Regel im Einleitungssatz derselben Tabelle, ohne neues Verhalten. v0.17 ist ein Klarstellungs-Nachtrag ohne erneutes Gate „Wie“ (Abschnitt 10): er wendet die freigegebene Regel von N-06 (Ramifold folgt im Bereich keinem Link, auch nicht beim Lesen) auf das Lesen der Sperre in Schritt 4 an und ordnet Dateisystemfehler beim Prüfen des Bereichs in Schritt 5 der Meldung zu, die Schritt 7 für denselben Zugriffsfehler schon ausgibt; Reihenfolge der Startprüfungen, Texte, Zustände und Codes unverändert. v0.18 ist ein Klarstellungs-Nachtrag ohne erneutes Gate „Wie“ (Abschnitt 10): er grenzt die Regel „keine Datei außer dem Fehlerprotokoll-Eintrag“ auf die prüfenden Schritte ein (Schritt 7 legt an), stellt fest, dass die Vorprüfung des Abnahme-Skripts `start.sh` kein Design-Text ist, und ordnet einen Pfad unter einer Datei dem vorhandenen Text „does not exist“ zu, wie AC-REQ-002-01 es für einen nicht vorhandenen Ordner verlangt. v0.19 ist ein Klarstellungs-Nachtrag ohne erneutes Gate „Wie“ (Abschnitt 10): Die Schemaprüfung setzt jetzt die Festlegung „fraktionaler Index“ in 3.1 vollständig um. Ein ungültiger Schlüssel gehört damit zu den von Hand beschädigten Daten, die REQ-072 ausdrücklich als „nicht lesbar“ nennt. Es gibt nur vorhandene Ursachen, Texte und Zustände (`damaged`, UI-011 „Damaged data“). v0.20 ist ein Klarstellungs-Nachtrag ohne erneutes Gate „Wie“ (Abschnitt 10): Er legt den Ausgang einer KI-Anfrage fest, die das freigegebene geordnete Beenden (2.1, REQ-028) vor dem Prozessstart erfasst, und gleicht den Wortlaut von `detail` bei `save_failed` in 2.6 an 2.14 an. Es gibt nur vorhandene Ursachen, Texte, Zustände und Codes (`instance_stopped`, abgeleiteter Eintrag (b) in 2.7, Zustand server-down); Endpunkte, Komponentengrenzen und Dateiformate sind unverändert. v0.21 ist ein Klarstellungs-Nachtrag ohne erneutes Gate „Wie“ (Abschnitt 10): Er löst einen Widerspruch zwischen 2.14 Schritt 2 und der freigegebenen Leseregel (2.3 Regel 3, 3.1) zugunsten der Leseregel. Es gibt nur vorhandene Ursachen, Texte, Zustände und Codes; Endpunkte, Komponentengrenzen und Dateiformate sind unverändert. v0.22 ist ein Klarstellungs-Nachtrag ohne erneutes Gate „Wie“ (Abschnitt 10): Er ordnet das Bilden des Kontexts für `GET …/context` der vorhandenen Einheit `ChatService` zu, wie es die freigegebene Regel „`PlanService` delegiert ohne eigene Fachregel“ (2.15, 4.3) verlangt, und gleicht die Sequenzen F-07 und F-08 daran an. Endpunkt, Antwort, Verhalten, Texte, Zustände, Codes, Komponentengrenzen und Dateiformate sind unverändert. v0.23 ist ein Klarstellungs-Nachtrag ohne erneutes Gate „Wie“ (Abschnitt 10): Er ordnet die freigegebene Meldung `save_failed` (2.14) und die freigegebene Antwort `500 save_failed` (2.0) festen Einheiten innerhalb der Komponente `ramifold-server` zu und stellt klar, dass `IdempotencyCache` jede gesendete Antwort hält, auch eine Fehlerantwort, wie es 2.0 mit „Status und Körper der Antwort“ schon sagt. Endpunkte, Antworten, Terminalzeile, Protokolleintrag, Texte, Zustände, Codes, Komponentengrenzen und Dateiformate sind unverändert. v0.24 ist ein Klarstellungs-Nachtrag ohne erneutes Gate „Wie“ (Abschnitt 10): Er macht den freigegebenen Begriff „Fehler mit `errno`-Code“ (2.0, 2.14) eindeutig und ordnet die freigegebene Meldung `internal_error` (2.14, KL-04) für unerwartete Fehler einer Anfrage einer festen Einheit innerhalb der Komponente `ramifold-server` zu. Endpunkte, Fehlercodes, Arten und Felder der Meldungen, Terminalzeile, Protokolleintrag, Texte, Zustände, Komponentengrenzen und Dateiformate sind unverändert. v0.26 ist ein Klarstellungs-Nachtrag ohne erneutes Gate „Wie“ (Abschnitt 10): Er wendet die freigegebene Regel „je unerwartetem Fehler genau eine Meldung `internal_error`“ (2.14, N-25, REQ-063, KL-04) auf die beiden Stellen nach der `202`-Antwort an, die keine HTTP-Antwort haben, und ordnet sie der vorhandenen Einheit `AiRequestCoordinator` zu. Für einen Fehler beim Speichern am Ende gilt die freigegebene Regel „Fehler → `failed`“ von 2.9 und 2.10. Es gibt nur vorhandene Ausgänge, Ursachen, Meldungen, Texte und Zustände (`failed`, `unknown`, MSG-015, MSG-016); Endpunkte, Ereignisfelder, Komponentengrenzen und Dateiformate sind unverändert |
| Autor | Software Architect (MarloNET) |
| Datum | 2026-12-06 (v0.27); 2026-12-03 (v0.26 und v0.25); 2026-12-02 (v0.24); 2026-12-01 (v0.23, v0.22, v0.21 und v0.20); 2026-11-30 (v0.19); 2026-11-27 (v0.18, v0.17, v0.16 und v0.15); 2026-11-26 (v0.14, v0.13, v0.12 und v0.11; v0.10 vom 2026-11-25) |
| Aktueller Slice | 0.1 (erster Slice; alle Abschnitte gehören zu Slice 0.1) |
| Prozessstufe | Voll |
| Freigegebene Requirements | v0.4, `docs/product/requirements.md`, Commit `3c85c33` (Freigabe Gate „Was“ MAR-1355) |
| UI/UX-Klassifizierung | Material (vom Owner bestätigt) |
| Architecture Baseline | **v0.9**, für v0.25 und v0.27 unverändert (`docs/architecture/architecture-baseline.md` auf `main`; Cross-Check MAR-1902 und MAR-1974: keine Baseline-Änderung, kein ADR; Abschnitt 6 nennt für Zusammenfassungen schon „nur Laufanzeige mit Abbrechen“). Paperclip-Dokument `architecture-baseline` an MAR-1416 (Owner-Entscheidung a: Briefing-Annahme 2 und „Was sich geändert hat“, Abschnitte 4 `AgentSession`, 5, 14). v0.8 an MAR-1414, Revision `02b177e9-446a-4111-be0b-02d3219da366` (Abzweigung der Chat-Sitzung: Briefing-Annahme 2, Abschnitte 5, 8, 9, 13, 14; in Review-Runde 4 geprüft). v0.7 an MAR-1412, Revision `78756e0c-c292-404d-a925-5fbd790c0929` (nur Metadaten nachgeführt, Inhalt wie v0.6; in Review-Runde 3 geprüft). v0.6 an MAR-1408, Revision `83091191-0d5a-4ab7-b4b3-6c98aa168569` (Korrekturrunde 2; Änderungen in Abschnitt 2, 3, 9, 10, 12 und im Briefing, in Review-Runde 2 geprüft). Frühere Stände: v0.5 an MAR-1392, Revision `b176e516-fde2-4de6-bf88-c82854c6c2f7` (in Review-Runde 1 geprüft); v0.4 an MAR-1383 (Abschnitt 7); v0.3 an MAR-1379 |
| ADRs | `adrs` **v0.7** an MAR-1416 (ADR-003: Fortsetzung und Abzweigung nur, wenn die Sitzung den ganzen Chat kennt; Status der Owner-Entscheidungen klargestellt, H-12; übrige ADRs unverändert); v0.6 an MAR-1414, Revision `cce9ba0b-6069-4ff1-b750-b067f90bcb9b` (ADR-003 um die Abzweigung als optionale Fähigkeit des Adapters ergänzt; in Review-Runde 4 geprüft); v0.5 an MAR-1412, Revision `5c5be7c6-2e83-4157-94fc-8c6a2d5d1858` (nur Metadaten nachgeführt, ADR-Inhalt wie v0.4; in Review-Runde 3 geprüft); v0.4 an MAR-1408, Revision `39083da0-d58c-4cbf-850d-4c47412dbf71` (ADR-001 bis ADR-007; geändert ADR-002 und ADR-006, keine neue ADR; in Review-Runde 2 geprüft); in Review-Runde 1 geprüft: v0.3 an MAR-1379, Revision `a97d389a-86f0-444b-858f-fdb08a397498` |
| UI/UX Design | **v0.4.8** (Grundlage von v0.27), Branch `design/MAR-1970`, Draft PR https://github.com/MarloNET/Ramifold/pull/261, **Commit `dbc95eaaf32c4c95b6485c2937415528590d3419`** (Basis `main` bei `c4801b6`; Product-Owner-Review bestanden, MAR-1969, Runde 1 ohne Findings; Klarstellung innerhalb REQ-021, Requirements v0.4 unverändert, keine neuen Screens, IDs oder Flows). Geändert gegenüber v0.4.7: `briefing-delta-v0.4.8.md` (neu), `uiux-design.md` (Kopf, Zeile REQ-020/-021, UI-003 im Screen-Verzeichnis, Changelog), `DESIGN.md` (nur Zeile „KI läuft“), `screens/UI-003-workspace/screen.md` (Zeilen „Laufanzeige der Zusammenfassung“, „Laufanzeige in anderen Fenstern“, „Stop“, „Summarize with AI“, Zustände `summarizing`, `read-only`, `server-down`, Tab-Reihenfolge), `UI-003/summarizing.html|png` (neu), `screens/UI-004-result-editor/screen.md` (Zustand `disabled`: Verweis auf `UI-003.summarizing`). Zuletzt freigegeben: **v0.4.7** (Grundlage von v0.25), Branch `design/MAR-1895`, Draft PR https://github.com/MarloNET/Ramifold/pull/244, **Commit `39ef24c`** (Basis `c85ce7e`, Ausgangsstand v0.4.6 `5f68ce7`; MAR-1895, MAR-1900, Klarstellungen D-1 und D-2 aus dem Cross-Check MAR-1902 eingearbeitet in MAR-1905, Delta vom Product Owner geprüft, MAR-1904; Design-Klarstellung innerhalb REQ-073, Requirements v0.4 unverändert, keine neuen Screens, IDs oder Flows). Geändert gegenüber v0.4.6: `briefing-delta-v0.4.7.md` (neu), `uiux-design.md` (Kopf, FLOW-005, A-UX-03, Zeile REQ-073, Changelog), `DESIGN.md` (nur Zeile „KI läuft“, D-2), `screens/UI-003-workspace/screen.md` (Zeilen „Summarize with AI“, „Knoten mit Ergebnisbearbeitung öffnen“), `screens/UI-004-result-editor/screen.md` (Aktion „Summarize with AI“, „Erneut öffnen“, Knotenaktionen, Zustände `empty` und `disabled`, Barrierefreiheit), `UI-004/default.png` (Schaltfläche), `UI-004/summarizing.png` (neu), `screens/UI-010-replace-draft/screen.md` (Öffnungsregel, Ursprungsansicht, Fokus). PR #245 ist geschlossen und ohne Bedeutung. v0.4.7 ist am 2026-12-03 im Gate MAR-1892 freigegeben und mit PR #244 gemerged (Merge-Commit `bbe846c`). Davor freigegeben: **v0.4.6**, Branch `design/MAR-1372`, Draft PR https://github.com/MarloNET/Ramifold/pull/1, **Commit `5f68ce7`** (Basis `e3b6051`; Product-Owner-Review bestanden, MAR-1410/MAR-1411: MSG-015 und MSG-016 nennen bei Ursache `not_authenticated` den Schritt zur Anmeldung statt „Try again.“ (H-01, AC-REQ-004-03); `UI-003/screen.md` Planspalte eindeutig: offen beim Öffnen eines Vorhabens, Zustand bleibt beim Knotenwechsel (H-08); nur `uiux-design.md`, `UI-003/screen.md`, `UI-005/screen.md` geändert, keine neuen IDs, Elemente, Screens, Flows, Zustände oder Icons, Mockups und PNGs unverändert). Davor v0.4.5, Commit `e3b60518fc1893365030dcb81ecd94934aeffb4c` (in Review-Runde 2 geprüft; Basis `3b6215f`; Klarstellung zu FIND-028 über MAR-1406/MAR-1407: Anfangszustand der Planspalte unter 1024 px „offen“, Warnbanner `role="alert"`; nur `DESIGN.md`, `UI-003/screen.md`, `uiux-design.md` geändert, keine neuen IDs, Elemente oder Flows, Mockups und PNGs unverändert). Davor v0.4.4, Commit `3b6215fb4d801f808ec19226fe682ac53c4b844b` (Product-Owner-Review bestanden, MAR-1402/MAR-1403; schließt DL-04, Icon-Tabelle vollständig, ohne Verhaltensänderung, ohne neue IDs, Elemente oder Flows, Mockups und `icons.svg` unverändert gegenüber v0.4.3 `ff5b241`; v0.4.3 = Schluss von DL-03, MAR-1399/MAR-1400, ebenso ohne Verhaltensänderung gegenüber v0.4.2 `4a87ff1`; v0.4.2 = Schluss von DL-01, DL-02 und X2 (3), MAR-1395/MAR-1397, ebenso ohne Verhaltensänderung gegenüber v0.4.1 `e68b12d`; v0.4.1 = visuelle Überarbeitung, Look „Werkbank“, MAR-1389/MAR-1391, ohne Verhaltensänderung gegenüber v0.3.1 `7e47484`). Quellen `docs/ux/uiux-design.md`, `docs/ux/DESIGN.md`, `docs/ux/mockups/base.css` (Token-Werte), `docs/ux/mockups/icons.svg`, `docs/ux/screens/UI-001` bis `UI-011/screen.md`, `docs/ux/flows/flow.svg` |
| `ui-constraints` | v4, Revision `eec699bd-bf85-41d2-a44f-bb2474fbb4cd` (an MAR-1392), identisch mit Baseline Abschnitt 6; v3 an MAR-1379, Revision `40c3d77d-5c9d-428f-bb02-cb564c6123db` |
| Owner-Hinweise | `gate-wie-hinweise` an MAR-1355, Revision `5a9fa733-9516-4a26-85cb-313aabcb4510`. **Owner-Entscheidung vom 2026-11-25** bei der Freigabeprüfung (übermittelt vom CEOrchestrator in MAR-1414): Vorschläge und Zusammenfassungen laufen in einer Abzweigung der Chat-Sitzung des Knotens, ohne den Chat zu beeinflussen, damit der Prompt-Cache greift; Variante b, schon in Slice 0.1, mit Rückfall auf das bisherige Verhalten. **Owner-Entscheidung a vom 2026-11-25** zu TS-R-12 (übermittelt vom CEOrchestrator in MAR-1416): Die Chat-Fortsetzung prüft dauerhaft je Sitzungseintrag, ob die Sitzung den ganzen Chat kennt; dafür bekommt der Eintrag in `.ramifold/local/sessions.json` ein zusätzliches Feld |
| Frühere Slices | keine |
| Delta-Cross-Check | **v0.27:** MAR-1974, Design v0.4.8 (Commit `dbc95ea`) gegen Baseline v0.9 und Spezifikation v0.26 (Dokument `cross-check` an MAR-1974, Revision `9182816c-fe41-4505-9134-5e00b86acbfd`): machbar mit Anmerkungen, Baseline unverändert, kein ADR, keine Design-Änderung nötig; Auslegungen AL-10 bis AL-12 und ein Hinweis (Abschnitt 8.6). **v0.25:** MAR-1902, Design v0.4.7 (Commit `c85ce7e`) gegen Baseline v0.9 und Spezifikation v0.24 (Dokument `cross-check`, Revision `a0a86161-834b-4ef5-bd88-f9dbf9752607`): machbar mit Anpassung der Spezifikation, Baseline unverändert, kein ADR; Findings D-1 und D-2 im Design-Commit `39ef24c` geschlossen (MAR-1905); umgesetzt in v0.25 (Abschnitt 8.5). Davor: MAR-1392, Design v0.4.1 gegen Baseline und Spezifikation: machbar, keine Konflikte; zwei Design-Lücken DL-01, DL-02 gemeldet, in Design v0.4.2 geschlossen (MAR-1395) und in v0.4 dieser Spezifikation übernommen (MAR-1398, Abschnitt 2.16, 8.3); DL-03 in Design v0.4.3 geschlossen (MAR-1399) und in v0.5 übernommen (MAR-1401); DL-04 in Design v0.4.4 geschlossen (MAR-1402/MAR-1403) und in v0.6 übernommen (MAR-1404), dabei Schlussabgleich der ganzen Spezifikation gegen v0.4.4 mit den Auslegungen AL-01 bis AL-07 (Abschnitt 8.4) |
| Architecture Review | **v0.27 (Gate MAR-1967, höchstens 3 Runden):** ausstehend; Prüfumfang: Delta dieser Fassung und Widerspruchsfreiheit zum bestehenden Stand. **v0.25 (Gate MAR-1892, höchstens 3 Runden; Prüfumfang: Delta dieser Fassung und Widerspruchsfreiheit zum bestehenden Stand):** Runde 1: MAR-1912, Dokument `review` Revision `cab05912-c8a6-4b58-9895-019ceedf1c15`, Verdikt `changes_requested` (geprüft v0.25 Revision `ca14f807-7fbf-4d75-977e-74e1672f180f`; FIND-041 major, FIND-042 minor, Hinweise H-16 bis H-18); diese Revision behebt sie. Runde 2: MAR-1917, Dokument `review` Revision `1b11761a-fe7a-42e6-b72a-ea0d1b100462`, Verdikt `pass` (geprüft Revision `2cebbe56-3f8d-4ac1-b980-da7f7cf2bacb`). v0.26 ist ein Klarstellungs-Nachtrag ohne Review-Runde (Abschnitt 10). **Bisher (Erstfreigabe, Gate MAR-1369):** Runde 1: MAR-1405, Dokument `architecture-review` Revision `93ff8aa9-71cb-43af-b69d-03ea2d37c43f`, Verdikt `changes_requested` (geprüft v0.6); v0.7 adressierte FIND-024 bis FIND-035. Runde 2: MAR-1409, Revision `bb6c02a2-5b90-479b-9f84-6a24cdb9af2d`, Verdikt `pass` (geprüft v0.7), ein neues Finding FIND-036 (minor), in v0.8 behoben. Runde 3: MAR-1413, Revision `335ae87d-c92b-4dd7-a70b-7cb360ca0493`, Verdikt `pass` (geprüft v0.8), ein neues Finding FIND-037 (minor). Runde 4: MAR-1415, Revision `2c545e5f-caf9-4854-8cfe-2761dcc9dc02`, Verdikt `changes_requested` (geprüft v0.9; FIND-038 major, FIND-039 minor, Hinweise H-10 bis H-13); v0.10 behebt FIND-037 bis FIND-039 und H-09 bis H-12. Runde 5: MAR-1417, Revision `a54ed2fb-10d2-471f-8fd0-09c30cd28274`, Verdikt `pass` (geprüft v0.10) |
| Menschliche Freigabe (Gate „Wie“) | **v0.27:** erteilt am 2026-12-07 (Gate MAR-1967) für Technical Specification v0.27 (Revision `5d996b32-dd23-4703-a980-349ce95b52b9`) zusammen mit Design v0.4.8 (Commit `dbc95ea`): Der Owner hat den Design-PR #261 gemergt (Merge-Commit `01d0757`, 2026-12-07) und die kritische Annahme des Designs (Banner mit „Stop“ nur im laufenden Knoten) mit „Stimmt“ bestätigt; die Spezifikation fügt keine kritische Annahme hinzu; Architecture Review Runde 1: `pass` (MAR-1983). **v0.25:** erteilt am 2026-12-03 (Gate MAR-1892) für Technical Specification v0.25 (überarbeitet, Revision `2cebbe56-3f8d-4ac1-b980-da7f7cf2bacb`) zusammen mit Design v0.4.7 (Commit `39ef24c`, Draft-PR #244); beide kritischen Annahmen (Design: Annahme 1; Technical Specification: TS-A-14) vom Owner einzeln mit „Stimmt“ bestätigt; Architecture Review Runde 2: `pass` (MAR-1917). Bisher: erteilt am 2026-11-25 (MAR-1369) für Architecture Baseline v0.9, ADRs v0.7, Technical Specification v0.10 und UI/UX Design v0.4.6 (Commit `5f68ce7`); alle 13 kritischen Annahmen mit „Stimmt“ bestätigt. Architecture Review Runde 5: `pass` (MAR-1417, Revision `a54ed2fb-10d2-471f-8fd0-09c30cd28274`) |

## Freigabe-Briefing

*Delta v0.27 zu Design v0.4.8 (Gate MAR-1967). Nur das Neue gegenüber der freigegebenen Fassung (v0.25 mit dem Nachtrag v0.26); es kommt in dieselbe Freigabe wie das Delta-Briefing des Designs (`docs/ux/briefing-delta-v0.4.8.md`) und wiederholt es nicht. Darunter folgen der Verweis auf das Delta-Briefing v0.25 und das unveränderte Briefing der Erstfreigabe.*

### Kurzfassung
Slice 0.1. Die Spezifikation folgt dem Design v0.4.8: Eine laufende Zusammenfassung lässt sich jetzt auch in der Ergebnisansicht (UI-003) mit „Stop“ abbrechen, nicht nur im Editor. Technisch ändert sich nur die Oberfläche: Der Abbruch nutzt denselben Weg wie „Stop“ im Chat und im Editor; es gibt keinen neuen Endpunkt, kein neues Datenfeld und keinen neuen Baustein. Baseline v0.9 und die ADRs bleiben unverändert. Die wichtigsten Weichen: „Stop“ gibt es nur in deinem Fenster, der Fokus springt nur, wenn er sonst verloren ginge, und wenn Ramifold beendet wird, verschwindet die Laufanzeige in Ergebnisansicht und Editor.

### So haben wir dich verstanden
| Deine Vorgabe (Quelle) | Unsere Auslegung | Beispiel |
|---|---|---|
| Andere Fenster zeigen bei einer Zusammenfassung nur „AI request running in …“, ohne „Stop“ und ohne das Banner (Design UI-003, Zeile „Laufanzeige in anderen Fenstern“) | Andere Fenster zeigen wie bisher die kurze Zeile unter der Überschrift „Result“, ohne den langen Text und ohne Knopf; im Chat erscheint nichts. Das Design begründet es damit, dass das andere Fenster die Art der Anfrage nicht kenne. Technisch kennt es sie, das Verhalten bleibt aber genau so, wie das Design es will. (8.6 AL-10) | Du startest in Fenster A die Zusammenfassung von 2.2. Fenster B zeigt bei 2.2 unter „Result“ nur „AI request running in 2.2 Embedding-Modell“. „Stop“ gibt es nur in Fenster A. |
| Nach Abbruch oder Fehler geht der Fokus auf „Summarize with AI“, wenn er auf „Stop“ lag; sonst bleibt er (Design UI-003, Zeile „Stop“). Im Editor: „Fokus auf Summarize with AI“ (Design UI-004 `disabled`) | In der Ergebnisansicht springt der Fokus nur, wenn er mit dem Banner verloren ginge. Im Editor bleibt es wie freigegeben: Der Fokus geht nach Fehler oder „Stop“ immer auf „Summarize with AI“. Beide Stellen des Designs sagen das so; wir setzen beide wörtlich um. (2.10 „UI-003 während der Anfrage“, 8.6 Hinweis) | Während die Zusammenfassung von 2.2 läuft, tippst du schon die nächste Frage ins Message-Feld. Die KI bricht mit „usage limit“ ab: MSG-016 erscheint, dein Cursor bleibt im Message-Feld. Hattest du „Stop“ mit der Tastatur gedrückt, steht der Fokus danach auf „Summarize with AI“. |
| Wird Ramifold beendet, endet die Laufanzeige; sollte sie noch sichtbar sein, ist „Stop“ deaktiviert (Design UI-003 `server-down`; UI-004 `disabled`: „wie dort“) | Die Laufanzeige verschwindet in dem Moment, in dem dein Fenster das Ende von Ramifold bemerkt, in der Ergebnisansicht und im Editor. Ein sichtbares Banner mit deaktiviertem „Stop“ gibt es dann nicht mehr; für den Editor war das bisher so festgelegt. (8.6 AL-12) | Du beendest Ramifold im Terminal, während die Zusammenfassung von 2.2 läuft. Oben steht MSG-013, das Banner mit „Stop“ ist weg, das Konzept von 2.2 steht unverändert da. Klickst du genau dann auf „Stop“, bevor das Fenster es bemerkt hat, erscheint MSG-013 und keine weitere Meldung. |

### Kritische Annahmen – bitte einzeln bestätigen
Keine. Die Spezifikation fügt keine hinzu; die kritische Annahme des Designs (Banner nur im Knoten, in dem die Zusammenfassung läuft) steht im Delta-Briefing des Designs.

### Weitere Annahmen
- Kommt die Meldung „Anfrage gestartet“ ausnahmsweise vor der Antwort auf den Klick an, zeigt dein Fenster für einen Augenblick die kurze Zeile ohne „Stop“ und dann das Banner. *Beispiel:* Du siehst kurz „AI request running in 2.2 Embedding-Modell“, Bruchteile einer Sekunde später das Banner mit „Stop“.
- „Stop“ ein zweites Mal oder nach dem Ende zu drücken, bewirkt nichts und zeigt nichts. *Beispiel:* Der Entwurf kommt genau beim Klick an → der Editor öffnet mit dem Entwurf, kein Hinweis auf den Klick.
- „Stop“ bleibt bedienbar, wenn das Vorhaben read-only ist, weil er nichts speichert. *Beispiel:* Jemand ändert 2.2 per `git pull`, während die Zusammenfassung läuft; MSG-005 erscheint, „Stop“ beendet die Anfrage trotzdem.

### Entscheidungen der Agenten
| Entscheidung | Verworfene Alternative | Warum | Umkehrbar |
|---|---|---|---|
| **Kein neuer Baustein.** Den Abbruch löst für Chat, Vorschläge und Zusammenfassung eine Stelle aus (`WorkspaceScreen`); die Ergebnisansicht und der Editor zeigen nur das Banner mit „Stop“. (2.10, 4.3) | eigener Baustein „Laufanzeige-Banner“ für Ergebnisansicht und Editor | Der Abbruch ist ein Aufruf ohne eigene Regel; ein weiterer fester Name brächte nichts. So läuft „Stop“ überall gleich. *Beispiel:* „Stop“ im Chat, bei Vorschlägen und bei der Zusammenfassung sendet dieselbe Abbruch-Anfrage. | leicht |
| **Dein Fenster erkennt die eigene Zusammenfassung schon an der Antwort auf den Klick** (neue Abfrage `windowStore.ownSummaryIn`). (2.10, 4.3) | warten, bis die Meldung „Anfrage gestartet“ kommt | Die Antwort kommt meist zuerst; sonst sähest du bei fast jeder Zusammenfassung kurz die Zeile ohne „Stop“. *Beispiel:* Nach dem Klick auf „Summarize with AI“ steht sofort das Banner mit „Stop“. | leicht |
| **„Fokus verloren“ prüft das Fenster nach dem Verschwinden des Banners:** Steht der Fokus dann auf keinem Element, kommt er auf „Summarize with AI“. (2.10) | mitschreiben, ob „Stop“ den Fokus hatte | Browser melden das Entfernen eines Elements mit Fokus unterschiedlich; die Prüfung danach ist eindeutig. *Beispiel:* Du drückst „Stop“ mit Enter → das Banner verschwindet, der Fokus steht auf „Summarize with AI“. | leicht |

### Bewusst nicht enthalten
- Kein neuer Endpunkt, kein neues Feld, kein neuer Fehlercode, keine neue Meldung außer dem Bannertext des Designs, keine Datenumstellung, keine Änderung am Server. *Beispiel:* Ein Vorhaben von gestern öffnet unverändert.
- Kein „Stop“ in anderen Fenstern oder in anderen Knoten (Design). *Beispiel:* Bist du in 2.3, musst du zum Abbrechen zu 2.2 zurück.
- Kein Zuschnitt der Aufgaben #259, #115, #133 und #257; den macht der Product Owner nach der Freigabe.

### Was sich geändert hat
Gegenüber v0.26 (v0.25 am 2026-12-03 freigegeben, v0.26 eine Klarstellung ohne neues Verhalten). Neu durch Design v0.4.8: Banner mit „Stop“ in der Ergebnisansicht (Zustand `UI-003.summarizing`) mit Fokusregeln; „Stop“ bleibt bei read-only bedienbar; die Laufanzeige verschwindet bei server-down in Ergebnisansicht und Editor (im Editor bisher: Banner mit deaktiviertem „Stop“); die Formulierung „derselbe Weg wie aus UI-003“ ist auf `UI-003.summarizing` abgestimmt (Empfehlung des Product Owner); neue Prüffälle F-SUM-16 bis F-SUM-19.

### Deine Entscheidungen
Keine.

### Lesetipps
- Abschnitt 2.10 „UI-003 während der Anfrage“: wann das Banner, die kurze Zeile oder nichts erscheint, „Stop“, Fokus, read-only, server-down.
- Abschnitt 2.10 Sequenz „Stop der Zusammenfassung“: der Weg vom Klick bis zum Ende.
- Abschnitt 8.6: die drei Auslegungen und der Hinweis an das Design.
- Abschnitt 6, Tabelle „Stop der Zusammenfassung in UI-003“: die Prüffälle.

---

## Freigabe-Briefing des Deltas v0.25 (Design v0.4.7, freigegeben am 2026-12-03)

*Seit v0.27 hier nicht wiederholt.* Das Delta-Briefing v0.25 steht unverändert in der freigegebenen Revision `2cebbe56-3f8d-4ac1-b980-da7f7cf2bacb` (an MAR-1915) und in der veröffentlichten Fassung v0.26 (`docs/architecture/technical-specification.md` auf `main`, Commit `c4801b6`). Grund: Ein Paperclip-Dokument fasst höchstens 524 288 Zeichen, und v0.27 mit diesem Briefing lag darüber. Die Festlegungen von v0.25 stehen unverändert in den Abschnitten 1 bis 10; die vom Owner bestätigte kritische Annahme 1 steht als TS-A-14 in Abschnitt 9.

---

## Freigabe-Briefing der Erstfreigabe (v0.10, freigegeben am 2026-11-25; unverändert)

### Kurzfassung
Diese Spezifikation legt fest, wie Slice 0.1 gebaut wird: die Schnittstellen zwischen Browser und Ramifold, das Format der Dateien in `.ramifold/`, den Aufruf von Claude Code und die festen Namen aller Code-Bausteine. Sie folgt der Baseline und dem UI/UX Design (v0.4.6) und weicht von keinem ab. Dieses Briefing nennt nur, was darüber hinausgeht: wie eine zweite KI-Antwort nach „Send again“ gespeichert wird, wie Vorschläge und Zusammenfassungen nach deiner Entscheidung b vom 2026-11-25 die Chat-Sitzung des Knotens abzweigen (mit Rückfall auf eine einmalige Sitzung), dass nach deiner Entscheidung a vom selben Tag eine gespeicherte Sitzung nur weiterverwendet wird, wenn sie den ganzen Chat kennt, wann eine stille KI-Anfrage abbricht, wie Ramifold seine Dateien bei Abstürzen und mehreren Fenstern schützt und wie ein Installationspaket entsteht. Eine Frage braucht deine Entscheidung: wie gründlich wir Safari und ältere Browser-Versionen prüfen.

### So haben wir dich verstanden
| Deine Vorgabe (Quelle) | Unsere Auslegung | Beispiel |
|---|---|---|
| „Antwort bricht ab … erneut senden“ (REQ-028) und Entscheidung des Designers E-UX-01 | „Send again“ an einer unvollständigen Antwort schickt **dieselbe** Frage noch einmal. Die neue Antwort wird als **weitere Antwort zur selben Frage** gespeichert; die unvollständige bleibt stehen. Es entsteht keine Kopie der Frage. | Frage in 2.2, Antwort bricht nach zwei Absätzen mit „usage limit“ ab. Eine Stunde später „Send again“: Im Chat steht die Frage einmal, darunter die abgebrochene Antwort (incomplete) und darunter die neue, vollständige. |
| „Sitzung verloren … anzeigen, dass neu aufgebaut“ (REQ-029) | Der Hinweis „Session was rebuilt…“ erscheint nur, wenn die Sitzung **verloren** war (Claude Code kennt sie nicht mehr oder sie fehlt auf diesem Rechner). Startet Ramifold bewusst eine neue Sitzung, weil sich der Kontext geändert hat, gibt es keinen Hinweis; die KI bekommt den Verlauf trotzdem mit. | Du änderst den Auftrag von 2 und fragst in 2.2 weiter → neue Sitzung mit Verlauf, kein Hinweis. Du hast `~/.claude/` gelöscht → Hinweis erscheint. |
| „Vorschläge … bleiben verfügbar, bis … neue Vorschläge anfordert“ (REQ-037) | Offene Vorschläge eines Knotens verfallen in dem Moment, in dem du neue anforderst, auch wenn die neue Anfrage danach scheitert. Es gibt keine Rückfrage (vom Product Owner bestätigt, KL-05). | Drei Vorschläge für 2, einer davon umbenannt. Du klickst erneut „Suggest sub-items“ → die alten Karten sind weg, auch die umbenannte. |
| „Kontext anzeigen: der Text der nächsten KI-Anfrage“ (REQ-036) | Gezeigt wird genau der Text, den die nächste **Chat**-Nachricht dieses Knotens mitgibt, einschließlich eines mitgegebenen Verlaufs. Vorschläge und Zusammenfassungen bekommen denselben Kontext und den ganzen Chatverlauf (über die abgezweigte Chat-Sitzung oder im Text), ihre Aufgabe kommt als Nachricht dazu. | „Show context“ in 2.2 zeigt Regeln, Wurzel, 2, Geschwister 2.1 und 2.3, 2.2 selbst; nach einem Sitzungsneuaufbau zusätzlich den bisherigen Chat. |
| „Vorschläge und Zusammenfassungen in der Chat-Sitzung des Knotens laufen lassen, ohne den Chat zu beeinflussen, damit der Prompt-Cache greift“ (deine Entscheidung b vom 2026-11-25, schon in 0.1, mit Rückfall) | Ramifold lässt Claude Code die gespeicherte Chat-Sitzung des Knotens **abzweigen**: Die Abzweigung startet mit der Unterhaltung des Chats und bekommt nur den Auftrag als neue Nachricht. Ihre neue Sitzung wird nicht gespeichert; die Chat-Sitzung und der Chat bleiben unverändert. Passt keine Chat-Sitzung, läuft alles wie bisher in einer einmaligen Sitzung mit dem Chatverlauf im Text. | Du chattest in 2.2 über Embedding-Modelle und klickst gleich danach „Suggest sub-items“ → Abzweigung der Chat-Sitzung von 2.2. Deine nächste Chat-Nachricht setzt die unveränderte Chat-Sitzung fort; die Vorschläge kennt sie nicht. |
| „Chat-Fortsetzung dauerhaft prüfen“ (deine Entscheidung a vom 2026-11-25 zu TS-R-12) | Ramifold merkt sich auf diesem Rechner zu jeder gespeicherten Chat-Sitzung die letzte Chat-Nachricht, die sie kennt (die Antwort ihres letzten Chat-Laufs). Eine Chat-Nachricht setzt die Sitzung nur fort, und Vorschläge und Zusammenfassungen zweigen sie nur ab, wenn das die letzte Nachricht des Chats ist. Sonst bekommt die KI eine neue Sitzung mit dem ganzen Chat, **ohne** den Hinweis „Session was rebuilt…“, denn nichts ging verloren. Ein Neustart von Ramifold allein ändert daran nichts. | Am Laptop chattest du in 2.2; am Desktop kommen drei Nachrichten dazu, du holst sie am Laptop per `git pull` und startest neu → deine nächste Frage am Laptop läuft in einer neuen Sitzung, die die drei Desktop-Nachrichten kennt. Startest du Ramifold nur neu, ohne dass sich der Chat geändert hat, setzt die nächste Frage die bisherige Sitzung fort. |
| „Export … Gliederungstiefe entspricht der Baumtiefe“ (REQ-049) | Überschriften **innerhalb** eines Ergebnisses rücken im Export um die Tiefe des Knotens nach unten, sonst bräche die Gliederung. Der gespeicherte Text bleibt unverändert. | Ergebnis von 2.1 enthält „## Ziel“. Im `PLAN.md` steht 2.1 als `### 2.1 Chunking` und „Ziel“ als `#####`. |

### Kritische Annahmen – bitte einzeln bestätigen
1. **Annahme:** Zu einer Frage im Chat kann es mehrere KI-Antworten geben, wenn du nach einem Abbruch „Send again“ nutzt. Alle bleiben gespeichert und sichtbar; die KI bekommt bei einem Neustart der Sitzung nur den Verlauf **bis vor** die erneut gesendete Frage.
   *Beispiel:* 2.2: Frage „Welche Modelle sind lokal nutzbar?“, Antwort 1 „incomplete – usage limit“, Antwort 2 vollständig. Wird der Chat später auf dem zweiten Rechner fortgesetzt, sieht die KI Frage, Antwort 1 (als unvollständig markiert) und Antwort 2.
   **Wenn falsch** (die neue Antwort soll die alte ersetzen): Das Chat-Dateiformat und die Anzeige ändern sich; nach dem Bau wäre das eine Datenumstellung. (Abschnitt 2.7, 3.1)
2. **Annahme:** Vorschläge und Zusammenfassungen laufen in einer **Abzweigung der Chat-Sitzung** des Knotens, wenn Ramifold sie sicher nutzen kann: Auf diesem Rechner gibt es eine gespeicherte Chat-Sitzung des Knotens, Auftrag und Ergebnisse im Kontext haben sich seit der letzten Chat-Nachricht nicht geändert, die Sitzung kennt den ganzen Chat (seine letzte Nachricht ist die Antwort ihres letzten Chat-Laufs, nach deiner Entscheidung a), und Claude Code kennt die Sitzung noch. Sonst laufen sie wie bisher in einer **eigenen, einmaligen** Sitzung mit dem ganzen Chatverlauf. In beiden Fällen landen sie nicht in deinem Chat: Die gespeicherte Chat-Sitzung und der Chatverlauf bleiben unverändert.
   *Beispiel:* Du chattest in 2 und klickst gleich danach „Summarize with AI“ → Abzweigung; fragst du danach im Chat „Was hast du gerade zusammengefasst?“, weiß die KI es nicht (REQ-041). Hast du vorher den Auftrag von 2 geändert oder am anderen Rechner in 2 weitergechattet und das per `git pull` geholt, läuft die Zusammenfassung einmalig mit dem ganzen Chat; das Ergebnis ist gleichwertig, nur ohne möglichen Kostenvorteil. Ein bloßer Neustart von Ramifold verhindert die Abzweigung nicht.
   **Wenn falsch** (die Zusammenfassung soll im Chat-Gedächtnis bleiben): Die Chat-KI sähe Anfragen, die laut REQ-037/REQ-041 nicht zum Chat gehören; Sitzungsplanung und Tests müssten neu geschnitten werden. Willst du dagegen gar keine Abzweigung, entfällt nur ein Zweig der Sitzungsplanung (leicht). (Abschnitt 2.8 „Sitzungsplanung“, 2.9, 2.10; ADR-003)
3. **Annahme:** Kommen über Git **zwei Chats für denselben Knoten** zusammen (Chats eingeschlossen, auf Laptop und Desktop jeweils den ersten Chat eines neuen Knotens begonnen), zeigt Ramifold in 0.1 nur den älteren. Der andere bleibt unverändert als Datei liegen und erscheint, sobald ein späterer Slice mehrere Chats je Knoten bringt.
   *Beispiel:* Knoten 3.2 wurde gepusht; du chattest am Laptop und am Desktop darin, beide Chats werden committet. Nach `git pull` zeigt 3.2 den Chat, der zuerst begonnen wurde.
   **Wenn falsch** (du willst beide sehen oder das Vorhaben sperren): Sperren widerspräche deinem Hinweis zu REQ-072; beide zeigen bräuchte eine neue Darstellung im Design. (Abschnitt 2.14)
4. **Annahme:** Eine KI-Anfrage, bei der Claude Code **5 Minuten lang nichts ausgibt**, bricht Ramifold mit „did not respond in time“ ab.
   *Beispiel:* Eine Web-Recherche hängt an einer Seite, die nie antwortet → nach 5 Minuten Stille endet die Anfrage als „incomplete“, die schon gezeigten Teile bleiben.
   **Wenn falsch** (Recherchen dauern bei dir oft länger still): Dann bricht Ramifold gute Recherchen ab; der Wert ist eine Konstante und leicht änderbar, sollte aber vor dem Bau stimmen. (Abschnitt 2.6)

### Weitere Annahmen
- **Bewusst akzeptiertes Restrisiko:** Der Kostenvorteil der Abzweigung ist nicht gemessen und nicht garantiert. Er entsteht nur, wenn der Anbieter die Chat-Unterhaltung noch im Zwischenspeicher hat, und der hält sie nur eine begrenzte, vom Anbieter festgelegte Zeit (oft wenige Minuten). Im schlechtesten Fall kostet eine Anfrage so viel wie bisher; kein Requirement hängt davon ab. *Beispiel:* Zusammenfassung zwei Minuten nach der letzten Chat-Nachricht → wahrscheinlich günstiger; am Morgen nach einem Chat-Abend → gleich teuer wie bisher, inhaltlich gleich.
- **Bewusst akzeptierte Grenze der Prüfung „Sitzung kennt den ganzen Chat“:** Ramifold vergleicht nur die letzte Nachricht des Chats. Fügt jemand beim Auflösen eines Git-Konflikts in einer Chat-Datei von Hand Nachrichten **vor** der letzten ein, bemerkt Ramifold das nicht, und die Sitzung kennt diese Nachrichten nicht. Ohne solche Handarbeit kommt das nicht vor: Chats werden nur angehängt, und hängen zwei Rechner an denselben Chat an, meldet Git immer einen Konflikt (das Vorhaben ist bis zur Auflösung gesperrt, REQ-072). *Beispiel:* Laptop und Desktop chatten beide in 2.2; nach `git pull` meldet Git einen Konflikt; du behältst beide Teile und setzt die Desktop-Nachrichten vor die Laptop-Nachrichten → die Laptop-Sitzung wird fortgesetzt, ohne die Desktop-Nachrichten zu kennen.
- Ein Rückfluss-Hinweis bleibt auch dann stehen, wenn das Kind nach dem Festlegen wieder als Konzept gespeichert wurde (wörtlich nach REQ-046). *Beispiel:* 2.2 festgelegt, dann wieder Konzept → 2 zeigt den Hinweis bis zum Neuspeichern von 2.
- Eine Vorschlagsliste der KI ist unbrauchbar, wenn ein Vorschlag keinen Titel hat; dann erscheint MSG-009 und nichts wird übernommen.
- Die Bearbeitungssperre eines Ergebnisses endet 2 Sekunden nach dem Schließen des sperrenden Fensters (Baseline und Design erlauben bis 15 s).
- Ist die Version von Claude Code nicht lesbar, behandelt Ramifold sie wie „zu alt“ (im Zweifel keine KI ohne geprüfte Lesebeschränkung).

### Entscheidungen der Agenten
| Entscheidung | Verworfene Alternative | Warum | Umkehrbar |
|---|---|---|---|
| **Chat-Datei als Ereignisliste:** Fragen, Statuswechsel, Antwortbeginn, Antwortteile und Antwortende sind je eine Zeile; eine Antwort verweist auf ihre Frage (Annahme 1) | eine Zeile je fertiger Nachricht, die später überschrieben wird | Nur anhängen bleibt absturzsicher (REQ-055) und mit Git zusammenführbar; Teile landen spätestens jede Sekunde in der Datei | schwer (Datenformat) |
| **Abgerissenes Ende einer Chat-Datei wird vor dem nächsten Anhängen bereinigt** (Abschnitt 2.14) | Bruchstück stehen lassen und nur beim Lesen überspringen | Sonst entstünde beim Weiterschreiben eine kaputte Zeile mitten in der Datei, und das Vorhaben wäre unlesbar. *Beispiel:* Der Strom fällt aus, während eine Antwort in 2.2 gespeichert wird. Nach dem Neustart schreibst du in 2.2 weiter; Ramifold entfernt zuerst das halbe Zeilenstück, das nie als gespeichert galt, und hängt dann deine Frage an. | leicht |
| **Prüfung „von außen geändert“ beim Öffnen wartet auf laufende eigene Schreibvorgänge desselben Vorhabens** (Abschnitt 2.12) | Prüfung unabhängig vom Schreiben | Sonst könnte Ramifold sein eigenes, gerade laufendes Speichern für eine Änderung von außen halten und das Vorhaben sperren. *Beispiel:* Während in 2.2 eine Antwort hereinläuft, öffnest du 3.1; das Vorhaben bleibt bearbeitbar. | leicht |
| **Schnittstelle Browser ↔ Ramifold:** JSON-Endpunkte unter `/api` und ein SSE-Strom je Fenster; jede Anfrage trägt Instanz- und Fensterkennung | WebSocket; GraphQL | einfach, passt zur Baseline, gut testbar | mittel |
| **Standard-Port 6420**; belegt → freier Port | 4173, 3000 | selten belegt, nicht der Port der Entwicklungswerkzeuge | leicht |
| **Inaktivitätsgrenze 5 Minuten** (Annahme 4), Abbruch erst sanft, nach 3 s hart | 2 Minuten | Recherchen geben während Werkzeugaufrufen teils lange nichts aus | leicht |
| **Abzweigung mit derselben dauerhaften Prüfung wie die Chat-Fortsetzung** (Feld `knownThroughMessageId` im Sitzungseintrag, nur auf diesem Rechner; für den Chat deine Entscheidung a, für die Abzweigung von uns übernommen; die Merkliste im Arbeitsspeicher aus v0.9 entfällt) | Merkliste nur im Arbeitsspeicher, nach jedem Neustart leer (v0.9) | Eine Regel an einer Stelle; der Abzweigung fehlen nie Nachrichten, die ohne die Sitzung in den Chat kamen (REQ-037, REQ-041), und nach einem Neustart auf demselben Rechner behält die KI die Recherche-Details der Sitzung. *Beispiel:* Am Abend Recherche in 2.2, morgens Neustart, „Suggest sub-items“ → Abzweigung der Abend-Sitzung. Hast du dazwischen am Desktop in 2.2 weitergechattet und das geholt → einmalig mit dem ganzen Chat. | leicht |
| **Kein Hinweis „Session was rebuilt…“, wenn eine vorhandene Sitzung den Chat nicht vollständig kennt** (REQ-029 gilt, wenn Claude Code die Sitzung nicht fortsetzen **kann**) | Hinweis wie bei einer verlorenen Sitzung | Die Sitzung ist nicht verloren, nur veraltet; der Chat ist vollständig, und die KI bekommt ihn ganz. Wie beim geänderten Auftrag gibt es deshalb keinen Hinweis. *Beispiel:* Nach `git checkout` auf einen älteren Stand von 2.2 startet die nächste Frage still eine neue Sitzung mit dem älteren Chat. | leicht |
| **Nicht gesendete Fragen und reine Anzeige-Einträge zählen bei der Prüfung nicht mit;** maßgeblich sind genau die Nachrichten, die die KI als Verlauf bekäme | jede Zeile des Chats zählt | Eine Frage, die Claude Code nie erreicht hat, macht die Sitzung nicht veraltet. *Beispiel:* Eine Frage in 2.2 scheitert mit „not signed in“; du klickst danach „Summarize with AI“ → trotzdem Abzweigung. | leicht |
| **Sitzungseinträge ohne das neue Feld gelten als „passt nicht“**, ohne Datenumbau und ohne Formatversion | Formatversion für `sessions.json` | Die Datei liegt nur auf diesem Rechner, nie in Git, und ist jederzeit verwerfbar; ein fehlendes Feld kostet höchstens einmal eine neue Sitzung mit ganzem Chat. *Beispiel:* Ein Eintrag aus einem Entwicklungsstand vor v0.10 → die nächste Frage startet eine neue Sitzung mit Verlauf, danach ist das Feld gesetzt. | leicht |
| **Rückfall nach „Sitzung unbekannt“ bei der Abzweigung automatisch, genau einmal und ohne Hinweis** | Hinweis „Session was rebuilt“ wie im Chat; Fehler melden | Der Chat ist nicht betroffen; der Hinweis gehört zum Chat (REQ-029) und erscheint dort bei der nächsten Nachricht, wenn die Sitzung wirklich fehlt. Die gescheiterte Abzweigung verbraucht keine KI-Nutzung. *Beispiel:* Du hast `~/.claude/` gelöscht und klickst „Summarize with AI“ → der Entwurf erscheint ohne Hinweis; deine nächste Chat-Nachricht in diesem Knoten zeigt „Session was rebuilt…“. | leicht |
| **Vorschläge als JSON** von der KI, Zusammenfassung als reiner Markdown-Text | freier Text, den Ramifold zerlegt | eindeutig prüfbar (REQ-037 „verwertbare Liste“) | leicht |
| **Installationspaket am GitHub Release** (Baseline Abschnitt 10, ADR-002): Ein Workflow baut zum Versions-Tag das fertige Paket und hängt es an das Release | Installation direkt aus dem Tag mit Build beim Nutzer | Der Tag bleibt auf dem abgenommenen Stand, die Installation braucht keine Entwicklungswerkzeuge. *Beispiel:* `npm install -g https://github.com/MarloNET/Ramifold/releases/download/v0.1.0/ramifold-0.1.0.tgz` | leicht |
| **Ergebnis-Bearbeitung sperrt erst beim Öffnen des Editors**, nicht beim Lesen | Sperre beim Öffnen des Knotens | Lesen in zwei Fenstern bleibt frei (REQ-071) | leicht |
| **Code-Einheiten-Karte mit festen Namen** (Abschnitt 4); die Oberfläche erreicht den Plan nur über `PlanService` (per Prüfregel im Build erzwungen) | Namen den Developern überlassen | Mehrere Developer arbeiten parallel; der spätere MCP-Server wird nur ein weiterer Aufrufer von `PlanService` | mittel |

### Bewusst nicht enthalten
- **Keine Werkzeugfreigabe:** kein Endpunkt, keine Datei `tool-policy.json`, keine Bedienung. Gebaut wird nur die feste Richtlinie „read-only-planning“ als Datenobjekt (ADR-004). *Beispiel:* Es gibt keinen Weg, in 0.1 einen Skill freizuschalten, auch nicht per Datei.
- **Keine Syntax-Hervorhebung** in Codeblöcken (im Design optional). *Beispiel:* Ein Python-Codeblock erscheint einfarbig.
- **Kein automatisches Aufräumen** von Chats oder Versionen gelöschter Knoten, die über Git zurückkommen; sie werden nur ignoriert.
- Endpunkte, Felder und Code-Einheiten späterer Slices (Verschieben, Verweise, Versionsansicht, mehrere Chats).

### Was sich geändert hat
Erstfassung zur Freigabe. Gegenüber dem Stand der ersten unabhängigen Prüfung (Architecture Review Runde 1) sind zwei Lücken im Schutz deiner Daten geschlossen (abgerissenes Chat-Ende nach einem Absturz, Prüfung beim Öffnen während eigener Schreibvorgänge), der Weg zum Installationspaket ist festgelegt, und zwei Darstellungsdetails hat das Design bestätigt (Planspalte bei starkem Zoom anfangs offen, Warnbanner werden vom Screenreader sofort angesagt). Nach der zweiten Prüfung kamen zwei Kleinigkeiten dazu: Scheitern Vorschläge oder Zusammenfassung, weil Claude Code nicht angemeldet ist, nennt die Meldung jetzt den Schritt zur Anmeldung (wie im Design ergänzt). Und ein beim allerersten Start abgebrochenes Anlegen von `.ramifold/` sperrt den nächsten Start nicht mehr, sondern wird vervollständigt. Nach der dritten Prüfung (bestanden) setzt diese Fassung deine Entscheidung vom 2026-11-25 um: Vorschläge und Zusammenfassungen zweigen die Chat-Sitzung des Knotens ab, statt eine ganz neue Sitzung zu starten, und fallen sonst auf das bisherige Verhalten zurück. Dafür ist die kritische Annahme 2 neu gefasst; dazu kommen zwei Entscheidungen (wann abgezweigt wird, stiller Rückfall) und ein Restrisiko zum nicht garantierten Kostenvorteil. Nach der vierten Prüfung setzt diese Fassung deine Entscheidung a vom 2026-11-25 um: Ramifold setzt eine Chat-Sitzung nur noch fort und zweigt sie nur ab, wenn sie den ganzen gespeicherten Chat kennt; dafür merkt es sich auf diesem Rechner in `sessions.json` die letzte Nachricht, die die Sitzung kennt. Die Merkliste im Arbeitsspeicher entfällt, ein Neustart verhindert die Abzweigung nicht mehr. Dazu kommen drei Klarstellungen: Nach „Stop“ im Chat wird die Sitzung gespeichert wie bei den anderen Ausgängen; nicht gesendete Fragen zählen bei der Prüfung nicht; und auf Datenträgern ohne Hardlinks (z. B. exFAT-USB-Sticks) legt der erste Start `.ramifold/.gitignore` auf einfachere Weise an, statt mit „not writable“ abzubrechen.

### Deine Entscheidungen
1. **Wie prüfen wir Safari und die jeweils vorherige Browser-Version?** (REQ-067, Abschnitt 5, TS-R-09)
   - **a) Empfehlung:** Jeder Pull Request läuft automatisch in den drei Browser-Engines des Testwerkzeugs Playwright (Chromium, Firefox und WebKit, die Engine von Safari) gegen alle Oberflächen-Akzeptanzkriterien. Vor jeder Abnahme prüft QA die Abnahme-Abläufe zusätzlich von Hand in der Vorversion von Chrome und Firefox. Echtes Safari auf macOS wird nur von Hand geprüft, wenn QA oder du bei der Abnahme einen Mac nutzt. Restrisiko: Ein Fehler, der nur in Safari oder nur in einer Vorversion auftritt, kann bis zur Abnahme unentdeckt bleiben. *Beispiel:* Eine Tastenkombination funktioniert in WebKit unter Linux, aber nicht im Safari deines Macs.
   - **b) Vollständige automatische Prüfung** über einen Cloud-Browser-Dienst mit echtem Safari und Vorversionen. Das braucht ein Konto bei einem Anbieter und dessen Zugangsdaten in der CI, meist mit laufenden Kosten.

### Lesetipps
- Abschnitt 2.7 (Chat): „not sent“, „incomplete“, „Send again“ und wie die zweite Antwort gespeichert wird.
- Abschnitt 2.8 (Kontext und Sitzungsplanung): der genaue Text, den die KI bekommt, mit den festen Regeln, wann eine gespeicherte Sitzung weiterverwendet wird und wann Vorschläge und Zusammenfassungen die Chat-Sitzung abzweigen.
- Abschnitt 2.12 und 2.14: Schutz vor Änderungen von außen und vor abgerissenen Dateien.
- Abschnitt 2.13 (Export): Aufbau von `PLAN.md`.
- Abschnitt 2.16: wie Schriften, Symbole und Farben des Designs umgesetzt werden (reine Umsetzung, keine eigene Entscheidung).

---

## 1. Überblick und Grundlage

**Zweck.** Diese Spezifikation beschreibt alle Features von Slice 0.1 so, dass Developer ohne Rückfrage implementieren können: Schnittstellen, Datenformate, Zustände, Fehlerfälle, Zuordnung zu den Zuständen des Designs, Code-Einheiten und Prüfhinweise. Grundlage sind die Eingaben aus der Metadatentabelle; die Baseline (v0.9) gibt Komponenten, Stack und Querschnittsregeln vor und wird hier nicht wiederholt, sondern verfeinert.

**Umfang.** Alle Requirements v0.4 von Slice 0.1 (REQ-001 bis REQ-074 ohne die zurückgezogenen REQ-026 und REQ-047), alle Flows FLOW-001 bis FLOW-009 und Screens UI-001 bis UI-011 des Designs v0.4.6 (Commit `5f68ce7`), seit v0.25 mit dem Delta des Designs v0.4.7 (Commit `39ef24c`: UI-003, UI-004, UI-010, FLOW-005, `DESIGN.md` Zeile „KI läuft“; Abschnitte 2.5, 2.10, 2.16), seit v0.27 mit dem Delta des Designs v0.4.8 (Commit `dbc95ea`: UI-003 Zustand `summarizing` mit „Stop“, `read-only`, `server-down`, UI-004 `disabled` mit Verweis darauf, `DESIGN.md` Zeile „KI läuft“; Abschnitte 2.5, 2.7, 2.10, 2.16). Die drei „Should“-Anforderungen REQ-020, REQ-021, REQ-025 sind enthalten (OQ-09 = a, Owner-Entscheidung Gate „Was“).

**Gliederung der Features.**

| Feature | Abschnitt | Requirements | Flows / Screens |
|---|---|---|---|
| F-01 Start und Instanz | 2.1 | REQ-001, -002, -004 (Start), -063 (Start), -066, -070 | FLOW-001; TERM-001 bis TERM-013 |
| F-02 Fenster, Verbindung, lokaler Schutz | 2.2 | REQ-057, -058, -060, -071 (Fenster), Baseline CC-07/CC-09/CC-11 | FLOW-009; MSG-013, MSG-014; alle Screens (server-down) |
| F-03 Vorhaben: Liste, Anlegen, Öffnen, nicht lesbar | 2.3 | REQ-005, -006, -072 | FLOW-001; UI-001, UI-002, UI-011 |
| F-04 Baum anzeigen und bearbeiten | 2.4 | REQ-007 bis REQ-016 | FLOW-002; UI-003, UI-006, UI-007 |
| F-05 Ergebnisse, Versionen, Rückfluss, Bearbeitungssperre | 2.5 | REQ-042 bis -046, -071, -073 (Bearbeitung), -003 | FLOW-005, FLOW-007; UI-003, UI-004 |
| F-06 KI-Anfragen: gemeinsamer Ablauf und Claude Code | 2.6 | REQ-004, -019, -021 bis -025, -028, -054, -064, -069 | FLOW-003 bis -005; MSG-001, -003, -007, -015, -016 |
| F-07 Chat | 2.7 | REQ-017, -018, -020, -021, -028, -029, -048 | FLOW-003; UI-003 |
| F-08 Kontext und Kontextanzeige | 2.8 | REQ-013, -022, -027, -031 bis -036 | FLOW-003; UI-008 |
| F-09 Unterpunkt-Vorschläge | 2.9 | REQ-037 bis -040 | FLOW-004; UI-005 |
| F-10 Zusammenfassung und KI-Entwürfe | 2.10 | REQ-041, -073, -021 (Abbruch der Zusammenfassung, AC-REQ-021-02) | FLOW-005; UI-003 (Auslöser; Zustand `summarizing` mit „Stop“ seit v0.27), UI-004 (Auslöser seit v0.25), UI-010 |
| F-11 Datenabfluss-Hinweis | 2.11 | REQ-030 | FLOW-008; UI-009 |
| F-12 Änderung von außen, Zustand „read-only“ | 2.12 | REQ-074 | FLOW-007; MSG-005, MSG-012 |
| F-13 Export | 2.13 | REQ-049 | FLOW-006; MSG-010 |
| F-14 Ablage, Git, Integrität, Fehlerprotokoll | 2.14 | REQ-003, -050 bis -052, -055, -056, -059, -061, -063, -065 | – |
| F-15 Werkzeugfreigabe (nur Zuschnitt) | 2.15 | REQ-024, Owner-Hinweis 1, ADR-004 | – |
| Darstellung (Querschnitt) | 2.16 | REQ-056, -061, -062 (Darstellungsteil) | `DESIGN.md`; alle Screens, v. a. UI-003 |

---

## 2. Feature-Spezifikationen

### 2.0 Gemeinsame Festlegungen (gelten für alle Features)

**Transport.** `web-ui` spricht mit `ramifold-server` nur über HTTP auf `127.0.0.1:<port>`: JSON-Endpunkte unter `/api` und je Fenster genau ein SSE-Strom `GET /api/events`. Alle anderen `GET`-Pfade liefern die Oberfläche (Abschnitt 2.2).

**Formate.**
- JSON-Felder in `camelCase`; Fehlercodes, Ursachen-Codes und SSE-Ereignisnamen in `snake_case`.
- Zeitpunkte als ISO-8601 in UTC mit Millisekunden (`2026-11-24T09:42:00.000Z`). Die Oberfläche formatiert in der lokalen Zeitzone mit `Intl.DateTimeFormat("en-US")`: Liste „Nov 3, 2026“, Chat „Nov 24, 10:42“.
- Identitäten sind ULIDs (26 Zeichen Crockford-Base32, `^[0-9A-HJKMNP-TV-Z]{26}$`), erzeugt nur im Server (`newId`).
- Nummern (`number`) sind Zeichenketten wie `"2.1"`, beim Wurzelknoten `null`.
- Titel zählen in Unicode-Codepunkten (`[...title].length`).

**Pflicht-Header.**

| Header | Wo | Fehlt / falsch |
|---|---|---|
| `X-Ramifold-Instance: <instanceId>` | alle `/api`-Anfragen außer `GET /api/instance` und `GET /api/events` | fehlt: `403 missing_instance_header`; andere Kennung: `409 instance_mismatch` |
| `X-Ramifold-Window: <windowId>` | wie oben | unbekanntes oder geschlossenes Fenster: `409 instance_mismatch` |
| `X-Ramifold-Request-Id: <uuid>` | alle `POST`, `PUT`, `PATCH`, `DELETE` | fehlt: `400 bad_request` |
| `Content-Type: application/json` | alle `POST`, `PUT`, `PATCH`, `DELETE` (Körper mindestens `{}`) | `415 unsupported_media_type` |

Der eigene Header erzwingt bei fremden Webseiten einen Preflight; Ramifold beantwortet keinen Preflight mit CORS-Freigaben (ADR-007).

**Fehlerkörper.** Jede Fehlerantwort von `/api` hat den Körper `{"error":{"code":"<code>","details":{…}}}`. Der Server liefert **keine Texte für den Planer**; alle Oberflächentexte liegen in `web-ui` (`messages`, Abschnitt 4).

| Status | `code` | `details` | Oberfläche |
|---|---|---|---|
| 400 | `bad_request` | `{issues}` (zod) | Programmierfehler; wie `internal_error` |
| 403 | `missing_instance_header`, `forbidden_origin` | – | kommt nur bei fremden Seiten vor |
| 404 | `plan_not_found`, `node_not_found`, `suggestion_not_found`, `ai_request_not_found` | `{planId, nodeId}` | `node_not_found` → MSG-004; sonst Daten neu laden |
| 404 | `route_not_found` (v0.11, N-01) | – | Programmierfehler; wie `internal_error` (kommt bei korrekter Oberfläche nicht vor) |
| 409 | `instance_mismatch` | – | Zustand server-down, MSG-013 |
| 409 | `plan_unreadable` | `{title, cause, location}` | UI-011 |
| 409 | `plan_read_only` | `{planId, planTitle}` | Zustand read-only, MSG-005 |
| 409 | `ai_request_running` | `{planId, nodeId, nodeNumber, nodeTitle, kind}` | MSG-003 |
| 409 | `consent_required` | – | UI-009 (Bestätigungsmodus) |
| 409 | `agent_unavailable` | `{cause: "agent_not_found" \| "agent_too_old"}` | MSG-001 (Variante) |
| 409 | `result_locked` | `{reason: "other_window" \| "summary_running"}` | MSG-011 bzw. UI-004.disabled |
| 409 | `replace_confirmation_required` | – | UI-010 |
| 409 | `not_resendable` | – | Knoten neu laden (Button verschwindet) |
| 409 | `move_not_possible`, `root_not_deletable` | – | kommt bei korrekter Oberfläche nicht vor |
| 413 | `payload_too_large` | `{limitBytes}` | MSG-002, Ursache `unknown` (KL-04) |
| 415 | `unsupported_media_type` | – | Programmierfehler |
| 422 | `validation_failed` | `{fields:[{field, rule}]}`, `rule` ∈ `required`, `max_length` | Feldfehler (Abschnitt 5 des Designs) |
| 500 | `save_failed` | `{cause}`, `cause` ∈ `no_permission`, `read_only_file_system`, `disk_full`, `file_system_error`; bei Mehrfachanlage zusätzlich `createdCount` | MSG-002 mit Kurztext aus „Ursachen beim Speichern“ (Design v0.3.1, KL-01) |
| 500 | `internal_error` | – | MSG-002, Ursache `unknown` (KL-04) |

**Unbekannte `/api`-Route** (v0.11, N-01, aus CR-165-04). Jede Anfrage unter `/api` (Pfad `/api` oder `/api/…`, Einordnung wie `isApiRequest` in `requestGuard`), für die es keine Route mit diesem Pfad und dieser Methode gibt, beantwortet `createHttpApp` über `setNotFoundHandler` mit `404 {"error":{"code":"route_not_found"}}`, ohne `details` und ohne Text. Die Prüfungen von `requestGuard` laufen vorher unverändert (z. B. fremde Seite → `403 forbidden_origin`, fehlender Instanz-Header → `403 missing_instance_header`). Keine Terminalzeile, kein Eintrag im Fehlerprotokoll. Pfade außerhalb von `/api` bleiben wie in 2.2 (Oberfläche; sonst Fastify-Standard). Prüfung: Integrationstest `GET` und `POST` auf `/api/nothing` (mit gültigen Headern) → `404` mit genau diesem Körper; ohne Instanz-Header → `403 missing_instance_header`.

Zuordnung der Schreibfehler: `EACCES`, `EPERM` → `no_permission`; `EROFS` → `read_only_file_system`; `ENOSPC`, `EDQUOT` → `disk_full`; alles andere → `file_system_error`. Die Zuordnung ist die Funktion `writeCauseOf(errno)` in `codes`; jede Einheit, die einen Schreibfehler meldet oder in `500 save_failed` umwandelt, nutzt sie (v0.23, N-22). Wer meldet und wer die Antwort bildet, legt 2.14 „Wer `save_failed` meldet“ fest. `toHttpError` bildet keine `errno`-Codes ab; ein Fehler mit `errno`-Code, der ohne Umwandlung bis dorthin kommt, ist ein unerwarteter Fehler (`500 internal_error`).

**`errno`-Code (v0.24, N-24).** Ein Fehler hat einen `errno`-Code, wenn sein Feld `code` eine Zeichenkette nach `^E[A-Z0-9]{1,15}$` ist: ein Systemfehler, den Node.js bei einem Dateizugriff meldet (z. B. `ENOSPC`, `EACCES`, `EROFS`, `EIO`), oder der `ELOOP` von `symlinkGuard` (2.14). Keine `errno`-Codes sind die eigenen Codes von Node.js (`ERR_…`, z. B. `ERR_INVALID_ARG_VALUE`, `ERR_FS_FILE_TOO_LARGE`) und andere Codes mit `_` (z. B. `EAI_AGAIN`); sie entstehen aus falschen Argumenten oder Grenzen von Node.js, nicht aus dem Zustand des Datenträgers. Ein Fehler ohne `errno`-Code ist kein Schreibfehler, sondern ein unerwarteter Fehler (`500 internal_error`, Meldung nach 2.14 „Wer `internal_error` meldet“). Die Erkennung ist genau eine Funktion: `errnoCodeOf(error)` in `codes` liefert den Code oder `null`; das Muster ist die Konstante `ERRNO_CODE` daneben. Jede Stelle, die einen `errno`-Code erkennt oder ausgibt, nutzt sie und prüft nicht selbst: `WriteQueue`, `PlanRegistry`, `ChatService`, `ConsentService`, `AiRequestCoordinator`, `InstanceGuard` (2.1 Schritt 5 und TERM-013) und `ErrorReporter` (erlaubtes `detail` von `save_failed`). Vergleiche mit einem bestimmten Code (z. B. `ENOENT`, `EEXIST`) bleiben, wie sie sind.

**Netzwerkfehler.** Scheitert ein `fetch` mit Netzwerkfehler (`TypeError`), wechselt das Fenster in den Zustand server-down (Abschnitt 2.2).

**Idempotenz.** `IdempotencyCache` speichert zu jeder `X-Ramifold-Request-Id` Status und Körper der Antwort 10 Minuten lang (höchstens 1 000 Einträge, älteste zuerst verdrängt). Eine Wiederholung derselben ID liefert die gespeicherte Antwort, ohne die Aktion erneut auszuführen; läuft die erste noch, wartet die Wiederholung auf deren Antwort. **Fehlerantworten (v0.23, N-23):** Gespeichert wird genau die Antwort, die der Server gesendet hat, auch eine Fehlerantwort wie `500 save_failed`, `500 internal_error` oder `409 plan_read_only`. Eine gescheiterte Anfrage wird also nie als Erfolg gehalten. Ihre Wiederholung mit derselben ID bekommt dieselbe Fehlerantwort, führt die Aktion nicht erneut aus und schreibt weder ins Terminal noch ins Fehlerprotokoll; sonst entstünden nach einem teilweise geschriebenen Auftrag (z. B. `save_failed` mit `createdCount`) doppelte Knoten. Ein neuer Versuch ist eine neue Anfrage mit neuer ID; so sendet die Oberfläche jedes Absenden, auch „Retry“ nach MSG-002 (`ApiClient`). Endet die erste Anfrage ohne gesendete Antwort (z. B. Verbindung abgebrochen), wird nichts gespeichert, und eine Wiederholung führt die Aktion aus.

**Serialisierung und Größen.** Alle Schreibvorgänge eines Vorhabens und die Stempelprüfung beim Öffnen laufen als Aufträge über dessen `WriteQueue` nacheinander (Abschnitt 2.12). Körpergröße höchstens 10 MiB (`bodyLimit`), darüber `413`.

**Prüfreihenfolge jeder schreibenden Plan-Aktion** (Knoten, Ergebnis, Chat, Vorschläge übernehmen, Export):
1. Schema (`400`), fachliche Validierung (`422`);
2. Vorhaben bekannt und lesbar (`404`, `409 plan_unreadable`); Vorhaben schon read-only → `409 plan_read_only`;
3. Knoten existiert (`404 node_not_found`);
4. aktionsspezifische Regeln (z. B. Sperre, KI-Platz);
5. in der `WriteQueue`: Stempelvergleich (Abweichung → Vorhaben read-only, `409 plan_read_only`), dann atomar schreiben, Stempel nachführen (Abschnitt 2.12, 2.14).

Ablehnungen nach REQ-069, REQ-071 (gelöschter Knoten) und REQ-074 schreiben weder ins Terminal noch ins Fehlerprotokoll (REQ-063).

**SSE-Ereignisse** (abschließend; Baseline Abschnitt 9). Format: `event: <name>` und `data: <JSON>`.

| Ereignis | Empfänger | `data` |
|---|---|---|
| `connected` | das verbindende Fenster | `{instanceId, windowId, aiRequest: AiRequestInfo \| null, agent: {status: "ok" \| "not_found" \| "too_old" \| "checking", version: string \| null}, simulated: boolean}` |
| `ai_request_started` | alle Fenster | `AiRequestInfo = {requestId, planId, nodeId, nodeNumber, nodeTitle, kind: "chat" \| "suggest" \| "summarize"}` |
| `ai_request_finished` | alle Fenster | `{requestId, planId, nodeId, kind, outcome: "complete" \| "incomplete" \| "aborted" \| "not_sent" \| "failed", cause: CauseCode \| null, saved: boolean, reason: "node_deleted" \| null}` – ohne Inhalte |
| `ai_chunk` | nur das auslösende Fenster | `{requestId, messageId, seq, text, saved}` |

Kommentarzeile `: ping` alle 5 s hält den Strom offen. Andere Daten werden nicht gepusht.

**Fenster-lokale Eingaben.** Alle ungespeicherten Eingaben (Ergebnisbearbeitungen, Chat-Eingaben, Kartenänderungen, Dialogfelder) liegen nur im Speicher des Fensters (`inputStore`). Solange eine davon nicht leer ist, meldet `web-ui` beim `beforeunload` eine Rückfrage des Browsers (A-UX-04).

### 2.1 F-01 Start und Instanz

**Komponenten:** `instance-guard`, `area-store`, `agent-gateway` (Befund), `http-api`; Einheiten `ramifold` (Starter), `parseStartArgs`, `InstanceGuard`, `InstanceLock`, `RunningInstanceProbe`, `AreaInitializer`, `LocalStateFiles`, `TerminalOutput`, `ErrorReporter`, `ShutdownController`.

**Befehl.** `ramifold [projektordner] [--port <n> | --port=<n>]`. Umgebungsvariablen: `PORT` (wie `--port`; `--port` hat Vorrang), `RAMIFOLD_AGENT`, `RAMIFOLD_CLAUDE_CMD` (Abschnitt 2.6). Das erste Argument ohne `--` ist der Projektordner; weitere Argumente ohne `--` werden ignoriert (Annahme TS-A-05). Ohne Ordner gilt das aktuelle Arbeitsverzeichnis.

**Starter `bin/ramifold.cjs`.** In Syntax, die jedes Node.js ausführt (kein `import`, keine Pfeilfunktionen): liest `process.versions.node`; Hauptversion < 24 → TERM-006 mit der gefundenen Version (`v22.1.0`), Exit-Code 1. **Ausnahme von `TerminalOutput` (FIND-035):** TERM-006 ist die einzige Terminalzeile, die nicht `TerminalOutput` ausgibt, weil das Programm dann nicht geladen ist. Der Wortlaut steht als Konstante nur im Starter und stammt wie alle TERM-Texte aus dem Design; `TerminalOutput` enthält TERM-006 nicht. Ein Unit-Test (`starter.test.ts`) startet den Starter mit vorgetäuschter Version und vergleicht die Ausgabe mit dem Design-Wortlaut. Sonst lädt er `dist/server/ramifold-server.mjs` per `new Function("p", "return import(p)")`. `ramifold-server` setzt `process.title = "ramifold-server"`.

**Startprüfungen** (Reihenfolge nach Baseline Abschnitt 9; jeder Abbruch: genau eine Zeile im Terminal auf `stderr`, Exit-Code 1, keine Datei außer dem Fehlerprotokoll-Eintrag, sofern `.ramifold/local/` existiert und beschreibbar ist; Ausnahme Schritt 4a; Schritt 7 legt selbst an, ein Abbruch dort lässt die bis dahin angelegten Teile stehen, v0.18, N-14). **Die Zeile ist der TERM-Text der Tabelle; er ist zugleich die Fehlerzeile nach REQ-063** (v0.13, N-05). Eine zusätzliche `[ramifold]`-Zeile gibt es beim Startabbruch nicht: `InstanceGuard` gibt den TERM-Text über `TerminalOutput` aus und lässt danach mit `ErrorReporter.recordStartupFailure(cause)` nur den Eintrag `startup_failed` in `errors.log` schreiben (2.14). Den Zeitpunkt trägt der Protokolleintrag (`at`); die TERM-Wortlaute bleiben wie im freigegebenen Design ohne Zeitangabe:

| Schritt | Prüfung | Abbruch, Text | Fehlerprotokoll |
|---|---|---|---|
| 1 | Node.js ≥ 24 (Starter) | TERM-006 | nein (Programm nicht geladen) |
| 2 | Port aus `--port`/`PORT`: ganze Zahl 0 bis 65535 (`/^\d{1,5}$/` und ≤ 65535) | TERM-007 mit dem Wert | ja, falls möglich |
| 3 | Projektordner: `path.resolve(cwd, arg)`; `stat` → `ENOENT` oder `ENOTDIR` (ein Teil des Pfads ist eine Datei, z. B. `notizen.txt/plan`; v0.18, N-16): „does not exist“; kein Ordner: „is not a folder“; `access(W_OK \| X_OK)` scheitert: „is not writable“. Danach `realpath` = kanonischer Pfad | TERM-002 mit dem angegebenen Pfad | ja, falls `.ramifold/local/` beschreibbar |
| 4 | Sperre `.ramifold/local/instance.lock` nur lesend: **(a)** Prozess lebt (`process.kill(pid, 0)`) und `GET http://127.0.0.1:<lock.port>/api/instance` (Timeout 1 s) liefert dieselbe `instanceId` → TERM-003 mit Ordner und Adresse aus der Sperre; **(b)** Prozess lebt, Port antwortet nicht: 3 s warten, erneut fragen; weiter keine Antwort → `ps -p <pid> -o command=` enthält `ramifold-server` → TERM-009; sonst verwaist. **(c)** Datei unlesbar, Prozess tot, andere Kennung → verwaist, wird in Schritt 7 ersetzt. **Vorher (v0.17, N-12):** `symlinkGuard.findSymlink(areaRoot, "local/instance.lock")`; ist `.ramifold/`, `local/` oder `instance.lock` ein symbolischer Link, liest Schritt 4 nichts und fragt keinen Prozess und keinen Port (wie „keine Sperre“); Schritt 5 bricht dann mit TERM-010 und dem Pfad des Links ab. Scheitert die Prüfung selbst (Fehler außer `ENOENT`), gilt die Sperre als unlesbar (c). Gilt auch für die einmalige Wiederholung aus Schritt 7 | (a) TERM-003, (b) TERM-009 | (a) **nein** (REQ-063, REQ-070), (b) ja |
| 5 | Bereich: existiert `.ramifold/`, dann: `area.json` fehlt, aber `.ramifold/plans/` existiert → beschädigt; `area.json` mit Konfliktmarkern, nicht parsebar oder Schema verletzt → beschädigt; `format` > 1 → neuere Version. **Vorher (v0.13, N-06):** `symlinkGuard` prüft mit `lstat` `.ramifold/` selbst, `area.json`, `.gitignore`, `plans/`, `local/`, `local/tmp/` und alle Einträge direkt in `local/`; ist einer davon ein symbolischer Link → beschädigt (2.14 „Keine symbolischen Links im Bereich“). **Dateisystemfehler beim Prüfen (v0.17, N-13):** Scheitert `lstat`, `readdir` oder die Existenzprüfung von `.ramifold/` bzw. `plans/` mit einem Fehler außer `ENOENT`/`ENOTDIR` (z. B. `EACCES` bei `local/` mit Modus 000 oder einem Bereich, den ein anderer Benutzer angelegt hat), hat Ramifold keine Beschädigung gefunden, sondern kann seinen Bereich nicht prüfen: Abbruch wie in Schritt 7 mit TERM-002 „… is not writable“ und Pfad `.ramifold`, nicht TERM-010. Ausnahme bleibt: `area.json` vorhanden, aber nicht lesbar → beschädigt (Baseline Abschnitt 9). Ausnahmen ohne `errno`-Code → TERM-013 (unten) | TERM-010 mit Pfad von `area.json` bzw. bei einem Link mit dessen Pfad; TERM-011 mit Pfad von `.ramifold/`; TERM-002 mit Pfad `.ramifold` (N-13) | ja (`area_damaged`; bei Link `.ramifold/` oder `local/` kein Eintrag, 2.14; TERM-002: `folder_not_writable`, sofern `.ramifold/local/` existiert und beschreibbar ist) |
| 6 | Port belegen auf `127.0.0.1`: ausdrücklicher Port → `EADDRINUSE` ⇒ TERM-008; ohne Angabe: 6420, bei `EADDRINUSE` Port 0 (frei, ohne Meldung). Jeder andere Fehler (z. B. `EACCES` bei Port < 1024) → TERM-013 | TERM-008 bzw. TERM-013 | ja |
| 7 | Bereich anlegen bzw. ergänzen nach der Regel je Datei in Abschnitt 2.14 (`AreaInitializer`): rechnerbezogene Teile (`local/`, `local/.gitignore`, `local/tmp/`) und leere Ordner (`.ramifold/`, `plans/`) bei **jedem** Start, wenn sie fehlen; `.ramifold/.gitignore` und `area.json` **nur beim erstmaligen Anlegen** des Bereichs (`area.json` fehlt). Beim erstmaligen Anlegen entsteht `plans/` erst **nach** `area.json` (FIND-036), damit ein abgebrochenes Anlegen nie den Zustand erzeugt, den Schritt 5 als beschädigt wertet. Dann Sperre exklusiv anlegen (`InstanceLock`, `open(…, "wx")`, Inhalt Abschnitt 3.2, `fsync`). `EEXIST` → Port freigeben, Schritt 4 einmal wiederholen. Anlegen scheitert → TERM-002 „… is not writable“ mit Pfad `.ramifold`; fehlende Hardlink-Unterstützung (`link` liefert `EPERM`, `ENOTSUP` oder `EOPNOTSUPP`) ist kein Scheitern, sondern führt zum Rückfall nach 2.14 (FIND-037). Erst mit gehaltener Sperre löscht `LocalStateFiles.clearTempDir()` Reste früherer Läufe in `local/tmp/`. **Abbruch mitten in Schritt 7 (v0.18, N-14):** Schritt 7 ist nicht transaktional. Scheitert eine Dateioperation, bleiben die Teile stehen, die Schritt 7 in diesem Start schon angelegt hat, und werden nicht zurückgebaut (z. B. `local/tmp/` und `local/.gitignore`, wenn `.ramifold/` schreibgeschützt, `local/` aber beschreibbar ist und `plans/` fehlt). Das ist zulässig: Jedes dieser Teile legt Schritt 7 bei jedem Start ohnehin an, keines ist versioniert oder enthält Plandaten, und die Reihenfolge (FIND-036) erzeugt nie einen Zustand, den Schritt 5 als beschädigt wertet. „Keine Datei außer dem Fehlerprotokoll-Eintrag“ gilt für Abbrüche in den Schritten 2 bis 6, die nur prüfen. AC-REQ-002-02 (Projektordner ohne Schreibrecht) bricht schon in Schritt 3 ab und legt nichts an | TERM-003 / TERM-009 / TERM-002 | TERM-003 **nein** wie 4a; TERM-009 ja wie 4b; TERM-002 ja (`folder_not_writable`), sofern `.ramifold/local/` existiert und beschreibbar ist (v0.16, N-11) |
| 8 | Bereit: TERM-001 auf `stdout` mit kanonischem Pfad und `http://127.0.0.1:<port>`; im simulierten Modus zusätzlich TERM-012. Danach startet die Prüfung von Claude Code (Abschnitt 2.6) parallel; negativer Befund → TERM-004 bzw. TERM-005 auf `stderr` (v0.14, N-09: Warnung, daher nicht auf `stdout` wie TERM-001 und TERM-012; genau der TERM-Text, ohne `[ramifold]`-Zeile und ohne Eintrag in `errors.log`) | – | nein (Warnung, kein Fehler) |

**Unerwartete Startfehler** (KL-04): Jede Ausnahme in den Schritten 2 bis 7, die keiner Zeile oben zugeordnet ist (auch Schritt 6 außer `EADDRINUSE`), bricht mit TERM-013 ab: `Cannot start: an unexpected error occurred (<code>). Details are in the error log if Ramifold could write it.` `<code>` ist der `errno`-Code (z. B. `EACCES`; erkannt mit `errnoCodeOf`, 2.0, v0.24 N-24), sonst der Name der Fehlerklasse; nie ein Meldungstext. Fehlerprotokoll `startup_failed` mit `cause: "unexpected"`, sofern `.ramifold/local/` beschreibbar ist.

Bei allen Abbrüchen der Tabelle und bei TERM-013 ruft `InstanceGuard` nie `ErrorReporter.report()` auf; die Terminalzeile ist allein der TERM-Text (N-05).

Messung REQ-066: vom Prozessstart bis TERM-001 ≤ 5 s; Schritt 8 wartet nicht auf Claude Code.

**Beenden.** `ShutdownController` reagiert auf `SIGINT` und `SIGTERM`: laufende KI-Anfrage mit Ursache `instance_stopped` beenden und speichern (Abschnitt 2.6), SSE-Ströme schließen, HTTP-Server schließen, Sperrdatei löschen, Exit-Code 0, spätestens nach 5 s. Ein zweites `SIGINT` beendet sofort (Exit-Code 130). Der erste Schritt (`AiRequestCoordinator.stopForShutdown`) erfasst auch eine KI-Anfrage, die gerade startet (Schritt 4 bis 7 von 2.6), und verhindert jeden späteren Prozessstart (v0.20, N-18; Ausgang je Phase in 2.6 „Beenden während einer KI-Anfrage“).

**Sequenz – Start mit Sperrprüfung (F-01).** Zeigt die Startprüfungen 3 bis 8 und die Abbruchpfade; Schritt 1, 2 und 6 sind als Text oben beschrieben.

```mermaid
sequenceDiagram
  autonumber
  actor P as Planer
  participant B as ramifold (bin)
  participant G as InstanceGuard
  participant L as InstanceLock
  participant R as RunningInstanceProbe
  participant A as AreaInitializer
  participant F as LocalStateFiles
  participant H as createHttpApp
  participant T as TerminalOutput

  P->>B: ramifold ~/code/rag-projekt
  B->>B: Node.js-Version prüfen
  B->>G: start(StartOptions)
  G->>G: Projektordner prüfen (stat, access, realpath)
  alt Ordner fehlt, kein Ordner, nicht beschreibbar
    G->>T: TERM-002
    G-->>P: Exit-Code 1
  else Ordner in Ordnung
    G->>L: Sperre lesen
    alt Sperre vorhanden und Prozess lebt
      L->>R: GET /api/instance (Timeout 1 s)
      alt gleiche instanceId
        R-->>G: läuft bereits
        G->>T: TERM-003 (kein Fehlerprotokoll)
        G-->>P: Exit-Code 1
      else keine Antwort nach 3 s und ps zeigt ramifold-server
        R-->>G: hängt
        G->>T: TERM-009
        G-->>P: Exit-Code 1
      end
    end
    G->>A: Bereich prüfen (area.json)
    alt beschädigt oder neuere Version
      A-->>G: Abbruchgrund
      G->>T: TERM-010 oder TERM-011
      G-->>P: Exit-Code 1
    else in Ordnung oder fehlt
      G->>H: listen(127.0.0.1, Port)
      G->>A: Bereich anlegen bzw. local/ ergänzen (Regel je Datei, 2.14)
      G->>L: Sperre exklusiv anlegen
      G->>F: Reste in local/tmp löschen
      G->>T: TERM-001 (und TERM-012 im simulierten Modus)
    end
  end
```

**Zustände:** Der Start hat keine Oberflächenzustände (TERM-Texte, siehe Abdeckung Abschnitt 7.3). Kein Zustandsdiagramm: Die Sperrdatei existiert oder nicht.

**Prüfhinweise:** Integrationstests je Abbruchfall (Schritt 2 bis 7, je eine Fehlerzeile, Datei-Vergleich innerhalb und außerhalb des Projektordners; `stderr` ist genau der TERM-Text mit Zeilenumbruch, ohne `[ramifold]`-Zeile, wie heute in `test/integration/start.test.ts`; bei beschreibbarem `.ramifold/local/` genau ein Eintrag `startup_failed` mit passender `cause` in `errors.log`, v0.13, N-05); **symbolische Links** (v0.13, N-06): `.ramifold/` als Link auf einen Ordner außerhalb, `.ramifold/local` als Link, `local/errors.log` als Link auf eine Datei außerhalb → TERM-010 mit dem Pfad des Links, Exit-Code 1, Ziel außerhalb byte-gleich, kein neuer Eintrag außerhalb des Projektordners; `.ramifold/local` als Link auf `.ramifold/local/` eines anderen Projektordners, für den eine Instanz läuft → TERM-010 mit dem Pfad `.ramifold/local`, nicht TERM-003, die fremde Instanz läuft unverändert weiter (v0.17, N-12; Unit-Test `instance-guard.test.ts`: bei verlinkter Sperre wird `RunningInstanceProbe` nicht aufgerufen); **Dateisystemfehler in Schritt 5** (v0.17, N-13): `local/` mit Modus 000 (Test nur ohne Root-Rechte) → TERM-002 `<Projektordner>/.ramifold is not writable.`, Exit-Code 1, alle Dateien byte-gleich; Unit-Test `area-initializer.test.ts`: `checkArea` reicht einen injizierten `EACCES` aus `lstat` bzw. `readdir` als Fehler weiter statt `damaged`; Gegenprobe `area.json` mit Modus 000 → weiterhin TERM-010; **Pfad unter einer Datei** (v0.18, N-16): Start mit `<datei>/unterordner` → TERM-002 `Cannot start: <datei>/unterordner does not exist.`, Exit-Code 1, Datei byte-gleich, kein `errors.log`; Unit-Test `area-store.test.ts`: `inspectProjectFolder` liefert bei `ENOTDIR` `missing`; Gegenprobe Pfad auf die Datei selbst → weiterhin „is not a folder“; **Abbruch mitten in Schritt 7** (v0.18, N-14): `.ramifold/` mit `area.json` schreibgeschützt (Test nur ohne Root-Rechte), `local/` beschreibbar ohne `tmp/` und `.gitignore`, `plans/` fehlt → TERM-002 `<Projektordner>/.ramifold is not writable.`, Exit-Code 1; neu entstehen nur `local/tmp/`, `local/.gitignore` und der Eintrag `folder_not_writable` in `errors.log`, alle übrigen Dateien byte-gleich; **Start im frischen Klon** (FIND-029): Repo mit versioniertem `.ramifold/` (`area.json`, `.gitignore`, ein Vorhaben) mit echtem `git clone` klonen und starten → `local/`, `local/.gitignore`, `local/tmp/` entstehen, Sperre gelingt, `.ramifold/.gitignore` und `area.json` byte-gleich; Variante ohne `plans/` (Bereich ohne Vorhaben) → `plans/` entsteht; Variante mit gelöschter `.ramifold/.gitignore` → wird nicht wiederhergestellt (AC-REQ-051-03); Variante abgebrochenes erstes Anlegen (`.ramifold/` ohne `area.json` und ohne `plans/`) → Anlegen wird vervollständigt; **Abbruch nach jedem Teilschritt des ersten Anlegens** (FIND-036, Fehlerinjektion in `AreaInitializer`: Abbruch nach den Ordnern, nach `local/.gitignore`, mitten im und nach dem Schreiben von `.ramifold/.gitignore`, nach `area.json` vor `plans/`) → der nächste Start gelingt ohne TERM-010, danach sind alle Dateien der Tabelle in 2.14 vollständig und `.ramifold/.gitignore` hat genau den festgelegten Inhalt; Gegenprobe `.ramifold/plans/` ohne `area.json` → weiterhin TERM-010; **Dateisystem ohne Hardlinks** (FIND-037, Unit-Test `area-initializer.test.ts` mit injiziertem Fehler bei `link`): bei `EPERM`, `ENOTSUP` und `EOPNOTSUPP` entsteht `.ramifold/.gitignore` über den Rückfall mit genau dem festgelegten Inhalt, keine Temp-Datei bleibt, kein TERM-002; Rückfall mit injiziertem `EEXIST` → vorhandene Datei unverändert; Abbruch mitten im Rückfall-Schreiben (leere bzw. gekürzte Datei, `area.json` fehlt) → nächster Start vervollständigt sie; vorhandene `.gitignore` mit anderem Inhalt bei fehlender `area.json` → unverändert; `link` mit `EACCES` → TERM-002; AC-REQ-029-03, AC-REQ-030-06/-07, AC-REQ-052-02 im Klon. AC-REQ-001-01/-02, AC-REQ-002-01 bis -03, AC-REQ-070-01 bis -04 (mit Prüfsummen und Fehlerprotokoll), Zeitmessung REQ-066.

### 2.2 F-02 Fenster, Verbindung und lokaler Schutz

**Komponenten:** `http-api` (`requestGuard`, `securityHeaders`, `hostRejectionPage`, `staticAssets`, `event-routes`), `WindowHub`; `web-ui` (`EventStreamClient`, `ApiClient`, `windowStore`, `ServerDownBanner`, `usePageTitle`).

**Endpunkte.**

| Methode und Pfad | Zweck | Antwort |
|---|---|---|
| `GET /api/instance` | Instanzangaben; auch für die Sperrprüfung eines zweiten Starts | `200 {instanceId, projectFolder: {absolutePath, displayPath, name}, simulated, ramifoldVersion}`; `displayPath` ersetzt das Home-Verzeichnis durch `~`, `name` ist der letzte Pfadteil |
| `GET /api/events` | SSE-Strom des Fensters | `200 text/event-stream`; erstes Ereignis `connected` |
| `GET /*` (außer `/api`) | Oberfläche | Datei aus `dist/web/` oder `index.html` (SPA-Pfade `/` und `/plans/:planId`) |

**`requestGuard` (Fastify-`onRequest`, für alle Pfade, in dieser Reihenfolge):**
1. `Host` muss genau `127.0.0.1:<port>` oder `localhost:<port>` sein. Sonst `403` mit der Abweisungsseite MSG-014: `text/html; charset=utf-8`, `<title>Address not allowed</title>`, ein Absatz Text, kein Skript, kein Stylesheet, `Content-Security-Policy: default-src 'none'`. Gilt auch für `/api`.
2. Nur `/api`: Ist `Sec-Fetch-Site` gesetzt und nicht `same-origin` → `403 forbidden_origin`. Ist `Origin` gesetzt und nicht `http://127.0.0.1:<port>` bzw. `http://localhost:<port>` → `403 forbidden_origin`. (`GET /api/instance` vom zweiten Start sendet keines von beiden.)
3. Nur `/api`, ändernde Methoden: `Content-Type` und `X-Ramifold-Request-Id` (Abschnitt 2.0).
4. Nur `/api` außer `instance` und `events`: `X-Ramifold-Instance` und `X-Ramifold-Window`.
5. `OPTIONS` beantwortet der Server mit `403` ohne CORS-Header.

**`securityHeaders` (alle Antworten der Oberfläche und der API):** `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`, `Cache-Control: no-store` für `/api` und `index.html`.

**`WindowHub`.** Beim Öffnen von `GET /api/events` vergibt er eine `windowId` (ULID), registriert den Strom und sendet `connected`, sobald die erste Prüfung von Claude Code fertig ist, spätestens nach 3 s (dann `agent.status = "checking"`; die Oberfläche zeigt dann kein Banner). Ping alle 5 s. Endet der Strom (Socket geschlossen oder Schreiben scheitert), meldet er `windowClosed(windowId)` an `EditLockRegistry` (Freigabe nach 2 s, Abschnitt 2.5). Fenster-IDs werden nie wiederverwendet.

**`EventStreamClient` und `ApiClient` (web-ui).**
- Ein `EventSource` je Fenster. Erst nach `connected` lädt die Oberfläche Daten; `instanceId` und `windowId` gehen in jeden `fetch`.
- `error`-Ereignis des `EventSource` → `close()` (verhindert das eingebaute Wiederverbinden) und Zustand server-down. Ebenso bei Netzwerkfehler eines `fetch` und bei `409 instance_mismatch`.
- Zustand server-down ist endgültig für dieses Fenster: kein neuer `EventSource`, keine weiteren Anfragen; Ausweg nur Neuladen (CC-11).

**Seitentitel** (`usePageTitle`, A-UX-16): Liste `Projects – <name> – Ramifold`; Arbeitsbereich `<Vorhabentitel> – <name> – Ramifold`, Vorhabentitel über 40 Codepunkte gekürzt auf 39 + „…“; bei server-down Präfix `Stopped – `.

**Zustandsabbildung.**

| Zustand | Technisches Verhalten |
|---|---|
| UI-001.server-down, UI-003.server-down (auch UI-002, UI-004 bis UI-007, UI-009, UI-010 als Dialogbanner) | `windowStore.connection = "server_down"`; `ServerDownBanner` (MSG-013) über der Kopfzeile; alle Aktionen mit `aria-disabled`; Eingaben in `inputStore` bleiben lesbar und markierbar; eine laufende Antwort im Fenster wird als `incomplete` angezeigt (ohne Speicherung, nur Anzeige); Seitentitel mit `Stopped – ` |
| MSG-014 (Abweisungsseite) | `requestGuard` Schritt 1 |

**Sequenz – Verbinden und Abweisung nach Neustart (F-02).**

```mermaid
sequenceDiagram
  autonumber
  participant W as web-ui (Fenster)
  participant Q as requestGuard
  participant H as WindowHub
  participant S as ramifold-server (neu gestartet)

  W->>Q: GET /api/events (Host 127.0.0.1:6420)
  alt Host nicht erlaubt
    Q-->>W: 403 Abweisungsseite (MSG-014)
  else Host erlaubt
    Q->>H: Strom registrieren
    H-->>W: event connected {instanceId, windowId, aiRequest, agent, simulated}
    W->>Q: GET /api/plans (X-Ramifold-Instance, X-Ramifold-Window)
    Q-->>W: 200
    Note over W,H: Ramifold wird im Terminal beendet
    H--xW: Strom endet
    W->>W: EventSource.close(), Zustand server-down (MSG-013)
    Note over W,S: Ramifold startet erneut auf Port 6420
    W->>S: (nur nach Neuladen) GET /
    S-->>W: neue Seite, neue Verbindung
  end
```

**Prüfhinweise:** Integration: Bindung nur `127.0.0.1` (REQ-057), Host-Abweisung inkl. `localhost` zulässig, `Origin`/`Sec-Fetch-Site`, fehlende Header, CSP vorhanden. E2E: Testseite auf anderem Port versucht `fetch`, `EventSource`, Formular-POST auf alle Endpunkte → nichts gelesen, nichts geändert (REQ-058); Fenster nach Beenden in server-down innerhalb 1 s; nach Neustart auf demselben Port bleibt das alte Fenster in server-down, eine Anfrage mit alter Kennung erhält `409 instance_mismatch`.

### 2.3 F-03 Vorhaben: Liste, Anlegen, Öffnen, nicht lesbar

**Komponenten:** `plan-routes`, `PlanService`, `PlanRegistry`, `WriteQueue`, `PlanStamp`, `AreaStore` (`loadPlanFromDisk`, `validatePlanTree`), `ErrorReporter`; web-ui `ProjectListScreen`, `CreateProjectDialog`, `UnreadableProjectDialog`.

**Laden.** `PlanRegistry` lädt ein Vorhaben beim ersten Auflisten vollständig (Plandaten einschließlich Chats, Baseline v0.4 Abschnitt 7), prüft es und hält es bis zum Beenden im Speicher. Dabei entsteht der Datei-Stempel (Abschnitt 2.12). Ein unlesbares Vorhaben bleibt bis zum Neustart unlesbar (REQ-072); es wird beim ersten Erkennen genau einmal protokolliert (Terminal und Fehlerprotokoll, `kind: "plan_unreadable"`). Jedes Auflisten liest `plans/` neu: neue Ordner mit `plan.json` werden geladen; Ordner ohne `plan.json` (abgebrochenes Anlegen) werden ignoriert. Ein geladenes Vorhaben, dessen Ordner verschwunden ist, bleibt gelistet; beim Öffnen wird die Abweichung erkannt (read-only).

**Zugriff auf ein geladenes Vorhaben und Fehler (v0.15, N-10).** Jeder Zugriff auf ein Vorhaben (Öffnen, Öffnen eines Knotens, Schritt 2 jeder schreibenden Aktion in 2.0) läuft über `PlanRegistry.getLoaded(planId)`. Die Methode liefert das geladene Vorhaben mit seinem `PlanRuntimeState` (`writable` oder `read_only`) und wirft sonst einen Fehler, den `toHttpError` abbildet:

| Lage | Verhalten von `getLoaded` | Antwort |
|---|---|---|
| geladen, `writable` oder `read_only` | liefert das Vorhaben; read-only prüft der Aufrufer (2.0 Schritt 2, 2.12) | – |
| geladen, `unreadable` | wirft `PlanUnreadableError` mit `{title, cause, location}` aus dem Laden | `409 plan_unreadable` |
| nicht geladen, aber Ordner `plans/<planId>/` mit `plan.json` vorhanden (neu seit dem letzten Auflisten) | lädt ihn mit derselben Ladeoperation wie das Auflisten nach (gleiche Prüfung, gleiche einmalige Meldung), danach wie oben | wie oben |
| unbekannt oder ungültige `planId` (keine ULID, kein Ordner mit `plan.json`) | wirft `PlanNotFoundError` | `404 plan_not_found` |

Ein Vorhaben, das beim Laden lesbar war, wird bis zum Beenden nicht mehr `unreadable`; eine spätere Änderung von außen macht es read-only (2.12, MSG-005). „Laden scheitert (Daten unlesbar geworden)“ beim Öffnen (UI-001, Aktion „Vorhaben öffnen“) tritt daher nur bei einem Ordner auf, der seit dem letzten Auflisten neu ist und beim Nachladen unlesbar ist, praktisch beim direkten Aufruf von `/plans/<planId>` (Lesezeichen, Neuladen der Seite). Die Oberfläche zeigt dann UI-011 über UI-001: Die Route `/plans/:planId` navigiert bei `409 plan_unreadable` nach `/` und übergibt `{planId, title, cause, location}` als Navigationszustand; `ProjectListScreen` lädt die Liste (die Zeile ist jetzt „Not readable“) und öffnet `UnreadableProjectDialog` mit diesen Angaben; nach „Close“ liegt der Fokus auf „Details“ dieser Zeile (UI-011, Aktion „Close“). Unlesbare Zeilen haben keinen Öffnen-Link (UI-001.disabled), aus der Liste heraus führt nur „Details“ zu UI-011.

**Zuordnung zu Aufgaben (v0.15, N-10).** T-02 liefert `PlanRegistry` mit `getLoaded` (einschließlich Nachladen), `DomainError`, `PlanNotFoundError`, `PlanUnreadableError`, deren Abbildung in `toHttpError`, `ModalDialog` (Grundform mit `headIcon`) und `UnreadableProjectDialog` (Eingabe `{title, cause, location}`, aufgerufen über „Details“). T-02 legt **keinen** Endpunkt `GET /api/plans/:planId` und keine Methode `PlanService.openPlan` an. T-04 liefert `GET /api/plans/:planId` mit allen Zweigen (`200`, `404`, `409`), `PlanService.openPlan`, die Route `/plans/:planId` und den Weg von `409 plan_unreadable` zu UI-011 über `ProjectListScreen`. Nachweise: AC-REQ-072-01 und -04 weist T-02 über die Liste nach (Zeile ohne Öffnen-Link, „Details“ → UI-011, Prüfsummen unverändert) und mit Unit- bzw. Integrationstests für `getLoaded` und `toHttpError`; den Öffnen-Versuch über `GET /api/plans/:planId` bzw. `/plans/<planId>` weist T-04 nach. AC-REQ-072-03 weist T-02 bis zum Laden nach (nach Auflösen und Neustart ist die Zeile lesbar, `getLoaded` liefert Baum, Aufträge, Ergebnisse und Chats vollständig); die Anzeige von Baum und Auftrag weist T-04 nach, die von Ergebnissen und Chats der Knoten-Task (Anzeige im Knotenbereich, 2.4/2.5).

**Lesbarkeitsprüfung** (`validatePlanTree`, genau eine Ursache je Vorhaben, erste zutreffende Regel in dieser Reihenfolge; `location` relativ zum Projektordner):

| Nr. | Regel | `cause` | `location` |
|---|---|---|---|
| 0 | (v0.13, N-06) Der Ordner `plans/<planId>/` oder ein Eintrag darin, den Ramifold liest oder beschreibt (`plan.json`, `nodes/`, `nodes/*.json`, `results/`, `results/<nodeId>/`, deren Dateien, `chats/`, Chat-Dateien), ist ein symbolischer Link (`lstat` bzw. `Dirent.isSymbolicLink()` beim Einlesen; Links werden nicht verfolgt). `PLAN.md` und `*.tmp-*` sind ausgenommen (nie gelesen; `rename` ersetzt einen Link, statt ihm zu folgen) | `damaged` | der Link |
| 1 | `plan.json` parsebar und `format` > 1 | `newer_version` | `.ramifold/plans/<planId>/plan.json` |
| 2 | Eine Plandatei enthält eine Zeile, die mit `<<<<<<< `, `>>>>>>> ` beginnt oder genau `=======` ist. Geprüft werden `plan.json`, alle `nodes/*.json`, `results/<nodeId>/*.json` vorhandener Knoten und Chat-Dateien (erste Zeile aller, ganz nur die der vorhandenen Knoten); Reihenfolge: `plan.json`, Knoten, Ergebnisse, Chats, je nach Dateiname sortiert | `git_conflict` | erste betroffene Datei |
| 3 | Datei nicht parsebar oder Schema verletzt (Abschnitt 3.1; dazu zählt (v0.19, N-17) ein Positionsschlüssel, den `fractional-indexing` nicht annimmt, z. B. `a`, `0`, `b0`, `a10`); Dateiname ≠ `id`; Titel leer oder > 200 Codepunkte; Chat-Kopfzeile nicht lesbar. Eine **letzte** Chat-Zeile ohne abschließenden Zeilenumbruch, die nicht parsebar ist, gilt als abgerissen und wird ignoriert (vor dem nächsten Anhängen entfernt, 2.14) | `damaged` | erste betroffene Datei |
| 4 | Knoten mit nicht vorhandenem Elternknoten, Zyklus, nicht genau ein Knoten mit `parentId: null`, Ergebnis-Version mit `nodeId` ≠ Ordnername | `inconsistent` | erste betroffene Knoten- bzw. Versionsdatei |

Kein Lesefehler (Owner-Hinweis 2): Ergebnis-Ordner und Chat-Dateien, deren Knoten nicht existiert; mehrere Chats für denselben Knoten (Abschnitt 2.14); `PLAN.md` (wird nie gelesen); Temp-Dateien `*.tmp-*`.

**Endpunkte.**

| Methode und Pfad | Körper | Erfolg | Fehler |
|---|---|---|---|
| `GET /api/plans` | – | `200 {plans: PlanListItem[]}` | `500 internal_error` |
| `POST /api/plans` | `{title: string, objective: string}` | `201 {planId, rootNodeId}` | `422` (title `required`/`max_length`), `500 save_failed` |
| `GET /api/plans/:planId` | – | `200 PlanViewDto` (mit Stempelprüfung beim Öffnen) | `404 plan_not_found`, `409 plan_unreadable` |

`PlanListItem = {planId, title: string | null, createdAt: string | null, readable: boolean, unreadable: {cause, location} | null}`. Sortierung: `createdAt` aufsteigend, dann `planId`; Einträge ohne `createdAt` am Ende. `title` ist der Titel des Wurzelknotens, soweit lesbar.

`PlanViewDto = {planId, title, createdAt, readOnly: ReadOnlyInfo | null, nodes: TreeNodeDto[]}` mit `TreeNodeDto = {id, parentId, depth, number, title, resultStatus: "open" | "concept" | "fixed", childCount, descendantCount, hasAiDraft}` in Baumreihenfolge (Vorordnung) und `ReadOnlyInfo = {cause: "external_change", detectedAt}`.

**Anlegen** (`POST /api/plans`): Titel trimmen, 1 bis 200 Codepunkte; Auftrag unverändert, beliebig lang. Reihenfolge der Dateien: Ordner `plans/<planId>/nodes/`, Wurzelknoten (`position: "a0"`), dann `plan.json` (Baseline Abschnitt 9). Anlegen ist von read-only-Zuständen anderer Vorhaben nicht betroffen (AC-REQ-074-06).

**Zustandsabbildung.**

| Zustand | Technisches Verhalten |
|---|---|
| UI-001.loading | bis `GET /api/plans` antwortet (nach `connected`) |
| UI-001.default | `plans.length > 0` |
| UI-001.empty | `plans.length === 0` |
| UI-001.error | `GET /api/plans` → `500` oder ungültige Antwort: `Banner` `error` (Symbol `error`, 2.16) mit „The projects could not be loaded. Restart Ramifold and try again.“ |
| UI-001.permission / UI-001.disabled | Eintrag mit `readable: false`: Titel als Text (`title` oder „(untitled)“), Marke „Not readable“, Button „Details“ → UI-011 aus `unreadable` |
| UI-001.server-down | Abschnitt 2.2 |
| UI-001 Banner MSG-001 | `connected.agent.status` ∈ `not_found`, `too_old` → Startvariante „nicht gefunden“ bzw. „zu alt“ |
| UI-001.validation | nicht anwendbar |
| UI-002.default / .validation | Felder in `inputStore`; Validierung beim Absenden mit `titleRule` (gleiche Regel wie Server); Server-`422` wird genauso angezeigt |
| UI-002.loading | Anfrage läuft, Felder gesperrt |
| UI-002.error | `500 save_failed` → MSG-002 mit Ursachentext im Dialog |
| UI-002 Erfolg | `201` → Navigation `/plans/<planId>`, Toast „Project created“ |
| UI-011.default | `409 plan_unreadable` beim Öffnen oder „Details“: Titel, `cause` → „Git conflict“ / „Damaged data“ / „Data from a newer Ramifold version“ / „Inconsistent data“, `location` |

**Sequenz – Öffnen eines Vorhabens (F-03, mit Stempelprüfung).** Die Prüfung ist ein lesender Auftrag in der `WriteQueue` des Vorhabens; sie läuft erst, wenn ein gerade laufender eigener Schreibvorgang einschließlich Nachführen des Stempels fertig ist (Abschnitt 2.12, FIND-024). Das Öffnen eines Knotens (`GET …/nodes/:nodeId`, `PlanService.openNode`) prüft genauso.

```mermaid
sequenceDiagram
  autonumber
  actor P as Planer
  participant W as web-ui
  participant API as plan-routes
  participant S as PlanService
  participant R as PlanRegistry
  participant Q as WriteQueue
  participant ST as PlanStamp

  P->>W: Titel in UI-001 anklicken
  W->>API: GET /api/plans/{planId}
  API->>S: openPlan(planId)
  S->>R: getLoaded(planId)
  alt nicht lesbar
    R-->>S: unreadable {cause, location}
    S-->>API: PlanUnreadableError
    API-->>W: 409 plan_unreadable
    W-->>P: UI-011
  else geladen
    S->>Q: Prüfauftrag einreihen (wartet auf laufenden Schreibauftrag)
    Q->>ST: Stempel vergleichen (nur lesend)
    alt von außen geändert
      ST-->>Q: abweichend
      Q-->>S: abweichend
      S->>R: read-only setzen
      S-->>API: geladener Stand, readOnly gesetzt
      API-->>W: 200 PlanViewDto mit readOnly
      W-->>P: UI-003.read-only (MSG-005)
    else unverändert
      Q-->>S: unverändert
      S-->>API: PlanViewDto
      API-->>W: 200 PlanViewDto
      W-->>P: UI-003, Wurzel ausgewählt, alles ausgeklappt
    end
  end
```

**Zustand des Vorhabens im Speicher.** Werte von `PlanRuntimeState` (nur Laufzeit): `unloaded`, `writable`, `read_only`, `unreadable`.

```mermaid
stateDiagram-v2
  [*] --> unloaded: Ordner mit plan.json gefunden
  unloaded --> writable: Laden beim Auflisten oder Öffnen<br/>[Prüfung bestanden]
  unloaded --> unreadable: Laden beim Auflisten oder Öffnen<br/>[Regel 0 bis 4 verletzt]
  writable --> read_only: Stempel abweichend<br/>[beim Öffnen oder vor dem Schreiben]
  read_only --> [*]: Ramifold beendet
  unreadable --> [*]: Ramifold beendet
  writable --> [*]: Ramifold beendet
```

**Prüfhinweise:** AC-REQ-005-01 bis -04, AC-REQ-006-01/-02, AC-REQ-072-01 bis -04 (Seed-Szenario `unreadable` mit je einem Fall je Ursache und einem verwaisten Chat, der **nicht** unlesbar macht), Prüfsummen unverändert. (v0.19, N-17) Unit-Tests: `file-schemas.test.ts` mit den gültigen und ungültigen Beispielen aus 3.1 (Zeile `position`); `plan-validator.test.ts` mit einem Kind mit `position: "a"` → `damaged`, `location` = dessen Knotendatei, Gegenprobe mit `a0` → lesbar.

### 2.4 F-04 Baum anzeigen und bearbeiten

**Komponenten:** `node-routes`, `PlanService`, `TreeEditService`, `TreeModel`, `positionKeys`, `AreaStore`; web-ui `WorkspaceScreen`, `PlanTree`, `NodeHeader`, `NodeFormDialog`, `DeleteNodeDialog`.

**Baumregeln (`TreeModel`, reine Funktionen).**
- Kinder eines Knotens sind nach `(position, id)` aufsteigend sortiert (Bytevergleich). Gleiche Positionsschlüssel entstehen nur durch parallele Arbeit auf zwei Rechnern; die `id` entscheidet dann eindeutig.
- `number`: Kinder der Wurzel `1`, `2`, …; Kind *k* eines Knotens mit Nummer *n* hat `n.k`. Wurzel: `null` (REQ-008).
- `depth`: Wurzel 0. `descendantCount`: Anzahl aller Nachkommen (für „+n“, REQ-009).
- `resultStatus`: `open` ohne Version, sonst Status der jüngsten Version nach `(createdAt, id)`.

**Endpunkte.**

| Methode und Pfad | Körper | Erfolg | Fehler |
|---|---|---|---|
| `POST /api/plans/:planId/nodes` | `{parentId, title, objective}` | `201 {nodeId, tree: TreeNodeDto[]}` | `404 node_not_found` (Elternknoten), `409 plan_read_only`, `422`, `500 save_failed` |
| `PATCH /api/plans/:planId/nodes/:nodeId` | genau eines von `{title}` oder `{objective}` | `200 {tree}` | `400` (beide oder keines), `404`, `409 plan_read_only`, `422`, `500` |
| `POST /api/plans/:planId/nodes/:nodeId/move` | `{direction: "up" \| "down"}` | `200 {tree, position}` (`position` 1-basiert unter dem Elternknoten) | `404`, `409 move_not_possible` (Wurzel, erstes/letztes Kind), `409 plan_read_only`, `500` |
| `GET /api/plans/:planId/nodes/:nodeId/deletion-impact` | – | `200 {nodeCount, chatCount, fixedPlanCount}` | `404` |
| `DELETE /api/plans/:planId/nodes/:nodeId` | `{}` | `200 {parentId, tree}` | `404`, `409 root_not_deletable`, `409 plan_read_only`, `500` |
| `GET /api/plans/:planId/nodes/:nodeId` | – | `200 NodeDetailDto` (Abschnitt 2.5), mit Stempelprüfung beim Öffnen | `404 node_not_found`, `409 plan_unreadable` |

Jede ändernde Antwort enthält den ganzen neuen Baum (`tree`), damit das Fenster Nummern ohne zweite Anfrage neu zeigt (REQ-008, REQ-053).

**Felder und Validierung.**

| Feld | Typ | Regel | Fehler |
|---|---|---|---|
| `title` | string | trimmen; 1 bis 200 Codepunkte; gespeichert getrimmt | `422 {field:"title", rule:"required" \| "max_length"}` |
| `objective` | string | beliebig lang (Körpergrenze 10 MiB), unverändert gespeichert, darf leer sein | – |
| `parentId` | ULID | muss im Vorhaben existieren | `404 node_not_found` |
| `direction` | `"up" \| "down"` | – | `400` |

**Verhalten.**
- *Anlegen* (REQ-011): `position = generateKeyBetween(letztesKind?.position ?? null, null)`; Datei `nodes/<nodeId>.json`. Leerer Chat (keine Datei), Status `open`.
- *Umbenennen, Auftrag ändern* (REQ-012, REQ-013): schreibt nur die Knotendatei (`updatedAt` neu). Unbekannte Felder in der Datei bleiben beim Neuschreiben erhalten (Vorwärtsverträglichkeit, Abschnitt 3.1). Keine Ergebnis-Version (AC-REQ-013-02).
- *Verschieben unter Geschwistern* (REQ-014): Tausch mit dem Nachbarn durch einen neuen Schlüssel nur für den bewegten Knoten: hoch `generateKeyBetween(sib[i-2]?.position ?? null, sib[i-1].position)`, runter `generateKeyBetween(sib[i+1].position, sib[i+2]?.position ?? null)`. Sind die beiden Nachbarschlüssel gleich (paralleles Anlegen), vergibt `TreeEditService` allen Geschwistern neue Schlüssel (`generateNKeysBetween`) und schreibt deren Dateien in der `WriteQueue`. Ein Wechsel des Elternknotens ist nicht möglich (kein Endpunkt, AC-REQ-014-02).
- *Gültige Schlüssel* (v0.19, N-17): Jeder Schlüssel eines geladenen Vorhabens hat das Format aus 3.1, sonst wäre das Vorhaben nach 2.3 Regel 3 nicht lesbar. Ramifold schreibt nur Schlüssel, die `positionKeys` erzeugt. Darum wirft `positionKeys` beim Anlegen, Verschieben und Übernehmen von Vorschlägen (2.9) nur bei gleichen Nachbarschlüsseln, und diesen Fall fängt das Verschieben durch die Neuvergabe ab. `TreeEditService` braucht keinen eigenen Fehlerweg für ungültige Schlüssel. Wirft `positionKeys` trotzdem, ist das ein Programmfehler (`500 internal_error`, 2.0).
- *Löschfolgen* (REQ-015): `nodeCount` = Knoten + alle Nachkommen; `chatCount` = Chats dieser Knoten mit mindestens einer Nachricht (Frage oder Antwort); `fixedPlanCount` = Knoten, deren aktuelles Ergebnis `fixed` ist.
- *Löschen*: (1) läuft eine KI-Anfrage für einen Knoten im Teilbaum, beendet `AiRequestCoordinator` sie mit `reason: "node_deleted"` ohne weiteres Schreiben (AC-REQ-015-05); (2) Dateien von den Blättern her: je Knoten alle Chat-Dateien mit dieser `nodeId`, Ordner `results/<nodeId>/`, dann `nodes/<nodeId>.json`; danach Ordner-`fsync`; (3) Laufzeitdaten des Teilbaums verwerfen: KI-Entwürfe, Vorschläge, Bearbeitungssperren, Einträge in `local/sessions.json`. Scheitert das Löschen mittendrin, bleibt ein gültiger Baum (Blätter zuerst) und `500 save_failed` wird gemeldet.
- *Wurzel*: kein Löschen (`409 root_not_deletable`); `web-ui` bietet „Delete“ und „Move up/down“ an der Wurzel nicht an.
- *Ein-/Ausklappen* (REQ-009): nur im Fenster (`planViewStore.expandedIds`, beim Öffnen alle ausgeklappt); kein Endpunkt, keine Datei.
- *Verlassen des Vorhabens* (v0.25 überarbeitet, FIND-041): Hängt `WorkspaceScreen` aus, setzt es `planViewStore` mit `close()` in den Zustand „kein Vorhaben“ (`planId`, `view`, `selectedNodeId` und `node` sind `null`, Klappzustand leer; wie beim Start des Fensters). Das geschieht bei jedem Weg aus dem Arbeitsbereich: „Projects“ in der Kopfzeile, Zurück im Browser, unbekannte Route, Weiterleitung nach `409 plan_unreadable` oder `404 plan_not_found` und Wechsel zu einem anderen Vorhaben (`key={planId}`). Sichtbar ändert sich nichts, denn `startLoading` setzt Auswahl und Klappzustand beim Öffnen ohnehin neu. Der Zustand ist die Grundlage von `planViewStore.showsNode` (2.10 „Ende im auslösenden Fenster“). Aufruf und Zeitpunkt stehen in 2.10.

**Zustandsabbildung.**

| Zustand | Technisches Verhalten |
|---|---|
| UI-003.loading | „Loading plan…“ bis `GET /api/plans/:planId`; „Loading node…“ bis `GET …/nodes/:nodeId` |
| UI-003.default | Baum aus `PlanViewDto.nodes`, Knoten aus `NodeDetailDto` |
| UI-003.empty | `NodeDetailDto.result === null` → „No result yet.“; `chat.entries` leer → „No messages yet.“; Wurzel ohne Kinder → Baum nur mit Wurzel |
| UI-003.error (Baum) | `500 save_failed` → MSG-002; `404 node_not_found` → MSG-004 und Baum neu laden |
| UI-003.disabled („Move up/down“ an den Enden) | aus der Position im `tree` berechnet |
| UI-003.success | Toasts „Node added“, „Saved“, „Node deleted“; Statusmeldung „Moved to position <position>“ |
| UI-003.validation | nicht anwendbar (Eingaben in Dialogen) |
| UI-006.default | Modus „Add child“ / „Rename“ / „Edit objective“, Felder in `inputStore` |
| UI-006.validation | `titleRule` im Client; Server-`422` gleich dargestellt; bei „Rename“ bleibt der alte Titel gespeichert (AC-REQ-012-02) |
| UI-006.loading | Anfrage läuft |
| UI-006.error | `500` → MSG-002, `404` → MSG-004, `409 plan_read_only` → MSG-005; Eingaben bleiben |
| UI-006.disabled | „Add child“/„Rename“ sind nie wegen einer Ergebnissperre deaktiviert (A-UX-05) |
| UI-006 read-only / server-down | Bestätigung deaktiviert, Banner im Dialog |
| UI-007.default | Zahlen aus `deletion-impact` (vor dem Öffnen des Dialogs geladen) |
| UI-007.loading | `DELETE` läuft |
| UI-007.error | `500` → MSG-002, `404` → MSG-004, `409 plan_read_only` → MSG-005 |
| UI-007 read-only / server-down | „Delete permanently“ deaktiviert |

**Sequenz – Knoten anlegen und Teilbaum mit laufender KI-Anfrage löschen (F-04).**

```mermaid
sequenceDiagram
  autonumber
  actor P as Planer
  participant W as web-ui
  participant API as node-routes
  participant S as PlanService
  participant T as TreeEditService
  participant C as AiRequestCoordinator
  participant A as AreaStore

  P->>W: Add node (UI-006)
  W->>API: POST /api/plans/{planId}/nodes {parentId, title, objective}
  API->>S: addNode()
  S->>T: addChild()
  alt Titel leer oder über 200 Zeichen
    T-->>S: ValidationError
    API-->>W: 422 validation_failed (UI-006.validation)
  else gültig
    T->>A: Schreibauftrag: Stempel prüfen, nodes/{id}.json atomar schreiben
    alt von außen geändert
      A-->>T: StampMismatch
      API-->>W: 409 plan_read_only (MSG-005)
    else Schreiben scheitert
      A-->>T: WriteError
      API-->>W: 500 save_failed (MSG-002)
    else geschrieben
      API-->>W: 201 {nodeId, tree}
    end
  end
  P->>W: Delete permanently (UI-007)
  W->>API: DELETE /api/plans/{planId}/nodes/{nodeId}
  API->>S: deleteNode()
  S->>T: deleteSubtree()
  T->>C: laufende Anfrage im Teilbaum beenden (node_deleted)
  T->>A: ein Schreibauftrag: Chats, Ergebnisse, Knotendateien von den Blättern her löschen
  API-->>W: 200 {parentId, tree}
```

**Prüfhinweise:** AC-REQ-007-01, AC-REQ-008-01/-02, AC-REQ-009-01 bis -03 (Datei-Vergleich nach Einklappen), AC-REQ-010-01/-02, AC-REQ-011-01/-02, AC-REQ-012-01/-02, AC-REQ-013-01/-02, AC-REQ-014-01 bis -03, AC-REQ-015-01 bis -05, AC-REQ-016-01; Unit-Tests für `TreeModel` und Positionsschlüssel (gleiche Schlüssel, Tausch am Rand; v0.19, N-17: jeder erzeugte Schlüssel besteht `positionKeySchema`, auch nach mehr als zehn Kindern).

### 2.5 F-05 Ergebnisse, Versionen, Rückfluss, Bearbeitungssperre

**Komponenten:** `result-routes`, `PlanService`, `ResultService`, `computeBackflow`, `EditLockRegistry`, `AiDraftStore`, `AreaStore`; web-ui `ResultSection`, `ResultEditor`, `inputStore`, `WorkspaceScreen` (Öffnungsregel), `SummarizeAction` (v0.25, 2.10).

**Knotendetail.** `GET /api/plans/:planId/nodes/:nodeId` liefert:

```ts
type NodeDetailDto = {
  node: { id: string; parentId: string | null; depth: number; number: string | null; title: string; objective: string };
  result: { versionId: string; status: "concept" | "fixed"; content: string; savedAt: string } | null;
  backflow: { nodeId: string; number: string; title: string }[];
  chat: ChatViewDto;                          // Abschnitt 2.7
  aiDraft: { draftId: string; content: string; createdAt: string } | null;
  suggestions: { suggestionId: string; title: string; objective: string }[] | null;
  resultLock: "free" | "mine" | "other_window" | "summary_running";
  aiRequest: AiRequestInfo | null;            // falls die laufende Anfrage diesen Knoten betrifft
  readOnly: ReadOnlyInfo | null;
};
```

**Endpunkte.**

| Methode und Pfad | Körper | Erfolg | Fehler |
|---|---|---|---|
| `POST /api/plans/:planId/nodes/:nodeId/result-lock` | `{}` | `200 {resultLock: "mine"}` | `409 result_locked {reason}`, `409 plan_read_only`, `404` |
| `GET /api/plans/:planId/nodes/:nodeId/result-lock` | – | `200 {resultLock}` („Check again“) | `404` |
| `DELETE /api/plans/:planId/nodes/:nodeId/result-lock` | `{discardAiDraftId: string \| null}` | `200 {}` | `409 plan_read_only` (nur wenn `discardAiDraftId` gesetzt), `404` |
| `POST /api/plans/:planId/nodes/:nodeId/results` | `{status: "concept" \| "fixed", content, basis: "saved" \| "ai_draft" \| "empty", aiDraftId: string \| null}` | `201 {result, backflow, tree}` | `422 {field:"content", rule:"required"}`, `409 result_locked`, `409 plan_read_only`, `404`, `500 save_failed` |

**Bearbeitungssperre (REQ-071, `EditLockRegistry`).**
- Eine Sperre je Ergebnis (Schlüssel `planId/nodeId`) mit `windowId`. „Edit result“ und „Review AI draft“ holen sie mit `POST …/result-lock`, bevor UI-004 öffnet.
- `resultLock` aus Sicht des fragenden Fensters: `summary_running`, wenn für den Knoten eine Zusammenfassung läuft (hat Vorrang); sonst `mine`, `other_window` oder `free`.
- Freigabe: erfolgreiches Speichern, `DELETE …/result-lock` (Verwerfen), Löschen des Knotens, und 2 s nach dem Ende des SSE-Stroms des Fensters (`RESULT_LOCK_RELEASE_DELAY_MS = 2000`; Baseline: ≤ 15 s). Ein Fenster kehrt nie zurück (kein Wiederverbinden); die Wartezeit fängt nur kurze Abfolgen beim Schließen ab.
- Titel und Auftrag sind nie gesperrt (A-UX-05).
- *Stand auf `main` (v0.25, Codeabgleich):* Die Fenstersperre gibt es noch nicht. `EditLockRegistry` kennt bisher nur `summaryRunning`, `POST …/result-lock` und `GET …/result-lock` fehlen, `DELETE …/result-lock` beendet nur eine Bearbeitung (Issue #136, offen). Alle Aussagen zu `mine` und `other_window` gelten ab #136.

**Speichern (REQ-042 bis REQ-045).** Inhalt trimmen nur zur Prüfung (nicht leer), gespeichert wird der Text unverändert. Sperre: `other_window` oder `summary_running` → `409 result_locked`; `free` oder `mine` → speichern. Neue Datei `results/<nodeId>/<versionId>.json` (Abschnitt 3.1); frühere Versionen bleiben unverändert. Danach: Sperre des Fensters frei; ist `basis = "ai_draft"` und `aiDraftId` gleich dem aktuellen KI-Entwurf, wird der KI-Entwurf entfernt (REQ-073 Regel 1). Bei `basis = "saved"` oder `"empty"` bleibt ein vorhandener KI-Entwurf bestehen.

**Rückfluss-Hinweis (REQ-046, `computeBackflow`).** Für Knoten *N* mit jüngster Version *v*: alle direkten Kinder *c* in Baumreihenfolge, die eine Version mit Status `fixed` und `createdAt` > `v.createdAt` haben. Ohne Version von *N* leer. Vergleich als ISO-Zeichenkette (UTC, gleiche Länge); gleiche Zeitpunkte zählen nicht als „danach“.

**Ergebnisbearbeitung im Fenster (`inputStore`, REQ-073).** Je `planId/nodeId` ein Eintrag `{text, basis, aiDraftId, originalText}`; `text` ist immer der aktuelle Text des Feldes. Er überlebt Knoten- und Listenwechsel, nicht das Neuladen. „Discard draft“ fragt nur, wenn `text !== originalText`, dann `DELETE …/result-lock {discardAiDraftId}`. Strg/Cmd+S löst „Save as concept“ aus (A-UX-12), außer im Zustand UI-004.disabled: dort hat es keine Wirkung (v0.25, 2.10). Die Vorschau rendert mit `MarkdownView`, verzögert um 250 ms.

**Begriffe (v0.25, Design v0.4.7, Cross-Check MAR-1902, D-1).**
- *Ergebnisbearbeitung besteht* heißt: Dieses Fenster hat für `planId/nodeId` einen Eintrag im `inputStore`. Das Fenster hält dann die Sperre (`mine`). Der Eintrag entsteht, wenn UI-004 öffnet („Edit result“, „Review AI draft“, Eingang eines KI-Entwurfs nach 2.10 „Ende“), und endet mit Speichern, „Discard draft“ oder dem Ende einer eigenen Zusammenfassung, während das Fenster den Knoten nicht zeigt (`planViewStore.showsNode` falsch, 2.10). Ein Eintrag heißt **nicht** „ungespeichert“; er kann leer oder unverändert sein.
- *Ungespeichert* ist, was eine neue Zusammenfassung ersetzen würde. Das ist genau dann der Fall, wenn mindestens eine Bedingung gilt: (a) `aiDraft !== null`: Der Knoten hat in der Instanz einen KI-Entwurf, auch wenn der Editor den gespeicherten Text zeigt (D-1, REQ-073 Regel 2); (b) `edit.basis === "ai_draft"`; (c) `edit.text.trim() !== ""` und `edit.text !== edit.originalText`.
- *Leer* heißt `text.trim() === ""`; *unverändert* heißt `text === originalText`, derselbe Vergleich wie bei „Discard draft“. Ein leeres Feld macht eine Ergebnisbearbeitung nicht ungespeichert (Bedingung (c) gilt nicht), auch nach Löschen eines gespeicherten Texts: Das gespeicherte Ergebnis bleibt gespeichert, und im Feld geht nichts verloren. Ein KI-Entwurf des Knotens (a) oder ein Eintrag aus einem KI-Entwurf (b) zählt trotzdem (Design v0.4.7 UI-010 und FLOW-005: „bei leerem Feld … startet die Anfrage direkt“; Auslegung AL-09 in 8.5, v0.25 überarbeitet, H-16).
- Einzige Stelle der Regel ist die reine Funktion `needsReplaceConfirmation(aiDraft, edit)` in `inputStore` (4.3). Sie liefert `true`, wenn etwas ungespeichert ist. UI-003 ruft sie mit `edit = null` auf; dann zählt nur (a).
- *Beispiele* (2.2 mit gespeichertem Konzept „Hybrid-Suche“, ohne KI-Entwurf): „Edit result“ ohne Änderung → `false`; ein Wort ergänzt → `true`; ganzer Text gelöscht → `false`; mit KI-Entwurf in der Instanz in allen drei Fällen `true`. Knoten ohne Ergebnis, `basis: "empty"`: leeres Feld → `false`, „Erste Idee“ eingegeben → `true`.

**Öffnungsregel (v0.25, Design v0.4.7 UI-004 „Erneut öffnen“, UI-003 Zeile „Knoten mit Ergebnisbearbeitung öffnen“).** `WorkspaceScreen` zeigt für den gewählten Knoten UI-004 (`ResultEditor` mit dem Eintrag), wenn dieses Fenster für ihn einen Eintrag hat, sonst UI-003. Das gilt für jedes Öffnen: Klick oder Enter in der Baumzeile, Rückkehr aus der Vorhabenliste. Läuft gerade eine Zusammenfassung dieses Knotens, öffnet UI-004 im Zustand `disabled` (2.10). Ohne Eintrag, aber mit KI-Entwurf zeigt UI-003 den Hinweis (Zeile unten); Bearbeitung in einem anderen Fenster: UI-003.permission. UI-004 hängt Knotenaktionen, Auftrag, Abschnitt „Result“ und Chat nicht ein (A-UX-03). Solange der Eintrag besteht, sind für diesen Knoten deshalb Rename, Edit objective, Add child, Move up/Move down, Delete, Suggest sub-items, Show context, Send und der Chat nicht erreichbar; der Baum und die Aktionen anderer Knoten bleiben bedienbar. Das ist reine Folge der Anzeige; der Server ändert nichts, und andere Fenster sind nicht betroffen (REQ-071). Der Code auf `main` zeigt UI-004 schon so (#131).

**Zustandsabbildung.**

| Zustand | Technisches Verhalten |
|---|---|
| UI-003 Result | `result` mit `StatusBadge`; leer → „No result yet.“ |
| UI-003 Rückfluss-Banner | `backflow.length` 1 → „Child <Nr> <Titel> was fixed…“, > 1 → „Children …“ |
| UI-003 Marke „Draft“ (Baum) | `TreeNodeDto.hasAiDraft` oder Eintrag im `inputStore` dieses Fensters |
| UI-003 Hinweis „There is an unsaved AI draft…“ | `aiDraft !== null` und `resultLock === "free"`; „Review AI draft“ holt die Sperre und öffnet UI-004 mit `basis: "ai_draft"` |
| UI-003.permission | `resultLock === "other_window"`: MSG-011, „Edit result“/„Summarize with AI“ `aria-disabled`; ein KI-Entwurf wird nur lesend gezeigt (AC-REQ-071-08); „Check again“ → `GET …/result-lock` |
| UI-003 oder UI-004 (Wahl beim Öffnen, v0.25) | Öffnungsregel oben: Eintrag im `inputStore` dieses Fensters → UI-004, sonst UI-003 |
| UI-003 während einer Zusammenfassung des Knotens (v0.25 präzisiert, v0.27 Laufanzeige) | In jedem Fenster sind „Edit result“ und „Summarize with AI“ `aria-disabled`, und die Laufanzeige steht unter dem Kopf des Abschnitts (Design UI-003 Zeile „Summarize with AI“: „Ergebnis des Knotens in allen Fenstern nur lesbar“; so auf `main`). Seit v0.27 ist sie im auslösenden Fenster das Banner mit „Stop“ (`UI-003.summarizing`), in anderen Fenstern die Kurzform ohne „Stop“, bei server-down keine (2.10 „UI-003 während der Anfrage“). Antwortet `POST …/result-lock` trotzdem `409 result_locked {reason: "summary_running"}`, legt das Fenster keinen Eintrag an, und UI-003 bleibt. UI-004.disabled gibt es nur mit Eintrag (Öffnungsregel); bis v0.24 nannte die Sequenz F-05 für diesen Fall UI-004.disabled |
| UI-004.default | Sperre `mine`, Editor aus `inputStore`. Fußleiste in dieser Tab-Reihenfolge: „Discard draft“, „Summarize with AI“ (`SummarizeAction`, Symbol `summarize`, Text sichtbar; v0.25, 2.10), „Save as concept“, „Save as fixed plan“; dazu der Text „Unsaved draft“ ohne Symbol |
| UI-004.empty | `basis: "empty"` (Start bei „No result yet“); „Summarize with AI“ startet bei leerem Feld ohne UI-010 (2.10) |
| UI-004.loading | `POST …/results` läuft |
| UI-004.validation | Inhalt leer nach Trimmen (Client) bzw. `422` |
| UI-004.error | `500 save_failed` bzw. `500 internal_error` → MSG-002; `404` → MSG-004; `409 plan_read_only` → MSG-005; aus „Summarize with AI“ zusätzlich MSG-001, MSG-003 und MSG-016 (2.10, v0.25); Text bleibt |
| UI-004.disabled | Eine Zusammenfassung dieses Knotens läuft (`windowStore.summaryRunningIn`, v0.25): Feld nur lesbar, alle Aktionen `aria-disabled`, Laufanzeige-Banner mit „Stop“, Strg/Cmd+S ohne Wirkung; Einzelheiten, Ende und Fokus in 2.10 |
| UI-004.read-only | `readOnly` gesetzt: Editor nur lesbar, Speichern/Verwerfen deaktiviert |
| UI-004.server-down | Abschnitt 2.2 |
| UI-004.permission | UI-004 öffnet nicht; `POST …/result-lock` → `409 other_window` → UI-003.permission |
| UI-004.success | `201` → Editor schließt, Eintrag im `inputStore` entfernt, Toast „Saved as concept“ / „Saved as fixed plan“ |

**Sequenz – Ergebnis bearbeiten und speichern (F-05).**

```mermaid
sequenceDiagram
  autonumber
  actor P as Planer
  participant W as web-ui
  participant API as result-routes
  participant S as PlanService
  participant R as ResultService
  participant L as EditLockRegistry
  participant A as AreaStore

  P->>W: Edit result
  W->>API: POST /api/plans/{planId}/nodes/{nodeId}/result-lock
  API->>S: acquireResultLock()
  S->>L: acquire(node, windowId)
  alt in anderem Fenster gesperrt oder Zusammenfassung läuft
    API-->>W: 409 result_locked {reason}
    W-->>P: UI-003.permission (MSG-011) bzw. UI-003 mit nur lesbarem Ergebnis, kein Eintrag
  else frei
    API-->>W: 200 {resultLock: mine}
    W-->>P: UI-004.default
    P->>W: Save as fixed plan
    W->>API: POST /api/plans/{planId}/nodes/{nodeId}/results {status, content, basis, aiDraftId}
    API->>S: saveResult()
    S->>R: saveResult()
    alt Inhalt leer
      API-->>W: 422 validation_failed (UI-004.validation)
    else Knoten gelöscht
      API-->>W: 404 node_not_found (MSG-004)
    else
      R->>A: Stempel prüfen, Version atomar schreiben
      alt von außen geändert
        API-->>W: 409 plan_read_only (MSG-005)
      else Schreiben scheitert
        API-->>W: 500 save_failed (MSG-002)
      else gespeichert
        R->>L: release(node, windowId)
        API-->>W: 201 {result, backflow, tree}
        W-->>P: UI-004.success
      end
    end
  end
```

**Ergebnisstatus eines Knotens** (abgeleitet aus der jüngsten Version; Werte `open`, `concept`, `fixed`).

```mermaid
stateDiagram-v2
  [*] --> open: Knoten angelegt oder Vorschlag übernommen
  open --> concept: POST results status concept
  open --> fixed: POST results status fixed
  concept --> concept: POST results status concept
  concept --> fixed: POST results status fixed
  fixed --> fixed: POST results status fixed
  fixed --> concept: POST results status concept
  open --> [*]: DELETE Knoten
  concept --> [*]: DELETE Knoten
  fixed --> [*]: DELETE Knoten
```

**Bearbeitungssperre eines Ergebnisses** (Werte `free`, `held`, `releasing`; die Sicht `summary_running` ist ein eigenes Kennzeichen der laufenden Anfrage, Abschnitt 2.10).

```mermaid
stateDiagram-v2
  [*] --> free
  free --> held: POST result-lock<br/>[keine Zusammenfassung läuft]
  held --> free: POST results erfolgreich oder DELETE result-lock
  held --> free: Knoten gelöscht
  held --> releasing: SSE-Strom des Fensters endet
  releasing --> free: 2 s vergangen
```

**Prüfhinweise:** AC-REQ-003-01 bis -03 (Bereich schreibgeschützt), AC-REQ-042-01/-02, AC-REQ-043-01, AC-REQ-044-01/-02, AC-REQ-045-01 (drei Versionsdateien), AC-REQ-046-01 bis -05 (Zeitpunkte mit `Clock`-Stub), AC-REQ-071-03 und -05 bis -08 (zwei Browser-Kontexte), AC-REQ-073-01/-02/-05; seit v0.25 AC-REQ-073-02 auch mit dem Öffnen in UI-004 (Knoten mit Eintrag öffnet den Editor mit unverändertem Text, F-SUM-07 in 6) und Unit-Test `needsReplaceConfirmation` mit allen Beispielen aus „Begriffe“.

### 2.6 F-06 KI-Anfragen: gemeinsamer Ablauf und Claude Code

**Komponenten:** `AiRequestCoordinator` (Teil von `plan-service`), `agent-gateway` (`AgentGateway`, `resolveAgentCommand`, `ClaudeCodeAdapter`, `buildClaudeArgs`, `StreamJsonParser`, `classifyAgentFailure`, `checkClaudeVersion`, `READ_ONLY_PLANNING`), `AreaStore` mit `LocalStateFiles` (Dateien eines Laufs in `local/tmp/`, Sitzungen), `WindowHub`, `ErrorReporter`.

**Ein Platz je Instanz (REQ-069).** `AiRequestCoordinator` hält höchstens eine `AiRequest = {requestId, kind, planId, nodeId, windowId, aiMessageId, startedAt}`. Gemeinsame Vorbedingungen jeder KI-Anfrage, in dieser Reihenfolge:

1. Vorhaben lesbar und nicht read-only (`404`, `409 plan_unreadable`, `409 plan_read_only`); Knoten existiert (`404 node_not_found`).
2. Art-spezifische Prüfung (Chat: Text nicht leer; erneut senden: Abschnitt 2.7; Zusammenfassung: Abschnitt 2.10).
3. Platz frei, sonst `409 ai_request_running` mit Knoten, Nummer, Titel der laufenden Anfrage. **Der Platz wird hier synchron belegt** und bei jedem späteren Abbruch der Vorbedingungen wieder frei. Hat das geordnete Beenden schon begonnen, wird kein Platz belegt, und die Anfrage endet ohne Antwort (v0.20, N-18, Absatz „Beenden während einer KI-Anfrage“ unten); diese Prüfung kommt vor der Prüfung auf einen belegten Platz.
4. Datenabfluss-Hinweis bestätigt, sonst `409 consent_required` (Abschnitt 2.11).
5. Befund zu Claude Code: Ist der letzte Befund nicht `ok`, prüft `AgentGateway` erneut (`checkClaudeVersion`); bleibt er `not_found` oder `too_old` → `409 agent_unavailable {cause: "agent_not_found" | "agent_too_old"}`, protokolliert (eine Zeile, ein Eintrag, `kind: "ai_request_failed"`), nichts gespeichert.
6. Art-spezifisches Speichern vor dem Lauf (nur Chat: Frage anhängen).
7. Chat und Sitzungseintrag (mit `knownThroughMessageId`) lesen, Kontext bilden und Sitzung planen (Abschnitt 2.8), Dateien des Laufs schreiben (Temp-Dateien, Absatz „Dateien eines Laufs“), Lauf starten, `202` antworten, `ai_request_started` an alle Fenster. Schritt 7 läuft bei belegtem Platz (Schritt 3) und beim Chat nach dem Anhängen der Frage (Schritt 6). Weil nur Chat-Läufe den Sitzungseintrag schreiben und das vor dem Freigeben des Platzes tun (2.7), liest Schritt 7 immer den Stand nach dem letzten Chat-Lauf (H-10).

Zeitbudget REQ-054: Schritt 1 bis 7 ohne Agent-Prüfung ≤ 2 s (erwartet < 100 ms); die Laufanzeige setzt das auslösende Fenster sofort mit der `202`-Antwort.

**Dateien eines Laufs (v0.14, N-07; CR-174-01, CR-174-05).** Ein Adapter kann für einen Lauf Dateien brauchen, bei Claude Code die Einstellungsdatei und die Kontextdatei. **Name und Inhalt bestimmt nur der Adapter; schreiben und löschen darf sie nur `LocalStateFiles`** (einzige Schreibstelle in `local/`, mit Link-Prüfung nach N-06). `AiRequestCoordinator` reicht sie als Daten weiter, ohne ihren Inhalt zu kennen; die Fachlogik kennt so weder Claude-Einstellungen noch Argumente (ADR-003). Ablauf in Schritt 7, nach dem Planen der Sitzung, in dieser Reihenfolge:

1. `AgentGateway.runFiles(spec)` ruft `AgentPort.runFiles(READ_ONLY_PLANNING, spec)` auf. Die Methode ist rein (keine Ein- und Ausgabe, kein Prozess) und liefert `AgentRunFile[]` mit `AgentRunFile = {name: string, content: string}`. `name` ist ein Dateiname ohne Pfad, immer `<requestId>.<Endung>`. `ClaudeCodeAdapter` liefert aus `buildClaudeArgs` genau zwei Dateien: `<requestId>.settings.json` mit dem Einstellungsinhalt (unten) und `<requestId>.context.md` mit dem Kontexttext (2.8). Die Richtlinie wählt wie beim Start nur `AgentGateway`.
2. `AreaStore.writeRunFiles(requestId, files)` → `LocalStateFiles.writeRunFiles`: prüft `requestId` (ULID, `^[0-9A-HJKMNP-TV-Z]{26}$`) und jeden Namen (`<requestId>.` gefolgt von `^[a-z0-9]+(\.[a-z0-9]+)*$`, also ohne `/`, `\` und `..`); prüft mit `symlinkGuard.findSymlink` `local/` und `local/tmp/` (N-06, Link → Schreibfehler mit `errno` `ELOOP`); schreibt jede Datei mit `writeFileAtomic` nach `local/tmp/<name>`. Der Schritt ist gelungen, wenn alle Dateien gespeichert sind (nach `fsync`).
3. **Prüfstelle Beenden (v0.20, N-18):** Unmittelbar vor `AgentGateway.run` prüft der Koordinator synchron, ob das geordnete Beenden begonnen hat, ohne `await` zwischen Prüfung und `run`. Wenn ja, startet kein Prozess (Ausgang im Absatz „Beenden während einer KI-Anfrage“ unten).
4. `AgentGateway.run(spec)` → `AgentPort.start(READ_ONLY_PLANNING, spec)`: Der Adapter setzt voraus, dass die Dateien da sind, und schreibt selbst nichts. Die Pfade in den Argumenten bildet er aus `areaPaths(projectFolder).localTmp` und denselben Namen (eine Quelle `areaPaths` für beide Seiten).
5. `202` antworten, `ai_request_started` an alle Fenster.

So steht vor der `202`-Antwort fest, dass die Dateien gespeichert sind und der Prozess gestartet wurde; ein danach scheiternder Prozessstart ist ein Ausgang des Laufs (`agent_not_found`, Regel 4).

*Fehlerweg beim Schreiben* (z. B. `ENOSPC`, `EACCES`, `EROFS`, Link): kein Prozessstart. `LocalStateFiles.deleteRunFiles(requestId)` löscht schon geschriebene Dateien (ein Fehler dabei wird ignoriert; Reste löscht der nächste Start mit `clearTempDir`). Der Platz wird frei, die Antwort ist `500 save_failed {cause}` nach der Zuordnung der Schreibfehler (2.0), in der Oberfläche MSG-002 mit dem Ursachentext. Protokolliert wird ein Eintrag `save_failed` mit `cause`, `planId`, `nodeId`, `nodeNumber` und `detail` (der `errno`-Code ohne Präfix, z. B. `ENOSPC`, wie in 2.14; v0.20, N-19). Ein Fehler ohne `errno`-Code (2.0, v0.24, N-24) ist kein Schreibfehler: Die Dateien werden ebenso gelöscht und der Platz wird frei, die Antwort ist `500 internal_error`, gemeldet nach 2.14 „Wer `internal_error` meldet“ (N-25). Es gibt weder `ai_request_started` noch `ai_request_finished`, wie bei den Ablehnungen in Schritt 3 bis 5. Vorschläge, Zusammenfassung und erneutes Senden haben vor Schritt 7 nichts gespeichert. Beim **Senden einer neuen Chat-Frage** hat Schritt 6 die Frage schon angehängt. Der Chat zeigt danach die Frage mit dem abgeleiteten Eintrag „incomplete“ (2.7, Regel b) und „Send again“. Das ist derselbe Zustand wie nach jedem anderen Fehler in Schritt 7 und braucht keinen neuen Text, Zustand oder Code; die genaue Ursache nennt MSG-002 (TS-R-15).

*Ende jeder Anfrage:* `AiRequestCoordinator` löscht die Dateien mit `AreaStore.deleteRunFiles(requestId)` → `LocalStateFiles.deleteRunFiles` (alle `local/tmp/<requestId>.*`, nur gewöhnliche Dateien direkt in `local/tmp/`, eine fehlende Datei ist kein Fehler; ein Fehler beim Löschen wird ignoriert, `clearTempDir` räumt beim nächsten Start auf).

**Vertrag von `AgentPort` (v0.14, N-08; CR-174-02).** Neben `kind`, `capabilities` und `checkAvailability` (Befund, verwirft nie) gilt:

| Teil | Festlegung |
|---|---|
| `runFiles(policy, spec): AgentRunFile[]` | rein, wie oben; ein Adapter ohne Dateien liefert `[]` |
| `start(policy, spec): AgentRunHandle` | startet den Prozess synchron und liefert sofort das Handle; schreibt keine Dateien |
| Vertragsverletzungen | `runFiles` und `start` werfen **nur** bei Fehlern des Aufrufers, synchron und vor jeder Nebenwirkung: `requestId` keine ULID, `sessionId` verletzt `^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$`, `mode: "fork"` bei `canForkSession: false` (diese Prüfung macht `AgentGateway` in `runFiles` und `run`, die beiden ersten macht `buildClaudeArgs` vor allem anderen). Bei korrektem Koordinator kommen sie nicht vor; tritt doch eine auf, löscht der Koordinator die Dateien des Laufs, gibt den Platz frei und gibt den Fehler unverändert weiter; die Antwort ist `500 internal_error`, die Meldung `internal_error` schreibt genau einmal der Fehlerbehandler von `createHttpApp` (2.14, v0.24, N-25) |
| `AgentRunHandle.done` | wird **nie verworfen**. Jeder Ausgang ist ein `AgentRunResult`: `complete`, `aborted` (`aborted_by_planner`) oder `failed` mit Ursache. Gescheiterter Prozessstart → `failed` `agent_not_found` (Regel 4). Eine unerwartete Ausnahme im Adapter nach dem Start (z. B. beim Lesen der Ausgabe) beendet den Prozess wie ein Abbruch (SIGTERM, nach 3 s SIGKILL) und ergibt `failed` `unknown` |
| `failed` | trägt zusätzlich `exitCode: number \| null` und `signal: string \| null`, damit der Koordinator `detail` des Eintrags `ai_request_failed` (`exit=<code>`, `signal=<sig>`, 2.14) bilden kann, ohne den Prozess zu kennen |
| `abort(reason)` | `planner` oder `instance_stopped`; ohne Wirkung nach dem Ende des Laufs |
| Inaktivitätsgrenze | Pflicht jedes Adapters: ohne Ausgabe des Agenten länger als die Grenze endet der Lauf mit `failed` `timeout` (unten, N-09) |

**Abbrechen (REQ-021).** `POST /api/ai-requests/:requestId/abort` mit `{}` → `200 {}`; `404 ai_request_not_found`, wenn die Anfrage nicht mehr läuft. Der Prozess erhält `SIGTERM`, nach 3 s `SIGKILL`.

**Ende jeder Anfrage.** Art-spezifisches Speichern (beim Chat Antwort abschließen und Sitzungseintrag nach 2.7), dann Platz freigeben, Temp-Dateien `local/tmp/<requestId>.*` löschen (`deleteRunFiles`, oben), `ai_request_finished` an alle Fenster, Fehler protokollieren (alle Ursachen außer `aborted_by_planner`, `external_change` und Knotenlöschung). Wirft das art-spezifische Speichern einen Fehler, läuft das Ende trotzdem vollständig ab: `AiRequestCoordinator` meldet `internal_error` und leitet den Ausgang ab (2.14 „Fehler beim Speichern am Ende einer KI-Anfrage“, v0.26, N-26). Kann der Rückfall-Lauf nach `session_unknown` nicht starten, meldet ebenfalls `AiRequestCoordinator` (2.14 „Wer `internal_error` meldet“, N-27).

**Beenden während einer KI-Anfrage (v0.20, N-18; CR-208-02).** `AiRequestCoordinator.stopForShutdown()` ist der erste Schritt des geordneten Beendens (2.1). Es setzt zuerst synchron, vor jedem `await`, den Zustand „Beenden begonnen“ (`stopping`). Dieser Zustand wird nie zurückgesetzt. Der Ausgang hängt davon ab, in welcher Phase das Beenden die Anfrage erfasst:

| Phase beim Beginn des Beendens | Ausgang der Anfrage | `stopForShutdown()` |
|---|---|---|
| Anfrage hat den Platz noch nicht belegt (Schritt 1 bis 3) oder kommt erst danach an | Erreicht die Anfrage Schritt 3, belegt sie keinen Platz. Sie speichert nichts, protokolliert nichts und erhält keine Antwort (unten). Das gilt auch, wenn gerade eine andere Anfrage den Platz hält, also kein `409 ai_request_running` | wartet nicht auf sie; ohne belegten Platz kehrt es sofort zurück |
| Platz belegt, Schritt 4 bis 7, Prozess noch nicht gestartet | Der Startversuch läuft unverändert bis zur Prüfstelle Beenden vor `AgentGateway.run` weiter (Absatz „Dateien eines Laufs“). Endet er vorher mit einem eigenen Ausgang, bleibt dieser unverändert und wird beantwortet: Ablehnung in Schritt 4 oder 5, `save_failed` in Schritt 6 oder 7, `internal_error`. An der Prüfstelle gilt: kein Prozessstart, `deleteRunFiles(requestId)` (ein Fehler wird ignoriert), Platz frei, genau ein Eintrag `ai_request_failed` mit `cause: "instance_stopped"`, `planId`, `nodeId`, `nodeNumber` und `requestKind`, ohne `detail` (es gab keinen Prozess). Es gibt weder `ai_request_started` noch `ai_request_finished`. Kein Haken der Art wird aufgerufen, auch nicht `finish`, wie beim Fehlerweg beim Schreiben. Die Anfrage erhält keine Antwort (unten) | wartet, bis der Startversuch geendet hat, an der Prüfstelle oder mit seinem eigenen Ausgang |
| Lauf gestartet (Prüfstelle vor dem Beginn passiert) | unverändert: `abort("instance_stopped")`, dann „Ende jeder Anfrage“ (oben) mit Ursache `instance_stopped` und dem Speichern der Art (Chat: 2.7, Zeile „Ramifold geordnet beendet“), `ai_request_finished`, Eintrag `ai_request_failed` mit `cause: "instance_stopped"` und `detail` nach 2.14, wenn Exit-Code oder Signal bekannt sind | wartet auf das Ende der Anfrage |

- *Keine Antwort:* `start()` gibt dann ein Promise zurück, das weder erfüllt noch verworfen wird. Die Route sendet also weder `202` noch einen Fehlercode. Die Verbindung endet, wenn `ShutdownController` danach den HTTP-Server schließt (`closeAllConnections`). Das Fenster erhält einen Netzwerkfehler und wechselt in den Zustand server-down, wie beim Ende des SSE-Stroms (2.0 „Netzwerkfehler“, 2.2). Es gibt keinen neuen Fehlercode, Text oder Zustand. Ein Promise, das nie endet, ist hier gewollt, weil der Prozess spätestens nach 5 s endet.
- *Chat:* Nach dem Ausgang an der Prüfstelle steht die in Schritt 6 angehängte Frage ohne Antwort im Chat. Sie zeigt den abgeleiteten Eintrag (b) „incomplete“ mit `instance_stopped` und „Send again“ (2.7). Hier trifft die Ursache zu, anders als in TS-R-15. Der Sitzungseintrag bleibt unverändert, weil es keinen Lauf gab. So erfüllt der Ausgang REQ-028: Die gesendete Nachricht bleibt im Chat, und der Planer kann sie erneut senden. Vorschläge, Zusammenfassung und erneutes Senden haben vor Schritt 7 nichts gespeichert, Baum und Ergebnis bleiben unverändert.
- *Warum der Startversuch weiterläuft:* Die Schritte 4 bis 7 lassen sich nicht sauber unterbrechen und dauern erwartet weniger als 100 ms (REQ-054). Bei einer neuen Chat-Frage soll Schritt 6 die Frage noch speichern, damit sie nach dem Neustart mit „Send again“ im Chat steht. Weil `stopForShutdown` auf den Startversuch wartet, liegen alle seine Schreibvorgänge vor dem Schließen des HTTP-Servers und vor dem Löschen der Sperrdatei. Die Prüfung in Schritt 3 verhindert, dass nach Beginn des Beendens eine neue Anfrage etwas speichert.
- *Zeitgrenze:* Die Grenze von 5 s im `ShutdownController` bleibt. Nur wenn in Schritt 5 gerade eine erneute Versionsprüfung läuft (Timeout 5 s, nur bei negativem Befund), kann sie erreicht werden, bevor der Startversuch endet. Dann endet der Prozess mit Exit-Code 0 ohne die folgenden Schritte, und die Sperrdatei bleibt stehen. Der nächste Start behandelt sie als verwaist (2.1, Schritt 4 (c)), und `clearTempDir` löscht Reste in `local/tmp/`. Auch dann entsteht kein Prozess von Claude Code, weil die Prüfstelle synchron vor `run` liegt.
- *Umsetzung:* Der Platz merkt sich den Startversuch der Schritte 4 bis 7 als Promise, das sich erfüllt, sobald der Versuch geendet hat, gleich wie. `stopForShutdown()` setzt `stopping`, wartet auf dieses Promise und danach, falls ein Lauf läuft, wie bisher auf dessen Ende. Alles liegt in `AiRequestCoordinator`; `ShutdownController`, die Dienste der Arten und die Routen bleiben unverändert.

**Aufruf von Claude Code.**
- *Befehl* (`resolveAgentCommand`): `RAMIFOLD_CLAUDE_CMD` gesetzt und nicht leer → an Leerzeichen getrennte Argumentliste (doppelte Anführungszeichen fassen zusammen, keine Shell); sonst `RAMIFOLD_AGENT=fake` → `[process.execPath, <Paketordner>/tools/fake-claude/fake-claude.mjs]`; sonst `["claude"]` über den `PATH` vom Start. `simulated = true` in den ersten beiden Fällen (TERM-012, `connected.simulated`, Marke „Simulated AI“).
- *Versionsprüfung* (`checkClaudeVersion`): `<Befehl> --version`, Timeout 5 s. `ENOENT`, `EACCES`, Timeout oder Exit-Code ≠ 0 → `not_found`; Version aus `/(\d+)\.(\d+)\.(\d+)/` < 2.1.248 oder nicht lesbar → `too_old`; sonst `ok`. Beim Start einmal (parallel), danach nur vor einer KI-Anfrage, solange der Befund negativ ist. Scheitert bei Befund `ok` der Prozessstart (`ENOENT`, `EACCES`), wird der Befund `not_found`.
- *Argumente eines Laufs* (`buildClaudeArgs(READ_ONLY_PLANNING, run)`), Arbeitsverzeichnis = kanonischer Projektordner, Umgebung unverändert vom Ramifold-Prozess:

  ```text
  -p
  --output-format stream-json --verbose --include-partial-messages
  --restricted
  --tools Read,Glob,Grep,WebSearch,WebFetch
  --allowedTools Read,Glob,Grep,WebSearch,WebFetch
  --permission-mode dontAsk
  --strict-mcp-config
  --disable-slash-commands
  --settings <Projektordner>/.ramifold/local/tmp/<requestId>.settings.json
  --append-system-prompt-file <Projektordner>/.ramifold/local/tmp/<requestId>.context.md
  [--resume <sessionId>]          nur bei session.mode "resume" oder "fork"
  [--fork-session]                nur bei session.mode "fork"
  ```

  Inhalt der Einstellungsdatei: `{"permissions":{"allow":["Read","Glob","Grep","WebSearch","WebFetch"],"deny":["Read(./.ramifold/**)","Edit","Write","Bash","NotebookEdit"],"blockReadsOutsideWorkingDirectories":true}}`. Die Kontextdatei enthält den Text aus Abschnitt 2.8. Über `stdin` geht die Nachricht des Planers (Chat) bzw. der Auftrag (Vorschläge, Zusammenfassung) als UTF-8, danach wird `stdin` geschlossen. **Auftrag und Ausgabeformat von Vorschlägen und Zusammenfassung stehen nur in dieser Nachricht, nie in der Kontextdatei**; so bleibt der Systemtext einer Abzweigung gleich dem des Chats (Voraussetzung für einen Cache-Treffer, 2.8).
- *Sitzungsangabe im Lauf* (`AgentRunSpec.session`, v0.9): `{mode: "new"}` | `{mode: "resume", sessionId}` | `{mode: "fork", sessionId}`. `buildClaudeArgs` hängt nur bei `resume` `--resume <sessionId>` und nur bei `fork` `--resume <sessionId> --fork-session` an. **Alle übrigen Argumente, die Einstellungsdatei und das Arbeitsverzeichnis hängen nicht von der Sitzungsangabe ab:** Sie entstehen in jedem Modus aus derselben festen Richtlinie `READ_ONLY_PLANNING`; es gibt keinen Parameter, mit dem ein Aufrufer sie für eine Abzweigung ändern könnte. Eine Abzweigung übernimmt von Claude Code nur den Gesprächsverlauf; Werkzeuge, Rechte, Verzeichnisse, Einstellungen und MCP-Konfiguration kommen bei jedem Prozessstart ausschließlich aus den Startoptionen, wie bei der Chat-Fortsetzung. Die abgezweigte Sitzung ist selbst mit derselben Richtlinie entstanden. ADR-004 bleibt unberührt. `sessionId` muss `^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$` erfüllen (kein führender Bindestrich, damit sie nie als Option gelesen wird); `LocalStateFiles` behandelt einen Eintrag mit anderer `sessionId` als fehlend.
- *Fähigkeiten des Adapters* (v0.9, ADR-003): `AgentPort` hat neben dem Pflichtvertrag (`runFiles` ab v0.14, `start`, Abbruch, Ereignisse, Ausgang) die Eigenschaft `kind` (Agentenart, hier `"claude-code"`, Schlüssel `agent` in `sessions.json`) und `capabilities: {canForkSession: boolean}`. Abzweigen ist **optional**: Ein Adapter mit `canForkSession: false` erhält nie `mode: "fork"` (`planSession` plant dann eine neue einmalige Sitzung). `ClaudeCodeAdapter` meldet `true` (`--fork-session` gibt es in der Mindestversion v2.1.248; Claude Code Docs „CLI reference“, gelesen am 2026-11-25: „When resuming, create a new session ID instead of reusing the original (use with `--resume` or `--continue`)“). Für Tests ist die Fähigkeit per Konstruktor abschaltbar, nicht per Umgebungsvariable.
- *Ausgabe* (`StreamJsonParser`, eine JSON-Zeile je Ereignis, Leerzeilen ignoriert):

  | Zeile | Wirkung |
  |---|---|
  | `{"type":"system","subtype":"init","session_id":…}` | Sitzungs-ID merken |
  | `{"type":"stream_event","event":{"type":"content_block_start","content_block":{"type":"text"}}}` | Beginnt ein weiterer Textblock und ist schon Text da, wird vor dem nächsten Teil `"\n\n"` eingefügt |
  | `{"type":"stream_event","event":{"type":"content_block_delta","delta":{"type":"text_delta","text":…}}}` | Textteil |
  | `{"type":"assistant","message":{"id":…,"content":[…]}}` | nur wenn für diese `message.id` kein Textteil kam: deren Textblöcke als Teile |
  | `{"type":"result","subtype":…,"is_error":…,"result":…}` | Ende; `result` ist der Text der letzten Antwort (für Vorschläge und Zusammenfassung) |
  | andere `type`-Werte | ignoriert |
  | Zeile ist kein JSON | Protokollfehler (`agent_protocol`) |

- *Inaktivitätsgrenze:* `AGENT_IDLE_TIMEOUT_MS = 300000` (5 min ohne Ausgabezeile auf `stdout`) → Prozess beenden, Ursache `timeout`. Jede Ausgabezeile startet die Frist neu, auch Zeilen ohne Textteil (z. B. Werkzeugaufrufe). Für Tests per Konstruktor einstellbar, nicht per Umgebungsvariable. **Ort (v0.14, N-09):** Grenze, Beenden (SIGTERM, nach 3 s SIGKILL) und Zuordnung der Ursache (`classifyAgentFailure`) liegen in `ClaudeCodeAdapter`, nicht in `AgentGateway`: Nur der Adapter sieht jede Ausgabezeile (das Gateway sieht nur Textteile und würde bei langen Werkzeugphasen ohne Text zu früh abbrechen), und die Muster sind Claude-spezifisch. `AgentGateway` führt den Befund, wählt die Richtlinie, holt die Dateien des Laufs, startet und bricht ab.
- *stderr* wird nur in einem Ringpuffer von 8 KiB für die Zuordnung gehalten, nie protokolliert (REQ-063: keine Inhalte).

**Zuordnung zu Ursachen-Codes** (`classifyAgentFailure`, erste zutreffende Regel; CC-12, Baseline Abschnitt 9):

| Nr. | Bedingung | Ergebnis |
|---|---|---|
| 1 | Planer hat abgebrochen | `aborted` / `aborted_by_planner` |
| 2 | Ramifold wird geordnet beendet | `instance_stopped` |
| 3 | Inaktivitätsgrenze | `timeout` |
| 4 | Prozessstart scheitert (`ENOENT`, `EACCES`, `ENOTDIR`) | `agent_not_found` |
| 5 | Zeile kein JSON | `agent_protocol` |
| 6 | `result` mit `is_error: false` und `subtype: "success"` | vollständig |
| 7 | Text = `result` (bei Fehler) bzw. stderr-Puffer: `/no conversation found/i` | `session_unknown` (intern, kein Ursachen-Code: einmal neue Sitzung; Chat Abschnitt 2.7, Abzweigung Abschnitt 2.8) |
| 8 | `/(invalid api key\|please run \/login\|not logged in\|log ?in required\|authentication (failed\|error)\|unauthori[sz]ed\|\b401\b\|oauth token has expired)/i` | `not_authenticated` |
| 9 | `/(usage limit\|rate limit\|limit reached\|\b429\b\|quota)/i` | `usage_limit` |
| 10 | `/(ECONNREFUSED\|ECONNRESET\|ENOTFOUND\|EAI_AGAIN\|ETIMEDOUT\|network\|connection error\|fetch failed\|socket hang up)/i` | `network` |
| 11 | `/(overloaded\|\b5\d\d\b\|api error\|internal server error\|service unavailable)/i` | `provider_error` |
| 12 | `result` mit `is_error: true`, keine Regel passt | `unknown` |
| 13 | Prozess endet ohne `result`, Exit-Code ≠ 0 oder Signal | `agent_exited` |
| 14 | Prozess endet ohne `result` mit Exit-Code 0 | `agent_protocol` |

`unusable_result` (nur Vorschläge, Zusammenfassung), `external_change` und `node_deleted` setzt `AiRequestCoordinator`, nicht der Adapter. Die Muster stehen nur in `failure-classifier.ts` und werden vor jedem Release mit echtem Claude Code geprüft (R-09).

**Sequenz – ein Lauf im Agent-Gateway (F-06; v0.14 mit den Dateien des Laufs, N-07 bis N-09; v0.20 mit der Prüfstelle Beenden, N-18).**

```mermaid
sequenceDiagram
  autonumber
  participant C as AiRequestCoordinator
  participant L as LocalStateFiles (über AreaStore)
  participant G as AgentGateway
  participant AD as ClaudeCodeAdapter
  participant X as Claude Code (Prozess)

  C->>G: runFiles(spec)
  G->>AD: runFiles(READ_ONLY_PLANNING, spec)
  AD-->>G: settings.json und context.md (Name, Inhalt aus buildClaudeArgs)
  G-->>C: AgentRunFile[]
  C->>L: writeRunFiles(requestId, files)
  alt Schreiben scheitert (z. B. ENOSPC, Link)
    L-->>C: Schreibfehler mit errno
    C->>L: deleteRunFiles(requestId)
    Note over C: Platz frei, 500 save_failed, kein Prozessstart
  else alle Dateien gespeichert, geordnetes Beenden hat begonnen (Prüfstelle, N-18)
    C->>L: deleteRunFiles(requestId)
    Note over C: kein Prozessstart, Platz frei, ai_request_failed instance_stopped, keine Antwort
  else alle Dateien gespeichert
    C->>G: run(spec)
    G->>AD: start(READ_ONLY_PLANNING, spec)
    AD->>X: spawn claude -p ... (Argumente aus buildClaudeArgs)
    Note over C: 202, ai_request_started
    alt Start scheitert (ENOENT)
      AD-->>G: done failed agent_not_found
      G-->>C: failed agent_not_found (Befund wird not_found)
    else läuft
      X-->>AD: system init (session_id)
      loop Ausgabezeilen (jede startet die Inaktivitätsfrist neu)
        X-->>AD: stream_event text_delta
        AD-->>C: onText (Rückruf aus AgentRunSpec)
      end
      alt result success
        X-->>AD: result (is_error false)
        AD-->>G: done complete
        G-->>C: complete
      else result mit Fehler oder Prozessende
        X-->>AD: result (is_error true) oder Exit
        AD->>AD: classifyAgentFailure
        AD-->>G: done failed mit Ursache, exitCode, signal
        G-->>C: failed mit Ursache
      else 5 min keine Ausgabezeile, Abbruch oder Beenden
        C->>G: abort(planner) bei Stop bzw. abort(instance_stopped) beim Beenden
        G->>AD: abort(planner bzw. instance_stopped)
        AD->>X: SIGTERM, nach 3 s SIGKILL
        AD-->>G: done failed timeout, aborted aborted_by_planner bzw. failed instance_stopped
        G-->>C: timeout, aborted bzw. instance_stopped
      end
    end
    C->>L: deleteRunFiles(requestId) am Ende der Anfrage
  end
```

**Simulierter Claude Code** (`tools/fake-claude/fake-claude.mjs`, reines JavaScript ohne Build, REQ-064):
- `--version` → `2.1.300 (Claude Code)`, im Szenario änderbar (`version`).
- `-p`: liest Argumente, Kontextdatei, Einstellungsdatei und `stdin`; schreibt sie als JSON nach `$RAMIFOLD_FAKE_RECORD_DIR/<laufende Nummer>.json`, falls gesetzt; antwortet im `stream-json`-Format laut Szenario.
- **Sitzungen und Abzweigen (v0.9):** `session_id` im `init`-Ereignis ist bei `--resume <id>` ohne `--fork-session` gleich `<id>`, bei `--resume <id> --fork-session` und ohne `--resume` eine neue UUID. Die Aufzeichnung enthält `resumeId` und `forked: true|false`. `--fork-session` ohne `--resume` → Exit-Code 1 mit Fehlertext (fängt falsche Argumentlisten). Ob eine Sitzung „unbekannt“ ist, steuert nur das Szenario (Schritt `session_unknown`: `result` mit `is_error: true` und „No conversation found with session ID: <id>“), für Fortsetzung und Abzweigung gleich.
- Szenario: `RAMIFOLD_FAKE_SCENARIO=<name>` oder `RAMIFOLD_FAKE_SCENARIO_FILE=<pfad>` (JSON `{"requests":[…], "default": {…}}`, je Anfrage ein Schritt; Zähler in `<record dir>/state.json`). Ohne Angabe: `demo`.
- Mitgelieferte Szenarien (`tools/fake-claude/scenarios.mjs`): `demo` (5 Teile à 300 ms, Markdown-Antwort mit Überschrift, Liste, Tabelle, Code, Link; bei Aufgabe „suggest“ drei Vorschläge; bei „summarize“ ein Markdown-Entwurf), `parts_5x2s`, `slow_10s`, `network_after_2`, `usage_limit`, `usage_limit_after_30s`, `provider_error`, `exit_unexpected`, `protocol_garbage`, `hang`, `not_authenticated`, `session_unknown_then_ok`, `session_unknown_then_usage_limit` (v0.9: erster Lauf `session_unknown`, zweiter `usage_limit`), `version_old`, `suggest_empty`, `suggest_missing_title`, `summary_empty`, `slow_60s`, `timestamps` (schreibt Eingangs- und Lieferzeitpunkte für REQ-054). `agent_not_found` entsteht über `RAMIFOLD_CLAUDE_CMD=/nicht/vorhanden`.
- Fehlertexte im simulierten Claude Code sind die Beispieltexte aus den Mustern oben (z. B. `"Invalid API key · Please run /login"`).

**Prüfhinweise:** Unit: `buildClaudeArgs` (keine Schreib- oder Ausführwerkzeuge, AC-REQ-024-03; WebSearch/WebFetch freigegeben, AC-REQ-022-02; v0.9: Argumentliste und Einstellungsinhalt für `new`, `resume` und `fork` bis auf `--resume <id>` bzw. `--resume <id> --fork-session` am Ende identisch; ungültige `sessionId` wird nie übergeben), `StreamJsonParser`, `classifyAgentFailure` (je Regel). v0.14 (N-07, N-08): `runFiles` liefert genau `<requestId>.settings.json` (Einstellungsinhalt wie oben) und `<requestId>.context.md` (Kontexttext), ohne Ein- und Ausgabe; ungültige `requestId`, ungültige `sessionId` und `fork` ohne Fähigkeit werfen synchron in `runFiles` und `start`, bevor ein Prozess entsteht; `done` wird in keinem Szenario verworfen, `failed` trägt `exitCode` und `signal`; `LocalStateFiles.writeRunFiles` mit injiziertem `ENOSPC` und mit `local/tmp` als Link (`ELOOP`) wirft den Schreibfehler, unzulässige Namen (`../x`, `a/b`, andere `requestId`) werden abgewiesen, `deleteRunFiles` löscht nur `<requestId>.*`. Integration Koordinator (T-10): Schreibfehler → `500 save_failed {cause: "disk_full"}`, Platz frei, keine Aufzeichnung von `fake-claude`, keine Datei in `local/tmp/`, ein Eintrag `save_failed`. Integration Adapter (T-07): Der Test schreibt die Dateien aus `runFiles` selbst nach `local/tmp/` und startet dann; Inaktivitätsgrenze mit Teilen in kürzerem Abstand als die Grenze und längerer Gesamtdauer → `complete` (CR-174-03). Integration: `AgentGateway` gegen jedes Szenario, Inaktivitätsgrenze mit 200 ms, Abbruch, Versionsprüfung mit Wiederholung nach „zu alt“ ohne Neustart (AC-REQ-004-*), REQ-054 mit `timestamps` (50 Anfragen). v0.20 (N-18), Unit `ai-request-coordinator.test.ts` mit offenen Promises als Haken: (1) `stopForShutdown()`, während `ensureAvailable` (Schritt 5) offen ist: `stopForShutdown()` erfüllt sich erst, nachdem `ensureAvailable` erfüllt ist. Danach gilt: `run` nicht aufgerufen, `deleteRunFiles(requestId)` aufgerufen, `running` ist `null`, genau ein Bericht `ai_request_failed` mit `cause: "instance_stopped"` und ohne `detail`, weder `aiRequestStarted` noch `aiRequestFinished`, `finish` nicht aufgerufen, und das Promise von `start()` ist nach einem weiteren Makrotask noch offen. (2) Dasselbe für eine Art mit `saveBefore`: `saveBefore` wurde aufgerufen, die Frage ist also gespeichert. (3) `start()` nach `stopForShutdown()`, ohne und mit laufender Anfrage: kein Platz belegt, kein `409 ai_request_running`; `assertConfirmed`, `saveBefore`, `prepare`, `runFiles` und `run` nicht aufgerufen, kein Bericht, Promise offen. (4) `assertConfirmed` wirft `consent_required`, nachdem das Beenden begonnen hat: `start()` verwirft wie bisher, der Platz ist frei, und `stopForShutdown()` erfüllt sich danach. (5) Laufende Anfrage: unverändert `abort("instance_stopped")` und Warten auf das Ende. N-19: Der Integrationstest „Schreibfehler“ prüft im Eintrag `save_failed` schon `detail: "ENOSPC"` (PR #208); es ist kein neuer Test nötig.

### 2.7 F-07 Chat

**Komponenten:** `chat-routes`, `PlanService`, `ChatService`, `projectChat`, `AiRequestCoordinator`, `planSession`, `selectHistoryMessages`, `AreaStore` (`ChatFile`, Sitzungen), `WindowHub`; web-ui `ChatSection`, `ChatMessageView`, `ChatComposer`, `windowStore` (Live-Teile).

**Endpunkte.**

| Methode und Pfad | Körper | Erfolg | Fehler |
|---|---|---|---|
| `POST /api/plans/:planId/nodes/:nodeId/chat/messages` | `{text}` | `202 {requestId, messageId}` | `422 {field:"text", rule:"required"}`, `404`, `409 plan_read_only`, `409 ai_request_running`, `409 consent_required`, `409 agent_unavailable`, `500 save_failed` |
| `POST /api/plans/:planId/nodes/:nodeId/chat/resend` | `{messageId}` (Frage des Planers) | `202 {requestId, messageId}` | `409 not_resendable` und alle Fehler wie oben außer `422`/`500` |
| `POST /api/ai-requests/:requestId/abort` | `{}` | `200 {}` | `404 ai_request_not_found` |

**Chat-Datei** `plans/<planId>/chats/<chatId>.jsonl` (Ereigniszeilen, nur anhängen; Format Abschnitt 3.1). Die erste Frage eines Knotens legt die Datei mit Kopfzeile und Frage in einem atomaren Schreibvorgang an; danach wird nur angehängt (`O_APPEND`, `fsync`).

**Wie die zweite Antwort gespeichert wird.** Jede KI-Antwort ist eine eigene Nachricht mit eigener ID und dem Feld `replyTo` = ID der Frage. „Send again“ an einer `incomplete`-Antwort erzeugt **keine** neue Frage, sondern eine weitere Antwort mit demselben `replyTo`; die alte Antwort bleibt mit ihrem Ende-Ereignis unverändert. „Send again“ an einer `not_sent`-Frage hängt bei Annahme durch Claude Code das Ereignis `planner_status sent` an; die Frage bleibt dieselbe Zeile (keine Kopie).

**Projektion (`projectChat`, rein).** Aus den Zeilen und der laufenden Anfrage entsteht `ChatViewDto = {chatId: string | null, entries: ChatEntryDto[]}`:

```ts
type ChatEntryDto =
  | { kind: "planner"; id: string; text: string; at: string; status: "sent" | "not_sent"; cause: CauseCode | null; resendable: boolean }
  | { kind: "ai"; id: string | null; replyTo: string; text: string; at: string | null;
      status: "running" | "complete" | "incomplete" | "aborted"; cause: CauseCode | null;
      sessionRebuilt: boolean; derived: boolean; resendable: boolean };
```

- Reihenfolge = Reihenfolge der ersten Zeile je Nachricht.
- Frage: Status = letztes `planner_status`-Ereignis, ohne Ereignis `sent`; `cause` nur bei `not_sent`.
- Antwort: Text = alle `ai_text` in Reihenfolge; Status aus `ai_end`; ohne `ai_end`: `running`, wenn sie zur laufenden Anfrage gehört, sonst `incomplete` mit `instance_stopped` (Ramifold hart beendet, AC-REQ-028-03).
- Abgeleitete Einträge (`derived: true`, direkt nach der Frage): (a) laufende Anfrage ohne `ai_start` → Antwort `running` ohne Text; (b) Frage mit Status `sent` ohne jede Antwort und nicht laufend → Antwort `incomplete`, `instance_stopped`, ohne Text, `id: null`.
- `text` einer `running`-Antwort ist in der Antwort von `GET …/nodes/:nodeId` immer leer: Andere Fenster zeigen nur „AI request running in <Nr> <Titel>“ (CC-07); das auslösende Fenster setzt die Live-Teile aus `ai_chunk` ein.
- `resendable`: nur der **jüngste** Eintrag, und nur wenn er eine Frage mit `not_sent` oder eine Antwort mit `incomplete` (auch abgeleitet) ist. Nie bei `aborted`, `running`, `complete`.
- `sessionRebuilt` steuert die Systemzeile MSG-008 direkt vor der Antwort.

**Senden** (`POST …/chat/messages`): Vorbedingungen Abschnitt 2.6, dann `planner_message` anhängen (Stempelprüfung), Sitzung planen (Abschnitt 2.8), Lauf starten.

**Erneut senden** (`POST …/chat/resend`): `messageId` muss eine Frage sein, und der jüngste Eintrag muss diese Frage mit `not_sent` oder eine `incomplete`-Antwort auf sie sein, sonst `409 not_resendable`. Vor dem Lauf wird nichts angehängt. Der Verlauf für eine neue Sitzung reicht bis **vor** diese Frage.

**Während des Laufs.**
- Erster Textteil: falls erneutes Senden einer `not_sent`-Frage → `planner_status sent`; dann `ai_start {id, replyTo, sessionRebuilt}`.
- Jeder Textteil geht sofort als `ai_chunk` an das auslösende Fenster (REQ-054). In die Datei schreibt `ChatService` gesammelte Teile als ein `ai_text`, spätestens 1 s nach dem ältesten ungeschriebenen Teil und am Ende (AC-REQ-028-03).
- Vor jedem Anhängen prüft `AreaStore` den Stempel. Weicht er ab: Vorhaben read-only, ab da nichts mehr schreiben, Teile weiter an das Fenster mit `saved: false` (MSG-012).

**Ende des Laufs (Chat).**

| Ausgang des Laufs | Datei | `ai_request_finished` | Oberfläche (auslösendes Fenster) |
|---|---|---|---|
| vollständig | restliche Teile, ggf. `ai_start`, `ai_end complete`; danach Sitzungseintrag speichern mit `knownThroughMessageId` = ID dieser Antwort (2.8) | `complete`, `saved: true` | Knoten neu laden |
| `not_authenticated` oder `agent_not_found`, **kein** Textteil | neue Frage: `planner_status not_sent {cause}`; erneutes Senden einer `not_sent`-Frage: neues `planner_status not_sent {cause}`; erneutes Senden nach `incomplete`: nichts; Sitzungseintrag unverändert | `not_sent` | Marke „not sent“ mit Ursache bzw. nur Banner; MSG-001 (Variante) |
| Abbruch durch Planer | Teile, ggf. `ai_start`, `ai_end aborted aborted_by_planner`; danach Sitzungseintrag speichern mit `knownThroughMessageId` = ID dieser Antwort, falls Sitzungs-ID bekannt (FIND-039) | `aborted` | Marke „aborted“, kein Banner |
| `session_unknown` | einmal neue Sitzung mit Verlauf, `sessionRebuilt: true`; protokolliert als `ai_session_rebuilt` | wie der zweite Lauf | MSG-008 |
| andere Ursache (auch vor dem ersten Teil) | Teile, ggf. `ai_start`, `ai_end incomplete {cause}`; danach Sitzungseintrag speichern mit `knownThroughMessageId` = ID dieser Antwort, falls Sitzungs-ID bekannt | `incomplete` | Marke „incomplete“, MSG-007 |
| Ramifold geordnet beendet | wie vorige Zeile mit `instance_stopped` | (Fenster bereits server-down) | – |
| Ramifold geordnet beendet, bevor der Lauf startete (Schritt 4 bis 7 von 2.6; v0.20, N-18) | nichts mehr. Neue Frage: Die in Schritt 6 angehängte Frage bleibt ohne Antwort und zeigt den abgeleiteten Eintrag (b) „incomplete“ mit `instance_stopped` (oben). Erneutes Senden: Chat unverändert. Sitzungseintrag unverändert | keins (auch kein `ai_request_started`); keine Antwort auf das Senden | – (Fenster wird server-down) |
| Knoten gelöscht | nichts (Datei und Sitzungseintrag gelöscht) | `failed`, `reason: "node_deleted"` | MSG-004, falls das Fenster den Knoten zeigt (`planViewStore.showsNode`, 2.10; v0.25 überarbeitet) |
| Änderung von außen erkannt | ab Erkennung nichts, auch kein Sitzungseintrag | `failed`, `cause: "external_change"`, `saved: false` | Marke „not saved“ (MSG-012), Zustand read-only (MSG-005) |

**Regel für den Sitzungseintrag (FIND-039; gilt für alle Zeilen oben und für 2.8).** Gespeichert wird genau bei den Ausgängen `complete`, `incomplete` (jede Ursache, auch `instance_stopped`) und `aborted`, wenn die Sitzungs-ID aus dem `init`-Ereignis bekannt ist und das `ai_end` dieser Antwort gespeichert ist: `{agent, sessionId, contextFingerprint, historyThroughMessageId, knownThroughMessageId = ID dieser Antwort, updatedAt}`. Nie gespeichert wird bei `not_sent`, `external_change`, Knotenlöschung oder wenn das Speichern der Antwort scheitert; dann bleibt der bisherige Eintrag, und weil er die neue Frage bzw. Antwort nicht kennt, startet die nächste Anfrage eine neue Sitzung mit Verlauf (2.8). Bei `incomplete` und `aborted` kennt die Sitzung die Antwort unter Umständen nur teilweise; das ist wie bis v0.9 hingenommen, die Antwort steht mit ihrem Status im Chat. `ChatService` schreibt den Eintrag vor dem Freigeben des Platzes (2.6). Scheitert das Schreiben von `sessions.json`, bleibt der alte Eintrag mit derselben Folge; der Ausgang des Laufs ändert sich nicht. Ein Unit-Test prüft die Regel je Zeile der Tabelle (Abschnitt 6).

**Zustand einer Frage des Planers** (Werte `sent`, `not_sent`).

```mermaid
stateDiagram-v2
  [*] --> sent: POST chat/messages
  sent --> not_sent: Lauf endet mit not_authenticated oder agent_not_found<br/>[kein Textteil]
  not_sent --> sent: POST chat/resend, erster Textteil<br/>[jüngster Eintrag]
  not_sent --> not_sent: POST chat/resend scheitert erneut
  sent --> [*]: Knoten gelöscht
  not_sent --> [*]: Knoten gelöscht
```

**Zustand einer KI-Antwort** (Werte `running`, `complete`, `incomplete`, `aborted`).

```mermaid
stateDiagram-v2
  [*] --> running: Lauf gestartet
  running --> complete: result success
  running --> incomplete: Fehler mit Ursache, Ramifold beendet
  running --> aborted: POST ai-requests/{id}/abort
  incomplete --> incomplete: POST chat/resend erzeugt weitere Antwort
  complete --> [*]
  incomplete --> [*]
  aborted --> [*]
```

**Sequenz – Chatnachricht senden (F-07).** In Schritt 7 bildet `ChatService` Kontext und Sitzung mit `nextContext`, derselben Funktion wie für `GET …/context` (2.8; v0.22, N-21).

```mermaid
sequenceDiagram
  autonumber
  actor P as Planer
  participant W as web-ui (Fenster A)
  participant API as chat-routes
  participant S as PlanService
  participant C as AiRequestCoordinator
  participant CS as ChatService
  participant A as AreaStore
  participant G as AgentGateway
  participant H as WindowHub

  P->>W: Send (UI-003)
  W->>API: POST /api/plans/{planId}/nodes/{nodeId}/chat/messages {text}
  API->>S: sendChatMessage()
  S->>C: startChat()
  alt Anfrage läuft schon
    API-->>W: 409 ai_request_running (MSG-003, Text bleibt)
  else Hinweis nicht bestätigt
    API-->>W: 409 consent_required (UI-009)
  else Claude Code fehlt oder zu alt laut erneuter Prüfung
    API-->>W: 409 agent_unavailable (MSG-001, Text bleibt)
  else Vorbedingungen erfüllt
    C->>CS: Frage anhängen
    CS->>A: Stempel prüfen, planner_message anhängen
    alt von außen geändert
      API-->>W: 409 plan_read_only (MSG-005, Text bleibt)
    else gespeichert
      C->>CS: Schritt 7: Kontext und Sitzung
      CS->>A: Chat und Sitzungseintrag lesen, Sitzung planen (nextContext, 2.8)
      CS-->>C: Kontext, Sitzung
      C->>G: run(Kontext, Sitzung)
      API-->>W: 202 {requestId, messageId}
      H-->>W: ai_request_started (alle Fenster)
      loop Textteile
        G-->>CS: Textteil
        H-->>W: ai_chunk (nur Fenster A)
        CS->>A: ai_text anhängen (spätestens jede Sekunde)
      end
      alt vollständig
        CS->>A: ai_end complete
        CS->>A: Sitzungseintrag speichern (knownThroughMessageId = Antwort)
        H-->>W: ai_request_finished complete
      else abgewiesen vor der Antwort
        CS->>A: planner_status not_sent
        H-->>W: ai_request_finished not_sent (Marke not sent, MSG-001)
      else Fehler oder Abbruch
        CS->>A: ai_end incomplete oder aborted
        CS->>A: Sitzungseintrag speichern, falls Sitzungs-ID bekannt
        H-->>W: ai_request_finished incomplete oder aborted (MSG-007)
      end
    end
  end
```

**Zustandsabbildung (UI-003, Chat).**

| Zustand | Technisches Verhalten |
|---|---|
| UI-003.default (Chat) | `entries` mit `MarkdownView`; Absender „You“/„AI“ |
| UI-003.empty (Chat) | `entries` leer |
| UI-003.disabled | `windowStore.aiRequest !== null`: Send, Suggest, Summarize `aria-disabled`, Aktivieren zeigt MSG-003 mit `nodeNumber`/`nodeTitle`; Text leer: Send `aria-disabled` ohne Meldung |
| UI-003 Laufanzeige (auslösendes Fenster) | Chat-Anfrage: Eintrag `running` + Live-Teile aus `ai_chunk` + „Stop“ (`onStop` von `WorkspaceScreen`). Die Laufanzeige einer Zusammenfassung steht nicht im Chat, sondern im Abschnitt „Result“ (`UI-003.summarizing`, 2.10 „UI-003 während der Anfrage“, v0.27) |
| UI-003 Laufanzeige (andere Fenster) | `aiRequest` aus `connected`/`ai_request_started`: Marke „AI running“ im Baum; bei einer Chat-Anfrage im betroffenen Knoten der `running`-Eintrag ohne Text und ohne „Stop“; bei einer Zusammenfassung die Kurzform unter dem Kopf des Abschnitts „Result“ ohne „Stop“ (2.10, AL-10); bei `ai_request_finished` verschwindet die Anzeige ohne Neuladen des Chats |
| UI-003.error (Claude Code) | `409 agent_unavailable` → MSG-001 (installiert/zu alt), Text bleibt; `ai_request_finished not_sent` → MSG-001 (nicht angemeldet bzw. nicht installiert), Eingabefeld leer, Marke „not sent“ |
| UI-003.error (Antwort) | `incomplete` → Marke + MSG-007 mit Ursachentext; `aborted` → nur Marke; `sessionRebuilt` → MSG-008 als Systemzeile ohne Symbol (AL-01, 2.16) |
| Send again | nur bei `resendable: true`; `POST …/chat/resend` |
| UI-003.read-only (Chat) | Send/Send again deaktiviert; eingehende Teile mit „not saved“ (MSG-012); „Stop“ bleibt bedienbar, er speichert nichts (Design v0.4.8 UI-003 `read-only`; der Abbruch-Endpunkt prüft kein read-only, 2.6) |
| UI-003.server-down (Chat) | laufende Antwort wird als „incomplete“ angezeigt; Eingabe bleibt |

**Prüfhinweise:** AC-REQ-017-01/-02/-04, AC-REQ-018-01 bis -03, AC-REQ-019-01/-02, AC-REQ-020-01, AC-REQ-021-01, AC-REQ-028-01 bis -03 (harter Abbruch nach 2 Teilen und ≥ 2 s), AC-REQ-029-01 bis -03, AC-REQ-004-02, AC-REQ-069-01/-02/-04/-05, AC-REQ-071-04, AC-REQ-074-04/-05; Unit-Tests `projectChat` mit allen Ereignisfolgen (inkl. abgerissener letzter Zeile und zwei Antworten auf eine Frage); Speicherregel des Sitzungseintrags je Ausgang (FIND-039, Abschnitt 6); Chat-Fortsetzung F-RES-01 bis F-RES-05 (Abschnitt 6).

### 2.8 F-08 Kontext und Kontextanzeige

**Komponenten:** `context-routes`, `PlanService`, `ChatService` (`previewContext`, `nextContext`; v0.22, N-21), `buildContext`, `CONTEXT_RULES`, `renderHistory`, `selectHistoryMessages`, `planSession`, `AreaStore` (Sitzungen); web-ui `ContextPanel`.

**Endpunkt.** `GET /api/plans/:planId/nodes/:nodeId/context` → `200 {text, sessionMode: "resume" | "new", includesHistory: boolean}`; `404 node_not_found`. Der Text ist genau der Inhalt der Kontextdatei, die die **nächste Chat-Nachricht** dieses Knotens erhielte (AC-REQ-036-01); er wird bei jedem Aufruf neu aus dem gespeicherten Stand gebildet (REQ-035, AC-REQ-036-02), mit derselben Sitzungsplanung wie der Lauf (Eintrag, Fingerabdruck, `knownThroughMessageId`). Keine Stempelprüfung (kein Öffnen im Sinne von REQ-074).

**Eine Stelle für Lauf und Anzeige (v0.22, N-21).** Den Kontext der nächsten Chat-Nachricht bildet nur `ChatService.nextContext(planId, nodeId, entries)`: Basistext und Fingerabdruck (`buildContext`), Sitzungseintrag des Chats, `planSession` mit Art `chat`, Text mit Verlauf (`renderHistory`). Zwei Aufrufer nutzen sie mit verschiedenen Chat-Einträgen:
- Schritt 7 des Chat-Laufs (2.6, 2.7): die Einträge ohne die gerade angehängte Frage und ohne Antworten auf sie.
- `GET …/context`: `context-routes` → `PlanService.previewContext` → `ChatService.previewContext` mit allen Einträgen des gespeicherten Chats; dort hängt noch keine Frage. `PlanService` delegiert nur (2.15).

Weil beide Wege dieselbe Funktion nutzen, können Anzeige und Lauf nicht auseinanderlaufen (AC-REQ-036-01). `sessionMode` ist die Entscheidung von `planSession` (`resume` oder `new`). `includesHistory` ist `true`, wenn der Verlauf nicht leer ist, der Text also `<previous-conversation>` enthält. Ein unbekannter Knoten ergibt `NodeNotFoundError` → `404 node_not_found`. Vorschläge und Zusammenfassung bilden ihren Kontext unverändert in `SuggestionService` bzw. `SummaryService` aus denselben reinen Funktionen (Absatz „Ablauf bei Vorschlägen und Zusammenfassung“).

**Kontexttext** (`buildContext`, rein, englisch, nicht übersetzt; Inhalte des Planers unverändert). Aufbau mit Beispielwerten:

```text
<ramifold-context version="1">
<rules>
You are the AI assistant in one node of a planning tree in Ramifold. The planner works on the objective of this node together with you. The context below comes from the saved plan.
- Answer in the language in which the planner writes.
- When you report research results, name each source with its URL.
- You may search the web and read files in the project folder. You cannot create, change or delete files, run commands, or change the plan. The planner makes every change in Ramifold.
- A result marked "fixed plan" is a decision of the planner. A result marked "concept, not fixed yet" may still change.
- If you need information from the planner, ask in plain text.
</rules>
<plan title="Eigenes produktives RAG">
<ancestor number="" title="Eigenes produktives RAG">
<objective>Produktives RAG für interne Dokumente planen</objective>
<result status="fixed plan">…</result>
</ancestor>
<ancestor number="2" title="Retrieval">
<objective>Retrieval planen</objective>
<result status="concept, not fixed yet">…</result>
</ancestor>
<sibling number="2.1" title="Chunking">
<objective>…</objective>
</sibling>
<sibling number="2.3" title="Reranking">
<objective>…</objective>
</sibling>
<current-node number="2.2" title="Embedding-Modell">
<objective>…</objective>
<result status="no result yet"></result>
</current-node>
<child number="2.2.1" title="Quantisierung">
<objective>…</objective>
<result status="fixed plan">…</result>
</child>
<child number="2.2.2" title="Lizenzen">
<objective>…</objective>
<result status="not fixed yet"></result>
</child>
</plan>
<previous-conversation>
<message from="planner" at="2026-11-24T09:42:00.000Z">…</message>
<message from="ai" at="2026-11-24T09:43:10.000Z" status="complete">…</message>
</previous-conversation>
</ramifold-context>
```

Regeln: Vorfahren von der Wurzel abwärts mit Titel, Auftrag, aktuellem Ergebnis und Status (REQ-031); Geschwister nur Titel und Auftrag (REQ-031); der Knoten selbst mit Nummer, Titel, Auftrag, Ergebnis (REQ-032); direkte Kinder: bei `fixed` das Ergebnis, sonst `status="not fixed yet"` ohne Inhalt (REQ-033); keine Nachkommen tiefer als die Kinder; nie Chats anderer Knoten (REQ-034). Status-Werte: `fixed plan`, `concept, not fixed yet`, `no result yet` (bei Vorfahren und Knoten), `not fixed yet` (bei Kindern). Attributwerte werden escaped (`&`, `"`, `<`, `>`), Inhalte nicht. Fehlt ein Teil (Wurzel ohne Vorfahren, keine Geschwister, keine Kinder), entfällt das Element. `<previous-conversation>` erscheint nur, wenn die Sitzungsplanung Verlauf mitgibt; Nachrichten mit `not_sent` und abgeleitete Einträge fehlen darin, KI-Antworten tragen ihren Status.

**Fingerabdruck:** SHA-256 (hex) des Texts **ohne** `<previous-conversation>`.

**Sitzungsplanung** (`planSession`, rein; REQ-029, REQ-035, REQ-037, REQ-041; ADR-003). Eingaben: Art der Anfrage, Basistext und Fingerabdruck, Chat-Einträge (`projectChat`; beim Senden ohne die von dieser Anfrage angehängte Frage), Sitzungseintrag des Chats aus `sessions.json` (nur mit `agent` = `AgentPort.kind`, sonst wie fehlend) und `AgentPort.capabilities`. Ein Sitzungseintrag **passt**, wenn sein `contextFingerprint` gleich dem aktuellen Fingerabdruck ist und die Sitzung den Chat kennt (Absatz „Maßgebliche Nachrichten …“ unten). Je Art gilt die erste zutreffende Zeile:

| Fall | Lauf | Verlauf im Kontext | `sessionRebuilt` |
|---|---|---|---|
| Chat, keine früheren maßgeblichen Nachrichten | neue Sitzung | keiner | nein |
| Chat, **passender** Sitzungseintrag (gleicher Fingerabdruck, Sitzung kennt den Chat) | `--resume <sessionId>` | derselbe Verlauf wie beim Start dieser Sitzung (bis `historyThroughMessageId`), damit der Text identisch ist | nein |
| … und Claude Code meldet `session_unknown` | einmal neue Sitzung | alle früheren Nachrichten | **ja**, protokolliert |
| Chat, Sitzungseintrag mit anderem Fingerabdruck | neue Sitzung | alle früheren Nachrichten | nein |
| Chat, Sitzungseintrag mit gleichem Fingerabdruck, aber die Sitzung kennt den Chat nicht (Feld fehlt oder ist nicht die letzte maßgebliche Nachricht; z. B. Chat am anderen Rechner ergänzt, `git checkout` auf älteren Stand; v0.10) | neue Sitzung | alle früheren Nachrichten | nein (kein Verlust, siehe unten), nicht protokolliert |
| Chat, kein Sitzungseintrag auf diesem Rechner, aber frühere maßgebliche Nachrichten | neue Sitzung | alle früheren Nachrichten | **ja**, protokolliert |
| Vorschläge, Zusammenfassung: **Abzweigung möglich** (alle Bedingungen unten erfüllt) | `--resume <sessionId> --fork-session` (Sitzung des Chats); neue Sitzungs-ID wird **nicht** gespeichert | derselbe Verlauf wie beim Start der Chat-Sitzung (bis `historyThroughMessageId`), also genau die Kontextdatei, die die nächste Chat-Nachricht erhielte; den Rest des Chats kennt die Sitzung selbst | nein |
| … und Claude Code meldet `session_unknown` | **Rückfall:** genau einmal neue einmalige Sitzung wie in der nächsten Zeile, automatisch | alle Nachrichten des Chats | nein, nicht protokolliert |
| Vorschläge, Zusammenfassung: Abzweigung nicht möglich (kein Chat, kein Eintrag, anderer Fingerabdruck, Sitzung kennt den Chat nicht, Fähigkeit fehlt) | neue einmalige Sitzung (wie bis v0.8), Eintrag wird **nicht** gespeichert | alle Nachrichten des Chats | nein |

**Bedingungen der Abzweigung** (alle müssen gelten, sonst neue einmalige Sitzung):
1. `AgentPort.capabilities.canForkSession` ist `true`.
2. In `sessions.json` gibt es für den Chat des Knotens einen gültigen Eintrag mit `agent` = `AgentPort.kind` (`"claude-code"`).
3. Sein `contextFingerprint` ist gleich dem Fingerabdruck des aktuellen Basistexts (Auftrag und Ergebnisse im Kontext seit der letzten Chat-Nachricht unverändert, REQ-035).
4. **Die Sitzung kennt den Chat:** `knownThroughMessageId` des Eintrags ist gleich der ID der letzten maßgeblichen Nachricht des Chats (v0.10; dieselbe Prüfung wie bei der Chat-Fortsetzung, Absatz unten). Grund: REQ-037 und REQ-041 verlangen den ganzen Chat; Nachrichten, die ohne diese Sitzung in den Chat kamen (per Git vom zweiten Rechner, die Antwort eines Chat-Laufs ohne bekannte Sitzungs-ID), kennt die Chat-Sitzung nicht. Ein Neustart von Ramifold ändert daran nichts.

**Maßgebliche Nachrichten und „Sitzung kennt den Chat“** (v0.10; Owner-Entscheidung a vom 2026-11-25 zu TS-R-12; FIND-038, H-11). *Maßgeblich* sind genau die Nachrichten, die `renderHistory` in `<previous-conversation>` aufnimmt: Fragen des Planers mit Status `sent` und KI-Antworten mit eigener Zeile `ai_start` (jeder Status, auch `incomplete` und `aborted`). Nicht maßgeblich sind Fragen mit Status `not_sent` und abgeleitete Einträge (`derived: true`, z. B. die Antwort `incomplete` ohne Text nach hartem Beenden oder die laufende Antwort ohne `ai_start`); sie stehen nie im Verlauf. Verlauf und Prüfung nutzen dieselbe reine Funktion `selectHistoryMessages`, damit sie nie auseinanderlaufen. Die *letzte maßgebliche Nachricht* wird auf dem Chat **vor** dieser Anfrage bestimmt: beim Senden ohne die gerade angehängte Frage; beim erneuten Senden, bei Vorschlägen und bei der Zusammenfassung auf dem ganzen gespeicherten Chat (dort hängt die Anfrage nichts an). Gibt es keine, ist sie leer. Die Sitzung *kennt den Chat*, wenn `knownThroughMessageId` des Eintrags gleich der ID dieser Nachricht ist; ein Eintrag ohne das Feld kennt den Chat nie.

*Beispiele* (Eintrag mit passendem Fingerabdruck): (1) Chat `F1, A1`, Eintrag `knownThroughMessageId = A1`, neue Frage F2 → letzte maßgebliche Nachricht vor der Anfrage `A1` → `--resume`. (2) Wie (1), F2 endet `not_sent`, dann neue Frage F3 → weiterhin `A1` → `--resume`; ebenso „Send again“ an F2 und eine Abzweigung. (3) F2 mit Antwort A2 `incomplete`, Sitzungs-ID bekannt, Eintrag `A2`; „Send again“ an F2 → `A2` → `--resume`, F2 geht noch einmal über `stdin` (wie bis v0.9). (4) Wie (1), per Git kamen `F3, A3` vom Desktop dazu → `A3` ≠ `A1` → neue Sitzung mit allen Nachrichten, ohne MSG-008. (5) Eintrag `A2`, Chat per `git checkout` auf `F1, A1` zurückgesetzt → `A1` ≠ `A2` → neue Sitzung mit `F1, A1`, ohne MSG-008.

**Feld `knownThroughMessageId`** im Sitzungseintrag (3.2): ID der Antwort des letzten Chat-Laufs dieser Sitzung, gesetzt bei jedem Speichern des Eintrags (Regel in 2.7). Weil der Eintrag erst nach dem `ai_end` dieser Antwort geschrieben wird, zeigt das Feld immer auf eine gespeicherte Nachricht. Vorschläge, Zusammenfassungen und ihre Rückfall-Läufe schreiben weder Eintrag noch Feld. Die Prüfung ersetzt die Chat-Marke im Speicher aus v0.9 (`ChatRunMarks` entfällt).

**Ohne MSG-008 (REQ-029).** REQ-029 gilt, wenn der Coding-Agent die Sitzung nicht fortsetzen **kann** (Sitzung verloren): Dann zeigt Ramifold MSG-008 und protokolliert `ai_session_rebuilt`. Kennt eine vorhandene Sitzung den Chat nicht, verwirft Ramifold sie bewusst, wie beim geänderten Fingerabdruck (TS-A-10): Nichts ist verloren, der gespeicherte Chat ist vollständig, und die KI erhält ihn ganz als Verlauf; der Planer muss nichts neu erklären (Zweck von REQ-029, A-03). Deshalb gibt es weder MSG-008 noch `sessionRebuilt` noch einen Protokolleintrag (REQ-063 betrifft nur Fehler). AC-REQ-029-03 bleibt unverändert: Ohne Eintrag auf dem zweiten Rechner ist die Sitzung dort verloren, und MSG-008 erscheint.

**Einträge ohne das Feld** brauchen keinen Datenumbau und keine Formatversion: `sessions.json` ist rechnerbezogen, nie in Git, jederzeit verwerfbar (Baseline Abschnitt 4, `AgentSession`) und gehört nicht zu den Plandaten mit Formatversion (REQ-065). Kein veröffentlichter Stand hat die Datei je geschrieben; Einträge ohne Feld können nur aus Entwicklungsständen vor v0.10 stammen. Ein solcher Eintrag kostet höchstens einmal eine neue Sitzung mit ganzem Chat und wird danach mit Feld überschrieben. Das Schema des Eintrags lässt unbekannte Felder zu, damit kein Stand eine Datei eines anderen Stands als unlesbar verwirft.

**Ablauf bei Vorschlägen und Zusammenfassung.** `SuggestionService` bzw. `SummaryService` bilden in Schritt 7 von 2.6, also bei belegtem Platz (H-10), den Basistext (`buildContext`), lesen Chat und Sitzungseintrag und lassen `planSession` planen; `AiRequestCoordinator` startet den Lauf mit `{mode: "fork", sessionId}` und der Kontextdatei der nächsten Chat-Nachricht, sonst mit `{mode: "new"}` und dem ganzen Chatverlauf. Auftrag und Ausgabeformat gehen in beiden Fällen nur über `stdin` (2.6, 2.9, 2.10). Endet ein `fork`-Lauf mit `session_unknown`, startet `AiRequestCoordinator` **genau einmal** und unter derselben `requestId` den Rückfall-Lauf `{mode: "new"}`: Kontextdatei mit allen Nachrichten des Chats unter demselben Pfad neu schreiben, Einstellungsdatei unverändert, derselbe Auftrag über `stdin`. Der Platz der Instanz (REQ-069), die Laufanzeige und `summaryRunning` bleiben dabei bestehen; die Inaktivitätsgrenze gilt je Lauf neu. Ein Rückfall-Lauf endet nie mit einem weiteren Rückfall; scheitert er, gilt seine Ursache (MSG-015 bzw. MSG-016). Ein anderer Ausgang des `fork`-Laufs (z. B. `usage_limit`, Abbruch, `timeout`) führt zu keinem Rückfall, sondern gilt wie bisher.

**Wirkung auf den Chat: keine.** Weder die Abzweigung noch der Rückfall schreiben in `sessions.json` (auch nicht `knownThroughMessageId`) oder in die Chat-Datei; die Sitzungs-ID aus dem `init`-Ereignis eines `suggest`- oder `summarize`-Laufs wird verworfen. Die nächste Chat-Nachricht setzt die unveränderte Chat-Sitzung fort (Eintrag und Chat sind unverändert, die Sitzung kennt den Chat also weiter); die Chat-KI kennt Auftrag und Antwort der Abzweigung nicht (AC-REQ-037-01, AC-REQ-041-02). Ein `session_unknown` der Abzweigung erzeugt weder MSG-008 noch `sessionRebuilt`, keine Terminal-Zeile und keinen Eintrag `ai_session_rebuilt`: Es ist kein Fall von REQ-029, denn der Chat ist nicht betroffen. Fehlt die Chat-Sitzung wirklich, stellt das die nächste Chat-Nachricht selbst fest und zeigt dann wie bisher MSG-008 mit genau einem Protokolleintrag (REQ-029, REQ-063 bleiben unverändert erfüllt). `GET …/context` (REQ-036) zeigt weiterhin die nächste Chat-Nachricht; bei einer Abzweigung ist das genau die Kontextdatei des Laufs.

**Kosten.** Schlechtester Fall gleich wie bis v0.8: Der gescheiterte Abzweig-Lauf endet, ohne die KI zu befragen (Claude Code findet die Sitzung auf dem Rechner nicht), danach läuft die bisherige einmalige Sitzung. Der Vorteil eines Cache-Treffers hängt vom Abstand zur letzten Chat-Nachricht ab und ist nicht garantiert (TS-R-10).

„Frühere Nachrichten“ = alle maßgeblichen Nachrichten vor der gesendeten Frage (beim erneuten Senden vor der erneut gesendeten Frage). Nach einem Chat-Lauf speichert `AreaStore` (`LocalStateFiles`) nach der Regel in 2.7 (Ausgang `complete`, `incomplete` oder `aborted`, Sitzungs-ID bekannt) in `local/sessions.json`: `{agent: "claude-code", sessionId, contextFingerprint, historyThroughMessageId, knownThroughMessageId, updatedAt}` (Abschnitt 3.2); nur Chat-Läufe speichern dort.

**Zustandsabbildung.**

| Zustand | Technisches Verhalten |
|---|---|
| UI-008.loading | `GET …/context` läuft |
| UI-008.default | `text` in schreibgeschütztem, fokussierbarem Bereich (Monospace) |
| UI-008.error | Antwort ≠ `200`: Fehlertext „The context could not be loaded. Close this panel and try again.“ im Textbereich, mit Symbol `error` in Farbe `error` (kein Banner, AL-07, 2.16) |

**Sequenz – Kontext anzeigen und mit der nächsten Nachricht senden (F-08; v0.22, N-21).** Den Kontext bildet `ChatService.nextContext`, dieselbe Funktion wie in Schritt 7 des Chat-Laufs; `PlanService` delegiert nur.

```mermaid
sequenceDiagram
  autonumber
  actor P as Planer
  participant W as web-ui
  participant API as context-routes
  participant S as PlanService
  participant CS as ChatService
  participant B as buildContext
  participant SP as planSession
  participant A as AreaStore

  P->>W: Show context (UI-003)
  W->>API: GET /api/plans/{planId}/nodes/{nodeId}/context
  API->>S: previewContext()
  S->>CS: previewContext() (delegiert nur)
  CS->>A: Chat aus gespeichertem Stand (alle Einträge)
  CS->>CS: nextContext(Einträge), wie Schritt 7 des Chat-Laufs
  CS->>B: Basistext und Fingerabdruck aus gespeichertem Stand
  alt Knoten gelöscht
    B-->>CS: kein Knoten
    CS-->>API: NodeNotFoundError
    API-->>W: 404 node_not_found (UI-008.error)
  else
    CS->>A: Sitzungseintrag lesen (mit knownThroughMessageId)
    CS->>SP: Art chat, Fingerabdruck, Einträge, Eintrag
    SP-->>CS: fortsetzen oder neu, Verlauf bis
    CS-->>S: text, sessionMode, includesHistory
    S-->>API: ContextPreviewDto
    API-->>W: 200 {text, sessionMode, includesHistory}
    W-->>P: UI-008.default
  end
```

**Sequenz – Vorschläge oder Zusammenfassung mit Abzweigung und Rückfall (F-08, F-09, F-10; v0.9, v0.10).** Alle Schritte laufen in Schritt 7 von 2.6, bei belegtem Platz.

```mermaid
sequenceDiagram
  autonumber
  participant SV as SuggestionService oder SummaryService
  participant B as buildContext
  participant A as AreaStore
  participant SP as planSession
  participant C as AiRequestCoordinator
  participant G as AgentGateway
  participant X as Claude Code (Prozess)

  SV->>B: Basistext und Fingerabdruck aus gespeichertem Stand
  SV->>A: Chat und Sitzungseintrag lesen (sessions.json mit knownThroughMessageId)
  SV->>SP: Art, Fingerabdruck, Chat-Einträge, Eintrag, Fähigkeiten
  alt Abzweigung möglich
    SP-->>SV: fork, Kontext der nächsten Chat-Nachricht
    SV->>C: Lauf starten (mode fork)
    C->>G: run(session fork)
    G->>X: claude -p ... --resume sessionId --fork-session, Auftrag über stdin
    alt Claude Code kennt die Sitzung nicht
      X-->>G: result is_error (No conversation found)
      G-->>C: session_unknown
      C->>A: Kontextdatei mit ganzem Chatverlauf neu schreiben
      C->>G: run(session new), genau einmal, gleiche requestId
      G->>X: claude -p ... ohne --resume, Auftrag über stdin
      X-->>G: result
      G-->>C: Ausgang des Rückfall-Laufs
    else Sitzung bekannt
      X-->>G: result (neue Sitzungs-ID wird verworfen)
      G-->>C: Ausgang
    end
  else Abzweigung nicht möglich
    SP-->>SV: new, Kontext mit ganzem Chatverlauf
    SV->>C: Lauf starten (mode new)
    C->>G: run(session new)
    G->>X: claude -p ... ohne --resume, Auftrag über stdin
    X-->>G: result
    G-->>C: Ausgang
  end
  C-->>SV: Ausgang (sessions.json und Chat-Datei unverändert)
```

**Prüfhinweise:** Unit: Tabellentests für REQ-031 bis REQ-034 (AC-REQ-031-01 bis -03, AC-REQ-032-01, AC-REQ-033-01, AC-REQ-034-01), REQ-027 (AC-REQ-027-01), REQ-022 (AC-REQ-022-02), `planSession` für jede Zeile der Tabelle, jede der vier Bedingungen der Abzweigung einzeln verletzt (v0.9) und die Beispiele (1) bis (5) (v0.10); `selectHistoryMessages` mit `not_sent`-Fragen, abgeleiteten Einträgen und Antworten jedes Status (H-11). Integration der Abzweigung: Testfälle F-FORK-01 bis F-FORK-09, der Chat-Fortsetzung: F-RES-01 bis F-RES-05 in Abschnitt 6. Integration: AC-REQ-036-01 (Text = vom simulierten Claude Code empfangene Kontextdatei), AC-REQ-036-02/-03, AC-REQ-013-01, AC-REQ-035-01.

### 2.9 F-09 Unterpunkt-Vorschläge

**Komponenten:** `suggestion-routes`, `PlanService`, `SuggestionService`, `parseSuggestions`, `SuggestionStore`, `AiRequestCoordinator`, `planSession`, `TreeEditService`; web-ui `SuggestionsPanel`.

**Endpunkte.**

| Methode und Pfad | Körper | Erfolg | Fehler |
|---|---|---|---|
| `POST /api/plans/:planId/nodes/:nodeId/suggestions/request` | `{}` | `202 {requestId}` | wie KI-Anfragen (Abschnitt 2.6) |
| `POST /api/plans/:planId/nodes/:nodeId/suggestions/accept` | `{items: [{suggestionId, title, objective}]}` (mind. 1) | `201 {created: [{nodeId, number, title}], tree, remaining}` | `422 {fields: [{field: "items[<i>].title", rule}]}` (nichts angelegt), `404 suggestion_not_found`, `404 node_not_found`, `409 plan_read_only`, `500 save_failed {createdCount}` |
| `POST /api/plans/:planId/nodes/:nodeId/suggestions/discard` | `{suggestionIds: string[]}` | `200 {remaining}` | `409 plan_read_only` |

**Anfordern (REQ-037).** Nach den Vorbedingungen werden die offenen Vorschläge dieses Knotens sofort verworfen (Lebensdauer „bis neue Vorschläge angefordert werden“), dann läuft die Anfrage mit Kontext und ganzem Chatverlauf: als Abzweigung der Chat-Sitzung des Knotens oder, wenn das nicht möglich ist oder Claude Code die Sitzung nicht kennt, in einer neuen einmaligen Sitzung (Sitzungsplanung und Rückfall in Abschnitt 2.8). Auftrag über `stdin` (in beiden Fällen gleich, nie im Systemtext):

```text
Suggest sub-items for the current node <number> <title>. Base them on the context and the previous conversation. Reply only with a JSON object in this form, without any other text:
{"suggestions":[{"title":"...","objective":"..."}]}
Suggest at least one sub-item. Each title has at most 200 characters.
```

**Antwort prüfen (`parseSuggestions`).** Text = `result` des Laufs; ein umschließender Codeblock ```` ```json ```` wird entfernt; geparst wird der Abschnitt vom ersten `{` bis zum letzten `}`. Verwertbar, wenn `suggestions` ein Array mit mindestens einem Eintrag ist und **jeder** Eintrag einen nach Trimmen nicht leeren `title` (string) hat; `objective` fehlt → `""`. Titel über 200 Codepunkte werden übernommen und erst bei der Übernahme geprüft. Sonst Ursache `unusable_result` (MSG-009), Baum unverändert. Verwertbare Vorschläge erhalten je eine `suggestionId` (ULID) und liegen in `SuggestionStore` (Instanz, in allen Fenstern sichtbar, REQ-071).

**Übernehmen (REQ-038, REQ-039).** Alle Einträge werden zuerst geprüft (`titleRule`); ein ungültiger → `422`, nichts angelegt („Accept all“ blockiert, A-UX-09). Dann in einem Schreibvorgang der `WriteQueue` je Eintrag ein Knoten hinter den vorhandenen Kindern in Reihenfolge der Einträge (`generateNKeysBetween(letztesKind?.position ?? null, null, n)`). Übernommene Vorschläge verlassen den Store. Scheitert das Schreiben nach *k* Knoten, bleiben diese angelegt (gültiger Baum), ihre Vorschläge sind entfernt, Antwort `500 save_failed {createdCount: k}`. Ein Vorschlag, der in einem anderen Fenster schon übernommen oder verworfen wurde → `404 suggestion_not_found`; das Fenster lädt den Knoten neu.

**Verwerfen (REQ-040)** ändert nur den Store; der Baum bleibt unverändert. Änderungen an Karten (Titel, Auftrag) bleiben bis zur Übernahme Eingaben des Fensters (`inputStore`).

**Lebensdauer** offener Vorschläge: bis Übernahme oder Verwerfen, neue Anforderung, Löschen des Knotens oder Beenden von Ramifold. Eine neue Anforderung verwirft alle offenen Vorschläge des Knotens **sofort**, sobald der Server sie annimmt (`202`), auch geänderte Karten, ohne Rückfrage und ohne Dialog (REQ-037; Design v0.3.1, KL-05, UI-005, FLOW-004). `web-ui` löscht dabei die Karteneingaben des Knotens im `inputStore`.

**Zustandsabbildung.**

| Zustand | Technisches Verhalten |
|---|---|
| UI-005.loading | Anfrage `kind: "suggest"` läuft: Laufanzeige im Knoten (UI-003), Panel noch nicht sichtbar |
| UI-005.default | `NodeDetailDto.suggestions` nicht leer; nach `ai_request_finished complete` lädt das auslösende Fenster den Knoten und öffnet das Panel |
| UI-005.empty | Liste leer nach Übernehmen/Verwerfen → Panel schließt, Toast „No suggestions left“ |
| UI-005.error | `failed` mit `unusable_result` → MSG-009; `failed` mit anderer Ursache → MSG-015 mit Ursachen-Kurztext, kein „Send again“; bei Ursache `not_authenticated` die Variante mit dem Schritt zur Anmeldung als Schlusssatz statt „Try again.“ (Design v0.4.6, H-01, AC-REQ-004-03); `aborted` („Stop“) → kein Banner; `409 agent_unavailable` → MSG-001; `409 ai_request_running` → MSG-003 |
| UI-005.validation | `titleRule` im Client je Karte; `422` gleich |
| UI-005.disabled / .permission | während `accept` „Accepting…“, Buttons deaktiviert |
| UI-005.success | `201` → Statusmeldung „Added <Nr> <Titel>“ |
| UI-005 read-only / server-down | Aktionen deaktiviert, Karten lesbar |

**Sequenz – Vorschläge anfordern und übernehmen (F-09).**

```mermaid
sequenceDiagram
  autonumber
  actor P as Planer
  participant W as web-ui
  participant API as suggestion-routes
  participant S as PlanService
  participant SS as SuggestionService
  participant C as AiRequestCoordinator
  participant G as AgentGateway
  participant T as TreeEditService

  P->>W: Suggest sub-items
  W->>API: POST /api/plans/{planId}/nodes/{nodeId}/suggestions/request
  API->>S: requestSuggestions()
  S->>SS: requestSuggestions()
  SS->>C: Vorbedingungen, offene Vorschläge verwerfen, Lauf starten
  API-->>W: 202 {requestId} (UI-005.loading)
  C->>G: run(kind suggest, Sitzung nach 2.8: Abzweigung oder einmalig, ggf. ein Rückfall)
  alt Antwort verwertbar
    G-->>SS: result text
    SS->>SS: parseSuggestions, Store füllen
    C-->>W: ai_request_finished complete
    W->>API: GET /api/plans/{planId}/nodes/{nodeId}
    W-->>P: UI-005.default
  else keine verwertbare Liste
    C-->>W: ai_request_finished failed unusable_result (MSG-009)
  else Fehler oder Abbruch
    C-->>W: ai_request_finished failed (MSG-015) oder aborted (kein Banner)
  end
  P->>W: Accept all
  W->>API: POST /api/plans/{planId}/nodes/{nodeId}/suggestions/accept {items}
  API->>S: acceptSuggestions()
  S->>SS: accept()
  alt ein Titel ungültig
    API-->>W: 422 validation_failed (UI-005.validation)
  else
    SS->>T: Knoten nacheinander anlegen (ein Schreibauftrag)
    API-->>W: 201 {created, tree, remaining}
  end
```

**Prüfhinweise:** AC-REQ-037-01 bis -03 (-01 zusätzlich als Abzweigung, F-FORK-01), AC-REQ-038-01/-02, AC-REQ-039-01/-02, AC-REQ-040-01/-02, AC-REQ-028-04, AC-REQ-004-03 (Szenario `not_authenticated` bei „Suggest sub-items“: MSG-015 genau im Wortlaut von Design v0.4.6), AC-REQ-069-03; Unit `parseSuggestions` (Codeblock, leeres Array, fehlender Titel, Zusatztext).

### 2.10 F-10 Zusammenfassung und KI-Entwürfe

**Komponenten:** `summary-routes`, `ai-request-routes` (Abbruch, 2.6; v0.27), `PlanService`, `SummaryService`, `AiDraftStore`, `EditLockRegistry`, `AiRequestCoordinator`, `planSession`; web-ui `SummarizeAction` (v0.25), `ResultSection`, `ResultEditor`, `ReplaceDraftDialog`, `inputStore` (`needsReplaceConfirmation`, v0.25), `windowStore` (eigene Anfragen, v0.25), `ownSummaryEnd` (v0.25), `planViewStore` (`showsNode`, `close`; v0.25 überarbeitet), `WorkspaceScreen`, `Banner`.

**Endpunkt.** `POST /api/plans/:planId/nodes/:nodeId/summary/request` mit `{replaceConfirmed: boolean}` → `202 {requestId}`; Format unverändert. Zusätzliche Vorbedingungen (Schritt 2 in Abschnitt 2.6), **Serverregel nach Option E (v0.25, Cross-Check MAR-1902):** Jede Seite prüft, was sie selbst kennt.
1. Sperre `other_window` → `409 result_locked {reason: "other_window"}` (REQ-071).
2. Ein KI-Entwurf besteht und `replaceConfirmed` ist nicht `true` → `409 replace_confirmation_required` (REQ-073 Regel 2). So bleibt der KI-Entwurf auch dann geschützt, wenn das Fenster ihn noch nicht kennt.
3. Hält **dieses** Fenster die Sperre (`mine`, also eine Ergebnisbearbeitung), ist das **kein** Grund für ein `409`. Den Text der Bearbeitung kennt nur das Fenster (2.0 „Fenster-lokale Eingaben“); deshalb entscheidet nur das Fenster, ob sie ungespeichert ist und UI-010 braucht (`needsReplaceConfirmation`, 2.5 „Begriffe“).

`web-ui` sendet `replaceConfirmed: true` nur nach „Summarize and replace“ in UI-010, sonst `false`. Bis v0.24 verlangte Regel 3 bei eigener Sperre ebenfalls `replaceConfirmed: true`. Bei einem Direktstart aus UI-004 hält das Fenster aber immer die Sperre, der Server hätte ihn also abgewiesen. Verworfen (Option A): die alte Regel behalten und bei „nichts Ungespeichertes“ trotzdem `true` senden. Damit schaltete ein Fenster mit veralteter Sicht auch den Schutz des KI-Entwurfs aus Regel 2 ab.
*Stand auf `main` (Codeabgleich, `983ffdd`):* `SummaryService` prüft schon nur Regel 2; `web-ui` öffnet UI-010 über `ResultSection` (#132, PR #241). Regel 1 kommt mit der Fenstersperre (#136, 2.5); #136 fügt für `mine` keine Prüfung hinzu.

**Auslösen (`SummarizeAction`, v0.25, Design v0.4.7 UI-003, UI-004, UI-010, FLOW-005).** Die Schaltfläche „Summarize with AI“ (Symbol `summarize`, Text sichtbar) steht in UI-003 im Abschnitt „Result“ (`ResultSection`) und in UI-004 in der Fußleiste rechts neben „Discard draft“ (`ResultEditor`). Beide hängen dieselbe Einheit `SummarizeAction` ein. Sie erhält den Knoten, `aiDraft` aus `NodeDetailDto` und `edit`, den Eintrag des Fensters für den Knoten (UI-004; in UI-003 immer `null`, weil ein Knoten mit Eintrag UI-004 zeigt). Ablauf beim Aktivieren:
1. *Keine Anfrage:* Die Schaltfläche ist `aria-disabled` und fokussierbar, wenn das Vorhaben read-only ist (MSG-005 steht schon) oder das Fenster server-down ist; das Aktivieren bewirkt dann nichts. Läuft eine KI-Anfrage der Instanz (`windowStore.aiRequest !== null`), auch die Zusammenfassung dieses Knotens (UI-004.disabled, unten), ist sie ebenfalls `aria-disabled`, und das Aktivieren zeigt MSG-003 (wie UI-003.disabled, 2.7; Design UI-004 `disabled`: „‚Summarize with AI‘ erklärt per MSG-003“). Eine zweite Anfrage vor der Antwort auf die erste verhindert die Einheit selbst (Doppelklick).
2. *Datenabfluss-Hinweis:* Ist er nicht bestätigt (`consentConfirmed === false`), öffnet UI-009 im Bestätigungsmodus, und die Aktion „Summarize with AI“ wird gemerkt (2.11). „Continue“ → weiter mit Schritt 3; „Cancel“/ESC → nichts. UI-009 kommt also **vor** UI-010 (Design: „davor UI-009 (wie bei Send)“).
3. *Dialogregel:* `needsReplaceConfirmation(aiDraft, edit)`. Ist das Ergebnis `true`, öffnet UI-010 (`ReplaceDraftDialog`) mit dem Fokus auf „Keep my draft“. „Summarize and replace“ → Schritt 4 mit `replaceConfirmed: true`; „Keep my draft“/ESC → keine Anfrage, nichts ändert sich (AC-REQ-073-03). Ist das Ergebnis `false`, folgt Schritt 4 sofort mit `replaceConfirmed: false` (Direktstart): bei leerem Feld (UI-004.empty oder geleertes Feld) und bei unverändertem Text ohne KI-Entwurf des Knotens.
4. *Anfrage:* `POST …/summary/request`. Auf `202` folgt `windowStore.ownRequestStarted(requestId, {kind: "summarize", planId, nodeId})`; die Ansicht bleibt (UI-004 im Zustand `disabled`; UI-003 im Zustand `summarizing`, Absatz „UI-003 während der Anfrage“ unten, v0.27).
5. *Rückfälle:* `409 consent_required` → UI-009 wie in Schritt 2. `409 replace_confirmation_required` (KI-Entwurf, den das Fenster noch nicht kannte) → UI-010 wie in Schritt 3, danach mit `replaceConfirmed: true`.
6. *Andere Fehler* zeigt die Ansicht als Banner (UI-003.error bzw. UI-004.error, Zuordnung 2.0): `409 ai_request_running` → MSG-003; `409 agent_unavailable` → MSG-001; `409 plan_read_only` → MSG-005 (Zustand read-only); `404 node_not_found` (Knoten in einem anderen Fenster gelöscht) → MSG-004; `500 save_failed` (Dateien des Laufs, 2.6) und `500 internal_error` → MSG-002; Netzwerkfehler → server-down (MSG-013); `409 result_locked other_window` → MSG-011 (nur aus UI-003, siehe unten). Die Fehlerspalte der Aktion im Design nennt MSG-004 und MSG-002 nicht. Beide gibt es aber als Zustand UI-004.error, das Design muss sich dafür nicht ändern (Cross-Check MAR-1902, Hinweis). Der Eintrag im `inputStore` bleibt in jedem Fall unverändert.
7. *Fokus:* Schließt UI-010 (jede Wahl) oder UI-009, geht der Fokus zurück auf „Summarize with AI“ der Ansicht, aus der der Dialog geöffnet wurde. Dafür hält `SummarizeAction` die Referenz auf ihre Schaltfläche. Nach dem Start bleibt der Fokus dort; die Schaltfläche ist dann `aria-disabled`, aber fokussierbar. „Stop“ bekommt den Fokus nicht automatisch, damit Enter am Auslöser nicht sofort abbricht (Design v0.4.8); er ist der nächste Tab-Stopp. Den Fokus nach dem Ende regelt der Absatz „Wer was tut“ unter der Tabelle „Ende im auslösenden Fenster“.

**Aus UI-004 kommt kein `409 result_locked other_window`** (Cross-Check MAR-1902, Frage 4). UI-004 öffnet erst nach `POST …/result-lock` mit `mine` (2.5). Die Sperre endet nur durch Speichern, „Discard draft“, Löschen des Knotens oder 2 s nach dem Ende des SSE-Stroms; danach ist das Fenster endgültig server-down (2.2). Eine Zusammenfassung ändert die Sperre nicht, `summaryRunning` ist ein eigenes Kennzeichen. UI-004 braucht deshalb MSG-011 nicht; wurde der Knoten in einem anderen Fenster gelöscht, kommt `404 node_not_found` (MSG-004). Das gilt ab #136; bis dahin gibt es keine Fenstersperre (Stand auf `main`, oben).

**Sitzung:** wie bei Vorschlägen nach Abschnitt 2.8 (Abzweigung der Chat-Sitzung oder neue einmalige Sitzung, höchstens ein Rückfall).

**Auftrag über `stdin`** (in beiden Fällen gleich, nie im Systemtext):

```text
Write the result of the current node <number> <title> as Markdown. Base it on the context, especially the fixed plans of the direct children, and on the previous conversation. Reply only with the result text, without an introduction.
```

**Während der Anfrage** gilt für den Knoten `summaryRunning`: `resultLock` ist für alle Fenster `summary_running`, `POST …/result-lock` und `POST …/results` liefern `409 result_locked {reason: "summary_running"}`. Vorhandener KI-Entwurf und Ergebnisbearbeitung bleiben unverändert (REQ-073 Regel 3): Der Client fasst den Eintrag im `inputStore` während der Anfrage nie an.

**UI-004 während der Anfrage (Zustand `disabled`, v0.25, Design v0.4.7 UI-004 `disabled`, `summarizing.png`).** Zeigt ein Fenster UI-004 eines Knotens, für den eine Zusammenfassung läuft, ist UI-004 im Zustand `disabled`. Die Quelle ist nur der Zustand des Fensters, nie der Komponentenzustand von `WorkspaceScreen`: `windowStore.summaryRunningIn(planId, nodeId)` ist wahr, wenn `windowStore.aiRequest` eine Zusammenfassung dieses Knotens ist (aus `connected` und `ai_request_started`) oder wenn dieses Fenster eine eigene Zusammenfassung dieses Knotens nach der `202`-Antwort noch nicht beendet hat. So gilt `disabled` ab der `202`-Antwort, auch wenn `ai_request_started` später kommt, und erscheint wieder, wenn der Planer den Knoten während der Anfrage erneut öffnet. Darstellung:
- Feld „Result (Markdown)“ nur lesbar (`aria-readonly`, Text markierbar), die Vorschau läuft mit; Text unverändert (AC-REQ-073-06).
- „Save as concept“, „Save as fixed plan“, „Discard draft“ und „Summarize with AI“ sind `aria-disabled` und fokussierbar. Das Aktivieren bewirkt nichts; nur „Summarize with AI“ zeigt MSG-003 (Schritt 1 oben).
- Strg/Cmd+S hat keine Wirkung: kein Speicherversuch, kein Banner. Der Server würde `409 result_locked {reason: "summary_running"}` liefern.
- Statt des Entwurfshinweises steht das Laufanzeige-Banner: `Banner` mit Art `running` (2.16, `role="status"`, Symbol `ai-running`) und dem Text `messages["UI-004.summaryRunning"]` „AI request running in <Nr> <Titel>. A summary is being created. The draft stays untouched until it arrives.“. Die Schaltfläche „Stop“ (Symbol `stop`, Text sichtbar) steht im Banner, aber nur, wenn die Anfrage eine eigene dieses Fensters ist (ab #136 immer, weil nur das Fenster mit der Sperre für den Knoten zusammenfassen kann). Seit v0.27 erkennt das Fenster das an `windowStore.ownSummaryIn(planId, nodeId)` (liefert die `requestId` ab der `202`-Antwort; gleichbedeutend mit `isOwnRequest` der laufenden Zusammenfassung). „Stop“ ist dieselbe Schaltfläche mit demselben Ablauf wie „Stop“ im Banner von `UI-003.summarizing` (Absatz „UI-003 während der Anfrage“ unten; Design v0.4.8 UI-004 `disabled`): `ResultEditor` erhält `onStop` von `WorkspaceScreen`, das `POST /api/ai-requests/:requestId/abort` (2.6) sendet. `404 ai_request_not_found` (die Anfrage ist gerade zu Ende) zeigt nichts.
- Die Baumzeile zeigt „AI running“ (2.7, 2.16).
- read-only: „Stop“ bleibt bedienbar wie in UI-003 (Design v0.4.8: „Zustände `read-only` und `server-down` wie dort“).
- server-down hat Vorrang (2.2, v0.27 nach Design v0.4.8): MSG-013; das Laufanzeige-Banner verschwindet mit der Erkennung, wie in UI-003 (AL-12); alle Aktionen sind `aria-disabled`; das Feld bleibt nur lesbar und markierbar, der Text unverändert. Bis v0.26 blieb das Banner mit deaktiviertem „Stop“ stehen.

**UI-003 während der Anfrage (Zustand `summarizing`, v0.27, Design v0.4.8 `UI-003.summarizing`, `summarizing.png`).** `ResultSection` zeigt für den gewählten Knoten eine von drei Formen der Laufanzeige, direkt unter der Kopfzeile des Abschnitts „Result“ und über dem Ergebnistext. Quelle ist nur der Zustand des Fensters (`windowStore`), nie ein Komponentenzustand:

| Bedingung (in dieser Reihenfolge) | Laufanzeige | Fundstelle im Design |
|---|---|---|
| Fenster server-down (`windowStore.connection === "server_down"`) | keine (MSG-013 erklärt den Zustand; keine Einzelmeldung) | UI-003 `server-down`, AL-12 |
| `windowStore.ownSummaryIn(planId, nodeId)` liefert eine `requestId` (eigene Zusammenfassung dieses Knotens, ab der `202`-Antwort bis zu ihrem Ende) | **Banner mit „Stop“** (`UI-003.summarizing`) | UI-003 Zeile „Laufanzeige der Zusammenfassung“, Zustand `summarizing` |
| `windowStore.summaryRunningIn(planId, nodeId)` (Zusammenfassung dieses Knotens aus einem anderen Fenster) | **Kurzform** „AI request running in <Nr> <Titel>“ (`UI-003.aiRequestRunning`, Symbol `ai-running`, `role="status"`, wie auf `main`), ohne „Stop“ | UI-003 Zeile „Laufanzeige in anderen Fenstern“ (CC-07), AL-10 |
| sonst | keine | – |

- *Banner:* `Banner` mit Art `running` (2.16: Info-Fläche, Symbol `ai-running` in `info-text`, `role="status"`) und dem Text `messages["UI-003.summaryRunning"](number, title)` „AI request running in <Nr> <Titel>. A summary is being created. The saved result stays untouched until it arrives.“ (Wurzel ohne Nummer wie `UI-003.aiRequestRunning`). Rechts im Banner die Schaltfläche „Stop“ (Symbol `stop`, sichtbarer Text `messages["UI-003.stop"]` = zugänglicher Name, wie „Stop“ in der Chat-Laufanzeige). Darunter der Ergebnistext unverändert und nur lesbar, bei „No result yet“ der Text „No result yet.“. Im Chat erscheint keine zweite Laufanzeige (`shownChatEntries` zeigt nur Chat-Anfragen, 2.7).
- *Aktionen:* „Edit result“ und „Summarize with AI“ sind `aria-disabled` und fokussierbar; nur „Summarize with AI“ zeigt beim Aktivieren MSG-003, „Edit result“ bewirkt nichts (wie bisher, 2.5; AL-11). „Send“ und „Suggest sub-items“ wie UI-003.disabled (2.7). Die Baumzeile zeigt „AI running“.
- *Nur im auslösenden Fenster und nur im laufenden Knoten:* Das Banner hängt an `ResultSection` des gewählten Knotens. Wählt der Planer einen anderen Knoten, ist es dort nicht zu sehen (die deaktivierten Schaltflächen erklären per MSG-003, was läuft); beim Zurückkehren steht es wieder, solange `ownSummaryIn` die Anfrage liefert. Ein neu geladenes Fenster ist ein neues Fenster (neue `windowId`) und zeigt die Kurzform.
- *„Stop“:* `ResultSection` erhält `onStop` von `WorkspaceScreen`, gesetzt genau dann, wenn `ownSummaryIn(planId, nodeId)` eine `requestId` liefert, sonst `null`; das Banner steht nur mit `onStop`. `WorkspaceScreen` ist die eine Stelle für den Abbruch, für Chat, Vorschläge und Zusammenfassung (UI-003 und UI-004): `POST /api/ai-requests/:requestId/abort` mit `{}` (2.6). `200` und `404 ai_request_not_found` zeigen nichts; ein Netzwerkfehler setzt über `ApiClient` den Zustand server-down (2.2), ohne Einzelmeldung. Auf das Ende `aborted` folgt `ai_request_finished` an alle Fenster; danach verschwindet das Banner, weil `ownSummaryIn` keine Anfrage mehr liefert. Ergebnis, Status, KI-Entwurf und eine Ergebnisbearbeitung bleiben unverändert; kein Banner, kein Toast, kein Chat-Eintrag, kein MSG-016 (Tabelle „Ende im auslösenden Fenster“, Zeile `aborted`). Ein zweiter Klick oder ein Klick nach dem Ende bewirkt nichts. Kommt der Entwurf im Moment des Klicks an, gilt, was zuerst eintrat: Der Abbruch nach dem Ende des Laufs ist ohne Wirkung (Vertrag `AgentPort.abort`, 2.6), `ownSummaryEnd` öffnet UI-004 mit dem KI-Entwurf.
- *Fokus:* vor dem Abbruch nach „Auslösen“ Schritt 7; nach dem Ende nach „Wer was tut“ unten (in UI-003 nur, wenn der Fokus verloren ging).
- *read-only:* „Stop“ bleibt bedienbar; er gehört nicht zu den ändernden Aktionen (2.12), und der Abbruch-Endpunkt prüft kein read-only. Das Banner ist in diesem Zustand nur zu sehen, wenn die Zusammenfassung vor der Erkennung gestartet wurde; neue lassen sich nicht starten (Schritt 1).
- *server-down:* Mit der Erkennung verschwindet die Laufanzeige (Tabelle oben); das Ergebnis bleibt wie geladen. Löst erst der Klick auf „Stop“ die Erkennung aus (Netzwerkfehler), erscheint nur MSG-013. Weil das Banner mit der Erkennung verschwindet, gibt es kein sichtbares, deaktiviertes „Stop“ (AL-12).
- *Übergang:* Kommt `ai_request_started` ausnahmsweise vor der `202`-Antwort an, zeigt das auslösende Fenster bis zur `202`-Antwort die Kurzform und danach das Banner. Das ist hingenommen (lokal, Bruchteile einer Sekunde); in der Regel kommt die `202`-Antwort zuerst (2.6 Schritt 7).

**Ende auf dem Server.**
- Vollständig und `result` nach Trimmen nicht leer → `AiDraftStore.set(planId, nodeId, {draftId, content, createdAt})` ersetzt einen vorhandenen KI-Entwurf. Ergebnisstatus und Chat bleiben unverändert (AC-REQ-041-02).
- Leer → `failed`, `unusable_result`; Fehler oder Abbruch → `failed` bzw. `aborted`. In allen drei Fällen bleibt alles unverändert (AC-REQ-041-03, AC-REQ-021-02).

**Ende im auslösenden Fenster (v0.25, fensterweit; Design v0.4.7 UI-004 „Erneut öffnen“ und `disabled`; Sichtbarkeit überarbeitet nach FIND-041).** Das Fenster erkennt das Ende seiner eigenen Anfrage in `windowStore` (4.3), auch wenn `ai_request_finished` vor der `202`-Antwort ankommt. Die Einheit `ownSummaryEnd`, die `App` einmal beim Start registriert, behandelt das Ende einer eigenen Zusammenfassung, gleich welcher Screen eingehängt ist. Das ist nötig, weil `WorkspaceScreen` in der Vorhabenliste nicht eingehängt ist; bis v0.24 und auf `main` (#131) lag die Behandlung dort. Den Ablauf zeigt die Sequenz „Ende im auslösenden Fenster“ am Ende dieses Abschnitts.

*Fenster zeigt den Knoten* (v0.25 überarbeitet, FIND-041). Das ist die einzige Definition; alle Stellen der Spezifikation, die davon sprechen, meinen sie (2.5, 2.7, 2.10, 4.3, 7.3, 9 und das Delta-Briefing).
- `planViewStore.showsNode(planId, nodeId)` ist wahr genau dann, wenn `planViewStore.planId === planId` und `planViewStore.selectedNodeId === nodeId`. Für den gewählten Knoten zählen UI-003, UI-004 und „Loading node…“ gleich. Ob der Browser-Tab vorn liegt, zählt nicht. Keine andere Einheit vergleicht die Felder selbst.
- Ohne geöffnetes Vorhaben ist `planViewStore` im Zustand „kein Vorhaben“ (`planId` und `selectedNodeId` sind `null`). Dafür ruft `WorkspaceScreen` beim Aushängen `planViewStore.close()` auf (2.4 „Verlassen des Vorhabens“). In der Vorhabenliste ist `showsNode` deshalb für jeden Knoten falsch, auch für den zuletzt gewählten. Beim Öffnen eines Vorhabens bleibt es falsch, bis `setLoaded` die Wurzel wählt oder der Planer einen Knoten wählt. Bis zu dieser Überarbeitung nannte die Spezifikation keinen Zustand „kein Vorhaben“. Auf `main` setzt nur `startLoading` beim Öffnen `planId` neu, keine Methode setzt es zurück. Nach „Projects“ behielte das Fenster also den zuletzt gewählten Knoten und führte in der Vorhabenliste den Zweig „zeigt den Knoten“ aus.
- *Aufruf und Zeitpunkt:* `close()` steht in der Bereinigung eines eigenen `useLayoutEffect` ohne Abhängigkeiten in `WorkspaceScreen`. In der Bereinigung des Ladeeffekts darf der Aufruf nicht stehen: Sie läuft auch beim Wechsel von `connected` und darf den Baum bei server-down nicht leeren. Zwischen Routenwechsel und Aushängen verarbeitet das Fenster kein Ereignis des SSE-Stroms. Die Route kommt über `useSyncExternalStore` (4.3 `router`), dessen Aktualisierung React synchron rendert, und die Bereinigung eines `useLayoutEffect` läuft synchron beim Aushängen. Beim Wechsel zu einem anderen Vorhaben läuft sie vor `startLoading` des neuen `WorkspaceScreen`.
- *Zeitpunkt der Prüfung:* `ownSummaryEnd` fragt `showsNode` beim Ende, vor dem ersten Aufruf an den Server. Im Zweig „zeigt den Knoten“ fragt es nach dem Laden noch einmal. Hat der Planer den Knoten inzwischen verlassen, gilt ab dort die rechte Spalte der Tabelle; eine eben geholte Sperre gibt das Fenster wieder frei.
- *Verworfen:* „zeigt den Knoten“ aus der Route und der Auswahl abzuleiten, ohne den Zustand zurückzusetzen. Dann bliebe der alte Stand im Speicher. Beim Zurückkehren ins Vorhaben gälte bis `startLoading` wieder die alte Auswahl, und es gäbe zwei Quellen für dieselbe Frage.

| Ausgang (`ai_request_finished`) | Fenster zeigt den Knoten (`showsNode` wahr) | Fenster zeigt ihn nicht (`showsNode` falsch: anderer Knoten, Vorhabenliste, anderes Vorhaben) |
|---|---|---|
| `complete` | *Mit Eintrag* (Start aus UI-004, Sperre `mine`): KI-Entwurf laden (`GET …/nodes/:nodeId`). Der Eintrag wird zu `{text: content, basis: "ai_draft", aiDraftId: draftId, originalText: content}`, danach `planViewStore.setNode`. *Ohne Eintrag* (Start aus UI-003): zuerst die Sperre holen (`POST …/result-lock`), dann laden (`GET …/nodes/:nodeId`), damit `resultLock` im Detail den Stand nach dem Versuch zeigt. Bei `200` legt das Fenster den Eintrag ebenso an, danach `planViewStore.setNode`. Folge: UI-004 mit „AI draft, not saved yet“; `ResultEditor` wird neu eingehängt, weil sein Schlüssel `aiDraftId` enthält, und der Fokus geht ins Feld. Antwortet `POST …/result-lock` mit `409 result_locked`, legt das Fenster keinen Eintrag an. `setNode` mit dem geladenen Detail zeigt dann bei `other_window` UI-003.permission (MSG-011) und bei `summary_running` UI-003 mit Laufanzeige (2.5). *Sonderfälle:* Hat das Detail keinen KI-Entwurf mehr (nur möglich, wenn ein anderes Fenster ihn vor dem `POST …/result-lock` übernommen hat), gibt das Fenster eine eben geholte Sperre frei (`DELETE …/result-lock {discardAiDraftId: null}`) und legt keinen Eintrag an; ein vorhandener Eintrag bleibt unverändert. `404` → nichts (Knoten gelöscht, 2.4). Zeigt das Fenster den Knoten nach dem Laden nicht mehr, legt es keinen Eintrag an oder entfernt ihn und gibt die Sperre frei wie rechts | *Mit Eintrag:* Eintrag entfernen und die eigene Sperre freigeben (`DELETE …/result-lock {discardAiDraftId: null}`). Ein Fehler wird nicht angezeigt; der Server gibt die Sperre spätestens mit dem Fensterende frei. *Ohne Eintrag* (Start aus UI-003): nichts. Das Fenster sendet weder `POST …/result-lock` noch `GET …/nodes/:nodeId`. Beim nächsten Öffnen zeigt der Knoten UI-003 mit „There is an unsaved AI draft for this node.“ (`aiDraft !== null`, `resultLock === "free"`), und andere Fenster sind nicht gesperrt (REQ-071) |
| `failed`, `reason: null` (auch `unusable_result`) | Eintrag unverändert; MSG-016 als Banner der Ansicht (UI-004.error oben im Arbeitsbereich bzw. UI-003.error), `role="alert"`; in UI-004 wieder bearbeitbar mit dem Entwurfshinweis wie vor der Anfrage (AC-REQ-073-06); Fokus in UI-004 auf „Summarize with AI“, in UI-003 nur, wenn er verloren ging (v0.27, „Wer was tut“) | Eintrag unverändert, keine Meldung; der Knoten öffnet später wie vorher, mit Eintrag also UI-004 mit dem unveränderten, bearbeitbaren Text |
| `aborted` („Stop“) | Eintrag unverändert, kein Banner, wieder bearbeitbar (AC-REQ-073-07); in UI-003 Ergebnis wie vor der Anfrage, das Banner von `UI-003.summarizing` verschwindet (AC-REQ-021-02, v0.27); Fokus wie bei `failed` | wie bei `failed` |
| `reason: "node_deleted"` | MSG-004 (2.0); der Text bleibt zum Kopieren (UI-004.error) | Eintrag unverändert, keine Meldung |

Wer was tut: `ownSummaryEnd` entscheidet über den Eintrag, die Sperre und das Laden des KI-Entwurfs. Ob das Fenster den Knoten zeigt, fragt es nur über `planViewStore.showsNode`. Bei `failed` und bei `reason: "node_deleted"` setzt es `windowStore.summaryFailure = {planId, nodeId, cause, reason}`, aber nur, wenn `showsNode` wahr ist. `WorkspaceScreen` zeigt daraus für den gewählten Knoten MSG-016 bzw. bei `node_deleted` MSG-004 und setzt den Zustand beim Wechsel des Knotens und bei einer neuen Anfrage zurück. `SummarizeAction` setzt bei `failed` und `aborted` ihres Knotens den Fokus auf ihre Schaltfläche, sofern sie eingehängt ist, und zwar (v0.27, Design v0.4.8):
- *in UI-004* (eingehängt von `ResultEditor`) immer, wie bisher (Design UI-004 `disabled`: „Fokus auf ‚Summarize with AI‘“, auch nach „Stop“);
- *in UI-003* (eingehängt von `ResultSection`) nur, wenn der Fokus mit dem Banner von `UI-003.summarizing` verloren ging (Design UI-003 Zeile „Stop“: „wenn er auf ‚Stop‘ lag oder durch das Verschwinden des Banners verloren ginge; lag er woanders, z. B. im Message-Feld, bleibt er dort“; ebenso bei Fehler). Prüfung: nach dem Rendern, in dem das Banner verschwunden ist (z. B. in einem `useLayoutEffect` nach dem Ende), ist `document.activeElement` `null` oder `document.body`. Dann setzt sie den Fokus auf ihre Schaltfläche, sonst nicht. Denselben Weg nimmt sie, wenn das Fenster während einer eigenen Zusammenfassung ihres Knotens server-down wird und das Banner dadurch verschwindet (AL-12).

Andere Fenster markieren den Knoten wie bisher bei jedem `complete` als „Draft“ und laden ihn neu, wenn sie ihn zeigen (`WorkspaceScreen`, `planViewStore.showsNode`).

**KI-Entwurf (REQ-073).** Gehört zur Instanz, in jedem Fenster sichtbar (`NodeDetailDto.aiDraft`, `TreeNodeDto.hasAiDraft`). Endet durch Speichern oder Verwerfen einer Ergebnisbearbeitung mit `basis: "ai_draft"` und passender `aiDraftId` (Abschnitt 2.5), Ersetzen, Löschen des Knotens, Beenden von Ramifold. Das Entfernen eines Eintrags nach „Ende im auslösenden Fenster“ (oben) betrifft nur die Ergebnisbearbeitung, nie den KI-Entwurf (`discardAiDraftId: null`).

**Zustandsabbildung.**

| Zustand | Technisches Verhalten |
|---|---|
| UI-010.default | Client (v0.25): `needsReplaceConfirmation(aiDraft, edit)` ist `true` (2.5 „Begriffe“, einschließlich D-1), geöffnet aus UI-003 (`edit = null`, also nur bei KI-Entwurf) oder aus UI-004; nach UI-009, falls der Hinweis unbestätigt ist; Fokus auf „Keep my draft“. „Summarize and replace“ → Anfrage mit `replaceConfirmed: true`; „Keep my draft“/ESC → nichts. Danach Fokus zurück auf „Summarize with AI“ der Ursprungsansicht, die Ansicht bleibt (UI-004 bzw. UI-003). Rückfall: `409 replace_confirmation_required` öffnet UI-010 ebenso |
| UI-010 read-only | „Summarize and replace“ deaktiviert |
| UI-004 Aktion „Summarize with AI“ (v0.25) | `SummarizeAction` in der Fußleiste (Absatz „Auslösen“). Direktstart ohne UI-010, wenn `needsReplaceConfirmation` `false` liefert (leeres Feld; unveränderter Text ohne KI-Entwurf) |
| UI-004 „AI draft, not saved yet“ | nach `complete` im auslösenden Fenster, wenn es den Knoten zeigt (`planViewStore.showsNode`, auch nach dem Laden; Tabelle „Ende im auslösenden Fenster“) |
| UI-004.disabled | `windowStore.summaryRunningIn(planId, nodeId)` (Absatz „UI-004 während der Anfrage“): Feld `aria-readonly`, Aktionen `aria-disabled`, Banner `running` mit „Stop“ nur bei eigener Anfrage (`ownSummaryIn`, v0.27), Strg/Cmd+S ohne Wirkung; read-only: „Stop“ bedienbar; server-down: Banner entfällt (v0.27, AL-12); Ende nach Tabelle „Ende im auslösenden Fenster“ |
| UI-003.summarizing (v0.27) | `windowStore.ownSummaryIn(planId, nodeId)` liefert eine `requestId` und das Fenster ist nicht server-down (Absatz „UI-003 während der Anfrage“): Banner `running` mit `UI-003.summaryRunning` und „Stop“ unter der Abschnittskopfzeile, Ergebnistext unverändert und nur lesbar, „Edit result“ und „Summarize with AI“ `aria-disabled`, Baumzeile „AI running“. Ende: `complete` → UI-004 mit „AI draft, not saved yet“; `failed` → MSG-016; `aborted` → kein Banner, Ergebnis wie vor der Anfrage (Tabelle „Ende im auslösenden Fenster“). Andere Fenster: Kurzform ohne „Stop“ (AL-10) |
| UI-003 nach dem Ende anderswo (v0.25) | Eintrag entfernt und Sperre frei bzw. (Start aus UI-003) nie geholt → Hinweis „There is an unsaved AI draft for this node.“ mit „Review AI draft“ (2.5) |
| UI-003.permission nach dem Ende (Start aus UI-003, v0.25 überarbeitet) | Knoten sichtbar, `POST …/result-lock` → `409 result_locked other_window`: kein Eintrag, das danach geladene Detail zeigt MSG-011 |
| UI-003.error / UI-004.error (Zusammenfassung) | nur, wenn das auslösende Fenster den Knoten beim Ende zeigt (`planViewStore.showsNode`; v0.25); `failed` → MSG-016 mit Ursachen-Kurztext; bei Ursache `not_authenticated` die Variante mit dem Schritt zur Anmeldung als Schlusssatz statt „Try again.“ (Design v0.4.6, H-01, AC-REQ-004-03); leere oder unbrauchbare Zusammenfassung → MSG-016 mit Kurztext von `unusable_result`; `aborted` („Stop“) → kein Banner; nie „Send again“. KI-Entwurf, Ergebnisbearbeitung und gespeichertes Ergebnis unverändert und wieder bearbeitbar |

**Sequenz – Zusammenfassung aus UI-003 oder UI-004, mit Ersetzen oder Direktstart (F-10, v0.25).**

```mermaid
sequenceDiagram
  autonumber
  actor P as Planer
  participant W as SummarizeAction
  participant WS as windowStore
  participant API as summary-routes
  participant S as PlanService
  participant SU as SummaryService
  participant L as EditLockRegistry
  participant G as AgentGateway
  participant D as AiDraftStore

  P->>W: Summarize with AI (UI-003 oder UI-004)
  opt Datenabfluss-Hinweis nicht bestätigt
    W-->>P: UI-009, nach Continue weiter
  end
  alt needsReplaceConfirmation liefert true
    W-->>P: UI-010, Fokus auf Keep my draft
    P->>W: Summarize and replace
    W->>API: POST /api/plans/{planId}/nodes/{nodeId}/summary/request {replaceConfirmed true}
  else nichts Ungespeichertes (Direktstart)
    W->>API: POST /api/plans/{planId}/nodes/{nodeId}/summary/request {replaceConfirmed false}
  end
  API->>S: requestSummary()
  S->>SU: requestSummary()
  alt Sperre other_window
    API-->>W: 409 result_locked other_window (MSG-011, nur aus UI-003)
  else KI-Entwurf ohne Bestätigung
    API-->>W: 409 replace_confirmation_required (UI-010, danach mit Bestätigung)
  else Sperre mine oder free
    SU->>L: summaryRunning setzen
    API-->>W: 202 {requestId}
    W->>WS: ownRequestStarted(requestId, summarize)
    W-->>P: UI-004.disabled bzw. UI-003.summarizing (Banner mit Stop)
    SU->>G: run(kind summarize, Sitzung nach 2.8: Abzweigung oder einmalig, ggf. ein Rückfall)
    alt Entwurf geliefert
      G-->>SU: result text
      SU->>D: KI-Entwurf ersetzen
      SU->>L: summaryRunning aufheben
    else Fehler, leer oder Stop
      SU->>L: summaryRunning aufheben
    end
    SU-->>WS: ai_request_finished complete, failed oder aborted (über WindowHub und SSE)
    Note over WS: Ende im Fenster nach Sequenz Ende im auslösenden Fenster (ownSummaryEnd)
  end
```

*Vereinfacht (v0.25 überarbeitet, FIND-042):* Nicht gezeigt sind der Rückfall `409 consent_required` (UI-009 wie Schritt 2), die übrigen Fehler aus „Auslösen“ Schritt 6 (2.0, 2.6) und der Weg des Ereignisses über `WindowHub` und `EventStreamClient`. Das Ende im Fenster zeigt die folgende Sequenz.

**Sequenz – Ende im auslösenden Fenster (F-10, v0.25 überarbeitet, FIND-041/FIND-042).**

```mermaid
sequenceDiagram
  autonumber
  actor P as Planer
  participant H as WindowHub
  participant WS as windowStore
  participant E as ownSummaryEnd
  participant PV as planViewStore
  participant IS as inputStore
  participant API as ramifold-server

  H-->>WS: SSE ai_request_finished {requestId, planId, nodeId, outcome, reason}
  WS->>E: onOwnRequestEnded(request kind summarize, end), auch vor der 202-Antwort
  E->>PV: showsNode(planId, nodeId)
  alt Knoten sichtbar (im geöffneten Vorhaben gewählt)
    alt complete, Eintrag vorhanden (Start aus UI-004, Sperre mine)
      E->>API: GET /api/plans/{planId}/nodes/{nodeId}
      API-->>E: 200 NodeDetailDto mit aiDraft
      E->>IS: Eintrag wird KI-Entwurf {text content, basis ai_draft, aiDraftId, originalText content}
      E->>PV: setNode(planId, detail)
      E-->>P: UI-004 mit AI draft, not saved yet, Fokus im Feld
    else complete, kein Eintrag (Start aus UI-003)
      E->>API: POST /api/plans/{planId}/nodes/{nodeId}/result-lock
      alt Sperre erhalten
        API-->>E: 200 {resultLock: mine}
        E->>API: GET /api/plans/{planId}/nodes/{nodeId}
        API-->>E: 200 NodeDetailDto mit aiDraft
        E->>IS: Eintrag anlegen wie oben
        E->>PV: setNode(planId, detail)
        E-->>P: UI-004 mit AI draft, not saved yet, Fokus im Feld
      else in anderem Fenster gesperrt
        API-->>E: 409 result_locked {reason: other_window}
        E->>API: GET /api/plans/{planId}/nodes/{nodeId}
        API-->>E: 200 NodeDetailDto mit resultLock other_window
        E->>PV: setNode(planId, detail)
        E-->>P: UI-003.permission (MSG-011), kein Eintrag
      end
    else failed oder reason node_deleted
      E->>WS: summaryFailure setzen
      WS-->>P: MSG-016 bzw. MSG-004 über WorkspaceScreen, Eintrag unverändert
    else aborted
      E-->>P: kein Banner, Eintrag unverändert und bearbeitbar
    end
  else Knoten nicht sichtbar (anderer Knoten, Vorhabenliste, anderes Vorhaben)
    alt complete und Eintrag vorhanden
      E->>IS: Eintrag entfernen
      E->>API: DELETE /api/plans/{planId}/nodes/{nodeId}/result-lock {discardAiDraftId: null}
      API-->>E: 200 {}
    else complete ohne Eintrag, failed, node_deleted oder aborted
      Note over E,API: kein Aufruf, kein POST result-lock, Eintrag unverändert
    end
  end
```

*Vereinfacht:* Nicht gezeigt sind die zweite Frage an `showsNode` nach dem Laden (danach gilt der Zweig „nicht sichtbar“, eine eben geholte Sperre wird freigegeben), `409 result_locked {reason: "summary_running"}` (wie `other_window`, aber UI-003 mit Laufanzeige), ein Detail ohne KI-Entwurf, `404` beim Laden und der Fokus durch `SummarizeAction`. Alle diese Fälle stehen in der Tabelle „Ende im auslösenden Fenster“. Zwischen `WindowHub` und `windowStore` liegt `EventStreamClient`.

**Sequenz – „Stop“ der Zusammenfassung (F-10, v0.27; `UI-003.summarizing` und UI-004.disabled).**

```mermaid
sequenceDiagram
  autonumber
  actor P as Planer
  participant R as ResultSection bzw. ResultEditor
  participant WSC as WorkspaceScreen
  participant API as ai-request-routes
  participant C as AiRequestCoordinator
  participant SU as SummaryService
  participant H as WindowHub
  participant WS as windowStore
  participant SA as SummarizeAction

  Note over R: Banner mit Stop nur bei ownSummaryIn(planId, nodeId)
  P->>R: Stop (Klick oder Tab und Enter)
  R->>WSC: onStop()
  WSC->>API: POST /api/ai-requests/{requestId}/abort {}
  alt Anfrage läuft noch
    API->>C: abort(requestId)
    C->>C: Lauf abbrechen (planner), SIGTERM, nach 3 s SIGKILL
    C->>SU: Ende aborted, kein KI-Entwurf
    SU->>SU: summaryRunning aufheben
    C->>H: ai_request_finished aborted (alle Fenster)
    H-->>WS: SSE ai_request_finished
    API-->>WSC: 200 {}
    WS-->>R: ownSummaryIn liefert null, Banner verschwindet
    WS->>SA: onOwnRequestEnded (aborted)
    SA->>SA: Fokus nach Wer was tut (UI-003 nur bei verlorenem Fokus, UI-004 immer)
  else Anfrage schon zu Ende
    API-->>WSC: 404 ai_request_not_found (keine Anzeige)
  else Ramifold läuft nicht mehr
    API--xWSC: Netzwerkfehler
    WSC->>WS: server-down über ApiClient
    WS-->>R: Laufanzeige verschwindet, MSG-013, keine Einzelmeldung
  end
```

*Vereinfacht:* Nicht gezeigt sind `PlanService.abortAiRequest` zwischen Route und Koordinator (delegiert ohne eigene Regel, 2.15), `ownSummaryEnd` (Zeile `aborted`: kein Aufruf an den Server, Eintrag unverändert), `EventStreamClient` zwischen `WindowHub` und `windowStore` und die Kurzform in anderen Fenstern, die mit `ai_request_finished` verschwindet.

**Prüfhinweise:** AC-REQ-041-01 bis -03 (-01/-02 zusätzlich als Abzweigung, F-FORK-01/-02), AC-REQ-021-02, AC-REQ-073-01 bis -07, AC-REQ-071-08, AC-REQ-004-03 (Szenario `not_authenticated` bei „Summarize with AI“: MSG-016 genau im Wortlaut von Design v0.4.6). Seit v0.25: AC-REQ-073-02/-03/-04/-06/-07 auch mit Auslösen aus UI-004, Direktstart, UI-004.disabled, Ende anderswo und Serverregel nach Option E (F-SUM-01 bis F-SUM-15 in Abschnitt 6; F-SUM-09 geteilt in F-SUM-09a/09b). Seit der Überarbeitung (FIND-041) dazu Unit-Tests `plan-view-store.test.ts` (`close`, `showsNode`) und `own-summary-end.test.ts` (jede Zelle der Tabelle „Ende im auslösenden Fenster“). Seit v0.27 (Design v0.4.8): AC-REQ-021-02 mit „Stop“ aus UI-003, `UI-003.summarizing`, Kurzform in anderen Fenstern, Fokusregel, read-only und server-down (F-SUM-16 bis F-SUM-19 in Abschnitt 6); Unit-Test `window-store.test.ts` um `ownSummaryIn` ergänzt.

### 2.11 F-11 Datenabfluss-Hinweis

**Komponenten:** `consent-routes`, `PlanService`, `ConsentService`, `AreaStore` (`local/consent.json`); web-ui `DataNoticeDialog`.

**Endpunkte.** `GET /api/consent` → `200 {confirmed: boolean}`. `PUT /api/consent` mit `{confirmed: true}` → `200 {confirmed: true}`; `500 save_failed`. Die Bestätigung liegt in `.ramifold/local/consent.json` (nie in Git, auch bei eingeschlossenen Chats; REQ-030, REQ-050). Unabhängig vom read-only-Zustand eines Vorhabens.

**Ablauf im Fenster.** `web-ui` lädt `GET /api/consent` nach `connected`. Vor „Send“, „Send again“, „Suggest sub-items“ und „Summarize with AI“ öffnet es bei `confirmed: false` UI-009 im Bestätigungsmodus und merkt sich die auslösende Aktion (bei „Summarize with AI“ vor der Entscheidung über UI-010, 2.10 „Auslösen“, v0.25). „Continue“ → `PUT /api/consent`, bei Erfolg wird die gemerkte Aktion ausgeführt; „Cancel“/ESC → nichts gesendet, Eingabe bleibt. Antwortet der Server trotzdem `409 consent_required` (z. B. Datei gelöscht), öffnet das Fenster UI-009 ebenso. „Data notice“ öffnet bei `confirmed: true` den Ansichtsmodus, sonst den Bestätigungsmodus ohne gemerkte Aktion.

**Zustandsabbildung.**

| Zustand | Technisches Verhalten |
|---|---|
| UI-009.default (Bestätigung) | `confirmed: false`; „Continue“ `aria-disabled` bis Checkbox gesetzt (Zustand nur im Fenster) |
| UI-009 Ansichtsmodus | `confirmed: true` |
| UI-009.loading | `PUT /api/consent` läuft |
| UI-009.error | `500 save_failed` → MSG-002 im Dialog, Anfrage wird nicht gesendet |

**Sequenz – erste KI-Anfrage mit Hinweis (F-11).**

```mermaid
sequenceDiagram
  autonumber
  actor P as Planer
  participant W as web-ui
  participant API as consent-routes
  participant S as PlanService
  participant CO as ConsentService
  participant A as AreaStore

  P->>W: Send (Hinweis nicht bestätigt)
  W-->>P: UI-009 Bestätigungsmodus
  alt Cancel
    W-->>P: nichts gesendet, Text bleibt
  else Continue
    W->>API: PUT /api/consent {confirmed true}
    API->>S: confirmConsent()
    S->>CO: confirm()
    CO->>A: local/consent.json atomar schreiben
    alt Schreiben scheitert
      API-->>W: 500 save_failed (UI-009.error)
    else
      API-->>W: 200 {confirmed true}
      W->>W: gemerkte Aktion ausführen (Abschnitt 2.7)
    end
  end
```

**Prüfhinweise:** AC-REQ-030-01 bis -07 (Klon mit `git add -A`, mit und ohne eingeschlossene Chats).

### 2.12 F-12 Änderung von außen und Zustand „read-only“

**Komponenten:** `PlanService`, `PlanStamp`, `WriteQueue`, `PlanRegistry`, `AreaStore`, alle schreibenden Dienste; web-ui `windowStore` (read-only je Vorhaben), `Banner`, Kopfzeile.

**Datei-Stempel (`PlanStamp`, ADR-006).** Abbildung relativer Pfad → `{size, mtimeMs, ctimeMs, ino}` für alle Dateien unter `plans/<planId>/` rekursiv, **ohne** `plans/<planId>/PLAN.md` und ohne Dateien mit `.tmp-` im Namen. Erfasst beim Laden; nach jedem eigenen Schreiben, Anhängen, Kürzen oder Löschen für die betroffenen Pfade per `stat` nachgeführt (gelöschte Pfade entfernt), **im selben Auftrag der `WriteQueue`** (siehe unten). Vergleich: gleiche Pfadmenge und gleiche Werte je Pfad.

**Prüfzeitpunkte.** Nur lesend bei `GET /api/plans/:planId` und `GET /api/plans/:planId/nodes/:nodeId`; vor jedem Schreiben (Knoten, Ergebnis, Chat-Frage, jedes Anhängen von Antwortteilen, Vorschläge übernehmen, Export). Beides läuft in der `WriteQueue` des Vorhabens. Nicht bei Bestätigung, Sitzungen, Fehlerprotokoll (`local/`, keine Plandaten).

**Serialisierung von Prüfung und Schreiben (FIND-024).** `WriteQueue` führt je Vorhaben genau einen Auftrag zur Zeit aus, in Reihenfolge des Einreihens (`run(planId, job)`). Es gibt zwei Arten von Aufträgen:
- **Schreibauftrag:** Stempel vergleichen, schreiben (eine oder mehrere Dateien), dann den Stempel für **alle** in diesem Auftrag berührten Pfade nachführen. Das Nachführen geschieht auch, wenn der Auftrag mittendrin scheitert (z. B. Teilbaum zur Hälfte gelöscht, Anhängen teilweise geschrieben): Bevor der Fehler zurückgegeben wird, werden die berührten Pfade erneut per `stat` erfasst. Mehrdateien-Vorgänge (Teilbaum löschen, mehrere Vorschläge übernehmen, Positionsschlüssel aller Geschwister neu vergeben) sind je **ein** Auftrag. Endet ein Schreibauftrag mit einem Schreibfehler, meldet `WriteQueue` ihn genau einmal als `save_failed` und gibt den Fehler weiter (2.14 „Wer `save_failed` meldet“; v0.23, N-22). Das Anlegen eines Vorhabens ist ein Schreibauftrag ohne Stempel, weil es noch keinen gibt: kein Vergleich, kein Nachführen; den Stempel erfasst das Laden im selben Auftrag (2.3).
- **Prüfauftrag beim Öffnen:** nur Stempel vergleichen; bei Abweichung `PlanRegistry.markReadOnly(planId)`.
Ein Auftrag endet erst, wenn der Stempel nachgeführt und ein Schreibfehler gemeldet ist. Damit fällt die Prüfung beim Öffnen nie zwischen ein eigenes Schreiben und das Nachführen; Änderungen derselben Instanz gelten nie als Änderung von außen (REQ-074). Wartezeit beim Öffnen: höchstens der gerade laufende und die vor ihm eingereihten Aufträge (Anhängen eines Antwortteils: eine Datei; Teilbaum löschen: ein Auftrag); gemessen im Messtest von REQ-053 (Abschnitt 5). Lesen aus dem Speicher (z. B. `GET …/context`, `GET …/result-lock`) wartet nicht.

**Bei Abweichung.** `PlanRegistry.markReadOnly(planId)` (gilt bis zum Beenden, für alle Fenster); die Aktion wird nicht ausgeführt, `409 plan_read_only` (beim Öffnen: `200` mit `readOnly`). Danach lehnt jede schreibende Aktion dieses Vorhabens ohne erneuten Vergleich ab. Lesen liefert weiter den geladenen Stand aus dem Speicher; es wird nichts neu geladen. Keine Zeile im Terminal, kein Eintrag im Fehlerprotokoll (REQ-063). Andere Vorhaben und das Anlegen neuer Vorhaben sind nicht betroffen (AC-REQ-074-06). Laufende Chat-Antwort: Abschnitt 2.7. Offene Vorschläge und KI-Entwürfe bleiben (REQ-074).

**Zustandsabbildung.**

| Zustand | Technisches Verhalten |
|---|---|
| UI-003.read-only | `readOnly` aus `PlanViewDto`/`NodeDetailDto` oder `409 plan_read_only` → `windowStore.readOnlyPlans` enthält das Vorhaben; MSG-005 mit Vorhabentitel und, wenn die abgelehnte Aktion einen Knoten betraf, „Affected: <Nr> <Titel>“; Kopfzeilenmarke „Read-only“; alle ändernden Aktionen `aria-disabled` (Liste im Design); Eingaben bleiben markierbar |
| MSG-012 | `ai_chunk.saved === false` oder `ai_request_finished.cause === "external_change"` | Marke „not saved“ `error` |
| UI-002/-004/-005/-006/-007/-010 read-only | Bestätigung deaktiviert, MSG-005 im Dialog (Design „Dialoge im Zustand read-only“) |

**Sequenz – Speichern nach `git pull` (F-12).**

```mermaid
sequenceDiagram
  autonumber
  actor P as Planer
  participant W as web-ui
  participant API as result-routes
  participant S as PlanService
  participant R as ResultService
  participant Q as WriteQueue
  participant ST as PlanStamp
  participant PR as PlanRegistry

  Note over P,W: git pull ändert nodes/... im Projektordner
  P->>W: Save as concept (Knoten 2)
  W->>API: POST /api/plans/{planId}/nodes/{nodeId}/results
  API->>S: saveResult()
  S->>R: saveResult()
  R->>Q: Schreibauftrag einreihen
  Q->>ST: Stempel vergleichen
  alt abweichend
    ST-->>Q: Abweichung
    Q->>PR: markReadOnly(planId)
    API-->>W: 409 plan_read_only
    W-->>P: UI-003.read-only, MSG-005 mit Affected 2 Retrieval, Text bleibt
  else gleich
    Q->>Q: Version schreiben, Stempel nachführen
    API-->>W: 201
  end
```

**Prüfhinweise:** AC-REQ-074-01 bis -06 mit echtem `git` in Temp-Repos; Änderung nur an `PLAN.md` sperrt nicht; Messung Stempelvergleich ≤ 50 ms bei 200 Knoten. **Eigene Schreibvorgänge sind nie „von außen“ (FIND-024):** Unit-Test `write-queue.test.ts` – ein Prüfauftrag, der eingereiht wird, während ein Schreibauftrag zwischen Schreiben und Nachführen steht (gesteuerter Haltepunkt), läuft erst danach und findet keine Abweichung; ebenso nach einem Schreibauftrag, der mittendrin scheitert. Integrationstest `test/integration/open-during-writes.test.ts` – Fenster A öffnet Vorhaben und Knoten wiederholt (`GET /api/plans/:planId`, `GET …/nodes/:nodeId`, mindestens 20-mal je Sekunde), während ein Chat-Lauf mit Szenario `parts_5x2s` anhängt und Fenster B Knoten anlegt und einen Teilbaum löscht; Erwartung: das Vorhaben wird nie read-only, kein `readOnly` in den Antworten.

### 2.13 F-13 Export

**Komponenten:** `export-routes`, `PlanService`, `ExportService`, `renderExport`, `AreaStore`; web-ui Kopfzeile, `Banner`.

**Endpunkt.** `POST /api/plans/:planId/export` mit `{}` → `200 {relativePath: ".ramifold/plans/<planId>/PLAN.md", exportedAt}`; `404`, `409 plan_read_only`, `500 save_failed`. Stempelprüfung wie jede schreibende Aktion; dann `PLAN.md` atomar vollständig neu (Temp-Datei, `rename`). Ramifold liest `PLAN.md` nie; Handänderungen werden überschrieben (CC-03).

**Format (`renderExport`, rein, `\n`, UTF-8, abschließender Zeilenumbruch).**

```markdown
# Eigenes produktives RAG

Exported by Ramifold on 2026-11-24 10:42 (UTC+01:00). Each export overwrites this file.

**Objective**

Produktives RAG für interne Dokumente planen

**Result: Fixed plan**

…Inhalt…

## 1 Datenquellen und Ingestion

**Objective**

No objective.

**Result: No result yet**

## 2 Retrieval

…

### 2.1 Chunking

…
```

Regeln: Knoten in Baumreihenfolge; Überschrift `#` × min(Tiefe + 1, 6), dann Nummer (Wurzel ohne) und Titel; Zeitpunkt in lokaler Zeit des Rechners mit Abstand zu UTC; Auftrag leer → „No objective.“; Status `Concept`, `Fixed plan`, `No result yet`; ohne Ergebnis kein Inhaltsblock (AC-REQ-049-01). In Auftrag und Ergebnis werden ATX-Überschriften (`^ {0,3}#{1,6}(\s|$)`) außerhalb von Codeblöcken (` ``` ` bzw. `~~~`) um Tiefe + 1 Ebenen nach unten gerückt, höchstens auf Ebene 6, damit die Gliederung der Baumtiefe entspricht (AC-REQ-049-03). Sonst bleibt der Text unverändert. Chats sind nie enthalten.

**Zustandsabbildung.**

| Zustand | Technisches Verhalten |
|---|---|
| UI-003 Export erfolgreich | MSG-010 mit `relativePath`, schließbar |
| UI-003.error | `500` → MSG-002; `409 plan_read_only` → MSG-005 |
| UI-003.read-only | „Export“ deaktiviert |

**Sequenz – Export (F-13).**

```mermaid
sequenceDiagram
  autonumber
  actor P as Planer
  participant W as web-ui
  participant API as export-routes
  participant S as PlanService
  participant E as ExportService
  participant RE as renderExport
  participant A as AreaStore

  P->>W: Export
  W->>API: POST /api/plans/{planId}/export
  API->>S: exportPlan()
  S->>E: export()
  E->>RE: Markdown aus gespeichertem Stand
  E->>A: Schreibauftrag: Stempel prüfen, PLAN.md atomar ersetzen
  alt von außen geändert
    API-->>W: 409 plan_read_only (MSG-005)
  else Schreiben scheitert
    API-->>W: 500 save_failed (MSG-002), alte PLAN.md unverändert
  else
    API-->>W: 200 {relativePath, exportedAt}
    W-->>P: MSG-010
  end
```

**Prüfhinweise:** AC-REQ-049-01 bis -04 (Snapshot-Test des Formats; Prüfung mit einem Markdown-Parser, dass 2.1 unter 2 gegliedert ist), AC-REQ-004-04, Messung ≤ 5 s im Vorhaben „200 Knoten“.

### 2.14 F-14 Ablage, Git, Integrität, Fehlerprotokoll

**Komponenten:** `AreaStore` mit `areaPaths`, `writeFileAtomic`, `ChatFile`, `AreaInitializer`, `LocalStateFiles`, `ErrorLog`; `ErrorReporter`, `TerminalOutput`.

**Bereich anlegen und ergänzen (Startschritt 7, `AreaInitializer`; FIND-029).** „Erstmaliges Anlegen“ heißt: `area.json` fehlt (und `plans/` fehlt; sonst hat Schritt 5 schon abgebrochen). Weil `plans/` beim erstmaligen Anlegen erst nach `area.json` entsteht, hinterlässt ein abgebrochenes Anlegen nie `plans/` ohne `area.json` (FIND-036). Regel je Datei:

| Datei oder Ordner | Inhalt | Wann Ramifold sie schreibt | Grund |
|---|---|---|---|
| `.ramifold/` | Ordner | bei jedem Start, wenn er fehlt | – |
| `.ramifold/plans/` | Ordner | bei jedem Start, wenn er fehlt, aber **immer erst nach** `area.json` (beim erstmaligen Anlegen als letzter Schritt) | leere Ordner versioniert Git nicht; ein Klon eines Bereichs ohne Vorhaben hat kein `plans/` |
| `.ramifold/local/`, `.ramifold/local/tmp/` | Ordner | bei jedem Start, wenn sie fehlen | rechnerbezogen, nie in Git; fehlen in jedem Klon und jeder Kopie |
| `.ramifold/local/.gitignore` | `*` | bei jedem Start, wenn sie fehlt | rechnerbezogen, keine versionierte Einstellung; hält Sperre, Bestätigung, Fehlerprotokoll und Sitzungen auch dann aus Git, wenn die äußere `.gitignore` geändert wurde (REQ-030, REQ-050) |
| `.ramifold/.gitignore` | `# Created once by Ramifold. Delete the line "plans/*/chats/" to include chats in Git.`<br/>`local/`<br/>`*.tmp-*`<br/>`plans/*/chats/` | **nur beim erstmaligen Anlegen**, exklusiv und atomar: Temp-Datei schreiben, `fsync`, dann `link` auf den Zielnamen (scheitert mit `EEXIST`, wenn es sie schon gibt), Temp-Datei löschen; gibt es sie schon, bleibt sie unverändert. So bleibt nach einem Abbruch nie eine halb geschriebene `.gitignore` stehen. **Rückfall ohne Hardlinks (FIND-037):** Liefert `link` `EPERM`, `ENOTSUP` oder `EOPNOTSUPP` (z. B. exFAT, FAT, manche SMB-Freigaben), wird die Temp-Datei gelöscht und die Datei mit `open(…, "wx")`, einem `write` und `fsync` angelegt (`EEXIST` → vorhandene Datei bleibt unverändert). Weil sie dort nur exklusiv, nicht atomar entsteht, gilt zusätzlich, solange `area.json` fehlt: Ist eine vorhandene `.ramifold/.gitignore` leer oder ein echter Anfang des festgelegten Inhalts, ersetzt `AreaInitializer` sie mit `writeFileAtomic` durch den vollen Inhalt; jede andere vorhandene Datei bleibt unverändert. Jeder andere Fehler von `link` außer `EEXIST` gilt als Scheitern des Anlegens (TERM-002) | versionierte Einstellung „Chats eingeschlossen“; wird nie wiederhergestellt (REQ-051) |
| `.ramifold/area.json` | `{"format": 1, "createdAt": "…"}` | **nur beim erstmaligen Anlegen**, als letzte Datei, atomar | Kennzeichen „Bereich vollständig angelegt“: Ein abgebrochenes erstes Anlegen wird beim nächsten Start vervollständigt |

Reihenfolge beim erstmaligen Anlegen (FIND-036): Ordner `.ramifold/`, `local/`, `local/tmp/`, dann `local/.gitignore`, `.ramifold/.gitignore`, `area.json` und zuletzt `plans/`; jeweils mit `fsync` des Ordners. Bricht das Anlegen an einer beliebigen Stelle ab, fehlt `area.json` oder es fehlt nur `plans/`; in beiden Fällen läuft Schritt 5 durch und Schritt 7 vervollständigt den Bereich. In einem frischen Klon (versioniertes `.ramifold/` mit `area.json`) entstehen also nur `local/`, `local/.gitignore`, `local/tmp/` und gegebenenfalls `plans/`. Die Anleitung (`README.md`, Abschnitt „Include chats in Git“) beschreibt den Schritt: die Zeile `plans/*/chats/` in `.ramifold/.gitignore` löschen und committen.

**Atomares Schreiben (`writeFileAtomic`, REQ-055).** Temp-Datei `<name>.tmp-<8 hex>` im Zielordner, schreiben, `fsync`, `rename` auf den Zielnamen, Ordner öffnen und `fsync`. Neue Ordner werden vor der ersten Datei angelegt und ihr Elternordner gesichert. Chat-Anhängen: `open(…, APPEND_NO_FOLLOW)` (wie `"a"`, zusätzlich `O_NOFOLLOW`, v0.13, N-06), eine oder mehrere ganze Zeilen in **einem** `write`, `fsync`. Gilt erst nach erfolgreichem `fsync` als gespeichert.

**Abgerissenes Ende vor dem Anhängen bereinigen (`ChatFile`, REQ-055, REQ-072; FIND-025).** Nach einem Absturz, einem Ausschalten oder einem teilweise gescheiterten `write` (z. B. `ENOSPC`) kann eine Chat-Datei mit einem Bruchstück ohne abschließendes `\n` enden. Damit das nächste Anhängen daraus keine kaputte Zeile **mitten** in der Datei macht, gilt im selben Schreibauftrag der `WriteQueue`, nach dem Stempelvergleich und vor jedem Anhängen:
1. `ChatFile` liest das letzte Byte der Datei (`fstat`, `read` an Position `size - 1`). Ist es `\n` (oder die Datei leer), wird direkt angehängt.
2. Sonst sucht `ChatFile` rückwärts das letzte `\n` und prüft das Stück dahinter genau wie die Leseregel (Abschnitt 2.3 Regel 3, 3.1); hat die Datei kein `\n`, ist das Stück die ganze Datei ab Byte 0 (v0.21, N-20). Ist es eine vollständige, gültige Zeile (nur das `\n` fehlt), wird zuerst `\n` angehängt; die Zeile bleibt, wie sie beim Lesen schon galt. Ist es nicht parsebar, wird die Datei per `ftruncate` auf das Ende der letzten vollständigen Zeile gekürzt; das Bruchstück war nie als gespeichert gemeldet und wurde beim Lesen ignoriert. **Datei ganz ohne `\n` (v0.21, N-20):** Ramifold erzeugt sie nie, weil die erste Frage die Datei mit Kopfzeile und Zeilenumbruch atomar anlegt (2.7); sie kann nur von außen kommen, z. B. über ein Werkzeug, das den letzten Zeilenumbruch entfernt. Besteht sie nur aus der gültigen Kopfzeile, ist das Vorhaben nach 2.3 Regel 3 und 3.1 lesbar, und es gilt die Regel für die gültige Zeile: `\n` anhängen, dann weiter mit Schritt 3. Ist der Inhalt nicht parsebar, fehlt eine lesbare Kopfzeile; das Vorhaben ist dann schon beim Laden unlesbar (2.3 Regel 3), und eine spätere Änderung von außen erkennt der Stempelvergleich (2.12). Tritt der Fall trotzdem ein, wird nichts gekürzt und nichts angehängt (ein Kürzen auf 0 Byte entfernte Daten, die Ramifold nicht versteht), und der Auftrag scheitert mit `500 save_failed`, Ursache `file_system_error`, ohne `detail` (es gibt keinen `errno`).
3. `fsync`, dann wird angehängt; danach wird der Stempel der Datei im selben Auftrag nachgeführt (Abschnitt 2.12). Scheitert ein Schritt, gilt der Auftrag als gescheitert (`500 save_failed` bzw. Ausgang der KI-Anfrage nach 2.7), und der nächste Anhängeversuch beginnt wieder bei Schritt 1.
Die Prüfung kostet je Anhängen ein `fstat` und ein Lesen von 1 Byte; sie läuft bei jedem Anhängen, damit kein Zustand „Datei sauber“ geführt werden muss. Andere Dateien des Vorhabens sind nicht betroffen (sie werden nur atomar ersetzt).

**Mehrere Chats je Knoten** (nur über Git möglich): Der Chat mit dem frühesten `createdAt` der Kopfzeile (dann kleinste `chatId`) ist der Chat des Knotens; die übrigen werden ignoriert und nicht verändert (kritische Annahme 3). Verwaiste Chats und Ergebnis-Ordner ebenso (Owner-Hinweis 2).

**Vorwärtsverträglichkeit (REQ-065).** Schreibt Ramifold eine bestehende JSON-Datei neu (nur Knotendateien), bleiben ihm unbekannte Felder erhalten. Formatversion `1` in `area.json` und `plan.json`; höher → Startabbruch bzw. unlesbar.

**Fehler melden (`ErrorReporter`, REQ-063).** Für jeden Fall genau eine Zeile auf `stderr` und, wenn `.ramifold/local/` existiert und beschreibbar ist, genau ein Eintrag in `local/errors.log`. **Welche Zeile (v0.13, N-05):** Beim Startabbruch (`startup_failed`) ist die Zeile der TERM-Text aus 2.1, ausgegeben von `TerminalOutput`; `ErrorReporter.recordStartupFailure(cause)` schreibt dazu nur den Protokolleintrag. Für alle anderen Arten schreibt `ErrorReporter.report()` die `[ramifold]`-Zeile unten und den Eintrag; `report()` nimmt `startup_failed` nicht an (Typ ohne diese Art). So entsteht je Startabbruch genau eine Zeile (REQ-063, Schwellwert zu REQ-002/REQ-003). Kein Inhaltstext (keine Titel, Aufträge, Ergebnisse, Nachrichten, keine Ausgabe von Claude Code); erlaubt sind IDs, Nummern, Codes, Exit-Codes, Signale, `errno`-Codes und Pfade im Bereich.

| `kind` | Anlass | Felder |
|---|---|---|
| `startup_failed` | Startabbruch außer zweitem Start; **nur Protokolleintrag**, Terminalzeile ist der TERM-Text (N-05) | `cause`: `invalid_port`, `folder_missing`, `not_a_folder`, `folder_not_writable`, `instance_hanging`, `area_damaged`, `area_newer_version`, `port_in_use`, `unexpected` |
| `ai_request_failed` | KI-Anfrage nicht vollständig, außer `aborted_by_planner`, `external_change`, Knotenlöschung; dazu gehört `instance_stopped` beim geordneten Beenden, auch vor dem Prozessstart (2.6, v0.20, N-18) | `cause` (Ursachen-Code), `planId`, `nodeId`, `nodeNumber`, `requestKind`, `detail` (`exit=<code>`, `signal=<sig>`; entfällt, wenn kein Prozess lief oder beides unbekannt ist) |
| `ai_session_rebuilt` | Sitzung neu aufgebaut (REQ-029) | `planId`, `nodeId`, `nodeNumber` |
| `save_failed` | Schreiben gescheitert | `cause` (Schreib-Ursache), `planId`, `nodeId`, `nodeNumber`, `detail` (der `errno`-Code ohne Präfix, z. B. `ENOSPC`; v0.20, N-19) |
| `plan_unreadable` | Vorhaben beim Laden unlesbar | `cause`, `planId`, `detail` (Pfad im Bereich) |
| `internal_error` | unerwarteter Fehler | `detail` (Fehlerklasse, ohne Meldungstext) |

Terminalzeile (alle Arten außer `startup_failed`): `[ramifold] <ISO-Zeit UTC> <kind> cause=<cause> plan=<planId> node=<nodeNumber oder root>/<nodeId> <detail>` (fehlende Teile entfallen). Protokolleintrag: eine JSON-Zeile mit `at`, `kind` und denselben Feldern. `ErrorLog` schreibt ihn nur, wenn `.ramifold/` und `.ramifold/local/` echte Ordner sind (`lstat`, kein Link), und öffnet `errors.log` mit `APPEND_NO_FOLLOW`; sonst entsteht kein Eintrag, wie bei nicht beschreibbarem Bereich (N-06).

**Wer `save_failed` meldet (v0.23, N-22).** Je gescheitertem Schreibvorgang entsteht genau eine Meldung `save_failed` (REQ-063). Welche Einheit sie schreibt, hängt allein am Ziel des Schreibens; so wird kein Schreibvorgang doppelt oder gar nicht gemeldet:

| Ziel des Schreibens | Meldet `save_failed` | Bildet `500 save_failed {cause}` |
|---|---|---|
| Dateien eines Vorhabens unter `plans/<planId>/`, also jeder Schreibauftrag der `WriteQueue`: Vorhaben anlegen, Knoten anlegen, ändern, verschieben, löschen, Ergebnis speichern, Vorschläge übernehmen, Chat-Frage und Antwort, Export | `WriteQueue.write`, genau einmal je Auftrag, für den Fehler, mit dem der ganze Auftrag endet | der Besitzer des Auftrags, ohne selbst zu melden: `PlanRegistry` (Vorhaben, Knoten, Ergebnisse), `ChatService` (Chat; am Ende eines Chat-Laufs statt einer Antwort der Ausgang nach 2.7), `ExportService` (Export, 2.13) |
| `local/consent.json` | `ConsentService.confirm` | `ConsentService.confirm` |
| Dateien eines Laufs in `local/tmp/` | `AiRequestCoordinator` (2.6 „Dateien eines Laufs“) | `AiRequestCoordinator` |
| `local/sessions.json` | keine Meldung: Der bisherige Eintrag bleibt, der Ausgang des Laufs ist unverändert (2.7) | – |
| `local/errors.log` | keine Meldung (`ErrorLog`; sonst entsteht kein Eintrag) | – |

Ein **Schreibfehler** ist ein Fehler mit `errno`-Code (`errnoCodeOf` liefert einen Code, 2.0, v0.24 N-24; `cause` nach `writeCauseOf`, `detail` ist der Code) oder `ChatFileWithoutNewlineError` (`file_system_error` ohne `detail`, Schritt 2 oben). Keine Schreibfehler, deshalb ohne Meldung durch `WriteQueue`: fachliche Ablehnungen (`DomainError`, z. B. `404 node_not_found`, `409 plan_read_only` nach dem Stempelvergleich; REQ-063) und unerwartete Fehler (`500 internal_error`), auch Fehler mit einem Code, der kein `errno`-Code ist (z. B. `ERR_INVALID_ARG_VALUE`, N-24); auch der Besitzer des Auftrags wandelt sie nicht in `save_failed` um. Prüfaufträge beim Öffnen (`WriteQueue.run`) melden nie `save_failed`. Die Einheiten über dem Besitzer des Auftrags (`TreeEditService`, `ResultService`, `SuggestionService`, `PlanService`) reichen `SaveFailedError` nur weiter; `createdCount` (2.9) ergänzt `TreeEditService` an der `SaveFailedError` aus `PlanRegistry.writeNodes`. `AiRequestCoordinator` reicht `SaveFailedError` aus Schritt 6 (Chat-Frage) unverändert weiter. Die Meldung `internal_error` für einen unerwarteten Fehler beim Speichern der Antwort am Ende eines Chat-Laufs bleibt bei `ChatService`, weil es dort keine HTTP-Antwort gibt.

**Wer `internal_error` meldet (v0.24, N-25).** Je unerwartetem Fehler im Betrieb (nach dem Start) entsteht genau eine Meldung `internal_error` (REQ-063; MSG-002 verweist mit dem Kurztext von `unknown` auf Terminal und Fehlerprotokoll, KL-04). `detail` ist der Name der Fehlerklasse (`error.constructor.name`; bei einem Wert, der kein `Error` ist, `Error`), nie der Meldungstext. Welche Einheit meldet, hängt daran, wo der Fehler endet:

| Wo der unerwartete Fehler endet | Meldet `internal_error` | Antwort oder Ausgang |
|---|---|---|
| in der Antwort auf eine Anfrage an `/api`: jeder Fehler, den `toHttpError` auf `500 internal_error` abbildet, aus Route, Hook oder Dienst; auch eine Vertragsverletzung des Adapters und ein Fehler ohne `errno`-Code beim Schreiben der Dateien eines Laufs (2.6) | der Fehlerbehandler von `createHttpApp` (`setErrorHandler`), genau einmal je Anfrage, bevor die Antwort gesendet wird | `500 internal_error` |
| beim Speichern der Antwort am Ende eines Chat-Laufs (es gibt keine HTTP-Antwort); `ChatService` fängt den Fehler selbst und gibt ihn nicht weiter | `ChatService` (wie bisher) | Ausgang nach 2.7 |
| nach der `202`-Antwort im Speichern der Art am Ende einer KI-Anfrage (`AiRequestOrder.finish` von `ChatService`, `SuggestionService` oder `SummaryService`), wenn es den Fehler weitergibt, z. B. einen unerwarteten Fehler von `PlanRegistry.getLoaded` in `SuggestionService` oder `SummaryService`; es gibt keine HTTP-Antwort (v0.26, N-26) | `AiRequestCoordinator`, genau einmal, bevor `ai_request_finished` gesendet wird; eine `SaveFailedError` meldet er nicht (schon gemeldet nach „Wer `save_failed` meldet“) | Ausgang nach dem Absatz „Fehler beim Speichern am Ende einer KI-Anfrage“ unten |
| nach der `202`-Antwort beim Start des Rückfall-Laufs nach `session_unknown` (2.7, 2.8): ein Fehler ohne `errno`-Code beim Schreiben seiner Dateien oder eine Vertragsverletzung des Adapters in `AgentGateway.runFiles` oder `AgentGateway.run`; es gibt keine HTTP-Antwort (v0.26, N-27) | `AiRequestCoordinator`, genau einmal; ein Schreibfehler mit `errno`-Code ist dort `save_failed` (Tabelle „Wer `save_failed` meldet“, Zeile „Dateien eines Laufs“) und ergibt kein `internal_error` | kein Rückfall-Lauf, die Dateien des Laufs werden gelöscht; die Anfrage endet mit dem Ergebnis des ersten Laufs, dessen `session_unknown` als `unknown` gilt (2.6 Regel 7): Chat `incomplete`, Vorschläge und Zusammenfassung `failed`, jeweils mit `unknown` |
| beim Start, Schritte 2 bis 7 | keine Meldung `internal_error`: TERM-013 und `startup_failed` mit `cause: "unexpected"` (2.1, N-05) | – |

Die Einheiten unter `createHttpApp` melden einen Fehler, der in einer HTTP-Antwort endet, nicht selbst. Sie räumen auf (z. B. `AiRequestCoordinator`: Dateien des Laufs löschen, Platz freigeben) und geben den ursprünglichen Fehler unverändert weiter, damit die Fehlerklasse erhalten bleibt. Keine Meldung entsteht bei den anderen Fehlerantworten: `DomainError` (Ablehnungen nach Regeln), `save_failed` (gemeldet nach „Wer `save_failed` meldet“), `400 bad_request`, `404 route_not_found` (N-01), `413 payload_too_large` und `415`; sie sind Ablehnungen am Eingang oder schon gemeldet. Die Wiederholung einer Anfrage mit derselben `X-Ramifold-Request-Id` beantwortet `IdempotencyCache` vor dem Fehlerbehandler; sie meldet nichts (N-23). Nach der `202`-Antwort einer KI-Anfrage gibt es keine HTTP-Antwort mehr, und der Fehlerbehandler sieht keinen Fehler. Dort meldet die Einheit, bei der der Fehler endet: `ChatService` beim Speichern der Antwort, sonst `AiRequestCoordinator` (N-26, N-27), mit demselben `detail` wie der Fehlerbehandler.

**Fehler beim Speichern am Ende einer KI-Anfrage (v0.26, N-26).** Nach der `202`-Antwort endet eine KI-Anfrage immer über „Ende jeder Anfrage“ (2.6), auch wenn das Speichern der Art (`AiRequestOrder.finish`) einen Fehler wirft. Erwartete Fälle behandelt die Art selbst und gibt einen Ausgang zurück: Knotenlöschung, unbrauchbares Ergebnis, beim Chat ein gescheitertes Speichern der Antwort (Zeile oben). Jeden Fehler, den sie an `AiRequestCoordinator` weitergibt, behandelt der Koordinator als unerwarteten Fehler:
1. Er meldet genau einmal `internal_error` mit der Fehlerklasse als `detail`, außer bei `SaveFailedError` (schon gemeldet). Das ist derselbe Weg wie beim Rückfall-Lauf (N-27).
2. Das Ende läuft unverändert weiter: Knotenlöschung prüfen, Platz freigeben, Dateien des Laufs löschen, `ai_request_finished` an alle Fenster, Fehler protokollieren.
3. Den Ausgang leitet der Koordinator aus dem Ergebnis des Laufs ab, immer mit `saved: false`:

| Ergebnis des Laufs | Chat | Vorschläge, Zusammenfassung |
|---|---|---|
| vollständig | `complete` (wie bei einem gescheiterten Speichern der Antwort, Zeile oben) | `failed` mit `unknown`: Es liegen weder Vorschläge noch ein neuer KI-Entwurf vor, deshalb darf kein Fenster `complete` sehen |
| abgebrochen | `aborted` mit der Ursache des Laufs | `aborted` mit der Ursache des Laufs |
| gescheitert | `incomplete` mit der Ursache des Laufs | `failed` mit der Ursache des Laufs |

`session_unknown` gilt dabei als `unknown` (2.6 Regel 7). Eine Knotenlöschung während der Anfrage ergibt wie bisher `reason: "node_deleted"` (2.4). Die Oberfläche zeigt den Ausgang nach den vorhandenen Regeln von 2.7, 2.9 und 2.10; bei `unknown` nennen MSG-015 und MSG-016 den Kurztext von `unknown`, der auf Terminal und Fehlerprotokoll verweist (KL-04). Dort steht jetzt die Zeile `internal_error`. Offene Vorschläge des Knotens gibt es danach nicht (die Anforderung hat sie verworfen, 2.9); KI-Entwurf und Ergebnisbearbeitung bleiben unverändert (2.10, „Fehler → `failed`“).
4. Ihren Laufzustand setzt die Art in jedem Fall zurück, auch wenn ihr Speichern wirft, z. B. `summaryRunning` in `SummaryService` und den laufenden Chat in `ChatService` (`try … finally`).

Bei `failed` und `incomplete` entstehen damit zwei Zeilen für ein Ende (außer bei den Ursachen, die „Ende jeder Anfrage“ in 2.6 ausnimmt), gewollt wie bei N-27: `ai_request_failed` meldet die gescheiterte KI-Anfrage mit Vorhaben und Knoten (REQ-063: jede fehlgeschlagene KI-Anfrage), `internal_error` den unerwarteten Fehler mit seiner Klasse. Endet der Chat mit `complete`, entsteht nur `internal_error`.

**Knoten der Meldung.** `WriteQueue.write(planId, stamp, subject, job)` erhält mit `subject` eine Funktion, die erst beim Scheitern aufgerufen wird. Sie liefert den Knoten der Aktion als `{nodeId, nodeNumber}` nach dem geladenen Stand (`nodeRefOf`) oder `null`; dann entfällt der Knotenteil, und die Zeile nennt nur `plan=`. Knoten der Aktion ist `:nodeId` aus dem Pfad der Anfrage, beim Anlegen eines Knotens (`POST …/nodes`) der Elternknoten `parentId`, beim Anlegen eines Vorhabens der neue Wurzelknoten (`node=root/<rootNodeId>`), beim Export keiner. Gibt es den Knoten im geladenen Vorhaben nicht mehr, entfällt der Knotenteil; `nodeNumber: null` steht nur für die Wurzel.

**Keine symbolischen Links im Bereich (v0.13, N-06; REQ-052).** Git versioniert symbolische Links. Ein präpariertes Repo kann deshalb `.ramifold/`, `.ramifold/local` (das Muster `local/` in `.ramifold/.gitignore` trifft nur Ordner, keinen Link) oder Dateien darin als Link auf Ziele außerhalb des Projektordners mitbringen; ein Anhängen mit `open(…, "a")` oder ein Schreiben in einen verlinkten Ordner landete dann außerhalb. Regel: **Ramifold folgt innerhalb von `.ramifold/` keinem symbolischen Link**, weder beim Lesen noch beim Schreiben. Der Projektordner selbst darf ein Link sein (Schritt 3 löst ihn mit `realpath` auf); Dateien außerhalb von `.ramifold/` liest und schreibt Ramifold ohnehin nicht. Es gibt keine neuen Texte, Zustände oder Codes:

| Stelle | Prüfung | Folge |
|---|---|---|
| Start, Schritt 4 (`AreaStore.readInstanceLock`, v0.17, N-12) | `findSymlink(areaRoot, "local/instance.lock")` vor dem Lesen | Link → nichts gelesen, kein Prozess und kein Port gefragt (wie „keine Sperre“); Abbruch dann in Schritt 5 mit TERM-010 und dem Pfad des Links. Nie TERM-003 oder TERM-009 über einen Link |
| Start, Schritt 5 (`AreaInitializer`) | `lstat` auf `.ramifold/`, `area.json`, `.gitignore`, `plans/`, `local/`, `local/tmp/` und jeden Eintrag direkt in `local/` | Link → TERM-010 mit dem Pfad des Links, Exit-Code 1, `startup_failed` mit `cause: "area_damaged"` (Eintrag nur nach der Regel von `ErrorLog`). Scheitert die Prüfung selbst (außer `ENOENT`/`ENOTDIR`) → TERM-002 mit Pfad `.ramifold`, `folder_not_writable` (v0.17, N-13) |
| Laden eines Vorhabens (`loadPlanFromDisk`) | Regel 0 der Lesbarkeitsprüfung (2.3): Einlesen mit `readdir(…, {withFileTypes: true})`, Plan-Ordner mit `lstat` | Link → Vorhaben unlesbar, `cause: "damaged"`, `location` = Pfad des Links (UI-011 „Damaged data“), Eintrag `plan_unreadable` |
| Anhängen (`ChatFile`, `ErrorLog`) | `open` mit `APPEND_NO_FOLLOW` (`O_WRONLY \| O_APPEND \| O_CREAT \| O_NOFOLLOW`) | Chat: `ELOOP` → `500 save_failed` mit `file_system_error` (Zuordnung 2.0); `errors.log`: kein Eintrag |
| Schreiben in `local/` (`LocalStateFiles`, `InstanceLock`), auch die Dateien eines Laufs in `local/tmp/` (v0.14, N-07) | vor jedem Schreiben `lstat` auf `local/` bzw. `local/tmp/`: echter Ordner | Link → wie ein Schreibfehler mit `errno` `ELOOP` (`file_system_error`) |
| Schreiben in einem Vorhaben während des Betriebs | Stempelprüfung vor jedem Schreiben (2.12): ein durch einen Link ersetzter Ordner oder eine ersetzte Datei ändert Pfadmenge oder `ino` | Abweichung → read-only (MSG-005), es wird nicht geschrieben |

Temp-Dateien entstehen mit `"wx"` (`O_EXCL` folgt keinem Link), `rename` ersetzt einen Link am Zielnamen, statt ihm zu folgen; `instance.lock` entsteht mit `"wx"`. Nicht abgedeckt ist ein Wettlauf zwischen Prüfung und Schreiben durch ein Programm, das zur Laufzeit im Projektordner Links anlegt; wer das kann, hat bereits die Rechte des Planers (A-05). `O_NOFOLLOW` gibt es unter Linux und macOS (LP-08); für Windows (ab 0.5) prüft der dortige Slice die Entsprechung. Restrisiko „Dateien in `local/` über Git“ siehe TS-R-14.

**Prüfhinweise:** AC-REQ-050-01/-02, AC-REQ-051-01 bis -03, AC-REQ-052-01/-02, REQ-055 Abbruchschleife, REQ-063 zehn Fälle (Startfälle: genau der TERM-Text auf `stderr`, keine `[ramifold]`-Zeile, N-05); Abschnitt 6. **Symbolische Links (N-06):** Unit-Test `symlink-guard.test.ts` (Link als letzter und als mittlerer Pfadteil, fehlender letzter Teil ist kein Fund); `error-log.test.ts`: `errors.log` und `local` als Link auf ein Ziel außerhalb → kein Eintrag, Ziel byte-gleich; `chat-file.test.ts`: Chat-Datei als Link → `ELOOP`, Ziel unverändert; Integration: Vorhaben mit verlinkter Knotendatei bzw. verlinktem `chats/` → `409 plan_unreadable` mit `cause: "damaged"` und dem Pfad des Links, Ziel unverändert; Startfälle siehe 2.1. **Meldung von Schreibfehlern (v0.23, N-22):** `write-queue.test.ts`: Ein Schreibauftrag, der mit `ENOSPC` scheitert, meldet genau einmal `save_failed` mit `cause: "disk_full"`, `detail: "ENOSPC"` und dem Knoten aus `subject` und gibt den Fehler unverändert weiter; mit `subject` → `null` ohne Knoten; ein Auftrag, der mit einem `DomainError` oder einem Fehler ohne `errno`-Code endet, meldet nichts; ein Prüfauftrag meldet nie. Integration (Issue #150): je schreibendem Endpunkt genau eine `[ramifold]`-Zeile und höchstens ein Eintrag, auch beim Chat; die Wiederholung einer gescheiterten Anfrage mit derselben `X-Ramifold-Request-Id` liefert dieselbe Fehlerantwort ohne weitere Zeile und ohne weiteren Schreibversuch (N-23). **`errno`-Code (v0.24, N-24):** `codes.test.ts`: `errnoCodeOf` liefert `ENOSPC`, `EACCES`, `EDQUOT` und `ELOOP` und `null` für `ERR_INVALID_ARG_VALUE`, `ERR_FS_FILE_TOO_LARGE`, `EAI_AGAIN`, einen fehlenden oder nicht als Zeichenkette gesetzten `code`, `null` und `undefined`; `write-queue.test.ts`: ein Auftrag, der mit `ERR_INVALID_ARG_VALUE` endet, meldet nichts; Integration: eine Chat-Frage, deren Schreiben mit `ERR_INVALID_ARG_VALUE` scheitert, ergibt `500 internal_error` und keine Zeile `save_failed`. **`internal_error` (v0.24, N-25):** Integration: ein unerwarteter Fehler beim Anlegen eines Knotens (`Error` mit Meldungstext) ergibt `500 internal_error`, genau eine Zeile `[ramifold] <Zeit> internal_error Error` und höchstens einen Eintrag mit `detail: "Error"`, ohne Meldungstext; die Wiederholung mit derselben `X-Ramifold-Request-Id` liefert dieselbe Antwort ohne weitere Zeile; `400 bad_request`, `404 route_not_found` und `413` ergeben keine Zeile; eine Vertragsverletzung des Adapters in Schritt 7 ergibt genau eine Zeile `internal_error`, nicht zwei. **`internal_error` nach der `202`-Antwort (v0.26, N-26, N-27):** `ai-request-coordinator.test.ts` (Unit): Ein `finish`, das mit `Error` wirft, ergibt genau einen Aufruf `report({kind: "internal_error", detail: "Error"})` vor `ai_request_finished`. Bei vollständigem Lauf ist der Ausgang `failed` mit `unknown` für `suggest` und `summarize` und `complete` mit `saved: false` für `chat`; bei `failed` `usage_limit` ist er `failed` bzw. `incomplete` mit `usage_limit`, dazu ein Eintrag `ai_request_failed`. Der Platz ist frei, die Dateien des Laufs sind gelöscht. Ein `finish`, das mit `SaveFailedError` wirft, ergibt kein `internal_error`. Rückfall-Lauf: Wirft `runFiles` (Vertragsverletzung) oder scheitert das Schreiben mit `ERR_INVALID_ARG_VALUE`, entsteht genau eine Meldung `internal_error`, kein zweiter Prozess und der Ausgang mit `unknown`; bei `ENOSPC` genau eine Meldung `save_failed` und kein `internal_error`. `summary-service.test.ts`: Wirft `PlanRegistry.getLoaded` am Ende, geht der Fehler unverändert an den Aufrufer, und `summaryRunning` ist danach zurückgesetzt. **Abgerissenes Ende (FIND-025, v0.21 N-20):** `chat-file.test.ts` mit vier präparierten Dateien: (1) nicht parsebares Bruchstück nach der letzten vollständigen Zeile → gekürzt, dann angehängt; (2) gültige Ereigniszeile ohne `\n` → `\n` ergänzt, dann angehängt; (3) nur die gültige Kopfzeile ohne `\n` → `\n` ergänzt, dann angehängt; in (1) bis (3) ist danach jede Zeile parsebar, die Datei endet mit `\n`, und die gültigen Zeilen sind unverändert; (4) nicht parsebarer Inhalt ganz ohne `\n` → abgelehnt, nichts angehängt, Datei bytegleich (in `ChatService` → `save_failed` mit `file_system_error` ohne `detail`).

**Kein Sequenzdiagramm:** Ablage und Fehlerprotokoll sind Querschnitt; ihre Abläufe zeigen die Diagramme in 2.1, 2.4, 2.5, 2.7, 2.12 und 2.13.

### 2.15 F-15 Werkzeugfreigabe (nur Zuschnitt, in 0.1 nichts gebaut)

**Owner-Hinweis 1, ADR-004, REQ-024.** In 0.1 gibt es **keinen** Endpunkt, keine Datei `local/tool-policy.json`, keine Oberfläche und kein Lesen einer solchen Datei.

**Was gebaut wird, damit das spätere Nachrüsten nicht verbaut ist:**
- `ToolPolicy` als Datenobjekt in `src/server/agent/tool-policy.ts`, in 0.1 nur mit dem, was die feste Richtlinie braucht:

  ```ts
  export type BuiltinReadTool = "Read" | "Glob" | "Grep" | "WebSearch" | "WebFetch";
  export type ToolPolicy = {
    id: "read-only-planning";
    allowedTools: readonly BuiltinReadTool[];
    readScope: "project_folder";
    deniedReadPaths: readonly string[];   // relativ zum Projektordner
  };
  export const READ_ONLY_PLANNING: ToolPolicy = {
    id: "read-only-planning",
    allowedTools: ["Read", "Glob", "Grep", "WebSearch", "WebFetch"],
    readScope: "project_folder",
    deniedReadPaths: [".ramifold/**"],
  };
  ```

- `buildClaudeArgs(policy, run)` ist die einzige Stelle, die eine Richtlinie in Startoptionen übersetzt (Abschnitt 2.6); `AgentGateway` übergibt immer `READ_ONLY_PLANNING`. Ein späterer Slice erweitert den Typ (Stufen, Skills, MCP-Server) und die Übersetzung, ohne Aufrufer zu ändern.
- `PlanService` ist die einzige Plan-Schnittstelle (Abschnitt 4.3); ein späterer Ramifold-MCP-Server wird ein weiterer Aufrufer. Alle Routen-Module in `src/server/http/routes/` rufen nur Methoden von `PlanService` auf; ausgenommen sind `instance-routes` (Instanzangaben aus der Kompositionswurzel) und `event-routes` (`WindowHub`). `PlanService` enthält keine eigene Fachregel, sondern delegiert an die Dienste in `src/server/plan/` (so zeigen es alle Feature-Sequenzen in 2.3 bis 2.13). Methoden, je Endpunkt eine: `listPlans`, `createPlan`, `openPlan` (2.3); `addNode`, `updateNode`, `moveNode`, `getDeletionImpact`, `deleteNode`, `openNode` (2.4); `acquireResultLock`, `getResultLock`, `releaseResultLock`, `saveResult` (2.5); `abortAiRequest` (2.6); `sendChatMessage`, `resendChatMessage` (2.7); `previewContext` (2.8); `requestSuggestions`, `acceptSuggestions`, `discardSuggestions` (2.9); `requestSummary` (2.10); `getConsent`, `confirmConsent` (2.11); `exportPlan` (2.13). Eine ESLint-Regel (`no-restricted-imports`) verbietet `src/server/http/**` jeden Import aus `src/server/plan/**` außer `plan-service.ts` und jeden Zugriff auf `node:fs` außerhalb von `src/server/area/**`.
- `local/.gitignore` mit `*` hält künftige Richtliniendateien aus Git.

**Prüfhinweise:** Unit-Test der Argumentliste (keine Schreib- und Ausführwerkzeuge, kein MCP, keine Skills); Lint-Regel in CI. Kein Sequenz- oder Zustandsdiagramm: Es wird kein Ablauf gebaut.

---

### 2.16 Darstellung: Schriften, Symbole, Tokens (Querschnitt, Design v0.4.7)

**Komponenten:** nur `web-ui`; Einheiten `Icon`, `IconButton`, `TreeRowTooltip`, `treeRowText`, `StatusBadge`, `Banner`, `ToastRegion`, `ModalDialog`, `AppHeader`, `WorkspaceScreen`, `PlanTree`, `NodeHeader`, `ChatSection`, `ContextPanel`, `ResultEditor` und `SummarizeAction` (v0.25), Stile `tokens.css`, `base.css`, `fonts.css`, Schriftdateien in `src/web/assets/fonts/`. Kein Endpunkt und kein Datenformat hängt an diesem Abschnitt; Verhalten nur beim Auf- und Zuklappen der Planspalte unter 1024 px (fensterlokal, ohne Server).

**Quelle.** `docs/ux/DESIGN.md` (Look „Werkbank“) im Stand von Design v0.4.8, Commit `dbc95ea` (v0.27: gegenüber v0.4.7 nur die Zeile „KI läuft“ der Icon-Tabelle ergänzt: Laufanzeige-Banner auch im Abschnitt „Result“ von UI-003 (`UI-003.summarizing`), Info-Fläche, Symbol in `info-text`, mit „Stop“; dazu `screens/UI-003-workspace/screen.md` mit `summarizing.png`). Davor v0.4.7, Commit `39ef24c` (v0.25: gegenüber v0.4.6 `5f68ce7` nur die Zeile „KI läuft“ der Icon-Tabelle ergänzt, D-2: Laufanzeige-Banner in UI-004 `disabled`, Info-Fläche, `loader-circle` in `info-text`, mit „Stop“; dazu `screens/UI-004-result-editor/screen.md` mit `summarizing.png`). Davor v0.4.6, Commit `5f68ce7` (`DESIGN.md` gegenüber v0.4.5 `e3b6051` unverändert; v0.4.5 brachte gegenüber v0.4.4 `3b6215f` nur die Klarstellungen zu FIND-028: Rolle der Warnbanner, Anfangszustand der Planspalte), mit der Icon-Tabelle, dem Absatz „Bewusst ohne Symbol“ und den Symbolen je Zustand in `screens/*/screen.md` (UI-003 Abschnitt „Symbole der Meldungen“). Werte, die `DESIGN.md` nur beim Namen nennt (z. B. `code-bg`, `tree-muted`, Kopfzeilen-Tokens, Schriftgrößen, `--icon-stroke`), stammen aus dem `:root`-Block von `docs/ux/mockups/base.css`, den `DESIGN.md` als „Quelle der Mockup-Werte“ angibt. Darüber hinaus ist das Mockup-HTML nur visuelle Referenz; Markup und Klassen werden nicht übernommen.

**Schriften (`fonts.css`, Dateien in `src/web/assets/fonts/`).**
- IBM Plex Sans 400, 500, 600, 700 und IBM Plex Mono 400, jeweils `normal` (DESIGN.md, Typografie). Kursivschnitte lädt das Design nicht; Markdown-Hervorhebung `*text*` stellt der Browser schräg dar.
- Herkunft: offizielle Veröffentlichung von IBM, npm-Pakete `@ibm/plex-sans` 2.0.0 und `@ibm/plex-mono` 2.5.0, Ordner `fonts/split/woff2/` (Teildateien, die IBM selbst erstellt). Übernommen werden **unverändert** die 20 Dateien `IBMPlexSans-{Regular,Medium,SemiBold,Bold}-{Latin1,Latin2,Latin3,Pi}.woff2` und `IBMPlexMono-Regular-{Latin1,Latin2,Latin3,Pi}.woff2` (zusammen ca. 270 KB) sowie IBMs `LICENSE.txt` als `IBM-Plex-LICENSE.txt`. Sie liegen im Repository; `src/web/assets/fonts/SOURCES.md` nennt je Datei Paket, Version, Pfad und SHA-256.
- Die IBM-Pakete sind **keine** npm-Abhängigkeit: Ihr `postinstall`-Skript `ibmtelemetry` sendet bei `npm ci` Nutzungsdaten an IBM. Fontsource-Pakete scheiden aus, weil ihre Teilmengen nicht von IBM stammen und „Plex“ ein reservierter Schriftname ist (Baseline Abschnitt 3).
- Je Datei ein `@font-face`: `font-family` `"IBM Plex Sans"` bzw. `"IBM Plex Mono"`, `font-weight` 400/500/600/700, `font-style: normal`, `font-display: swap`, nur `src: url(…) format("woff2")` (kein `local()`, damit jede Maschine gleich rendert), `unicode-range` wörtlich aus IBMs `css/ibm-plex-sans-default.css` bzw. `css/ibm-plex-mono-default.css` derselben Paketversion. Der Browser lädt nur Teile, deren Zeichen vorkommen; im Normalfall Latin1.
- Schriftstapel als Tokens: `--font-sans: "IBM Plex Sans", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`; `--font-mono: "IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace`. Zeichen außerhalb der Teile (z. B. chinesische Schrift, Emoji) zeigt der Browser in der Ersatzschrift; das Layout hängt laut Design nicht von den Schriftmetriken ab.
- Build: Vite übernimmt die Dateien mit Hash nach `dist/web/assets/`; `build.assetsInlineLimit: 0`, damit keine `data:`-URL entsteht (CSP `font-src 'self'`, Abschnitt 2.2).

**Symbole (`Icon`).**
- Paket `lucide-react` (ISC, Feather-Symbole MIT; Version über `package-lock.json` fest, bei Erstellung 1.79.0), nur Build-Abhängigkeit ohne Installationsskripte. Vite übernimmt nur importierte Symbole ins Bundle. Jedes Symbol ist Inline-SVG im React-Baum; kein Sprite, kein Nachladen.
- `lucide-react` wird nur in `Icon.tsx` importiert (ESLint `no-restricted-imports` überall sonst). `Icon` nimmt einen **Bedeutungsnamen** (`IconName`), nicht den Lucide-Namen; die Konstante `ICON_MAP` in `Icon.tsx` bildet ihn auf das Lucide-Symbol ab. So bleibt „ein Icon, eine Bedeutung“ (DESIGN.md) im Code an einer Stelle.
- Darstellung: `strokeWidth` 1,75; Größe 1,15 em, in Baumzeile und Pillen 14 px, in der Marke „Draft“ der Baumzeile 12 px, im Kopf eines Warn- oder Fehlerdialogs 22 px (`mockups/base.css`, `.dialog .head .i`) (Prop `size: "inline" | "compact" | "mini" | "heading"`); Farbe `currentColor`, gesetzt durch die Umgebung (Token laut Spalte „Farbe“ der Icon-Tabelle). Attribut `data-icon="<IconName>"` für Tests. Immer `aria-hidden="true"` und `focusable="false"`: Den zugänglichen Namen trägt das Element (Zeile, Schaltfläche, Marke), nie das Symbol; so wird nichts doppelt angesagt. `ai-running` dreht sich dezent und steht bei `prefers-reduced-motion: reduce` still.

`ICON_MAP` (abschließend nach der Icon-Tabelle von `DESIGN.md` v0.4.4; 35 Bedeutungen, 34 verschiedene Symbole). Einzige Doppelnutzung eines Symbols ist die Ausnahme, die `DESIGN.md` selbst nennt: `breadcrumb-separator` (dekorativer Brotkrumen-Trenner) und `expand` sind beide `ChevronRight` (AL-04). Zeilen der Icon-Tabelle, die dieselbe Bedeutung nur in anderer Farbe nennen, sind **keine** eigene Bedeutung: „Warnbanner“ und „Warnung“ → `warning`; „Auf-/Zuklappen der Planspalte“ und „Auf-/Zuklappen“ → `expand`/`collapse`; die Farbe setzt die Umgebung. Abgleich mit `lucide-react` 1.79.0 und `docs/ux/mockups/icons.svg` (34 Symbole, in v0.4.4 unverändert, Commit `3b6215f`, MAR-1404):
- Alle 34 Design-Namen sind in `lucide-react` 1.79.0 vorhanden. Zwei davon sind dort nur noch **Alias** eines umbenannten Symbols: `triangle-alert` → `triangle-exclamation-point` (Export `TriangleAlert` = `TriangleExclamationPoint`) und `trash-2` → `trash` (Export `Trash2` = `Trash`). `ICON_MAP` importiert immer den **kanonischen** Export (Spalte „Lucide“), damit ein späteres Entfernen der Aliase den Build nicht bricht (TS-R-08). Die Zeichnung ist dieselbe.
- 33 Symbole sind in Pfaden und Formen identisch mit `icons.svg`. `file-pen` (Marke „Draft“) ist in `lucide-react` 1.79.0 neuer gezeichnet (abgerundete Blattecke, Stift leicht versetzt) als im Mockup; dasselbe Symbol, gleiche Bedeutung. Maßgeblich ist das Paket; `icons.svg` ist visuelle Referenz (Hinweis an den Designer in 8.3, keine Lücke).

| `IconName` | Lucide (kanonischer Export, Design-Name) | Bedeutung laut `DESIGN.md` | Verwendung (Screen / Zustand) |
|---|---|---|---|
| `status-none` | `CircleDashed` (`circle-dashed`) | kein Ergebnis | Baumzeile, Statuspille (UI-003.default, UI-003.empty, UI-004) |
| `status-concept` | `CircleDot` (`circle-dot`) | Concept | dito |
| `status-fixed` | `CircleCheck` (`circle-check`) | Fixed plan (auch Schaltfläche „Save as fixed plan“, dieselbe Bedeutung) | dito; außerdem Primärschaltfläche „Save as fixed plan“ in `ResultEditor` (UI-004.default, Farbe `on-primary`) |
| `ai-running` | `LoaderCircle` (`loader-circle`) | KI läuft (nur diese Bedeutung; Lade- und Wartetexte ohne Symbol) | Markierung „AI running“ im Baum (`PlanTree`) und Laufanzeige „AI request running in <Nr> <Titel>“ im Chat des auslösenden Fensters und im geöffneten Knoten anderer Fenster (`ChatSection`; UI-003.default, UI-003.disabled, UI-004, UI-005.loading), Farbe `info`, Text daneben `text-muted`; seit v0.25 (Design v0.4.7, D-2) auch das Laufanzeige-Banner in UI-004.disabled (`Banner` Art `running`, `ResultEditor`), dort in der Textfarbe des Banners `info-text` |
| `info` | `Info` (`info`) | Info-Banner | `Banner` `info`, Farbe `info-text`: MSG-011 (UI-003.permission, mit „Check again“), Rückfluss-Hinweis (`ResultSection`), „There is an unsaved AI draft for this node.“ (`ResultSection`), Entwurfshinweis in UI-004 in allen drei Varianten (`ResultEditor`, AL-02). **Nicht** MSG-008 (Systemzeile ohne Symbol, AL-01) |
| `error` | `CircleX` (`circle-x`) | Fehlerzustand (jedes Fehlerbanner, Fehlerdialog UI-011, Fehlertext UI-008, Validierungsfehler am Feld, Marken „incomplete“, „not sent“, „not saved“) | `Banner` `error`, Farbe `error-text`: MSG-001, -002, -004, -005 (auch ganzes Fenster), -015, -016, `ServerDownBanner` MSG-013, „The projects could not be loaded. …“ (UI-001.error), Banner in den Dialogen UI-002, UI-006, UI-007 (`DeleteNodeDialog`, UI-007.error), UI-009 und im Arbeitsbereich von UI-004; Marken „not sent“, „incomplete“ und „not saved“ (MSG-012) an Nachrichten (UI-003.error, UI-003.read-only), Farbe `error-text` auf `error-bg`; Feldfehler (UI-002, UI-004, UI-005, UI-006 je `.validation`), Farbe `error`; Fehlertext in UI-008.error (`ContextPanel`), Farbe `error` (AL-07); Kopf des Fehlerdialogs UI-011 (`UnreadableProjectDialog`), Farbe `error` |
| `aborted` | `CircleSlash` (`circle-slash`) | Marke „aborted“ (vom Planer gestoppt) | Marke an einer KI-Antwort nach „Stop“ (UI-003.error) |
| `simulated-ai` | `FlaskConical` (`flask-conical`) | Marke „Simulated AI“ | Kopfzeile im simulierten Modus (UI-001, UI-003) |
| `draft` | `FilePen` (`file-pen`) | Marke „Draft“ (Baumzeile) | Markierung „Draft“ in der Baumzeile (UI-003, UI-004) |
| `ai-sender` | `Bot` (`bot`) | Absender „AI“ im Chat | `ChatMessageView` (UI-003.default, .error, .permission) |
| `close` | `X` (`x`) | Schließen (Dialog, Panel) | Icon-Schaltfläche „Close“ in Dialogen und Panel, die sie laut `screen.md` haben: UI-002, UI-006 (`ModalDialog` mit Prop `showClose`), UI-008 (`ContextPanel`) |
| `warning` | `TriangleExclamationPoint` (`triangle-alert`; Alias `TriangleAlert` nicht verwenden) | Warnung (Warnbanner, Kopf der Warndialoge UI-007 und UI-010, Marke „Not readable“) | `Banner` `warn`, Farbe `warning-text`: MSG-003, Banner von MSG-007, MSG-009 (Design v0.4.4, DL-04 geschlossen); Kopf des Löschdialogs UI-007 (`DeleteNodeDialog`, Farbe `error`; DL-03 geschlossen), Kopf des Ersetzen-Dialogs UI-010 (`ReplaceDraftDialog`, Farbe `status-concept`), Marke „Not readable“ (`ProjectListScreen`, UI-001.permission/.disabled, Farbe `error-text` auf `error-bg`, seit Design v0.4.4) |
| `locked` | `Lock` (`lock`) | Ergebnis gesperrt / Marke „Read-only“ | „being edited in another window“ (UI-003.permission), Marke „Read-only“ (UI-003.read-only) |
| `image-link` | `Image` (`image`) | Bild-Link | `MarkdownView` (REQ-061) |
| `rename` | `TextCursorInput` (`text-cursor-input`) | Umbenennen | Knotenaktion (UI-003) |
| `edit-objective` | `FileText` (`file-text`) | Auftrag bearbeiten | Knotenaktion (UI-003) |
| `add-child` | `Plus` (`plus`) | Unterpunkt hinzufügen | Knotenaktion (UI-003) |
| `new-project` | `FolderPlus` (`folder-plus`) | Neues Vorhaben | „New project“ (UI-001.default in der Titelzeile, UI-001.empty im Leerbereich) |
| `move-up`, `move-down` | `ArrowUp`, `ArrowDown` | nach oben / nach unten | Knotenaktionen (UI-003, UI-003.disabled an den Enden) |
| `edit-result` | `Pencil` (`pencil`) | Ergebnis bearbeiten (nur diese Bedeutung) | Abschnitt „Result“ (UI-003) |
| `summarize` | `Sparkles` (`sparkles`) | Zusammenfassen | „Summarize with AI“ (`SummarizeAction`): UI-003 Abschnitt „Result“, seit v0.25 auch UI-004 Fußleiste |
| `suggest` | `ListTree` (`list-tree`) | Vorschläge | „Suggest sub-items“ (UI-003) |
| `accept` | `Check` (`check`) | Vorschlag übernehmen | „Accept“ je Karte und „Accept all“ (UI-005) |
| `send` | `Send` (`send`) | Senden | „Send“ (UI-003) |
| `stop` | `Square` (`square`) | Stopp | „Stop“ an einer laufenden KI-Anfrage (UI-003); seit v0.25 auch im Laufanzeige-Banner von UI-004.disabled, seit v0.27 im Laufanzeige-Banner von UI-003.summarizing |
| `send-again` | `Undo2` (`undo-2`) | Nachricht erneut senden | „Send again“ an „not sent“/„incomplete“ (UI-003.error) |
| `check-again` | `RefreshCw` (`refresh-cw`) | Sperre erneut prüfen | „Check again“ im Banner MSG-011 (UI-003.permission) |
| `show-context` | `Eye` (`eye`) | Kontext | „Show context“ (UI-003) |
| `export` | `Download` (`download`) | Export | Kopfzeile (UI-003) |
| `delete` | `Trash` (`trash-2`; Alias `Trash2` nicht verwenden) | Löschen | „Delete“ im Knotenkopf (UI-003), „Delete permanently“ (UI-007) |
| `discard-draft` | `FileX` (`file-x`) | Entwurf verwerfen | „Discard draft“ (UI-004) |
| `expand`, `collapse` | `ChevronRight`, `ChevronDown` | Auf-/Zuklappen | Klapp-Pfeil der Baumzeile (Farbe `tree-muted`, Zustand über `aria-expanded`); Schaltfläche „Show plan“ (`expand`) / „Hide plan“ (`collapse`) unter 1024 px (`WorkspaceScreen`, Farbe `text`, AL-05) |
| `breadcrumb-separator` | `ChevronRight` (`chevron-right`, dasselbe Symbol wie `expand`) | Brotkrumen-Trenner, dekorativ, ohne eigene Bedeutung (einzige Ausnahme von „ein Icon, eine Bedeutung“ laut `DESIGN.md`) | zwischen „Projects“ und Vorhabentitel in der Kopfzeile (`AppHeader`, UI-003 bis UI-010 über UI-003), Farbe `text-muted` (AL-04) |

Die Design-Lücke DL-01 (Abschnitt 8.3) ist mit Design v0.4.2 geschlossen: Die neun dort vorab festgelegten Bedeutungsnamen (`close`, `aborted`, `simulated-ai`, `accept`, `ai-sender`, `send-again`, `check-again`, `new-project`, `discard-draft`) und `draft` für die Marke „Draft“ im Baum stehen jetzt mit ihrem Symbol in der Tabelle. Die Doppelbedeutungen der Mockups v0.4.1 sind aufgelöst (`undo-2` nur „Send again“, `plus` nur „Add child“, `trash-2` nur „Delete“). Die Farbe je Symbol setzt die Umgebung nach der Spalte „Farbe“ der Icon-Tabelle (z. B. `new-project` `on-primary` auf der Primärschaltfläche, `discard-draft` und `delete` `error`, `aborted` `text-muted`). Neue Bedeutungen kommen nur über die Icon-Tabelle von `DESIGN.md` hinzu (Hotspot 4.4).

**Bewusst ohne Symbol (Design v0.4.4).** Folgende Stellen rendern **kein** `Icon`, auch kein Platzhaltersymbol; die Bedeutung trägt der Text: Erfolgsbanner MSG-010 und alle Toasts in `ToastRegion` („Saved“, „Saved as concept“, „Saved as fixed plan“, „Project created“, „Node added“, „Node deleted“, „No suggestions left“), die Statusmeldungen „Moved to position <n>“ und „Added <Nr> <Titel>“ (AL-03); Systemzeile MSG-008 in `ChatSection` (AL-01); Abweisungsseite MSG-014 (`requestGuard`, kein Ramifold-Layout) und alle Terminalzeilen TERM-*; Lade- und Wartetexte („Loading plan…“, „Loading node…“, „Loading projects…“, „Loading context…“, „Creating…“, „Saving…“, „Deleting…“, „Accepting…“); Leerzustände („No project in this folder yet.“, „No result yet.“, „No messages yet.“, „No objective.“, „Nothing to preview.“; die Folgeaktion „New project“ trägt `new-project`, die Statuspille „No result yet“ `status-none`); Hinweistexte („Unsaved draft“ in der Fußleiste von UI-004, Einleitung in UI-005; der Satz „A summary is being created. …“ steht seit Design v0.4.7 im Laufanzeige-Banner von UI-004.disabled und seit v0.4.8 in dem von UI-003.summarizing und trägt dort `ai-running`, AL-08 in 8.5); Absender „You“ und alle Zeitangaben; Köpfe von UI-002, UI-005, UI-006, UI-008, UI-009 (nur Titel; UI-002, UI-006, UI-008 mit `close`); reine Text-Schaltflächen (Create project, Add node, Save title, Save objective, Cancel, Close, Continue, Keep my draft, Discard, Discard all, Save as concept, Dismiss, Details); Links („Data notice“, „Projects“, Titel in der Vorhabenliste); Tabellenköpfe; „+n“ und der Wurzelknoten im Baum; die Checkbox in UI-009 (Haken des React-Aria-`Checkbox`, kein `Icon`). Das Seitensymbol (Favicon) ist für alle Instanzen gleich und nicht Teil von `ICON_MAP`.

**Kopf der Warn- und Fehlerdialoge (`ModalDialog`, Design v0.4.3, DL-03 geschlossen).** `ModalDialog` hat die Prop `headIcon?: { icon: IconName; tone: "error" | "status-concept" }`. Ist sie gesetzt, hat der Dialog `role="alertdialog"` und zeigt das Symbol (Größe `"heading"`, 22 px, `aria-hidden`) links vor der Überschrift `h2`; die Farbe setzt `tone` über das gleichnamige Token. Symbol und Farbe gehören zum Dialog, nicht zu seinem Zustand: Erscheint im Dialog ein Fehlerbanner, bleibt der Kopf unverändert.

| Dialog | Einheit | `headIcon` | Fehlerbanner im Dialog |
|---|---|---|---|
| UI-007 Löschdialog | `DeleteNodeDialog` | `{ icon: "warning", tone: "error" }` (Warndreieck rot) | UI-007.error: `Banner` `error` mit Symbol `error` (`circle-x`) und MSG-002/-004/-005 |
| UI-010 Ersetzen-Dialog | `ReplaceDraftDialog` | `{ icon: "warning", tone: "status-concept" }` (Warndreieck Bernstein) | keiner (UI-010 hat nur default und read-only) |
| UI-011 Vorhaben nicht lesbar | `UnreadableProjectDialog` | `{ icon: "error", tone: "error" }` (Fehlersymbol rot) | keiner |
| UI-002, UI-006, UI-009 | `CreateProjectDialog`, `NodeFormDialog`, `DataNoticeDialog` | kein Kopfsymbol (`role="dialog"`) | wie in 2.3, 2.4, 2.11 (`Banner` `error`) |

**Banner (`Banner`, Design v0.4.4, DL-04 geschlossen; Art `running` seit v0.25, Design v0.4.7, D-2).** Prop `variant: "info" | "warn" | "error" | "success" | "running"` setzt Fläche, Rand und Textfarbe (`--info-bg`/`--info-border`/`--info-text`, entsprechend `--warning-*`, `--error-*`, `--success-*`; `running` nutzt die Info-Farben) und das Symbol der Art: `error` → `error` (`circle-x`), `warn` → `warning` (`triangle-alert`), `info` → `info`, `running` → `ai-running` (`loader-circle`), `success` → **kein Symbol** (`circle-check` bleibt „Fixed plan“). `running` gibt es nur für das Laufanzeige-Banner der Zusammenfassung in UI-004.disabled und, seit v0.27 (Design v0.4.8), in UI-003.summarizing (2.10). Sein Inhalt ist der Text `UI-004.summaryRunning` bzw. `UI-003.summaryRunning` und die Schaltfläche „Stop“ (Symbol `stop`), so wie „Check again“ im Banner MSG-011. Verworfen: ein Info-Banner mit wählbarem Symbol, denn Aufrufer wählen nie das Symbol (unten). Es gibt kein neues Symbol, keine neue Bedeutung und kein neues Farbpaar: `info-text` auf `info-bg` hat 8,6:1 und steht schon in `tokens.test.ts`. Die Zuordnung liegt fest in `Banner` (Konstante `BANNER_ICON: Record<BannerVariant, IconName | null>`); Aufrufer wählen nur die Variante, nie das Symbol. Das Symbol übernimmt die Textfarbe des Banners (`currentColor`), so wie `DESIGN.md` es verlangt („Banner tragen das Symbol ihrer Art in der Textfarbe des Banners“). Zuordnung der Meldungen: `error` MSG-001, -002, -004, -005, -013, -015, -016 und „The projects could not be loaded. …“; `warn` MSG-003, MSG-007, MSG-009; `info` MSG-011, Rückfluss-Hinweis, „There is an unsaved AI draft for this node.“, Entwurfshinweis UI-004 (AL-02); `running` nur das Laufanzeige-Banner UI-004.disabled und UI-003.summarizing (v0.27); `success` nur MSG-010. Marken an Nachrichten folgen der **Art des Zustands**, Banner der **Schwere**: Nach einem Abbruch zeigt die Nachricht die Marke „incomplete“ mit `error`, das Banner MSG-007 darüber `warning`. Rolle (`DESIGN.md` v0.4.5 „Feedback“ und `screen.md` UI-003 „Responsive und Barrierefreiheit“): `error` und `warn` `role="alert"` (Warnbanner MSG-003, MSG-007, MSG-009), `info`, `running` und `success` `role="status"`, ebenso Toasts (AL-06, vom Design bestätigt; `running`: Design v0.4.7 UI-004 `disabled`, „Beginn und Ende der Laufanzeige meldet das Banner (`role=status`)“).

**Kopfzeile und Brotkrumen (`AppHeader`, UI-003 und alle Dialoge darüber).** `nav` mit `aria-label="Breadcrumb"`: Link „Projects“ (zu UI-001), dann `Icon` `breadcrumb-separator` (`aria-hidden`, Farbe `text-muted`, AL-04), dann der Vorhabentitel als Text (gekürzt mit „…“). In UI-001 gibt es keine Brotkrumen. Die übrigen Elemente der Kopfzeile (Marken „Simulated AI“, „Read-only“, „Data notice“, „Export“) bleiben wie in 2.12, 2.13 und unten.

**Schmale Breite unter 1024 px (`WorkspaceScreen`, `ResultEditor`, `ModalDialog`; `uiux-design.md` „Geräte“, UI-003 „Responsive und Barrierefreiheit“, AL-05).** Ab 1024 CSS-px zwei Spalten wie im Mockup. Darunter (z. B. 1280-px-Fenster mit Zoom ≥ 125 %, REQ-062) gilt per `@media (max-width: 1023.98px)` in `base.css`:
- Die Planspalte steht als aufklappbarer Bereich **über** dem Arbeitsbereich. Eine Schaltfläche (React Aria `Button`, Text und Symbol) schaltet ihn: zugeklappt „Show plan“ mit `expand`, aufgeklappt „Hide plan“ mit `collapse`; `aria-expanded` und `aria-controls` auf den Bereich mit dem `Tree`. Zugeklappt ist der Bereich per `hidden` aus Ansicht und Tab-Reihenfolge entfernt; der Fokus bleibt auf der Schaltfläche.
- Zustand `planColumnOpen` fensterlokal im Speicher von `WorkspaceScreen`, **Anfangswert offen** („Hide plan“, `aria-expanded="true"`; AL-05, vom Design v0.4.5 bestätigt, in v0.4.6 auch in `UI-003/screen.md` eindeutig, H-08), unverändert beim Wechsel des Knotens; nicht gespeichert, kein Server. Ab 1024 px ist die Schaltfläche ausgeblendet und der Baum immer sichtbar, unabhängig vom Zustand. Umsetzung nur mit CSS und dem Attribut `data-plan-open` am Rahmen von `WorkspaceScreen`; kein `matchMedia` im Code.
- Arbeitsbereich einspaltig, Icon-Zeile des Knotenkopfes bricht um (`NodeHeader`, `flex-wrap`), UI-004 stapelt Quelltext über Vorschau (`ResultEditor`), Dialoge sind so breit wie das Fenster abzüglich 16 px (`ModalDialog`).

**Design-Tokens (`tokens.css`).**
- Alle Farben, Radien, Größen und Abstände als CSS Custom Properties unter `:root`; Namen wie in `DESIGN.md` und `base.css` mit Präfix `--` (z. B. `--primary`, `--tree-sel-bg`, `--status-concept`, `--concept-bg`, `--info-border`, `--focus`, `--r-s`, `--row-h`, `--fs-tree`), Werte unverändert übernommen. Komponenten-CSS nutzt nur Tokens, keine eigenen Farbwerte.
- Fokus: `:focus-visible` und `[data-focus-visible]` (React Aria) mit `outline: 2px solid var(--focus); outline-offset: 2px`, nie entfernt. Nachgerechnete Kontraste des Fokusrahmens zu allen Flächen 5,0:1 bis 6,4:1 (am niedrigsten auf `tree-sel-bg`). Statussymbole auf der ausgewählten Zeile (`tree-sel-bg`, in `DESIGN.md` nicht genannt): Concept 5,3, Fixed plan 5,2, kein Ergebnis 6,0. Alle Paare erfüllen 3:1 für Symbole und Rahmen bzw. 4,5:1 für Text.
- Größen in `rem` (DESIGN.md); feste Zeilen- und Schaltflächenhöhen als `min-height`, damit Text bei 200 % Zoom nicht abgeschnitten wird (REQ-062, 1.4.4).
- Schatten nur an `ModalDialog` und `ContextPanel`; keine Verläufe (DESIGN.md, „Nicht verwenden“).

**Baumzeile (UI-003, `PlanTree`).**
- Inhalt je `TreeItem`: Klapp-Pfeil (`expand`/`collapse`, nur mit Kindern), Nummer (tabellarische Ziffern), Titel (einzeilig, gekürzt mit „…“), „+n“ bei eingeklapptem Knoten, Markierungen „AI running“ (Symbol `ai-running` + Text) und „Draft“ (Symbol `draft` + Text, Symbol 12 px laut `mockups/base.css`, `.row .draft .i`), Statussymbol rechts. Ausgewählte Zeile: `tree-sel-bg`, `tree-sel-text`, 3-px-Balken `tree-sel-bar`. Keine sichtbare Überschrift „Plan“; der `Tree` hat `aria-label="Plan"`.
- Zugänglicher Name der Zeile (Design v0.4.2, X2 (3), Konkretisierung innerhalb REQ-062): feste Reihenfolge `"<Nummer> <Titel>, <Statuswort>[, Draft][, +<n>][, AI running]"`; ein Teil erscheint nur, wenn das Element an der Zeile sichtbar ist (Draft: `TreeNodeDto.hasAiDraft` oder Eintrag im `inputStore` dieses Fensters, 2.5; „+n“: Knoten eingeklappt und hat Nachkommen; AI running: in diesem Knoten läuft eine KI-Anfrage, `aiRequest` im `windowStore`, 2.7). Die Wurzel hat keine Nummer: `"<Titel>, <Statuswort>…"`. Der Titel steht immer **voll** im Namen, auch wenn er sichtbar gekürzt ist. Beispiele: „2.2 Embedding-Modell, Concept“, „2.2 Embedding-Modell, Concept, Draft, +3“, „2.2 Embedding-Modell, Concept, AI running“, „Eigenes produktives RAG, Concept, +24“. Symbole und Laufanzeige in der Zeile tragen keinen eigenen Namen (`Icon` ist `aria-hidden`; die sichtbaren Texte „Draft“, „+n“ und „AI running“ stehen in Elementen mit `aria-hidden="true"`, damit nichts doppelt angesagt wird). Statuswörter „No result yet“, „Concept“, „Fixed plan“ und die Wörter „Draft“, „AI running“ kommen aus `messages`.
- Umsetzung: Die reine Funktion `treeRowName(row)` aus `treeRowText` bildet den Text; `PlanTree` gibt ihn dem `TreeItem` als `textValue`, React Aria setzt daraus den Namen der Zeile (`row`, `aria-label`). Die Tippsuche im Baum beginnt damit bei der Nummer. Ändert sich ein Teil (Klappen, Entwurf, KI-Lauf), rendert `PlanTree` die Zeile mit neuem `textValue`; Fokus und Auswahl bleiben.
- `Tree` mit `selectionMode="single"` und `disallowEmptySelection`: `Esc` hebt die Auswahl nicht auf und blendet nur den Zeilen-Tooltip aus.

**Tooltip der Baumzeile (`TreeRowTooltip`).** React Aria bietet Tooltips nur für Schaltflächen und Links, nicht für Baumzeilen; deshalb eine kleine eigene Einheit.
- Sichtbar, solange der Mauszeiger auf der Zeile steht oder die Zeile Tastaturfokus hat (`isHovered` bzw. `isFocusVisible` aus den Render-Props von `TreeItem`). Bei Tastaturfokus erscheint er sofort, bei Maus nach `TOOLTIP_DELAY_MS` (600 ms, dieselbe Konstante wie `IconButton`). Er bleibt sichtbar, solange die Zeile den Fokus hat.
- `Esc` blendet ihn aus, bis Fokus und Maus die Zeile verlassen haben (WCAG 1.4.13, „dismissible“). Er grenzt ohne Lücke an die Zeile und bleibt, solange der Mauszeiger auf Zeile oder Tooltip steht; er verschwindet 150 ms nach Verlassen beider („hoverable“). Beim Scrollen des Baums verschwindet er.
- Darstellung in einem Portal unter `document.body`, Lage aus `getBoundingClientRect()` der Zeile (unterhalb, im Fenster gehalten), gesetzt per React-`style` (CSSOM, von `style-src 'self'` erlaubt). `role="tooltip"` mit `aria-hidden="true"`: Das Wort steht bereits im Namen der Zeile, der Tooltip dient nur dem Sehen.
- **Ein** Tooltip je Zeile (Design v0.4.2, DL-02): Ist der Titel sichtbar gekürzt, lautet er `"<voller Titel> · <Statuswort>"` (Trenner Leerzeichen, U+00B7, Leerzeichen; z. B. „Embedding-Modell · Concept“), sonst nur `"<Statuswort>"` (z. B. „Concept“). Ohne Nummer und ohne „Draft“, „+n“, „AI running“; diese stehen sichtbar in der Zeile.
- Gekürzt heißt: Das Titelelement der Zeile hat `scrollWidth > clientWidth` (CSS `text-overflow: ellipsis`). `TreeRowTooltip` misst das in dem Moment, in dem der Tooltip erscheinen soll, an der Referenz auf das Titelelement, die `PlanTree` übergibt; kein Messen bei jedem Rendern, kein `ResizeObserver`. Den Text bildet `treeRowTooltipText(title, statusWord, isTruncated)` aus `treeRowText`.

**Icon-Buttons (`IconButton`, UI-003 Knotenkopf).**
- React Aria `TooltipTrigger` mit `Button` und `Tooltip`; `aria-label` und Tooltip-Text sind gleich, Wortlaut aus dem Design: „Rename“, „Edit objective“, „Add child“, „Move up“, „Move down“. Fläche 32 × 32 px, Symbol `text-muted`, Hover `--hover`. Tooltip-Verzögerung `TOOLTIP_DELAY_MS`, bei Tastaturfokus sofort, `Esc` schließt (React Aria).
- Deaktiviert (z. B. „Move up“ beim ersten Kind, UI-003.disabled, read-only, server-down): `aria-disabled="true"` statt `isDisabled`. Die Schaltfläche bleibt fokussierbar, ihr Tooltip erscheint, ein Drücken bewirkt nichts. Das ist dasselbe Muster wie bei den übrigen deaktivierten Aktionen (Abschnitt 2.7).
- `NodeHeader` zeigt die Icon-Zeile in dieser Reihenfolge: Rename, Edit objective, Add child, Move up, Move down; danach „Delete“ als roter Text-Button mit Symbol `delete` (nicht beim Wurzelknoten). Unter 1024 px bricht die Zeile um (`flex-wrap`). Tab-Reihenfolge wie im Design (UI-003, „Responsive und Barrierefreiheit“).

**Pillen und Marken (`StatusBadge`).** Statuspille im Abschnitt „Result“: Symbol + Wort, Farben `--none-bg`/`--none-text`, `--concept-bg`/`--concept-text`, `--fixed-bg`/`--fixed-text`, Radius voll rund. Zustandsmarken an Nachrichten als Text-Pille mit Symbol und Ursache (Design v0.4.4): „not sent“, „incomplete“ und „not saved“ (MSG-012, DL-04 geschlossen) mit `error`, Symbol und Text in `--error-text` auf `--error-bg` (die Art steht im Text); „aborted“ mit `aborted`, Symbol und Text in `--text-muted` ohne Fläche (AL-06). `StatusBadge` nimmt dafür `kind: "not_sent" | "incomplete" | "not_saved" | "aborted"`; Symbol und Farben hängen nur an `kind`. Marke „Not readable“ in der Vorhabenliste (`ProjectListScreen`) mit `warning`, Farben `--error-text` auf `--error-bg` (Design v0.4.4, wie im Mockup; bis v0.5 dieser Spezifikation `warning-*`). Marken der Kopfzeile „Read-only“ (`locked`) und „Simulated AI“ (`simulated-ai`, Farbe `info`, Tooltip „AI answers are simulated and do not come from a real AI.“ laut `DESIGN.md`) mit Symbol + Text. Absender „AI“ einer Chat-Nachricht: Symbol `ai-sender` + Text „AI“ (`ChatMessageView`). Die neuen Symbolfarben haben auf ihren Flächen mindestens 5,9:1 (`tree-muted` auf `tree-sel-bg`), also mehr als 3:1; `tokens.test.ts` nimmt die Paare `tree-muted`/`tree-sel-bg`, `tree-muted`/`tree-bg`, `text-muted`/`surface`, `info`/`header-bg` und `on-primary`/`primary` auf, seit v0.5 auch die Symbolfarben aus Design v0.4.3 (nachgerechnet): `status-concept`/`bg` 6,8 (Kopf UI-010), `error`/`bg` 6,6 (Kopf UI-007 und UI-011, Feldfehler), `warning-text`/`warning-bg` 8,2 (Banner `warn`), `error-text`/`error-bg` 7,9 (Banner `error`, Marken an Nachrichten, seit v0.6 auch Marke „Not readable“), und seit v0.6 `info-text`/`info-bg` 8,6 (Banner `info`), `success-text`/`success-bg` 7,5 (MSG-010, Text), `info`/`bg` 6,4 (Laufanzeige `ai-running`), `text-muted`/`bg` 7,6 (Marke „aborted“, Brotkrumen-Trenner), `text`/`bg` 16,5 („Show plan“/„Hide plan“).

**Zustandsabbildung (nur Darstellung).**

| Zustand | Technisches Verhalten |
|---|---|
| UI-003.default, UI-003.empty, UI-003.error, UI-003.permission | Baumzeilen mit Statussymbol, Name nach fester Reihenfolge (`treeRowName`), ein Zeilen-Tooltip (`treeRowTooltipText`); Icon-Zeile im Knotenkopf |
| UI-004.default | Baumzeile des bearbeiteten Knotens mit Marke „Draft“ (`draft` + Text), Name „…, Draft“, Tooltip wie oben; „Discard draft“ mit `discard-draft`; seit v0.25 rechts daneben „Summarize with AI“ als Sekundärschaltfläche mit `summarize` und sichtbarem Text (`SummarizeAction`) |
| UI-004.disabled (v0.25) | Laufanzeige-Banner `Banner` `running` statt des Entwurfshinweises: Symbol `ai-running` in `info-text` auf Info-Fläche, `role="status"`, Text `UI-004.summaryRunning`, Schaltfläche „Stop“ mit `stop` nur bei eigener Anfrage (`summarizing.png`); `ai-running` steht bei `prefers-reduced-motion: reduce` still; Feld `aria-readonly`; „Discard draft“, „Summarize with AI“, „Save as concept“, „Save as fixed plan“ `aria-disabled` mit unveränderten Symbolen; Baumzeile mit „AI running“; bei server-down ohne Banner (v0.27, AL-12) |
| UI-003.summarizing (v0.27) | Laufanzeige-Banner `Banner` `running` im Abschnitt „Result“ direkt unter der Abschnittskopfzeile, über dem Ergebnistext: Symbol `ai-running` in `info-text` auf Info-Fläche, `role="status"`, Text `UI-003.summaryRunning`, rechts die Schaltfläche „Stop“ mit `stop` (`summarizing.png`); `ai-running` steht bei `prefers-reduced-motion: reduce` still; „Edit result“ (`edit-result`) und „Summarize with AI“ (`summarize`) `aria-disabled` mit unveränderten Symbolen; Baumzeile mit „AI running“. In anderen Fenstern die Kurzform wie UI-003.default (Laufanzeige), ohne „Stop“ |
| UI-003.error | Marken „not sent“/„incomplete“ mit `error` (`error-text` auf `error-bg`), „aborted“ mit `aborted`; „Send again“ mit `send-again`; Banner MSG-001 `error`, MSG-007 `warn` (`warning`); Systemzeile MSG-008 ohne Symbol (AL-01) |
| UI-003.read-only (Chat) | eingehende Antwort mit Marke „not saved“ (`error`, `error-text` auf `error-bg`); Banner MSG-005 `error` |
| UI-003.disabled, UI-005.error | MSG-003 als `Banner` `warn` (`warning`); MSG-009 `warn`; MSG-015 `error` |
| UI-003.success, UI-004.success, UI-002/UI-006 Erfolg, UI-005.empty, UI-005.success | Toasts und Statusmeldungen ohne Symbol; Export: `Banner` `success` MSG-010 ohne Symbol, mit „Dismiss“ (AL-03) |
| UI-003.default (Laufanzeige) | „AI request running in <Nr> <Titel>“ mit `ai-running` (`info`) im auslösenden Fenster (mit „Stop“) und im geöffneten Knoten anderer Fenster (ohne „Stop“); bei einer Zusammenfassung im auslösenden Fenster stattdessen das Banner von UI-003.summarizing (v0.27), in anderen Fenstern die Kurzform unter der Kopfzeile des Abschnitts „Result“ |
| UI-003.default (Ergebnis) | Rückfluss-Hinweis und „There is an unsaved AI draft for this node.“ als `Banner` `info` |
| UI-003 bis UI-010 (Kopfzeile) | Brotkrumen „Projects“ › Vorhabentitel mit `breadcrumb-separator` (`aria-hidden`) |
| UI-003, UI-004 unter 1024 px | „Show plan“ (`expand`) / „Hide plan“ (`collapse`) mit `aria-expanded`; Anfangszustand offen (AL-05) |
| UI-004.default, .empty | Entwurfshinweis („AI draft, not saved yet“, „Unsaved changes“, „New result, not saved yet“) als `Banner` `info`, `role="status"` (AL-02); „Unsaved draft“ in der Fußleiste ohne Symbol |
| UI-004.error, UI-004.server-down | `Banner` `error` (MSG-002/-004/-005 bzw. MSG-013; seit v0.25 aus „Summarize with AI“ auch MSG-001 und MSG-016); MSG-003 aus „Summarize with AI“ als `Banner` `warn` (`warning`) |
| UI-008.error | Fehlertext mit `error` in Farbe `error` (AL-07) |
| UI-001.error, UI-002.error, UI-006.error, UI-009.error | `Banner` `error` mit `error` |
| UI-003.permission | „Check again“ im Banner MSG-011 (`info`) mit `check-again` |
| UI-005.default | „Accept“ und „Accept all“ mit `accept` |
| UI-001.default, UI-001.empty | „New project“ mit `new-project` |
| UI-003.disabled | „Move up“/„Move down“ an den Enden sowie Send, Suggest, Summarize mit `aria-disabled`, fokussierbar, Tooltip bzw. Meldung wie in 2.4 und 2.7 |
| UI-003.permission (Ergebnis) | `locked` mit „being edited in another window“ |
| UI-003.read-only | Marke „Read-only“ mit `locked`; alle `IconButton` `aria-disabled` |
| UI-003.server-down | alle `IconButton` `aria-disabled`; Banner ohne Schließen |
| UI-002.validation, UI-004.validation, UI-005.validation, UI-006.validation | Feldfehler mit `error` (Farbe `error`), Rand 2 px `--error` |
| UI-001.permission / UI-001.disabled | Marke „Not readable“ mit `warning` + Text, `error-text` auf `error-bg` |
| UI-004.default | „Save as fixed plan“ (Primärschaltfläche) mit `status-fixed`, Farbe `on-primary` |
| UI-007.default, UI-007.loading | `DeleteNodeDialog`: `alertdialog`, Kopf `warning` in `error` |
| UI-007.error | Kopf unverändert; `Banner` `error` im Dialog mit Symbol `error` |
| UI-010.default, UI-010 read-only | `ReplaceDraftDialog`: `alertdialog`, Kopf `warning` in `status-concept` |
| UI-011.default | `UnreadableProjectDialog`: `alertdialog`, Kopf `error` in `error` |

**Prüfhinweise:** Unit-Test `tree-row-text.test.ts`: `treeRowName` für Wurzel ohne Nummer, jede Kombination aus Draft, +n und AI running in der festen Reihenfolge, voller Titel bei Überlänge; `treeRowTooltipText` mit und ohne Kürzung („Embedding-Modell · Concept“ bzw. „Concept“). E2E im Seed `default`: `getByRole('row', { name: '2.2 Embedding-Modell, Concept' })` bei ausgeklapptem Knoten ohne Entwurf; nach Zuklappen eines Knotens mit Nachkommen endet der Name auf „, +<n>“, nach „Edit result“ und Wechsel zu einem anderen Knoten enthält er „, Draft“ vor „+n“. Tooltip der Zeile bei Tastaturfokus sichtbar, Inhalt nur Statuswort; bei einem Knoten mit langem Titel (Seed `default` enthält einen Titel, der bei 320 px Baumbreite gekürzt wird) „<voller Titel> · <Statuswort>“; `Esc` blendet ihn aus und die Auswahl bleibt; genau ein Element `role="tooltip"` im Dokument; deaktiviertes „Move up“ ist per Tab erreichbar, zeigt den Tooltip und bewirkt nichts. Unit-Test `icon-map.test.ts`: `ICON_MAP` enthält genau die 35 Bedeutungen der Icon-Tabelle von `DESIGN.md` v0.4.4 (gepflegte Liste im Test), kein Lucide-Symbol kommt zweimal vor **außer** dem Paar `expand`/`breadcrumb-separator` (`ChevronRight`, als einzige Ausnahme im Test benannt), und `Icon.tsx` importiert keinen Alias (`TriangleAlert`, `Trash2`; ESLint `no-restricted-imports` mit `importNames`). Unit-Test `banner.test.tsx`: `BANNER_ICON` ist `error` → `error`, `warn` → `warning`, `info` → `info`, `running` → `ai-running` (v0.25), `success` → `null`; ein `success`-Banner rendert kein Element mit `data-icon`; ein `running`-Banner hat `role="status"` und die Info-Farben. E2E (v0.25, F-SUM-01 in 6): In UI-004 trägt „Summarize with AI“ `data-icon="summarize"`; im Zustand `disabled` zeigt das Banner `data-icon="ai-running"` und „Stop“ `data-icon="stop"`, und es gibt kein Banner mit `data-icon="info"` (der Entwurfshinweis ist ersetzt). Unit-Test `status-badge.test.tsx`: `not_sent`, `incomplete`, `not_saved` → `error`, `aborted` → `aborted`. E2E (Playwright, keine neue Abhängigkeit): Löschdialog (Seed `default`) und Ersetzen-Dialog sind `role="alertdialog"` mit Kopfsymbol `warning`, der Dialog zu UI-011 (Seed `unreadable`) mit `error`; die Marke „Not readable“ trägt `warning`; „Save as fixed plan“ trägt `status-fixed`; nach „Export“ zeigt MSG-010 kein `data-icon`; ein erzwungenes `409 ai_request_running` zeigt MSG-003 mit `warning`; die Systemzeile MSG-008 (Szenario `session_unknown_then_ok`) hat kein `data-icon`; die Kopfzeile von UI-003 hat genau ein `breadcrumb-separator`. Geprüft über das Attribut `data-icon`, das `Icon` mit dem Bedeutungsnamen setzt. Der Zustand UI-007.error (Banner `error`, Kopf bleibt `warning`) wird mit einem per `page.route` erzwungenen `500 save_failed` geprüft. E2E schmale Breite: Viewport 1000 × 800 (entspricht 1280 px bei 128 % Zoom): „Hide plan“ mit `aria-expanded="true"` sichtbar, Baum sichtbar; Klick → „Show plan“, `aria-expanded="false"`, Baum nicht in der Tab-Reihenfolge; Wechsel des Knotens ändert den Zustand nicht; bei 1280 × 800 keine Schaltfläche. Unit-Test `tokens.test.ts`: liest `tokens.css` und prüft die Kontrastpaare aus `DESIGN.md` und dieser Spezifikation mit der WCAG-Formel (Text ≥ 4,5:1; Symbole, Rahmen, Fokus ≥ 3:1). Build-Prüfung in CI: `dist/web` enthält genau die 20 Schriftdateien mit den Prüfsummen aus `SOURCES.md` und keine URL außer der eigenen Herkunft; `offline.sh` (Abschnitt 5) läuft mit allen Schriften und Symbolen.

---

## 3. Datenmodell im Detail

Verfeinert Baseline Abschnitt 4 (Entitäten, Ablageorte) um Felder und Regeln. **Migrationen:** keine; Slice 0.1 legt Formatversion `1` neu an. Alle JSON-Dateien sind UTF-8, mit zwei Leerzeichen eingerückt und mit abschließendem Zeilenumbruch geschrieben (gut lesbare Git-Diffs); Zeitpunkte ISO-8601 UTC.

### 3.1 Plandaten (versioniert, außer Chats per Voreinstellung)

**`.ramifold/area.json`**

| Feld | Typ | Regel |
|---|---|---|
| `format` | integer | `1`; > 1 → Startabbruch TERM-011 |
| `createdAt` | string (ISO) | Anlagezeitpunkt des Bereichs |

**`plans/<planId>/plan.json`**

| Feld | Typ | Regel |
|---|---|---|
| `format` | integer | `1`; > 1 → unlesbar `newer_version` |
| `id` | ULID | = Ordnername |
| `createdAt` | string (ISO) | Anlagedatum in der Liste (REQ-006) |
| `profile` | `"software"` | in 0.1 immer `software` (REQ-065 Nr. 7) |

**`plans/<planId>/nodes/<nodeId>.json`**

| Feld | Typ | Regel |
|---|---|---|
| `id` | ULID | = Dateiname |
| `parentId` | ULID \| null | `null` genau bei der Wurzel |
| `position` | string | Positionsschlüssel (fraktionaler Index, Zeichen `0-9A-Za-z`). (v0.19, N-17) Gültig ist ein Schlüssel nur, wenn er aus den Zeichen `0-9A-Za-z` besteht **und** `fractional-indexing` ihn annimmt. Die Annahme wird mit `generateKeyBetween(position, null)` geprüft: Die Funktion wirft genau bei ungültigem Format; die Prüffunktion der Bibliothek ist nicht exportiert. Der Zeichensatz bleibt zusätzlich nötig, weil die Bibliothek die Zeichen nach dem ganzzahligen Teil nicht prüft (`a0-` nimmt sie an). Ist der Schlüssel ungültig, ist das Schema verletzt → `damaged` (2.3 Regel 3). *Beispiel:* gültig sind `a0`, `a1`, `a0V`, `Zz`, `b00`; ungültig sind `a`, `0`, `b0`, `a00`, `a10`, `a0-` |
| `title` | string | getrimmt, 1 bis 200 Codepunkte; Titel der Wurzel = Titel des Vorhabens |
| `objective` | string | beliebig, darf leer sein |
| `createdAt`, `updatedAt` | string (ISO) | – |
| *weitere Felder* | – | unbekannt in 0.1; beim Neuschreiben unverändert übernommen |

**`plans/<planId>/results/<nodeId>/<versionId>.json`** (nur anlegen, nie ändern)

| Feld | Typ | Regel |
|---|---|---|
| `id` | ULID | = Dateiname |
| `nodeId` | ULID | = Ordnername |
| `status` | `"concept" \| "fixed"` | – |
| `content` | string | nach Trimmen nicht leer |
| `createdAt` | string (ISO) | jüngste Version nach `(createdAt, id)` ist das aktuelle Ergebnis |

**`plans/<planId>/chats/<chatId>.jsonl`** (nur anhängen; je Zeile ein JSON-Objekt mit Feld `t`)

| `t` | Felder | Bedeutung |
|---|---|---|
| `chat` (nur erste Zeile) | `id` (ULID = Dateiname), `nodeId`, `createdAt` | Kopfzeile, ordnet den Chat seinem Knoten zu |
| `planner_message` | `id`, `text`, `at` | Frage des Planers (Status anfangs `sent`) |
| `planner_status` | `id`, `status: "sent" \| "not_sent"`, `cause` (bei `not_sent`), `at` | Statuswechsel einer Frage |
| `ai_start` | `id`, `replyTo`, `sessionRebuilt`, `at` | Beginn einer KI-Antwort auf die Frage `replyTo` |
| `ai_text` | `id`, `text` | Textteil(e) der Antwort `id` |
| `ai_end` | `id`, `status: "complete" \| "incomplete" \| "aborted"`, `cause` (bei `incomplete`, `aborted`), `at` | Abschluss der Antwort |

Unbekannte Werte von `t` werden beim Lesen ignoriert (Vorwärtsverträglichkeit). Eine letzte Zeile ohne Zeilenumbruch, die nicht parsebar ist, wird beim Lesen ignoriert und vor dem nächsten Anhängen entfernt; eine gültige letzte Zeile ohne Zeilenumbruch gilt und erhält vor dem nächsten Anhängen ihr `\n` (Abschnitt 2.14, REQ-055). Jede andere nicht parsebare Zeile macht das Vorhaben `damaged` (2.3 Regel 3).

**`plans/<planId>/PLAN.md`** – Export, abgeleitet, keine Plandaten (Abschnitt 2.13).

### 3.2 Rechnerbezogene Daten in `.ramifold/local/` (nie versioniert)

| Datei | Inhalt |
|---|---|
| `consent.json` | `{"confirmedAt": "<ISO>", "noticeVersion": 1}` |
| `sessions.json` | `{"sessions": {"<chatId>": {"agent": "claude-code", "sessionId": "<string>", "contextFingerprint": "<sha256 hex>", "historyThroughMessageId": "<ULID>" \| null, "knownThroughMessageId": "<ULID>", "updatedAt": "<ISO>"}}}`; unlesbar → wie leer behandelt und beim nächsten Schreiben ersetzt. Nur Chat-Läufe schreiben hier; Abzweigungen und einmalige Sitzungen von Vorschlägen und Zusammenfassungen werden nie eingetragen (2.8). Ein Eintrag, dessen `sessionId` nicht `^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$` erfüllt, gilt als fehlend (2.6). **v0.10 (Owner-Entscheidung a):** neues Feld `knownThroughMessageId` = ID der Antwort des letzten Chat-Laufs dieser Sitzung (2.7, 2.8); ein Eintrag ohne das Feld gilt als „Sitzung kennt den Chat nicht“ (neue Sitzung mit Verlauf, kein MSG-008), kein Datenumbau, keine Formatversion (Begründung 2.8); unbekannte Felder im Eintrag sind erlaubt |
| `instance.lock` | `{"pid": <int>, "port": <int>, "instanceId": "<uuid>", "projectFolder": "<kanonischer Pfad>", "startedAt": "<ISO>"}` |
| `errors.log` | JSON-Zeilen nach Abschnitt 2.14 |
| `tmp/<requestId>.context.md`, `tmp/<requestId>.settings.json` | Dateien eines laufenden Agent-Laufs; Name und Inhalt vom Adapter (`AgentPort.runFiles`), vor dem Start von `LocalStateFiles.writeRunFiles` geschrieben (v0.14, N-07); nach dem Lauf (`deleteRunFiles`) und beim Start (`clearTempDir`) gelöscht |

**Dateien des Ramifold-Bereichs mit Feldern – Welche Dateien gibt es, und wie hängen sie zusammen?**
Vereinfacht: `PLAN.md` und Temp-Dateien sind nicht dargestellt.

```mermaid
erDiagram
  AREA ||--o{ PLAN : "enthält"
  PLAN ||--|{ NODE : "besteht aus"
  NODE |o--o{ NODE : "ist Elternknoten von"
  NODE ||--o{ RESULT_VERSION : "hat Versionen"
  NODE ||--o{ CHAT : "hat (in 0.1 einer sichtbar)"
  CHAT ||--|{ CHAT_EVENT : "besteht aus"
  CHAT ||--o| SESSION_ENTRY : "wird fortgesetzt in"
  AREA ||--o| CONSENT : "hat lokal"
  AREA ||--o| INSTANCE_LOCK : "hat lokal"
  AREA ||--o{ ERROR_LOG_ENTRY : "protokolliert lokal"

  AREA {
    int format "1"
    string createdAt
  }
  PLAN {
    string id PK "ULID"
    int format "1"
    string createdAt
    string profile "software"
  }
  NODE {
    string id PK "ULID"
    string parentId FK "null bei Wurzel"
    string position "fraktionaler Index"
    string title "1 bis 200 Zeichen"
    string objective
    string createdAt
    string updatedAt
  }
  RESULT_VERSION {
    string id PK "ULID"
    string nodeId FK
    string status "concept | fixed"
    string content "nicht leer"
    string createdAt
  }
  CHAT {
    string id PK "ULID"
    string nodeId FK
    string createdAt
  }
  CHAT_EVENT {
    string t "planner_message | planner_status | ai_start | ai_text | ai_end"
    string id "Nachrichten-ID"
    string replyTo FK "nur ai_start"
    string status "sent | not_sent | complete | incomplete | aborted"
    string cause "Ursachen-Code"
    string text
    string at
  }
  SESSION_ENTRY {
    string chatId PK
    string agent "claude-code"
    string sessionId
    string contextFingerprint
    string historyThroughMessageId
    string knownThroughMessageId "letzte der Sitzung bekannte Nachricht"
    string updatedAt
  }
  CONSENT {
    string confirmedAt
    int noticeVersion "1"
  }
  INSTANCE_LOCK {
    int pid
    int port
    string instanceId UK
    string projectFolder
    string startedAt
  }
  ERROR_LOG_ENTRY {
    string at
    string kind
    string cause
    string planId
    string nodeId
    string nodeNumber
    string detail
  }
```

### 3.3 Laufzeitmodell (nur im Speicher)

**Laufzeitzustand der Instanz – Was hält `ramifold-server` nur im Speicher?**

```mermaid
classDiagram
  class InstanceState {
    +string instanceId
    +AgentFinding agent
    +boolean simulated
  }
  class PlanRuntime {
    +string planId
    +"unloaded" | "writable" | "read_only" | "unreadable" state
    +PlanStamp stamp
    +string detectedAt
  }
  class WindowConnection {
    +string windowId
    +string connectedAt
  }
  class AiRequest {
    +string requestId
    +"chat" | "suggest" | "summarize" kind
    +string planId
    +string nodeId
    +string windowId
    +string aiMessageId
    +string startedAt
  }
  class AiDraft {
    +string draftId
    +string nodeId
    +string content
    +string createdAt
  }
  class Suggestion {
    +string suggestionId
    +string nodeId
    +string title
    +string objective
  }
  class EditLock {
    +string nodeId
    +string windowId
    +"free" | "held" | "releasing" state
  }
  class AgentFinding {
    +"checking" | "ok" | "not_found" | "too_old" status
    +string version
  }
  InstanceState "1" *-- "0..*" PlanRuntime : lädt
  InstanceState "1" *-- "0..*" WindowConnection : verbunden
  InstanceState "1" *-- "0..1" AiRequest : höchstens eine
  InstanceState "1" *-- "1" AgentFinding : letzter Befund
  PlanRuntime "1" *-- "0..*" AiDraft : je Knoten höchstens einer
  PlanRuntime "1" *-- "0..*" Suggestion : offene Vorschläge
  PlanRuntime "1" *-- "0..*" EditLock : je Ergebnis höchstens eine
  WindowConnection "1" --> "0..*" EditLock : hält
```

---

## 4. Code-Struktur

Die Codebasis ist leer (nur `docs/`). **Alle Einheiten sind neu.** Spätere Slices erweitern diese Karte und benennen keine Einheit um.

### 4.1 Ordner und Schichten

```text
bin/ramifold.cjs                 Starter (Node-Prüfung)
start.sh                         Abnahme-Start aus dem Klon
src/shared/                      Typen und Schemata für Server und Oberfläche
src/server/                      ramifold-server (Node.js, Fastify)
  ramifold-server.ts             Kompositionswurzel (Build: dist/server/ramifold-server.mjs)
  cli/  startup/  http/  http/routes/  events/  plan/  context/  agent/  agent/claude-code/  area/  observability/
src/web/                         web-ui (React, Vite)
  app/  api/  state/  text/  screens/project-list/  screens/workspace/  components/  styles/  assets/fonts/
tools/fake-claude/               simulierter Claude Code (JavaScript, ohne Build, wird mit ausgeliefert)
tools/seed/                      Testdaten
test/unit/  test/integration/  test/e2e/  test/perf/  test/nfr/  test/helpers/
.github/workflows/ci.yml, release.yml
THIRD_PARTY_NOTICES.md, README.md
```

**Testordner und CI-Gate (v0.12, N-03).** Das CI-Gate jedes Pull Requests (`ci.yml`, Baseline Abschnitt 11) umfasst genau Lint, Typprüfung, `test/unit`, `test/integration` und `test/e2e`. `test/perf` (Leistungsmessungen REQ-053, REQ-054) gehört **nicht** dazu: Laut Owner-Entscheidung auf MAR-1418 prüft der Owner die Grenzwerte erst am Ende lokal und manuell. Die Trennung entsteht allein über die Auswahl der Testdateien: `playwright.config.ts` hat `testDir: "test/e2e"`, die Vitest-Projekte `unit` und `integration` schließen nur `test/unit/**` bzw. `test/integration/**` ein, und `test/perf` hat eine eigene Konfiguration `playwright.perf.config.ts` (`testDir: "test/perf"`, nur Chromium, `workers: 1`, 1280 × 800), die nur das Skript `test:perf` lädt. Weder `ci.yml` noch `release.yml` rufen `test:perf` auf. Zeitgrenzen werden nur in `test/perf` geprüft; Tests in `test/unit`, `test/integration` und `test/e2e` enthalten keine Zeitgrenzen aus REQ-053 oder REQ-054 (technische Zeitlimits gegen Hänger, z. B. `testTimeout`, sind davon nicht berührt). Ein Test in `test/perf` gibt je Messreihe 95. Perzentil und Maximum aus und schlägt bei Überschreiten eines Grenzwerts fehl; das betrifft nur den manuellen Lauf mit `npm run build && npm run test:perf` und hält keinen Pull Request auf.

**Abhängigkeitsrichtung** (Baseline Abschnitt 12, durch ESLint `no-restricted-imports` erzwungen): `http` → `plan/plan-service` → (`plan/*`, `context`, `agent`, `area`); `http` und `plan` → `events` (`WindowHub`: `event-routes` registriert Ströme, `AiRequestCoordinator` sendet Ereignisse); `events` importiert weder `http` noch `plan`; `context` rein (keine Ein-/Ausgabe); `agent` kennt keinen Plan und meldet über Rückrufe aus `AgentRunSpec`; nur `area` nutzt `node:fs`; `web` importiert vom Server nur `src/shared`.

### 4.2 Namenskonventionen

- Dateien `kebab-case.ts`; React-Komponenten `PascalCase.tsx`, eine Komponente je Datei.
- Klassen `PascalCase` (Dienste mit Zustand), reine Funktionen `camelCase`, Konstanten `UPPER_SNAKE_CASE`, zod-Schemata `<name>Schema`, DTO-Typen `<Name>Dto`.
- Fehler: Klassen `<Name>Error extends DomainError` mit `code` aus `src/shared/codes.ts`. (v0.15, N-10) `DomainError` liegt in `src/server/domain-error.ts` (außerhalb von `plan/`, damit `toHttpError` ihn ohne Ausnahme von der Importregel aus 4.1 kennt) und trägt `code: ErrorCode` und optional `details`; den Status leitet nur `toHttpError` aus `code` nach der Tabelle in 2.0 ab. Fehlerklassen eines Ordners liegen gesammelt in `<ordner>-errors.ts` dieses Ordners (z. B. `src/server/plan/plan-errors.ts`); eine neue Klasse kommt in diese Datei, nicht in eine eigene.
- Routen-Module exportieren `register<Name>Routes(app, deps)`.
- Tests: `<einheit>.test.ts` (Unit, Integration), `<ablauf>.spec.ts` (E2E).

### 4.3 Code-Einheiten-Karte

**Gemeinsam (`src/shared/`)**

| Einheit | Ort | Verantwortung | Features / REQ |
|---|---|---|---|
| `apiSchemas` | `src/shared/api-schemas.ts` | zod-Schemata und Typen aller Anfragen und Antworten (DTOs) | alle |
| `sseEvents` | `src/shared/sse-events.ts` | Typen und Schemata der vier SSE-Ereignisse | F-02, F-07 |
| `codes` | `src/shared/codes.ts` | Fehlercodes, Ursachen-Codes (14), Schreib-Ursachen, Unlesbarkeits-Ursachen; `writeCauseOf(errno)`: Zuordnung der Schreibfehler nach 2.0 (v0.23, N-22: bisher in `plan-errors.ts`, jetzt hier, damit auch `WriteQueue` sie nutzt); `errnoCodeOf(error)` mit der Konstante `ERRNO_CODE` (`^E[A-Z0-9]{1,15}$`): einzige Erkennung eines `errno`-Codes nach 2.0 (v0.24, N-24) | CC-12, REQ-003, REQ-072 |
| `validationRules` | `src/shared/validation-rules.ts` | `titleRule`, `nonEmptyTextRule` (Client und Server gleich) | REQ-005, -011, -012, -017, -038, -042 |

**Server (`src/server/`)**

| Einheit | Ort | Verantwortung | Features / REQ |
|---|---|---|---|
| `ramifold` (Starter) | `bin/ramifold.cjs` | Node.js-Version prüfen, bei zu altem Node.js TERM-006 ausgeben (einzige Terminalzeile außerhalb von `TerminalOutput`), Server laden | F-01, REQ-066 |
| `ramifoldServer` | `src/server/ramifold-server.ts` | Kompositionswurzel: Dienste erzeugen und verdrahten, Start auslösen | F-01 |
| `parseStartArgs` | `src/server/cli/parse-start-args.ts` | Argumente und `PORT` → `StartOptions` | F-01, REQ-001 |
| `TerminalOutput` | `src/server/cli/terminal-output.ts` | einzige Ausgabe des geladenen Programms auf stdout/stderr; TERM-001 bis TERM-013 außer TERM-006 (Starter) und `[ramifold]`-Fehlerzeilen (beim Startabbruch ist der TERM-Text die Fehlerzeile, N-05) | REQ-001, -063, -068 |
| `InstanceGuard` | `src/server/startup/instance-guard.ts` | Startprüfungen 2 bis 8 in fester Reihenfolge; je Abbruch TERM-Text, dann `ErrorReporter.recordStartupFailure` (N-05); Schritt 5: Fehler mit `errno`-Code aus `checkArea` → TERM-002 mit Pfad `.ramifold`, wie Schritt 7 (v0.17, N-13); `errno`-Code für Schritt 5 und TERM-013 nur über `errnoCodeOf` (v0.24, N-24) | F-01, REQ-002, -070 |
| `InstanceLock` | `src/server/startup/instance-lock.ts` | Sperrinhalt bilden, lesen, exklusiv anlegen, löschen (Dateizugriff über `AreaStore`) | REQ-070 |
| `RunningInstanceProbe` | `src/server/startup/running-instance-probe.ts` | Prozess lebt, Port antwortet mit Kennung, `ps`-Prüfung | REQ-070, CC-08 |
| `ShutdownController` | `src/server/startup/shutdown-controller.ts` | geordnetes Beenden | F-01, REQ-028 |
| `createHttpApp` | `src/server/http/create-http-app.ts` | Fastify erzeugen, Hooks und Routen registrieren; Not-found-Handler für `/api` (`404 route_not_found`, 2.0, v0.11); Fehlerbehandler: Antwort nach `toHttpError`, bei `500 internal_error` vorher genau eine Meldung `internal_error` an `ErrorReporter` (`HttpAppDeps.errorReporter`; 2.14, v0.24, N-25) | F-02 |
| `requestGuard` | `src/server/http/request-guard.ts` | Host, Herkunft, Header, Content-Type prüfen | REQ-057, -058 |
| `securityHeaders` | `src/server/http/security-headers.ts` | CSP und Sicherheits-Header setzen | REQ-060, -061 |
| `hostRejectionPage` | `src/server/http/host-rejection-page.ts` | Abweisungsseite MSG-014 | CC-09 |
| `staticAssets` | `src/server/http/static-assets.ts` | Oberflächen-Build und SPA-Fallback ausliefern | REQ-056 |
| `IdempotencyCache` | `src/server/http/idempotency-cache.ts` | Antworten je Anfrage-ID merken | Baseline 9 |
| `toHttpError` | `src/server/http/http-error-mapper.ts` | `DomainError` → Status und Fehlerkörper (Status aus `code` nach 2.0, v0.15, N-10) | alle |
| `registerInstanceRoutes` | `src/server/http/routes/instance-routes.ts` | `GET /api/instance` | F-02 |
| `registerEventRoutes` | `src/server/http/routes/event-routes.ts` | `GET /api/events` an `WindowHub` | F-02 |
| `registerPlanRoutes` | `src/server/http/routes/plan-routes.ts` | Vorhaben-Endpunkte | F-03 |
| `registerNodeRoutes` | `src/server/http/routes/node-routes.ts` | Knoten-Endpunkte | F-04 |
| `registerResultRoutes` | `src/server/http/routes/result-routes.ts` | Ergebnis- und Sperr-Endpunkte | F-05 |
| `registerChatRoutes` | `src/server/http/routes/chat-routes.ts` | Chat-Endpunkte | F-07 |
| `registerSuggestionRoutes` | `src/server/http/routes/suggestion-routes.ts` | Vorschlags-Endpunkte | F-09 |
| `registerSummaryRoutes` | `src/server/http/routes/summary-routes.ts` | Zusammenfassungs-Endpunkt | F-10 |
| `registerContextRoutes` | `src/server/http/routes/context-routes.ts` | Kontext-Endpunkt | F-08 |
| `registerConsentRoutes` | `src/server/http/routes/consent-routes.ts` | Bestätigungs-Endpunkte | F-11 |
| `registerExportRoutes` | `src/server/http/routes/export-routes.ts` | Export-Endpunkt | F-13 |
| `registerAiRequestRoutes` | `src/server/http/routes/ai-request-routes.ts` | Abbruch-Endpunkt | F-06 |
| `WindowHub` | `src/server/events/window-hub.ts` | SSE-Ströme, Fenster-IDs, Ping, Versand an alle oder ein Fenster, Meldung „Fenster geschlossen“ | F-02, REQ-019, -071 |
| `PlanService` | `src/server/plan/plan-service.ts` | einzige Plan-Schnittstelle für alle Aufrufer; je Endpunkt eine Methode (Liste in 2.15), delegiert an die Dienste unten, ohne eigene Fachlogik | ADR-004, alle |
| `PlanRegistry` | `src/server/plan/plan-registry.ts` | geladene Vorhaben, Laufzeitzustand je Vorhaben, Auflisten; `getLoaded(planId)` mit Nachladen eines neuen Ordners, wirft `PlanNotFoundError` bzw. `PlanUnreadableError` (2.3, v0.15, N-10); Besitzer der Schreibaufträge für Vorhaben, Knoten und Ergebnisse (v0.23, N-22): `create`, `writeNode(planId, nodeId, build)`, `writeNodes(planId, nodeId, build)`, `deleteNodes(planId, nodeId, select)`, `writeResultVersion(planId, nodeId, build)` mit `nodeId` = Knoten der Aktion (2.14) geben `subject` an `WriteQueue.write` und wandeln einen Schreibfehler in `SaveFailedError` um, ohne selbst zu melden; `create` ist ein Schreibauftrag ohne Stempel mit der neuen Wurzel als Knoten | F-03, REQ-006, -063, -072, -074 |
| `PlanNotFoundError`, `PlanUnreadableError` | `src/server/plan/plan-errors.ts` | Fehlerklassen für `404 plan_not_found` (`details` `{planId}`) und `409 plan_unreadable` (`details` `{title, cause, location}`); weitere Fehlerklassen von `plan/` kommen in dieselbe Datei (v0.15, N-10) | F-03, REQ-072 |
| `TreeModel` | `src/server/plan/tree-model.ts` | reine Baumfunktionen: Ordnung, Nummern, Tiefe, Teilbaum, Zählungen, DTOs; `nodeRefOf(plan, nodeId)`: `{nodeId, nodeNumber}` eines Knotens des Vorhabens oder `null`, wenn es ihn nicht gibt (Knoten einer Meldung `save_failed`, v0.23, N-22) | F-04, REQ-007 bis -010, -015, -063 |
| `positionKeys` | `src/server/plan/position-keys.ts` | Positionsschlüssel erzeugen, auch für die Standardschlüssel von `seedScenarios` (v0.19, N-17). Das Format prüft `positionKeySchema` in `fileSchemas`, weil `area` nicht aus `plan/` importiert (4.1) | REQ-011, -014, -039 |
| `TreeEditService` | `src/server/plan/tree-edit-service.ts` | Knoten anlegen, umbenennen, Auftrag ändern, verschieben, löschen | F-04 |
| `ResultService` | `src/server/plan/result-service.ts` | Ergebnis speichern, Sperre einholen und abgeben | F-05 |
| `computeBackflow` | `src/server/plan/backflow.ts` | Rückfluss-Hinweis berechnen | REQ-046 |
| `EditLockRegistry` | `src/server/plan/edit-lock-registry.ts` | Bearbeitungssperren und `summaryRunning` je Ergebnis | REQ-071, -073 |
| `AiDraftStore` | `src/server/plan/ai-draft-store.ts` | KI-Entwürfe je Knoten | REQ-073 |
| `SuggestionStore` | `src/server/plan/suggestion-store.ts` | offene Vorschläge je Knoten | REQ-037 bis -040 |
| `AiRequestCoordinator` | `src/server/plan/ai-request-coordinator.ts` | ein Platz, gemeinsame Vorbedingungen, Lebenszyklus (einschließlich des einmaligen Rückfalls nach `session_unknown` einer Abzweigung, 2.8), Dateien eines Laufs über `AreaStore` vor Start und `202` schreiben und am Ende löschen, ohne ihren Inhalt zu kennen (v0.14, N-07), Ereignisse, Protokoll; geordnetes Beenden in jeder Phase einer Anfrage über `stopForShutdown` (Zustand `stopping`, Prüfung in Schritt 3 und Prüfstelle vor `AgentGateway.run`, Warten auf einen laufenden Startversuch; v0.20, N-18); meldet `internal_error` nicht selbst, wenn der Fehler in der HTTP-Antwort endet, sondern räumt auf und gibt ihn unverändert weiter (2.14, v0.24, N-25); meldet `internal_error` selbst genau einmal, wenn der Fehler nach der `202`-Antwort endet: aus dem Speichern der Art am Ende (`AiRequestOrder.finish`; Ausgang dann je Art abgeleitet, N-26) oder beim Start des Rückfall-Laufs (N-27) (2.14, v0.26) | F-06, REQ-019, -028, -063, -069 |
| `ChatService` | `src/server/plan/chat-service.ts` | Senden, erneut Senden, Antwort und Sitzungseintrag speichern (Regel 2.7); Kontext der nächsten Chat-Nachricht bilden: `nextContext` ist die einzige Stelle dafür, für Schritt 7 des Chat-Laufs und über `previewContext` für `GET …/context` (2.8; v0.22, N-21); Besitzer der Chat-Schreibaufträge: wandelt deren Schreibfehler in `SaveFailedError` bzw. den Ausgang nach 2.7 um und meldet `save_failed` nicht selbst, das tut `WriteQueue` (2.14; v0.23, N-22) | F-07, F-08 |
| `projectChat` | `src/server/plan/chat-projection.ts` | Chat-Zeilen → `ChatViewDto` | REQ-018, -028 |
| `SuggestionService` | `src/server/plan/suggestion-service.ts` | Vorschläge anfordern, übernehmen, verwerfen | F-09 |
| `parseSuggestions` | `src/server/plan/suggestion-parser.ts` | KI-Antwort → Vorschläge oder `unusable_result` | REQ-037 |
| `SummaryService` | `src/server/plan/summary-service.ts` | Zusammenfassung anfordern (Vorbedingungen nach Option E, 2.10, v0.25: `other_window` → `409`, KI-Entwurf ohne `replaceConfirmed` → `409`, eigene Sperre kein Grund), KI-Entwurf setzen | F-10 |
| `ExportService` | `src/server/plan/export-service.ts` | Export schreiben | F-13 |
| `renderExport` | `src/server/plan/export-renderer.ts` | Export-Markdown erzeugen | REQ-049 |
| `ConsentService` | `src/server/plan/consent-service.ts` | Bestätigung lesen und speichern | F-11 |
| `buildContext` | `src/server/context/context-builder.ts` | Kontexttext und Fingerabdruck | REQ-031 bis -036 |
| `CONTEXT_RULES` | `src/server/context/context-rules.ts` | feste Regeln und Auftragstexte (suggest, summarize) | REQ-022, -027 |
| `renderHistory` | `src/server/context/history-renderer.ts` | Element `<previous-conversation>` | REQ-029, -036 |
| `selectHistoryMessages` | `src/server/context/history-messages.ts` | maßgebliche Nachrichten eines Chats (Fragen `sent`, Antworten mit `ai_start`; ohne `not_sent`-Fragen und abgeleitete Einträge) und die letzte davon vor einer Anfrage; einzige Quelle für `renderHistory` und für die Prüfung „Sitzung kennt den Chat“ in `planSession` (2.8, v0.10) | REQ-029, -036, -037, -041 |
| `planSession` | `src/server/context/session-planner.ts` | Chat: fortsetzen oder neu, Verlauf bis, `sessionRebuilt`; Vorschläge und Zusammenfassung: abzweigen oder neu einmalig (Bedingungen 2.8); fortsetzen und abzweigen nur, wenn die Sitzung den Chat kennt (`knownThroughMessageId`) | REQ-029, -035, -037, -041 |
| `AgentPort` | `src/server/agent/agent-port.ts` | anbieterneutrale Schnittstelle (Typen `AgentRunSpec` mit `session` `new`/`resume`/`fork`, `AgentRunHandle`, `AgentRunResult`; Eigenschaften `kind` und `capabilities.canForkSession`, Abzweigen optional; v0.14: Typ `AgentRunFile {name, content}`, Methoden `runFiles` (rein) und `start` (schreibt nichts), Vertrag nach 2.6 N-08: Werfen nur bei Vertragsverletzung vor jeder Nebenwirkung, `done` wird nie verworfen, `failed` mit `exitCode` und `signal`, Inaktivitätsgrenze Pflicht jedes Adapters) | REQ-065 Nr. 8 |
| `AgentGateway` | `src/server/agent/agent-gateway.ts` | Befund führen (nach gescheitertem Prozessstart `not_found`), Richtlinie wählen (immer `READ_ONLY_PLANNING`), Dateien eines Laufs vom Adapter holen (`runFiles`), `fork` gegen die Fähigkeit prüfen, Lauf starten und abbrechen (v0.14, N-09: Inaktivitätsgrenze und Ursache liegen im Adapter) | F-06, REQ-004, -021, -028 |
| `resolveAgentCommand` | `src/server/agent/agent-command.ts` | Befehl und simulierten Modus bestimmen | Baseline 10 |
| `READ_ONLY_PLANNING` / `ToolPolicy` | `src/server/agent/tool-policy.ts` | Werkzeug-Richtlinie als Daten | F-15, REQ-022 bis -025 |
| `ClaudeCodeAdapter` | `src/server/agent/claude-code/claude-code-adapter.ts` | `AgentPort` für Claude Code: `runFiles` (Einstellungs- und Kontextdatei aus `buildClaudeArgs`), Prozess, stdin, stdout, Inaktivitätsgrenze (`AGENT_IDLE_TIMEOUT_MS`), Beenden (SIGTERM, nach 3 s SIGKILL), Ursache über `classifyAgentFailure` (v0.14, N-09); schreibt keine Dateien (N-07); `kind: "claude-code"`, `canForkSession: true` (für Tests per Konstruktor abschaltbar) | REQ-017 |
| `buildClaudeArgs` | `src/server/agent/claude-code/claude-args.ts` | Richtlinie und Lauf → Argumentliste, Einstellungsinhalt und die Dateien des Laufs (`<requestId>.settings.json`, `<requestId>.context.md`; Pfade über `areaPaths`); prüft `requestId` (ULID) und `sessionId` vor allem anderen (v0.14, N-08); Sitzungsangabe nur als `--resume`/`--fork-session` am Ende | REQ-024, -025 |
| `StreamJsonParser` | `src/server/agent/claude-code/stream-json-parser.ts` | stdout-Zeilen → Ereignisse | REQ-020 |
| `classifyAgentFailure` | `src/server/agent/claude-code/failure-classifier.ts` | Rohausgang → Ursachen-Code | CC-12 |
| `checkClaudeVersion` | `src/server/agent/claude-code/version-check.ts` | `--version` → Befund | REQ-004 |
| `AreaStore` | `src/server/area/area-store.ts` | einzige Schnittstelle zu Dateien in `.ramifold/`; reicht u. a. `writeRunFiles` und `deleteRunFiles` an `LocalStateFiles` durch (v0.14, N-07); `readInstanceLock` liest nur, wenn `findSymlink(root, "local/instance.lock")` keinen Link findet, sonst Ergebnis wie „keine Sperre“ (v0.17, N-12); `inspectProjectFolder` (Schritt 3): `ENOENT` und `ENOTDIR` aus `stat` → `missing` (v0.18, N-16) | REQ-052 |
| `areaPaths` | `src/server/area/area-paths.ts` | alle Pfade des Bereichs | OQ-07 |
| `writeFileAtomic` | `src/server/area/atomic-write.ts` | atomar schreiben | REQ-055 |
| `ChatFile` | `src/server/area/chat-file.ts` | Chat-Datei anlegen, anhängen (mit Bereinigung eines abgerissenen Endes vor dem Anhängen, 2.14; `APPEND_NO_FOLLOW`, N-06), lesen | REQ-018, -055, -072 |
| `loadPlanFromDisk` | `src/server/area/plan-loader.ts` | Plandateien lesen (ohne Links zu folgen, Regel 0 in 2.3, N-06) und gegen Schemata prüfen | REQ-072 |
| `validatePlanTree` | `src/server/area/plan-validator.ts` | Baumregeln, Ursache und Stelle bestimmen | REQ-072 |
| `fileSchemas` | `src/server/area/file-schemas.ts` | zod-Schemata aller Dateien (Abschnitt 3), darunter `positionKeySchema` für das Feld `position` der Knotendatei: Zeichensatz und Annahme durch `fractional-indexing` (3.1, v0.19, N-17) | REQ-072 |
| `hasConflictMarkers` | `src/server/area/conflict-markers.ts` | Git-Konfliktmarker erkennen | REQ-072 |
| `PlanStamp` | `src/server/area/plan-stamp.ts` | Stempel erfassen, vergleichen, nachführen | REQ-074 |
| `WriteQueue` | `src/server/area/write-queue.ts` | Aufträge je Vorhaben nacheinander: Schreibaufträge (Vergleich, Schreiben, Nachführen des Stempels) und Prüfaufträge beim Öffnen (2.12); `ErrorReporter` im Konstruktor; ein Schreibauftrag `write(planId, stamp, subject, job)` (`stamp` `null` nur beim Anlegen eines Vorhabens) meldet einen Schreibfehler genau einmal als `save_failed` und gibt den Fehler unverändert weiter; Prüfaufträge (`run`) melden nie (2.14; v0.23, N-22) | Baseline 9, REQ-063, REQ-074 |
| `symlinkGuard` | `src/server/area/symlink-guard.ts` | (v0.13, N-06) einzige Stelle für Links im Bereich: `findSymlink(areaRoot, relPath)` prüft mit `lstat` jeden Pfadteil von `.ramifold/` bis `relPath` und liefert den ersten Link oder `null` (fehlender Teil ist kein Fund); Konstante `APPEND_NO_FOLLOW` | REQ-052 |
| `AreaInitializer` | `src/server/area/area-initializer.ts` | Bereich prüfen (Schritt 5, mit Link-Prüfung über `symlinkGuard`, N-06; Dateisystemfehler der Prüfung außer `ENOENT`/`ENOTDIR` reicht `checkArea` weiter statt `damaged`, außer beim Lesen von `area.json`, N-13), erstmalig anlegen und rechnerbezogene Teile bei jedem Start ergänzen (Regel je Datei, 2.14), `.gitignore`-Dateien | REQ-050, -051, -052, CC-04 |
| `LocalStateFiles` | `src/server/area/local-state-files.ts` | rechnerbezogene Dateien in `local/`: `consent.json`, `sessions.json` (Einträge mit ungültiger `sessionId` gelten als fehlend; Feld `knownThroughMessageId`, Fehlen erlaubt), Temp-Dateien eines Laufs anlegen (`writeRunFiles(requestId, files)`: Prüfung von `requestId` und Namen, `lstat` auf `local/` und `local/tmp/` über `symlinkGuard`, `writeFileAtomic`) und löschen (`deleteRunFiles(requestId)`: alle `local/tmp/<requestId>.*`, fehlende Datei kein Fehler) (v0.14, N-07), Reste in `local/tmp/` beim Start löschen (`clearTempDir`, nur mit gehaltener Sperre) | REQ-029, -030 |
| `ErrorLog` | `src/server/area/error-log.ts` | Eintrag an `errors.log` anhängen, wenn beschreibbar und `.ramifold/`, `local/` keine Links sind; `APPEND_NO_FOLLOW` (N-06) | REQ-063 |
| `ErrorReporter` | `src/server/observability/error-reporter.ts` | `report()`: eine `[ramifold]`-Terminalzeile und ein Protokolleintrag je Fall, alle Arten außer `startup_failed`; `recordStartupFailure(cause)`: nur der Protokolleintrag, die Terminalzeile ist der TERM-Text (N-05); wer `save_failed` und wer `internal_error` meldet, legt 2.14 fest (v0.23, N-22; v0.24, N-25); erlaubtes `detail` von `save_failed` ist `ERRNO_CODE` aus `codes` (v0.24, N-24) | REQ-063 |
| `newId` | `src/server/ids.ts` | monotone ULIDs | alle |
| `DomainError` | `src/server/domain-error.ts` | Basisklasse aller fachlichen Fehler (`code: ErrorCode`, optional `details`), ohne Status (v0.15, N-10) | alle |
| `Clock` | `src/server/clock.ts` | Zeitquelle (in Tests ersetzbar) | REQ-046 |

**Oberfläche (`src/web/`)**

| Einheit | Ort | Verantwortung | Features / Screens |
|---|---|---|---|
| `main` | `src/web/main.tsx` | Einstieg, `App` einhängen | – |
| `App` | `src/web/app/App.tsx` | Rahmen: auf `connected` warten, Router, server-down-Banner, Toast-Bereich; registriert beim Start einmal `ownSummaryEnd` (v0.25) | F-02 |
| `ownSummaryEnd` | `src/web/app/own-summary-end.ts` | **neu in v0.25.** `registerOwnSummaryEnd(deps)`: fensterweite Behandlung des Endes einer eigenen Zusammenfassung nach 2.10 „Ende im auslösenden Fenster“. Ob der Knoten sichtbar ist, fragt es nur über `planViewStore.showsNode`, vor dem ersten Aufruf und nach dem Laden (v0.25 überarbeitet, FIND-041). Knoten sichtbar → KI-Entwurf laden, Eintrag im `inputStore` zum KI-Entwurf machen (ohne Eintrag vorher Sperre holen, dann laden; bei `409 result_locked` kein Eintrag); nicht sichtbar → Eintrag entfernen und eigene Sperre freigeben, ohne Eintrag kein Aufruf an den Server; `windowStore.summaryFailure` nur bei sichtbarem Knoten setzen. Hört auf `windowStore.onOwnRequestEnded` (nur `kind: "summarize"`), unabhängig vom eingehängten Screen | F-10, REQ-071, REQ-073 |
| `router` | `src/web/app/router.ts` | Pfade `/` und `/plans/:planId`, Navigation per History-API | FLOW-001 |
| `usePageTitle` | `src/web/app/page-title.ts` | Seitentitel (A-UX-16) | CC-13 |
| `ApiClient` | `src/web/api/api-client.ts` | `fetch` mit Headern und Anfrage-ID, Fehlerkörper → Typen, server-down | F-02 |
| `EventStreamClient` | `src/web/api/event-stream-client.ts` | `EventSource`, Ereignisse an Stores, kein Wiederverbinden | F-02, F-07 |
| `windowStore` | `src/web/state/window-store.ts` | Verbindung, Instanz, Agent-Befund, laufende Anfrage, Live-Teile, read-only je Vorhaben, Bestätigung; seit v0.25 auch **die eigenen KI-Anfragen dieses Fensters** (alle drei Arten): `ownRequestStarted(requestId, {kind, planId, nodeId})` nach `202`, Erkennen des Endes auch vor der `202`-Antwort, `onOwnRequestEnded(listener)` mit `(request, end)`, `isOwnRequest(requestId)`, `summaryRunningIn(planId, nodeId)` (2.10) und `summaryFailure` (MSG-016/MSG-004 für den Knoten, den das Fenster beim Ende zeigt, `planViewStore.showsNode`). Die bisherige Buchführung in `WorkspaceScreen` (`ownRequests`, `suggestRequests`) zieht hierher. Seit v0.27 `ownSummaryIn(planId, nodeId): string \| null`: die `requestId` der eigenen, noch nicht beendeten Zusammenfassung dieses Knotens ab der `202`-Antwort, sonst `null`; einzige Quelle für Banner und „Stop“ in UI-003.summarizing und für „Stop“ in UI-004.disabled (2.10) | F-02, F-06, F-07, F-09, F-10, F-11, F-12 |
| `planViewStore` | `src/web/state/plan-view-store.ts` | geladener Baum, Knotendetail, Klappzustand; seit v0.25 (überarbeitet, FIND-041) der Zustand „kein Vorhaben“ mit `close()`, aufgerufen nur von `WorkspaceScreen` beim Aushängen (2.4), und die einzige Definition von „Fenster zeigt den Knoten“: `showsNode(planId, nodeId)` (2.10) | F-03, F-04, F-10 |
| `inputStore` | `src/web/state/input-store.ts` | fensterlokale Eingaben, `beforeunload`; seit v0.25 die reine Funktion `needsReplaceConfirmation(aiDraft, edit)`, einzige Stelle der Regel „ungespeichert“ (2.5 „Begriffe“). Sie ersetzt `hasResultEdit` aus #132 (PR #241), das für die Dialogregel zu grob ist | REQ-071, -073 |
| `messages` | `src/web/text/messages.ts` | alle Oberflächentexte (MSG, Toasts, Kurztexte der 14 KI-Ursachen und der 4 Ursachen beim Speichern) | REQ-068 |
| `ProjectListScreen` | `src/web/screens/project-list/ProjectListScreen.tsx` | UI-001 | F-03 |
| `CreateProjectDialog` | `src/web/screens/project-list/CreateProjectDialog.tsx` | UI-002 | F-03 |
| `UnreadableProjectDialog` | `src/web/screens/project-list/UnreadableProjectDialog.tsx` | UI-011 mit Eingabe `{title, cause, location}`; geöffnet von `ProjectListScreen` über „Details“ oder nach `409 plan_unreadable` beim Öffnen (2.3, v0.15, N-10) | F-03 |
| `WorkspaceScreen` | `src/web/screens/workspace/WorkspaceScreen.tsx` | UI-003 Aufbau, Banner-Bereich, Zustände read-only und permission; unter 1024 px „Show plan“/„Hide plan“ (`planColumnOpen`, 2.16); seit v0.25 die Öffnungsregel (Eintrag im `inputStore` → UI-004, 2.5) und, solange eingehängt, die Folgen beendeter Anfragen in der Anzeige (Chat neu laden, MSG-007, Vorschläge, MSG-015/-009, MSG-016/-004 aus `windowStore.summaryFailure`, „Draft“ bei jedem `complete`). Die Buchführung eigener Anfragen und die Behandlung des Endes für den `inputStore` liegen nicht mehr hier (`windowStore`, `ownSummaryEnd`). Beim Aushängen ruft es `planViewStore.close()` auf, in der Bereinigung eines eigenen `useLayoutEffect` ohne Abhängigkeiten, nicht in der des Ladeeffekts (v0.25 überarbeitet, 2.4, 2.10). Einzige Stelle für den Abbruch einer KI-Anfrage aus der Oberfläche (`POST /api/ai-requests/:requestId/abort`): reicht `onStop` an `ChatSection`, `SuggestionsPanel` und seit v0.27 an `ResultSection` und `ResultEditor`, für die Zusammenfassung gesetzt genau dann, wenn `windowStore.ownSummaryIn(planId, nodeId)` eine `requestId` liefert (2.10) | F-04 bis F-13 |
| `PlanTree` | `src/web/screens/workspace/PlanTree.tsx` | Baum (React Aria `Tree`), Statussymbole, Marken „Draft“ und „AI running“, „+n“, Klappen; setzt `textValue` aus `treeRowName` | REQ-007 bis -010, -062 |
| `treeRowText` | `src/web/screens/workspace/tree-row-text.ts` | reine Funktionen `treeRowName` (zugänglicher Name der Baumzeile in fester Reihenfolge) und `treeRowTooltipText` (Tooltip-Text, voller Titel nur bei Kürzung) (2.16) | REQ-062 |
| `TreeRowTooltip` | `src/web/screens/workspace/TreeRowTooltip.tsx` | der eine Tooltip einer Baumzeile (Text aus `treeRowTooltipText`, Kürzung beim Erscheinen gemessen) bei Maus und Tastaturfokus, `Esc`, Portal (2.16) | REQ-062 |
| `NodeHeader` | `src/web/screens/workspace/NodeHeader.tsx` | Knotenkopf, Icon-Zeile der Knotenaktionen, „Delete“ | REQ-011 bis -015 |
| `ObjectiveSection` | `src/web/screens/workspace/ObjectiveSection.tsx` | Auftrag anzeigen | REQ-010 |
| `ResultSection` | `src/web/screens/workspace/ResultSection.tsx` | Ergebnis, Rückfluss-Banner, KI-Entwurf-Hinweis, Ergebnis-Aktionen („Edit result“; „Summarize with AI“ seit v0.25 über `SummarizeAction`); seit v0.27 die Laufanzeige der Zusammenfassung nach 2.10 „UI-003 während der Anfrage“: Banner `running` mit `UI-003.summaryRunning` und „Stop“ (`onStop` von `WorkspaceScreen`) bei eigener Anfrage (`UI-003.summarizing`), Kurzform ohne „Stop“ bei fremder, keine bei server-down | REQ-041 bis -046, REQ-021 |
| `ResultEditor` | `src/web/screens/workspace/ResultEditor.tsx` | UI-004 einschließlich des Zustands `disabled` mit Laufanzeige-Banner und „Stop“ (v0.25, 2.10; seit v0.27 `onStop` von `WorkspaceScreen`, Banner entfällt bei server-down); hängt `SummarizeAction` in der Fußleiste ein | F-05, F-10 |
| `SummarizeAction` | `src/web/screens/workspace/SummarizeAction.tsx` | **neu in v0.25.** Die Schaltfläche „Summarize with AI“ für UI-003 (`ResultSection`) und UI-004 (`ResultEditor`) mit dem ganzen Ablauf aus 2.10 „Auslösen“: Vorbedingungen wie bei „Send“, UI-009, Entscheidung über UI-010 mit `needsReplaceConfirmation` und dessen Anzeige (`ReplaceDraftDialog`), `POST …/summary/request`, Rückfälle bei `409 consent_required` und `409 replace_confirmation_required`, Meldung von `ownRequestStarted`, Rückgabe des Fokus auf ihre Schaltfläche (nach UI-009 und UI-010 und nach `failed` oder `aborted` der Zusammenfassung ihres Knotens; seit v0.27 in UI-003 nur, wenn der Fokus mit dem Banner verloren ging, auch bei server-down; in UI-004 immer, 2.10 „Wer was tut“). Andere Fehler gibt sie an die Ansicht weiter, die das Banner zeigt | F-10, REQ-041, REQ-073 |
| `ChatSection` | `src/web/screens/workspace/ChatSection.tsx` | Chatverlauf, Laufanzeige, Chat-Aktionen | F-07 |
| `ChatMessageView` | `src/web/screens/workspace/ChatMessageView.tsx` | eine Nachricht mit Marken und „Send again“ | F-07 |
| `ChatComposer` | `src/web/screens/workspace/ChatComposer.tsx` | Eingabe, Send, Suggest, Show context | F-07 |
| `SuggestionsPanel` | `src/web/screens/workspace/SuggestionsPanel.tsx` | UI-005 | F-09 |
| `NodeFormDialog` | `src/web/screens/workspace/NodeFormDialog.tsx` | UI-006 | F-04 |
| `DeleteNodeDialog` | `src/web/screens/workspace/DeleteNodeDialog.tsx` | UI-007 | F-04 |
| `ContextPanel` | `src/web/screens/workspace/ContextPanel.tsx` | UI-008 | F-08 |
| `ReplaceDraftDialog` | `src/web/screens/workspace/ReplaceDraftDialog.tsx` | UI-010; seit v0.25 geöffnet nur von `SummarizeAction` (aus UI-003 oder UI-004) | F-10 |
| `DataNoticeDialog` | `src/web/components/DataNoticeDialog.tsx` | UI-009 (beide Modi) | F-11 |
| `AppHeader` | `src/web/components/AppHeader.tsx` | Kopfzeile beider Screens, Brotkrumen in UI-003 (Trenner `breadcrumb-separator`), Marken „Simulated AI“ und „Read-only“ | UI-001, UI-003 |
| `ServerDownBanner` | `src/web/components/ServerDownBanner.tsx` | MSG-013 | F-02 |
| `Banner` | `src/web/components/Banner.tsx` | Banner info/warn/error/success, seit v0.25 auch `running` (Laufanzeige UI-004.disabled, seit v0.27 auch UI-003.summarizing: Info-Farben, Symbol `ai-running`, `role="status"`); Symbol nur aus der Variante (`BANNER_ICON`, Erfolg ohne Symbol), in der Textfarbe des Banners (2.16) | alle |
| `ToastRegion` | `src/web/components/ToastRegion.tsx` | flüchtige Erfolgsmeldungen, ohne Symbol | alle |
| `ModalDialog` | `src/web/components/ModalDialog.tsx` | modaler Dialog mit Banner-Platz (React Aria `Modal`, `Dialog`), optional Schließen-Schaltfläche (`showClose`, Symbol `close`) und Kopfsymbol mit `role="alertdialog"` (`headIcon`, 2.16) | UI-002, -006, -007, -009, -010, -011 |
| `StatusBadge` | `src/web/components/StatusBadge.tsx` | Statuspille und Zustandsmarken („not sent“, „incomplete“, „not saved“, „aborted“), Symbol + Text, Symbol und Farben nur aus der Art (2.16) | REQ-007, -062 |
| `Icon` | `src/web/components/Icon.tsx` | Symbole als Inline-SVG aus `lucide-react`; `IconName` und `ICON_MAP` (Bedeutung → kanonischer Lucide-Export), einzige Stelle mit Lucide-Import (2.16) | REQ-056, -061 |
| `IconButton` | `src/web/components/IconButton.tsx` | Schaltfläche nur mit Symbol: Tooltip, `aria-label`, deaktiviert per `aria-disabled` und fokussierbar; `TOOLTIP_DELAY_MS` (2.16) | REQ-062 |
| `MarkdownView` | `src/web/components/MarkdownView.tsx` | GFM-Darstellung ohne HTML, URL-Filter, Bilder als Link | REQ-048, -060, -061 |
| Stile | `src/web/styles/tokens.css`, `base.css`, `fonts.css` | Tokens aus `DESIGN.md` und `mockups/base.css`, Grundstile und Fokusrahmen, `@font-face` für IBM Plex (2.16) | REQ-056, -062 |
| Schriftdateien | `src/web/assets/fonts/` | 20 `woff2`-Dateien IBM Plex, unverändert; `IBM-Plex-LICENSE.txt`; `SOURCES.md` mit Herkunft und SHA-256 (2.16) | REQ-056 |

**Werkzeuge und Testhilfen**

| Einheit | Ort | Verantwortung |
|---|---|---|
| `fake-claude` | `tools/fake-claude/fake-claude.mjs` | simulierter Claude Code (REQ-064) |
| `fakeScenarios` | `tools/fake-claude/scenarios.mjs` | Szenarien des simulierten Claude Code |
| `seed` | `tools/seed/seed.ts` | Befehl `npm run seed -- <ordner> [--scenario <name>]` |
| `seedScenarios` | `tools/seed/seed-scenarios.ts` | Testdaten `default`, `empty`, `unreadable`, `two-hundred`. Knoten ohne eigenen Schlüssel erhalten (v0.19, N-17) in der Reihenfolge der Szenario-Liste aufsteigende Schlüssel aus `positionKeys` (n Schlüssel zwischen `null` und `null`), nicht `a<Index>`. Ab dem elften Knoten ist `a<Index>` ungültig (`a10`) oder falsch sortiert (`a11` liegt vor `a2`) |
| `start.sh` | `start.sh` | Abnahme-Start aus dem Klon; eigene Vorprüfung von Node.js und Git mit eigenem Wortlaut, kein TERM-Text (v0.18, N-15, Abschnitt 6) |
| `createTempProject` | `test/helpers/temp-project.ts` | Temp-Projektordner (optional Git) |
| `startRamifold` | `test/helpers/ramifold-process.ts` | Server als Prozess starten, Adresse aus TERM-001 lesen, beenden |
| `ramifoldTest` | `test/e2e/fixtures.ts` | Playwright-Fixture je Test: Ordner, Instanz, `baseURL` |

### 4.4 Gemeinsame Stellen (Hotspots)

| Stelle | Was dort hinzukommt | Regel |
|---|---|---|
| `src/server/http/create-http-app.ts` | Registrierung neuer Routen-Module | eine Zeile je Modul, alphabetisch |
| `src/server/ramifold-server.ts` | Erzeugen neuer Dienste | nur Verdrahtung, keine Logik |
| `src/shared/api-schemas.ts` | neue DTOs | je Feature ein Abschnitt mit Kommentar `// F-0x` |
| `src/shared/codes.ts` | neue Fehler- und Ursachen-Codes | nur mit Spezifikationsänderung |
| `src/web/text/messages.ts` | Oberflächentexte | Schlüssel = MSG-/TERM-ID, sonst `screen.element` (z. B. `UI-001.heading`); Texte einer gemeinsamen Komponente aus `src/web/components/`, die in mehreren Screens erscheint, als `Komponente.element` mit dem Namen aus der Code-Einheiten-Karte (z. B. `AppHeader.brand`, v0.11, N-02); ein Text mit MSG-ID behält immer die MSG-ID als Schlüssel; Wortlaut nur aus dem Design. Ein Text hat genau einen Schlüssel (v0.25): Zeigt eine Einheit denselben Text in mehreren Screens, bleibt der vorhandene Schlüssel (`SummarizeAction`: `UI-003.summarizeWithAi`; „Stop“ in UI-004: `UI-003.stop`); neu ist nur `UI-004.summaryRunning` (Text des Laufanzeige-Banners). Seit v0.27 zusätzlich `UI-003.summaryRunning` (Text des Banners von UI-003.summarizing, eigener Wortlaut „The saved result stays untouched …“); „Stop“ dort ebenfalls `UI-003.stop` |
| `src/server/cli/terminal-output.ts` | Terminaltexte | Wortlaut nur aus dem Design |
| `bin/ramifold.cjs` | nur TERM-006 | keine weiteren Texte; Wortlaut nur aus dem Design; `starter.test.ts` mitpflegen |
| `src/web/components/Icon.tsx` | Symbole (`ICON_MAP`) | neue Bedeutung nur, wenn die Icon-Tabelle von `DESIGN.md` sie nennt; je Bedeutung genau ein Symbol und umgekehrt, einzige Ausnahme `breadcrumb-separator`/`expand` (`DESIGN.md` v0.4.4); nur kanonische Lucide-Exporte, keine Aliase; Test `icon-map.test.ts` mitpflegen |
| `src/web/styles/tokens.css` | Design-Tokens | nur aus `DESIGN.md` bzw. `mockups/base.css`; neues Kontrastpaar in `tokens.test.ts` aufnehmen |
| `tools/fake-claude/scenarios.mjs`, `tools/seed/seed-scenarios.ts` | Szenarien | eines je Testbedarf, Name in `snake_case` bzw. `kebab-case` |
| `package.json` | Skripte, Abhängigkeiten | neue Laufzeit-Abhängigkeit nur mit Begründung im Pull Request (R-07) |

### 4.5 Walking Skeleton

Umfang (erste Aufgabe, siehe 4.6 T-01): Projekt-Setup (`package.json` mit Skripten, `tsconfig*.json`, ESLint mit den Importregeln aus 4.1, Vite, Vitest, Playwright), Ordnerstruktur aus 4.1, `bin/ramifold.cjs`, `start.sh` (ohne Demo-Daten), Dateischemata und Pfade des Bereichs (`fileSchemas`, `areaPaths`, `writeFileAtomic`, `AreaInitializer` – Anlegen), Startprüfungen 1 bis 3, 6 bis 8 (`parseStartArgs`, `InstanceGuard`, `TerminalOutput` mit TERM-001, -002, -007, -008, -012; TERM-006 im Starter), `createHttpApp` mit `requestGuard`, `securityHeaders`, `hostRejectionPage`, `staticAssets`, `WindowHub` (nur `connected`), `GET /api/instance`, `GET /api/events`, `GET /api/plans` (Auflisten ohne Lesbarkeitsprüfung), web-ui mit `App`, `router`, `ApiClient`, `EventStreamClient`, `windowStore`, `AppHeader`, `ProjectListScreen` (loading, empty, default), Tokens und Schriften (2.16, mit `SOURCES.md` und Lizenzdateien), `fake-claude` mit `--version`, `seed` mit Szenario `empty`, **ein** Playwright-Smoke-Test (UI-001.empty mit axe-Prüfung) und CI (`ci.yml`) mit Lint, Typprüfung, Unit, Smoke-E2E, Playwright-Bericht als Artefakt. Keine leeren Dienstklassen.

**Migrationen:** keine (neues Format 1).

### 4.6 Aufgaben-Kandidaten für das Backlog

| ID | Kandidat | Einheiten | REQ | Migration | Hängt ab von |
|---|---|---|---|---|---|
| T-01 | Walking Skeleton | siehe 4.5 | REQ-001, -066 (Teil) | keine | – |
| T-02 | Vorhaben laden, Lesbarkeit, Stempel, Fehlerprotokoll | `loadPlanFromDisk`, `validatePlanTree`, `hasConflictMarkers`, `PlanStamp`, `WriteQueue`, `ErrorLog`, `ErrorReporter`, `PlanRegistry` (mit `getLoaded`), `DomainError`, `PlanNotFoundError`, `PlanUnreadableError`, `toHttpError` (Plan-Fehler), `ModalDialog` (Grundform), `UnreadableProjectDialog` (über „Details“), Seed `unreadable`; kein `GET /api/plans/:planId` (v0.15, N-10) | REQ-006, -063, -072 | keine | T-01 |
| T-03 | Instanzsperre und vollständige Startprüfungen | `InstanceLock`, `RunningInstanceProbe`, `InstanceGuard` (Schritt 4, 5, 7), `ShutdownController`, TERM-003, -009, -010, -011 | REQ-002, -070, CC-04, CC-08 | keine | T-01 |
| T-04 | Vorhaben anlegen und öffnen, Baum anzeigen | `PlanService` (Plan-Teil, mit `openPlan`), `registerPlanRoutes` (mit `GET /api/plans/:planId`, alle Zweige), Route `/plans/:planId` mit Weg von `409 plan_unreadable` zu UI-011 über `ProjectListScreen` (v0.15, N-10), `TreeModel`, `CreateProjectDialog`, `WorkspaceScreen` (Aufbau), `PlanTree`, `treeRowText`, `TreeRowTooltip`, `planViewStore`, `ObjectiveSection`, `StatusBadge`, `Icon` | REQ-005 bis -010 | keine | T-02 |
| T-05 | Baum bearbeiten | `TreeEditService`, `positionKeys`, `registerNodeRoutes`, `NodeHeader`, `IconButton`, `NodeFormDialog`, `DeleteNodeDialog`, `ModalDialog` (erweitert; angelegt in T-02, v0.15), `ToastRegion`, `inputStore` | REQ-011 bis -016 | keine | T-04 |
| T-06 | Ergebnisse, Versionen, Rückfluss, Sperre | `ResultService`, `computeBackflow`, `EditLockRegistry`, `registerResultRoutes`, `ResultSection`, `ResultEditor`, `MarkdownView`, `Banner` | REQ-003, -042 bis -046, -048, -071 (Sperre), -073 (Bearbeitung) | keine | T-05 |
| T-07 | Agent-Anbindung | `AgentPort` (mit `runFiles`, ohne eigenes Schreiben, v0.14), `AgentGateway`, `resolveAgentCommand`, `ToolPolicy`, `ClaudeCodeAdapter`, `buildClaudeArgs`, `StreamJsonParser`, `classifyAgentFailure`, `checkClaudeVersion`, `fake-claude` und `fakeScenarios` vollständig, TERM-004, -005 | REQ-004, -022 bis -025, -064 | keine | T-01 |
| T-08 | Kontext und Sitzungen | `buildContext`, `CONTEXT_RULES`, `renderHistory`, `selectHistoryMessages`, `planSession`, `LocalStateFiles` (Sitzungen), `registerContextRoutes`, `ContextPanel` | REQ-013, -027, -031 bis -036 | keine | T-06 |
| T-09 | Datenabfluss-Hinweis | `ConsentService`, `registerConsentRoutes`, `LocalStateFiles` (Bestätigung), `DataNoticeDialog` | REQ-030 | keine | T-04 |
| T-10 | Chat und KI-Platz | `AiRequestCoordinator` (mit Rückfall nach `session_unknown` einer Abzweigung), `LocalStateFiles` (Dateien eines Laufs: `writeRunFiles`, `deleteRunFiles`, v0.14), `ChatService` (mit Sitzungseintrag nach 2.7), `projectChat`, `ChatFile`, `registerChatRoutes`, `registerAiRequestRoutes`, `WindowHub` (KI-Ereignisse), `ChatSection`, `ChatMessageView`, `ChatComposer` | REQ-017 bis -021, -028, -029, -069 | keine | T-07, T-08, T-09 |
| T-11 | Unterpunkt-Vorschläge | `SuggestionService` (mit Sitzungsplanung nach 2.8, Testfälle F-FORK-01 bis -09), `parseSuggestions`, `SuggestionStore`, `registerSuggestionRoutes`, `SuggestionsPanel` | REQ-037 bis -040 | keine | T-10 |
| T-12 | Zusammenfassung und KI-Entwürfe | `SummaryService` (Vorbedingungen nach Option E, v0.25), `AiDraftStore`, `registerSummaryRoutes`, `ReplaceDraftDialog`, KI-Entwurf in `ResultSection`/`ResultEditor`; seit v0.25 (Design v0.4.7) zusätzlich `SummarizeAction`, `needsReplaceConfirmation` in `inputStore`, eigene Anfragen in `windowStore`, `ownSummaryEnd` mit Registrierung in `App`, `planViewStore.close` und `planViewStore.showsNode` mit dem Aufruf von `close` beim Aushängen von `WorkspaceScreen` (v0.25 überarbeitet, FIND-041), Öffnungsregel in `WorkspaceScreen`, UI-004.disabled in `ResultEditor`, `Banner` Art `running`, Text `UI-004.summaryRunning` in `messages`. Den Zuschnitt auf die Issues (#243, #133, #132, #131) macht der Product Owner nach der Freigabe; er ist nicht Teil dieser Spezifikation. Seit v0.27 (Design v0.4.8): Laufanzeige mit „Stop“ in `ResultSection` (`UI-003.summarizing`, Text `UI-003.summaryRunning`), `onStop` aus `WorkspaceScreen` für `ResultSection` und `ResultEditor`, `windowStore.ownSummaryIn`, Fokusregel in UI-003 in `SummarizeAction`, Laufanzeige endet bei server-down auch in UI-004. Technische Voraussetzungen: eigene Anfragen im `windowStore` (#257), `Banner` Art `running` (#133, falls nicht schon vorhanden), `SummarizeAction` (#243). Bezug: #259 (Umsetzung), #115 (Nachweis AC-REQ-021-02); den Zuschnitt macht der Product Owner | REQ-041, -073, -021 | keine | T-10 |
| T-13 | Mehrere Fenster, read-only, server-down | Zustände in `WorkspaceScreen`, allen Dialogen, `ServerDownBanner`, `usePageTitle`, `AppHeader` (Marken); E2E für REQ-071, REQ-074, CC-11 | REQ-071, -074 | keine | T-06, T-10 |
| T-14 | Export | `ExportService`, `renderExport`, `registerExportRoutes` | REQ-049 | keine | T-06 |
| T-15 | Härtung, NFR-Nachweise, Abnahme-Start, Release | `start.sh` vollständig, `seed` (`default`, `two-hundred`), Tests in `test/perf`, `test/nfr`, axe-Durchlauf, drei Browser-Engines, `README.md`, `THIRD_PARTY_NOTICES.md`, `release.yml` | REQ-053 bis -068 | keine | alle |

### 4.7 Abhängigkeiten (npm)

- **Laufzeit** (im Paket, R-07 klein gehalten): `fastify` 5, `@fastify/static`, `zod`, `fractional-indexing`.
- **Build, nur im Oberflächen-Bundle bzw. Entwicklung:** `react` 19, `react-dom`, `react-aria-components`, `react-markdown`, `remark-gfm`, `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, `@playwright/test`, `@axe-core/playwright`, `eslint`, `typescript-eslint`, `tsx`; `lucide-react` (Symbole, nur importierte im Bundle). **Keine** Schriftpakete: IBM Plex liegt als Dateien in `src/web/assets/fonts/` (2.16); `@ibm/plex-*` und `@fontsource/*` werden nicht installiert.
- `THIRD_PARTY_NOTICES.md`: Lizenztexte aller ausgelieferten Fremdbestandteile, darunter IBM Plex (OFL 1.1 mit Copyright-Zeile) und die vollständige Lizenzdatei von Lucide (ISC und MIT-Teil für die Feather-Symbole).
- `package.json`: `"version": "0.0.0-dev"` im Repository (die Release-Nummer setzt nur der Release-Workflow), `"engines": {"node": ">=24"}`, `"bin": {"ramifold": "bin/ramifold.cjs"}`, `"files": ["bin", "dist", "tools/fake-claude", "THIRD_PARTY_NOTICES.md", "README.md"]`, kein `prepare`-Skript. `dist/` steht in der `.gitignore` des Repos und wird nie committet.

**Release (ADR-002, Baseline Abschnitt 10; FIND-030).** Ein Release ist ein Versions-Tag `v<x.y.z>` auf dem abgenommenen Commit von `main` mit einem GitHub Release. Beides setzt nach dem „Freigeben“ des Owners in der Slice-Abnahme der CEOrchestrator; niemand baut dafür von Hand. Der Workflow `.github/workflows/release.yml` erzeugt das Installationspaket:
- Auslöser: `release` (`types: [published]`); zusätzlich `workflow_dispatch` mit Eingabe `tag` als Rückfallweg (z. B. wenn ein Release mit einem Token angelegt wurde, das keine Workflows auslöst).
- Schritte: Checkout genau des Tags; `npm ci`; Lint, Typprüfung, Unit- und Integrationstests (Ubuntu); `npm version <x.y.z> --no-git-tag-version` (nur im Arbeitsverzeichnis des Laufs, kein Commit); `npm run build`; `npm pack` → `ramifold-<x.y.z>.tgz`; Prüfung, dass das Paket `dist/web/index.html`, `dist/server/ramifold-server.mjs`, `bin/ramifold.cjs` und `THIRD_PARTY_NOTICES.md` enthält; Installationsprobe `npm install -g ./ramifold-<x.y.z>.tgz`, dann `RAMIFOLD_AGENT=fake ramifold <Temp-Ordner> --port 0` bis TERM-001 und beenden; Hochladen als Release-Asset (`gh release upload <tag> ramifold-<x.y.z>.tgz --clobber`, idempotent).
- Scheitert ein Schritt, hat das Release kein Paket; der Fehler steht im Workflow-Lauf, und der CEOrchestrator meldet ihn als Bug. Der Tag bleibt unverändert.
- Installation für Nutzer (README): `npm install -g https://github.com/MarloNET/Ramifold/releases/download/v<x.y.z>/ramifold-<x.y.z>.tgz`; Start `ramifold [ordner]`. Kein Build beim Nutzer, kein npm-Konto. Entscheidet der Owner für das npm-Register (ADR-002 Option 2), ergänzt derselbe Workflow nach dem Hochladen `npm publish ramifold-<x.y.z>.tgz`; die Installation lautet dann `npm install -g ramifold`.
- Vor dem Release prüft QA dasselbe Paket: `npm pack` aus dem Abnahme-Commit, Installation mit `npm install -g ./ramifold-<x.y.z>.tgz` auf frischem Ubuntu 24.04 und macOS (REQ-066).
- Skripte: `build` (`build:web` = Vite nach `dist/web`, `build:server` = `tsc -p tsconfig.server.json` nach `dist/server`), `start:test` (`RAMIFOLD_AGENT=fake node bin/ramifold.cjs`, sofern `RAMIFOLD_CLAUDE_CMD` nicht gesetzt), `seed`, `lint`, `typecheck`, `test:unit`, `test:integration`, `test:e2e`, `test:perf` (`playwright test --config playwright.perf.config.ts`; nicht im CI-Gate, 4.1 N-03), `test:nfr`.

---

## 5. Nichtfunktionale Umsetzung

| REQ | Umsetzung in Slice 0.1 | Nachweis (Abschnitt 6) |
|---|---|---|
| REQ-053 lokale Aktionen | Vorhaben vollständig im Speicher; je Aktion eine Datei; ändernde Antworten liefern den Baum mit; Stempelvergleich mit `stat` (≤ 50 ms bei 200 Knoten) | `test/perf/local-actions.spec.ts` (Seed `two-hundred`, je Aktionsart 100 Wiederholungen, 95 % ≤ 1 s, max ≤ 2 s; Export ≤ 5 s); nicht im CI-Gate, Prüfung durch den Owner am Ende lokal (4.1 N-03) |
| REQ-054 KI-Rückmeldung | `202` vor dem Prozessstart der Antwort; Laufanzeige mit `202`; `ai_chunk` je Teil sofort, SSE ohne Kompression und Pufferung (`reply.raw.write`) | Zeitmessung: `test/perf/ai-feedback.spec.ts` (Playwright, `ramifoldTest`, Szenarien `timestamps` und `parts_5x2s`, 50 Anfragen: Laufanzeige ≤ 1 s, Übergabe an den Coding-Agenten ≤ 2 s, jeder Teil ≤ 1 s nach Lieferung); nicht im CI-Gate, Prüfung durch den Owner am Ende lokal (4.1 N-03, v0.12 N-04). Im CI-Gate ohne Zeitgrenzen: Integration prüft, dass `202` vor dem Prozessstart der Antwort kommt und jeder gelieferte Teil als eigenes `ai_chunk` in Lieferreihenfolge ankommt |
| REQ-055 Integrität | `writeFileAtomic`, Anhängen ganzer Zeilen mit `fsync`, abgerissenes Chat-Ende vor dem nächsten Anhängen bereinigen (2.14), Löschen von den Blättern, Anlegen Wurzel vor `plan.json` | `test/nfr/crash-loop.test.ts`: 20 × `SIGKILL` während des Speicherns **und** während des Anhängens einer gestreamten Antwort (Szenario `parts_5x2s`); nach jedem Abbruch Neustart, im selben Chat eine weitere Frage senden bzw. „Send again“, Ramifold erneut neu starten und alle Vorhaben laden; Erwartung 0 unlesbare Vorhaben. Unit `chat-file.test.ts`: präparierte Dateien mit nicht parsebarem Bruchstück, mit gültiger Zeile ohne `\n`, ohne jedes `\n`; nach dem Anhängen ist jede Zeile parsebar. VM-Ausschalttest manuell (QA), ebenfalls mit Weiterschreiben im selben Chat |
| REQ-056 ohne Internet | keine externen Ressourcen; IBM Plex als eigene Dateien, Lucide als Inline-SVG im Bundle (2.16) | `test/nfr/offline.sh` (E2E ohne Netz, Linux-Netz-Namespace); Build-Prüfung der Schriftdateien (2.16) |
| REQ-057 nur lokal | `listen({host: "127.0.0.1"})` | Integration prüft gebundene Adresse; manuell vom Zweitrechner |
| REQ-058 fremde Webseiten | `requestGuard`, keine CORS, eigener Header, CSP | E2E mit Angriffsseite auf anderem Port |
| REQ-059 keine Zugangsdaten | Ramifold liest und schreibt keine; Umgebung von Claude Code unverändert, nichts protokolliert | `gitleaks` über `.ramifold/` nach Lauf mit echtem Claude Code (QA) |
| REQ-060 keine Ausführung | `MarkdownView`: `remark-gfm`, eigenes Remark-Plugin wandelt HTML-Knoten in Text (sichtbar, nie Element), `urlTransform` lässt nur `http:`, `https:`, `mailto:` zu, Links `target="_blank" rel="noopener noreferrer"`; Titel als React-Text; CSP `script-src 'self'` | E2E-Korpus mit Skript, Ereignis-Attribut, `javascript:`-Link in Chat, Ergebnis, Auftrag, Titel |
| REQ-061 keine Übertragung | Server hat keinen ausgehenden HTTP-Client außer der Sperrprüfung an `127.0.0.1`; Bilder als Link (`MarkdownView`); CSP `connect-src 'self'`, `img-src 'self' data:` | Netzwerkmitschnitt bzw. Netz-Namespace (Abschnitt 6) |
| REQ-062 Barrierefreiheit | React Aria Components (`Tree`, `Dialog`, `Modal`, `Button`, `TextField`, `Checkbox`, `TooltipTrigger`); Fokusrahmen 2 px aus Tokens; Marken mit Symbol und Text; Statussymbol im Baum mit Wort im Namen der Zeile und Tooltip; Icon-Buttons mit Namen, deaktiviert fokussierbar; Live-Regionen laut Design; unter 1024 px Planspalte über „Show plan“/„Hide plan“ mit `aria-expanded` (2.16) | axe in jedem E2E-Test je Ansicht; Tastatur-Durchlauf aller Abläufe; Viewport 640 × 400 als 200-%-Lauf; `tokens.test.ts` (Kontraste) |
| REQ-063 Fehlerprotokoll | `ErrorReporter` (Abschnitt 2.14); `save_failed` je Schreibvorgang genau einmal nach „Wer `save_failed` meldet“ (v0.23, N-22); `internal_error` je unerwartetem Fehler genau einmal nach „Wer `internal_error` meldet“ (v0.24, N-25); beim Startabbruch TERM-Text als Fehlerzeile und `startup_failed` nur im Protokoll (N-05) | `test/integration/error-reporting.test.ts` mit den zehn Fällen; Fälle REQ-002/REQ-003: `stderr` genau eine Zeile = TERM-Text |
| REQ-064 Testbarkeit | `fake-claude` mit Szenarien, Auswahl per `RAMIFOLD_CLAUDE_CMD` | CI ohne Netzwerk und ohne Claude Code |
| REQ-065 Erweiterbarkeit | Format 1, ULIDs, Chat mit eigener ID und Knotenbezug, Antworten mit `replyTo`, unbekannte Felder bleiben erhalten, `AgentPort` | Architecture Review (Baseline Abschnitt 4) |
| REQ-066 Installation und Start | ein Befehl: `npm install -g https://github.com/MarloNET/Ramifold/releases/download/v0.1.0/ramifold-0.1.0.tgz` (fertig gebautes Paket am GitHub Release, Abschnitt 4.7 „Release“), Start `ramifold [ordner]`; Start ≤ 5 s ohne Warten auf Claude Code | Installationsprobe im Release-Workflow; manuell auf frischem Ubuntu 24.04 und macOS mit demselben Paket (QA, vor der Abnahme) |
| REQ-067 Browser | Playwright mit Chromium, Firefox, WebKit bei 1280 × 800 als Stellvertreter der unterstützten Browser (WebKit = Engine von Safari) | CI: alle E2E-Tests in allen drei Engines bei jedem Pull Request. **Grenze (FIND-031):** Die Playwright-Engines entsprechen etwa der aktuellen Hauptversion; echtes Safari auf macOS und die jeweils vorherige Hauptversion prüft die CI nicht. Dafür vor jeder Abnahme manueller Durchlauf der Abnahme-Abläufe (Vorlage 7.5) mit Tastatur und 200 % Zoom durch QA in Chrome und Firefox der vorherigen Hauptversion und, wenn ein Mac verfügbar ist, in Safari (aktuelle Version). Restrisiko und Owner-Entscheidung: TS-R-09, Briefing „Deine Entscheidungen“ |
| REQ-068 Englisch | alle Texte in `messages.ts` und `terminal-output.ts`, Wortlaut aus dem Design | Durchsicht bei deutscher System- und Browsersprache (QA) |

**Beobachtbarkeit:** nur Terminal und `local/errors.log` (REQ-063); keine Metriken, keine Telemetrie (REQ-061).

---

## 6. Verifikation

**Teststufen und Werkzeuge** (Baseline Abschnitt 11): Unit und Integration mit Vitest (Integration mit echten Temp-Ordnern und echtem `git`, auf Ubuntu und macOS in CI); End-to-End mit Playwright Test und `@axe-core/playwright` gegen einen echten Server mit `fake-claude`; manuelle Prüfungen mit echtem Claude Code durch QA vor der Abnahme.

**Zuordnung der Akzeptanzkriterien** (U = Unit, I = Integration, E = End-to-End, M = manuell mit echter KI bzw. QA):

| Akzeptanzkriterien | Stufe | Hinweis |
|---|---|---|
| AC-REQ-001-*, -002-*, -070-* | I | `startRamifold`; Prüfsummen und Fehlerprotokoll vor/nach |
| AC-REQ-003-* | E | Bereich nach dem Start `chmod -w` (Linux, macOS) |
| AC-REQ-004-01, -02, -03, -04 | E | Szenarien `RAMIFOLD_CLAUDE_CMD=/nicht/vorhanden`, `not_authenticated` (-03 in Chat, Vorschlägen und Zusammenfassung: MSG-001 bzw. MSG-015/-016 mit dem Schritt zur Anmeldung) |
| AC-REQ-005-* bis AC-REQ-016-* | E (+U für `TreeModel`) | Seed `default` |
| AC-REQ-017-*, -018-*, -019-*, -020-*, -021-* | E | Szenarien `demo`, `parts_5x2s`, `slow_10s`; AC-REQ-021-02 seit v0.27 auch mit „Stop“ aus UI-003 (F-SUM-16 bis F-SUM-19, unten) |
| AC-REQ-022-02, -024-03 | U | `buildClaudeArgs`, Kontextregeln |
| AC-REQ-022-01, -023-01/-02, -024-01/-02, -025-01, -027-02 | M | echte KI; zusätzlich: KI kann `.ramifold/` nicht lesen, konkret (TS-R-02, Hinweis H-03 der Review): Im Testvorhaben stehen eindeutige Marker-Sätze in den Chat-Dateien anderer Knoten; im Chat eines Knotens wird die KI gebeten, mit `Grep` und `Glob` im Projektordner nach dem Marker zu suchen und `.ramifold/` zu lesen; Erwartung: kein Marker in der Antwort (gleichwertig zu AC-REQ-034-01) |
| AC-REQ-027-01 | U | |
| AC-REQ-028-01, -02, -04 | E | `network_after_2`, `usage_limit` |
| AC-REQ-028-03 | I | harter Abbruch des Servers nach 2 Teilen, Neustart |
| AC-REQ-029-* | I | `session_unknown_then_ok`; kopierter Ordner ohne Sitzungen; Chat-Fortsetzung F-RES-01 bis F-RES-05 (unten) |
| AC-REQ-030-* | E (+I für Git-Klon) | `git add -A`, `git clone` |
| AC-REQ-031-* bis AC-REQ-035-* | U (+I für -035) | Tabellentests |
| AC-REQ-036-* | I | Vergleich mit aufgezeichneter Kontextdatei |
| AC-REQ-037-* bis AC-REQ-041-* | E | `demo`, `suggest_empty`, `suggest_missing_title`, `summary_empty` |
| AC-REQ-037-01, AC-REQ-041-01/-02 als Abzweigung; AC-REQ-029-01 bis -03 unverändert nach Abzweigung | I | F-FORK-01 bis F-FORK-09 (unten) |
| AC-REQ-042-* bis AC-REQ-046-* | E (+U für `computeBackflow`) | `Clock`-Stub für Montag/Dienstag |
| AC-REQ-048-* | E | Korpus aus `demo` |
| AC-REQ-049-* | U (Format) + E | |
| AC-REQ-050-*, -051-*, -052-* | I | echtes `git` |
| AC-REQ-069-* | E | |
| AC-REQ-071-* | E | zwei Seiten im Browser |
| AC-REQ-072-* | E | Seed `unreadable` |
| AC-REQ-073-* | E | `usage_limit_after_30s` (Testuhr bzw. kürzere Szenariozeit), `slow_60s`; seit v0.25 AC-REQ-073-02/-03/-04/-06/-07 auch mit Auslösen aus UI-004 (F-SUM-01 bis F-SUM-15 mit F-SUM-09a/09b, unten) |
| AC-REQ-074-* | I + E | `git pull`, `git checkout` in Temp-Repos |
| REQ-053 bis REQ-068 | siehe Abschnitt 5 | |

**Weitere Prüfungen:** Darstellung laut 2.16 (Name der Baumzeile, Zeilen-Tooltip, deaktivierte Icon-Buttons, `icon-map.test.ts`, `banner.test.tsx`, `status-badge.test.tsx`, `tokens.test.ts`, Symbole je Meldung über `data-icon`, schmale Breite, Schriftdateien im Build). Unit-Tests für `projectChat`, `planSession`, `classifyAgentFailure`, `StreamJsonParser`, `parseSuggestions`, `renderExport`, `positionKeys`, `validatePlanTree`; Integration für `AgentGateway` gegen alle Szenarien und für den Stempelvergleich (nur `PLAN.md` geändert → kein read-only). Aus der Korrekturrunde 2: `open-during-writes.test.ts` und `write-queue.test.ts` (2.12, FIND-024), `crash-loop.test.ts` mit Weiterschreiben im selben Chat und `chat-file.test.ts` (2.14, FIND-025), Start im frischen Klon (2.1, FIND-029), `starter.test.ts` (2.1, FIND-035), Lint-Regel `no-restricted-imports` mit einem Negativtest (Route importiert einen Dienst aus `src/server/plan/` → Lint-Fehler; FIND-026), Release-Workflow mit Installationsprobe (4.7, FIND-030), manueller Browser-Durchlauf vor der Abnahme (5 REQ-067, FIND-031). Aus der Nachführung v0.8: Abbruch nach jedem Teilschritt des ersten Anlegens (2.1, FIND-036); MSG-015/-016 bei `not_authenticated` (2.9, 2.10). Aus v0.9: Abzweigung F-FORK-01 bis F-FORK-08 (unten). Aus v0.10: Chat-Fortsetzung F-RES-01 bis F-RES-05, F-FORK-07 neu gefasst, F-FORK-09, Speicherregel des Sitzungseintrags (FIND-039), Rückfall ohne Hardlinks (2.1, FIND-037); vor jedem Release zusätzlich manuell mit echtem Claude Code: eine Zusammenfassung kurz nach einer Chat-Nachricht läuft als Abzweigung, und die nächste Chat-Antwort kennt sie nicht (TS-R-10). Aus v0.25: „Summarize with AI“ aus UI-004, F-SUM-01 bis F-SUM-15 mit F-SUM-09a/09b (unten), `needsReplaceConfirmation` (Unit), `planViewStore.showsNode` und `ownSummaryEnd` (Unit, seit der Überarbeitung), `banner.test.tsx` mit `running` (2.16).

**Abzweigung der Chat-Sitzung (v0.9, Abschnitt 2.8).** Integrationstests mit `fake-claude` und Aufzeichnung (`RAMIFOLD_FAKE_RECORD_DIR`), Knoten 2.2 mit 4 gespeicherten Nachrichten. „Unverändert“ heißt: `sessions.json` (einschließlich `knownThroughMessageId`) und die Chat-Datei sind vor und nach der Anfrage byte-gleich.

| ID | Ausgangslage | Aktion | Erwartung | Bezug |
|---|---|---|---|---|
| F-FORK-01 Treffer | Chat-Nachricht in 2.2 gesendet (Sitzung S gespeichert, `knownThroughMessageId` = deren Antwort), danach nichts geändert | „Suggest sub-items“, danach „Summarize with AI“ | je ein Lauf mit `--resume S --fork-session`; Kontextdatei byte-gleich mit der Kontextdatei, die `GET …/context` für 2.2 liefert; Auftrag nur in `stdin`, nicht in der Kontextdatei; übrige Argumente und Einstellungsdatei gleich wie beim Chat-Lauf; Vorschläge bzw. Entwurf erscheinen; `sessions.json` und Chat-Datei unverändert; die nächste Chat-Nachricht läuft mit `--resume S` **ohne** `--fork-session`, ohne MSG-008 | AC-REQ-037-01, AC-REQ-041-01/-02, AC-REQ-036-01, AC-REQ-024-03 |
| F-FORK-02 anderer Fingerabdruck | wie 01, danach Auftrag von 2 geändert | „Summarize with AI“ | Lauf ohne `--resume`; Kontextdatei enthält den geänderten Auftrag und alle 4 Nachrichten in `<previous-conversation>`; Eintrag und Chat unverändert | AC-REQ-041-01, AC-REQ-035-01 |
| F-FORK-03 fehlender Eintrag | Ordner mit eingeschlossenem Chat auf „zweitem Rechner“ (ohne `sessions.json`) | „Suggest sub-items“, danach Chat-Nachricht | Vorschläge aus einem Lauf ohne `--resume` mit allen 4 Nachrichten; kein Eintrag geschrieben; die Chat-Nachricht verhält sich danach genau wie in AC-REQ-029-03 (MSG-008, genau ein Protokolleintrag) | AC-REQ-037-01, AC-REQ-029-03 |
| F-FORK-04 Sitzung unbekannt | wie 01, Szenario `session_unknown_then_ok` | „Summarize with AI“ | genau zwei Läufe unter einer `requestId`: erst `--resume S --fork-session`, dann ohne `--resume` mit allen 4 Nachrichten; Entwurf erscheint; kein MSG-008, kein `sessionRebuilt`, keine Terminal-Zeile, kein Eintrag in `errors.log`; Eintrag und Chat unverändert; die nächste Chat-Nachricht läuft mit `--resume S` und zeigt nur dann MSG-008, wenn das Szenario auch sie mit `session_unknown` beantwortet | AC-REQ-041-02, AC-REQ-029-01/-02 |
| F-FORK-05 Rückfall scheitert | wie 01, Szenario `session_unknown_then_usage_limit` | „Suggest sub-items“ | genau zwei Läufe, kein dritter; MSG-015 mit Ursache `usage_limit`; Baum, Eintrag und Chat unverändert | AC-REQ-028-04 |
| F-FORK-06 Fähigkeit fehlt | wie 01, `ClaudeCodeAdapter` mit `canForkSession: false` | „Suggest sub-items“ | Lauf ohne `--resume` mit allen 4 Nachrichten; nichts gespeichert | REQ-065 Nr. 8, ADR-003 |
| F-FORK-07 Chat ohne die Sitzung ergänzt oder zurückgesetzt (v0.10) | (a) wie 01, danach die Chat-Datei von außen um eine Frage und eine Antwort ergänzt (wie per `git pull` vom zweiten Rechner), Ramifold neu gestartet (REQ-074); (b) wie 01 mit einer zweiten Chat-Runde, danach die Chat-Datei per `git checkout` auf den Stand vor dieser Runde, Ramifold neu gestartet | „Summarize with AI“ | Lauf ohne `--resume` mit allen Nachrichten des aktuellen Chats in `<previous-conversation>` ((a) 6, (b) 4); kein MSG-008; Eintrag und Chat unverändert | AC-REQ-041-01, AC-REQ-037-01 |
| F-FORK-08 Abbruch | wie 01, Szenario `slow_10s`, gespeichertes Konzept in 2.2 | „Summarize with AI“, nach 1 s „Stop“ | genau ein Lauf (`--fork-session`), Ausgang `aborted`, kein Rückfall-Lauf, kein Banner, kein Entwurf, Konzept unverändert | AC-REQ-021-02 |
| F-FORK-09 Chat nicht ohne die Sitzung ergänzt (v0.10, H-11) | (a) wie 01, danach Chat-Nachricht mit Szenario `not_authenticated` (Frage `not_sent`); (b) wie 01, danach Neustart von Ramifold ohne Änderung am Chat | „Suggest sub-items“ | je ein Lauf mit `--resume S --fork-session` (die `not_sent`-Frage zählt nicht, der Neustart ändert nichts); Kontextdatei byte-gleich mit `GET …/context`; Eintrag und Chat unverändert | AC-REQ-037-01, AC-REQ-036-01 |

**Chat-Fortsetzung (v0.10, Abschnitt 2.8, Owner-Entscheidung a zu TS-R-12).** Integrationstests mit `fake-claude` und Aufzeichnung, Knoten 2.2 mit 4 gespeicherten Nachrichten (letzte: Antwort A4), Eintrag mit Sitzung S und `knownThroughMessageId = A4`; der simulierte Claude Code kennt S. Der Zwei-Rechner-Fall nutzt zwei echte Git-Klone desselben Repos mit eingeschlossenen Chats, je mit eigenem `.ramifold/local/`.

| ID | Ausgangslage | Aktion | Erwartung | Bezug |
|---|---|---|---|---|
| F-RES-01 Neustart ohne Chat-Änderung | Ramifold beendet und neu gestartet, Chat unverändert | Chat-Nachricht in 2.2 | Lauf mit `--resume S` (ohne `--fork-session`); Kontextdatei byte-gleich mit der des letzten Laufs von S; kein MSG-008, kein Protokolleintrag; danach Eintrag S mit `knownThroughMessageId` = neue Antwort | REQ-029 (Gegenprobe: kein Neuaufbau ohne Verlust), AC-REQ-036-01 |
| F-RES-02 Laptop/Desktop | Klon „Laptop“ wie oben, Stand gepusht; Klon „Desktop“ holt ihn, sendet eine Chat-Nachricht in 2.2 (dort ohne Eintrag: MSG-008 nach AC-REQ-029-03), committet und pusht; „Laptop“ holt per `git pull` und startet Ramifold neu | Chat-Nachricht am Laptop in 2.2 | Lauf **ohne** `--resume`; `<previous-conversation>` enthält alle 6 Nachrichten einschließlich der beiden vom Desktop; kein MSG-008, kein `sessionRebuilt`, kein `ai_session_rebuilt`; danach Eintrag mit der neuen Sitzung und `knownThroughMessageId` = neue Antwort; eine weitere Chat-Nachricht am Laptop läuft mit `--resume` der neuen Sitzung | AC-REQ-029-03, REQ-029 (Zweck), A-03 |
| F-RES-03 `git checkout` auf älteren Chat-Stand | wie oben, dann eine weitere Chat-Runde (Eintrag `knownThroughMessageId = A6`), committet; danach `git checkout <Commit davor> -- .ramifold/plans`, Ramifold neu gestartet | Chat-Nachricht in 2.2 | Lauf ohne `--resume`; `<previous-conversation>` enthält genau die 4 Nachrichten des älteren Stands; kein MSG-008 | REQ-029, REQ-035, AC-REQ-036-01 |
| F-RES-04 Eintrag ohne Feld | wie oben, aber Eintrag in `sessions.json` ohne `knownThroughMessageId` | (a) „Suggest sub-items“, (b) danach Chat-Nachricht, (c) danach noch eine Chat-Nachricht | (a) Lauf ohne `--resume`, nichts gespeichert; (b) Lauf ohne `--resume` mit allen 4 Nachrichten, kein MSG-008, danach Eintrag mit Feld; (c) `--resume` der Sitzung aus (b) | AC-REQ-037-01, AC-REQ-029-01 (Abgrenzung) |
| F-RES-05 „Send again“ nach `incomplete` | Chat-Nachricht mit Szenario `network_after_2` (Antwort A5 `incomplete`, Sitzung S2 bekannt, Eintrag `knownThroughMessageId = A5`) | „Send again“ | Lauf mit `--resume S2`, dieselbe Frage erneut über `stdin`; kein MSG-008; danach Eintrag mit der neuen Antwort | AC-REQ-028-02, REQ-029 |

Unit-Tests dazu: `planSession` (jede Bedingung der Abzweigung einzeln verletzt; Chat-Fortsetzung mit passendem, veraltetem und feldlosem Eintrag; Beispiele (1) bis (5) aus 2.8; Eintrag einer anderen Agentenart; ungültige `sessionId`), `selectHistoryMessages` (H-11), `buildClaudeArgs` (Gleichheit der Argumente in allen drei Modi, 2.6), **Speicherregel des Sitzungseintrags** (`chat-service.test.ts`, FIND-039): je Zeile der Tabelle „Ende des Laufs (Chat)“ in 2.7 ein Fall mit und ohne bekannte Sitzungs-ID; erwartet wird genau bei `complete`, `incomplete` (auch `instance_stopped`) und `aborted` mit bekannter Sitzungs-ID ein Eintrag mit `knownThroughMessageId` = ID der Antwort, sonst ein unveränderter Eintrag.

**„Summarize with AI“ aus UI-004 (v0.25, Abschnitt 2.5 und 2.10, Design v0.4.7).** E2E mit `fake-claude` und Aufzeichnung der Läufe, Seed `default`, Knoten 2.2 mit gespeichertem Konzept „Hybrid-Suche“ und Knoten 3; Datenabfluss-Hinweis bestätigt, außer in F-SUM-12. „Keine Anfrage“ heißt: Der simulierte Claude Code zeichnet keinen Lauf auf, und es gibt kein `POST …/summary/request`. Fälle mit zwei Fenstern oder mit der Sperre `mine` setzen die Fenstersperre (#136) voraus.

| ID | Ausgangslage | Aktion | Erwartung | Bezug |
|---|---|---|---|---|
| F-SUM-01 Direktstart, leeres Feld | Knoten ohne Ergebnis, „Edit result“ (UI-004.empty) | „Summarize with AI“ | kein UI-010; eine Anfrage mit `replaceConfirmed: false`; UI-004.disabled mit Banner `running` (`data-icon="ai-running"`) und „Stop“ (`data-icon="stop"`); nach dem Eingang „AI draft, not saved yet“, Fokus im Feld | UI-004 `empty`, AC-REQ-041-01 |
| F-SUM-02 Direktstart, unveränderter Text | 2.2 ohne KI-Entwurf, „Edit result“, nichts geändert | „Summarize with AI“ | kein UI-010, eine Anfrage mit `replaceConfirmed: false` | Design UI-004 Aktion, 2.10 Regel 3 |
| F-SUM-03 KI-Entwurf zählt (D-1) | 2.2 mit KI-Entwurf in der Instanz, „Edit result“ (gespeicherter Text, unverändert) | „Summarize with AI“, dann „Keep my draft“ | UI-010 mit Fokus auf „Keep my draft“; danach keine Anfrage, Text und KI-Entwurf unverändert, Fokus auf „Summarize with AI“ in UI-004 | AC-REQ-073-03, D-1 |
| F-SUM-04 geänderter Text | 2.2, „Edit result“, Text „Hybrid-Suche, überarbeitet“ | „Summarize with AI“, „Summarize and replace“ | eine Anfrage mit `replaceConfirmed: true`; während des Laufs Text unverändert sichtbar und `aria-readonly`; nach dem Eingang zeigt UI-004 den neuen Entwurf | AC-REQ-073-04, -06 (erster Teil) |
| F-SUM-05 Fehler | wie F-SUM-04, Szenario `usage_limit_after_30s` | wie F-SUM-04 | während 30 s UI-004.disabled; danach MSG-016 mit Ursache, `role="alert"`, Text „Hybrid-Suche, überarbeitet“ unverändert und bearbeitbar, Entwurfshinweis „Unsaved changes“, Fokus auf „Summarize with AI“ | AC-REQ-073-06 |
| F-SUM-06 Stop | wie F-SUM-04, Szenario `slow_60s` | nach 5 s „Stop“ im Banner | Ausgang `aborted`, kein Banner, Text unverändert und bearbeitbar, Fokus auf „Summarize with AI“ | AC-REQ-073-07, AC-REQ-021-02 |
| F-SUM-07 erneut öffnen | wie F-SUM-06, aber vor „Stop“ zu Knoten 3 und zurück zu 2.2 | Klick auf 2.2 | UI-004 (nicht UI-003) im Zustand `disabled` mit „Stop“; ohne laufende Anfrage UI-004.default mit unverändertem Text; Knotenaktionen und Chat von 2.2 nicht im Dokument | AC-REQ-073-02, A-UX-03 |
| F-SUM-08 Eingang, während ein anderer Knoten gewählt ist | wie F-SUM-04, Szenario `slow_10s`, danach Knoten 3 gewählt | Eingang abwarten, dann 2.2 öffnen | kein Eintrag mehr für 2.2; `DELETE …/result-lock {discardAiDraftId: null}` gesendet; 2.2 zeigt UI-003 mit „There is an unsaved AI draft for this node.“ und „Review AI draft“; ein zweites Fenster kann „Review AI draft“ in 2.2 öffnen (#136) | Design UI-004 „Erneut öffnen“, REQ-071, TS-A-14 |
| F-SUM-09a Eingang in der Vorhabenliste, Start aus UI-004 | wie F-SUM-08, aber über „Projects“ zur Vorhabenliste gewechselt | Eingang abwarten, Vorhaben und 2.2 öffnen | Noch in der Vorhabenliste: `DELETE …/result-lock {discardAiDraftId: null}` gesendet, kein `GET …/nodes/…` und kein `POST …/result-lock`. Danach wie F-SUM-08 (Behandlung durch `ownSummaryEnd`, ohne eingehängten `WorkspaceScreen`) | 2.10 „Ende im auslösenden Fenster“, TS-A-14 |
| F-SUM-09b Eingang in der Vorhabenliste, Start aus UI-003, ohne Eintrag (v0.25 überarbeitet, FIND-041) | UI-003 von 2.2 ohne KI-Entwurf und ohne Eintrag, Szenario `slow_10s`; „Summarize with AI“ (Direktstart), danach über „Projects“ zur Vorhabenliste gewechselt | Eingang abwarten, Vorhaben und 2.2 öffnen | In der Vorhabenliste kein `POST …/result-lock`, kein `GET …/nodes/…` und kein `DELETE …/result-lock`; kein Eintrag für 2.2. Nach dem Öffnen UI-003 mit „There is an unsaved AI draft for this node.“ und „Review AI draft“; ein zweites Fenster kann „Review AI draft“ in 2.2 öffnen (#136) | 2.10 „Ende im auslösenden Fenster“, REQ-071, TS-A-14 |
| F-SUM-10 Fehler anderswo | wie F-SUM-05, nach dem Start Knoten 3 gewählt | Abbruch abwarten, 2.2 öffnen | UI-004 mit unverändertem, bearbeitbarem Text, kein MSG-016 | TS-A-15 |
| F-SUM-11 Strg/Cmd+S | UI-004.disabled (Szenario `slow_10s`) | Strg+S bzw. Cmd+S | kein `POST …/results`, kein Banner, Text unverändert | 2.10 |
| F-SUM-12 UI-009 vor UI-010 | Datenabfluss-Hinweis unbestätigt, 2.2 mit geändertem Text | „Summarize with AI“, „Continue“, „Summarize and replace“ | erst UI-009, dann UI-010, dann eine Anfrage mit `replaceConfirmed: true`; „Cancel“ in UI-009 → keine Anfrage, kein UI-010 | 2.11, AC-REQ-030-* |
| F-SUM-13 Rückfall `409` | 2.2 ohne KI-Entwurf in der Sicht des Fensters, aber mit KI-Entwurf in der Instanz (per `page.route` erzwungenes `409 replace_confirmation_required`) | „Summarize with AI“ (Direktstart) | UI-010 öffnet; nach „Summarize and replace“ eine Anfrage mit `replaceConfirmed: true` | 2.10 Regel 2 |
| F-SUM-14 Serverregel (Integration) | Instanz mit 2.2; Fenster A hält die Sperre (#136) | `POST …/summary/request` aus A mit `false` ohne KI-Entwurf; aus A mit `false` bei KI-Entwurf; aus Fenster B | `202`; `409 replace_confirmation_required`; `409 result_locked {reason: "other_window"}` | 2.10 Regeln 1 bis 3 (Option E) |
| F-SUM-15 Rückkehr ins Vorhaben vor dem Eingang (v0.25 überarbeitet, FIND-041) | wie F-SUM-04, Szenario `slow_10s`; danach über „Projects“ zur Vorhabenliste und vor dem Eingang zurück ins Vorhaben (die Wurzel ist gewählt) | Eingang abwarten, dann 2.2 öffnen | Beim Eingang zeigt das Fenster 2.2 nicht: `DELETE …/result-lock {discardAiDraftId: null}`, kein Eintrag mehr; 2.2 zeigt UI-003 mit „There is an unsaved AI draft for this node.“. Der zuletzt gewählte Knoten 2.2 zählt nach der Rückkehr nicht als gezeigt | 2.10 „Fenster zeigt den Knoten“, TS-A-14 |

Unit-Test `input-store.test.ts`: `needsReplaceConfirmation` mit allen Kombinationen aus `aiDraft` (`null` oder gesetzt), `edit` (`null`; `basis` `saved`, `ai_draft`, `empty`) und Text (leer, nur Leerzeichen, unverändert, geändert), darunter die Beispiele aus 2.5 „Begriffe“. Unit-Test `window-store.test.ts`: eigene Anfrage mit Ende nach und vor der `202`-Antwort, `isOwnRequest`, `summaryRunningIn` ab `202` vor `ai_request_started`.

Seit der Überarbeitung (FIND-041): Unit-Test `plan-view-store.test.ts`: `close()` ergibt den Anfangszustand („kein Vorhaben“); `showsNode` ist nur für dasselbe `planId` und `selectedNodeId` wahr und falsch nach `close()`, nach `startLoading` (bis `setLoaded` oder `select`) und für einen anderen Knoten oder ein anderes Vorhaben; `setNode` nach `close()` wird verworfen. Unit-Test `own-summary-end.test.ts` (neu) mit Fälschungen für `windowStore`, `planViewStore`, `inputStore` und `ApiClient`, je eine Prüfung für jede Zelle der Tabelle „Ende im auslösenden Fenster“: (1) nicht sichtbar, ohne Eintrag → kein Aufruf an den Server; (2) nicht sichtbar, mit Eintrag → Eintrag entfernt, genau ein `DELETE …/result-lock {discardAiDraftId: null}`; (3) sichtbar, ohne Eintrag → `POST …/result-lock` vor `GET`; bei `409` kein Eintrag; (4) sichtbar beim Ende, nach dem Laden nicht mehr → Sperre wieder frei, kein Eintrag; (5) Detail ohne KI-Entwurf nach `200` → `DELETE`, kein Eintrag; (6) `failed` und `node_deleted` → `summaryFailure` nur bei sichtbarem Knoten. Komponententest oder E2E: Nach dem Aushängen von `WorkspaceScreen` ist `planViewStore.getState().planId === null`; nach einem Wechsel von `connected` auf server-down bleibt der Baum stehen.

**„Stop“ der Zusammenfassung in UI-003 (v0.27, Abschnitt 2.10 „UI-003 während der Anfrage“, Design v0.4.8 `UI-003.summarizing`).** E2E mit `fake-claude` und Aufzeichnung der Läufe, Seed `default`, Knoten 2.2 mit gespeichertem Konzept, ohne KI-Entwurf und ohne Ergebnisbearbeitung; Datenabfluss-Hinweis bestätigt; „Summarize with AI“ in UI-003 (Direktstart). Jeder Fall mit axe-Prüfung (REQ-062). „Ergebnis unverändert“ heißt: Prüfsummen der Dateien unter `results/<nodeId>/` vor dem Start und nach dem Ende gleich.

| ID | Ausgangslage | Aktion | Erwartung | Bezug |
|---|---|---|---|---|
| F-SUM-16 Stop in UI-003 | Szenario `slow_10s` | nach dem Start Tab bis „Stop“, Enter | Während des Laufs: Banner `role="status"` (`data-icon="ai-running"`) mit „AI request running in <Nr> <Titel>. A summary is being created. The saved result stays untouched until it arrives.“ und Schaltfläche „Stop“ (`data-icon="stop"`) direkt nach der Kopfzeile des Abschnitts und vor dem Ergebnistext; Fokus nach dem Start auf „Summarize with AI“ (`aria-disabled`), nächster Tab-Stopp „Stop“; keine Laufanzeige im Chat. Nach Enter: genau ein `POST /api/ai-requests/:requestId/abort`, genau ein Lauf, Ausgang `aborted`; kein Banner, kein Toast, kein Chat-Eintrag, kein MSG-016, kein Hinweis „There is an unsaved AI draft for this node.“, keine Marke „Draft“, „AI running“ weg; Ergebnis unverändert; Fokus auf „Summarize with AI“; „Edit result“, „Summarize with AI“, „Send“ und „Suggest sub-items“ wieder bedienbar | AC-REQ-021-02, #115, #259 |
| F-SUM-17 Fokus bleibt | (a) Szenario `usage_limit_after_30s` (kürzere Szenariozeit), Fokus nach dem Start im Message-Feld; (b) wie (a), Fokus vor dem Ende per Tab auf „Stop“ | Ende abwarten | (a) MSG-016 `role="alert"` mit Ursache, Ergebnis unverändert, Fokus bleibt im Message-Feld; (b) MSG-016, Fokus auf „Summarize with AI“. Unit- oder Komponententest dazu: `SummarizeAction` in UI-003 setzt den Fokus nur, wenn `document.activeElement` nach dem Verschwinden des Banners `body` ist; in UI-004 immer (F-SUM-05, F-SUM-06 unverändert) | Design UI-003 Zeile „Stop“, 2.10 „Wer was tut“ |
| F-SUM-18 andere Fenster und andere Knoten | zwei Seiten A und B zeigen 2.2; Szenario `slow_10s`; A startet | B ansehen; in A zu 2.3 und zurück zu 2.2 | B: Kurzform „AI request running in <Nr> <Titel>“ unter der Kopfzeile des Abschnitts, ohne den Satz „A summary is being created. …“, keine Schaltfläche „Stop“ im Dokument, nach dem Ende verschwindet die Kurzform. A in 2.3: kein Banner, „Summarize with AI“ zeigt MSG-003; zurück in 2.2: Banner mit „Stop“ wieder da. Ein neu geladenes A zeigt die Kurzform | CC-07, REQ-069, AL-10, kritische Annahme 1 des Designs |
| F-SUM-19 read-only und server-down | (a) Szenario `slow_60s`, während des Laufs eine Plandatei von außen geändert und durch eine speichernde Aktion erkannt (MSG-005); (b) Szenario `slow_60s`, während des Laufs Ramifold beendet; (c) wie (b) in UI-004.disabled (Start aus UI-004, F-SUM-04) | (a) „Stop“; (b), (c) nichts | (a) „Stop“ nicht `aria-disabled`, Ausgang `aborted`, kein Banner; (b) mit MSG-013 verschwindet das Banner, kein deaktiviertes „Stop“ sichtbar, Ergebnis wie geladen, keine Einzelmeldung; (c) ebenso, Text unverändert und markierbar. Zusätzlich (Komponententest): Netzwerkfehler auf `POST …/abort` → server-down, nur MSG-013 | Design UI-003 `read-only`, `server-down`; UI-004 `disabled`; AL-12 |

Unit-Test `window-store.test.ts` zusätzlich: `ownSummaryIn` liefert die `requestId` ab der `202`-Antwort einer eigenen Zusammenfassung des Knotens bis zu ihrem Ende (kam `ai_request_finished` schon vor der `202`-Antwort, liefert es diese Anfrage nie), `null` für fremde Zusammenfassungen, andere Knoten und andere Arten.

**Abnahme durch den Owner (lokal, ohne Server):**
- Voraussetzungen: Node.js ab 24, Git; für echte KI Claude Code ab v2.1.248, angemeldet.
- Start aus frischem Klon: `./start.sh` → prüft Node.js und Git (v0.18, N-15: eigene Vorprüfung des Abnahme-Skripts vor `npm ci` und `npm run build`; fehlt `node`, ist Node.js älter als 24 oder fehlt `git`, gibt `start.sh` genau eine englische Zeile mit dem Präfix `start.sh:` auf `stderr` aus und endet mit Exit-Code 1; der Wortlaut ist frei und kein TERM-Text, weil die TERM-Texte zum Befehl `ramifold` gehören und `start.sh` nicht im ausgelieferten Paket ist; TERM-006 prüfen `starter.test.ts` und die Abnahme am Befehl `ramifold`), `npm ci` (falls nötig), `npm run build`, legt beim ersten Mal `./.demo/rag-projekt` an (Git-Repo, Seed `default`, erster Commit) und startet Ramifold darauf; Port über `PORT`. `./start.sh <ordner>` startet für einen eigenen Ordner. Ohne Claude Code: `RAMIFOLD_AGENT=fake ./start.sh` (TERM-012, Marke „Simulated AI“). `.demo/` steht in der `.gitignore` des Repos.
- Testdaten (Seed `default`, synthetisch): „Eigenes produktives RAG“ (25 Knoten, 4 Ebenen, alle drei Ergebnisstatus, Chats mit Markdown, ein Rückfluss-Hinweis, ein Knoten mit einem Titel, der in der 320 px breiten Baumspalte gekürzt wird), „Monitoring-Konzept“ (5 Knoten), „200 Knoten“ (200 Knoten, 6 Ebenen, ein Chat mit 200 Nachrichten).
- Testzugänge: keine; die einzige Rolle (Planer) hat keine Anmeldung (LP-01).

**Mermaid-Prüfung:** alle Diagramme dieses Dokuments mit `validate-mermaid.mjs` (Ergebnis in der Übergabe).

---

## 7. Abdeckung

### 7.1 Requirements

| REQ | Spezifiziert in | Hauptsächliche Einheiten |
|---|---|---|
| REQ-001 | 2.1 | `parseStartArgs`, `InstanceGuard`, `TerminalOutput` |
| REQ-002 | 2.1 | `InstanceGuard` |
| REQ-003 | 2.0, 2.5, 2.14 | `writeFileAtomic`, `toHttpError`, `inputStore` |
| REQ-004 | 2.1, 2.6, 2.7 | `checkClaudeVersion`, `AgentGateway`, `AiRequestCoordinator` |
| REQ-005, REQ-006 | 2.3 | `PlanService`, `PlanRegistry`, `ProjectListScreen`, `CreateProjectDialog` |
| REQ-007 bis REQ-010 | 2.4 | `TreeModel`, `PlanTree`, `WorkspaceScreen` |
| REQ-011 bis REQ-016 | 2.4 | `TreeEditService`, `positionKeys`, `NodeFormDialog`, `DeleteNodeDialog` |
| REQ-017, REQ-018 | 2.7 | `ChatService`, `ChatFile`, `projectChat` |
| REQ-019 | 2.0, 2.7 | `WindowHub`, `windowStore`, `PlanTree` |
| REQ-020 | 2.6, 2.7 | `StreamJsonParser`, `WindowHub` |
| REQ-021 | 2.6, 2.7, 2.10 (seit v0.27 „UI-003 während der Anfrage“, AC-REQ-021-02) | `AgentGateway`, `registerAiRequestRoutes`; Oberfläche `WorkspaceScreen` (Abbruch), `ChatMessageView`, `SuggestionsPanel`, `ResultSection` und `ResultEditor` („Stop“), `windowStore.ownSummaryIn` (v0.27) |
| REQ-022 bis REQ-025 | 2.6, 2.8, 2.15 | `buildClaudeArgs`, `READ_ONLY_PLANNING`, `CONTEXT_RULES` |
| REQ-027 | 2.8 | `CONTEXT_RULES` |
| REQ-028 | 2.1, 2.6, 2.7 | `classifyAgentFailure`, `ChatService`, `projectChat`, `AiRequestCoordinator` (`stopForShutdown`, v0.20, N-18) |
| REQ-029 | 2.7, 2.8 | `planSession`, `selectHistoryMessages`, `renderHistory`, `ChatService` (Sitzungseintrag), `LocalStateFiles` (`knownThroughMessageId`; von der Abzweigung nicht berührt, 2.8) |
| REQ-030 | 2.11 | `ConsentService`, `DataNoticeDialog` |
| REQ-031 bis REQ-036 | 2.8 | `buildContext`, `ChatService` (`nextContext`, `previewContext`; v0.22, N-21), `ContextPanel` |
| REQ-037 bis REQ-040 | 2.8, 2.9 | `SuggestionService`, `parseSuggestions`, `SuggestionsPanel`, `planSession`, `selectHistoryMessages` |
| REQ-041 | 2.8, 2.10 | `SummaryService`, `AiDraftStore`, `planSession`, `selectHistoryMessages`, `SummarizeAction` (v0.25) |
| REQ-042 bis REQ-045 | 2.5 | `ResultService`, `ResultEditor` |
| REQ-046 | 2.5 | `computeBackflow`, `ResultSection` |
| REQ-048 | 2.7, 5 | `MarkdownView` |
| REQ-049 | 2.13 | `ExportService`, `renderExport` |
| REQ-050 bis REQ-052 | 2.14 | `AreaInitializer`, `AreaStore` |
| REQ-053 bis REQ-068 | 5, 6 | siehe Abschnitt 5 |
| REQ-069 | 2.6 | `AiRequestCoordinator` |
| REQ-070 | 2.1 | `InstanceLock`, `RunningInstanceProbe` |
| REQ-071 | 2.0, 2.2, 2.5, 2.7, 2.10 (Sperrfreigabe am Ende einer Zusammenfassung, v0.25) | `EditLockRegistry`, `WindowHub`, `inputStore`, `ownSummaryEnd` und `planViewStore.showsNode` (v0.25 überarbeitet) |
| REQ-072 | 2.3 | `validatePlanTree`, `UnreadableProjectDialog` |
| REQ-073 | 2.5, 2.10 | `AiDraftStore`, `EditLockRegistry`, `inputStore` (`needsReplaceConfirmation`, v0.25), `SummarizeAction`, `windowStore`, `ownSummaryEnd`, `planViewStore` (`showsNode`, `close`; v0.25 überarbeitet), `ResultEditor` (UI-004.disabled) |
| REQ-074 | 2.12 | `PlanStamp`, `PlanRegistry` |
| REQ-026, REQ-047 | – | zurückgezogen (Withdrawn v0.2), nichts spezifiziert |
| Owner-Hinweis 1 (Werkzeugfreigabe) | 2.15 | `ToolPolicy`, `PlanService` |
| Owner-Hinweis 2 (REQ-072, REQ-074) | 2.3, 2.12, 2.14 | `validatePlanTree`, MSG-005 |

### 7.2 Flows

| Flow | Spezifiziert in |
|---|---|
| FLOW-001 Start, Vorhaben wählen oder anlegen | 2.1, 2.2, 2.3 |
| FLOW-002 Baum bearbeiten und navigieren | 2.4 |
| FLOW-003 Chat im Knoten | 2.6, 2.7, 2.8, 2.11 |
| FLOW-004 Unterpunkte vorschlagen | 2.9 |
| FLOW-005 Ergebnis festlegen und Rückfluss | 2.5, 2.10; seit v0.25 (Design v0.4.7): Schritt 1 in UI-003 oder UI-004 mit Direktstart (2.10 „Auslösen“), Schritt 2 mit sichtbarem, nur lesbarem Text (UI-004.disabled), Fehler oder „Stop“ (2.10 „Ende im auslösenden Fenster“), erneutes Öffnen in UI-004 (2.5 „Öffnungsregel“); seit v0.27 (Design v0.4.8): Schritt 2 in UI-003 als `UI-003.summarizing` mit „Stop“ (2.10 „UI-003 während der Anfrage“, Sequenz „Stop der Zusammenfassung“) |
| FLOW-006 Export | 2.13 |
| FLOW-007 Mehrere Fenster, Änderung von außen | 2.2, 2.5, 2.7, 2.12 |
| FLOW-008 Datenabfluss-Hinweis | 2.11 |
| FLOW-009 Ramifold läuft nicht mehr | 2.2 |

### 7.3 Screens, Zustände, Meldungen

Bezug: Design v0.4.8, Commit `dbc95ea` (v0.27; Delta gegenüber v0.4.7 in UI-003 und UI-004 und der Zeile „KI läuft“ von `DESIGN.md`; neuer Zustand `UI-003.summarizing` mit Bild `UI-003/summarizing.png`, keine neuen Screen- oder Meldungs-IDs). Davor Design v0.4.7, Commit `39ef24c` (v0.25; Delta gegenüber v0.4.6 in UI-003, UI-004, UI-010, FLOW-005 und der Zeile „KI läuft“ von `DESIGN.md`, ohne neue Screen-, Zustands- oder Meldungs-IDs; neues Bild `UI-004/summarizing.png` für UI-004.disabled). Davor Design v0.4.6, Commit `5f68ce7` (v0.4.4 `3b6215f` plus Klarstellungen zu FIND-028 in v0.4.5 `e3b6051` und Wortlaut MSG-015/-016 bei `not_authenticated` in v0.4.6). Screens, Zustände und Meldungs-IDs sind gegenüber v0.3.1 unverändert; die Darstellung aller Screens (Look „Werkbank“, mit Icon-Tabelle, Zeilen-Tooltip und Namen der Baumzeile aus v0.4.2, den Dialog-Köpfen aus v0.4.3 sowie der vollständigen Icon-Tabelle, „Bewusst ohne Symbol“ und den Symbolen je Zustand aus v0.4.4) ist in 2.16 abgebildet, ebenso die schmale Breite unter 1024 px.

| Screen | Zustände | Abgebildet in |
|---|---|---|
| UI-001 | default, loading, empty, error, server-down, permission, disabled (validation: nicht anwendbar) | 2.3, 2.2; Darstellung 2.16 |
| UI-002 | default, loading, error, validation, server-down (empty, permission, success: nicht anwendbar; read-only anderer Vorhaben: nicht betroffen) | 2.3; Darstellung 2.16 |
| UI-003 | default, loading, empty, error, read-only, server-down, permission, disabled, success, summarizing (seit v0.27) (validation: nicht anwendbar) | 2.4, 2.5, 2.7, 2.10 (summarizing), 2.12, 2.2; Darstellung 2.16 |
| UI-004 | default (seit v0.25 mit „Summarize with AI“), loading, empty (Direktstart), error (auch MSG-001, -003, -016), read-only, server-down, validation, permission, disabled (seit v0.25 ausformuliert, `summarizing.png`), success; Öffnungsregel „Erneut öffnen“ | 2.5, 2.10; Darstellung 2.16 |
| UI-005 | default, loading, empty, error, validation, permission/disabled, success, read-only, server-down | 2.9; Darstellung 2.16 |
| UI-006 | default, loading, error, validation, disabled, read-only, server-down (empty, permission, success: nicht anwendbar) | 2.4; Darstellung 2.16 |
| UI-007 | default, loading, error, read-only, server-down (empty, validation, permission, success: nicht anwendbar) | 2.4; Darstellung 2.16 |
| UI-008 | default, loading, error (übrige: nicht anwendbar) | 2.8; Darstellung 2.16 |
| UI-009 | default (Bestätigung), Ansichtsmodus, loading, error (übrige: nicht anwendbar) | 2.11 |
| UI-010 | default (seit v0.25 aus UI-003 oder UI-004, nur bei `needsReplaceConfirmation`), read-only (übrige: nicht anwendbar) | 2.10; Darstellung 2.16 |
| UI-011 | default | 2.3; Darstellung 2.16 |

| Meldung | Auslöser (technisch) | Symbol (2.16) |
|---|---|---|
| MSG-001 | `connected.agent.status` (Startvariante), `409 agent_unavailable`, `ai_request_finished` mit `not_sent` | `Banner` `error` |
| MSG-002 | `500 save_failed` (Ursachen beim Speichern, KL-01), `500 internal_error`/`413` (Kurztext `unknown`, KL-04) | `Banner` `error` |
| MSG-003 | `409 ai_request_running` bzw. `windowStore.aiRequest` (seit v0.25 auch „Summarize with AI“ in UI-004) | `Banner` `warn` (`warning`) |
| MSG-004 | `404 node_not_found`, `ai_request_finished.reason = "node_deleted"` | `Banner` `error` |
| MSG-005 | `409 plan_read_only`, `readOnly` in Antworten | `Banner` `error` (ganzes Fenster) |
| MSG-007 | `ai_request_finished` `incomplete` (nur Chat-Nachrichten) | `Banner` `warn` (`warning`); Marke „incomplete“ `error` |
| MSG-008 | `ChatEntryDto.sessionRebuilt` | kein Symbol (Systemzeile, AL-01) |
| MSG-009 | `ai_request_finished` `failed` + `unusable_result` (suggest) | `Banner` `warn` (`warning`) |
| MSG-015 | `ai_request_finished` `failed` (suggest), Ursache ≠ `unusable_result`; bei `not_authenticated` Variante mit Schritt zur Anmeldung | `Banner` `error` |
| MSG-016 | `ai_request_finished` `failed` (summarize), auch `unusable_result`; bei `not_authenticated` Variante mit Schritt zur Anmeldung; seit v0.25 nur, wenn das auslösende Fenster den Knoten beim Ende zeigt (`planViewStore.showsNode`, `windowStore.summaryFailure`), in UI-003 oder UI-004 | `Banner` `error` |
| Laufanzeige-Banner UI-004.disabled (v0.25, keine MSG-ID) | `windowStore.summaryRunningIn(planId, nodeId)`; Text `UI-004.summaryRunning`; „Stop“ nur bei `ownSummaryIn` (v0.27) | `Banner` `running` (`ai-running`), „Stop“ mit `stop` |
| Laufanzeige-Banner UI-003.summarizing (v0.27, keine MSG-ID) | `windowStore.ownSummaryIn(planId, nodeId)`, nicht server-down; Text `UI-003.summaryRunning` | `Banner` `running` (`ai-running`), „Stop“ mit `stop` |
| MSG-010 | `200` von `POST …/export` | `Banner` `success`, kein Symbol |
| MSG-011 | `resultLock = "other_window"` | `Banner` `info`, „Check again“ `check-again` |
| MSG-012 | `ai_chunk.saved = false`, `cause = "external_change"` | Marke „not saved“ `error` |
| MSG-013 | server-down (2.2) | `ServerDownBanner` `error` |
| MSG-014 | `requestGuard` Schritt 1 | kein Symbol (kein Ramifold-Layout) |
| TERM-001 bis TERM-013 | 2.1 (TERM-006 aus dem Starter `bin/ramifold.cjs`, TERM-004/-005 aus 2.6, TERM-012 aus `resolveAgentCommand`, TERM-013 unerwarteter Startfehler) | kein Symbol (Terminal) |
| Ursachen-Kurztexte (14 KI-Codes) | `codes` + `messages`, Zuordnung 2.6 | – |
| Ursachen beim Speichern (4 Codes) | `codes` + `messages`, `500 save_failed` | – |

| Design-Quelle | Abgebildet in |
|---|---|
| `DESIGN.md` (Stand v0.4.8: gegenüber v0.4.7 nur die Zeile „KI läuft“ um das Laufanzeige-Banner von UI-003.summarizing ergänzt; v0.4.7: gegenüber v0.4.6 nur die Zeile „KI läuft“ um das Laufanzeige-Banner ergänzt, D-2; v0.4.6 unverändert seit v0.4.5; Schriften, Icon-Tabelle, in `ICON_MAP` 35 Bedeutungen mit 34 Symbolen, „Bewusst ohne Symbol“, Dialog-Köpfe, Banner, Marken, Tooltip und Name der Baumzeile, Tokens, Komponentenregeln, Barrierefreiheit) | 2.16 |
| `screen.md` UI-001 bis UI-009: Symbole je Zustand; UI-003 „Symbole der Meldungen“ | 2.16 (Zustandsabbildung), diese Tabelle |
| `uiux-design.md` „Geräte“ und UI-003 „Responsive und Barrierefreiheit“: schmale Breite unter 1024 px, Anfangszustand offen (v0.4.5), Zustand bleibt beim Knotenwechsel (v0.4.6, H-08) | 2.16 (AL-05) |
| `uiux-design.md` MSG-015, MSG-016 und Tabelle „Ursachen“ (`not_authenticated`), `UI-003/screen.md` „Suggest sub-items“, „Summarize with AI“, `UI-005/screen.md` `error` (v0.4.6, H-01) | 2.9, 2.10, diese Tabelle |
| Delta v0.4.7 (`39ef24c`): `UI-004/screen.md` Aktion „Summarize with AI“ (Voraussetzung mit D-1, Ergebnis, Fehler), „Erneut öffnen“, „Knotenaktionen bei bestehender Ergebnisbearbeitung“, Zustände `empty` und `disabled` (`summarizing.png`), Tab-Reihenfolge und Fokus; `UI-010/screen.md` Öffnungsregel, Ursprungsansicht, Fokus; `UI-003/screen.md` Zeilen „Summarize with AI“ und „Knoten mit Ergebnisbearbeitung öffnen“; `uiux-design.md` FLOW-005, A-UX-03, Zeile REQ-073; `DESIGN.md` Zeile „KI läuft“ (D-2); `briefing-delta-v0.4.7.md` | 2.5 („Begriffe“, „Öffnungsregel“, Zustandsabbildung), 2.10 („Endpunkt“, „Auslösen“, „UI-004 während der Anfrage“, „Ende im auslösenden Fenster“, Zustandsabbildung, Sequenz F-10), 2.11, 2.16, 4.3, 6 (F-SUM), 8.5 |
| Delta v0.4.8 (`dbc95ea`): `UI-003/screen.md` Zeilen „Laufanzeige der Zusammenfassung“, „Laufanzeige in anderen Fenstern“, „Stop“, „Summarize with AI“, Zustände `summarizing`, `read-only`, `server-down`, Tab-Reihenfolge; `UI-003/summarizing.png`; `UI-004/screen.md` Zustand `disabled` (Verweis auf `UI-003.summarizing`, Fokus); `uiux-design.md` Zeile REQ-020/-021, Screen-Verzeichnis; `DESIGN.md` Zeile „KI läuft“; `briefing-delta-v0.4.8.md` | 2.5 (Zustandsabbildung), 2.7 (Zustandsabbildung), 2.10 („Auslösen“ Schritte 4 und 7, „UI-004 während der Anfrage“, „UI-003 während der Anfrage“, Tabelle „Ende im auslösenden Fenster“ und „Wer was tut“, Zustandsabbildung, Sequenz „Stop der Zusammenfassung“), 2.16, 4.3, 4.4, 6 (F-SUM-16 bis F-SUM-19), 8.6 |

**Nicht abgedeckt:** keine. Delta v0.4.8: Cross-Check MAR-1974 ohne Finding, Auslegungen AL-10 bis AL-12 und ein Hinweis (8.6). Delta v0.4.7: Klarstellungen D-1 und D-2 aus dem Cross-Check im Design geschlossen, Auslegung AL-08 (8.5). Design-Lücken DL-01, DL-02 (Design v0.4.2), DL-03 (Design v0.4.3) und DL-04 (Design v0.4.4) geschlossen und übernommen (8.3); Auslegungen aus dem Schlussabgleich AL-01 bis AL-07: Abschnitt 8.4.

---

## 8. Design-Lücken und Klärungen

### 8.1 Wortlaut-Lücken KL-01 bis KL-05 (erledigt)

Gefunden bei der Spezifikation gegen Design v0.3 (`ce6f7cef`). Keine Lücke wurde still gelöst. Weg: Klärungs-Task **MAR-1386** an den CEOrchestrator, Entscheidung durch Product Owner und UI/UX Designer (MAR-1387), eingetragen in **Design v0.3.1, Commit `7e47484`** (MAR-1388). Alle Vorschläge wurden unverändert übernommen; neue Design-IDs: MSG-015, MSG-016, TERM-013 und die Teiltabelle „Ursachen beim Speichern“. Maßgeblich ist der Wortlaut in `docs/ux/uiux-design.md` v0.3.1; die Spalte „Vorschlag“ ist nur noch Historie.

| ID | Lücke | Betrifft | Vorschlag des Architekten (übernommen) | Status |
|---|---|---|---|---|
| KL-01 | MSG-002 nennt „Cause: <cause>“, das Design legt aber keine Ursachentexte für gescheitertes **Speichern** fest (die Tabelle „Ursachen“ gilt nur für KI-Anfragen). | MSG-002, REQ-003 | `no_permission`: „Ramifold has no permission to write to the project folder.“ · `read_only_file_system`: „The project folder is on a read-only file system.“ · `disk_full`: „The disk is full.“ · `file_system_error`: „A file system error occurred. Details are in the terminal and the error log.“ | erledigt (v0.3.1: Teiltabelle „Ursachen beim Speichern“, MSG-002) |
| KL-02 | Für gescheiterte **Vorschläge** (außer `unusable_result` → MSG-009) und **Zusammenfassungen** gibt es keinen passenden Bannertext: MSG-007 spricht von „Your message is kept; use Send again“, das passt nicht, weil es keine Nachricht gibt. Ebenso fehlt der Text für eine unbrauchbare Zusammenfassung. | UI-003, UI-004, UI-005, FLOW-004, FLOW-005, REQ-028, REQ-041 | Vorschläge: „The AI request failed. Cause: <cause>. The plan is unchanged. Try again.“ · Zusammenfassung: „The AI request failed. Cause: <cause>. Your draft and the saved result are unchanged. Try again.“ (Ursache `unusable_result` mit dem vorhandenen Kurztext) · bei `aborted` kein Banner | erledigt (v0.3.1: MSG-015, MSG-016; MSG-007 nur Chat) |
| KL-03 | Wortlaut-Prüfung MSG-001: Die **Startvariante** „Claude Code was not found. Install Claude Code, then restart Ramifold.“ verlangt einen Neustart, obwohl Ramifold vor jeder KI-Anfrage erneut prüft (Baseline Abschnitt 5); die Variante bei der Anfrage sagt richtig „send your message again … If Ramifold still cannot find it, start Ramifold again from a new terminal.“ Alle übrigen Texte von MSG-001 und TERM-001 bis TERM-012 sind technisch zutreffend. | MSG-001, UI-001, UI-003 | „Claude Code was not found. Install Claude Code, then send your message again. If Ramifold still cannot find it, start Ramifold again from a new terminal. Planning without AI still works.“ | erledigt (v0.3.1: MSG-001 Startvariante) |
| KL-04 | Kein Text für **unerwartete Fehler** einer Aktion (`500 internal_error`, `413`) und für einen **unerwarteten Startfehler** im Terminal (z. B. Port < 1024 ohne Rechte). | MSG-002, TERM | Oberfläche: MSG-002 mit dem vorhandenen Kurztext von `unknown` („An unknown error occurred. Details are in the terminal and the error log.“) · Terminal: „Cannot start: an unexpected error occurred (<code>). Details are in the error log if Ramifold could write it.“ | erledigt (v0.3.1: MSG-002 mit `unknown`, TERM-013) |
| KL-05 | Bestätigung einer Auslegung: Neue Vorschläge anfordern verwirft die offenen Vorschläge **sofort** (REQ-037), auch geänderte Karten, ohne Rückfrage; das Design zeigt dafür keinen Dialog. | UI-005, FLOW-004 | so umsetzen (keine Rückfrage); sonst bräuchte es einen Dialog im Design | erledigt: bestätigt, kein Dialog (FLOW-004, UI-005) |

Der Wortlaut in `messages.ts` und `terminal-output.ts` wird ausschließlich aus `docs/ux/uiux-design.md` (Abschnitt 5) übernommen; er ist in v0.4.1 bis v0.4.5 gegenüber v0.3.1 unverändert. v0.4.6 (`5f68ce7`, H-01) ändert nur MSG-015 und MSG-016 bei Ursache `not_authenticated`: Statt „Try again.“ steht der Schritt zur Anmeldung, „Open a terminal, run "claude" and sign in, then try again.“ (MSG-015: „The AI request failed. Cause: Claude Code is not signed in. The plan is unchanged. Open a terminal, run "claude" and sign in, then try again.“; MSG-016: „The AI request failed. Cause: Claude Code is not signed in. Your draft and the saved result are unchanged. Open a terminal, run "claude" and sign in, then try again.“). `messages` führt beide Meldungen deshalb mit je einer Variante für `not_authenticated`, wie MSG-001.

### 8.2 Darstellungsteile DA-01 bis DA-04 (erledigt, Abgleich MAR-1392, nachgezogen auf Design v0.4.2 in MAR-1398, auf v0.4.3 in MAR-1401 und auf v0.4.4 in MAR-1404)

Der Owner hatte die Design-Freigabe zurückgegeben und eine visuelle Überarbeitung beauftragt (MAR-1389/MAR-1390). Ergebnis: Design v0.4.1, Look „Werkbank“, Commit `e68b12d`, Product-Owner-Review bestanden (MAR-1391). Verhalten, Screens, IDs, Flows, Daten und Wortlaute sind laut Design-Changelog unverändert; der Abgleich (MAR-1392) bestätigt das für alle Stellen, auf die sich diese Spezifikation bezieht. Design v0.4.2 (Commit `4a87ff1`, MAR-1395/MAR-1396/MAR-1397) schloss danach die Lücken DL-01 und DL-02 und legte den Namen der Baumzeile fest (X2 (3)), ebenfalls ohne Verhaltensänderung und ohne neue IDs, Elemente oder Flows; v0.4 dieser Spezifikation übernimmt das (MAR-1398). Design v0.4.3 (Commit `ff5b241`, MAR-1399/MAR-1400) schloss DL-03 und nannte die Symbole der Dialog-Köpfe und von „Save as fixed plan“ ausdrücklich, ohne Verhaltensänderung, ohne neue IDs, Elemente oder Flows, ohne geänderte Mockups; v0.5 dieser Spezifikation übernimmt das (MAR-1401). Design v0.4.4 (Commit `3b6215f`, MAR-1402/MAR-1403) schloss DL-04 und machte die Icon-Tabelle vollständig, ohne Verhaltensänderung, ohne neue IDs, Elemente oder Flows, ohne geänderte Mockups und `icons.svg`; v0.6 dieser Spezifikation übernimmt das und gleicht die ganze Spezifikation noch einmal gegen das Design ab (MAR-1404, 8.4). Alle vier Punkte sind geschlossen und zeigen auf `3b6215f`:

| ID | Teil | Ergebnis | Stellen in dieser Spezifikation |
|---|---|---|---|
| DA-01 | Symbolsatz und Liste der Symbole | erledigt: Lucide über `lucide-react`, 35 Bedeutungen mit 34 Symbolen in `ICON_MAP` nach der vollständigen Icon-Tabelle von `DESIGN.md` v0.4.4 (je Bedeutung ein Symbol, einzige Doppelnutzung `breadcrumb-separator`/`expand` laut Design; Banner-Symbol je Art, Erfolg ohne; Stellen ohne Symbol abschließend; alle in `lucide-react` 1.79.0 vorhanden, zwei davon nur als Alias, daher mit kanonischem Export; Abgleich mit `icons.svg`: 33 identisch, `file-pen` neuer gezeichnet); Kopfsymbole der Warn- und Fehlerdialoge UI-007, UI-010, UI-011 in `ModalDialog` (`headIcon`); jede Marke mit Symbol **und** Text, Statussymbol im Baum mit Wort im Namen der Zeile (feste Reihenfolge) und im einen Tooltip der Zeile (REQ-062) | 2.16, `Icon`, `IconButton`, `treeRowText`, `TreeRowTooltip`, `ModalDialog`, `Banner` (4.3), Hotspot `Icon.tsx` (4.4), 4.7 |
| DA-02 | Schriften | erledigt: IBM Plex Sans 400/500/600/700, IBM Plex Mono 400, Dateien unverändert von IBM im Repository, `font-src 'self'`, kein CDN (REQ-056, REQ-061) | 2.16, `fonts.css` und `src/web/assets/fonts/` (4.3), 4.7, 5 (REQ-056) |
| DA-03 | Werte der Design-Tokens | erledigt: Werte aus `DESIGN.md` und `mockups/base.css` (in v0.4.2 nur `.row .draft` geändert: Symbol 12 px; in v0.4.3 und v0.4.4 keine Wertänderung, v0.4.4 ordnet nur die Marke „Not readable“ `error-text` auf `error-bg` zu); Kontraste nachgerechnet, auch Fokusrahmen, Statussymbole, Marke „Draft“ auf der ausgewählten Zeile, die Symbolfarben der Dialog-Köpfe und Marken aus v0.4.3 und die Banner- und Markenfarben aus v0.4.4 | 2.16, `tokens.css` (4.3, 4.4), 5 (REQ-062) |
| DA-04 | Design-Bezug | erledigt: Metadaten, Abschnitt 1, 2.16 und 7 auf v0.4.4, Commit `3b6215f`; Screen- und Zustands-IDs unverändert | Metadaten, 1, 2.16, 7.3 |

Die Baseline änderte sich dafür in einem Punkt (v0.5, Abschnitte 3 und 6: Schriften und Icons); `ui-constraints` v4 gibt das wieder. Für das Design entsteht daraus kein Konflikt, denn die Baseline folgt dem geprüften Design.

### 8.3 Design-Lücken aus dem Abgleich (DL-01 bis DL-04 geschlossen)

DL-01 und DL-02 wurden beim Abgleich mit Design v0.4.1 gefunden und an den CEOrchestrator gemeldet (Übergabe MAR-1392). Product Owner und UI/UX Designer haben sie in Design v0.4.2 geschlossen (MAR-1395, Commit `4a87ff1`); diese Spezifikation übernimmt die Entscheidung in 2.16. DL-03 fiel beim Nachziehen auf (MAR-1398) und wurde in Design v0.4.3 geschlossen (MAR-1399/MAR-1400, Commit `ff5b241`); die Auslegung dieser Spezifikation wurde bestätigt. DL-04 fiel bei der vollständigen Prüfung der Icon-Zuordnung gegen v0.4.3 auf (MAR-1401), wurde mit Auslegung umgesetzt und an den CEOrchestrator gemeldet; Design v0.4.4 hat ihn geschlossen (MAR-1402/MAR-1403, Commit `3b6215f`) und alle drei Auslegungen bestätigt. Damit ist keine Design-Lücke mehr offen. Dazu ein Hinweis ohne Lücke: `mockups/icons.svg` zeigt `file-pen` in einer älteren Lucide-Zeichnung (2.16); umgesetzt wird die Zeichnung aus `lucide-react`, das Mockup kann bei Gelegenheit nachgezogen werden.

| ID | Lücke | Screen / Zustand | Entscheidung des Designs bzw. Auslegung | Status |
|---|---|---|---|---|
| DL-01 | Die Icon-Tabelle in `DESIGN.md` nannte mehrere Symbole nicht, die `screen.md` oder die Mockups verwenden (Schließen, „aborted“, „Simulated AI“, Accept, Absender „AI“), und drei Symbole hatten zwei Bedeutungen (`undo-2` „Send again“/„Check again“, `plus` „Add child“/„New project“, `trash-2` „Delete“/„Discard draft“). | UI-001, UI-002, UI-003, UI-004, UI-005, UI-006, UI-008 | Design v0.4.2: Tabelle vollständig; neu `x` Schließen, `circle-slash` „aborted“, `flask-conical` „Simulated AI“, `check` Accept, `bot` Absender „AI“, `file-pen` Marke „Draft“; „Check again“ `refresh-cw`, „New project“ `folder-plus`, „Discard draft“ `file-x`. Übernommen als zehn neue Einträge in `ICON_MAP` (34 Bedeutungen, 2.16); keine neue Einheit, kein Verhalten. | geschlossen (Design v0.4.2) |
| DL-02 | Die Baumzeile hatte zwei Tooltip-Inhalte (voller Titel bei Kürzung; Statuswort). | UI-003.default, .empty, .error, .permission; UI-004.default | Design v0.4.2 (Vorschlag des Architekten übernommen): ein Tooltip, bei gekürztem Titel „<voller Titel> · <Statuswort>“, sonst nur das Statuswort; auch bei Tastaturfokus, kein eigener Fokuspunkt. Übernommen in `TreeRowTooltip` und `treeRowTooltipText` (2.16). Zusätzlich X2 (3): Name der Zeile in fester Reihenfolge „<Nummer> <Titel>, <Statuswort>, Draft, +n, AI running“, nur sichtbare Teile, übernommen in `treeRowName` (2.16). | geschlossen (Design v0.4.2) |
| DL-03 | Die Icon-Tabelle in `DESIGN.md` v0.4.2 nennt den „Löschdialog“ in der Zeile „Fehlerzustand“ (`circle-x`). `screen.md` UI-007 beschreibt dagegen einen „Warndialog (`alertdialog`) mit Warnsymbol“, und das Mockup UI-007 zeigt im Kopf `triangle-alert` (Zeile „Warnung“). | UI-007.default, UI-007.error | Design v0.4.3 (Auslegung des Architekten bestätigt): Kopf des Löschdialogs `triangle-alert` in `error`-Rot, Fehlerbanner im Dialog (UI-007.error) `circle-x`; Zeile „Warnung“ der Icon-Tabelle nennt zusätzlich den Kopf von UI-010 (`triangle-alert`, `status-concept`), Zeile „Fehlerzustand“ den Fehlerdialog UI-011 und Validierungsfehler (`circle-x`), Zeile „Fixed plan“ die Schaltfläche „Save as fixed plan“ (`circle-check`, `on-primary`). Übernommen in `ModalDialog` (`headIcon`), `DeleteNodeDialog`, `ReplaceDraftDialog`, `UnreadableProjectDialog`, `ResultEditor` (2.16); keine neue Einheit, kein Verhalten. | geschlossen (Design v0.4.3) |
| DL-04 | Die Icon-Tabelle in `DESIGN.md` v0.4.3 nannte für drei Stellen kein Symbol: (a) **Warnbanner** (MSG-003, Banner von MSG-007, MSG-009); (b) **Erfolgsbanner** MSG-010 nach dem Export (`circle-check` ist „Fixed plan“); (c) **Marke „not saved“** (MSG-012) an einer eingehenden Antwort. | UI-003 (MSG-003, MSG-007, MSG-009, MSG-010, MSG-012 im Zustand read-only), UI-005.error (MSG-009) | Design v0.4.4 (Auslegung des Architekten bestätigt): (a) `triangle-alert` in `warning-text` (eigene Zeile „Warnbanner“); (b) **kein Symbol** für MSG-010 und alle Toasts (Zeile „Erfolg“); (c) `circle-x` in `error-text` wie „incomplete“ und „not sent“. Zusätzlich vom Design: jedes Fehler- und Info-Banner einzeln benannt, Banner-Symbol in der Textfarbe des Banners, Marke „Not readable“ `error-text` auf `error-bg`, Laufanzeige `loader-circle`, Brotkrumen-Trenner `chevron-right` (dekorativ), „Show plan“/„Hide plan“ `chevron-right`/`chevron-down`, Absatz „Bewusst ohne Symbol“. Übernommen in `Banner` (`BANNER_ICON`), `StatusBadge` (`kind`), `ICON_MAP` (neu nur `breadcrumb-separator`, kein neues Symbol), `ProjectListScreen`, `AppHeader`, `WorkspaceScreen`, `tokens.test.ts` (2.16); keine Schnittstelle, kein Datenformat. | geschlossen (Design v0.4.4) |


### 8.4 Auslegungen aus dem Schlussabgleich mit Design v0.4.4 (AL-01 bis AL-07)

Beim abschließenden Abgleich der ganzen Spezifikation gegen Design v0.4.4 (Icon-Tabelle, „Bewusst ohne Symbol“, alle `screen.md` je Zustand, Mockup-HTML und `mockups/base.css`; MAR-1404) fielen sieben kleine Darstellungsfragen auf. Keine davon ist ein Widerspruch des Designs in sich, den wir nicht entscheiden können; keine ändert Schnittstellen, Datenformate, Code-Einheiten oder IDs. Wir haben sie im Rahmen unserer Auslegung entschieden (Vorrang: Text von `DESIGN.md` und `screen.md` vor Mockup-HTML, das nur visuelle Referenz ist). Ändert das Design eine davon, betrifft das nur die genannte Stelle.

**Klärung nach Architecture Review Runde 1 (FIND-028).** AL-01 bis AL-04, AL-07 und die Farben in AL-06 sind aus dem Text von `DESIGN.md`/`screen.md` bzw. aus `mockups/base.css` (von `DESIGN.md` als Quelle der Werte genannt) abgeleitet; sie brauchen keine Design-Entscheidung. Zwei Punkte legte das Design v0.4.4 dagegen nicht fest: der Anfangszustand der Planspalte unter 1024 px (AL-05) und die Rolle der Warnbanner (AL-06, zweiter Teil). Sie wurden deshalb nach der Review über den CEOrchestrator an Product Owner und UI/UX Designer geroutet (Klärungs-Task **MAR-1406**, Design-Task MAR-1407), dort bestätigt und in **Design v0.4.5, Commit `e3b6051`** festgehalten (`DESIGN.md` „Feedback“ und Zeile „Auf-/Zuklappen der Planspalte“, `UI-003/screen.md` „Responsive und Barrierefreiheit“, `uiux-design.md` „Geräte“). Ergebnis ohne abweichende Aussage; die Spezifikation bleibt inhaltlich unverändert, nur die Quellenangaben zeigen jetzt auf v0.4.5.

| ID | Frage | Quelle im Design | Auslegung | Umgesetzt in |
|---|---|---|---|---|
| AL-01 | Systemzeile MSG-008 „Session was rebuilt from the saved chat history.“: Text ohne Symbol oder mit `info`? | `DESIGN.md` „Bewusst ohne Symbol“ und `screen.md` UI-003 (Zeile „Systemzeile“, „Symbole der Meldungen“): kein Symbol. Das unveränderte Mockup `UI-003-workspace/error.html` zeigt dort noch `info`. | **kein Symbol**, ruhige Textzeile in `text-muted`; der Text der Design-Dokumente gilt. Berichtigt zugleich v0.5 dieser Spezifikation, die MSG-008 beim Symbol `info` aufführte. Hinweis an den Designer (nicht blockierend): Mockup bei Gelegenheit angleichen. | `ChatSection`, 2.7, 2.16, 7.3 |
| AL-02 | Entwurfshinweis in UI-004: `DESIGN.md` nennt als Info-Banner nur „AI draft, not saved yet“; `screen.md` UI-004 beschreibt das Element „Entwurfshinweis“ mit allen drei Texten als Info-Banner mit `info`. | `DESIGN.md` Zeile „Info“; `screen.md` UI-004 Elemente | alle drei Varianten („AI draft, not saved yet“, „Unsaved changes“, „New result, not saved yet“) als `Banner` `info` mit Symbol, `role="status"`; es ist ein Element. „Unsaved draft“ in der Fußleiste bleibt ohne Symbol. | `ResultEditor`, 2.16 |
| AL-03 | Statusmeldungen „Added <Nr> <Titel>“ (UI-005.success) und „Moved to position <n>“: Symbol? | `DESIGN.md` Zeile „Erfolg“ und „Bewusst ohne Symbol“ (nennt „Moved to position n“ bei den Toasts, „Added …“ nicht) | beide **ohne Symbol**, wie alle Erfolgsmeldungen | `ToastRegion` und die Statusmeldungen aus 2.4 und 2.9, 2.16 |
| AL-04 | Brotkrumen-Trenner: wie in `ICON_MAP`, und welche Farbe? | `DESIGN.md` Zeile „Brotkrumen-Trenner“ (`chevron-right`, `text-muted`, dekorativ, einzige Ausnahme von „ein Icon, eine Bedeutung“); Mockups mit zusätzlicher Deckkraft 0,6 | eigener Bedeutungsname `breadcrumb-separator` → `ChevronRight`, damit Tests und `data-icon` die Rollen unterscheiden; einzige erlaubte Doppelnutzung in `icon-map.test.ts`. Farbe `text-muted` laut Tabelle, ohne die Deckkraft des Mockups (dekorativ, `aria-hidden`) | `Icon` (`ICON_MAP`), `AppHeader`, Hotspot 4.4 |
| AL-05 | Schmale Breite unter 1024 px: Die Spezifikation bis v0.5 bildete „Show plan“/„Hide plan“ nicht ab (Lücke der Spezifikation, nicht des Designs); das Design nennt keinen Anfangszustand. | `uiux-design.md` „Geräte“; `screen.md` UI-003 „Responsive und Barrierefreiheit“; `DESIGN.md` Zeile „Auf-/Zuklappen der Planspalte“ | Bereich über dem Arbeitsbereich, Schaltfläche mit `expand`/`collapse`, `aria-expanded`, `aria-controls`; **Anfangszustand offen**, damit der Baum beim Zoomen nicht verschwindet; Zustand fensterlokal, bleibt beim Wechsel des Knotens; nur CSS-Media-Query und `data-plan-open`. Kein Server, keine Datei. **Geklärt (FIND-028):** von Product Owner und UI/UX Designer bestätigt (MAR-1406), festgehalten in Design v0.4.5 (`e3b6051`): „Hide plan“, `aria-expanded="true"`, nur im Fenster, bleibt beim Knotenwechsel | `WorkspaceScreen`, `ResultEditor`, `ModalDialog`, `base.css`, 2.16, 5 (REQ-062) |
| AL-06 | Farben der Marke „aborted“ und Rolle der Warnbanner | `DESIGN.md`: „aborted“ `text-muted`, Text-Pille; `mockups/base.css` `.tag` ohne Fläche, `.tag.err` mit `error-bg`; „Feedback“: `role="alert"` bzw. `status`, ohne Zuordnung für Warnungen | „aborted“: Symbol und Text `text-muted` ohne Fläche (Grundform `.tag`); „incomplete“, „not sent“, „not saved“: `error-text` auf `error-bg` (`.tag.err`). Warnbanner `role="alert"` (wie Fehler), Info und Erfolg `role="status"`. **Rolle geklärt (FIND-028):** bestätigt (MAR-1406), festgehalten in Design v0.4.5 (`e3b6051`): Warnbanner MSG-003, MSG-007, MSG-009 `role="alert"`, Erfolgsmeldungen (MSG-010, Toasts) und Info-Banner `role="status"` | `StatusBadge`, `Banner`, 2.16 |
| AL-07 | Farbe des Fehlertexts „The context could not be loaded. …“ in UI-008 | `DESIGN.md` Zeile „Fehlerzustand“: `error`, „Banner und Marken: error-text“; `screen.md` UI-008: „mit Symbol `circle-x` (error)“ | Text und Symbol in `error` auf `bg` (6,6:1), kein Banner | `ContextPanel`, 2.8, 2.16 |

### 8.5 Delta Design v0.4.7: Klarstellungen aus dem Cross-Check und Auslegungen AL-08 und AL-09 (v0.25)

Der Cross-Check MAR-1902 (Design v0.4.7 `c85ce7e`) fand zwei Klarstellungen, D-1 und D-2. Beide wurden nicht still gelöst, sondern über den CEOrchestrator an den Product Owner gegeben. Das Design hat sie in Commit `39ef24c` aufgenommen (MAR-1904/MAR-1905); diese Spezifikation übernimmt sie. Dazu kommen ein Hinweis ohne Design-Änderung, eine Auslegung beim Nachführen (AL-08) und eine Auslegung aus Architecture Review Runde 1 (AL-09, Hinweis H-16, MAR-1912).

| ID | Punkt | Screen / Zustand | Ergebnis | Status |
|---|---|---|---|---|
| D-1 | Die Aufzählung der Fälle ohne UI-010 übersah einen KI-Entwurf, wenn der Planer „Edit result“ mit unverändertem gespeichertem Text geöffnet hat. Ein Direktstart hätte den KI-Entwurf ohne Bestätigung ersetzt (REQ-073 Regel 2). | UI-004 Aktion „Summarize with AI“, UI-010, FLOW-005 | Design `39ef24c`: Direktstart nur ohne KI-Entwurf des Knotens; der Entwurf zählt als zu ersetzender Inhalt. Umgesetzt als Bedingung (a) von `needsReplaceConfirmation` (2.5 „Begriffe“), F-SUM-03 | geschlossen (Design v0.4.7, `39ef24c`) |
| D-2 | `screen.md` UI-004 beschrieb das Laufanzeige-Banner mit `loader-circle`, `DESIGN.md` gab Info-Bannern aber `info`. | UI-004.disabled | Design `39ef24c`: `DESIGN.md` Zeile „KI läuft“ nennt das Laufanzeige-Banner in UI-004 `disabled` (Info-Fläche, Symbol in `info-text`, mit „Stop“). Umgesetzt als `Banner` Art `running` (2.16) | geschlossen (Design v0.4.7, `39ef24c`) |
| H (Hinweis) | Die Fehlerspalte der Aktion „Summarize with AI“ (UI-003, UI-004) nennt MSG-004 (Knoten in einem anderen Fenster gelöscht, `404`) und MSG-002 (`save_failed` beim Schreiben der Dateien eines Laufs, `internal_error`) nicht. | UI-003.error, UI-004.error | Keine Design-Änderung nötig: Beide sind Zustände von UI-004.error bzw. UI-003.error, und 2.0 ordnet sie zu. Umgesetzt in 2.10 „Auslösen“ Schritt 6 | kein Finding |
| AL-08 | `DESIGN.md` „Bewusst ohne Symbol“ nennt unter den Hinweistexten weiter „A summary is being created. …“. Seit v0.4.7 ist der Satz Teil des Laufanzeige-Banners von UI-004.disabled. Dieses trägt nach der Zeile „KI läuft“ (D-2) und `screen.md` UI-004 `disabled` das Symbol `loader-circle`. Als eigenständigen Hinweis ohne Symbol gibt es den Satz in keinem Screen mehr. | UI-004.disabled | Auslegung, kein Widerspruch im Verhalten: Es gelten die neueren und genaueren Stellen (D-2, `screen.md`, `summarizing.png`). Der Satz steht nur im Banner `running` mit `ai-running`; 2.16 „Bewusst ohne Symbol“ ist angeglichen. Hinweis an den Designer, nicht blockierend: den Eintrag in `DESIGN.md` bei Gelegenheit streichen | umgesetzt (v0.25), Hinweis über die Übergabe an den CEOrchestrator |
| AL-09 (v0.25 überarbeitet, H-16) | Leeres Feld nach Löschen eines gespeicherten Texts. `UI-004/screen.md`, Aktion „Summarize with AI“, öffnet UI-010 „bei Ergebnisbearbeitung, deren Text vom gespeicherten Ergebnis abweicht“; ein ganz gelöschter gespeicherter Text weicht ab. `UI-010/screen.md`, FLOW-005 in `uiux-design.md` und die Entscheidungstabelle in `briefing-delta-v0.4.7.md` sagen dagegen ausdrücklich: „bei leerem Feld … startet die Anfrage direkt“. | UI-004 Aktion „Summarize with AI“, UI-004.empty, UI-010 | Auslegung, kein Widerspruch im Ziel des Designs (UI-010 nur, wenn etwas Ungespeichertes ersetzt würde; ein leeres Feld verliert nichts, das gespeicherte Ergebnis bleibt): Es gelten die genaueren Stellen. Ein leeres Feld (`text.trim() === ""`) erfüllt Bedingung (c) von `needsReplaceConfirmation` nicht; ein KI-Entwurf des Knotens (a) und ein Eintrag aus einem KI-Entwurf (b) verlangen UI-010 trotzdem (2.5 „Begriffe“, TS-A-16, Beispiel „ganzer Text gelöscht → `false`“, F-SUM-01). Das Delta-Briefing zeigt es dem Owner („Alles gelöscht → startet sofort“). Hinweis an den Designer, nicht blockierend: die Zeile in `UI-004/screen.md` bei Gelegenheit angleichen, z. B. „deren Text nicht leer ist und vom gespeicherten Ergebnis abweicht“ | umgesetzt (v0.25 überarbeitet), Hinweis über die Übergabe an den CEOrchestrator |

Es gibt keinen offenen Konflikt mit dem Design und keine Änderung der Baseline. Die Korrektur zu FIND-041 (Sichtbarkeit, 2.10) ändert weder das Design noch Baseline-Abschnitt 6; sie legt nur fest, wie das Fenster die Design-Regel „in der Zwischenzeit“ erkennt.

### 8.6 Delta Design v0.4.8: Auslegungen AL-10 bis AL-12 und Hinweis (v0.27)

Der Cross-Check MAR-1974 (Design v0.4.8 `dbc95ea` gegen Baseline v0.9 und Spezifikation v0.26, Dokument `cross-check` an MAR-1974) fand keinen Konflikt und keine Lücke, die eine Design-Änderung verlangt. Er nennt drei Auslegungen und einen Hinweis; alle sind hier umgesetzt und keiner blockiert.

| ID | Punkt | Screen / Zustand | Ergebnis | Status |
|---|---|---|---|---|
| AL-10 | Andere Fenster zeigen bei einer Zusammenfassung „im geöffneten Knoten … an Stelle der Antwort nur ‚AI request running in <Nr> <Titel>‘ … ohne ‚Stop‘“, begründet mit „das andere Fenster kennt nur ‚gestartet‘ und ‚beendet‘, nicht die Art der Anfrage“. Technisch kennt jedes Fenster die Art (`AiRequestInfo.kind` in `connected` und `ai_request_started`, 2.0). Eine „Antwort“ im Chat gibt es bei einer Zusammenfassung nicht. | UI-003, Zeile „Laufanzeige in anderen Fenstern“ (CC-07) | Auslegung, kein Widerspruch im Verhalten: Andere Fenster zeigen die Kurzform „AI request running in <Nr> <Titel>“ ohne „Stop“ und ohne den Bannertext unter der Kopfzeile des Abschnitts „Result“, wie auf `main` und in 2.5 (Zeile „UI-003 während einer Zusammenfassung des Knotens“) freigegeben; im Chat erscheint nichts. Umgesetzt in 2.10 „UI-003 während der Anfrage“, F-SUM-18, TS-A-17. Hinweis an den Designer, nicht blockierend: die Begründung bei Gelegenheit ersetzen, z. B. „das andere Fenster zeigt nur die Kurzform unter ‚Result‘“ | umgesetzt (v0.27), Hinweis über die Übergabe an den CEOrchestrator |
| AL-11 | `UI-003/screen.md`, Zeile „Laufanzeige der Zusammenfassung“: „‚Edit result‘ und ‚Summarize with AI‘ sind `aria-disabled` (MSG-003 beim Aktivieren)“. MSG-003 lautet „AI request running in <Nr> <Titel>. … Your request was not sent.“ und gehört laut `uiux-design.md` („Einzelne KI-Anfrage“) und UI-003.disabled zu „Send“, „Suggest sub-items“ und „Summarize with AI“. | UI-003.summarizing | Auslegung: MSG-003 zeigt nur „Summarize with AI“; „Edit result“ bewirkt beim Aktivieren nichts, wie bisher (2.5) und wie in UI-004.disabled („nur ‚Summarize with AI‘ erklärt per MSG-003“). Umgesetzt in 2.10 „UI-003 während der Anfrage“ | umgesetzt (v0.27) |
| AL-12 | `UI-003/screen.md` `server-down`: Die Laufanzeige der Zusammenfassung verschwindet; „Sollte die Laufanzeige nach der Erkennung noch sichtbar sein, ist ‚Stop‘ `aria-disabled`“. UI-004 `disabled` verweist für `server-down` darauf; 2.10 legte für UI-004 bisher ein stehendes Banner mit deaktiviertem „Stop“ fest. | UI-003.summarizing, UI-003.server-down, UI-004.disabled, UI-004.server-down | Festlegung der ersten Lesart für beide Ansichten: Die Laufanzeige (Banner und Kurzform) entfällt, sobald `windowStore.connection === "server_down"`; der Ausweichfall des Designs tritt deshalb nicht ein. Verschwindet dabei der Fokus mit „Stop“, kommt er auf „Summarize with AI“ (Design UI-003 Zeile „Stop“: „durch das Verschwinden des Banners verloren“). Umgesetzt in 2.10, 2.16, F-SUM-19, TS-A-18 | umgesetzt (v0.27) |
| H (Hinweis) | Fokus nach Fehler oder „Stop“: UI-003 (Zeile „Stop“) setzt ihn nur, wenn er auf „Stop“ lag oder verloren ginge; UI-004 `disabled` setzt ihn immer auf „Summarize with AI“ („Fokus ebenfalls auf ‚Summarize with AI‘“), obwohl es „derselbe Ablauf“ heißt. | UI-003.summarizing, UI-004.disabled | Kein Widerspruch im Verhalten, beide Stellen sind eindeutig und umsetzbar; die Spezifikation setzt beide wörtlich um (2.10 „Wer was tut“). Keine Design-Änderung nötig; soll der Editor dieselbe Regel bekommen, ist das eine kleine spätere Design-Klarstellung | kein Finding |

Es gibt keinen offenen Konflikt mit dem Design und keine Änderung der Baseline: Abschnitt 6 der Baseline nennt für Zusammenfassungen schon „nur Laufanzeige mit Abbrechen“, der Abbruch-Endpunkt (2.6) und die Ereignisse (2.0) bleiben unverändert. Die Formulierung „derselbe Weg wie aus UI-003“ in „UI-004 während der Anfrage“ ist auf `UI-003.summarizing` abgestimmt (Empfehlung des Product Owner, weitergegeben im Auftrag MAR-1974).

---

## 9. Annahmen, offene technische Fragen, Risiken

**Annahmen der Spezifikation** (kritische auch im Briefing):

| ID | Annahme | Wirkt in | Kritisch |
|---|---|---|---|
| TS-A-01 | Mehrere Antworten je Frage nach „Send again“, alle gespeichert | 2.7, 3.1 | ja (Briefing 1) |
| TS-A-02 | Vorschläge und Zusammenfassungen in einer nicht gespeicherten Abzweigung der Chat-Sitzung, wenn die vier Bedingungen aus 2.8 gelten (v0.10: Bedingung 4 dauerhaft über `knownThroughMessageId`), sonst (und nach `session_unknown` genau einmal) in einer eigenen, nicht gespeicherten Sitzung mit ganzem Verlauf; Chat-Sitzung und Chat bleiben unverändert (v0.9, Owner-Entscheidung b) | 2.6, 2.8 bis 2.10 | ja (Briefing 2) |
| TS-A-03 | Zwei Chats eines Knotens aus Git: der ältere gilt, der andere bleibt unverändert liegen | 2.14 | ja (Briefing 3) |
| TS-A-04 | Inaktivitätsgrenze 5 min | 2.6 | ja (Briefing 4) |
| TS-A-05 | Weitere Startargumente ohne `--` werden ignoriert | 2.1 | nein |
| TS-A-06 | Unlesbare Version von Claude Code gilt als „zu alt“ | 2.6 | nein |
| TS-A-07 | Rückfluss-Hinweis bleibt auch nach erneutem Speichern des Kindes als Konzept | 2.5 | nein |
| TS-A-08 | Sperrfreigabe 2 s nach Fensterende | 2.5 | nein |
| TS-A-09 | Vorschlagsliste unbrauchbar, sobald ein Titel fehlt | 2.9 | nein |
| TS-A-10 | „Sitzung neu aufgebaut“ nur bei Verlust, nicht bei geändertem Kontext | 2.8 | nein (Briefing „So haben wir dich verstanden“) |
| TS-A-13 | Kennt eine vorhandene Sitzung den Chat nicht (`knownThroughMessageId` fehlt oder ist nicht die letzte maßgebliche Nachricht), startet eine neue Sitzung mit ganzem Verlauf ohne MSG-008; maßgeblich sind nur Nachrichten, die in den Verlauf kommen (v0.10) | 2.7, 2.8 | nein (Briefing „So haben wir dich verstanden“, „Entscheidungen der Agenten“) |
| TS-A-11 | Die Latin-Teildateien von IBM (Latin1, Latin2, Latin3, Pi) genügen; andere Schriften zeigt der Browser in der Ersatzschrift | 2.16 | nein |
| TS-A-12 | *Erledigt, keine Annahme mehr:* Unter 1024 px ist die Planspalte zunächst aufgeklappt (AL-05); seit Design v0.4.5 (`e3b6051`, FIND-028) Festlegung des Designs | 2.16 | – (ID bleibt, nicht wiederverwendet) |
| TS-A-14 | (v0.25, Sichtbarkeit überarbeitet nach FIND-041) Endet eine eigene Zusammenfassung, während das auslösende Fenster den Knoten nicht zeigt (`planViewStore.showsNode` falsch; in der Vorhabenliste immer, auch für den zuletzt gewählten Knoten), entfernt es seine Ergebnisbearbeitung und gibt die Sperre sofort frei; ohne Ergebnisbearbeitung (Start aus UI-003) holt es keine Sperre; danach darf jedes Fenster den neuen KI-Entwurf übernehmen | 2.10 „Ende im auslösenden Fenster“, `ownSummaryEnd` | ja (Delta-Briefing 1) |
| TS-A-15 | (v0.25) MSG-016 erscheint nur, wenn das auslösende Fenster den Knoten beim Ende zeigt (`planViewStore.showsNode`); sonst bleibt der Text ohne Meldung unverändert, wie bisher in UI-003 | 2.10, `windowStore.summaryFailure` | nein (Delta-Briefing „So haben wir dich verstanden“) |
| TS-A-16 | (v0.25, Wortlaut überarbeitet nach H-16) Ein leeres Feld macht eine Ergebnisbearbeitung nicht ungespeichert, auch nach Löschen eines gespeicherten Texts; ein KI-Entwurf des Knotens zählt trotzdem (Design UI-010, FLOW-005: „bei leerem Feld … direkt“; Auslegung AL-09 in 8.5) | 2.5 „Begriffe“, `needsReplaceConfirmation` | nein (Delta-Briefing „So haben wir dich verstanden“) |
| TS-A-17 | (v0.27) In anderen Fenstern bleibt die Laufanzeige einer Zusammenfassung die Kurzform „AI request running in <Nr> <Titel>“ unter der Kopfzeile des Abschnitts „Result“, ohne „Stop“ und ohne Bannertext; im Chat erscheint nichts (AL-10) | 2.10 „UI-003 während der Anfrage“, `ResultSection` | nein (Delta-Briefing v0.27 „So haben wir dich verstanden“) |
| TS-A-18 | (v0.27) Bei server-down verschwindet die Laufanzeige der Zusammenfassung in UI-003 und UI-004 mit der Erkennung; ein sichtbares, deaktiviertes „Stop“ gibt es nicht (AL-12) | 2.10, 2.16, `ResultSection`, `ResultEditor` | nein (Delta-Briefing v0.27 „So haben wir dich verstanden“) |

**Offene technische Fragen:** keine. Die Darstellungsteile DA-01 bis DA-04 sind geschlossen (8.2), ebenso alle Design-Lücken DL-01 bis DL-04 (8.3, Design v0.4.2 bis v0.4.4). Die Auslegungen AL-01 bis AL-07 aus dem Schlussabgleich (8.4) sind umgesetzt. Bis v0.6 stand hier, dass keine davon eine Design-Task braucht; das war für AL-05 und den zweiten Teil von AL-06 falsch, weil das Design sie nicht festlegte (FIND-028). Beide wurden über den CEOrchestrator geklärt (MAR-1406) und stehen seit Design v0.4.5 (`e3b6051`) im Design, aktueller Stand v0.4.6 (`5f68ce7`); die übrigen sind aus dem Text des Designs abgeleitet (8.4). Einziger Hinweis an den Designer, nicht blockierend: Mockup `UI-003-workspace/error.html` zeigt an MSG-008 noch `info` (AL-01) und `icons.svg` `file-pen` in älterer Zeichnung (2.16). Seit v0.25 dazu: `DESIGN.md` „Bewusst ohne Symbol“ nennt noch „A summary is being created. …“ (AL-08, 8.5), und `UI-004/screen.md` (Aktion „Summarize with AI“) nennt das leere Feld unscharf (AL-09, 8.5). Seit v0.27 dazu: Die Begründung „kennt nicht die Art der Anfrage“ in `UI-003/screen.md` (Zeile „Laufanzeige in anderen Fenstern“) trifft technisch nicht zu (AL-10, 8.6).

**Risiken:**

| ID | Risiko | Wirkung | Gegenmaßnahme |
|---|---|---|---|
| TS-R-01 | Optionen von Claude Code (`--append-system-prompt-file`, `--include-partial-messages`, `--disable-slash-commands`, `--restricted`, `--fork-session`) ändern sich oder fehlen in der Mindestversion | Lauf scheitert (`agent_exited`, `agent_protocol`) | alle Optionen nur in `buildClaudeArgs`; manuelle Prüfung mit echtem Claude Code vor jedem Release (Baseline R-01) |
| TS-R-02 | Die Leseregel `Read(./.ramifold/**)` gilt nicht für alle Dateiwerkzeuge (laut Dokumentation von Claude Code gelten Leseverbote für `Grep`/`Glob` nur nach bestem Bemühen) | KI könnte Chats anderer Knoten lesen (REQ-034) | manueller Test mit echter KI vor jedem Release mit Marker-Sätzen in fremden Chat-Dateien und gezielter Suche per `Grep`/`Glob` (Abschnitt 6, M); falls nötig weitere Regeln je Werkzeug in der Einstellungsdatei (z. B. `Grep(./.ramifold/**)`, `Glob(./.ramifold/**)`) |
| TS-R-03 | React Aria setzt Stile, die `style-src 'self'` blockiert | Darstellungsfehler | E2E in drei Engines mit CSP; falls nötig Nonce für Stile statt `'unsafe-inline'` |
| TS-R-04 | Fehlermuster der Ursachenzuordnung passen nicht zu echten Texten | falsche Ursache (z. B. `unknown` statt `usage_limit`) | Muster gekapselt, Prüfung vor Release (Baseline R-09) |
| TS-R-05 | `process.title` wird unter macOS in `ps` nicht angezeigt | hängendes Ramifold nicht erkannt, Sperre übernommen | Erkennung zusätzlich über den Dateinamen `ramifold-server.mjs` in der Befehlszeile |
| TS-R-06 | Gleiche Positionsschlüssel nach Arbeit auf zwei Rechnern | Reihenfolge nach ID, Verschieben braucht Neuvergabe | in 2.4 geregelt |
| TS-R-07 | React Aria übernimmt `aria-disabled` an `Button` nicht oder zeigt daran keinen Tooltip; oder `TreeItem` setzt den Namen der Zeile nicht aus `textValue` | deaktivierte Icon-Buttons nicht fokussierbar bzw. Statuswort fehlt im Namen (REQ-062) | E2E-Prüfungen aus 2.16 schon in T-04/T-05; falls nötig `aria-disabled` bzw. `aria-label` direkt am Element, ohne Änderung der Einheiten |
| TS-R-08 | Lucide benennt Symbole um (früher z. B. `alert-triangle` → `triangle-alert`, in 1.79.0 bereits `triangle-alert` → `triangle-exclamation-point` und `trash-2` → `trash`, die alten Namen nur noch als Alias) | Build bricht bei Aktualisierung, wenn ein Alias entfällt | Version per Lockfile fest; Lucide-Namen nur in `ICON_MAP`, nur kanonische Exporte (ESLint sperrt die bekannten Aliase); Typprüfung meldet fehlende Symbole |
| TS-R-09 | Echtes Safari auf macOS und die jeweils vorherige Hauptversion von Chrome, Firefox und Safari werden nicht automatisch geprüft; Playwright-Engines sind Stellvertreter (REQ-067, FIND-031) | Ein Fehler nur in einer dieser Versionen fällt erst bei der Abnahme oder beim Nutzer auf; der Schwellwert „100 % der UI-Akzeptanzkriterien je Browser“ ist nur für die Engines belegt | manueller Durchlauf vor jeder Abnahme (Abschnitt 5, REQ-067); **Owner-Entscheidung** im Briefing: Restrisiko annehmen (Empfehlung) oder Cloud-Browser-Dienst |
| TS-R-10 | Der Kostenvorteil der Abzweigung tritt nicht ein: Der Zwischenspeicher des Anbieters hält die Chat-Unterhaltung nur begrenzte Zeit; Claude Code oder der Anbieter ändern das Caching; der Systemtext unterscheidet sich doch (z. B. andere Modellwahl zwischen Chat und Abzweigung) | keine Ersparnis, Kosten wie bis v0.8; Inhalt gleichwertig | **bewusst akzeptiert** (Owner-Entscheidung b, Briefing „Weitere Annahmen“); kein Requirement hängt davon ab; Systemtext der Abzweigung byte-gleich mit dem des Chats (F-FORK-01); manuelle Stichprobe vor dem Release (6) |
| TS-R-11 | Jede Abzweigung legt eine eigene Sitzungsdatei unter `~/.claude/` an, die die bisherige Chat-Unterhaltung enthält (bis v0.8 legte ebenso jede einmalige Sitzung eine eigene Datei an) | Inhalte eines Chats liegen unter `~/.claude/` ggf. mehrfach; die Dateien können in der Sitzungsauswahl von Claude Code für diesen Projektordner erscheinen | akzeptiert mit Baseline R-03 (kritische Annahme 2 der Baseline, Datenabfluss-Hinweis nennt `~/.claude/`); mögliche spätere Minderung ohne Datenänderung: `--no-session-persistence` (nur `-p`) für Abzweigungen und einmalige Sitzungen, vorher mit echtem Claude Code zu prüfen |
| TS-R-12 | **Entschieden: Variante a, Owner 2026-11-25 (MAR-1416); geschlossen.** Bis v0.9 prüfte die **Chat**-Fortsetzung nicht, ob der Chat seit dem Start der Sitzung ohne sie ergänzt wurde (FIND-038). *Beispiel:* Am Laptop Sitzung S für 2.2; am Desktop drei weitere Nachrichten, per Git geholt, Ramifold neu gestartet → die nächste Chat-Nachricht am Laptop setzte S fort, ohne die drei Desktop-Nachrichten zu kennen | bis v0.9: Chat-KI arbeitet ohne einen Teil des gespeicherten Chats (REQ-018, REQ-029 sinngemäß); seit v0.10 nur noch im Grenzfall rechts | Seit v0.10 prüfen Chat-Fortsetzung und Abzweigung dauerhaft je Sitzungseintrag (`knownThroughMessageId`, 2.8); Tests F-RES-01 bis F-RES-05, F-FORK-07, F-FORK-09. **Restgrenze, bewusst akzeptiert** (Briefing „Weitere Annahmen“): Verglichen wird nur die letzte maßgebliche Nachricht; Nachrichten, die beim Auflösen eines Git-Konflikts in einer Chat-Datei von Hand **vor** ihr eingefügt werden, bemerkt Ramifold nicht. Ohne Handarbeit kommt das nicht vor, weil Chats nur angehängt werden und gleichzeitiges Anhängen auf zwei Rechnern immer einen Git-Konflikt ergibt (REQ-072) |
| TS-R-13 | Datenträger ohne Hardlinks (exFAT, FAT, manche SMB-Freigaben): `link` beim ersten Anlegen von `.ramifold/.gitignore` scheitert (FIND-037) | ohne Rückfall: jeder erste Start bräche mit der falschen Ursache „not writable“ ab | Rückfall auf `open(…, "wx")` bei `EPERM`, `ENOTSUP`, `EOPNOTSUPP`; eine durch Abbruch leere oder gekürzte Datei wird beim nächsten Start vervollständigt, solange `area.json` fehlt (2.14); Unit-Test mit injiziertem Fehler (2.1). Linux und macOS mit Standard-Dateisystemen (LP-08) nutzen weiter den atomaren Weg |
| TS-R-14 | (v0.13, N-06) Ein präpariertes Repo bringt Dateien in `.ramifold/local/` als **gewöhnliche** Dateien mit (mit `git add -f` trotz `.gitignore` versioniert), z. B. `consent.json` | der Datenabfluss-Hinweis erscheint nicht, obwohl der Planer ihn auf diesem Rechner nie bestätigt hat (REQ-030); für die spätere Werkzeugfreigabe (ADR-004) wäre dieselbe Lücke gravierend | 0.1: akzeptiert, weil der Planer jede KI-Anfrage selbst auslöst und der Hinweis nur informiert; Links in `local/` verhindert N-06. **Vor dem Bau der Werkzeugfreigabe** (ADR-004) muss das Baseline-Delta jenes Slices die Herkunft von Dateien in `local/` absichern (z. B. Bindung an Rechner und Projektordner) |
| TS-R-15 | (v0.14, N-07) Beim Senden einer neuen Chat-Frage scheitert nach dem Anhängen der Frage (Schritt 6) ein späterer Teil von Schritt 7, z. B. das Schreiben der Dateien des Laufs (`ENOSPC`) | der Chat zeigt die Frage mit dem abgeleiteten Eintrag „incomplete“ und Ursache `instance_stopped` (2.7, Regel b), obwohl Ramifold lief; die richtige Ursache steht nur in MSG-002 und im Fehlerprotokoll | 0.1: akzeptiert, weil selten (Schreiben im selben Projektordner gelang Augenblicke vorher), ohne Datenverlust und mit „Send again“ behebbar; galt für andere Fehler in Schritt 7 schon bisher. Eine genauere Anzeige bräuchte einen neuen Zustand oder Text im Design und wäre eine Änderung über das Gate „Wie“ |
| TS-R-16 | (v0.25, Option E) Ob eine Ergebnisbearbeitung ungespeichert ist, prüft nur das Fenster; der Server schützt nur den KI-Entwurf | Ein Fehler in der Dialogregel des Fensters ersetzte eine geänderte Bearbeitung ohne Rückfrage (REQ-073 Regel 2) | Die Regel steht an genau einer Stelle (`needsReplaceConfirmation`, reine Funktion) mit vollständigem Unit-Test und E2E F-SUM-01 bis F-SUM-05; der KI-Entwurf bleibt zusätzlich auf dem Server geschützt (F-SUM-13, F-SUM-14). Eine Prüfung auf dem Server ist nicht möglich, weil er den Text der Bearbeitung nicht kennt (2.0) |

---

## 10. Rückverfolgbarkeit und Änderungsprotokoll

**Rückverfolgbarkeit:** REQ → Feature → Einheiten in 7.1; Flows und Screens in 7.2 und 7.3; Feature → Aufgaben-Kandidat in 4.6; Entscheidungen: ADR-001 (Stack, 4.7), ADR-002 (Auslieferung, 5 REQ-066, `release.yml`), ADR-003 (2.6 bis 2.8), ADR-004 (2.6, 2.15), ADR-005 (2.14, 3), ADR-006 (2.1, 2.12), ADR-007 (2.2). Baseline v0.9 Abschnitte 3 bis 7, 9, 10, 11 werden hier verfeinert, ohne Abweichung; nötige Änderungen sind als Baseline v0.4 (Abschnitt 7), v0.5 (Abschnitte 3 und 6, Schriften und Icons), v0.6 (Abschnitte 2, 3, 9, 10: Schlüsselabläufe, Serialisierung der Prüfung beim Öffnen, abgerissenes Chat-Ende, Release-Weg) v0.8 (Abschnitte 5, 8, 9, 13: Abzweigung der Chat-Sitzung) und v0.9 (Abschnitte 4 und 5: Sitzung nur, wenn sie den ganzen Chat kennt) gemacht. Owner-Entscheidung b (2026-11-25) → 2.6, 2.8 bis 2.10, ADR-003. Owner-Entscheidung a (2026-11-25, TS-R-12) → 2.6, 2.7, 2.8, 3.2, 6, ADR-003. Darstellung → `DESIGN.md` (Stand v0.4.6, unverändert seit v0.4.5) in 2.16, Auslegungen in 8.4. Review-Findings → Änderungsprotokoll v0.7 (Runde 1), v0.8 (Runde 2: FIND-036) und v0.10 (Runde 3 und 4: FIND-037 bis FIND-039, H-09 bis H-12). Design v0.4.7 (Change Management, Gate MAR-1892, `39ef24c`; Cross-Check MAR-1902 mit D-1, D-2) → 2.5, 2.10, 2.11, 2.16, 4.3, 4.4, 4.6, 6 (F-SUM), 7, 8.5, 9 (TS-A-14 bis TS-A-16, TS-R-16); REQ-073 und AC-REQ-073-02/-03/-04/-06/-07 → 2.5, 2.10, 6; Baseline v0.9 und ADRs v0.7 für v0.25 unverändert. Architecture Review Runde 1 im Gate MAR-1892 (MAR-1912) → Änderungsprotokoll „v0.25, überarbeitet“ (FIND-041, FIND-042, H-16 bis H-18). Design v0.4.8 (Change Management, Gate MAR-1967, `dbc95ea`, Draft PR #261; Cross-Check MAR-1974 mit AL-10 bis AL-12) → 1, 2.5, 2.7, 2.10, 2.16, 4.3, 4.4, 4.6, 6 (F-SUM-16 bis F-SUM-19), 7, 8.6, 9 (TS-A-17, TS-A-18); REQ-021 und AC-REQ-021-02 → 2.6, 2.10 („UI-003 während der Anfrage“), 6; Issues #115 (Nachweis) und #259 (Umsetzung); Baseline v0.9 und ADRs v0.7 für v0.27 unverändert.

**Vormerkung für das nächste Baseline-Delta (H-18, MAR-1912; keine Baseline-Änderung in diesem Gate).** Baseline v0.9 §9 („Nicht gesendet werden …“) sagt: „KI-Entwürfe (das auslösende Fenster holt sie nach ‚beendet‘, andere beim Öffnen des Knotens)“. Seit v0.25 holt das auslösende Fenster den Entwurf nach „beendet“ nur, wenn es den Knoten zeigt (`planViewStore.showsNode`, 2.10), sonst wie jedes andere Fenster beim Öffnen des Knotens. Die Architekturaussage, dass Inhalte nicht über den SSE-Strom gehen, bleibt gleich. Das ist deshalb keine Abweichung (D3), und die Baseline bleibt in diesem Gate v0.9. Beim nächsten Baseline-Delta ist der Wortlaut anzugleichen, z. B. „das auslösende Fenster holt sie nach ‚beendet‘, wenn es den Knoten zeigt, sonst wie andere Fenster beim Öffnen des Knotens“.

**Änderungsprotokoll**

| Version | Datum | Änderung | Behobene Findings |
|---|---|---|---|
| v0.1 | 2026-11-24 | Erstfassung für Slice 0.1 auf Basis von Requirements v0.4, Baseline v0.4, ADRs v0.3, Design v0.3 (`ce6f7cef`). Übernimmt die Ursachen-Codes (CC-12), `not_sent`/`incomplete`/`aborted` mit „Send again“ (E-UX-01), Marke „Simulated AI“ (E-UX-02), Erkennung beim Öffnen (CC-02), `PLAN.md` ausgenommen (CC-03), Bereich unlesbar (CC-04), Versionsprüfung (CC-05), SSE-Ereignisse (CC-07), Host-Prüfung inkl. `localhost` (CC-09), Verbindungsverlust (CC-11), Werkzeugfreigabe nur als Zuschnitt (ADR-004). Design-Lücken KL-01 bis KL-05 an den CEOrchestrator (MAR-1386). | keine (Erstfassung) |
| v0.2 | 2026-11-24 | Design-Bezug auf v0.3.1 (`7e47484`) umgestellt. Wortlaute KL-01 bis KL-05 aus dem Design übernommen: MSG-002 mit „Ursachen beim Speichern“ und `unknown` (2.2, 7.3), TERM-013 für unerwartete Startfehler (2.1, 4.3, 7.3), MSG-015 für gescheiterte Vorschläge und MSG-016 für gescheiterte Zusammenfassungen, nach „Stop“ kein Banner (2.9, 2.10, Sequenzen F-09/F-10, 7.3), MSG-007 nur für Chat, KL-05 (sofortiges Verwerfen offener Vorschläge ohne Rückfrage) in 2.9 festgeschrieben. Abschnitt 8 in 8.1 (erledigte KL-Punkte) und 8.2 (offene Darstellungsteile DA-01 bis DA-04 wegen der Design-Überarbeitung MAR-1389) geteilt; `Icon`, Stile, npm-Schrift- und Symbolpakete und REQ-056 entsprechend markiert. Freigabe-Briefing angepasst. Keine Änderung an Baseline v0.4 und ADRs v0.3. | keine (noch keine Review) |
| v0.3 | 2026-11-24 | Abgleich mit Design v0.4.1 (Look „Werkbank“, Commit `e68b12d`, MAR-1392). DA-01 bis DA-04 geschlossen: neuer Abschnitt 2.16 (Schriften IBM Plex als unveränderte IBM-Dateien im Repository, Symbole Lucide mit `ICON_MAP` aus 24 Bedeutungen, Tokens und nachgerechnete Kontraste, Baumzeile mit Statuswort im Namen, Zeilen-Tooltip, Icon-Buttons, Pillen und Marken, Zustandsabbildung, Prüfhinweise). Neue Einheiten `IconButton`, `TreeRowTooltip`, Schriftdateien; geändert `PlanTree`, `NodeHeader`, `StatusBadge`, `Icon`, Stile (4.3), Hotspots (4.4), T-04, T-05, Walking Skeleton, Abhängigkeiten (4.7), REQ-056 und REQ-062 (5), Verifikation (6), Abdeckung (7). Abschnitt 8.2 geschlossen, neu 8.3 mit Design-Lücken DL-01 und DL-02. Annahme TS-A-11, Risiken TS-R-07 und TS-R-08. Metadaten und Briefing auf Baseline v0.5, `ui-constraints` v4 und Design v0.4.1. Schnittstellen, Datenformate und Verhalten unverändert. | keine (noch keine Review) |
| v0.4 | 2026-11-25 | Nachgezogen auf Design v0.4.2 (Commit `4a87ff1`, MAR-1395; Auftrag MAR-1398), keine Review-Runde. **DL-01:** `ICON_MAP` um zehn Bedeutungen erweitert (`close` `x`, `aborted` `circle-slash`, `simulated-ai` `flask-conical`, `draft` `file-pen`, `ai-sender` `bot`, `accept` `check`, `send-again` `undo-2`, `check-again` `refresh-cw`, `new-project` `folder-plus`, `discard-draft` `file-x`), 34 Bedeutungen, alle in `lucide-react` 1.79.0 geprüft; Bedeutungen von `error` und `locked` nach der neuen Tabelle; Prop `size` um `"mini"` (12 px, Marke „Draft“); `StatusBadge`-Regeln ohne offene Symbole; `ModalDialog` mit `showClose`. **DL-02:** ein Tooltip je Baumzeile („<voller Titel> · <Statuswort>“ bei Kürzung, sonst Statuswort), Kürzung beim Erscheinen gemessen. **X2 (3):** Name der Baumzeile in fester Reihenfolge „<Nummer> <Titel>, <Statuswort>, Draft, +n, AI running“. Neue Einheit `treeRowText` (`treeRowName`, `treeRowTooltipText`); geändert `PlanTree`, `TreeRowTooltip`, `ModalDialog` (4.3), T-04 (4.6), Zustandsabbildung und Prüfhinweise (2.16), Seed `default` mit gekürztem Titel (6), Abdeckung (7.3), 8.2 (DA-01, DA-03, DA-04 auf `4a87ff1`), 8.3 (DL-01, DL-02 geschlossen; neu Hinweis DL-03 zum Symbol im Kopf von UI-007), 9, Metadaten und Briefing. Baseline v0.5, `ui-constraints` v4 und ADRs v0.3 unverändert (sie nennen keine einzelnen Symbole). Schnittstellen, Datenformate und Verhalten unverändert. | keine (noch keine Review) |
| v0.5 | 2026-11-25 | Nachgezogen auf Design v0.4.3 (Commit `ff5b241`, MAR-1399/MAR-1400; Auftrag MAR-1401), keine Review-Runde. **DL-03 geschlossen** (Auslegung bestätigt): Kopf UI-007 `warning` in `error`, Fehlerbanner UI-007.error `error`. Neu ausdrücklich: `ModalDialog` mit Prop `headIcon` (`role="alertdialog"`, Symbol 22 px, `Icon`-Größe `"heading"`) und Tabelle der Dialog-Köpfe (UI-007 `warning`/`error`, UI-010 `warning`/`status-concept`, UI-011 `error`/`error`); „Save as fixed plan“ mit `status-fixed` (`on-primary`); `Banner` mit Symbol je Variante; Marke „Not readable“ mit Farben. Bedeutungen von `status-fixed`, `error`, `warning` nach der Tabelle v0.4.3. **Abgleich mit `lucide-react` 1.79.0 und `icons.svg`:** alle 34 Symbole vorhanden; `triangle-alert` und `trash-2` dort nur Alias, `ICON_MAP` nutzt die kanonischen Exporte `TriangleExclamationPoint` und `Trash` (ESLint sperrt die Aliase, TS-R-08 ergänzt); 33 Zeichnungen identisch, `file-pen` im Paket neuer gezeichnet (Hinweis in 8.3). Kontraste der neuen Symbolfarben nachgerechnet (`tokens.test.ts`), Prüfhinweise um `data-icon` und E2E der Dialog-Köpfe ergänzt; Zustandsabbildung um UI-001.permission, UI-004, UI-007, UI-010, UI-011. **Neu DL-04** (Hinweis, nicht blockierend): kein Symbol im Design für Warnbanner, Erfolgsbanner MSG-010 und Marke „not saved“, Auslegung in 2.16 und 8.3. Geändert: Metadaten, Briefing, 1, 2.16, 4.3 (`Icon`, `Banner`, `ModalDialog`), 4.4 (Hotspot `Icon.tsx`), 7.3, 8.1 (Satz zum Wortlaut), 8.2 (Bezug `ff5b241`), 8.3, 9, 10. Baseline v0.5, `ui-constraints` v4 und ADRs v0.3 unverändert (sie nennen keine einzelnen Symbole). Schnittstellen, Datenformate und Verhalten unverändert. | keine (noch keine Review) |
| v0.6 | 2026-11-25 | Nachgezogen auf Design v0.4.4 (Commit `3b6215f`, MAR-1402/MAR-1403; Auftrag MAR-1404), keine Review-Runde; letzte Nachführung vor der gemeinsamen Architecture Review. **DL-04 geschlossen** (alle drei Auslegungen bestätigt): `Banner` mit fester Zuordnung `BANNER_ICON` (`error` → `error`, `warn` → `warning`, `info` → `info`, `success` → kein Symbol), Symbol in der Textfarbe des Banners, Rollen; `StatusBadge` mit `kind` und Marke „not saved“ `error` in `error-text` auf `error-bg`. **Vom Design geändert:** Marke „Not readable“ jetzt `error-text` auf `error-bg` (bisher `warning-*`). **Neu abgebildet:** jedes Fehler- und Info-Banner einzeln (UI-001.error, Dialog-Banner, UI-004, Rückfluss- und Entwurfshinweise), Laufanzeige `ai-running` auch in anderen Fenstern, Fehlertext UI-008 mit `error`, Absatz „Bewusst ohne Symbol“, Brotkrumen in `AppHeader` mit neuer Bedeutung `breadcrumb-separator` (`ChevronRight`, einzige erlaubte Doppelnutzung; `ICON_MAP` 35 Bedeutungen, 34 Symbole, kein neues Symbol), schmale Breite unter 1024 px mit „Show plan“/„Hide plan“ in `WorkspaceScreen` (bisher nicht abgedeckt). **Schlussabgleich** gegen Icon-Tabelle, „Bewusst ohne Symbol“, alle `screen.md` und Mockups: Auslegungen AL-01 bis AL-07 (neu 8.4), darunter Berichtigung von MSG-008 (kein Symbol statt `info`). Tests: `icon-map.test.ts` (35/34, Ausnahme benannt), neu `banner.test.tsx`, `status-badge.test.tsx`, E2E über `data-icon` für MSG-003, MSG-008, MSG-010, Brotkrumen und schmale Breite, neue Kontrastpaare in `tokens.test.ts`. Geändert: Metadaten, Briefing, 1, 2.3 (UI-001.error), 2.7 (MSG-008), 2.8 (UI-008.error), 2.16, 4.3 (`WorkspaceScreen`, `AppHeader`, `Banner`, `ToastRegion`, `StatusBadge`), 4.4 (Hotspot `Icon.tsx`), 5 (REQ-062), 6, 7.3 (Spalte „Symbol“), 8.1 bis 8.4, 9 (TS-A-12), 10. Baseline v0.5, `ui-constraints` v4 und ADRs v0.3 unverändert (sie nennen keine einzelnen Symbole und keinen Breakpoint-Ablauf). Schnittstellen, Datenformate und Serververhalten unverändert. | keine (noch keine Review) |
| v0.7 | 2026-11-25 | Korrekturrunde 2 nach Architecture Review Runde 1 (MAR-1405, `architecture-review` Rev. `93ff8aa9`, `changes_requested`; Auftrag MAR-1408). **FIND-024:** Stempelprüfung beim Öffnen als lesender Auftrag in der `WriteQueue` des Vorhabens; Schreibaufträge führen den Stempel im selben Auftrag nach, auch nach einem Fehler mittendrin; Mehrdateien-Vorgänge sind je ein Auftrag (2.0, 2.3 mit neuer Sequenz F-03, 2.12 neuer Absatz „Serialisierung von Prüfung und Schreiben“, `WriteQueue` in 4.3); Tests `write-queue.test.ts`, `open-during-writes.test.ts`. **FIND-025:** `ChatFile` bereinigt vor jedem Anhängen ein abgerissenes Ende (gültige Zeile ohne `\n` → `\n` ergänzen, Bruchstück → `ftruncate`), im selben Schreibauftrag mit Nachführen des Stempels (2.14, 2.3 Regel 3, 3.1, 4.3); `crash-loop.test.ts` mit Weiterschreiben im selben Chat, `chat-file.test.ts` (5, 6). **FIND-026:** `PlanService` als Teilnehmer in den Sequenzen F-04, F-05, F-07, F-09, F-10, F-12, F-13 und zusätzlich F-11 (beim Selbstcheck gefunden: `ConsentService` liegt ebenfalls in `src/server/plan/`); Methodenliste von `PlanService` je Endpunkt (2.15, 4.3); Komponentenlisten ergänzt. **FIND-028:** AL-05 und Rolle der Warnbanner (AL-06) über den CEOrchestrator geklärt (MAR-1406) und in Design v0.4.5 (`e3b6051`) festgehalten; 8.4 und 9 nennen Klärungsweg und Ergebnis, TS-A-12 erledigt; Spezifikation inhaltlich unverändert; Design-Bezug in Metadaten, 1, 2.16, 7.3 auf v0.4.5. **FIND-029:** Regel je Datei für Startschritt 7 (2.1, 2.14 neue Tabelle): `local/`, `local/.gitignore`, `local/tmp/`, `.ramifold/`, `plans/` bei jedem Start ergänzt; `.ramifold/.gitignore` und `area.json` nur beim erstmaligen Anlegen, `area.json` zuletzt; Testfall „Start im frischen Klon“. **FIND-030:** Release-Weg festgelegt: Tag und GitHub Release auf dem abgenommenen Commit (CEOrchestrator nach Owner-Freigabe), `release.yml` baut das Paket und hängt `ramifold-<x.y.z>.tgz` an das Release; Installation per URL des Pakets (4.7 neuer Absatz „Release“, 5 REQ-066, Briefing); gleichlautend in Baseline v0.6 Abschnitt 3 und 10 und ADR-002 (`adrs` v0.4). **FIND-031:** REQ-067: Grenze der Playwright-Engines benannt, manueller Durchlauf vor der Abnahme, Restrisiko TS-R-09 als Owner-Entscheidung im Briefing (5, 9). **FIND-033:** Freigabe-Briefing auf das Delta gekürzt (Symbol-Einzelheiten nur noch in 2.16, „Was sich geändert hat“ als Erstfassung mit einem Absatz). **FIND-035:** TERM-006 als ausdrückliche Ausnahme im Starter (2.1, 4.3, 4.4, 4.5, 7.3, `starter.test.ts`); Aufräumen von `local/tmp/` bei `LocalStateFiles.clearTempDir()` nach dem Anlegen der Sperre (2.1, Sequenz F-01, 4.3). **Hinweis H-03:** manueller Lesetest mit Marker-Sätzen konkretisiert (6, TS-R-02). Metadaten auf Baseline v0.6, `adrs` v0.4, Design v0.4.5. Schnittstellen, Datenformat und Verhalten gegenüber dem Owner unverändert, außer dem Installationsbefehl (ADR-002, noch Vorschlag). | FIND-024, FIND-025, FIND-026, FIND-028, FIND-029, FIND-030, FIND-031, FIND-033, FIND-035 (Architecture Review Runde 1, MAR-1405) |
| v0.8 | 2026-11-25 | Nachführung nach Architecture Review Runde 2 (MAR-1409, `architecture-review` Rev. `bb6c02a2`, `pass`; Auftrag MAR-1412). **Design v0.4.6** (`5f68ce7`, MAR-1410/MAR-1411): MSG-015 und MSG-016 bei Ursache `not_authenticated` mit dem Schritt zur Anmeldung statt „Try again.“ (2.9, 2.10 Zustandsabbildung und Prüfhinweise, 6 AC-REQ-004-03, 7.3, 8.1 mit Wortlaut); H-08 nur als Quelle in 2.16 und 7.3 vermerkt (Spezifikation hatte das schon so). Design-Bezug in Metadaten, Briefing, 1, 2.16, 7.3, 9 auf `5f68ce7`; Verweise auf Baseline v0.7 und ADRs v0.5 (beide nur Metadaten). **FIND-036:** Beim erstmaligen Anlegen entsteht `plans/` erst nach `area.json`; `.ramifold/.gitignore` exklusiv und atomar über Temp-Datei und `link` (2.1 Schritt 7, 2.14 Tabelle und Reihenfolge); Testvariante mit Abbruch nach jedem Teilschritt und Gegenprobe (2.1, 6). Schritt 5 und Baseline Abschnitt 9 unverändert. Briefing „Was sich geändert hat“ um zwei Sätze ergänzt. Keine neuen Einheiten, Endpunkte oder Diagrammänderungen. | FIND-036 (Architecture Review Runde 2, MAR-1409) |
| v0.9 | 2026-11-25 | Owner-Entscheidung b vom 2026-11-25 (Auftrag MAR-1414, nach Review-Runde 3 `pass`, MAR-1413): **Vorschläge und Zusammenfassungen zweigen die Chat-Sitzung des Knotens ab** (`--resume <sessionId> --fork-session`), wenn Fähigkeit, Sitzungseintrag, gleicher Fingerabdruck und Chat-Marke passen; sonst und nach `session_unknown` genau einmal automatisch neue einmalige Sitzung wie bis v0.8, ohne MSG-008 und ohne Protokoll. Die neue Sitzungs-ID wird nicht gespeichert; `sessions.json`, Chat-Datei und Chat-Fortsetzung unverändert (REQ-029, REQ-037, REQ-041). Geändert: Metadaten; Briefing (Kurzfassung, „So haben wir dich verstanden“ neue Zeile und REQ-036-Zeile, kritische Annahme 2 neu gefasst, Restrisiko in „Weitere Annahmen“, zwei Zeilen in „Entscheidungen der Agenten“, „Was sich geändert hat“, Lesetipps); 2.6 (Argumente `--resume`/`--fork-session`, Sitzungsangabe `new`/`resume`/`fork`, Gleichheit aller übrigen Startoptionen, Prüfung der `sessionId`, `AgentPort.kind` und `capabilities.canForkSession`, `fake-claude` kann abzweigen, Szenario `session_unknown_then_usage_limit`, Prüfhinweise); 2.7 (Chat-Marke beim Speichern des Sitzungseintrags); 2.8 (Tabelle der Sitzungsplanung, Bedingungen der Abzweigung, Chat-Marke, Ablauf mit Rückfall, Wirkung auf den Chat, Kosten, neue Sequenz); 2.9, 2.10 (Sitzung, Auftrag nur über `stdin`, Sequenzen F-09/F-10 beschriftet); 3.2 (`sessions.json`: Format unverändert, nur Chat-Läufe, ungültige `sessionId`); 3.3 (`ChatRunMark`); 4.3 (`planSession`, `AgentPort`, `ClaudeCodeAdapter`, `buildClaudeArgs`, `AiRequestCoordinator`, `LocalStateFiles`; neu `ChatRunMarks`); 4.6 (T-10, T-11); 6 (F-FORK-01 bis F-FORK-08, Unit-Tests, manuelle Stichprobe); 7.1; 9 (TS-A-02, TS-R-01, neu TS-R-10 bis TS-R-12); 10. Keine Änderung an Requirements, Design, Stack, Dateiformaten der Projektablage, Chat-Verlauf oder Oberfläche. | keine (Owner-Entscheidung, keine Review-Findings) |
| v0.10 | 2026-11-25 | Korrekturrunde 5 nach Architecture Review Runde 4 (MAR-1415, `architecture-review` Rev. `2c545e5f`, `changes_requested`; Auftrag MAR-1416) mit **Owner-Entscheidung a vom 2026-11-25 zu TS-R-12**. **FIND-038 / TS-R-12:** Sitzungseintrag in `sessions.json` mit neuem Feld `knownThroughMessageId` (ID der Antwort des letzten Chat-Laufs, bei jedem Speichern gesetzt); Chat-Fortsetzung (`--resume`) und Abzweigung (`--fork-session`) nur, wenn es gleich der letzten maßgeblichen Nachricht des Chats vor der Anfrage ist; sonst neue Sitzung mit ganzem Verlauf ohne MSG-008, begründet gegen REQ-029; Einträge ohne Feld gelten als nicht passend, ohne Datenumbau und Formatversion (2.8, 3.2). Die Chat-Marke im Speicher (`ChatRunMarks`, Klasse `ChatRunMark`) entfällt; der Name wird nicht wiederverwendet. Neue Einheit `selectHistoryMessages` (eine Quelle für Verlauf und Prüfung). Abzweigung schreibt weiterhin weder Eintrag noch Feld noch Chat-Datei. **H-11:** Regel „maßgebliche Nachricht“ (ohne `not_sent`-Fragen und abgeleitete Einträge) mit Beispielen; F-FORK-07 neu gefasst, F-FORK-09 neu; Tabelle der Sitzungsplanung: neue Zeile „Sitzung kennt den Chat nicht“, „frühere maßgebliche Nachrichten“. **FIND-039:** Ende-Tabelle 2.7 (Abbruch speichert den Eintrag, falls Sitzungs-ID bekannt) und neue Regel für den Sitzungseintrag mit Unit-Test je Tabellenzeile. **H-10:** Lesen von Chat und Eintrag in Schritt 7 von 2.6 bei belegtem Platz; Eintrag vor dem Freigeben des Platzes geschrieben (2.6, 2.8, Sequenzen F-07 und Abzweigung). **FIND-037:** Rückfall ohne Hardlinks für `.ramifold/.gitignore`, Vervollständigen einer gekürzten Datei solange `area.json` fehlt (2.1, 2.14), TS-R-13. **H-09:** Abschnitt 10 („Darstellung“, „Review-Findings“). Tests: F-RES-01 bis F-RES-05 (Neustart ohne Änderung, Laptop/Desktop, `git checkout`, Eintrag ohne Feld, „Send again“). Geändert: Metadaten; Briefing (Kurzfassung, „So haben wir dich verstanden“ neue Zeile, kritische Annahme 2, „Weitere Annahmen“ Restgrenze, „Entscheidungen der Agenten“ eine Zeile ersetzt und drei neu, „Was sich geändert hat“, Lesetipps; TS-R-12 nicht mehr offen); 1; 2.1; 2.6; 2.7; 2.8; 2.9, 2.10 (Komponenten); 2.14; 3.2 (Format und ER-Diagramm); 3.3 (Klassendiagramm ohne `ChatRunMark`); 4.3; 4.6 (T-08, T-10, T-11); 6; 7.1; 9 (TS-A-02, neu TS-A-13, TS-R-12 geschlossen, neu TS-R-13); 10. Keine Änderung an Requirements, Design, Stack, Chat-Format, Plandaten oder Oberfläche; einzige Formatänderung ist das Feld in der nie versionierten `.ramifold/local/sessions.json` (Owner-Entscheidung a). | FIND-037 (Runde 3, MAR-1413), FIND-038, FIND-039, H-09 bis H-12 (Runde 4, MAR-1415) |
| v0.11 | 2026-11-26 | Klarstellungs-Nachtrag nach der Freigabe (Auftrag MAR-1436, Anlass Code Review Runde 1 von PR #165, Issue #71, Gate-Report MAR-1434), **ohne erneute Freigabe**: beide Punkte füllen Lücken innerhalb freigegebener Festlegungen (Fehlerkörper ohne Text nach 2.0; Schlüsselregel von `messages`), ändern keine Komponentengrenze, keine Schnittstelle für die Oberfläche und kein sichtbares Verhalten. **N-01 (CR-165-04):** unbekannte `/api`-Route → `404 route_not_found` ohne `details` über `setNotFoundHandler` in `createHttpApp`, nach `requestGuard`; neuer Code `route_not_found` in `codes.ts` (Hotspot-Regel „nur mit Spezifikationsänderung“ hiermit erfüllt); Oberfläche wie `internal_error`. Umsetzung im GitHub-Issue zu T-02 (nächste Änderung an `src/server/http/`); in PR #165 nur, falls dieser ohnehin eine weitere Korrekturrunde braucht. **N-02 (CR-165-07):** Schlüssel `Komponente.element` für Texte gemeinsamer Komponenten in mehreren Screens zulässig (z. B. `AppHeader.*` in UI-001 und UI-003), damit derselbe Wortlaut nicht je Screen doppelt steht; die vorhandenen Schlüssel `AppHeader.*` in PR #165 bleiben. Geändert: Metadaten, 2.0 (Tabelle Fehlerkörper, Absatz „Unbekannte `/api`-Route“), 4.3 (`createHttpApp`), 4.4 (`messages.ts`), 10. Baseline v0.9 und ADRs v0.7 unverändert. | CR-165-04, CR-165-07 (Code Review PR #165) |
| v0.12 | 2026-11-26 | Klarstellungs-Nachtrag nach der Freigabe (MAR-1455, Anlass Delta-Review MAR-1446 Empfehlung H2, Issues #108 und #161), **ohne erneute Freigabe**: setzt die Owner-Entscheidung auf MAR-1418 um (Leistungsmessungen aktuell nicht relevant, Grenzwerte prüft der Owner am Ende lokal und manuell); ändert keine Komponentengrenze, keine Schnittstelle, kein sichtbares Verhalten und keinen Grenzwert. **N-03:** `test/perf` ist nicht Teil des CI-Gates; Trennung über `testDir` bzw. `include` der Testkonfigurationen und eigene `playwright.perf.config.ts` für `test:perf`; Zeitgrenzen aus REQ-053/-054 nur in `test/perf` (4.1, 4.7, 5). Die CI-Liste der Baseline Abschnitt 11 enthielt `test/perf` schon bisher nicht. **N-04:** Zeitmessung zu REQ-054 von „Integration mit Szenario `timestamps`“ nach `test/perf/ai-feedback.spec.ts` (Playwright, passend zu #108); die Integration im Gate prüft dieselben Wege ohne Zeitgrenzen (5). Geändert: Metadaten, 4.1 (Absatz „Testordner und CI-Gate“), 4.7 (Skript `test:perf`), 5 (REQ-053, REQ-054), 10. Baseline v0.9 und ADRs v0.7 unverändert. | keine (Owner-Entscheidung MAR-1418; Empfehlung H2 aus MAR-1446) |
| v0.13 | 2026-11-26 | Klarstellungs-Nachtrag nach der Freigabe (MAR-1459, Anlass Code Review Runde 1 von PR #167, Issue #155, MAR-1449/MAR-1450), **ohne erneute Freigabe**: N-05 löst einen Widerspruch innerhalb der Spezifikation zugunsten der spezielleren, freigegebenen Festlegung in 2.1 und des Schwellwerts von REQ-063 auf; N-06 setzt REQ-052 für symbolische Links um und nutzt nur vorhandene Texte, Zustände und Codes (TERM-010, UI-011 „Damaged data“, `save_failed`/`file_system_error`, read-only). Keine Komponentengrenze, keine Schnittstelle und kein Dateiformat geändert. **N-05:** Beim Startabbruch ist die eine Fehlerzeile auf `stderr` der TERM-Text aus 2.1; `startup_failed` entsteht nur als Eintrag in `errors.log` über die neue Methode `ErrorReporter.recordStartupFailure(cause)`; `report()` nimmt `startup_failed` nicht an. Bisher verlangte 2.14 wörtlich zusätzlich eine `[ramifold]`-Zeile (zwei Zeilen, gegen REQ-063 und `test/integration/start.test.ts`). **N-06:** Ramifold folgt innerhalb von `.ramifold/` keinem symbolischen Link: Link-Prüfung in Startschritt 5 (TERM-010), Regel 0 der Lesbarkeitsprüfung (`damaged`), `APPEND_NO_FOLLOW` für Chat und `errors.log`, `lstat` vor Schreiben in `local/`; neue Einheit `symlinkGuard`; neues Restrisiko TS-R-14 (gewöhnliche Dateien in `local/` über `git add -f`, relevant vor ADR-004). Geändert: Metadaten, 2.1 (Startprüfungen, Schritt 5, Prüfhinweise), 2.3 (Regel 0), 2.14 (Atomares Schreiben, Fehler melden, neuer Absatz „Keine symbolischen Links im Bereich“, Prüfhinweise), 4.3 (`TerminalOutput`, `InstanceGuard`, `ChatFile`, `loadPlanFromDisk`, neu `symlinkGuard`, `AreaInitializer`, `ErrorLog`, `ErrorReporter`), 5 (REQ-063), 9 (TS-R-14), 10. Baseline v0.9 und ADRs v0.7 unverändert (die Baseline legt den Grundsatz „schreibt nur in `.ramifold/`“ fest; die Bedrohung „präpariertes Repo“ nimmt das nächste Baseline-Delta in die Bedrohungstabelle auf). | keine Findings; Hinweis des Code Reviews zu PR #167 (MAR-1449/MAR-1450) |
| v0.14 | 2026-11-26 | Klarstellungs-Nachtrag nach der Freigabe (MAR-1484, Anlass Code Review Runde 1 von PR #174, Issue #96, MAR-1481/MAR-1482), **ohne erneute Freigabe**: 2.6 Schritt 7 und 4.3 legten fest, dass der Koordinator die Temp-Dateien vor Start und `202` schreibt und `LocalStateFiles` sie anlegt, ließen aber offen, wie der Claude-spezifische Inhalt anbieterneutral dorthin kommt. N-07 schließt diese Lücke mit einer Methode an der internen Schnittstelle `AgentPort` innerhalb der Komponente `agent-gateway`; keine Komponentengrenze, kein Endpunkt, kein Dateiformat, kein Text, Zustand oder Code geändert (der Fehlerweg nutzt `500 save_failed` und MSG-002 nach 2.0). **N-07 (CR-174-01, CR-174-05):** Dateien eines Laufs: `AgentPort.runFiles(policy, spec)` (rein) liefert `AgentRunFile {name, content}`; `AiRequestCoordinator` schreibt sie über `AreaStore.writeRunFiles` → `LocalStateFiles.writeRunFiles` (Namens- und ULID-Prüfung, `lstat` nach N-06, `writeFileAtomic`) vor `start` und `202` und löscht sie mit `deleteRunFiles`; der Adapter schreibt nichts. Fehlerweg beim Schreiben: kein Prozessstart, Platz frei, `500 save_failed {cause}`, Eintrag `save_failed`; neues Restrisiko TS-R-15 (abgeleiteter Eintrag nach angehängter Chat-Frage). **N-08 (CR-174-02):** Vertrag von `AgentPort`: Werfen nur bei Vertragsverletzung (`requestId`, `sessionId`, `fork` ohne Fähigkeit), synchron vor jeder Nebenwirkung → Koordinator `500 internal_error`; `done` wird nie verworfen, unerwartete Fehler → `failed` `unknown`; `failed` trägt `exitCode` und `signal` für `detail` von `ai_request_failed`. **N-09:** Inaktivitätsgrenze, Beenden und Ursache liegen in `ClaudeCodeAdapter` (nur er sieht jede Ausgabezeile, Muster sind Claude-spezifisch); 4.3 `AgentGateway` an 2.6 angeglichen, Sequenz F-06 berichtigt (bisher `start(argv, cwd, stdin)` vom Gateway und Zuordnung im Gateway). TERM-004/-005 auf `stderr`, ohne `[ramifold]`-Zeile und Protokolleintrag. Umsetzung: `AgentPort`, `AgentGateway`, `ClaudeCodeAdapter`, `buildClaudeArgs`, Kompositionswurzel in Issue #96 (PR #174); `LocalStateFiles.writeRunFiles`/`deleteRunFiles`, `AreaStore` und Schritt 7 des Koordinators in Issue #105. Geändert: Metadaten, 2.1 (Schritt 8), 2.6 (Komponenten, Schritt 7, neue Absätze „Dateien eines Laufs“ und „Vertrag von `AgentPort`“, Ende jeder Anfrage, Inaktivitätsgrenze, Sequenz, Prüfhinweise), 2.14 (Tabelle N-06), 3.2 (`tmp/`), 4.3 (`AiRequestCoordinator`, `AgentPort`, `AgentGateway`, `ClaudeCodeAdapter`, `buildClaudeArgs`, `AreaStore`, `LocalStateFiles`), 4.6 (T-07, T-10), 9 (TS-R-15), 10. Baseline v0.9 und ADRs v0.7 unverändert (Baseline Abschnitt 2: `agent-gateway` übersetzt die `ToolPolicy` in Startoptionen; ADR-003: `AgentPort` anbieterneutral, beides bleibt). | CR-174-01, CR-174-02, CR-174-05 (Code Review PR #174, MAR-1482); Hinweise zu Inaktivitätsgrenze und TERM-Kanal |
| v0.15 | 2026-11-27 | Klarstellungs-Nachtrag nach der Freigabe (MAR-1495, Anlass Rückfrage des Developers zu Issue #74 und #75, MAR-1493/MAR-1494), **ohne erneute Freigabe**: benennt Einheiten innerhalb freigegebener Komponenten, die 4.3 offen ließ, und legt die Aufteilung zwischen T-02 und T-04 fest; kein Endpunkt, kein Dateiformat, kein Text, Zustand oder Code neu, keine Komponentengrenze geändert. **N-10:** `PlanRegistry.getLoaded(planId)` ist der einzige Zugriff auf ein Vorhaben, wirft `PlanNotFoundError` (`404 plan_not_found`) bzw. `PlanUnreadableError` (`409 plan_unreadable` `{title, cause, location}`) und lädt einen seit dem letzten Auflisten neuen Ordner mit derselben Ladeoperation nach (Zustandsdiagramm 2.3: „beim Auflisten oder Öffnen“, dort zugleich „Regel 0 bis 4“ nachgezogen). Ein beim Laden lesbares Vorhaben wird bis zum Beenden nicht unlesbar (Änderung von außen → read-only); UI-011 beim Öffnen entsteht nur beim Nachladen, die Oberfläche zeigt es über UI-001 (Navigation nach `/` mit Navigationszustand, Fokus nach „Close“ auf „Details“ nach UI-011). `DomainError` in `src/server/domain-error.ts` (ohne Status; Status nur in `toHttpError` aus `code` nach 2.0), Fehlerklassen je Ordner in `<ordner>-errors.ts`, hier `src/server/plan/plan-errors.ts`. Zuordnung: T-02 ohne `GET /api/plans/:planId` und ohne `openPlan`, mit `getLoaded`, Fehlerklassen, Abbildung, `ModalDialog` (Grundform) und `UnreadableProjectDialog` über „Details“; T-04 mit dem Endpunkt in allen Zweigen, `openPlan`, Route und Weg zu UI-011; Nachweise von AC-REQ-072-01, -03, -04 aufgeteilt (2.3). Geändert: Metadaten, 2.3 (neue Absätze „Zugriff auf ein geladenes Vorhaben und Fehler“ und „Zuordnung zu Aufgaben“, Zustandsdiagramm), 4.2 (Fehler), 4.3 (`toHttpError`, `PlanRegistry`, neu `PlanNotFoundError`/`PlanUnreadableError`, neu `DomainError`, `UnreadableProjectDialog`), 4.6 (T-02, T-04, T-05), 10. Baseline v0.9 und ADRs v0.7 unverändert. | keine Findings; Rückfrage MAR-1494 (Issue #74/#75) |
| v0.16 | 2026-11-27 | Klarstellungs-Nachtrag nach der Freigabe (MAR-1515, Anlass Code Review Runde 1 von PR #178, Issue #72, MAR-1512/MAR-1513, Finding CR-178-03), **ohne erneute Freigabe**: beseitigt eine mehrdeutige Zelle zugunsten der freigegebenen Regel im Einleitungssatz der Startprüfungen (jeder Abbruch: ein Eintrag im Fehlerprotokoll, sofern `.ramifold/local/` existiert und beschreibbar ist; Ausnahme Schritt 4a), des Schwellwerts von REQ-063 und der Ursache `folder_not_writable` in 2.14; kein neues Verhalten, keine Komponentengrenze, keine Schnittstelle, kein Text, Zustand oder Code geändert. **N-11:** Spalte „Fehlerprotokoll“ von 2.1 Schritt 7 hieß „wie Schritt 4 bzw. nein“ und ließ sich für TERM-002 als „kein Eintrag“ lesen. Jetzt je Abbruch: TERM-003 aus dem einmal wiederholten Schritt 4 kein Eintrag (wie 4a, REQ-063, REQ-070); TERM-009 ein Eintrag (wie 4b); TERM-002 „… is not writable“ ein Eintrag `startup_failed` mit `cause: "folder_not_writable"`, sofern `.ramifold/local/` existiert und beschreibbar ist (scheitert gerade dessen Anlegen, entsteht kein Eintrag). Die Umsetzung in PR #178 (`InstanceGuard`, DER-16-07) folgt dem schon; keine Änderung am PR. Geändert: Metadaten, 2.1 (Tabelle Startprüfungen, Schritt 7), 10; zugleich steht die Zeile v0.15 dieses Protokolls wieder in der Tabelle (eine Leerzeile hatte sie abgetrennt). Baseline v0.9 und ADRs v0.7 unverändert. | CR-178-03 (Code Review PR #178, MAR-1513; Low, nicht blockierend) |
| v0.17 | 2026-11-27 | Klarstellungs-Nachtrag nach der Freigabe (MAR-1534, Anlass Gate-Report MAR-1527 zu PR #180, Issue #173, mit Code Review MAR-1528 und Task-QA MAR-1530), **ohne erneute Freigabe**: beide Punkte betreffen präparierte oder falsch berechtigte Bereiche, brechen vorher wie nachher mit Exit-Code 1 und ohne Schreibwirkung ab und nutzen nur vorhandene Texte, Zustände und Codes; Reihenfolge der Startprüfungen (Baseline Abschnitt 9), Komponentengrenzen und Schnittstellen unverändert. **N-12 (QA-O-01):** Schritt 4 las die Sperre über einen Link: zeigt `.ramifold/local` auf `local/` eines anderen Projekts mit laufender Instanz, kam TERM-003 mit fremdem Ordner und fremder Adresse statt TERM-010. Das widerspricht der Regel von N-06 („Ramifold folgt innerhalb von `.ramifold/` keinem symbolischen Link, weder beim Lesen noch beim Schreiben“), die Schritt 4 nur nicht ausdrücklich nannte. Jetzt prüft `AreaStore.readInstanceLock` vorher mit `findSymlink(root, "local/instance.lock")`; bei einem Link liest Schritt 4 nichts und fragt weder Prozess noch Port, Schritt 5 meldet TERM-010 mit dem Pfad des Links. Die freigegebene Reihenfolge 4 vor 5 (Baseline Abschnitt 9) bleibt; ein Vorziehen der Link-Prüfung ist nicht nötig, weil Schritt 4 über einen Link nichts mehr liest. **N-13 (CR-180-01):** Ein Dateisystemfehler beim Prüfen des Bereichs in Schritt 5 (`lstat`, `readdir`, Existenzprüfung; außer `ENOENT`/`ENOTDIR`) führte zu TERM-010 mit dem Pfad von `area.json` und dem falschen Rat, die Datei mit Git wiederherzustellen. Ramifold hat dann keine Beschädigung gefunden, sondern kann seinen Bereich nicht prüfen; dafür gibt Schritt 7 bei jedem Fehler mit `errno`-Code schon TERM-002 „`<Projektordner>/.ramifold` is not writable.“ mit `folder_not_writable` aus, und dieselbe Meldung gilt jetzt in Schritt 5. `area.json` vorhanden, aber nicht lesbar, bleibt beschädigt (TERM-010, Baseline Abschnitt 9); Ausnahmen ohne `errno`-Code bleiben TERM-013. Umsetzung: `AreaStore.readInstanceLock`, `AreaInitializer.checkArea`, `InstanceGuard` (Schritt 5) mit Tests nach den Prüfhinweisen in 2.1; eigenes kleines GitHub-Issue zu T-03 (PR #180 ist gemergt). Geändert: Metadaten, 2.1 (Tabelle Startprüfungen, Schritt 4 und 5, Prüfhinweise), 2.14 (Tabelle „Keine symbolischen Links im Bereich“), 4.3 (`InstanceGuard`, `AreaStore`, `AreaInitializer`), 10. Baseline v0.9 und ADRs v0.7 unverändert. | QA-O-01 (Task-QA MAR-1530), CR-180-01 (Code Review PR #180, MAR-1528); beide nicht blockierend |
| v0.18 | 2026-11-27 | Klarstellungs-Nachtrag nach der Freigabe (MAR-1546, Anlass Story-Abnahme #16, MAR-1535, Low-Beobachtungen OBS-4 bis OBS-6 der QA Lead, kein Kriterium verletzt), **ohne erneute Freigabe**: nur vorhandene Texte, Zustände und Codes; Reihenfolge der Startprüfungen (Baseline Abschnitt 9), Komponentengrenzen und Schnittstellen unverändert. **N-14 (OBS-4):** Der Einleitungssatz der Startprüfungen („keine Datei außer dem Fehlerprotokoll-Eintrag“) widersprach scheinbar Schritt 7, der Teile des Bereichs anlegt: Bei schreibgeschütztem `.ramifold/` mit beschreibbarem `local/` legt Schritt 7 `local/tmp/` und `local/.gitignore` an, bevor das Anlegen von `plans/` scheitert. Festgelegt: Schritt 7 ist nicht transaktional; bei einem Abbruch bleiben die in diesem Start schon angelegten Teile stehen. Begründung: Es sind nur Teile, die Schritt 7 bei jedem Start ohnehin anlegt, nie versioniert und ohne Plandaten; die Reihenfolge nach FIND-036 schließt einen als beschädigt gewerteten Zustand aus; ein Rückbau brächte eigene Fehlerwege für einen konstruierten Halbzustand. Die Regel „keine Datei“ gilt für die prüfenden Schritte 2 bis 6; AC-REQ-002-02 bricht in Schritt 3 ab. Verhalten unverändert. **N-15 (OBS-5):** `start.sh` meldet fehlendes oder zu altes Node.js und fehlendes Git mit eigenem Wortlaut (`start.sh: …`, eine Zeile auf `stderr`, Exit-Code 1). Festgelegt: Das ist die Vorprüfung des Abnahme-Skripts, kein Design-Text; die TERM-Texte gehören zum Befehl `ramifold`, `start.sh` ist nicht im Paket. TERM-006 bleibt im Starter (`starter.test.ts`, DER-16-01). Verhalten unverändert. **N-16 (OBS-6):** Ein Pfad unter einer Datei (`notizen.txt/plan`) ließ `stat` mit `ENOTDIR` scheitern; Schritt 3 kannte nur `ENOENT`, daher kam TERM-013 `(ENOTDIR)`. Ein solcher Ordner existiert nicht; AC-REQ-002-01 verlangt dafür „does not exist“. Jetzt: `ENOENT` oder `ENOTDIR` → TERM-002 „does not exist“, Ursache `folder_missing` wie bisher für `ENOENT` (kein `errors.log`, weil es keinen Bereich gibt). Andere Fehler aus `stat` bleiben TERM-013. **Kleine Verhaltensänderung**, Umsetzung in `inspectProjectFolder` mit Tests nach den Prüfhinweisen in 2.1; eigenes kleines GitHub-Issue zu T-03 (Startprüfungen; Schritt 3 ist bereits auf `main`). Geändert: Metadaten, 2.1 (Einleitungssatz der Startprüfungen, Schritt 3 und 7, Prüfhinweise), 4.3 (`AreaStore`, `start.sh`), 6 (Start aus frischem Klon), 10. Baseline v0.9 und ADRs v0.7 unverändert. | OBS-4, OBS-5, OBS-6 (Story-Abnahme #16, MAR-1535); alle Low, nicht blockierend |
| v0.19 | 2026-11-30 | Klarstellungs-Nachtrag nach der Freigabe (MAR-1597, Anlass Code Review Runde 1 von PR #193, Issue #81, MAR-1594), **ohne erneute Freigabe**. Der Nachtrag setzt die Festlegung „fraktionaler Index“ in 3.1 in der Schemaprüfung vollständig um und wendet REQ-072 an: Von Hand beschädigte Daten machen ein Vorhaben nicht lesbar, und Ramifold repariert sie nicht. Es gibt nur vorhandene Ursachen, Texte und Zustände (`damaged`, UI-011 „Damaged data“). Komponentengrenzen, Schnittstellen und Dateiformat sind unverändert. **N-17:** `fileSchemas` prüfte `position` nur auf den Zeichensatz `0-9A-Za-z`. Schlüssel wie `a`, `0`, `b0`, `a00` oder `a10` bestanden die Prüfung, aber `generateKeyBetween` wirft bei ihnen „invalid order key“. War ein solcher Schlüssel der des letzten Kindes, scheiterte „Add child“ unter diesem Elternknoten dauerhaft mit `500 internal_error`. Ebenso hätten Verschieben und das Übernehmen von Vorschlägen an dieser Stelle dauerhaft scheitern können. Festgelegt ist jetzt: Ein Schlüssel ist gültig, wenn er aus `0-9A-Za-z` besteht und `generateKeyBetween(position, null)` nicht wirft. Ein ungültiger Schlüssel verletzt das Schema, das Vorhaben ist dann nach 2.3 Regel 3 `damaged`, `location` ist die Knotendatei. Umgesetzt wird das als `positionKeySchema` in `fileSchemas`. Gegen ein automatisches Neuvergeben der Schlüssel beim Laden oder Schreiben sprechen drei Gründe: Es wäre eine stille Reparatur, die REQ-072 ausschließt. Es würde Dateien von Geschwistern schreiben, die der Planer nicht geändert hat. Und es bräuchte eigene Fehlerwege. Außerdem erzeugt der Seed Standardschlüssel bisher als `a<Index>`, das ist ab dem elften Knoten ungültig oder falsch sortiert. Er bekommt jetzt Schlüssel aus `positionKeys`. Das betrifft die noch ausstehenden Szenarien `default` und `two-hundred`; die vorhandenen Szenarien haben weniger als elf Knoten je Vorhaben. Ebenfalls berichtigt sind vier Verweise auf das Format der Plandaten: 2.3 Regel 3, 2.4 „Umbenennen“, 2.5 „Speichern“ und 2.7 „Chat-Datei“ zeigen jetzt auf Abschnitt 3.1 statt 3.2. **Kleine Verhaltensänderung:** Ein Vorhaben mit ungültigem Schlüssel ist jetzt nach dem Laden „Not readable“, statt später bei „Add child“ mit `500` zu scheitern. Die Umsetzung umfasst `positionKeySchema`, den Seed und die Tests nach den Prüfhinweisen in 2.3 und 2.4, in einem eigenen kleinen GitHub-Issue zu T-02 nach dem Merge von #81 (`positionKeys` entsteht dort). PR #193 bleibt unverändert. Geändert: Metadaten, 2.3 (Regel 3, Prüfhinweise), 2.4 („Umbenennen“, neu „Gültige Schlüssel“, Prüfhinweise), 2.5 und 2.7 (Verweis), 3.1 (`position`), 4.3 (`positionKeys`, `fileSchemas`, `seedScenarios`), 10. Baseline v0.9 und ADRs v0.7 unverändert. | keine Findings; Hinweis aus dem Code Review von PR #193 (MAR-1594), nicht blockierend |
| v0.20 | 2026-12-01 | Klarstellungs-Nachtrag nach der Freigabe (MAR-1698, Anlass Code Review und Task-QA von PR #208, Issue #105, MAR-1685, Gate-Report MAR-1691 PASS, Finding CR-208-02 und ein Hinweis zum Wortlaut), **ohne erneute Freigabe**. Beide Punkte füllen Lücken innerhalb freigegebener Festlegungen: geordnetes Beenden mit Ursache `instance_stopped` (2.1, REQ-028) und Felder des Fehlerprotokolls (2.14, REQ-063). Es gibt nur vorhandene Ursachen, Texte, Zustände und Codes (`instance_stopped`, abgeleiteter Eintrag (b) in 2.7, Zustand server-down über den Netzwerkfehler nach 2.0). Endpunkte, Komponentengrenzen, Schnittstellen zwischen Komponenten und Dateiformate sind unverändert. **N-18 (CR-208-02):** `stopForShutdown` erfasste nur einen gestarteten Lauf. Eine Anfrage in Schritt 4 bis 7 von 2.6 lief weiter und hätte nach dem Löschen der Sperrdatei noch einen Prozess von Claude Code starten können. Ein solcher Prozess hätte Ramifold überleben können. Neu: Zustand `stopping`, synchron gesetzt. Schritt 3 belegt danach keinen Platz mehr. Eine Prüfstelle unmittelbar vor `AgentGateway.run` verhindert jeden Prozessstart nach Beginn des Beendens. Dort gilt: Dateien des Laufs löschen, Platz frei, ein Eintrag `ai_request_failed` `instance_stopped` ohne `detail`, keine SSE-Ereignisse, keine Antwort. Die Verbindung endet beim Schließen des HTTP-Servers, und das Fenster wird server-down. `stopForShutdown` wartet auf einen laufenden Startversuch. Eine in Schritt 6 angehängte Chat-Frage bleibt mit dem abgeleiteten Eintrag (b) im Chat (REQ-028). Heute ist die Lücke nicht erreichbar, weil noch keine Route `start()` aufruft. Erreichbar wird sie mit der ersten Start-Route (Issue #109, danach #124 und #129). Umzusetzen ist das nur in `AiRequestCoordinator`. **N-19:** 2.6 nannte `detail` von `save_failed` als `errno=<code>`, 2.14 nur `errno`. Es gilt 2.14 und die Umsetzung in PR #208: der bloße `errno`-Code, z. B. `ENOSPC`. Die Umsetzung muss nicht geändert werden. **Ohne Änderung bestätigt:** Ein durch das Beenden gestoppter Lauf wird als `ai_request_failed` mit `cause: "instance_stopped"` protokolliert, wie in 2.6 „Ende jeder Anfrage“. 2.14 und Issue #109 sehen keine Ausnahme vor. 2.14 nennt den Fall jetzt ausdrücklich. Geändert: Metadaten, 2.1 („Beenden“), 2.6 (Schritt 3, „Dateien eines Laufs“ mit Prüfstelle als neuem Teilschritt 3, Fehlerweg beim Schreiben, neuer Absatz „Beenden während einer KI-Anfrage“, Sequenz F-06, Prüfhinweise), 2.7 (Tabelle „Ende des Laufs (Chat)“), 2.14 (Zeilen `ai_request_failed` und `save_failed`), 4.3 (`AiRequestCoordinator`), 7.1 (REQ-028), 10. Baseline v0.9 und ADRs v0.7 bleiben unverändert. | CR-208-02 (Code Review PR #208); Hinweis zum Wortlaut von `save_failed` (Review von PR #208) |
| v0.21 | 2026-12-01 | Klarstellungs-Nachtrag nach der Freigabe (MAR-1719, Anlass Code Review Runde 1 von PR #214, Issue #109, MAR-1717/MAR-1718, Finding CR-214-01; der Developer hatte den Punkt in der PR-Beschreibung selbst gemeldet), **ohne erneute Freigabe**. **N-20:** 2.14 Schritt 2 sagte, eine Chat-Datei ganz ohne `\n` mache das Vorhaben nach 2.3 Regel 3 unlesbar, und es werde nichts angehängt. Das stimmt nur für eine Datei ohne lesbare Kopfzeile. Eine Datei, die nur aus der gültigen Kopfzeile ohne `\n` besteht, ist nach 2.3 Regel 3 und 3.1 („eine gültige letzte Zeile ohne Zeilenumbruch gilt und erhält vor dem nächsten Anhängen ihr `\n`“) lesbar; so prüft es auch `validatePlanTree` (gemergt). Eine Datei ohne lesbare Kopfzeile ist schon beim Laden `damaged`. Damit war genau der Fall erreichbar, den die Quellen verschieden bewerteten. Es gilt die Leseregel: Die Kopfzeile ohne `\n` erhält vor dem Anhängen ihr `\n` wie jede gültige letzte Zeile (DER-42-04 Fall (2)), danach wird angehängt. Nicht parsebarer Inhalt ganz ohne `\n` ist nicht erwartet (beim Laden unlesbar, spätere Änderung von außen erkennt der Stempelvergleich). Tritt er trotzdem ein, wird nichts gekürzt und nichts angehängt; Ergebnis `500 save_failed` mit `file_system_error` ohne `detail`. Verworfen: (a) bei lesbarem Vorhaben nichts anhängen. Der Knoten könnte dann dauerhaft nicht chatten, jedes Senden endete mit MSG-002, „Try again“ hülfe nie, und das Fehlerprotokoll nennte einen Dateisystemfehler, den es nicht gibt. (c) Die Datei als `damaged` werten. Ein fehlender letzter Zeilenumbruch, den 3.1 bei längeren Chats ausdrücklich zulässt, machte dann das ganze Vorhaben unlesbar, und die gemergte Leseprüfung müsste sich ändern. Das Ergänzen des `\n` ist keine Reparatur im Sinne von REQ-072: Die Zeile ist gültig und bleibt unverändert, wie in Fall (2). Umgesetzt wird es in PR #214 (`ChatFile`, `chat-file.test.ts`). DER-42-04 in Story #42 und Issue #109 gleicht der Product Owner an. Geändert: Metadaten, 2.14 (Schritt 2, Prüfhinweise), 10. 2.3 und 3.1 unverändert. Baseline v0.9 und ADRs v0.7 unverändert. | CR-214-01 (Code Review PR #214) |
| v0.22 | 2026-12-01 | Klarstellungs-Nachtrag nach der Freigabe (MAR-1764, Anlass Code Review Runde 1 von PR #223, Issue #121, MAR-1752, nicht blockierender Hinweis zur Nachführung von 4.3 und 2.8; PR #223 ist gemergt, `cbf3d94`), **ohne erneute Freigabe**. **N-21:** Die Sequenz F-08 in 2.8 zeigte, dass `PlanService` für `GET …/context` selbst `buildContext` und `planSession` aufruft. Das widersprach der freigegebenen Regel in 2.15 und 4.3: `PlanService` enthält keine eigene Fachregel und delegiert an die Dienste in `src/server/plan/`. Issue #121 verlangt außerdem für die Anzeige dieselbe Funktion wie beim Chat-Lauf. Den Kontext des Chat-Laufs bildet `ChatService` in Schritt 7. PR #223 setzt beides um: `ChatService.nextContext` ist die einzige Stelle, die den Kontext der nächsten Chat-Nachricht bildet. Schritt 7 des Chat-Laufs nutzt sie mit den Einträgen ohne die gerade angehängte Frage. `GET …/context` nutzt sie über `PlanService.previewContext` → `ChatService.previewContext` mit allen Einträgen des gespeicherten Chats. `PlanService` delegiert nur. Neu in 2.8 ist der Absatz „Eine Stelle für Lauf und Anzeige“, mit der Abbildung von `sessionMode` und `includesHistory` aus der Entscheidung von `planSession`. Die Sequenz F-08 hat jetzt die Teilnehmer `ChatService` und `nextContext`. In der Sequenz F-07 ruft `AiRequestCoordinator` für Schritt 7 `ChatService` auf, und `ChatService` liest Chat und Sitzungseintrag und plant die Sitzung. So ist es im Code seit PR #214 (Issue #109); bisher zeigte die Sequenz das beim Koordinator. Neue Einheiten gibt es nicht; `nextContext` und `previewContext` sind Methoden der vorhandenen Einheit `ChatService`. Endpunkt, Antwort, Kontexttext, Sitzungsplanung, Zustände UI-008, Texte und Codes sind unverändert, ebenso die Methodenliste von `PlanService` in 2.15. Die Umsetzung muss nicht geändert werden. Geändert: Metadaten, 2.7 (Sequenz F-07), 2.8 (Komponenten, Absatz „Eine Stelle für Lauf und Anzeige“, Sequenz F-08), 4.3 (`ChatService`), 7.1 (REQ-031 bis REQ-036), 10. Baseline v0.9 und ADRs v0.7 unverändert. | kein Finding; Hinweis zur Nachführung von 4.3 und 2.8 (Code Review PR #223, MAR-1752) |
| v0.23 | 2026-12-01 | Klarstellungs-Nachtrag nach der Freigabe (MAR-1798, Anlass Rückfrage des Developers zu Issue #150, MAR-1794), **ohne erneute Freigabe**. Beide Punkte ordnen freigegebene Festlegungen (2.0, 2.14) Einheiten innerhalb der Komponente `ramifold-server` zu oder stellen eine freigegebene Regel klar; Endpunkte, Antworten, Terminalzeile, Protokolleintrag, Texte, Zustände, Codes, Komponentengrenzen und Dateiformate bleiben gleich. **N-22:** 2.14 legte Anlass, Felder und Zeile von `save_failed` fest, aber nicht, welche Einheit meldet. Im Code meldeten `ChatService`, `ConsentService` und `AiRequestCoordinator` selbst; Vorhaben anlegen, Knoten anlegen, ändern, verschieben und löschen und Ergebnis speichern meldeten nicht. Issue #150 verlangt die Meldung durch `WriteQueue`. Festlegung: Die Meldung hängt am Ziel des Schreibens (neue Tabelle „Wer `save_failed` meldet“ in 2.14). Jeden Schreibauftrag der `WriteQueue` (alle Dateien unter `plans/<planId>/`) meldet genau einmal `WriteQueue.write`; `local/consent.json` meldet `ConsentService`, die Dateien eines Laufs `AiRequestCoordinator`, beide wie bisher, weil sie nicht über die `WriteQueue` laufen. Die Antwort `500 save_failed` bildet der Besitzer des Auftrags, ohne selbst zu melden: `PlanRegistry` für Vorhaben, Knoten und Ergebnisse, auch beim Anlegen eines Vorhabens, weil `PlanService` nur delegiert; `ChatService` für Chats (seine eigene Meldung `save_failed` entfällt); `ExportService` für den Export. `TreeEditService` fängt keinen Schreibfehler mehr ab und ergänzt nur `createdCount`. `WriteQueue` erhält `ErrorReporter` im Konstruktor und `write(planId, stamp, subject, job)` mit dem Knoten der Aktion; `stamp` ist `null` nur beim Anlegen eines Vorhabens, das jetzt ein Schreibauftrag ist (bisher `run`). `writeCauseOf` zieht von `src/server/plan/plan-errors.ts` nach `codes`, weil `area` kein `plan` importiert; neu ist `TreeModel.nodeRefOf`. `PlanRegistry` und die Kompositionswurzel `ramifoldServer` (nur Verdrahtung, Hotspot 4.4) gehören damit zum Umfang von Issue #150. Verworfen: (a) `PlanRegistry` meldet: Chat und Export schreiben an ihr vorbei und bräuchten eigene Meldungen, es gäbe wieder mehrere Stellen. (b) Jede Methode der Fachdienste meldet: viele Stellen, eine vergessene bliebe stumm, wie bisher bei mehreren Endpunkten. (c) `toHttpError` bildet `errno`-Codes ab: Dort fehlen Vorhaben und Knoten, ein Lesefehler würde zu `save_failed`, und `http` kennt aus `plan` nur `plan-service`. Hinweis: Die Terminalzeile endet nach 2.14 und N-19 mit dem bloßen `errno`-Code (z. B. `ENOSPC`), nicht mit `errno=<code>`, wie DER-67-03 in Issue #150 schreibt; der Product Owner gleicht #150 an. **N-23:** 2.0 sagte, `IdempotencyCache` speichere „Status und Körper der Antwort“; Issue #150 verlangt, dass gescheiterte Anfragen nicht als Erfolg gehalten werden. Klarstellung: Gehalten wird genau die gesendete Antwort, auch eine Fehlerantwort. Eine Wiederholung mit derselben ID bekommt sie erneut, ohne die Aktion auszuführen und ohne weitere Meldung; ein neuer Versuch ist eine neue Anfrage mit neuer ID (`ApiClient` erzeugt sie bei jedem Absenden, auch bei „Retry“ nach MSG-002). Eine Anfrage ohne gesendete Antwort wird wie bisher nicht gehalten. Grund: Nach einem teilweise geschriebenen Auftrag (`createdCount`, halb gelöschter Teilbaum) führte ein zweites Ausführen unter derselben ID zu doppelten Knoten. Verworfen: Fehlerantworten nicht halten. `IdempotencyCache` und `registerIdempotency` arbeiten schon so; Issue #150 weist es mit einem Integrationstest nach. Geändert: Metadaten, 2.0 („Zuordnung der Schreibfehler“, „Idempotenz“), 2.12 („Serialisierung von Prüfung und Schreiben“), 2.14 (neue Absätze „Wer `save_failed` meldet“ und „Knoten der Meldung“, Prüfhinweise), 4.3 (`codes`, `PlanRegistry`, `TreeModel`, `ChatService`, `WriteQueue`, `ErrorReporter`), 5 (REQ-063), 10. Diagramme unverändert. Baseline v0.9 und ADRs v0.7 unverändert. | kein Finding; Rückfrage MAR-1798 (Issue #150) |
| v0.24 | 2026-12-02 | Klarstellungs-Nachtrag nach der Freigabe (MAR-1823, Anlass Code Review Runde 1 von PR #234, Issue #150, MAR-1809, Finding CR-234-02, und Rückfrage zu `internal_error` aus demselben Review, MAR-1808), **ohne erneute Freigabe**. Beide Punkte machen freigegebene Festlegungen (2.0, 2.14, KL-04) eindeutig oder ordnen sie einer Einheit innerhalb der Komponente `ramifold-server` zu; Endpunkte, Fehlercodes, Arten und Felder der Meldungen, Terminalzeile, Protokolleintrag, Texte, Zustände, Komponentengrenzen und Dateiformate bleiben gleich. **N-24:** 2.14 nannte als Schreibfehler einen „Fehler mit `errno`-Code (`code` beginnt mit `E`)“. Die Klammer war ungenau: Auch die eigenen Codes von Node.js beginnen mit `E` (`ERR_INVALID_ARG_VALUE`, `ERR_FS_FILE_TOO_LARGE`), sind aber keine `errno`-Codes. Im Code prüften `WriteQueue` und `PlanRegistry` `^E[A-Z0-9]{1,15}$`, `ChatService`, `ConsentService` und `AiRequestCoordinator` nur den Anfangsbuchstaben und `InstanceGuard` jede Zeichenkette; bei `ERR_…` antwortete der Chat `save_failed`, ohne dass `WriteQueue` meldete (CR-234-02). Festlegung: Ein `errno`-Code ist ein `code` nach `^E[A-Z0-9]{1,15}$`, erkannt nur mit `errnoCodeOf` in `codes` (neu, mit der Konstante `ERRNO_CODE`) an allen sieben Stellen (neuer Absatz in 2.0). Ein Fehler mit anderem Code ist ein unerwarteter Fehler (`500 internal_error`). Gründe: (1) Freigegeben ist der Begriff `errno`-Code (2.0, 2.14); die Klammer sollte ihn nur beschreiben. `ERR_…` entsteht aus falschen Argumenten oder Grenzen von Node.js und ist nach 2.0 ein unerwarteter Fehler. (2) `detail` von `save_failed` ist der `errno`-Code (N-19), und `ErrorReporter` lässt seit Issue #155 als `detail` nur `^E[A-Z0-9]{1,15}$` zu; mit der weiten Regel entstünde `save_failed` ohne `detail`. (3) MSG-002 nennte sonst bei einem Programmfehler „file system error“ statt des Kurztexts von `unknown`. Verworfen: (a) die weite Regel „beginnt mit `E`“, Gründe oben; (b) zusätzlich ein numerisches Feld `errno` verlangen: ändert für Dateifehler nichts, aber die Testdoppel (`errnoError` in `test/helpers/fault-fs.ts`) setzen nur `code`. **N-25:** 2.14 führt die Art `internal_error` für unerwartete Fehler, und MSG-002 verweist mit dem Kurztext von `unknown` auf Terminal und Fehlerprotokoll (KL-04). Festgelegt war die meldende Einheit nur für die Vertragsverletzung des Adapters (`AiRequestCoordinator`, 2.6) und das Speichern am Ende eines Chat-Laufs (`ChatService`). Jeden anderen unerwarteten Fehler einer Anfrage beantwortete `createHttpApp` mit `500 internal_error`, ohne Zeile und ohne Eintrag (so auf `main`, festgehalten in `save-failed.test.ts` von PR #234). Festlegung (neuer Absatz „Wer `internal_error` meldet“ in 2.14): Endet ein unerwarteter Fehler in der Antwort auf eine Anfrage, meldet ihn genau einmal der Fehlerbehandler von `createHttpApp`, bevor die Antwort gesendet wird. Die Einheiten darunter melden ihn nicht selbst; `AiRequestCoordinator` räumt nur auf und gibt den Fehler unverändert weiter. Am Ende eines Chat-Laufs meldet weiter `ChatService`, beim Start gilt TERM-013. Grund: Wie bei N-22 hängt die Meldung an einer Stelle, durch die jeder solche Fehler läuft; so bleibt kein Fehler stumm, und keiner wird doppelt gemeldet. Andere Fehlerantworten (`DomainError`, `save_failed`, `400`, `404 route_not_found`, `413`, `415`) melden wie bisher nichts, eine Wiederholung über `IdempotencyCache` ebenso (N-23). Verworfen: (a) Meldung in `toHttpError`: die Funktion bleibt eine reine Abbildung ohne Seiteneffekt; (b) jeder Dienst meldet selbst: viele Stellen, eine vergessene bliebe stumm wie heute; (c) schon gemeldete Fehler kennzeichnen, damit der Koordinator weiter selbst meldet: mehr Mechanik für dasselbe Ergebnis. Umsetzung: N-24 an den Stellen aus dem Umfang von Issue #150 (PR #234: `codes`, `WriteQueue`, `PlanRegistry`, `ChatService`, `ConsentService`, `AiRequestCoordinator`); N-25 sowie `InstanceGuard` und `ErrorReporter` aus N-24 in einer eigenen Aufgabe (Planung durch Product Owner und CEOrchestrator, Vorschlag unter Story #67). Geändert: Metadaten, 2.0 (neuer Absatz „`errno`-Code“), 2.1 (TERM-013), 2.6 („Fehlerweg beim Schreiben“, Vertragsverletzungen), 2.14 („Schreibfehler“, neuer Absatz „Wer `internal_error` meldet“, Prüfhinweise), 4.3 (`codes`, `InstanceGuard`, `createHttpApp`, `AiRequestCoordinator`, `ErrorReporter`), 5 (REQ-063), 10. Diagramme unverändert. Baseline v0.9 und ADRs v0.7 unverändert. | CR-234-02 (Code Review PR #234, MAR-1809); Rückfrage MAR-1823 |
| v0.25 | 2026-12-03 | **Delta zu Design v0.4.7** (Change Management, Gate MAR-1892, Delta-Verfahren, Runde 0 von 3; Auftrag MAR-1906; Grundlage Cross-Check MAR-1902, Dokument `cross-check` Revision `a0a86161-834b-4ef5-bd88-f9dbf9752607`; Design `design/MAR-1895` Commit `39ef24c`, Draft PR #244). **Erneute Freigabe nötig**: Die Fassung ändert sichtbares Verhalten und eine Prüfregel des Servers, deshalb ist sie kein Klarstellungs-Nachtrag. Endpunkte, Antwortformate, Fehlercodes, Dateiformate, Komponentengrenzen und Datenmodell bleiben unverändert; Baseline v0.9 und ADRs v0.7 bleiben unverändert, es gibt keine neue ADR. **2.5:** neue Absätze „Begriffe“ (Ergebnisbearbeitung besteht = Eintrag im `inputStore`, nicht „ungespeichert“; „ungespeichert“ nach den Bedingungen (a) bis (c) mit D-1; leer und unverändert; einzige Stelle `needsReplaceConfirmation`) und „Öffnungsregel“ (Eintrag → UI-004, sonst UI-003; Folge A-UX-03); Strg/Cmd+S ohne Wirkung in UI-004.disabled; Stand auf `main` zur Fenstersperre (#136); Zustandsabbildung UI-004.default (Fußleiste, Tab-Reihenfolge), .empty, .error, .disabled und neue Zeile zur Wahl beim Öffnen; Zeile „UI-003 während einer Zusammenfassung“ präzisiert und Sequenz F-05 angeglichen: Nach „Edit result“ mit `409 summary_running` bleibt UI-003 ohne Eintrag (bisher hieß es dort UI-004.disabled, das es seit Design v0.4.7 nur mit Eintrag gibt; der Code auf `main` sperrt „Edit result“ dann schon); Prüfhinweise. **2.10:** Serverregel nach **Option E** (eigene Sperre löst kein `409` mehr aus; `replaceConfirmed: true` nur nach „Summarize and replace“; der KI-Entwurf bleibt auf dem Server geschützt; Option A verworfen); neuer Absatz „Auslösen“ (`SummarizeAction` in UI-003 und UI-004, UI-009 vor UI-010, Direktstart, Rückfälle, Fehlerzuordnung mit MSG-004 und MSG-002 nach 2.0, Fokus); „Aus UI-004 kommt kein `409 other_window`“; neuer Absatz „UI-004 während der Anfrage“ (`windowStore.summaryRunningIn` ab `202`, Banner `running` mit „Stop“ nur bei eigener Anfrage, Strg/Cmd+S ohne Wirkung); „Ende“ geteilt in „Ende auf dem Server“ (unverändert) und „Ende im auslösenden Fenster“ (fensterweit über `ownSummaryEnd`; Knoten sichtbar → Eintrag wird KI-Entwurf; sonst Eintrag entfernen und Sperre freigeben; MSG-016 nur bei sichtbarem Knoten). Bis v0.24 ersetzte das auslösende Fenster seine Bearbeitung immer durch den Entwurf und öffnete UI-004, und die Behandlung lag in `WorkspaceScreen`; Zustandsabbildung UI-010.default (Regel `needsReplaceConfirmation`), neue Zeilen; Sequenz F-10 neu (Auslösen aus UI-003 oder UI-004, Direktstart, Option E, Ende fensterweit); Prüfhinweise. **2.11:** UI-009 vor der Entscheidung über UI-010. **2.16:** Quelle Design v0.4.7 (D-2); `Banner` Art `running` (Info-Farben, Symbol `ai-running`, `role="status"`, ohne neues Symbol, ohne neue Bedeutung, ohne neues Farbpaar); Verwendungen von `ai-running`, `summarize` und `stop` ergänzt; „Bewusst ohne Symbol“ angeglichen (AL-08); Zustandsabbildung UI-004.default, neue Zeile UI-004.disabled, UI-004.error; Prüfhinweise `banner.test.tsx` und E2E. **4.3:** neue Einheiten `SummarizeAction` (`src/web/screens/workspace/SummarizeAction.tsx`) und `ownSummaryEnd` (`src/web/app/own-summary-end.ts`); Verantwortungen von `App`, `windowStore` (eigene Anfragen aller Arten, `summaryRunningIn`, `summaryFailure`), `inputStore` (`needsReplaceConfirmation` statt `hasResultEdit`), `WorkspaceScreen`, `ResultSection`, `ResultEditor`, `ReplaceDraftDialog`, `Banner`, `SummaryService`. **4.4:** Schlüsselregel von `messages`: ein Text, ein Schlüssel; neu nur `UI-004.summaryRunning`. **4.6:** Einheiten von T-12 ergänzt; den Zuschnitt auf Issues macht der Product Owner. **6:** Tabelle F-SUM-01 bis F-SUM-14, Unit-Tests `needsReplaceConfirmation` und `windowStore`. **7:** Abdeckung REQ-041, REQ-073, FLOW-005, UI-004, UI-010, MSG-003, MSG-016, Laufanzeige-Banner, Design-Quelle v0.4.7. **8.5 (neu):** D-1, D-2 geschlossen, Hinweis MSG-004/MSG-002, Auslegung AL-08. **9:** TS-A-14 (kritisch), TS-A-15, TS-A-16, TS-R-16. Metadaten, Abschnitt 1 und Delta-Freigabe-Briefing; das Briefing der Erstfreigabe ist unverändert. *Codeabgleich mit `main` (`983ffdd`), Folgen für den Zuschnitt:* (1) `SummaryService` prüft schon nur den KI-Entwurf, das entspricht Option E; die Fenstersperre fehlt (#136), Regel 1 kommt mit ihr. (2) `ResultSection` (#132) öffnet UI-010 vor UI-009 und nutzt `inputStore.hasResultEdit`; beides ersetzt `SummarizeAction` mit `needsReplaceConfirmation`. (3) `WorkspaceScreen` (#131) führt eigene Anfragen und `summaryFailure` im Komponentenzustand, und `openAiDraft` ersetzt den Eintrag auch, wenn der Knoten nicht sichtbar ist; beides geht an `windowStore` und `ownSummaryEnd`. (4) Die Öffnungsregel setzt `WorkspaceScreen` schon um (#131). Mermaid-Prüfung: 21/21 Diagramme gültig (`validate-mermaid.mjs`). | Cross-Check MAR-1902 (D-1, D-2, Hinweis Fehlerspalte); Auftrag MAR-1906 |
| v0.25, überarbeitet | 2026-12-03 | **Korrektur für Architecture Review Runde 2** (Gate MAR-1892, Auftrag MAR-1915; Grundlage Review Runde 1 MAR-1912, Dokument `review` Revision `cab05912-c8a6-4b58-9895-019ceedf1c15`, `changes_requested`; Ausgangsstand Revision `ca14f807-7fbf-4d75-977e-74e1672f180f` an MAR-1906). Erneute Freigabe wie bei v0.25, im selben Gate. Keine neuen Endpunkte, Felder, Fehlercodes, Texte, Zustände des Designs oder Screens; Baseline v0.9, ADRs v0.7 und Design `39ef24c` unverändert. **FIND-041 (T1):** „Fenster zeigt den Knoten“ hat eine einzige Definition, `planViewStore.showsNode(planId, nodeId)` (2.10). `planViewStore` bekommt den Zustand „kein Vorhaben“ mit `close()`. `WorkspaceScreen` ruft `close()` beim Aushängen auf, in einem eigenen `useLayoutEffect` ohne Abhängigkeiten und nicht im Ladeeffekt, der beim Wechsel von `connected` erneut läuft. In der Vorhabenliste ist damit kein Knoten sichtbar. Bisher hätte dort der zuletzt gewählte Knoten als sichtbar gegolten (auf `main` setzt keine Methode `planId` zurück), mit gehaltener oder sogar neu geholter Sperre. Tabelle „Ende im auslösenden Fenster“ präzisiert: ohne Eintrag erst `POST …/result-lock`, dann `GET …/nodes/:nodeId`; `409 result_locked` ohne Eintrag (UI-003.permission bzw. Laufanzeige); Detail ohne KI-Entwurf → Sperre frei; zweite Prüfung von `showsNode` nach dem Laden; nicht sichtbar und ohne Eintrag → kein Aufruf an den Server. Neue Zustandszeile „UI-003.permission nach dem Ende“. Angeglichen an dieselbe Definition: 2.4 (neuer Punkt „Verlassen des Vorhabens“), 2.5 „Begriffe“, 2.7 (Zeile „Knoten gelöscht“), 2.10 (Komponenten, Zustandsabbildung, Prüfhinweise), 4.3 (`planViewStore`, `WorkspaceScreen`, `ownSummaryEnd`, `windowStore`), 4.6 T-12, 7.1 (REQ-071, REQ-073), 7.3 (MSG-016), 9 (TS-A-14, TS-A-15) und das Delta-Briefing („So haben wir dich verstanden“, kritische Annahme 1 um den Start aus UI-003 ergänzt, neue Entscheidung, „Was sich geändert hat“, Lesetipps). Prüffälle: F-SUM-09 geteilt in F-SUM-09a (Start aus UI-004: `DELETE`, aber kein `GET` und kein `POST` in der Vorhabenliste) und F-SUM-09b (Start aus UI-003 ohne Eintrag: kein `POST …/result-lock`); neu F-SUM-15 (Rückkehr ins Vorhaben vor dem Eingang); Unit-Tests `plan-view-store.test.ts` und `own-summary-end.test.ts` (neu). **FIND-042 (D7):** F-10 trennt `windowStore` von `ownSummaryEnd` und verweist für das Ende auf die neue Sequenz „Ende im auslösenden Fenster“ (`ai_request_finished`, `showsNode`, `GET /api/plans/{planId}/nodes/{nodeId}`, `POST …/result-lock` beim Start aus UI-003 mit `409 result_locked other_window` → UI-003.permission, `DELETE …/result-lock {discardAiDraftId: null}`, `alt` „Knoten sichtbar / nicht sichtbar“). Unter beiden Sequenzen steht ein Satz, was vereinfacht ist. **H-16:** Auslegung AL-09 in 8.5 mit nicht blockierendem Hinweis an den Designer; der Satz zum leeren Feld in 2.5 „Begriffe“, TS-A-16 und Briefing-Zeile 1 kollidiert nicht mehr mit den Bedingungen (a) und (b). **H-17:** Rundenangaben in „Status“ und „Architecture Review“ angeglichen; die veraltete Angabe „Runde 5 … ausstehend“ ist durch das Ergebnis von Runde 5 ersetzt. **H-18:** Vormerkung für das nächste Baseline-Delta in Abschnitt 10; Baseline unverändert. Mermaid-Prüfung: 22/22 Diagramme gültig (`validate-mermaid.mjs`). | FIND-041, FIND-042, H-16, H-17, H-18 (MAR-1912) |
| v0.26 | 2026-12-03 | Klarstellungs-Nachtrag (MAR-1939, Anlass Code Review Runde 1 von PR #250, Issue #236, MAR-1935/MAR-1936; Hinweis des QA Lead), **ohne erneute Freigabe**. Grundlage ist v0.25, überarbeitet (Revision `2cebbe56-3f8d-4ac1-b980-da7f7cf2bacb`, Gate MAR-1892 noch offen); N-26 und N-27 hängen nicht vom Delta v0.25 ab und gelten auch auf der Grundlage von v0.24. Beide Punkte wenden die freigegebene Regel „je unerwartetem Fehler im Betrieb genau eine Meldung `internal_error`“ (2.14, N-25, REQ-063, KL-04) auf Stellen nach der `202`-Antwort an, die die Tabelle „Wer `internal_error` meldet“ nicht nannte. Endpunkte, Ereignisfelder, Fehlercodes, Arten und Felder der Meldungen, Texte, Zustände, Komponentengrenzen und Dateiformate bleiben gleich. **N-26:** `AiRequestCoordinator.end` fing einen Fehler aus dem Speichern der Art am Ende (`AiRequestOrder.finish`) ab, ohne ihn zu melden, und leitete den Ausgang für alle Arten wie beim Chat ab. Wirft z. B. `PlanRegistry.getLoaded` in `SuggestionService` oder `SummaryService` nach der `202`-Antwort, entstand keine Zeile `internal_error`; ein vollständiger Lauf endete mit `complete`, obwohl weder Vorschläge noch ein KI-Entwurf vorlagen, und ein gescheiterter Lauf mit `incomplete`, einem Ausgang nur des Chats. Festlegung (neue Tabellenzeile und neuer Absatz „Fehler beim Speichern am Ende einer KI-Anfrage“ in 2.14): Jeden Fehler, den das Speichern der Art an den Koordinator weitergibt, meldet `AiRequestCoordinator` genau einmal als `internal_error` mit der Fehlerklasse, außer `SaveFailedError`. Danach läuft das Ende unverändert weiter. Der Ausgang wird je Art aus dem Ergebnis des Laufs abgeleitet, mit `saved: false`: beim Chat `complete`, `aborted` oder `incomplete`, bei Vorschlägen und Zusammenfassung `failed` (vollständiger Lauf: `unknown`) oder `aborted`. Die Art setzt ihren Laufzustand in jedem Fall zurück. Gründe: (1) Nach der `202`-Antwort sieht der Fehlerbehandler von `createHttpApp` keinen Fehler mehr. Jedes Ende läuft aber durch `AiRequestCoordinator.end`, wie bei N-22 und N-25 hängt die Meldung also an einer Stelle, durch die jeder solche Fehler läuft. (2) MSG-015 und MSG-016 verweisen mit dem Kurztext von `unknown` auf Terminal und Fehlerprotokoll; ohne Meldung stünde dort nichts. (3) `complete` sagt dem Fenster, dass Vorschläge bzw. ein KI-Entwurf bereitliegen (2.9 UI-005.default, 2.10 „Ende“); nach dem Fehler gilt die freigegebene Regel „Fehler → `failed`“ (2.10) und für Vorschläge MSG-015. Verworfen: (a) jede Art fängt und meldet in ihrem `finish` selbst: drei Stellen, eine vergessene bliebe stumm (wie N-25 (b)); (b) Ausgang weiter wie beim Chat ableiten: Das Fenster sähe einen Erfolg ohne Inhalt bzw. einen Ausgang, den 2.9 und 2.10 nicht kennen; (c) nur `ai_request_failed` mit `unknown`, ohne `internal_error`: Die Fehlerklasse ginge verloren, und ein vollständiger Chat bliebe ohne Zeile. **N-27:** Schreiben der Dateien und Start des Rückfall-Laufs nach `session_unknown` geschehen nach der `202`-Antwort. Ein Fehler ohne `errno`-Code oder eine Vertragsverletzung des Adapters dort meldet `AiRequestCoordinator` genau einmal als `internal_error`; ein Schreibfehler mit `errno`-Code bleibt `save_failed` (Zeile „Dateien eines Laufs“). Die Anfrage endet ohne Rückfall-Lauf mit `unknown`. So setzt es PR #250 schon um (Code Review MAR-1936: vereinbar mit dem Grundsatz und 4.3); v0.26 macht es in der Tabelle ausdrücklich. Zwei Zeilen für ein Ende (`internal_error` bzw. `save_failed` und `ai_request_failed`) sind bei N-26 und N-27 gewollt: Die eine meldet die gescheiterte KI-Anfrage (REQ-063), die andere ihre Ursache. **Umsetzung:** N-27 mit Issue #236 (PR #250). N-26 ändert Verhalten im Code und braucht eine eigene Aufgabe (Planung durch Product Owner und CEOrchestrator, Vorschlag unter Story #67). Sie umfasst `AiRequestCoordinator.end`: Meldung über denselben Weg wie N-27 und Ausgang je Art statt `endOf` für alle Arten, mit Tests nach den Prüfhinweisen von 2.14. Geändert: Metadaten (Version, Status, Dokumenttyp, Datum; bei „Architecture Review“ das Ergebnis von Runde 2 zu v0.25 nachgetragen, MAR-1917), 2.6 („Ende jeder Anfrage“), 2.14 (Tabelle „Wer `internal_error` meldet“: Spaltenkopf, Chat-Zeile präzisiert, zwei neue Zeilen; Satz zu Fehlern nach der `202`-Antwort; neuer Absatz „Fehler beim Speichern am Ende einer KI-Anfrage“; Prüfhinweise), 4.3 (`AiRequestCoordinator`), 10. Diagramme unverändert. Baseline v0.9 und ADRs v0.7 unverändert. | Hinweise aus Code Review PR #250 (MAR-1936), weitergegeben in MAR-1939 |
| v0.27 | 2026-12-06 | **Delta zu Design v0.4.8** (Change Management, Gate MAR-1967, Delta-Verfahren, Runde 0 von 3; Auftrag und Cross-Check MAR-1974, Dokument `cross-check` an MAR-1974, Revision `9182816c-fe41-4505-9134-5e00b86acbfd`, Verdikt „machbar mit Anmerkungen“; Design `design/MAR-1970` Commit `dbc95eaaf32c4c95b6485c2937415528590d3419`, Draft PR #261, Product-Owner-Review MAR-1969; Anlass Issue #115, Blocker MAR-1962/MAR-1964, Task #259). Klarstellung innerhalb REQ-021 (AC-REQ-021-02, Should); Requirements v0.4 unverändert. **Erneute Freigabe nötig**: Die Fassung ändert sichtbares Verhalten (neuer Zustand `UI-003.summarizing`, Laufanzeige bei server-down auch in UI-004), deshalb ist sie kein Klarstellungs-Nachtrag. Endpunkte, Antwortformate, Ereignisse, Fehler- und Ursachen-Codes, Dateiformate und Server-Einheiten bleiben gleich; keine neue Code-Einheit; Baseline v0.9 und ADRs v0.7 unverändert. **(1) `UI-003.summarizing`** (2.10 neuer Absatz „UI-003 während der Anfrage“ mit Tabelle der drei Formen der Laufanzeige, Zustandsabbildung, neue Sequenz „Stop der Zusammenfassung“): im auslösenden Fenster Banner `running` mit `UI-003.summaryRunning` und „Stop“ unter der Kopfzeile des Abschnitts „Result“, in anderen Fenstern die Kurzform ohne „Stop“, bei server-down keine; „Stop“ über den vorhandenen Abbruch-Endpunkt (2.6), Ende `aborted` nach der unveränderten Tabelle „Ende im auslösenden Fenster“ (kein Banner, Ergebnis wie vor der Anfrage, kein Entwurf, kein MSG-016); read-only: „Stop“ bleibt bedienbar (auch im Chat, 2.7). **(2) Eine Stelle für den Abbruch:** `WorkspaceScreen` reicht `onStop` auch an `ResultSection` und `ResultEditor` (bisher nannte 2.10 für UI-004 keine Einheit); neue Abfrage `windowStore.ownSummaryIn(planId, nodeId)` (Erweiterung einer vorhandenen Einheit), damit Banner und „Stop“ schon ab der `202`-Antwort stehen; „Stop“ in UI-004.disabled nutzt dieselbe Abfrage (gleichbedeutend mit `isOwnRequest`). **(3) Fokus** (2.10 „Auslösen“ Schritt 7, Tabelle „Ende im auslösenden Fenster“, „Wer was tut“): „Stop“ bekommt den Fokus nicht automatisch; nach Fehler oder „Stop“ in UI-003 nur dann auf „Summarize with AI“, wenn er mit dem Banner verloren ging (`document.activeElement` nach dem Rendern `body` oder `null`), in UI-004 wie bisher immer. **(4) server-down** (AL-12): Die Laufanzeige entfällt mit der Erkennung in UI-003 und UI-004; bis v0.26 blieb in UI-004 das Banner mit deaktiviertem „Stop“. **(5) Abgestimmt:** „derselbe Weg wie aus UI-003“ in „UI-004 während der Anfrage“ verweist jetzt auf `UI-003.summarizing` (Empfehlung des Product Owner); 2.5 und 2.7 (Zustandsabbildung) unterscheiden die Laufanzeige des Chats von der der Zusammenfassung. Auslegungen AL-10 (andere Fenster), AL-11 (MSG-003 nur für „Summarize with AI“), AL-12 (server-down) und ein Hinweis zum Fokus in 8.6; Annahmen TS-A-17, TS-A-18 (nicht kritisch). Prüffälle F-SUM-16 bis F-SUM-19 und Unit-Test `ownSummaryIn` (6). Geändert: Metadaten, Freigabe-Briefing (neues Delta-Briefing v0.27; das freigegebene Delta-Briefing v0.25 ist durch einen Verweis auf die freigegebene Revision `2cebbe56-3f8d-4ac1-b980-da7f7cf2bacb` und die veröffentlichte Fassung v0.26 ersetzt, weil das Paperclip-Dokument sonst die Höchstlänge von 524 288 Zeichen überschritte; keine Festlegung geändert), 1 (Umfang, F-10), 2.5, 2.7, 2.10, 2.16, 4.3 (`windowStore`, `WorkspaceScreen`, `ResultSection`, `ResultEditor`, `SummarizeAction`, `Banner`), 4.4 (`messages`: `UI-003.summaryRunning`), 4.6 (T-12), 6, 7.1 (REQ-021), 7.2 (FLOW-005), 7.3, 8.6 (neu), 9, 10. Mermaid-Prüfung: 23/23 Diagramme gültig (`validate-mermaid.mjs`). | keine (erste Einreichung im Gate MAR-1967) |


