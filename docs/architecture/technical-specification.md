# Technical Specification – Ramifold

| Feld | Wert |
|---|---|
| Projekt | Ramifold (https://github.com/MarloNET/Ramifold) |
| Dokumenttyp | Technical Specification (Paperclip-Dokument `technical-specification`; **v0.35 an MAR-2188**, v0.34 an MAR-2181, v0.33 an MAR-2163, v0.32 an MAR-2152, v0.31 an MAR-2130; nach Freigabe `docs/architecture/technical-specification.md`). Begleitdokument: **Änderungshistorie** (Paperclip-Dokument `technical-specification-history`, v0.35 an MAR-2188, v0.34 an MAR-2181, v0.33 an MAR-2163, v0.32 an MAR-2152, v0.31 an MAR-2130; nach Freigabe `docs/architecture/technical-specification-history.md`) mit den abgelösten Metadaten bis v0.34, allen früheren Freigabe-Briefings, dem Änderungsprotokoll v0.1 bis v0.30 und seit v0.33 Herleitung und Tabellen von 8.1 bis 8.3; sie enthält keine geltende Festlegung (Abschnitt 10, Absatz „Änderungshistorie“) |
| Version | **v0.35** (Klarstellungs-Nachträge N-36 und N-37, MAR-2188, Entscheidung MAR-2185 zu den Inbox-Issues #427 und #416 Punkt 2: N-36 MSG-013 auch in der Ergebnis-Schublade unter 1024 px, Liste der Dialoge mit MSG-013 vollständig (2.2, 2.19, 6 F-LAY-12); N-37 Prüffall F-LAY-11 für die Dialoge aus 2.19 (6); dazu Metadaten und 10; Stellen mit **[v0.35, N-36]** und **[v0.35, N-37]**; Komponenten, Endpunkte, Code-Einheiten, Fehlercodes, Texte, Baseline v0.11, ADRs v0.7, Design 0.5 und `ui-constraints` unverändert). Frühere Fassungen: **v0.34** (N-35 zur Owner-Entscheidung zu #395, MAR-2181), **v0.33** (N-31 bis N-34 und Schritt H-37, MAR-2163), **v0.32** (N-30, MAR-2152), **v0.31** (Delta zu Requirements v0.5 und Design 0.5, Gate „Wie“ MAR-2115, Auftrag MAR-2130; Stellen mit **[v0.31]**, nach den Review-Runden 1 und 2 **[Revision 3]** und **[Revision 4]**); Inhalt im Änderungsprotokoll (Abschnitt 10), Wortlaut der früheren Angaben in der Änderungshistorie H.1 |
| Status | **v0.35: Klarstellungs-Nachträge N-36 und N-37 ohne erneutes Gate „Wie“ (Abschnitt 10)** auf Grundlage von v0.34 (veröffentlicht mit `820b941`, PR #401). N-36 wendet die Regel des freigegebenen Designs 0.5 für offene Dialoge (UI-003 „Zustand server-down in Dialogen“) auf die Ergebnis-Schublade an, die das Design als Dialogfläche beschreibt; N-37 ergänzt einen Prüffall für freigegebenes Verhalten. Keine neue Meldung, kein neuer Text, keine neue Einheit. **v0.34:** Nachtrag N-35 zur Owner-Entscheidung zu #395 vom 2026-12-15 (MAR-2157) ohne Gate „Wie“ und ohne eigene Review-Runde. **v0.33 und v0.32:** Klarstellungs-Nachträge (veröffentlicht mit `dfaf8ba` bzw. `5352b1c`). Nachträge tragen nie „approved“; Klarstellungs-Nachträge gibt der Owner nicht frei. **v0.31: approved** (Gate „Wie“ Delta v0.5, MAR-2115; Owner-Freigabe 2026-12-14; freigegebene Revision `5280f612-e465-47e3-84c3-a535d7540c53`; veröffentlicht mit `e183b82`). Frühere Angaben: Änderungshistorie H.1.8 |
| Autor | Software Architect (MarloNET) |
| Datum | 2026-12-16 (v0.35); 2026-12-15 (v0.34 und v0.33); 2026-12-14 (v0.32 und v0.31); frühere: Änderungshistorie H.1 |
| Aktueller Slice | 0.1 (erster Slice; alle Abschnitte gehören zu Slice 0.1; das Delta v0.5 bleibt in Slice 0.1) |
| Prozessstufe | Voll |
| Freigegebene Requirements | **v0.5**, `docs/product/requirements.md`, Commit `ee00ffb` (Paperclip-Dokument `requirements` an MAR-2103, Revision `9469af78-1ea9-44cf-84df-15db80a0645d`); Freigabe Gate „Was“ Delta MAR-2101 am 2026-12-14, kritische Annahmen 1 bis 4 bestätigt, Annahme 2 mit dem Vorschlag. Davor v0.4, Commit `3c85c33` (MAR-1355) |
| UI/UX-Klassifizierung | Material (vom Owner bestätigt, für das Delta erneut mit v0.5) |
| Architecture Baseline | **[v0.34, N-35]** **v0.11** (Paperclip-Dokument `architecture-baseline` an MAR-2181, Revision `7920d277-5c35-4b07-9744-19d990c2542d`): Nachtrag zur Owner-Entscheidung zu #395 ohne Gate „Wie“, geändert nur Abschnitt 11 Punkt „CI“ (dazu Metadaten und 14); veröffentlicht mit `820b941`; für v0.35 unverändert. Grundlage: **v0.10** (Paperclip-Dokument `architecture-baseline` an MAR-2113, **Revision 7** `7369cd9d-717c-455f-b382-447835a10bfe`), freigegeben am 2026-12-14 (Gate MAR-2115) und veröffentlicht (`docs/architecture/architecture-baseline.md`, `e183b82`). Frühere Revisionen von v0.10 (Grundlage von Cross-Check und Review-Runden 1 und 2): Änderungshistorie H.1.8 |
| ADRs | `adrs` **v0.7** an MAR-1416 (`docs/architecture/adr/`), unverändert; keine neue ADR |
| UI/UX Design | **0.5**, Branch `design/MAR-2096`, **Commit `4ee0069`** (Product-Owner-Review bestanden mit `f3c5637`, MAR-2128; danach Klärung K-01 bis K-04 in `ab23166`, H-34, AL-22/AL-23 und H-35 bis `4ee0069`; Einzelheiten: Änderungsprotokoll v0.31 (Revision 4), Änderungshistorie H.1.8). Quellen `docs/ux/uiux-design.md` (Abschnitte 5, 6, 11), `docs/ux/DESIGN.md`, `docs/ux/screens/UI-001` bis `UI-011/screen.md`, Mockups unter `docs/ux/redesign/` (nur visuelle Referenz). Freigegeben am 2026-12-14 (Gate MAR-2115), auf `main` mit PR #328 (`4e25a26`); für v0.32 bis v0.35 unverändert |
| `ui-constraints` | **v5**, Paperclip-Dokument an MAR-2113, **Revision 3** `79f656f2-345a-48a4-b104-108019bf8888` (Nummern wie in Paperclip, FIND-050; im Kopf von `ui-constraints` selbst heißt sie noch „Revision 2“; frühere Revisionen: Änderungshistorie H.1.8) |
| Owner-Hinweise | `gate-wie-hinweise` an MAR-1355; Owner-Entscheidungen a und b vom 2026-11-25 (Abzweigung, Sitzung kennt den Chat; 2.8); **[v0.34, N-35]** Owner-Entscheidung zu #395 vom 2026-12-15 (macOS-Integration nach dem Merge; MAR-2157; 4.1, 6, TS-R-20). Für das Delta: Antworten des Owners zu MAR-2096 (Fragen A bis M) über Requirements v0.5 |
| Frühere Slices | keine |
| Cross-Check | **Delta v0.5:** eigener Cross-Check MAR-2124 (Design `b96122b` gegen Baseline v0.10 Revision 2: machbar, Befunde B-1 bis B-3 am Design, Hinweise H-2 und Layout für diese Spezifikation), Cross-Check des Designers MAR-2125 (kein Konflikt), Befunde aufgelöst in `f3c5637` (MAR-2128). Entscheidung MAR-2119 (#315, #320) als Eingang. Klärung beim Spezifizieren: MAR-2131/MAR-2132 (K-01 bis K-04), beantwortet mit Design `ab23166` (8.7). **v0.32 bis v0.35:** kein Cross-Check, weil sich das Design nicht ändert (v0.34 und v0.35: Abschnitt 6 der Baseline und `ui-constraints` unverändert). Frühere Cross-Checks: Änderungshistorie H.1 |
| Architecture Review | **v0.35:** Klarstellungs-Nachträge ohne eigene Review-Runde (wie v0.33). **v0.34:** Nachtrag zur Owner-Entscheidung ohne eigene Review-Runde (wie v0.12, N-03, Owner-Entscheidung MAR-1418); keine Architekturentscheidung geändert. **v0.33 und v0.32:** Klarstellungs-Nachträge ohne eigene Review-Runde. **v0.31:** Runde 1 MAR-2135 `changes_requested` (FIND-047 bis FIND-050), Runde 2 MAR-2142 `pass` (FIND-051), Runde 3 MAR-2146 `pass` (`architecture-review` Revision `c9a2b319-bd88-4714-8ac9-2b361e78a0e2`); Einzelheiten: Änderungsprotokoll (Abschnitt 10), Änderungshistorie H.1.8 |
| Menschliche Freigabe (Gate „Wie“) | **v0.35:** keine eigene Freigabe (Klarstellungs-Nachträge). **v0.34:** kein Gate „Wie“; N-35 beruht auf der ausdrücklichen Owner-Entscheidung vom 2026-12-15 zu #395 (Entscheidungskarte `59ab64b2-8d0c-49f0-8bda-50d2a8541be2` an MAR-2157). **v0.33 und v0.32:** keine eigene Freigabe (Klarstellungs-Nachträge). **v0.10 / v0.31: erteilt am 2026-12-14** (Gate „Wie“ Delta v0.5, MAR-2115) für Architecture Baseline v0.10 (Revision `7369cd9d-717c-455f-b382-447835a10bfe`), Technical Specification v0.31 (Revision `5280f612-e465-47e3-84c3-a535d7540c53`, Änderungshistorie Revision `11145d06-35ea-4af0-bb6f-81b1f7bef529`), ADRs v0.7 unverändert und UI/UX Design 0.5 (Commit `4ee0069`, Draft-PR #328, Merge durch den Owner); alle fünf kritischen Annahmen (Baseline Annahme 1, Design 5 bis 8) mit „Stimmt“ bestätigt; die Specification fügt keine kritische Annahme hinzu; Architecture Review Runde 3: `pass` (MAR-2146, `architecture-review` Revision `c9a2b319-bd88-4714-8ac9-2b361e78a0e2`). Zuletzt freigegeben: v0.27 am 2026-12-07 (MAR-1967); Erstfreigabe v0.10 am 2026-11-25 (MAR-1369). Einzelheiten: Änderungshistorie H.1 |

## Freigabe-Briefing

*Gilt nur für das Delta v0.31 (Requirements v0.5, Design 0.5, dein Umbau des Arbeitsbereichs). Es wiederholt weder die Briefings der Requirements v0.5 und der Baseline v0.10 noch das des Designs 0.5. Alles andere hast du mit v0.27 freigegeben; die Briefings aller früheren Fassungen stehen unverändert in der Änderungshistorie (H.2).*

### Kurzfassung
Slice 0.1. Die Spezifikation setzt die drei neuen Funktionen und den neuen Arbeitsbereich so um, dass sich an deinen Daten nichts ändert: keine neue Datei im Repo, kein neues Feld, keine Umstellung bestehender Vorhaben, kein neues Ereignis zwischen Fenstern. „Use in result“ nutzt den schon gebauten Weg, über den ein Fenster die Bearbeitung eines Ergebnisses für sich reserviert; dieser Weg bekommt nur einen Zweck dazu. Den Zähler rechnet das Fenster aus dem Baum, den es ohnehin hat; die Layout-Werte liegen in genau einem Eintrag im Speicher deines Browsers. Die wichtigsten Weichen: Das Fenster fragt bei jeder Übernahme das Ramifold-Programm, und Meldungen einer vorigen KI-Anfrage verschwinden schon beim Absenden der nächsten.

### So haben wir dich verstanden
| Deine Vorgabe (Quelle) | Unsere Auslegung | Beispiel |
|---|---|---|
| Meldungen einer gescheiterten Anfrage sollen nicht neben „AI running“ stehen (Entscheidung MAR-2119 zu #315, Design: „loading“ und „error“ sind getrennte Zustände) | Die Fehlermeldung deiner vorigen KI-Anfrage im selben Knoten verschwindet, sobald du die nächste absendest, nicht erst, wenn Ramifold sie angenommen hat. Das gilt für Chat, Vorschläge und Zusammenfassung gleich. Offene Vorschläge verschwinden wie bisher erst mit der Annahme. (2.6) | „Suggest sub-items“ endet mit „The AI returned no usable suggestions…“. Du klickst erneut: Die Meldung ist sofort weg, „AI running“ steht allein. Scheitert die neue Anfrage, erscheint ihre eigene Meldung. |
| „Anhängen ergibt: Ausgangstext, eine Leerzeile, Antwort“ (REQ-075 Regel 3) | Leere Zeilen und Leerzeichen am Ende deines Ausgangstexts fallen beim Anhängen weg, damit es immer genau eine Leerzeile ist. Die Antwort bleibt zeichengenau. (2.17) | Dein Konzept endet mit zwei leeren Zeilen. „Append as section“ → zwischen „bge-m3 als Kandidat“ und „## Kosten“ steht genau eine leere Zeile. |
| Schließen des Editors: „Ohne Änderungen entsteht keine Ergebnisbearbeitung“ (Design UI-004) | Öffnest du den Editor und schließt ihn, ohne etwas zu ändern, bleibt keine Bearbeitung übrig, und andere Fenster können das Ergebnis sofort bearbeiten. Eine Übernahme aus dem Chat zählt immer als Änderung. Das gilt auch für einen KI-Entwurf, den du nur angesehen hast: Er bleibt als KI-Entwurf erhalten. (2.5) | Du klickst bei 2.2 auf „Edit result“ und dann „Close“ → keine Marke „Draft“, Fenster B kann 2.2 bearbeiten. Nach „Use in result“ und „Close“ bleibt die Bearbeitung mit „Draft“ stehen. |
| „New“ am zuletzt angehängten Abschnitt, „keine geratene Stelle“ (Design A-UX-33) | Das Fenster merkt sich die erste nicht leere Zeile der zuletzt angehängten Antwort. Nach dem Speichern sucht es genau diese Zeile im gespeicherten Text. „New“ erscheint nur, wenn sie dort genau einmal vorkommt und einen Absatz, eine Überschrift, eine Liste o. Ä. beginnt. (2.17) | Du hängst „## Kosten“ an und speicherst → „New“ steht vor „Kosten“. Endet dein Konzept in einem offenen Codeblock, wird „## Kosten“ Teil des Codes → keine Markierung. |
| Das Fenster entscheidet nicht selbst, ob eine Rückfrage nötig ist (Design UI-003 „Use in result“) | Auch wenn dein Fenster das Ergebnis schon bearbeitet, fragt es bei jeder Übernahme zuerst das Ramifold-Programm. Nur dort steht verbindlich fest, ob der Knoten noch existiert, ob das Vorhaben nur lesbar ist und ob ein KI-Entwurf da ist. Die Baseline sagte bisher, das Programm werde dann nur für das Verwerfen gebraucht; sie ist angeglichen. (2.17) | In Fenster A bearbeitest du 2.3; in Fenster B löschst du 2.3. „Append as section“ in A → „This node no longer exists…“, statt eine Übernahme anzulegen, die du nie speichern könntest. |
| Zähler in anderen Fenstern „spätestens beim erneuten Öffnen des Vorhabens oder des geänderten Knotens“ (REQ-076 Regel 3) | Öffnest du in Fenster B den Knoten, den du in A festgelegt hast, übernimmt B dessen Status in Baum und Zähler. Neue und gelöschte Knoten zeigt B erst beim erneuten Öffnen des Vorhabens. (2.18) | A speichert 2.3 als „Fixed plan“. B zeigt „3 of 6 fixed“; nach Klick auf 2.3 in B: „4 of 6 fixed“. |

### Kritische Annahmen – bitte einzeln bestätigen
Keine. Die vier Annahmen der Requirements v0.5 und die Annahme der Baseline v0.10 decken die schwer umkehrbaren Punkte ab; diese Spezifikation fügt keine hinzu.

### Weitere Annahmen
- Safari meldet das Ende einer Eingabe mit Eingabehilfe (z. B. japanische Zeichen) anders als Chrome und Firefox. Ramifold erkennt beide Arten, damit Enter dort nicht sendet. *Beispiel:* Du wählst mit Enter ein Schriftzeichen aus → nichts wird gesendet; erst das nächste Enter sendet. (2.7)
- Den Zustand „Entwurf in einem anderen Fenster verworfen“ beim Speichern im Editor gibt es praktisch nicht, weil ein anderes Fenster einen KI-Entwurf nicht verwerfen kann, solange deines ihn bearbeitet. Ramifold baut dafür keinen eigenen Weg; Speichern bleibt wie freigegeben. *Beispiel:* Du bearbeitest den KI-Entwurf von 2 in A; B kann 2 weder übernehmen noch verwerfen („Edited in another window“). (2.5, 8.7)
- Ein- und Ausklappen bei Browser-Zoom ab 125 % merkt sich das Fenster je Zoomstufe, bis du es schließt. *Beispiel:* Bei 150 % öffnest du „Show plan“, gehst auf 100 % und wieder auf 150 % → der Baum ist wieder offen; nach Neuladen ist er zu. (2.19)
- Der Trenner folgt dem üblichen Tastaturmuster: Pfeil links verbreitert das Ergebnis, Pfeil rechts macht es schmaler. *Beispiel:* 400 px, dreimal ← → 448 px. (2.19)
- Startest du „Summarize with AI“ in der großen Ansicht des Ergebnisses (Lesen-Modus), bleibt sie bis zum Eingang beim Lesen und zeigt dieselbe Laufanzeige mit „Stop“ wie die Ergebnis-Spalte; „Edit“ ist so lange gesperrt. Der Product Owner hat das bestätigt; das Design legt es seit `8a25ab5` ebenso fest (Zustand `read-running`). *Beispiel:* große Ansicht von 2.2, „Summarize with AI“ → oben „AI request running in 2.2 …“ mit „Stop“; der Entwurf kommt an → der Editor öffnet mit „AI draft, not saved yet“. (2.10, AL-22)

### Entscheidungen der Agenten
| Entscheidung | Verworfene Alternative | Warum | Umkehrbar |
|---|---|---|---|
| **„Use in result“ läuft über den vorhandenen Weg zur Bearbeitungssperre**, mit dem Zweck „Übernahme“ und der Kennung des KI-Entwurfs, den du verwerfen willst. (2.5, 2.17) | eigener neuer Weg für die Übernahme | Die Baseline verlangt Sperre und Verwerfen in einem Schritt; genau das tut dieser Weg schon für „Edit result“. *Beispiel:* „Edit result“, „Review AI draft“ und „Use in result“ reservieren das Ergebnis auf dieselbe Weise; ein zweites Fenster sieht in allen drei Fällen „Edited in another window“. | leicht |
| **Ein Eintrag `ramifold.layout` im Browser**; bei jeder Änderung liest das Fenster ihn und schreibt nur den geänderten Wert neu. (2.19) | drei getrennte Einträge; immer alle drei Werte des Fensters schreiben | Die Baseline sieht einen Eintrag je Adresse vor. Würde ein Fenster alle drei Werte schreiben, überschriebe es Änderungen eines anderen Fensters. *Beispiel:* A verbreitert das Ergebnis auf 560 px, B klappt danach den Baum ein → nach Neuladen gilt beides. | leicht |
| **Der Zähler entsteht im Fenster aus dem Baum** (die Baseline ließ offen: Programm oder Fenster). (2.18) | Zähler vom Programm mitliefern | Jede Antwort, die den Baum ändert, enthält ihn schon; so braucht es keine Änderung an Schnittstellen. *Beispiel:* Nach „Save as fixed plan“ zeigt das Fenster „4 of 6 fixed“ mit derselben Antwort, die den Haken im Baum setzt. | leicht |
| **Ältere Briefings und Protokollzeilen stehen jetzt in der Änderungshistorie**, auch das Briefing der Erstfreigabe; im Hauptdokument bleiben alle Festlegungen. (Metadaten, 10) | Festlegungen kürzen; Spezifikation in mehrere Dokumente teilen | Ein Paperclip-Dokument fasst höchstens 524 288 Zeichen; v0.30 hatte 465 491, das Delta braucht mehr als die Reserve. *Beispiel:* Deine 13 bestätigten Annahmen der Erstfreigabe stehen wörtlich in H.2; was sie festlegen, steht weiter in den Abschnitten 2 bis 9. | leicht |

### Bewusst nicht enthalten
- Keine Änderung an den Dateien im Ramifold-Bereich und keine Umstellung: Herkunft einer Übernahme, „New“, Zähler und Layout-Werte werden nirgends im Projektordner gespeichert. *Beispiel:* Ein Vorhaben von gestern öffnet unverändert; `git status` bleibt nach dem Verbreitern des Ergebnisses leer.
- Kein Live-Abgleich zwischen Fenstern, auch nicht für Zähler, Layout und verworfene KI-Entwürfe. *Beispiel:* Fenster B zeigt einen in A verworfenen KI-Entwurf weiter an; „Review AI draft“ in B meldet dann „This draft was discarded in another window…“ und lädt den Knoten neu.
- Kein Zuschnitt in Issues; den macht der Product Owner nach der Freigabe (u. a. #59, #243, #131, #132, #136 bis #138, #315, #320).

### Was sich geändert hat
Gegenüber v0.27 (von dir freigegeben am 2026-12-07) und den geprüften Nachträgen v0.28 bis v0.30: (1) **Neu** Übernahme aus dem Chat, Zähler, Layout-Einstellungen, drei Spalten mit Ausweichlayouts bei Zoom, Editor und Vorschläge als Dialog, Enter sendet. (2) **Geändert** Verwerfen fragt nach, sobald der Text vom gespeicherten Ergebnis abweicht; ein Knoten mit Bearbeitung öffnet wieder den Arbeitsbereich statt des Editors (Design 0.5 löst die Regel von v0.25 ab), und „Summarize with AI“ fragt deshalb auch dort und in der großen Ansicht nach, bevor die KI deine geänderte Bearbeitung ersetzt; „Review AI draft“ in einem veralteten Fenster meldet den verworfenen Entwurf. (3) **Klargestellt** die Regel zu den Meldungen der vorigen Anfrage (MAR-2119) und der Ort der 50-ms-Messung des Datei-Stempels (`test/perf`, MAR-2119 zu #320). (4) **Aufgeräumt** Briefings und Protokollzeilen früherer Fassungen in der Änderungshistorie.

### Deine Entscheidungen
Keine.

### Lesetipps
- 2.17: was bei „Use in result“ genau passiert, mit allen Ablehnungen und der Rückfrage.
- 2.5, Absätze „Verwerfen“ und „Schließen“: wann ungespeicherter Text verloren geht und wann nicht.
- 2.19: Layout-Werte im Browser, Zoomstufen und der Trenner.
- 8.7: wo wir das Design ausgelegt haben und was mit dem Product Owner geklärt ist.

---

*Frühere Freigabe-Briefings (Nachträge v0.30 und v0.29, Delta v0.27, Delta v0.25, Erstfreigabe v0.10) stehen seit v0.31 unverändert in der Änderungshistorie, Abschnitt H.2. Ihre Festlegungen stehen in den Abschnitten 1 bis 9; die bestätigten kritischen Annahmen in Abschnitt 9 (TS-A-01 bis TS-A-04, TS-A-14).*

## 1. Überblick und Grundlage

**Zweck.** Diese Spezifikation beschreibt alle Features von Slice 0.1 so, dass Developer ohne Rückfrage implementieren können: Schnittstellen, Datenformate, Zustände, Fehlerfälle, Zuordnung zu den Zuständen des Designs, Code-Einheiten und Prüfhinweise. Grundlage sind die Eingaben aus der Metadatentabelle; die Baseline (v0.10) gibt Komponenten, Stack und Querschnittsregeln vor und wird hier nicht wiederholt, sondern verfeinert.

**Umfang.** Alle Requirements v0.4 von Slice 0.1 (REQ-001 bis REQ-074 ohne die zurückgezogenen REQ-026 und REQ-047), alle Flows FLOW-001 bis FLOW-009 und Screens UI-001 bis UI-011 des Designs v0.4.6 (Commit `5f68ce7`), seit v0.25 mit dem Delta des Designs v0.4.7 (Commit `39ef24c`: UI-003, UI-004, UI-010, FLOW-005, `DESIGN.md` Zeile „KI läuft“; Abschnitte 2.5, 2.10, 2.16), seit v0.27 mit dem Delta des Designs v0.4.8 (Commit `dbc95ea`: UI-003 Zustand `summarizing` mit „Stop“, `read-only`, `server-down`, UI-004 `disabled` mit Verweis darauf, `DESIGN.md` Zeile „KI läuft“; Abschnitte 2.5, 2.7, 2.10, 2.16). Die drei „Should“-Anforderungen REQ-020, REQ-021, REQ-025 sind enthalten (OQ-09 = a, Owner-Entscheidung Gate „Was“). **[v0.31]** Seit v0.31 Requirements v0.5 (neu REQ-075 bis REQ-077; geändert REQ-039, -042, -052, -053, -056, -062, -067, -071, -073) und Design 0.5 (`4ee0069` **[Revision 4]**, geprüft als `f3c5637` mit Klärung K-01 bis K-04 in `ab23166` und Angleichung AL-22/AL-23 in `8a25ab5`: drei Spalten, UI-004 und UI-005 als Dialoge, UI-009 gekürzt, Enter sendet, „Use in result“, Zähler, Layout-Einstellungen, Ausweichlayouts bei Zoom, neue Meldung MSG-017 und neuer Zustand `draft no longer available`; Abschnitte 2.0, 2.4 bis 2.7, 2.9 bis 2.12, 2.14, 2.16 bis 2.19).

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
| F-16 Übernahme aus dem Chat **[v0.31]** | 2.17 | REQ-075, -073 (Regeln 4, 5), -071, -042 | FLOW-005; UI-003, UI-004, UI-010 |
| F-17 Fortschrittszähler **[v0.31]** | 2.18 | REQ-076 | FLOW-002; UI-003 |
| F-18 Arbeitsbereich, Layout-Einstellungen, Zoom **[v0.31]** | 2.19 | REQ-077, -052 (Ausnahme), -062, -067 | UI-003 bis UI-010 |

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
| 409 | `replace_confirmation_required` | – bei der Zusammenfassung; **[v0.31]** `{aiDraftId}` bei `POST …/result-lock` mit `purpose: "adopt"` | UI-010 (bei der Übernahme Variante `adopt`, 2.17) |
| 409 | `ai_draft_gone` **[v0.31]** | – | MSG-017, Knoten neu laden (2.5, 2.17) |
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

**Fenster-lokale Eingaben.** Alle ungespeicherten Eingaben (Ergebnisbearbeitungen, Chat-Eingaben, Kartenänderungen, Dialogfelder) liegen nur im Speicher des Fensters (`inputStore`). Solange eine davon nicht leer ist, meldet `web-ui` beim `beforeunload` eine Rückfrage des Browsers (A-UX-04). **[v0.31]** Layout-Einstellungen sind keine Eingaben; sie liegen im Speicher des Browsers (2.19) und lösen keine Rückfrage aus.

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
| UI-001.server-down, UI-003.server-down (**[v0.35, N-36]** dazu MSG-013 als Dialogbanner in jedem offenen modalen Dialog: UI-002, UI-004 bis UI-011, Rückfrage „Discard the draft?“ und Ergebnis-Schublade unter 1024 px, 2.19) | `windowStore.connection = "server_down"`; `ServerDownBanner` (MSG-013) über der Kopfzeile; alle Aktionen mit `aria-disabled`; Eingaben in `inputStore` bleiben lesbar und markierbar; eine laufende Antwort im Fenster wird als `incomplete` angezeigt (ohne Speicherung, nur Anzeige); Seitentitel mit `Stopped – ` |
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

**Prüfhinweise:** Integration: Bindung nur `127.0.0.1` (REQ-057), Host-Abweisung inkl. `localhost` zulässig, `Origin`/`Sec-Fetch-Site`, fehlende Header, CSP vorhanden. E2E: Testseite auf anderem Port versucht `fetch`, `EventSource`, Formular-POST auf alle Endpunkte → nichts gelesen, nichts geändert (REQ-058); **[v0.32, N-30]** Fenster nach Beenden ohne Bedienung in server-down (E2E ohne eigene Zeitgrenze); Messung ≤ 1 s vom `SIGTERM` bis MSG-013 (Maximum aus 20 Wiederholungen) in `test/perf/server-down.spec.ts`, nicht im CI-Gate (4.1 N-03); nach Neustart auf demselben Port bleibt das alte Fenster in server-down, eine Anfrage mit alter Kennung erhält `409 instance_mismatch`.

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

**Komponenten:** `node-routes`, `PlanService`, `TreeEditService`, `TreeModel`, `positionKeys`, `AreaStore`; web-ui `WorkspaceScreen`, `PlanTree`, `NodeHeader`, `NodeFormDialog`, `DeleteNodeDialog`; seit v0.31 `WorkspaceLayout` (Baum-Bereich und Zähler, 2.18, 2.19).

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

Jede ändernde Antwort enthält den ganzen neuen Baum (`tree`), damit das Fenster Nummern ohne zweite Anfrage neu zeigt (REQ-008, REQ-053). **[v0.31]** Daraus rechnet das Fenster auch den Fortschrittszähler (2.18).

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
- *Ein-/Ausklappen* (REQ-009): nur im Fenster (`planViewStore.expandedIds`, beim Öffnen alle ausgeklappt); kein Endpunkt, keine Datei. **[v0.31]** Das Ein- und Ausklappen des ganzen Baum-Bereichs ist eine Layout-Einstellung (2.19), nicht dieser Klappzustand.
- *Verlassen des Vorhabens* (v0.25 überarbeitet, FIND-041): Hängt `WorkspaceScreen` aus, setzt es `planViewStore` mit `close()` in den Zustand „kein Vorhaben“ (`planId`, `view`, `selectedNodeId` und `node` sind `null`, Klappzustand leer; wie beim Start des Fensters). Das geschieht bei jedem Weg aus dem Arbeitsbereich: „Projects“ in der Kopfzeile, Zurück im Browser, unbekannte Route, Weiterleitung nach `409 plan_unreadable` oder `404 plan_not_found` und Wechsel zu einem anderen Vorhaben (`key={planId}`). Sichtbar ändert sich nichts, denn `startLoading` setzt Auswahl und Klappzustand beim Öffnen ohnehin neu. Der Zustand ist die Grundlage von `planViewStore.showsNode` (2.10 „Ende im auslösenden Fenster“). Aufruf und Zeitpunkt stehen in 2.10.

**Zustandsabbildung.**

| Zustand | Technisches Verhalten |
|---|---|
| UI-003.loading | „Loading plan…“ bis `GET /api/plans/:planId`; „Loading node…“ bis `GET …/nodes/:nodeId` |
| UI-003.default | Baum aus `PlanViewDto.nodes`, Knoten aus `NodeDetailDto` |
| UI-003.empty | `NodeDetailDto.result === null` → „No result yet.“; `chat.entries` leer → „No messages yet.“; Wurzel ohne Kinder → Baum nur mit Wurzel |
| UI-003.error (Baum) | `500 save_failed` → MSG-002; `404 node_not_found` beim Öffnen eines Knotens, bei „Move up/down“ und beim Laden von `deletion-impact` → MSG-004 und Baum neu laden (v0.28, N-28: Absatz „Knoten in einem anderen Fenster gelöscht“) |
| UI-003.disabled („Move up/down“ an den Enden) | aus der Position im `tree` berechnet |
| UI-003.success | Toasts „Node added“, „Saved“, „Node deleted“; Statusmeldung „Moved to position <position>“; **[v0.31]** „Move up/down“ stehen im ⋯-Menü, danach Fokus auf „More actions“ (2.19) |
| UI-003.validation | nicht anwendbar (Eingaben in Dialogen) |
| UI-006.default | Modus „Add child“ / „Rename“ / „Edit objective“, Felder in `inputStore`; **[v0.31]** geöffnet aus „Add child“ bzw. dem ⋯-Menü, `ModalDialog` `m`, Enter im einzeiligen Feld „Title“ bestätigt, im Feld „Objective“ Strg/Cmd+Enter (`isSubmitKey`, 2.7) |
| UI-006.validation | `titleRule` im Client; Server-`422` gleich dargestellt; bei „Rename“ bleibt der alte Titel gespeichert (AC-REQ-012-02) |
| UI-006.loading | Anfrage läuft |
| UI-006.error | `500` → MSG-002, `404` → MSG-004, `409 plan_read_only` → MSG-005; Eingaben bleiben |
| UI-006.disabled | „Add child“/„Rename“ sind nie wegen einer Ergebnissperre deaktiviert (A-UX-05) |
| UI-006 read-only / server-down | Bestätigung deaktiviert, Banner im Dialog |
| UI-007.default | Zahlen aus `deletion-impact` (vor dem Öffnen des Dialogs geladen); **[v0.31]** ausgelöst über „Delete node …“ im ⋯-Menü, `ModalDialog` `s`, Anfangsfokus „Cancel“ |
| UI-007.loading | `DELETE` läuft |
| UI-007.error | `500` → MSG-002, `404` → MSG-004, `409 plan_read_only` → MSG-005 |
| UI-007 read-only / server-down | „Delete permanently“ deaktiviert |

**Knoten in einem anderen Fenster gelöscht (v0.28, N-28; REQ-071, UI-003 „Knoten öffnen“ und „Move up / Move down“, DER-61-02, DER-61-03).** Ein Fenster gleicht seinen Baum nicht live ab. Ein in einem anderen Fenster gelöschter Knoten bleibt darin stehen, bis das Fenster den Baum neu lädt. Jede Anfrage für ihn endet mit `404 node_not_found` (2.0: MSG-004, ohne Zeile im Terminal und ohne Eintrag im Fehlerprotokoll). In UI-003 gilt:

| Auslöser in UI-003 | Einheit | Verhalten |
|---|---|---|
| Knoten öffnen (`GET …/nodes/:nodeId` nach der Auswahl) | `WorkspaceScreen` | `planViewStore.nodeGone(planId, nodeId)`, dann Baum neu laden. Der Arbeitsbereich zeigt MSG-004 statt „Loading node…“ und sonst nichts. Kein anderer Knoten wird gewählt (Design: „bleibt in UI-003“) |
| „Move up“/„Move down“ (`POST …/move`) | `WorkspaceScreen` | wie oben. Der geladene Knoten bleibt sichtbar, MSG-004 steht über dem Knotenkopf. Nach dem Neuladen hat der Knoten keinen Platz im Baum, „Move up/down“ entfallen (`siblingPlace` liefert `null`, wie an der Wurzel) |
| „Delete“ (`GET …/deletion-impact` vor dem Öffnen von UI-007) | `WorkspaceScreen` | wie „Move up/down“. UI-007 öffnet nicht, weil es ohne die Zahlen nicht gezeigt werden kann. `404` von `DELETE` im offenen Dialog bleibt UI-007.error (MSG-004 im Dialog) |
| „Send“, „Suggest sub-items“ | `ChatComposer` | nur `planViewStore.nodeGone(planId, nodeId)`, ohne Neuladen des Baums (2.7 verlangt keins). Der Text bleibt im Feld (DER-61-02) |

- *Zustand:* `planViewStore.goneNodeId: string | null` mit `nodeGone(planId, nodeId)`. `nodeGone` wirkt nur für den gewählten Knoten des geöffneten Vorhabens. Eine späte Antwort für einen anderen Knoten wird verworfen, wie bei `setNode`. Jede Änderung von `selectedNodeId` (`select`, `setLoaded`, `nodeAdded`, `nodeDeleted`, `startLoading`, `close`) setzt `goneNodeId` auf `null`. Ein neuer Versuch setzt es nicht zurück, denn jeder weitere Versuch für diesen Knoten endet wieder mit `404`. Solange `goneNodeId === selectedNodeId`, zeigt `WorkspaceScreen` MSG-004. Zusammen mit `windowStore.summaryFailure` (`reason: "node_deleted"`, 2.10) steht höchstens ein MSG-004-Banner. Spätere Auslöser in UI-003 melden `404 node_not_found` ebenfalls über `nodeGone`, z. B. `SummarizeAction` aus UI-003 (2.10 „Auslösen“ Schritt 6).
- *Baum neu laden:* `WorkspaceScreen` ruft `GET /api/plans/:planId` auf, dieselbe Anfrage wie beim Öffnen mit Stempelprüfung. Die Antwort geht an `planViewStore.treeReloaded(planId, view)`: `view` wird ersetzt. Auswahl, `goneNodeId` und das geladene Knotendetail bleiben. Knoten, die es nicht mehr gibt, verlassen den Klappzustand (wie bei `nodeDeleted`), sonst bleibt er gleich. Bei anderem `planId` wird die Antwort verworfen. Das Neuladen läuft auch, wenn inzwischen ein anderer Knoten gewählt ist. Scheitert es, zeigt das Fenster nichts zusätzlich (Netzwerkfehler → server-down über `ApiClient`), und MSG-004 bleibt.
- *Erkennen und Anzeigen:* `404 node_not_found` erkennt jede Einheit der Oberfläche nur mit `isNodeNotFound(error)` aus `api-client.ts` (neben `saveFailureCauseOf` und `resultLockedReasonOf`). MSG-004 zeigt überall `NodeDeletedBanner` aus `Banner.tsx` (Art `error`, Text `messages["MSG-004"]`): in UI-003 (`WorkspaceScreen`), UI-004 (`ResultEditor`), UI-005 (`SuggestionsPanel`, im Banner des Panels), UI-006 (`NodeFormDialog`) und UI-007 (`DeleteNodeDialog`). In UI-004 bis UI-007 hält die jeweilige Einheit den Zustand selbst, wie bei MSG-002. Eigene Prüfungen auf `node_not_found` in `DeleteNodeDialog` und `SuggestionsPanel` entfallen damit; auf `main` umgestellt mit #134 (PR #273, `c805cfc`) (v0.30, FIND-046).
- *Nicht Teil dieses Absatzes:* Andere Ladevorgänge in `WorkspaceScreen` (Knoten nach einer KI-Anfrage neu laden, KI-Entwurf öffnen, Neuladen nach teilweisem Übernehmen) bleiben unverändert. Das Ende einer KI-Anfrage mit `reason: "node_deleted"` folgt 2.6 und 2.10; beim Chat meldet `WorkspaceScreen` es wie „Send“ nur über `nodeGone`, ohne Neuladen des Baums (2.7, Zeile „Knoten gelöscht“; v0.30, FIND-045). *Grenze:* Hat das Fenster für den gelöschten Knoten eine Ergebnisbearbeitung oder ungesendeten Chat-Text im `inputStore`, zeigt UI-003 beim Öffnen nur MSG-004. Der Eintrag bleibt im `inputStore`, ist ohne Baumzeile aber nicht mehr erreichbar. Das Design legt für „Knoten mit Ergebnisbearbeitung öffnen“ den Fehler „wie Knoten öffnen“ fest. Ob der Text in diesem Fall sichtbar bleiben soll, ist eine Design-Frage an den Product Owner.
- **[v0.31]** *Ort von MSG-004:* seit Design 0.5 im Banner-Streifen über den Spalten (2.19); „über dem Knotenkopf“ und „im Arbeitsbereich“ oben meinen diesen Platz.
- *Prüfhinweise:* Unit-Test `plan-view-store.test.ts`: `nodeGone` nur für den gewählten Knoten; jede Änderung der Auswahl, `startLoading` und `close` setzen `goneNodeId` zurück; `treeReloaded` erhält Auswahl, Knotendetail und `goneNodeId`, entfernt gelöschte Knoten aus dem Klappzustand und verwirft ein anderes `planId`. E2E mit zwei Browser-Kontexten je Auslöser der Tabelle (DER-61-02, DER-61-03): MSG-004, Baum ohne den Knoten (außer bei „Send“/„Suggest sub-items“), keine Zeile im Terminal und kein Eintrag im Fehlerprotokoll.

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

**Komponenten:** `result-routes`, `PlanService`, `ResultService`, `computeBackflow`, `EditLockRegistry`, `AiDraftStore`, `AreaStore`; web-ui `ResultSection`, `ResultEditor`, `inputStore`, `WorkspaceScreen`, `SummarizeAction` (v0.25, 2.10); seit v0.31 `DiscardDraftAction`, `planViewStore` (`resultDialog`, `draftGoneNodeId`) und `UseInResultAction` (2.17).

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
| `POST /api/plans/:planId/nodes/:nodeId/result-lock` | **[v0.31]** `{purpose: "edit"}`, `{purpose: "review_ai_draft", aiDraftId}` oder `{purpose: "adopt", discardAiDraftId: string \| null}`; `{}` gilt als `edit` | `200 {resultLock: "mine"}` | `409 result_locked {reason}`, `409 plan_read_only`, `404`; **[v0.31]** `409 ai_draft_gone`, `409 replace_confirmation_required {aiDraftId}` |
| `GET /api/plans/:planId/nodes/:nodeId/result-lock` | – | `200 {resultLock}` („Check again“) | `404` |
| `DELETE /api/plans/:planId/nodes/:nodeId/result-lock` | `{discardAiDraftId: string \| null}` | `200 {}` | `409 plan_read_only` (nur wenn `discardAiDraftId` gesetzt), `404`; **[v0.31]** mit `discardAiDraftId` auch `409 result_locked {reason}` und `409 ai_draft_gone` |
| `POST /api/plans/:planId/nodes/:nodeId/results` | `{status: "concept" \| "fixed", content, basis: "saved" \| "ai_draft" \| "empty", aiDraftId: string \| null}` | `201 {result, backflow, tree}` | `422 {field:"content", rule:"required"}`, `409 result_locked`, `409 plan_read_only`, `404`, `500 save_failed` |

**Sperre holen nach Zweck [v0.31]** (`ResultService.acquireResultLock`, Schema `acquireResultLockRequestSchema` in `apiSchemas`; Baseline v0.10 Abschnitt 9 „Bestätigter Stand“). Nach `getLoaded` ohne weiteres `await`, in dieser Reihenfolge: (1) Knoten unbekannt → `404 node_not_found`; (2) Vorhaben read-only → `409 plan_read_only`; (3) Sicht der Sperre `summary_running` oder `other_window` → `409 result_locked {reason}`; (4) nach Zweck: `edit` („Edit result“, „Edit“ im Lesen-Modus) ohne weitere Prüfung, ein KI-Entwurf bleibt wie bisher; `review_ai_draft` („Review AI draft“): `aiDraftId` muss der aktuelle KI-Entwurf sein, sonst `409 ai_draft_gone`; `adopt` (2.17): ohne KI-Entwurf und mit `discardAiDraftId: null` weiter; mit KI-Entwurf und `discardAiDraftId` ungleich seiner Kennung (auch `null`) → `409 replace_confirmation_required {aiDraftId}`; `discardAiDraftId` gesetzt, aber kein KI-Entwurf → `409 ai_draft_gone`; Kennung gleich → weiter; (5) Sperre für das Fenster (`mine`, auch wenn es sie schon hält) und bei `adopt` mit Kennung `AiDraftStore.delete(planId, nodeId, discardAiDraftId)`; `200 {resultLock: "mine"}`. Ein `409` ändert nichts. Keine Datei, kein Stempel, kein Ereignis; Ablehnungen ohne Terminalzeile und Fehlerprotokoll (REQ-063). Neue Fehlerklasse `AiDraftGoneError` in `plan-errors.ts`; `ReplaceConfirmationRequiredError` trägt optional `aiDraftId`.

**Verwerfen auf dem Server [v0.31]** (`DELETE …/result-lock`). Mit `discardAiDraftId` nach der Prüfung auf read-only zusätzlich: **[v0.33, N-31]** Sicht der Sperre `summary_running` oder `other_window` → `409 result_locked {reason}`; `free` oder `mine` → weiter (wie „Sperre holen nach Zweck“ Schritt 3 und „Speichern“; Baseline v0.10 Abschnitt 9: „Sperre frei oder beim selben Fenster“; bis v0.32 „muss `mine` sein“). `free` kommt bei korrekter Oberfläche nicht vor, weil „Discard draft“ nur mit Eintrag erreichbar ist und ein Fenster mit Eintrag die Sperre hält („Begriffe“). Die Kennung muss der aktuelle KI-Entwurf sein, sonst `409 ai_draft_gone`; bei jedem `409` ändert sich nichts. Ohne `discardAiDraftId` wie bisher nur die Freigabe der eigenen Sperre.

**Bearbeitungssperre (REQ-071, `EditLockRegistry`).**
- Eine Sperre je Ergebnis (Schlüssel `planId/nodeId`) mit `windowId`. „Edit result“ und „Review AI draft“ holen sie mit `POST …/result-lock`, bevor UI-004 öffnet; **[v0.31]** mit `purpose: "edit"` bzw. `purpose: "review_ai_draft"` und der Kennung des angezeigten KI-Entwurfs, „Use in result“ mit `purpose: "adopt"` (2.17). `409 ai_draft_gone` aus „Review AI draft“: UI-004 öffnet nicht, `planViewStore.draftGone(planId, nodeId)`, Knoten neu laden (UI-003 `draft no longer available`, MSG-017).
- `resultLock` aus Sicht des fragenden Fensters: `summary_running`, wenn für den Knoten eine Zusammenfassung läuft (hat Vorrang); sonst `mine`, `other_window` oder `free`.
- Freigabe: erfolgreiches Speichern, `DELETE …/result-lock` (Verwerfen), Löschen des Knotens, und 2 s nach dem Ende des SSE-Stroms des Fensters (`RESULT_LOCK_RELEASE_DELAY_MS = 2000`; Baseline: ≤ 15 s). Ein Fenster kehrt nie zurück (kein Wiederverbinden); die Wartezeit fängt nur kurze Abfolgen beim Schließen ab.
- Titel und Auftrag sind nie gesperrt (A-UX-05).
- *Stand auf `main` (v0.25, Codeabgleich):* Die Fenstersperre gibt es noch nicht. `EditLockRegistry` kennt bisher nur `summaryRunning`, `POST …/result-lock` und `GET …/result-lock` fehlen, `DELETE …/result-lock` beendet nur eine Bearbeitung (Issue #136, offen). Alle Aussagen zu `mine` und `other_window` gelten ab #136. **[v0.31]** Inzwischen gebaut (#136, #137; Requirements v0.5, Delta-Block G).

**Speichern (REQ-042 bis REQ-045).** Inhalt trimmen nur zur Prüfung (nicht leer), gespeichert wird der Text unverändert. Sperre: `other_window` oder `summary_running` → `409 result_locked`; `free` oder `mine` → speichern. Neue Datei `results/<nodeId>/<versionId>.json` (Abschnitt 3.1); frühere Versionen bleiben unverändert. Danach: Sperre des Fensters frei; ist `basis = "ai_draft"` und `aiDraftId` gleich dem aktuellen KI-Entwurf, wird der KI-Entwurf entfernt (REQ-073 Regel 1). Bei `basis = "saved"` oder `"empty"` bleibt ein vorhandener KI-Entwurf bestehen.

**Rückfluss-Hinweis (REQ-046, `computeBackflow`).** Für Knoten *N* mit jüngster Version *v*: alle direkten Kinder *c* in Baumreihenfolge, die eine Version mit Status `fixed` und `createdAt` > `v.createdAt` haben. Ohne Version von *N* leer. Vergleich als ISO-Zeichenkette (UTC, gleiche Länge); gleiche Zeitpunkte zählen nicht als „danach“.

**Ergebnisbearbeitung im Fenster (`inputStore`, REQ-073).** Je `planId/nodeId` ein Eintrag `{text, basis, aiDraftId, originalText, adoptedFrom, appendedFirstLine}` (die beiden letzten seit v0.31, 2.17; fehlen sie, gelten sie als `null`); `text` ist immer der aktuelle Text des Feldes. Er überlebt Knoten- und Listenwechsel, nicht das Neuladen. „Discard draft“: Absatz „Verwerfen“ unten (bis v0.30: Rückfrage nur bei `text !== originalText`). Strg/Cmd+S löst „Save as concept“ aus (A-UX-12), außer im Zustand UI-004.disabled: dort hat es keine Wirkung (v0.25, 2.10). Die Vorschau rendert mit `MarkdownView`, verzögert um 250 ms.

**Verwerfen [v0.31]** (REQ-073 Regel 4; Design UI-003 und UI-004 „Discard draft“, Requirements Delta-Block E (2)). „Discard draft“ steht in der Fußleiste von UI-004 und in UI-003 im Hinweis „Draft in this window“; beide nutzen `DiscardDraftAction`. Rückfrage (`ModalDialog` `s`, `alertdialog`, „Discard the draft?“, „Keep editing“ mit Anfangsfokus, „Discard draft“) genau dann, wenn `needsDiscardConfirmation(edit, saved)` wahr ist: ohne gespeichertes Ergebnis `edit.text.trim() !== ""`, sonst `edit.text !== saved.content`. Das gilt auch für einen unbearbeiteten KI-Entwurf, weil sein Text vom gespeicherten Ergebnis abweicht. Sonst ohne Rückfrage. Verwerfen sendet `DELETE …/result-lock {discardAiDraftId: edit.basis === "ai_draft" ? edit.aiDraftId : null}`; bei `200` entfernt das Fenster den Eintrag, UI-004 schließt, „Draft“ verschwindet; gespeichertes Ergebnis und Versionen bleiben (AC-REQ-073-08, -09, AC-REQ-071-09). `409 ai_draft_gone` → MSG-017 (in UI-004 im Dialog, Zustand `permission (Entwurf verworfen)`; in UI-003 wie `draft no longer available`; AL-18), `409 plan_read_only` → MSG-005, `500` → MSG-002; der Eintrag bleibt. Während einer Zusammenfassung des Knotens, in read-only und bei server-down ist „Discard draft“ `aria-disabled`. Verlassen der Ergebnisbearbeitung (Chat, anderer Knoten, Vorhabenliste im selben Fenster) verwirft nie (AC-REQ-073-10).

**Schließen von UI-004 [v0.31]** („Close“, Schließen-Kreuz, Esc; Design UI-004 „Close“). Der Eintrag bleibt, außer er ist unverändert und stammt nicht aus einer Übernahme (`edit.adoptedFrom === null && edit.text === edit.originalText`) und es läuft keine Zusammenfassung dieses Knotens (`windowStore.summaryRunningIn` falsch). Dann entfernt das Fenster ihn und gibt die Sperre frei (`DELETE …/result-lock {discardAiDraftId: null}`); ein KI-Entwurf bleibt in der Instanz (AL-16). Danach `planViewStore.closeResultDialog()`, Fokus zurück auf den Auslöser.

**Begriffe (v0.25, Design v0.4.7, Cross-Check MAR-1902, D-1).**
- *Ergebnisbearbeitung besteht* heißt: Dieses Fenster hat für `planId/nodeId` einen Eintrag im `inputStore`. Das Fenster hält dann die Sperre (`mine`). Der Eintrag entsteht, wenn UI-004 **[v0.31]** im Bearbeiten-Modus öffnet („Edit result“, „Review AI draft“, Eingang eines KI-Entwurfs nach 2.10 „Ende“), und endet mit Speichern, „Discard draft“ oder dem Ende einer eigenen Zusammenfassung, während das Fenster den Knoten nicht zeigt (`planViewStore.showsNode` falsch, 2.10). **[v0.31]** Außerdem entsteht er mit einer Übernahme aus dem Chat (2.17) und endet beim Schließen von UI-004, wenn er unverändert ist (oben). Ein Eintrag heißt **nicht** „ungespeichert“; er kann leer oder unverändert sein.
- *Ungespeichert* ist, was eine neue Zusammenfassung ersetzen würde. Das ist genau dann der Fall, wenn mindestens eine Bedingung gilt: (a) `aiDraft !== null`: Der Knoten hat in der Instanz einen KI-Entwurf, auch wenn der Editor den gespeicherten Text zeigt (D-1, REQ-073 Regel 2); (b) `edit.basis === "ai_draft"`; (c) `edit.text.trim() !== ""` und `edit.text !== edit.originalText`.
- *Leer* heißt `text.trim() === ""`; *unverändert* heißt `text === originalText`, derselbe Vergleich wie bei „Discard draft“. Ein leeres Feld macht eine Ergebnisbearbeitung nicht ungespeichert (Bedingung (c) gilt nicht), auch nach Löschen eines gespeicherten Texts: Das gespeicherte Ergebnis bleibt gespeichert, und im Feld geht nichts verloren. Ein KI-Entwurf des Knotens (a) oder ein Eintrag aus einem KI-Entwurf (b) zählt trotzdem (Design v0.4.7 UI-010 und FLOW-005: „bei leerem Feld … startet die Anfrage direkt“; Auslegung AL-09 in 8.5, v0.25 überarbeitet, H-16).
- Einzige Stelle der Regel ist die reine Funktion `needsReplaceConfirmation(aiDraft, edit)` in `inputStore` (4.3). Sie liefert `true`, wenn etwas ungespeichert ist. **[v0.31]** `SummarizeAction` ruft sie in jeder Ansicht (UI-003, UI-004 im Lesen- und im Bearbeiten-Modus) mit dem Eintrag des Fensters für `planId/nodeId` auf; ohne Eintrag ist `edit = null`, dann zählt nur (a) (2.10 „Auslösen“, FIND-047). Bis v0.30 rief UI-003 sie immer mit `edit = null` auf, weil ein Knoten mit Eintrag UI-004 zeigte; seit „Öffnen eines Knotens“ (unten) zeigt er UI-003.
- *Beispiele* (2.2 mit gespeichertem Konzept „Hybrid-Suche“, ohne KI-Entwurf): „Edit result“ ohne Änderung → `false`; ein Wort ergänzt → `true`; ganzer Text gelöscht → `false`; mit KI-Entwurf in der Instanz in allen drei Fällen `true`. Knoten ohne Ergebnis, `basis: "empty"`: leeres Feld → `false`, „Erste Idee“ eingegeben → `true`. **[v0.31]** Der Ort ändert nichts: Eintrag „Hybrid-Suche, überarbeitet“, UI-004 mit „Close“ geschlossen, „Summarize with AI“ in UI-003 oder im Lesen-Modus → `true` (UI-010, F-SUM-20, F-SUM-21).

**Öffnen eines Knotens [v0.31]** (Design 0.5 UI-003 „Knoten mit Ergebnisbearbeitung öffnen“, UI-004 „Erneut öffnen“; löst die Öffnungsregel von v0.25 ab, nach der ein Knoten mit Eintrag UI-004 zeigte). Jeder Knoten öffnet UI-003, auch mit Eintrag im `inputStore`. Mit Eintrag zeigt die Ergebnis-Spalte statt des KI-Entwurf-Hinweises den Hinweis „Draft in this window“ (`Banner` `draft`, „You have unsaved changes to this result.“) mit „Continue editing“ (UI-004 im Bearbeiten-Modus) und „Discard draft“ (`DiscardDraftAction`); der Ergebnistext darunter bleibt das gespeicherte Ergebnis. Knotenaktionen und Chat bleiben erreichbar (A-UX-03 entfällt). UI-004 ist ein Dialog über UI-003 (`ResultEditor` in `ModalDialog` `l`), offen, solange `planViewStore.resultDialog` den gewählten Knoten nennt; jede Änderung der Auswahl, `startLoading` und `close` schließen ihn. Öffner: „Open result in large view“ (`read`); „Edit result“ und „Edit“ im Lesen-Modus (`edit`; ohne Eintrag erst `POST …/result-lock` mit `purpose: "edit"`, mit Eintrag ohne Anfrage); „Continue editing“; „Review AI draft“ (`purpose: "review_ai_draft"`); „Use in result“ (2.17); Eingang einer eigenen Zusammenfassung (2.10). Der Lesen-Modus zeigt den gespeicherten Text, mit Eintrag oben „You have unsaved changes to this result.“ mit „Continue editing“. Unter 1024 px stehen Editor und Vorschau hinter den Tabs „Edit“ und „Preview“ (React Aria `Tabs`, `useLayoutTier() === "narrow"`).

**Zustandsabbildung.**

| Zustand | Technisches Verhalten |
|---|---|
| UI-003 Result | `result` mit `StatusBadge`; leer → „No result yet.“ |
| UI-003 Rückfluss-Banner | `backflow.length` 1 → „Child <Nr> <Titel> was fixed…“, > 1 → „Children …“ |
| UI-003 Marke „Draft“ (Baum) | `TreeNodeDto.hasAiDraft` oder Eintrag im `inputStore` dieses Fensters |
| UI-003 Hinweis „There is an unsaved AI draft…“ | `aiDraft !== null` und `resultLock === "free"`; „Review AI draft“ holt die Sperre und öffnet UI-004 mit `basis: "ai_draft"`; **[v0.31]** mit `purpose: "review_ai_draft"` und Kennung, `409 ai_draft_gone` → `draft no longer available` (MSG-017, 2.17) |
| UI-003.permission | `resultLock === "other_window"`: MSG-011, „Edit result“/„Summarize with AI“ `aria-disabled`; ein KI-Entwurf wird nur lesend gezeigt (AC-REQ-071-08); „Check again“ → `GET …/result-lock` |
| UI-003 Hinweis „Draft in this window“ **[v0.31]** | Eintrag im `inputStore` dieses Fensters; „Continue editing“ und „Discard draft“ (Absätze oben); ersetzt die Wahl zwischen UI-003 und UI-004 beim Öffnen (v0.25) |
| UI-003 während einer Zusammenfassung des Knotens (v0.25 präzisiert, v0.27 Laufanzeige) | In jedem Fenster sind „Edit result“ und „Summarize with AI“ `aria-disabled`, und die Laufanzeige steht unter dem Kopf des Abschnitts (Design UI-003 Zeile „Summarize with AI“: „Ergebnis des Knotens in allen Fenstern nur lesbar“; so auf `main`). Seit v0.27 ist sie im auslösenden Fenster das Banner mit „Stop“ (`UI-003.summarizing`), in anderen Fenstern die Kurzform ohne „Stop“, bei server-down keine (2.10 „UI-003 während der Anfrage“). Antwortet `POST …/result-lock` trotzdem `409 result_locked {reason: "summary_running"}`, legt das Fenster keinen Eintrag an, und UI-003 bleibt. UI-004.disabled gibt es nur mit Eintrag (**[v0.31]** Bearbeiten-Modus, 2.5 „Öffnen eines Knotens“; den Lesen-Modus während der Anfrage regelt 2.10, AL-22); bis v0.24 nannte die Sequenz F-05 für diesen Fall UI-004.disabled |
| UI-004.default (Bearbeiten; **[v0.31]** Dialog `l`) | Sperre `mine`, Editor aus `inputStore`, Vorschau daneben (unter 1024 px Tabs). Marke „AI draft, not saved yet“, „Unsaved changes“ bzw. „New result, not saved yet“ nach Eintrag; bei `adoptedFrom` Metazeile „Started from the message of <Uhrzeit>“ (2.17). Fußleiste in dieser Tab-Reihenfolge (Design 0.5): „Summarize with AI“ (`SummarizeAction`), „Discard draft“ (`DiscardDraftAction`), „Close“, „Save as concept“, „Save as fixed plan“ |
| UI-004.default (Lesen) **[v0.31]** | gespeicherter Text, Metazeile „Saved <Uhrzeit>“, Rückfluss-Hinweis; „Edit“, „Summarize with AI“, „Close“; Fokus auf dem Schließen-Kreuz; mit Eintrag oben „You have unsaved changes to this result.“ mit „Continue editing“ |
| UI-004.empty | `basis: "empty"` (Start bei „No result yet“); „Summarize with AI“ startet bei leerem Feld ohne UI-010 (2.10) |
| UI-004.loading | `POST …/results` läuft |
| UI-004.validation | Inhalt leer nach Trimmen (Client) bzw. `422` |
| UI-004.error | `500 save_failed` bzw. `500 internal_error` → MSG-002; `404` → MSG-004; `409 plan_read_only` → MSG-005; aus „Summarize with AI“ zusätzlich MSG-001, MSG-003 und MSG-016 (2.10, v0.25); Text bleibt |
| UI-004.disabled | Eine Zusammenfassung dieses Knotens läuft (`windowStore.summaryRunningIn`, v0.25): Feld nur lesbar, alle Aktionen `aria-disabled`, Laufanzeige-Banner mit „Stop“, Strg/Cmd+S ohne Wirkung; Einzelheiten, Ende und Fokus in 2.10 |
| UI-004.read-only | `readOnly` gesetzt: Editor nur lesbar, Speichern/Verwerfen deaktiviert |
| UI-004.server-down | Abschnitt 2.2 |
| UI-004.permission | UI-004 öffnet nicht im Bearbeiten-Modus; `POST …/result-lock` → `409 other_window` → UI-003.permission; **[v0.31]** der Lesen-Modus bleibt erreichbar, „Edit“ `aria-disabled` mit „being edited in another window“ |
| UI-004 `permission (Entwurf verworfen)` **[v0.31]** | `409 ai_draft_gone` aus „Discard draft“: MSG-017 im Dialog, Text kopierbar, „Save as …“ und „Discard draft“ deaktiviert; „Close“ entfernt den Eintrag, gibt die Sperre frei und lädt den Knoten neu. Beim Öffnen und Speichern nicht erreichbar (AL-18) |
| UI-004.success | `201` → Editor schließt, Eintrag im `inputStore` entfernt, Toast „Saved as concept“ / „Saved as fixed plan“; **[v0.31]** Markierung „New“ nach 2.17 |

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

**Bearbeitungssperre eines Ergebnisses** (Werte `free`, `held`, `releasing`; die Sicht `summary_running` ist ein eigenes Kennzeichen der laufenden Anfrage, Abschnitt 2.10). **[v0.31, H-33]** Das haltende Fenster holt die Sperre erneut, z. B. bei jeder Übernahme (`held → held`, „Sperre holen nach Zweck“); jede Antwort mit `409` vergibt keine Sperre und ändert nichts.

```mermaid
stateDiagram-v2
  [*] --> free
  free --> held: POST result-lock<br/>[keine Zusammenfassung läuft]
  held --> held: POST result-lock desselben Fensters<br/>(edit, review_ai_draft, adopt)
  held --> free: POST results erfolgreich oder DELETE result-lock
  held --> free: Knoten gelöscht
  held --> releasing: SSE-Strom des Fensters endet
  releasing --> free: 2 s vergangen
```

**Prüfhinweise:** AC-REQ-003-01 bis -03 (Bereich schreibgeschützt), AC-REQ-042-01/-02, AC-REQ-043-01, AC-REQ-044-01/-02, AC-REQ-045-01 (drei Versionsdateien), AC-REQ-046-01 bis -05 (Zeitpunkte mit `Clock`-Stub), AC-REQ-071-03 und -05 bis -08 (zwei Browser-Kontexte), AC-REQ-073-01/-02/-05; seit v0.25 Unit-Test `needsReplaceConfirmation` mit allen Beispielen aus „Begriffe“; AC-REQ-073-02 beim erneuten Öffnen **[v0.31]** mit F-DIS-02 (bis v0.30 F-SUM-07: Öffnen in UI-004). **[v0.31]** AC-REQ-073-08 bis -10, AC-REQ-071-09 (F-DIS-01 bis F-DIS-05 in 6); Unit-Test `needsDiscardConfirmation`; Integration `result-service.test.ts` für alle Zwecke von `POST …/result-lock` und die Prüfungen von `DELETE …/result-lock`, **[v0.33, N-31]** auch Sicht `free` mit der Kennung des aktuellen KI-Entwurfs: `200`, KI-Entwurf entfernt. AC-REQ-073-03 mit Eintrag aus UI-003 und aus UI-004 im Lesen-Modus: F-SUM-20, F-SUM-21 (2.10, FIND-047).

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
- **[v0.33, N-33]** *Halten:* `reply` mit `holdAfter: n` (1 ≤ n ≤ `parts`) und `releaseFile` (absoluter Pfad), nur beide zusammen, sonst lehnt `checkScenario` die Datei ab: Nach dem n-ten Teil wartet `fake-claude`, bis die Datei existiert (Prüfung alle 100 ms), liefert dann die übrigen Teile und endet wie sonst. Für E2E-Tests, deren Schritte während eines Laufs fallen müssen; kein mitgeliefertes Szenario nutzt es. Unit-Tests in `test/unit/fake-claude.test.ts`.
- Mitgelieferte Szenarien (`tools/fake-claude/scenarios.mjs`): `demo` (5 Teile à 300 ms, Markdown-Antwort mit Überschrift, Liste, Tabelle, Code, Link; bei Aufgabe „suggest“ drei Vorschläge; bei „summarize“ ein Markdown-Entwurf), `parts_5x2s`, `slow_10s`, `network_after_2`, `usage_limit`, `usage_limit_after_30s`, `provider_error`, `exit_unexpected`, `protocol_garbage`, `hang`, `not_authenticated`, `session_unknown_then_ok`, `session_unknown_then_usage_limit` (v0.9: erster Lauf `session_unknown`, zweiter `usage_limit`), `version_old`, `suggest_empty`, `suggest_missing_title`, `summary_empty`, `slow_60s`, `timestamps` (schreibt Eingangs- und Lieferzeitpunkte für REQ-054). `agent_not_found` entsteht über `RAMIFOLD_CLAUDE_CMD=/nicht/vorhanden`.
- Fehlertexte im simulierten Claude Code sind die Beispieltexte aus den Mustern oben (z. B. `"Invalid API key · Please run /login"`).

**Prüfhinweise:** Unit: `buildClaudeArgs` (keine Schreib- oder Ausführwerkzeuge, AC-REQ-024-03; WebSearch/WebFetch freigegeben, AC-REQ-022-02; v0.9: Argumentliste und Einstellungsinhalt für `new`, `resume` und `fork` bis auf `--resume <id>` bzw. `--resume <id> --fork-session` am Ende identisch; ungültige `sessionId` wird nie übergeben), `StreamJsonParser`, `classifyAgentFailure` (je Regel). v0.14 (N-07, N-08): `runFiles` liefert genau `<requestId>.settings.json` (Einstellungsinhalt wie oben) und `<requestId>.context.md` (Kontexttext), ohne Ein- und Ausgabe; ungültige `requestId`, ungültige `sessionId` und `fork` ohne Fähigkeit werfen synchron in `runFiles` und `start`, bevor ein Prozess entsteht; `done` wird in keinem Szenario verworfen, `failed` trägt `exitCode` und `signal`; `LocalStateFiles.writeRunFiles` mit injiziertem `ENOSPC` und mit `local/tmp` als Link (`ELOOP`) wirft den Schreibfehler, unzulässige Namen (`../x`, `a/b`, andere `requestId`) werden abgewiesen, `deleteRunFiles` löscht nur `<requestId>.*`. Integration Koordinator (T-10): Schreibfehler → `500 save_failed {cause: "disk_full"}`, Platz frei, keine Aufzeichnung von `fake-claude`, keine Datei in `local/tmp/`, ein Eintrag `save_failed`. Integration Adapter (T-07): Der Test schreibt die Dateien aus `runFiles` selbst nach `local/tmp/` und startet dann; Inaktivitätsgrenze mit Teilen in kürzerem Abstand als die Grenze und längerer Gesamtdauer → `complete` (CR-174-03). Integration: `AgentGateway` gegen jedes Szenario, Inaktivitätsgrenze mit 200 ms, Abbruch, Versionsprüfung mit Wiederholung nach „zu alt“ ohne Neustart (AC-REQ-004-*), REQ-054 mit `timestamps` (50 Anfragen). v0.20 (N-18), Unit `ai-request-coordinator.test.ts` mit offenen Promises als Haken: (1) `stopForShutdown()`, während `ensureAvailable` (Schritt 5) offen ist: `stopForShutdown()` erfüllt sich erst, nachdem `ensureAvailable` erfüllt ist. Danach gilt: `run` nicht aufgerufen, `deleteRunFiles(requestId)` aufgerufen, `running` ist `null`, genau ein Bericht `ai_request_failed` mit `cause: "instance_stopped"` und ohne `detail`, weder `aiRequestStarted` noch `aiRequestFinished`, `finish` nicht aufgerufen, und das Promise von `start()` ist nach einem weiteren Makrotask noch offen. (2) Dasselbe für eine Art mit `saveBefore`: `saveBefore` wurde aufgerufen, die Frage ist also gespeichert. (3) `start()` nach `stopForShutdown()`, ohne und mit laufender Anfrage: kein Platz belegt, kein `409 ai_request_running`; `assertConfirmed`, `saveBefore`, `prepare`, `runFiles` und `run` nicht aufgerufen, kein Bericht, Promise offen. (4) `assertConfirmed` wirft `consent_required`, nachdem das Beenden begonnen hat: `start()` verwirft wie bisher, der Platz ist frei, und `stopForShutdown()` erfüllt sich danach. (5) Laufende Anfrage: unverändert `abort("instance_stopped")` und Warten auf das Ende. N-19: Der Integrationstest „Schreibfehler“ prüft im Eintrag `save_failed` schon `detail: "ENOSPC"` (PR #208); es ist kein neuer Test nötig.

**Ende-Banner der vorigen eigenen Anfrage [v0.31]** (Entscheidung MAR-2119 zu #315; Auslegung AL-14). Sendet ein Fenster eine neue eigene KI-Anfrage für einen Knoten („Send“, „Send again“, „Suggest sub-items“, „Summarize with AI“, aus UI-003 oder UI-004), verschwinden die Ende-Banner seiner vorigen eigenen Anfrage in diesem Knoten **beim Absenden**, nicht erst mit der `202`: MSG-007, MSG-009, MSG-015 und MSG-016 (`windowStore.summaryFailure`). „Beim Absenden“ heißt: nach den Prüfungen im Fenster (read-only, server-down, laufende Anfrage → MSG-003) und nach „Continue“ in UI-009, unmittelbar vor dem `POST`, an derselben Stelle, an der MSG-002 und MSG-003 eines früheren Versuchs schon bisher verschwinden. Scheitert der `POST`, zeigt das Fenster dessen Banner (MSG-001 bis MSG-005); endet die neue Anfrage mit Fehler, ihr eigenes Ende-Banner. Unverändert: Offene Vorschläge und Karteneingaben verschwinden erst mit der `202` (2.9 „Lebensdauer“). Zuständig: `WorkspaceScreen` hält diese Zustände und setzt sie in `onOwnRequestSubmitting(planId, nodeId)` zurück; `ChatComposer` (Send, Suggest sub-items), `ChatSection` („Send again“) und `SummarizeAction` rufen es vor dem `POST` (4.3). Prüffall F-BAN-01 (6). Kein neuer Zustand und kein neuer Text: Das Design trennt `UI-005.loading` und `UI-005.error`; ein Fehlerbanner neben „AI running“ ist kein entworfener Zustand.

### 2.7 F-07 Chat

**Komponenten:** `chat-routes`, `PlanService`, `ChatService`, `projectChat`, `AiRequestCoordinator`, `planSession`, `selectHistoryMessages`, `AreaStore` (`ChatFile`, Sitzungen), `WindowHub`; web-ui `ChatSection`, `ChatMessageView`, `ChatComposer`, `windowStore` (Live-Teile); seit v0.31 `isSubmitKey` und `UseInResultAction` an KI-Antworten (2.17).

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

**Eingabe und Senden [v0.31]** (Design 0.5 UI-003 „Message“, A-UX-24; löst Strg/Cmd+Enter ab). In `ChatComposer` sendet Enter ohne Umschalt-, Strg-, Alt- und Meta-Taste; Umschalt+Enter macht eine neue Zeile (Standard des Browsers). Während einer Eingabe mit Eingabehilfe (IME) sendet Enter nie: `isSubmitKey(event, "enter")` ist falsch, wenn `event.isComposing` gesetzt ist oder `event.keyCode === 229`, weil Safari die Taste, die die Komposition beendet, mit `isComposing === false` meldet (Baseline v0.10 Abschnitt 6). Unter dem Feld steht „Enter sends, Shift+Enter adds a line.“. Bei leerem Feld ist „Send“ `aria-disabled` und Enter ohne Wirkung. Dieselbe Funktion nutzen UI-002 und UI-006 (`"enter"` im einzeiligen Feld, `"mod_enter"` = Strg/Cmd+Enter im mehrzeiligen) und UI-005 (`"mod_enter"`, 2.9). Ende-Banner: Regel in 2.6. Banner der Chat-Spalte (MSG-002, MSG-003, MSG-009, MSG-015 und das Banner von MSG-007) rendert `ChatComposer` direkt über seiner Aktionszeile „Suggest sub-items / Show context“ (K-02); MSG-001 steht im Banner-Streifen (2.19).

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
| Knoten gelöscht | nichts (Datei und Sitzungseintrag gelöscht) | `failed`, `reason: "node_deleted"` | MSG-004, falls das Fenster den Knoten zeigt (`planViewStore.showsNode`, 2.10; v0.25 überarbeitet). Einheit (v0.30, FIND-045): `WorkspaceScreen` ruft beim Ende der eigenen Chat-Anfrage `planViewStore.nodeGone(planId, nodeId)` auf, ohne den Baum neu zu laden, wie bei „Send“ (2.4 N-28); Zustand und Banner wie dort, höchstens ein MSG-004-Banner. Auslöser ist nur `reason: "node_deleted"`, nicht die `404` eines anderen Ladevorgangs (2.4 „Nicht Teil dieses Absatzes“) |
| Änderung von außen erkannt | ab Erkennung nichts, auch kein Sitzungseintrag | `failed`, `cause: "external_change"`, `saved: false` | Marke „not saved“ (MSG-012), Zustand read-only (MSG-005) |

**[v0.33, N-33]** *Übergang im auslösenden Fenster:* Bis die Antwort des Neuladens da ist, zeigt es die Antwort mit dem bisher gezeigten Text weiter, ohne Laufanzeige und ohne „Stop“; sie verschwindet nicht (Design UI-003 „Send“, „Stop“). Gilt für `complete`, `aborted` und `incomplete`; andere Fenster unverändert (CC-07, DER-44-03). Einheiten: `windowStore`, `ChatSection`. Prüfung: E2E mit verzögerter Antwort auf `GET …/nodes/:nodeId`.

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
| UI-003.disabled | `windowStore.aiRequest !== null`: Send, Suggest, Summarize `aria-disabled`, Aktivieren zeigt MSG-003 mit `nodeNumber`/`nodeTitle`; Text leer: Send `aria-disabled` ohne Meldung; **[v0.31]** „Use in result“ bleibt bedienbar, außer bei einer Zusammenfassung desselben Knotens (2.17) |
| UI-003 „Use in result“ **[v0.31]** | 2.17 |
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

**Komponenten:** `suggestion-routes`, `PlanService`, `SuggestionService`, `parseSuggestions`, `SuggestionStore`, `AiRequestCoordinator`, `planSession`, `TreeEditService`; web-ui `SuggestionsPanel` (seit v0.31 als Dialog), `ChatComposer` („Show suggestions (n)“).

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

**Dialog UI-005 [v0.31]** (Design 0.5 UI-005, A-UX-26; REQ-039 Klarstellung, AC-REQ-039-03). `SuggestionsPanel` ist ein `ModalDialog` `m` „Suggested sub-items for <Nr> <Titel>“, Anfangsfokus auf dem Titel. Es öffnet im auslösenden Fenster nach `complete`, wenn es den Knoten zeigt, und über „Show suggestions (n)“ neben „Suggest sub-items“, solange `NodeDetailDto.suggestions` nicht leer ist. Beim Öffnen sind alle Vorschläge markiert; die Markierung ist Zustand des Dialogs, nicht des `inputStore`. „Add selected (n)“ (auch Strg/Cmd+Enter) sendet `POST …/suggestions/accept` mit genau den markierten Vorschlägen in der Reihenfolge der Liste, Felder aus dem `inputStore`; nicht markierte bleiben offen (REQ-039). Ungültiger Titel unter den markierten → nichts gesendet, Fokus auf das erste ungültige Feld, „Fix the titles marked above to add the selection.“; bei `n = 0` ist die Schaltfläche `aria-disabled`. Enter im Feld „Title“ bewirkt nichts. „Select all“ (Checkbox mit `aria-checked="mixed"` und „<k> of <n> selected“), „Discard“ je Vorschlag (`IconButton` mit `discard`, Name und Tooltip „Discard“; ohne Rückfrage, Fokus auf den nächsten), „Discard all“ (Rückfrage `s` „Discard all suggestions?“ nur bei geänderten Vorschlägen, danach schließt der Dialog), „Close“, Kreuz und Esc behalten alle offenen Vorschläge (REQ-037). Nach `201` Statusmeldung „Added <n> sub-items“; ist nichts mehr offen, schließt der Dialog mit Toast „No suggestions left“. MSG-009 und MSG-015 stehen in der Chat-Spalte, nicht im Dialog; die Regel zu Ende-Bannern aus 2.6 gilt. Endpunkte unverändert.

**Lebensdauer** offener Vorschläge: bis Übernahme oder Verwerfen, neue Anforderung, Löschen des Knotens oder Beenden von Ramifold. Eine neue Anforderung verwirft alle offenen Vorschläge des Knotens **sofort**, sobald der Server sie annimmt (`202`), auch geänderte Karten, ohne Rückfrage und ohne Dialog (REQ-037; Design v0.3.1, KL-05, UI-005, FLOW-004). `web-ui` löscht dabei die Karteneingaben des Knotens im `inputStore`.

**Zustandsabbildung.**

| Zustand | Technisches Verhalten |
|---|---|
| UI-005.loading | Anfrage `kind: "suggest"` läuft: Laufanzeige im Knoten (UI-003), Panel noch nicht sichtbar |
| UI-005.default | `NodeDetailDto.suggestions` nicht leer; nach `ai_request_finished complete` lädt das auslösende Fenster den Knoten und öffnet das Panel (**[v0.31]** den Dialog, alle markiert) |
| UI-005.empty | Liste leer nach Übernehmen/Verwerfen → Panel (**[v0.31]** Dialog) schließt, Toast „No suggestions left“ |
| UI-005.error | `failed` mit `unusable_result` → MSG-009; `failed` mit anderer Ursache → MSG-015 mit Ursachen-Kurztext, kein „Send again“; bei Ursache `not_authenticated` die Variante mit dem Schritt zur Anmeldung als Schlusssatz statt „Try again.“ (Design v0.4.6, H-01, AC-REQ-004-03); `aborted` („Stop“) → kein Banner; `409 agent_unavailable` → MSG-001; `409 ai_request_running` → MSG-003 |
| UI-005.validation | `titleRule` im Client je Karte; `422` gleich |
| UI-005.disabled / .permission | während `accept` „Accepting…“ (**[v0.31]** „Adding…“), Buttons deaktiviert |
| UI-005.success | `201` → Statusmeldung „Added <Nr> <Titel>“ (**[v0.31]** „Added <n> sub-items“) |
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
  P->>W: Add selected (n)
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

**Prüfhinweise:** AC-REQ-037-01 bis -03 (-01 zusätzlich als Abzweigung, F-FORK-01), AC-REQ-038-01/-02, AC-REQ-039-01/-02, **[v0.31]** AC-REQ-039-03 und der Dialog (F-UI5-01 in 6), AC-REQ-040-01/-02, AC-REQ-028-04, AC-REQ-004-03 (Szenario `not_authenticated` bei „Suggest sub-items“: MSG-015 genau im Wortlaut von Design v0.4.6), AC-REQ-069-03; Unit `parseSuggestions` (Codeblock, leeres Array, fehlender Titel, Zusatztext).

### 2.10 F-10 Zusammenfassung und KI-Entwürfe

**Komponenten:** `summary-routes`, `ai-request-routes` (Abbruch, 2.6; v0.27), `PlanService`, `SummaryService`, `AiDraftStore`, `EditLockRegistry`, `AiRequestCoordinator`, `planSession`; web-ui `SummarizeAction` (v0.25), `ResultSection`, `ResultEditor`, `ReplaceDraftDialog`, `inputStore` (`needsReplaceConfirmation`, v0.25), `windowStore` (eigene Anfragen, v0.25), `ownSummaryEnd` (v0.25), `planViewStore` (`showsNode`, `close`; v0.25 überarbeitet), `WorkspaceScreen`, `Banner`.

**Endpunkt.** `POST /api/plans/:planId/nodes/:nodeId/summary/request` mit `{replaceConfirmed: boolean}` → `202 {requestId}`; Format unverändert. Zusätzliche Vorbedingungen (Schritt 2 in Abschnitt 2.6), **Serverregel nach Option E (v0.25, Cross-Check MAR-1902):** Jede Seite prüft, was sie selbst kennt.
1. Sperre `other_window` → `409 result_locked {reason: "other_window"}` (REQ-071).
2. Ein KI-Entwurf besteht und `replaceConfirmed` ist nicht `true` → `409 replace_confirmation_required` (REQ-073 Regel 2). So bleibt der KI-Entwurf auch dann geschützt, wenn das Fenster ihn noch nicht kennt.
3. Hält **dieses** Fenster die Sperre (`mine`, also eine Ergebnisbearbeitung), ist das **kein** Grund für ein `409`. Den Text der Bearbeitung kennt nur das Fenster (2.0 „Fenster-lokale Eingaben“); deshalb entscheidet nur das Fenster, ob sie ungespeichert ist und UI-010 braucht (`needsReplaceConfirmation`, 2.5 „Begriffe“).

`web-ui` sendet `replaceConfirmed: true` nur nach „Summarize and replace“ in UI-010, sonst `false`. Bis v0.24 verlangte Regel 3 bei eigener Sperre ebenfalls `replaceConfirmed: true`. Bei einem Direktstart aus UI-004 hält das Fenster aber immer die Sperre, der Server hätte ihn also abgewiesen. Verworfen (Option A): die alte Regel behalten und bei „nichts Ungespeichertes“ trotzdem `true` senden. Damit schaltete ein Fenster mit veralteter Sicht auch den Schutz des KI-Entwurfs aus Regel 2 ab.
*Stand auf `main` (Codeabgleich, `983ffdd`):* `SummaryService` prüft schon nur Regel 2; `web-ui` öffnet UI-010 über `ResultSection` (#132, PR #241). Regel 1 kommt mit der Fenstersperre (#136, 2.5); #136 fügt für `mine` keine Prüfung hinzu.

**Auslösen (`SummarizeAction`, v0.25, Design v0.4.7 UI-003, UI-004, UI-010, FLOW-005).** Die Schaltfläche „Summarize with AI“ (Symbol `summarize`, Text sichtbar) steht in UI-003 im Abschnitt „Result“ (`ResultSection`) und in UI-004 in der Fußleiste (`ResultEditor`; **[v0.31]** nach Design 0.5 vor „Discard draft“, bis v0.30 rechts daneben). Beide hängen dieselbe Einheit `SummarizeAction` ein. Sie erhält den Knoten und `aiDraft` aus `NodeDetailDto`. **[v0.31]** `edit`, den Eintrag des Fensters für `planId/nodeId`, liest sie selbst aus dem `inputStore`, in jeder Ansicht gleich: UI-003 (mit Eintrag steht dort der Hinweis „Draft in this window“), UI-004 im Lesen-Modus (mit Eintrag „You have unsaved changes to this result.“) und im Bearbeiten-Modus; ohne Eintrag ist `edit = null`. Die einhängende Ansicht reicht `edit` nicht durch (FIND-047). Bis v0.30 galt „in UI-003 immer `null`, weil ein Knoten mit Eintrag UI-004 zeigt“; seit 2.5 „Öffnen eines Knotens“ zeigt er UI-003. Ablauf beim Aktivieren:
1. *Keine Anfrage:* Die Schaltfläche ist `aria-disabled` und fokussierbar, wenn das Vorhaben read-only ist (MSG-005 steht schon) oder das Fenster server-down ist; das Aktivieren bewirkt dann nichts. Server-down geht dem folgenden Fall vor: `windowStore.aiRequest` kann nach server-down gesetzt bleiben (2.2), das Aktivieren zeigt trotzdem nichts, auch kein MSG-003 (Design UI-003 `server-down`: „es erscheint keine Einzelfehlermeldung je Aktion“; v0.29, N-29). Läuft eine KI-Anfrage der Instanz (`windowStore.aiRequest !== null`), auch die Zusammenfassung dieses Knotens (UI-004.disabled, unten), ist sie ebenfalls `aria-disabled`, und das Aktivieren zeigt MSG-003 (wie UI-003.disabled, 2.7; Design UI-004 `disabled`: „‚Summarize with AI‘ erklärt per MSG-003“). Eine zweite Anfrage vor der Antwort auf die erste verhindert die Einheit selbst (Doppelklick).
2. *Datenabfluss-Hinweis:* Ist er nicht bestätigt (`consentConfirmed === false`), öffnet UI-009 im Bestätigungsmodus, und die Aktion „Summarize with AI“ wird gemerkt (2.11). „Continue“ → weiter mit Schritt 3; „Cancel“/ESC → nichts. UI-009 kommt also **vor** UI-010 (Design: „davor UI-009 (wie bei Send)“).
3. *Dialogregel:* `needsReplaceConfirmation(aiDraft, edit)`. Ist das Ergebnis `true`, öffnet UI-010 (`ReplaceDraftDialog`) mit dem Fokus auf „Keep my draft“. „Summarize and replace“ → Schritt 4 mit `replaceConfirmed: true`; „Keep my draft“/ESC → keine Anfrage, nichts ändert sich (AC-REQ-073-03). Ist das Ergebnis `false`, folgt Schritt 4 sofort mit `replaceConfirmed: false` (Direktstart): bei leerem Feld (UI-004.empty oder geleertes Feld) und bei unverändertem Text ohne KI-Entwurf des Knotens.
4. *Anfrage:* **[v0.31]** zuerst `onOwnRequestSubmitting(planId, nodeId)` (Ende-Banner, 2.6), dann `POST …/summary/request`. Auf `202` folgt `windowStore.ownRequestStarted(requestId, {kind: "summarize", planId, nodeId})`; die Ansicht bleibt (UI-004 im Zustand `disabled`; UI-003 im Zustand `summarizing`, Absatz „UI-003 während der Anfrage“ unten, v0.27).
5. *Rückfälle:* `409 consent_required` → UI-009 wie in Schritt 2. `409 replace_confirmation_required` (KI-Entwurf, den das Fenster noch nicht kannte) → UI-010 wie in Schritt 3, danach mit `replaceConfirmed: true`.
6. *Andere Fehler* zeigt die Ansicht als Banner (UI-003.error bzw. UI-004.error, Zuordnung 2.0): `409 ai_request_running` → MSG-003; `409 agent_unavailable` → MSG-001; `409 plan_read_only` → MSG-005 (Zustand read-only); `404 node_not_found` (Knoten in einem anderen Fenster gelöscht) → MSG-004; `500 save_failed` (Dateien des Laufs, 2.6) und `500 internal_error` → MSG-002; Netzwerkfehler → server-down (MSG-013); `409 result_locked other_window` → MSG-011 (**[v0.31]** nur ohne Eintrag, siehe unten; bis v0.30 „nur aus UI-003“). Die Fehlerspalte der Aktion im Design nennt MSG-004 und MSG-002 nicht. Beide gibt es aber als Zustand UI-004.error, das Design muss sich dafür nicht ändern (Cross-Check MAR-1902, Hinweis). Der Eintrag im `inputStore` bleibt in jedem Fall unverändert.
7. *Fokus:* Schließt UI-010 (jede Wahl) oder UI-009, geht der Fokus zurück auf „Summarize with AI“ der Ansicht, aus der der Dialog geöffnet wurde. Dafür hält `SummarizeAction` die Referenz auf ihre Schaltfläche. Nach dem Start bleibt der Fokus dort; die Schaltfläche ist dann `aria-disabled`, aber fokussierbar. „Stop“ bekommt den Fokus nicht automatisch, damit Enter am Auslöser nicht sofort abbricht (Design v0.4.8); er ist der nächste Tab-Stopp. Den Fokus nach dem Ende regelt der Absatz „Wer was tut“ unter der Tabelle „Ende im auslösenden Fenster“.

**Mit Eintrag kommt kein `409 result_locked other_window`** (Cross-Check MAR-1902, Frage 4; **[v0.31]** bis v0.30 „Aus UI-004 …“; seit v0.31 öffnet der Lesen-Modus von UI-004 auch ohne Sperre, und UI-003 kann einen Eintrag haben). Ein Eintrag entsteht erst nach `POST …/result-lock` mit `mine` (2.5). Die Sperre endet nur durch Speichern, „Discard draft“, Löschen des Knotens oder 2 s nach dem Ende des SSE-Stroms; danach ist das Fenster endgültig server-down (2.2). Eine Zusammenfassung ändert die Sperre nicht, `summaryRunning` ist ein eigenes Kennzeichen. Mit Eintrag braucht die Ansicht deshalb MSG-011 nicht; ohne Eintrag (UI-003, UI-004 im Lesen-Modus) zeigt sie es als Banner (Schritt 6). Wurde der Knoten in einem anderen Fenster gelöscht, kommt `404 node_not_found` (MSG-004). Das gilt ab #136; bis dahin gibt es keine Fenstersperre (Stand auf `main`, oben).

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
- server-down hat Vorrang (2.2, v0.27 nach Design v0.4.8): MSG-013; das Laufanzeige-Banner verschwindet mit der Erkennung, wie in UI-003 (AL-12); alle Aktionen sind `aria-disabled`; das Feld bleibt nur lesbar und markierbar, der Text unverändert. Bis v0.26 blieb das Banner mit deaktiviertem „Stop“ stehen. An der Stelle des Banners steht wieder der Entwurfshinweis wie vor der Anfrage, in derselben Variante wie vor dem Start („AI draft, not saved yet“, „Unsaved changes“ bzw. „New result, not saved yet“; `Banner` `info`, 2.16), denn der Eintrag im `inputStore` bleibt während der Anfrage unverändert. `windowStore.summaryRunningIn` und `windowStore.aiRequest` bleiben nach server-down gesetzt, weil kein `ai_request_finished` mehr kommt (2.2). Deshalb zeigt `ResultEditor` das Laufanzeige-Banner nur, wenn `summaryRunningIn(planId, nodeId)` wahr und `windowStore.connection !== "server_down"` ist, sonst den Entwurfshinweis. Das Aktivieren von „Summarize with AI“ zeigt dann nichts, auch kein MSG-003 („Auslösen“ Schritt 1). Den Fokus setzt `SummarizeAction` wie in UI-003 nur, wenn er mit dem Banner verloren ging („Wer was tut“ unten). Alles seit v0.29 (N-29, FIND-043, AL-13; Design UI-004 `server-down` und `disabled`: „Zustände `read-only` und `server-down` wie dort“).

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

**UI-004 im Lesen-Modus während der Anfrage [v0.31, AL-22, FIND-047].** **[Revision 4]** Im Design ist das der Zustand `UI-004.read-running` (seit `8a25ab5`). Den Lesen-Modus während einer Zusammenfassung des Knotens erreicht der Planer mit „Summarize with AI“ im Lesen-Modus oder mit „Open result in large view“ während der Anfrage. Er zeigt das gespeicherte Ergebnis wie UI-003 (Design UI-004 Zeile „Lesen-Modus“) und deshalb oben im Dialog, über dem Text, dieselbe Laufanzeige wie die Ergebnis-Spalte nach der Tabelle „UI-003 während der Anfrage“: eigene Anfrage Banner `running` mit `UI-003.summaryRunning` und „Stop“ (`onStop` von `WorkspaceScreen`, wie in UI-004.disabled), Anfrage eines anderen Fensters Kurzform, server-down keine. Der Dialog bleibt im Lesen-Modus. „Edit“ und „Summarize with AI“ sind `aria-disabled` und fokussierbar; nur „Summarize with AI“ zeigt MSG-003, „Edit“ bewirkt nichts (wie „Edit result“ in `UI-003.summarizing`). Ein Hinweis „You have unsaved changes to this result.“ bleibt; „Continue editing“ öffnet den Bearbeiten-Modus im Zustand `disabled`. „Close“ bleibt bedienbar, die Anfrage läuft weiter (Design UI-004 `disabled`). Das Ende regelt die Tabelle „Ende im auslösenden Fenster“: `complete` wechselt in den Bearbeiten-Modus mit dem KI-Entwurf (`openResultDialog(…, "edit")`), `failed` zeigt MSG-016 als Banner im Dialog, `aborted` kein Banner; den Fokus setzt `SummarizeAction` wie in UI-004 („Wer was tut“).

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
| `complete` | *Mit Eintrag* (Sperre `mine`; **[v0.31]** gestartet aus UI-003, aus UI-004 im Lesen- oder im Bearbeiten-Modus; bis v0.30 „Start aus UI-004“): KI-Entwurf laden (`GET …/nodes/:nodeId`). Der Eintrag wird zu `{text: content, basis: "ai_draft", aiDraftId: draftId, originalText: content}`, danach `planViewStore.setNode`. *Ohne Eintrag* (**[v0.31]** gestartet aus UI-003 oder aus UI-004 im Lesen-Modus; bis v0.30 „Start aus UI-003“): zuerst die Sperre holen (`POST …/result-lock`), dann laden (`GET …/nodes/:nodeId`), damit `resultLock` im Detail den Stand nach dem Versuch zeigt. Bei `200` legt das Fenster den Eintrag ebenso an, danach `planViewStore.setNode`. Folge: UI-004 (**[v0.31]** als Dialog: `planViewStore.openResultDialog(planId, nodeId, "edit")`, auch wenn er vorher geschlossen war) mit „AI draft, not saved yet“; `ResultEditor` wird neu eingehängt, weil sein Schlüssel `aiDraftId` enthält, und der Fokus geht ins Feld. Antwortet `POST …/result-lock` mit `409 result_locked`, legt das Fenster keinen Eintrag an. `setNode` mit dem geladenen Detail zeigt dann bei `other_window` UI-003.permission (MSG-011) und bei `summary_running` UI-003 mit Laufanzeige (2.5). *Sonderfälle:* Hat das Detail keinen KI-Entwurf mehr (nur möglich, wenn ein anderes Fenster ihn vor dem `POST …/result-lock` übernommen hat), gibt das Fenster eine eben geholte Sperre frei (`DELETE …/result-lock {discardAiDraftId: null}`) und legt keinen Eintrag an; ein vorhandener Eintrag bleibt unverändert. `404` → nichts (Knoten gelöscht, 2.4). Zeigt das Fenster den Knoten nach dem Laden nicht mehr, legt es keinen Eintrag an oder entfernt ihn und gibt die Sperre frei wie rechts | *Mit Eintrag:* Eintrag entfernen und die eigene Sperre freigeben (`DELETE …/result-lock {discardAiDraftId: null}`). Ein Fehler wird nicht angezeigt; der Server gibt die Sperre spätestens mit dem Fensterende frei. *Ohne Eintrag*: nichts. Das Fenster sendet weder `POST …/result-lock` noch `GET …/nodes/:nodeId`. Beim nächsten Öffnen zeigt der Knoten UI-003 mit „There is an unsaved AI draft for this node.“ (`aiDraft !== null`, `resultLock === "free"`), und andere Fenster sind nicht gesperrt (REQ-071) |
| `failed`, `reason: null` (auch `unusable_result`) | Eintrag unverändert; MSG-016 als Banner der Ansicht (UI-004.error oben im Arbeitsbereich bzw. UI-003.error), `role="alert"`; in UI-004 **[v0.31]** im Bearbeiten-Modus wieder bearbeitbar mit dem Entwurfshinweis wie vor der Anfrage (AC-REQ-073-06), im Lesen-Modus ohne Laufanzeige (AL-22); Fokus in UI-004 auf „Summarize with AI“, in UI-003 nur, wenn er verloren ging (v0.27, „Wer was tut“) | Eintrag unverändert, keine Meldung; der Knoten öffnet später wie vorher; **[v0.31]** mit Eintrag UI-003 mit „Draft in this window“, „Continue editing“ zeigt den unveränderten, bearbeitbaren Text (bis v0.30: UI-004) |
| `aborted` („Stop“) | Eintrag unverändert, kein Banner, wieder bearbeitbar (AC-REQ-073-07); in UI-003 Ergebnis wie vor der Anfrage, das Banner von `UI-003.summarizing` verschwindet (AC-REQ-021-02, v0.27); Fokus wie bei `failed` | wie bei `failed` |
| `reason: "node_deleted"` | MSG-004 (2.0); der Text bleibt zum Kopieren (UI-004.error) | Eintrag unverändert, keine Meldung |

Wer was tut: `ownSummaryEnd` entscheidet über den Eintrag, die Sperre und das Laden des KI-Entwurfs. Ob das Fenster den Knoten zeigt, fragt es nur über `planViewStore.showsNode`. Bei `failed` und bei `reason: "node_deleted"` setzt es `windowStore.summaryFailure = {planId, nodeId, cause, reason}`, aber nur, wenn `showsNode` wahr ist. `WorkspaceScreen` zeigt daraus für den gewählten Knoten MSG-016 bzw. bei `node_deleted` MSG-004 und setzt den Zustand beim Wechsel des Knotens und beim Absenden einer neuen eigenen Anfrage zurück (`onOwnRequestSubmitting`, 2.6; **[v0.31]**, bisher mit der `202`). `SummarizeAction` setzt bei `failed` und `aborted` ihres Knotens den Fokus auf ihre Schaltfläche, sofern sie eingehängt ist, und zwar (v0.27, Design v0.4.8):
- *in UI-004* (eingehängt von `ResultEditor`) immer, wie bisher (Design UI-004 `disabled`: „Fokus auf ‚Summarize with AI‘“, auch nach „Stop“); bei server-down dagegen wie in UI-003 (letzter Satz des nächsten Punkts; seit v0.29, AL-13);
- *in UI-003* (eingehängt von `ResultSection`) nur, wenn der Fokus mit dem Banner von `UI-003.summarizing` verloren ging (Design UI-003 Zeile „Stop“: „wenn er auf ‚Stop‘ lag oder durch das Verschwinden des Banners verloren ginge; lag er woanders, z. B. im Message-Feld, bleibt er dort“; ebenso bei Fehler). Prüfung: nach dem Rendern, in dem das Banner verschwunden ist (z. B. in einem `useLayoutEffect` nach dem Ende), ist `document.activeElement` `null` oder `document.body`. Dann setzt sie den Fokus auf ihre Schaltfläche, sonst nicht. Denselben Weg nimmt sie in UI-003 und in UI-004, wenn das Fenster während einer eigenen Zusammenfassung ihres Knotens server-down wird und das Banner dadurch verschwindet (AL-12; für UI-004 seit v0.29, AL-13, Design UI-004 `disabled`: „Zustände `read-only` und `server-down` wie dort“).
- **[v0.31]** Ist UI-004 offen (`planViewStore.resultDialog` nennt den Knoten), setzt nur die Instanz im Dialog den Fokus, im Lesen- wie im Bearbeiten-Modus; die Instanz in UI-003 liegt dann unter dem Dialog und tut nichts. Ob mit oder ohne Eintrag gestartet wurde, ändert die Regel nicht: Sie hängt an der Ansicht beim Ende. Nach `complete` öffnet UI-004 mit dem Fokus im Feld (Tabelle oben), auch nach einem Start aus UI-003 (FIND-047).

Andere Fenster markieren den Knoten wie bisher bei jedem `complete` als „Draft“ und laden ihn neu, wenn sie ihn zeigen (`WorkspaceScreen`, `planViewStore.showsNode`).

**KI-Entwurf (REQ-073).** Gehört zur Instanz, in jedem Fenster sichtbar (`NodeDetailDto.aiDraft`, `TreeNodeDto.hasAiDraft`). Endet durch Speichern oder Verwerfen einer Ergebnisbearbeitung mit `basis: "ai_draft"` und passender `aiDraftId` (Abschnitt 2.5), Ersetzen, Löschen des Knotens, Beenden von Ramifold, **[v0.31]** und durch eine bestätigte Übernahme aus dem Chat (REQ-073 Regel 5, 2.17). Das Entfernen eines Eintrags nach „Ende im auslösenden Fenster“ (oben) betrifft nur die Ergebnisbearbeitung, nie den KI-Entwurf (`discardAiDraftId: null`).

**Zustandsabbildung.**

| Zustand | Technisches Verhalten |
|---|---|
| UI-010.default | Client (v0.25): `needsReplaceConfirmation(aiDraft, edit)` ist `true` (2.5 „Begriffe“, einschließlich D-1), **[v0.31]** geöffnet aus UI-003 oder UI-004 (Lesen oder Bearbeiten), jeweils mit dem Eintrag des Fensters als `edit` (ohne Eintrag `null`, dann nur bei KI-Entwurf; bis v0.30 aus UI-003 immer `null`); nach UI-009, falls der Hinweis unbestätigt ist; Fokus auf „Keep my draft“. „Summarize and replace“ → Anfrage mit `replaceConfirmed: true`; „Keep my draft“/ESC → nichts. Danach Fokus zurück auf „Summarize with AI“ der Ursprungsansicht, die Ansicht bleibt (UI-004 bzw. UI-003). Rückfall: `409 replace_confirmation_required` öffnet UI-010 ebenso |
| UI-010 read-only | „Summarize and replace“ deaktiviert |
| UI-003 und UI-004 **[v0.31]** | UI-004 ist ein Dialog über UI-003 (2.5 „Öffnen eines Knotens“). Die Abläufe unterscheiden nach Eintrag, nicht nach Ansicht: Einen Eintrag kann das Fenster in UI-003 (Hinweis „Draft in this window“) und in beiden Modi von UI-004 haben; ohne Eintrag startet es aus UI-003 oder aus dem Lesen-Modus (FIND-047; bis Revision 2 von v0.31 hieß „Start aus UI-004“ „mit Eintrag“) |
| UI-004 Aktion „Summarize with AI“ (v0.25) | `SummarizeAction` in der Fußleiste (Absatz „Auslösen“). Direktstart ohne UI-010, wenn `needsReplaceConfirmation` `false` liefert (leeres Feld; unveränderter Text ohne KI-Entwurf). **[v0.31]** In beiden Modi mit dem Eintrag des Fensters; im Lesen-Modus ohne Eintrag zählt nur ein KI-Entwurf |
| UI-004 „AI draft, not saved yet“ | nach `complete` im auslösenden Fenster, wenn es den Knoten zeigt (`planViewStore.showsNode`, auch nach dem Laden; Tabelle „Ende im auslösenden Fenster“) |
| UI-004.disabled | `windowStore.summaryRunningIn(planId, nodeId)` (Absatz „UI-004 während der Anfrage“): Feld `aria-readonly`, Aktionen `aria-disabled`, Banner `running` mit „Stop“ nur bei eigener Anfrage (`ownSummaryIn`, v0.27), Strg/Cmd+S ohne Wirkung; read-only: „Stop“ bedienbar; server-down: Banner entfällt (v0.27, AL-12), an seiner Stelle der Entwurfshinweis wie vor der Anfrage, Fokus nur, wenn er verloren ging (v0.29, AL-13); Ende nach Tabelle „Ende im auslösenden Fenster“ |
| UI-004 (Lesen) während der Anfrage **[v0.31]**, `UI-004.read-running` **[Revision 4]** | Absatz „UI-004 im Lesen-Modus während der Anfrage“ (AL-22): Laufanzeige wie die Ergebnis-Spalte, „Edit“ und „Summarize with AI“ `aria-disabled`; `complete` → Bearbeiten-Modus mit „AI draft, not saved yet“ |
| UI-003.summarizing (v0.27) | `windowStore.ownSummaryIn(planId, nodeId)` liefert eine `requestId` und das Fenster ist nicht server-down (Absatz „UI-003 während der Anfrage“): Banner `running` mit `UI-003.summaryRunning` und „Stop“ unter der Abschnittskopfzeile, Ergebnistext unverändert und nur lesbar, „Edit result“ und „Summarize with AI“ `aria-disabled`, Baumzeile „AI running“. Ende: `complete` → UI-004 mit „AI draft, not saved yet“; `failed` → MSG-016; `aborted` → kein Banner, Ergebnis wie vor der Anfrage (Tabelle „Ende im auslösenden Fenster“). Andere Fenster: Kurzform ohne „Stop“ (AL-10) |
| UI-003 nach dem Ende anderswo (v0.25) | Eintrag entfernt und Sperre frei bzw. (ohne Eintrag gestartet; **[v0.31]** bis v0.30 „Start aus UI-003“) nie geholt → Hinweis „There is an unsaved AI draft for this node.“ mit „Review AI draft“ (2.5) |
| UI-003.permission nach dem Ende (ohne Eintrag gestartet, v0.25 überarbeitet; **[v0.31]** bis v0.30 „Start aus UI-003“) | Knoten sichtbar, `POST …/result-lock` → `409 result_locked other_window`: kein Eintrag, das danach geladene Detail zeigt MSG-011 |
| UI-003.error / UI-004.error (Zusammenfassung) | nur, wenn das auslösende Fenster den Knoten beim Ende zeigt (`planViewStore.showsNode`; v0.25); `failed` → MSG-016 mit Ursachen-Kurztext; bei Ursache `not_authenticated` die Variante mit dem Schritt zur Anmeldung als Schlusssatz statt „Try again.“ (Design v0.4.6, H-01, AC-REQ-004-03); leere oder unbrauchbare Zusammenfassung → MSG-016 mit Kurztext von `unusable_result`; `aborted` („Stop“) → kein Banner; nie „Send again“. KI-Entwurf, Ergebnisbearbeitung und gespeichertes Ergebnis unverändert und wieder bearbeitbar |

**Sequenz – Zusammenfassung aus UI-003 oder UI-004, mit Ersetzen oder Direktstart (F-10, v0.25; [v0.31] `edit` in jeder Ansicht aus dem `inputStore`, FIND-047).**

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

  P->>W: Summarize with AI (UI-003 oder UI-004, Lesen oder Bearbeiten)
  Note over W: edit = Eintrag des Fensters für planId/nodeId aus inputStore oder null, in jeder Ansicht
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
    API-->>W: 409 result_locked other_window (MSG-011, nur ohne Eintrag)
  else KI-Entwurf ohne Bestätigung
    API-->>W: 409 replace_confirmation_required (UI-010, danach mit Bestätigung)
  else Sperre mine oder free
    SU->>L: summaryRunning setzen
    API-->>W: 202 {requestId}
    W->>WS: ownRequestStarted(requestId, summarize)
    W-->>P: UI-004.disabled, UI-003.summarizing bzw. Lesen-Modus mit Laufanzeige (Banner mit Stop)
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

**Sequenz – Ende im auslösenden Fenster (F-10, v0.25 überarbeitet, FIND-041/FIND-042; [v0.31] Zweige nach Eintrag statt nach Ansicht, FIND-047).**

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
    alt complete, Eintrag vorhanden (Sperre mine, aus jeder Ansicht gestartet)
      E->>API: GET /api/plans/{planId}/nodes/{nodeId}
      API-->>E: 200 NodeDetailDto mit aiDraft
      E->>IS: Eintrag wird KI-Entwurf {text content, basis ai_draft, aiDraftId, originalText content}
      E->>PV: setNode(planId, detail)
      E-->>P: UI-004 mit AI draft, not saved yet, Fokus im Feld
    else complete, kein Eintrag (aus UI-003 oder UI-004 Lesen gestartet)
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
  participant L as EditLockRegistry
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
    SU->>L: summaryRunning aufheben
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
    WS-->>R: Laufanzeige verschwindet, MSG-013, keine Einzelmeldung (UI-004 mit Entwurfshinweis wie vor der Anfrage)
    WS-->>SA: server-down während der eigenen Zusammenfassung
    SA->>SA: Fokus nur, wenn er mit dem Banner verloren ging (UI-003 und UI-004)
  end
```

*Vereinfacht:* Nicht gezeigt sind `PlanService.abortAiRequest` zwischen Route und Koordinator (delegiert ohne eigene Regel, 2.15), `ownSummaryEnd` (Zeile `aborted`: kein Aufruf an den Server, Eintrag unverändert), `EventStreamClient` zwischen `WindowHub` und `windowStore` und die Kurzform in anderen Fenstern, die mit `ai_request_finished` verschwindet.

**Prüfhinweise:** AC-REQ-041-01 bis -03 (-01/-02 zusätzlich als Abzweigung, F-FORK-01/-02), AC-REQ-021-02, AC-REQ-073-01 bis -07, AC-REQ-071-08, AC-REQ-004-03 (Szenario `not_authenticated` bei „Summarize with AI“: MSG-016 genau im Wortlaut von Design v0.4.6). Seit v0.25: AC-REQ-073-02/-03/-04/-06/-07 auch mit Auslösen aus UI-004, Direktstart, UI-004.disabled, Ende anderswo und Serverregel nach Option E (F-SUM-01 bis F-SUM-15 in Abschnitt 6; F-SUM-09 geteilt in F-SUM-09a/09b). Seit der Überarbeitung (FIND-041) dazu Unit-Tests `plan-view-store.test.ts` (`close`, `showsNode`) und `own-summary-end.test.ts` (jede Zelle der Tabelle „Ende im auslösenden Fenster“). Seit v0.27 (Design v0.4.8): AC-REQ-021-02 mit „Stop“ aus UI-003, `UI-003.summarizing`, Kurzform in anderen Fenstern, Fokusregel, read-only und server-down (F-SUM-16 bis F-SUM-19 in Abschnitt 6); Unit-Test `window-store.test.ts` um `ownSummaryIn` ergänzt. **[v0.31]** AC-REQ-073-03/-04 mit Eintrag aus UI-003 und aus UI-004 im Lesen-Modus und der Lesen-Modus während der Anfrage (F-SUM-20 bis F-SUM-22 in 6; FIND-047, AL-22); Komponententest von `SummarizeAction`: `edit` kommt in jeder Ansicht aus dem `inputStore`.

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

**Darstellung [v0.31]** (Design 0.5 UI-009). `DataNoticeDialog` als `ModalDialog` `m`: immer sichtbar der eine Satz mit allen Kategorien und dem Empfänger (AC-REQ-030-05 bleibt erfüllt), darunter „What exactly is sent“ als Disclosure (React Aria `Disclosure`, `aria-expanded`, in beiden Modi anfangs zu) mit der Liste und den zwei Zeilen zu `~/.claude/` und zur Websuche; Schaltflächen rechts, „Continue“ ganz rechts. Ablauf, Endpunkte und Bestätigung unverändert.

**Prüfhinweise:** AC-REQ-030-01 bis -07 (Klon mit `git add -A`, mit und ohne eingeschlossene Chats); **[v0.31]** AC-REQ-030-05 mit zugeklappten Details.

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

**Prüfhinweise:** AC-REQ-074-01 bis -06 mit echtem `git` in Temp-Repos; Änderung nur an `PLAN.md` sperrt nicht; Messung Stempelvergleich ≤ 50 ms bei 200 Knoten, **[v0.31]** in `test/perf/plan-stamp.spec.ts` (Playwright-Runner ohne Browser, importiert `PlanStamp` direkt, gibt 95. Perzentil und Maximum aus und schlägt über 50 ms fehl; nicht im CI-Gate, 4.1 N-03). `test/unit/plan-stamp.test.ts` prüft nur die Funktion, ohne Zeitgrenze (`matchesDisk()` bei 351 Pfaden wiederholt `true`; Entscheidung MAR-2119 zu #320). **Eigene Schreibvorgänge sind nie „von außen“ (FIND-024):** Unit-Test `write-queue.test.ts` – ein Prüfauftrag, der eingereiht wird, während ein Schreibauftrag zwischen Schreiben und Nachführen steht (gesteuerter Haltepunkt), läuft erst danach und findet keine Abweichung; ebenso nach einem Schreibauftrag, der mittendrin scheitert. Integrationstest `test/integration/open-during-writes.test.ts` – Fenster A öffnet Vorhaben und Knoten wiederholt (`GET /api/plans/:planId`, `GET …/nodes/:nodeId`, **[v0.32, N-30]** in schneller Folge: je Durchgang beide Anfragen, dann 20 ms Pause; geprüft wird eine Mindestmenge von 40 Öffnungen während des Laufs, keine Rate, 4.1 N-03), während ein Chat-Lauf mit Szenario `parts_5x2s` anhängt und Fenster B Knoten anlegt und einen Teilbaum löscht; Erwartung: das Vorhaben wird nie read-only, kein `readOnly` in den Antworten.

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

**Prüfhinweise:** AC-REQ-049-01 bis -04 (Snapshot-Test des Formats; Prüfung mit einem Markdown-Parser, dass 2.1 unter 2 gegliedert ist), AC-REQ-004-04, Messung ≤ 5 s im Vorhaben „200 Knoten“ **[v0.32, N-30]** in `test/perf/local-actions.spec.ts` (REQ-053, Abschnitt 5), nicht im CI-Gate (4.1 N-03); die Integration prüft den Export ohne Zeitgrenze.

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

**Ausnahme in REQ-052 [v0.31].** Die Layout-Einstellungen liegen im Speicher des Browsers (2.19), nicht im Projektordner. `AreaStore`, `AreaInitializer` und `.gitignore` ändern sich nicht, und kein Modul des Servers kennt die Werte. AC-REQ-052-* gelten unverändert; AC-REQ-077-08 prüft zusätzlich, dass das Ändern des Layouts im Projektordner nichts ändert.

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

**Quelle [v0.31].** Seit v0.31 gilt `DESIGN.md` im Stand von Design 0.5 (`4ee0069`; **[Revision 4]** `DESIGN.md` seit `ab23166` unverändert): Maße der drei Spalten, Dialoggrößen S/M/L, neue Zeilen der Icon-Tabelle („Weitere Aktionen“ `ellipsis`, „Spalten ein-/ausklappen“ `chevrons-left`/`chevrons-right`, „Ergebnis groß öffnen“ `maximize-2`, „Ergebnisbearbeitung vorhanden“ `file-pen`, „Use in result“ `corner-down-right`, „Verwerfen“ `file-x` jetzt auch für „Discard“ je Vorschlag; K-03, `ab23166`), Anfangszustand der Planspalte unter 1024 px „zu“, Muster und feste Farbbedeutung. Tokens und Schriften sind unverändert. Bis v0.30: `docs/ux/DESIGN.md` (Look „Werkbank“) im Stand von Design v0.4.8, Commit `dbc95ea` (v0.27: gegenüber v0.4.7 nur die Zeile „KI läuft“ der Icon-Tabelle ergänzt: Laufanzeige-Banner auch im Abschnitt „Result“ von UI-003 (`UI-003.summarizing`), Info-Fläche, Symbol in `info-text`, mit „Stop“; dazu `screens/UI-003-workspace/screen.md` mit `summarizing.png`). Davor v0.4.7, Commit `39ef24c` (v0.25: gegenüber v0.4.6 `5f68ce7` nur die Zeile „KI läuft“ der Icon-Tabelle ergänzt, D-2: Laufanzeige-Banner in UI-004 `disabled`, Info-Fläche, `loader-circle` in `info-text`, mit „Stop“; dazu `screens/UI-004-result-editor/screen.md` mit `summarizing.png`). Davor v0.4.6, Commit `5f68ce7` (`DESIGN.md` gegenüber v0.4.5 `e3b6051` unverändert; v0.4.5 brachte gegenüber v0.4.4 `3b6215f` nur die Klarstellungen zu FIND-028: Rolle der Warnbanner, Anfangszustand der Planspalte), mit der Icon-Tabelle, dem Absatz „Bewusst ohne Symbol“ und den Symbolen je Zustand in `screens/*/screen.md` (UI-003 Abschnitt „Symbole der Meldungen“). Werte, die `DESIGN.md` nur beim Namen nennt (z. B. `code-bg`, `tree-muted`, Kopfzeilen-Tokens, Schriftgrößen, `--icon-stroke`), stammen aus dem `:root`-Block von `docs/ux/mockups/base.css`, den `DESIGN.md` als „Quelle der Mockup-Werte“ angibt. Darüber hinaus ist das Mockup-HTML nur visuelle Referenz; Markup und Klassen werden nicht übernommen.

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

`ICON_MAP` (abschließend nach der Icon-Tabelle von `DESIGN.md` v0.4.4; 35 Bedeutungen, 34 verschiedene Symbole; **[v0.31]** nach Design 0.5 40 Bedeutungen mit 39 Symbolen; einzige Doppelnutzung bleibt `breadcrumb-separator`/`expand`; `discard-draft` heißt seit v0.31 `discard`). Einzige Doppelnutzung eines Symbols ist die Ausnahme, die `DESIGN.md` selbst nennt: `breadcrumb-separator` (dekorativer Brotkrumen-Trenner) und `expand` sind beide `ChevronRight` (AL-04). Zeilen der Icon-Tabelle, die dieselbe Bedeutung nur in anderer Farbe nennen, sind **keine** eigene Bedeutung: „Warnbanner“ und „Warnung“ → `warning`; „Auf-/Zuklappen der Planspalte“ und „Auf-/Zuklappen“ → `expand`/`collapse`; die Farbe setzt die Umgebung. Abgleich mit `lucide-react` 1.79.0 und `docs/ux/mockups/icons.svg` (34 Symbole, in v0.4.4 unverändert, Commit `3b6215f`, MAR-1404):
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
| `draft` | `FilePen` (`file-pen`) | Marke „Draft“ (Baumzeile) | Markierung „Draft“ in der Baumzeile (UI-003, UI-004); **[v0.31]** auch der Hinweis „Draft in this window“ in der Ergebnis-Spalte (`Banner` `draft`, Farbe `info-text`; dieselbe Bedeutung in anderer Farbe) |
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
| `accept` | `Check` (`check`) | Vorschlag übernehmen | „Accept“ je Karte und „Accept all“ (UI-005); **[v0.31]** „Add selected (n)“ |
| `send` | `Send` (`send`) | Senden | „Send“ (UI-003) |
| `stop` | `Square` (`square`) | Stopp | „Stop“ an einer laufenden KI-Anfrage (UI-003); seit v0.25 auch im Laufanzeige-Banner von UI-004.disabled, seit v0.27 im Laufanzeige-Banner von UI-003.summarizing |
| `send-again` | `Undo2` (`undo-2`) | Nachricht erneut senden | „Send again“ an „not sent“/„incomplete“ (UI-003.error) |
| `check-again` | `RefreshCw` (`refresh-cw`) | Sperre erneut prüfen | „Check again“ im Banner MSG-011 (UI-003.permission) |
| `show-context` | `Eye` (`eye`) | Kontext | „Show context“ (UI-003) |
| `export` | `Download` (`download`) | Export | Kopfzeile (UI-003) |
| `delete` | `Trash` (`trash-2`; Alias `Trash2` nicht verwenden) | Löschen | „Delete“ im Knotenkopf (UI-003; **[v0.31]** „Delete node …“ im ⋯-Menü), „Delete permanently“ (UI-007) |
| `discard` (bis v0.30 `discard-draft`) | `FileX` (`file-x`) | Verwerfen (**[v0.31]** KI-Entwurf und Vorschlag, K-03) | „Discard draft“ (UI-004); **[v0.31]** „Discard“ je Vorschlag in UI-005 (`IconButton`, Name und Tooltip „Discard“); „Discard all“ ohne Symbol |
| `expand`, `collapse` | `ChevronRight`, `ChevronDown` | Auf-/Zuklappen | Klapp-Pfeil der Baumzeile (Farbe `tree-muted`, Zustand über `aria-expanded`); Schaltfläche „Show plan“ (`expand`) / „Hide plan“ (`collapse`) unter 1024 px (`WorkspaceScreen`, Farbe `text`, AL-05) |
| `more-actions` **[v0.31]** | `Ellipsis` (`ellipsis`) | Weitere Aktionen (⋯-Menü) | „More actions“ im Knotenkopf (`NodeHeader`), Farbe `text` |
| `column-left`, `column-right` **[v0.31]** | `ChevronsLeft`, `ChevronsRight` | Spalten ein-/ausklappen (Richtung) | „Collapse plan“ (`column-left`) und „Expand plan“ (`column-right`) im Baum-Bereich, „Collapse result“ (`column-right`) und „Expand result“ (`column-left`) im Ergebnis-Bereich (`WorkspaceLayout`, `ResultSection`), Farbe `text-muted` |
| `open-large` **[v0.31]** | `Maximize2` (`maximize-2`) | Ergebnis groß öffnen | „Open result in large view“ (`ResultSection`), Farbe `text-muted` |
| `use-in-result` **[v0.31]** | `CornerDownRight` (`corner-down-right`; K-03, `ab23166`) | „Use in result“ (Menü an einer KI-Antwort) | `UseInResultAction`, Farbe `primary` |
| `breadcrumb-separator` | `ChevronRight` (`chevron-right`, dasselbe Symbol wie `expand`) | Brotkrumen-Trenner, dekorativ, ohne eigene Bedeutung (einzige Ausnahme von „ein Icon, eine Bedeutung“ laut `DESIGN.md`) | zwischen „Projects“ und Vorhabentitel in der Kopfzeile (`AppHeader`, UI-003 bis UI-010 über UI-003), Farbe `text-muted` (AL-04) |

Die Design-Lücke DL-01 (Abschnitt 8.3) ist mit Design v0.4.2 geschlossen: Die neun dort vorab festgelegten Bedeutungsnamen (`close`, `aborted`, `simulated-ai`, `accept`, `ai-sender`, `send-again`, `check-again`, `new-project`, `discard-draft`) und `draft` für die Marke „Draft“ im Baum stehen jetzt mit ihrem Symbol in der Tabelle. Die Doppelbedeutungen der Mockups v0.4.1 sind aufgelöst (`undo-2` nur „Send again“, `plus` nur „Add child“, `trash-2` nur „Delete“). Die Farbe je Symbol setzt die Umgebung nach der Spalte „Farbe“ der Icon-Tabelle (z. B. `new-project` `on-primary` auf der Primärschaltfläche, `discard-draft` und `delete` `error`, `aborted` `text-muted`). Neue Bedeutungen kommen nur über die Icon-Tabelle von `DESIGN.md` hinzu (Hotspot 4.4).

**[v0.31]** Neue Bedienelemente des Designs 0.5 ohne eigene Zeile in der Icon-Tabelle tragen kein Symbol, z. B. „Continue editing“, „Seen“, „Keep editing“, „Keep my changes“, „Replace with chat answer“, „Show suggestions (n)“, „Select all“, „more“/„less“, „Edit“, die Pille „New“, die Hinweiszeile unter der Eingabe und der Zähler.

**Bewusst ohne Symbol (Design v0.4.4).** Folgende Stellen rendern **kein** `Icon`, auch kein Platzhaltersymbol; die Bedeutung trägt der Text: Erfolgsbanner MSG-010 und alle Toasts in `ToastRegion` („Saved“, „Saved as concept“, „Saved as fixed plan“, „Project created“, „Node added“, „Node deleted“, „No suggestions left“), die Statusmeldungen „Moved to position <n>“ und „Added <Nr> <Titel>“ (AL-03); Systemzeile MSG-008 in `ChatSection` (AL-01); Abweisungsseite MSG-014 (`requestGuard`, kein Ramifold-Layout) und alle Terminalzeilen TERM-*; Lade- und Wartetexte („Loading plan…“, „Loading node…“, „Loading projects…“, „Loading context…“, „Creating…“, „Saving…“, „Deleting…“, „Accepting…“); Leerzustände („No project in this folder yet.“, „No result yet.“, „No messages yet.“, „No objective.“, „Nothing to preview.“; die Folgeaktion „New project“ trägt `new-project`, die Statuspille „No result yet“ `status-none`); Hinweistexte („Unsaved draft“ in der Fußleiste von UI-004, Einleitung in UI-005; der Satz „A summary is being created. …“ steht seit Design v0.4.7 im Laufanzeige-Banner von UI-004.disabled und seit v0.4.8 in dem von UI-003.summarizing und trägt dort `ai-running`, AL-08 in 8.5); Absender „You“ und alle Zeitangaben; Köpfe von UI-002, UI-005, UI-006, UI-008, UI-009 (nur Titel; UI-002, UI-006, UI-008 mit `close`); reine Text-Schaltflächen (Create project, Add node, Save title, Save objective, Cancel, Close, Continue, Keep my draft, Discard, Discard all, Save as concept, Dismiss, Details); Links („Data notice“, „Projects“, Titel in der Vorhabenliste); Tabellenköpfe; „+n“ und der Wurzelknoten im Baum; die Checkbox in UI-009 (Haken des React-Aria-`Checkbox`, kein `Icon`). Das Seitensymbol (Favicon) ist für alle Instanzen gleich und nicht Teil von `ICON_MAP`.

**Kopf der Warn- und Fehlerdialoge (`ModalDialog`, Design v0.4.3, DL-03 geschlossen).** `ModalDialog` hat die Prop `headIcon?: { icon: IconName; tone: "error" | "status-concept" }`. Ist sie gesetzt, hat der Dialog `role="alertdialog"` und zeigt das Symbol (Größe `"heading"`, 22 px, `aria-hidden`) links vor der Überschrift `h2`; die Farbe setzt `tone` über das gleichnamige Token. Symbol und Farbe gehören zum Dialog, nicht zu seinem Zustand: Erscheint im Dialog ein Fehlerbanner, bleibt der Kopf unverändert.

| Dialog | Einheit | `headIcon` | Fehlerbanner im Dialog |
|---|---|---|---|
| UI-007 Löschdialog | `DeleteNodeDialog` | `{ icon: "warning", tone: "error" }` (Warndreieck rot) | UI-007.error: `Banner` `error` mit Symbol `error` (`circle-x`) und MSG-002/-004/-005 |
| UI-010 Ersetzen-Dialog | `ReplaceDraftDialog` | `{ icon: "warning", tone: "status-concept" }` (Warndreieck Bernstein) | keiner (UI-010 hat nur default und read-only) |
| UI-011 Vorhaben nicht lesbar | `UnreadableProjectDialog` | `{ icon: "error", tone: "error" }` (Fehlersymbol rot) | keiner |
| UI-002, UI-006, UI-009 | `CreateProjectDialog`, `NodeFormDialog`, `DataNoticeDialog` | kein Kopfsymbol (`role="dialog"`) | wie in 2.3, 2.4, 2.11 (`Banner` `error`) |

**Banner (`Banner`, Design v0.4.4, DL-04 geschlossen; Art `running` seit v0.25, Design v0.4.7, D-2).** Prop `variant: "info" | "warn" | "error" | "success" | "running" | "draft"` (**[v0.31]** `draft`: Info-Farben mit Symbol `draft`, nur für den Hinweis „Draft in this window“, `DESIGN.md` Zeile „Ergebnisbearbeitung vorhanden“; MSG-017 ist `info` mit „Dismiss“) setzt Fläche, Rand und Textfarbe (`--info-bg`/`--info-border`/`--info-text`, entsprechend `--warning-*`, `--error-*`, `--success-*`; `running` nutzt die Info-Farben) und das Symbol der Art: `error` → `error` (`circle-x`), `warn` → `warning` (`triangle-alert`), `info` → `info`, `running` → `ai-running` (`loader-circle`), `success` → **kein Symbol** (`circle-check` bleibt „Fixed plan“). `running` gibt es nur für das Laufanzeige-Banner der Zusammenfassung in UI-004.disabled und, seit v0.27 (Design v0.4.8), in UI-003.summarizing (2.10). Sein Inhalt ist der Text `UI-004.summaryRunning` bzw. `UI-003.summaryRunning` und die Schaltfläche „Stop“ (Symbol `stop`), so wie „Check again“ im Banner MSG-011. Verworfen: ein Info-Banner mit wählbarem Symbol, denn Aufrufer wählen nie das Symbol (unten). Es gibt kein neues Symbol, keine neue Bedeutung und kein neues Farbpaar: `info-text` auf `info-bg` hat 8,6:1 und steht schon in `tokens.test.ts`. Die Zuordnung liegt fest in `Banner` (Konstante `BANNER_ICON: Record<BannerVariant, IconName | null>`); Aufrufer wählen nur die Variante, nie das Symbol. Das Symbol übernimmt die Textfarbe des Banners (`currentColor`), so wie `DESIGN.md` es verlangt („Banner tragen das Symbol ihrer Art in der Textfarbe des Banners“). Zuordnung der Meldungen: `error` MSG-001, -002, -004, -005, -013, -015, -016 und „The projects could not be loaded. …“; `warn` MSG-003, MSG-007, MSG-009; `info` MSG-011, Rückfluss-Hinweis, „There is an unsaved AI draft for this node.“, Entwurfshinweis UI-004 (AL-02); `running` nur das Laufanzeige-Banner UI-004.disabled und UI-003.summarizing (v0.27); `success` nur MSG-010. Marken an Nachrichten folgen der **Art des Zustands**, Banner der **Schwere**: Nach einem Abbruch zeigt die Nachricht die Marke „incomplete“ mit `error`, das Banner MSG-007 darüber `warning`. Rolle (`DESIGN.md` v0.4.5 „Feedback“ und `screen.md` UI-003 „Responsive und Barrierefreiheit“): `error` und `warn` `role="alert"` (Warnbanner MSG-003, MSG-007, MSG-009), `info`, `running` und `success` `role="status"`, ebenso Toasts (AL-06, vom Design bestätigt; `running`: Design v0.4.7 UI-004 `disabled`, „Beginn und Ende der Laufanzeige meldet das Banner (`role=status`)“).

**Kopfzeile und Brotkrumen (`AppHeader`, UI-003 und alle Dialoge darüber).** `nav` mit `aria-label="Breadcrumb"`: Link „Projects“ (zu UI-001), dann `Icon` `breadcrumb-separator` (`aria-hidden`, Farbe `text-muted`, AL-04), dann der Vorhabentitel als Text (gekürzt mit „…“). In UI-001 gibt es keine Brotkrumen. Die übrigen Elemente der Kopfzeile (Marken „Simulated AI“, „Read-only“, „Data notice“, „Export“) bleiben wie in 2.12, 2.13 und unten.

**Schmale Breite und Ausweichlayouts [v0.31]:** 2.19. Seit Design 0.5 ist die Planspalte unter 1024 px anfangs **zu** („Show plan“; B-1, löst den Anfangswert „offen“ aus v0.4.5 und AL-05 ab); zwischen 1024 und 1279 px bleiben drei Spalten mit eingeklapptem Baum. Der bis v0.30 hier beschriebene Zustand `planColumnOpen` von `WorkspaceScreen` liegt jetzt in `WorkspaceLayout`; UI-004 zeigt unter 1024 px Tabs statt gestapelt, Dialoge folgen `ModalDialog` `size` (2.19).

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
- **[v0.31]** `NodeHeader` zeigt „Add child“ (Text und Symbol) und „More actions“; Rename, Edit objective, Move up, Move down und „Delete node …“ stehen im ⋯-Menü (2.19). Icon-Buttons sind außerdem „Edit result“, „Open result in large view“, „Collapse/Expand plan“ und „Collapse/Expand result“. Tab-Reihenfolge wie im Design (UI-003, „Responsive und Barrierefreiheit“). Bis v0.30: Icon-Zeile Rename, Edit objective, Add child, Move up, Move down, danach „Delete“.

**Pillen und Marken (`StatusBadge`).** Statuspille im Abschnitt „Result“: Symbol + Wort, Farben `--none-bg`/`--none-text`, `--concept-bg`/`--concept-text`, `--fixed-bg`/`--fixed-text`, Radius voll rund. Zustandsmarken an Nachrichten als Text-Pille mit Symbol und Ursache (Design v0.4.4): „not sent“, „incomplete“ und „not saved“ (MSG-012, DL-04 geschlossen) mit `error`, Symbol und Text in `--error-text` auf `--error-bg` (die Art steht im Text); „aborted“ mit `aborted`, Symbol und Text in `--text-muted` ohne Fläche (AL-06). `StatusBadge` nimmt dafür `kind: "not_sent" | "incomplete" | "not_saved" | "aborted"`; Symbol und Farben hängen nur an `kind`. Marke „Not readable“ in der Vorhabenliste (`ProjectListScreen`) mit `warning`, Farben `--error-text` auf `--error-bg` (Design v0.4.4, wie im Mockup; bis v0.5 dieser Spezifikation `warning-*`). Marken der Kopfzeile „Read-only“ (`locked`) und „Simulated AI“ (`simulated-ai`, Farbe `info`, Tooltip „AI answers are simulated and do not come from a real AI.“ laut `DESIGN.md`) mit Symbol + Text. Absender „AI“ einer Chat-Nachricht: Symbol `ai-sender` + Text „AI“ (`ChatMessageView`). Die neuen Symbolfarben haben auf ihren Flächen mindestens 5,9:1 (`tree-muted` auf `tree-sel-bg`), also mehr als 3:1; `tokens.test.ts` nimmt die Paare `tree-muted`/`tree-sel-bg`, `tree-muted`/`tree-bg`, `text-muted`/`surface`, `info`/`header-bg` und `on-primary`/`primary` auf, seit v0.5 auch die Symbolfarben aus Design v0.4.3 (nachgerechnet): `status-concept`/`bg` 6,8 (Kopf UI-010), `error`/`bg` 6,6 (Kopf UI-007 und UI-011, Feldfehler), `warning-text`/`warning-bg` 8,2 (Banner `warn`), `error-text`/`error-bg` 7,9 (Banner `error`, Marken an Nachrichten, seit v0.6 auch Marke „Not readable“), und seit v0.6 `info-text`/`info-bg` 8,6 (Banner `info`), `success-text`/`success-bg` 7,5 (MSG-010, Text), `info`/`bg` 6,4 (Laufanzeige `ai-running`), `text-muted`/`bg` 7,6 (Marke „aborted“, Brotkrumen-Trenner), `text`/`bg` 16,5 („Show plan“/„Hide plan“).

**Zustandsabbildung (nur Darstellung).**

| Zustand | Technisches Verhalten |
|---|---|
| UI-003.default, UI-003.empty, UI-003.error, UI-003.permission | Baumzeilen mit Statussymbol, Name nach fester Reihenfolge (`treeRowName`), ein Zeilen-Tooltip (`treeRowTooltipText`); Icon-Zeile im Knotenkopf |
| UI-004.default | Baumzeile des bearbeiteten Knotens mit Marke „Draft“ (`draft` + Text), Name „…, Draft“, Tooltip wie oben; „Discard draft“ mit `discard-draft` (**[v0.31]** `discard`); seit v0.25 rechts daneben „Summarize with AI“ als Sekundärschaltfläche mit `summarize` und sichtbarem Text (`SummarizeAction`); **[v0.31]** Reihenfolge nach Design 0.5: „Summarize with AI“, dann „Discard draft“ (2.5) |
| UI-004.disabled (v0.25) | Laufanzeige-Banner `Banner` `running` statt des Entwurfshinweises: Symbol `ai-running` in `info-text` auf Info-Fläche, `role="status"`, Text `UI-004.summaryRunning`, Schaltfläche „Stop“ mit `stop` nur bei eigener Anfrage (`summarizing.png`); `ai-running` steht bei `prefers-reduced-motion: reduce` still; Feld `aria-readonly`; „Discard draft“, „Summarize with AI“, „Save as concept“, „Save as fixed plan“ `aria-disabled` mit unveränderten Symbolen; Baumzeile mit „AI running“; bei server-down ohne Banner (v0.27, AL-12), an seiner Stelle der Entwurfshinweis als `Banner` `info` wie in UI-004.default (v0.29, AL-13) |
| UI-003.summarizing (v0.27) | Laufanzeige-Banner `Banner` `running` im Abschnitt „Result“ direkt unter der Abschnittskopfzeile, über dem Ergebnistext: Symbol `ai-running` in `info-text` auf Info-Fläche, `role="status"`, Text `UI-003.summaryRunning`, rechts die Schaltfläche „Stop“ mit `stop` (`summarizing.png`); `ai-running` steht bei `prefers-reduced-motion: reduce` still; „Edit result“ (`edit-result`) und „Summarize with AI“ (`summarize`) `aria-disabled` mit unveränderten Symbolen; Baumzeile mit „AI running“. In anderen Fenstern die Kurzform wie UI-003.default (Laufanzeige), ohne „Stop“ |
| UI-003.error | Marken „not sent“/„incomplete“ mit `error` (`error-text` auf `error-bg`), „aborted“ mit `aborted`; „Send again“ mit `send-again`; Banner MSG-001 `error`, MSG-007 `warn` (`warning`); Systemzeile MSG-008 ohne Symbol (AL-01) |
| UI-003.read-only (Chat) | eingehende Antwort mit Marke „not saved“ (`error`, `error-text` auf `error-bg`); Banner MSG-005 `error` |
| UI-003.disabled, UI-005.error | MSG-003 als `Banner` `warn` (`warning`); MSG-009 `warn`; MSG-015 `error` |
| UI-003.success, UI-004.success, UI-002/UI-006 Erfolg, UI-005.empty, UI-005.success | Toasts und Statusmeldungen ohne Symbol; Export: `Banner` `success` MSG-010 ohne Symbol, mit „Dismiss“ (AL-03) |
| UI-003.default (Laufanzeige) | „AI request running in <Nr> <Titel>“ mit `ai-running` (`info`) im auslösenden Fenster (mit „Stop“) und im geöffneten Knoten anderer Fenster (ohne „Stop“); bei einer Zusammenfassung im auslösenden Fenster stattdessen das Banner von UI-003.summarizing (v0.27), in anderen Fenstern die Kurzform unter der Kopfzeile des Abschnitts „Result“ |
| UI-003.default (Ergebnis) | Rückfluss-Hinweis und „There is an unsaved AI draft for this node.“ als `Banner` `info` |
| UI-003 bis UI-010 (Kopfzeile) | Brotkrumen „Projects“ › Vorhabentitel mit `breadcrumb-separator` (`aria-hidden`) |
| UI-003, UI-004 unter 1024 px | „Show plan“ (`expand`) / „Hide plan“ (`collapse`) mit `aria-expanded`; Anfangszustand **[v0.31]** zu (Design 0.5, B-1; bis v0.30 offen, AL-05) |
| UI-003 Spaltenköpfe **[v0.31]** | `column-left`/`column-right`, `open-large`, `edit-result`; Zähler ohne Symbol |
| UI-003 Hinweis „Draft in this window“ **[v0.31]** | `Banner` `draft` (Symbol `draft`, Info-Farben) |
| UI-003 „Use in result“, MSG-017 **[v0.31]** | Menüschaltfläche mit Text und `use-in-result`; MSG-017 `Banner` `info` mit „Dismiss“ im Banner-Streifen |
| UI-004.default, .empty | Entwurfshinweis („AI draft, not saved yet“, „Unsaved changes“, „New result, not saved yet“) als `Banner` `info`, `role="status"` (AL-02); „Unsaved draft“ in der Fußleiste ohne Symbol |
| UI-004.error, UI-004.server-down | `Banner` `error` (MSG-002/-004/-005 bzw. MSG-013; seit v0.25 aus „Summarize with AI“ auch MSG-001 und MSG-016); MSG-003 aus „Summarize with AI“ als `Banner` `warn` (`warning`) |
| UI-008.error | Fehlertext mit `error` in Farbe `error` (AL-07) |
| UI-001.error, UI-002.error, UI-006.error, UI-009.error | `Banner` `error` mit `error` |
| UI-003.permission | „Check again“ im Banner MSG-011 (`info`) mit `check-again` |
| UI-005.default | „Accept“ und „Accept all“ mit `accept`; **[v0.31]** „Add selected (n)“ mit `accept`, „Discard“ je Vorschlag als `IconButton` mit `discard` |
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

**Prüfhinweise:** Unit-Test `tree-row-text.test.ts`: `treeRowName` für Wurzel ohne Nummer, jede Kombination aus Draft, +n und AI running in der festen Reihenfolge, voller Titel bei Überlänge; `treeRowTooltipText` mit und ohne Kürzung („Embedding-Modell · Concept“ bzw. „Concept“). E2E im Seed `default`: `getByRole('row', { name: '2.2 Embedding-Modell, Concept' })` bei ausgeklapptem Knoten ohne Entwurf; nach Zuklappen eines Knotens mit Nachkommen endet der Name auf „, +<n>“, nach „Edit result“ und Wechsel zu einem anderen Knoten enthält er „, Draft“ vor „+n“. Tooltip der Zeile bei Tastaturfokus sichtbar, Inhalt nur Statuswort; bei einem Knoten mit langem Titel (Seed `default` enthält einen Titel, der bei 320 px Baumbreite gekürzt wird) „<voller Titel> · <Statuswort>“; `Esc` blendet ihn aus und die Auswahl bleibt; genau ein Element `role="tooltip"` im Dokument; deaktiviertes „Move up“ ist per Tab erreichbar, zeigt den Tooltip und bewirkt nichts. Unit-Test `icon-map.test.ts`: `ICON_MAP` enthält genau die 35 Bedeutungen der Icon-Tabelle von `DESIGN.md` v0.4.4 (gepflegte Liste im Test; **[v0.31]** die 40 Bedeutungen nach Design 0.5, `ab23166`), kein Lucide-Symbol kommt zweimal vor **außer** dem Paar `expand`/`breadcrumb-separator` (`ChevronRight`, als einzige Ausnahme im Test benannt), und `Icon.tsx` importiert keinen Alias (`TriangleAlert`, `Trash2`; ESLint `no-restricted-imports` mit `importNames`). Unit-Test `banner.test.tsx`: `BANNER_ICON` ist `error` → `error`, `warn` → `warning`, `info` → `info`, `running` → `ai-running` (v0.25), `success` → `null`; ein `success`-Banner rendert kein Element mit `data-icon`; ein `running`-Banner hat `role="status"` und die Info-Farben. E2E (v0.25, F-SUM-01 in 6): In UI-004 trägt „Summarize with AI“ `data-icon="summarize"`; im Zustand `disabled` zeigt das Banner `data-icon="ai-running"` und „Stop“ `data-icon="stop"`, und es gibt kein Banner mit `data-icon="info"` (der Entwurfshinweis ist ersetzt). Unit-Test `status-badge.test.tsx`: `not_sent`, `incomplete`, `not_saved` → `error`, `aborted` → `aborted`. E2E (Playwright, keine neue Abhängigkeit): Löschdialog (Seed `default`) und Ersetzen-Dialog sind `role="alertdialog"` mit Kopfsymbol `warning`, der Dialog zu UI-011 (Seed `unreadable`) mit `error`; die Marke „Not readable“ trägt `warning`; „Save as fixed plan“ trägt `status-fixed`; nach „Export“ zeigt MSG-010 kein `data-icon`; ein erzwungenes `409 ai_request_running` zeigt MSG-003 mit `warning`; die Systemzeile MSG-008 (Szenario `session_unknown_then_ok`) hat kein `data-icon`; die Kopfzeile von UI-003 hat genau ein `breadcrumb-separator`. Geprüft über das Attribut `data-icon`, das `Icon` mit dem Bedeutungsnamen setzt. Der Zustand UI-007.error (Banner `error`, Kopf bleibt `warning`) wird mit einem per `page.route` erzwungenen `500 save_failed` geprüft. E2E schmale Breite: **[v0.31]** ersetzt durch F-LAY-05 bis F-LAY-07 (6; Anfangszustand zu). Unit-Test `tokens.test.ts`: liest `tokens.css` und prüft die Kontrastpaare aus `DESIGN.md` und dieser Spezifikation mit der WCAG-Formel (Text ≥ 4,5:1; Symbole, Rahmen, Fokus ≥ 3:1). Build-Prüfung in CI: `dist/web` enthält genau die 20 Schriftdateien mit den Prüfsummen aus `SOURCES.md` und keine URL außer der eigenen Herkunft; `offline.sh` (Abschnitt 5) läuft mit allen Schriften und Symbolen.

### 2.17 F-16 Übernahme aus dem Chat [v0.31]

**Bezug:** REQ-075, REQ-073 Regeln 4 und 5, REQ-071 Regeln 4 und 5, REQ-042; A-14 bis A-16, A-19; Design 0.5 UI-003 (Zeilen „Use in result“, „Markierung New“, Zustand `draft no longer available`), UI-004, UI-010 (Variante „Replace with the chat answer?“), A-UX-20, -27, -30, -31, -33; Baseline v0.10 Schlüsselablauf 3 und Abschnitt 9.

**Komponenten:** `result-routes`, `PlanService`, `ResultService`, `EditLockRegistry`, `AiDraftStore`; web-ui `UseInResultAction`, `resultAdoption`, `newSectionMarker`, `ChatMessageView`, `ReplaceDraftDialog`, `inputStore`, `planViewStore`, `ResultEditor`, `ResultSection`, `MarkdownView`.

**Übernehmbar** ist eine Antwort, wenn `isAdoptableAnswer(entry, notSavedHere)` (`resultAdoption`) wahr ist: `entry.kind === "ai"`, `entry.status === "complete"`, `entry.text.trim() !== ""` und dieses Fenster zeigt an ihr nicht die Marke „not saved“ (MSG-012, 2.12). Nur dann hängt `ChatMessageView` die Einheit `UseInResultAction` ein; an allen anderen Nachrichten gibt es kein Element (AC-REQ-075-06). Übernommen wird `entry.text` aus dem zuletzt geladenen `NodeDetailDto`, nie zusammengesetzte Live-Teile; das auslösende Fenster lädt den Knoten nach `complete` ohnehin neu (2.7). An der jüngsten übernehmbaren Antwort ist die Schaltfläche immer sichtbar, an älteren nur bei `:hover` oder `:focus-within` der Nachricht (CSS `opacity`); sie bleibt immer im DOM und in der Tab-Reihenfolge (Design: „in Lesereihenfolge“).

**Gesperrt** (`aria-disabled`, fokussierbar; Reihenfolge der Prüfung im Fenster, die erste zutreffende gilt; nicht gesperrt bei einer KI-Anfrage in einem anderen Knoten oder einer Chat-Anfrage in diesem Knoten und ohne bestätigten Datenabfluss-Hinweis, REQ-075 Regel 6):

| Bedingung | Kurztext und Tooltip | Beim Aktivieren |
|---|---|---|
| server-down | – | nichts (MSG-013 erklärt den Zustand) |
| Vorhaben read-only (`windowStore.readOnlyPlans`) | Tooltip mit Grund wie „Edit result“ | nichts (MSG-005 steht) (A-UX-31) |
| `windowStore.summaryRunningIn(planId, nodeId)` | „Summary running“, Tooltip „Not available: a summary is running for this node“ | MSG-003 mit Nummer und Titel dieses Knotens (AC-REQ-075-13) |
| `node.resultLock === "other_window"` | „Edited in another window“ | nichts (MSG-011 steht, AC-REQ-075-12) |
| `planViewStore.goneNodeId === nodeId` | – | nichts (MSG-004 steht, AC-REQ-075-16) |

**Ablauf (`UseInResultAction`, Menü „Use in result“ mit „Append as section“ und „Replace result“, React Aria `MenuTrigger`/`Menu`).** Eine Anfrage zur Zeit je Aktion (Doppelklick).
1. `POST …/result-lock` mit `{purpose: "adopt", discardAiDraftId: null}` (2.5). Das Fenster fragt immer zuerst den Server, auch wenn es die Sperre schon hält: Nur dort stehen gelöschter Knoten, read-only und ein vorhandener KI-Entwurf verbindlich fest (Design UI-003 „Ablauf der Rückfrage“; Baseline v0.10 Schlüsselablauf 3, Revision 5 angeglichen).
2. `200`: Gilt `mode === "replace"` und `needsDiscardConfirmation(edit, saved)` (eigene Ergebnisbearbeitung weicht vom gespeicherten Ergebnis ab, REQ-075 Regel 4 b), öffnet `ReplaceDraftDialog` in der Variante `adopt` ohne weitere Anfrage; „Replace with chat answer“ → Schritt 5, „Keep my changes“ oder Esc → nichts. Sonst sofort Schritt 5.
3. `409 replace_confirmation_required {aiDraftId}` (KI-Entwurf vorhanden, Regel 4 a, auch bei „Append as section“): `ReplaceDraftDialog` Variante `adopt`, Fokus auf „Keep my changes“. „Replace with chat answer“ → `POST …/result-lock` mit `{purpose: "adopt", discardAiDraftId: aiDraftId}`:
   - `200`: Server hat in einem Schritt die Sperre vergeben und genau diesen KI-Entwurf verworfen (REQ-073 Regel 5) → Schritt 5 mit Ausgangstext = gespeichertes Ergebnis; danach lädt das Fenster den Knoten neu (`GET …/nodes/:nodeId`, `setNode`), damit Hinweis und Marke des KI-Entwurfs verschwinden.
   - `409 replace_confirmation_required` mit anderer `aiDraftId`: UI-010 bleibt offen und fragt mit diesem Stand erneut (Text gleich, Fokus bleibt auf „Keep my changes“); nichts übernommen.
   - `409 ai_draft_gone`: UI-010 schließt, `planViewStore.draftGone(planId, nodeId)` (MSG-017), Knoten neu laden; nichts übernommen.
   - **[v0.31, H-31]** Jede andere Antwort (`409 result_locked`, `404 node_not_found`, `409 plan_read_only`, Netzwerkfehler): UI-010 schließt, weiter wie Schritt 4; nichts übernommen.
   - „Keep my changes“ oder Esc → nichts, keine Sperre geholt, keine Ergebnisbearbeitung (AC-REQ-075-10).
4. Andere Antworten ändern nichts im `inputStore`: `409 result_locked {reason: "summary_running"}` → MSG-003; `{reason: "other_window"}` → Knoten neu laden (UI-003.permission mit MSG-011); `404 node_not_found` → `planViewStore.nodeGone` ohne Neuladen des Baums (wie „Send“, 2.4); `409 plan_read_only` → read-only (MSG-005); Netzwerkfehler → server-down.
5. *Übernehmen* (nur im Fenster, nichts gespeichert, keine KI-Anfrage, A-14): Ausgangstext `adoptionStartText(edit, discarded, saved)`, Text `adoptedResultText(start, entry.text, mode)`. Der Eintrag im `inputStore` wird: bei Ausgangstext aus der eigenen Ergebnisbearbeitung `{...edit, text, adoptedFrom, appendedFirstLine}`, sonst `{text, basis: saved ? "saved" : "empty", aiDraftId: null, originalText: saved?.content ?? "", adoptedFrom, appendedFirstLine}`; dabei `adoptedFrom = {messageId: entry.id, at: entry.at}` und `appendedFirstLine = mode === "append" ? firstContentLine(entry.text) : null`. Danach `planViewStore.openResultDialog(planId, nodeId, "edit")`; UI-004 zeigt den Eintrag mit „Unsaved changes“, der Fokus steht im Feld „Result (Markdown)“.

**Textregeln (`resultAdoption`, rein).**
- `adoptionStartText(edit, discarded, saved)`: Text der eigenen Ergebnisbearbeitung, wenn kein KI-Entwurf verworfen wurde, `edit !== null` und `edit.basis !== "ai_draft"`; sonst `saved?.content ?? ""` (REQ-075 Regel 2: der Text eines KI-Entwurfs ist nie Ausgangstext).
- `adoptedResultText(start, answer, mode)`: `replace` → `answer`. `append` → `s = start.replace(/\s+$/u, "")`; ist `s` leer, `answer`, sonst `s + "\n\n" + answer` (genau eine Leerzeile, AL-15; AC-REQ-075-01, -04, -07, -11). `answer` bleibt zeichengenau.
- Die entstandene Ergebnisbearbeitung ist kein KI-Entwurf; für sie gelten 2.5 und REQ-071 wie für jede andere (Speichern mit `basis` des Eintrags und `aiDraftId: null`; geht mit dem Schließen des Fensters verloren).

**Serverregel.** Die Prüfungen von `POST …/result-lock` mit `purpose: "adopt"` stehen in 2.5 („Endpunkte“, „Bearbeitungssperre“). Nach `getLoaded` läuft alles ohne `await` in einem Schritt: Knoten, read-only, Sperre, KI-Entwurf, dann Sperre vergeben und gegebenenfalls den bestätigten KI-Entwurf löschen. Kein Datei-Stempel, keine Datei, kein Ereignis an die Fenster (Baseline Abschnitt 9). Andere Fenster sehen den verworfenen KI-Entwurf beim erneuten Öffnen des Knotens nicht mehr (REQ-071 Regel 4, AC-REQ-071-09, AC-REQ-073-11).

**Herkunft und „New“ (nur im Fenster, A-16, A-19).**
- UI-004 zeigt bei `adoptedFrom !== null` die Metazeile „Started from the message of <Uhrzeit>“ (`messages["UI-004.startedFromMessage"]`), Uhrzeit von `adoptedFrom.at` im Format der Metazeile „Saved <Uhrzeit>“ (`Intl.DateTimeFormat("en-US", {hour: "2-digit", minute: "2-digit", hourCycle: "h23"})`, z. B. „10:31“). Jede Übernahme setzt `adoptedFrom` neu (zuletzt übernommene Nachricht, auch bei mehrfachem Anhängen und beim Anhängen an eine bestehende Bearbeitung; K-04). Nach dem Speichern und in anderen oder neu geladenen Fenstern gibt es die Zeile nicht.
- „New“: Nach `201` von `POST …/results` (2.5) ruft `ResultEditor` bei `edit.appendedFirstLine !== null` `planViewStore.markNewSection(planId, nodeId, {versionId, firstLine})` auf, sonst `clearNewSection()`. `ResultSection` zeigt die Pille „New, <Uhrzeit>“ (Uhrzeit `result.savedAt`) mit „Seen“ nur, wenn `newSection.versionId === result.versionId`, `findNewSectionLine(result.content, firstLine)` eine Zeile *L* liefert und `MarkdownView` (Prop `markBeforeLine`) einen Block auf oberster Ebene findet, der in Zeile *L* beginnt (mdast `position.start.line`); dort steht die Pille vor dem Block. Sonst keine Markierung, kein Rückfall (A-UX-33). „Seen“ → `clearNewSection()`. Jede Änderung der Auswahl, `startLoading`, `close` und jedes weitere Speichern in diesem Fenster setzen sie zurück.
- `firstContentLine(text)` und `findNewSectionLine(saved, line)` (`newSectionMarker`, rein): Zeilenenden `\r\n` und `\r` werden `\n`, Leerraum am Zeilenende entfällt; `firstContentLine` liefert die erste Zeile, die danach nicht leer ist. `findNewSectionLine` liefert die 1-basierte Nummer der einzigen gleichen Zeile im gespeicherten Text, bei keiner oder mehreren `null`. *Beispiel:* Endet das gespeicherte Ergebnis in einem offenen Codeblock, beginnt keine Block-Zeile mit der angehängten Überschrift → keine Markierung.
- Der Merker verfällt mit dem Eintrag (Verwerfen, Speichern, Ersetzen durch einen KI-Entwurf nach 2.10); „Replace result“ setzt ihn auf `null`; ein weiteres „Append as section“ ersetzt ihn (zuletzt angehängter Abschnitt, B-3 a).

**Zustandsabbildung.**

| Zustand | Technisches Verhalten |
|---|---|
| UI-003 „Use in result“ (sichtbar, Menü) | `isAdoptableAnswer`; Menü mit zwei Einträgen und Zusatztexten aus dem Design; Esc schließt, Fokus zurück auf die Schaltfläche |
| UI-003.summarizing, .permission, .read-only, .server-down, gelöschter Knoten | Tabelle „Gesperrt“ oben |
| UI-010 Variante „Replace with the chat answer?“ | `ReplaceDraftDialog` mit `variant: "adopt"` (Wortlaut, `alertdialog`, Größe S, Fokus auf „Keep my changes“); geöffnet nach `409 replace_confirmation_required` oder im Fall b nach `200`; read-only: „Replace with chat answer“ deaktiviert |
| UI-004 nach der Übernahme | Bearbeiten-Modus, Marke „Unsaved changes“, Metazeile „Started from the message of <Uhrzeit>“; Speichern, Schließen und Verwerfen nach 2.5 |
| UI-003 nach dem Schließen von UI-004 | Hinweis „Draft in this window“ mit „Continue editing“ und „Discard draft“, Marke „Draft“ im Baum (2.5) |
| UI-003 `draft no longer available` | `409 ai_draft_gone` aus UI-010 oder aus „Review AI draft“ (2.5): `planViewStore.draftGone`, Knoten neu laden; MSG-017 im Banner-Streifen (`Banner` `info` mit „Dismiss“, K-01); Texte in Eingabe, Editor und Dialogen bleiben |
| UI-003 Markierung „New“ | Pille mit „Seen“ nach den Regeln oben |

**Sequenz – Übernahme einer Antwort mit KI-Entwurf und ohne (F-16).**

```mermaid
sequenceDiagram
  autonumber
  actor P as Planer
  participant U as UseInResultAction
  participant API as result-routes
  participant R as ResultService
  participant L as EditLockRegistry
  participant D as AiDraftStore
  participant IS as inputStore
  participant PV as planViewStore

  P->>U: Append as section an der Antwort von 10:31
  U->>API: POST /api/plans/{planId}/nodes/{nodeId}/result-lock {purpose adopt, discardAiDraftId null}
  API->>R: acquireResultLock()
  alt Knoten gelöscht
    API-->>U: 404 node_not_found (MSG-004)
  else Vorhaben nur lesbar
    API-->>U: 409 plan_read_only (MSG-005)
  else Zusammenfassung läuft oder anderes Fenster
    API-->>U: 409 result_locked {reason} (MSG-003 bzw. UI-003.permission)
  else KI-Entwurf vorhanden
    R->>D: aktueller KI-Entwurf
    API-->>U: 409 replace_confirmation_required {aiDraftId}
    U-->>P: UI-010 Variante adopt, Fokus auf Keep my changes
    P->>U: Replace with chat answer
    U->>API: POST /api/plans/{planId}/nodes/{nodeId}/result-lock {purpose adopt, discardAiDraftId}
    API->>R: acquireResultLock()
    alt Kennung gleich
      R->>L: acquire(node, windowId)
      R->>D: delete(node, aiDraftId)
      API-->>U: 200 {resultLock mine}
      U->>IS: Eintrag aus gespeichertem Ergebnis, Leerzeile, Antwort
      U->>PV: openResultDialog(edit), Knoten neu laden
      U-->>P: UI-004 mit Unsaved changes, nichts gespeichert
    else anderer KI-Entwurf
      API-->>U: 409 replace_confirmation_required {aiDraftId} (UI-010 fragt erneut)
    else KI-Entwurf nicht mehr da
      API-->>U: 409 ai_draft_gone (MSG-017, Knoten neu laden)
    end
  else kein KI-Entwurf
    R->>L: acquire(node, windowId)
    API-->>U: 200 {resultLock mine}
    U->>IS: Eintrag aus Ausgangstext, Leerzeile, Antwort
    U->>PV: openResultDialog(edit)
    U-->>P: UI-004 mit Unsaved changes, nichts gespeichert
  end
```

*Vereinfacht:* Nicht gezeigt sind `PlanService` (delegiert ohne eigene Regel), der Fall b (eigene geänderte Bearbeitung bei „Replace result“: UI-010 nur im Fenster nach `200`) und die Anzeige der Meldungen.

**Prüfhinweise:** AC-REQ-075-01 bis -16, AC-REQ-073-11, AC-REQ-071-09; F-ADO-01 bis F-ADO-10 in Abschnitt 6; Unit-Tests `result-adoption.test.ts` (jede Zeile der Textregeln, Ausgangstext mit und ohne KI-Entwurf und eigene Bearbeitung) und `new-section-marker.test.ts` (Zeilenenden, Leerraum, keine, eine, zwei Fundstellen); Integration `result-service.test.ts` (alle Antworten von `purpose: "adopt"`, Löschen genau des bestätigten KI-Entwurfs, kein Löschen ohne Kennung).

### 2.18 F-17 Fortschrittszähler [v0.31]

**Bezug:** REQ-076, A-18; Design 0.5 UI-003 („Aufbau“ Baum, Annahme „Zähler“, Responsive), A-UX-23, A-UX-32. **Komponenten:** web-ui `progressCount`, `WorkspaceLayout`, `planViewStore`; kein Server-Anteil (Baseline v0.10 Abschnitt 4 lässt die Wahl offen; der Baum mit `resultStatus` je Knoten liegt im Fenster ohnehin vor).

- **Zählung (`countFixedNodes(nodes)`, rein):** `total` = Anzahl der Einträge von `PlanViewDto.nodes` (alle Knoten mit Wurzel, unabhängig vom Klappzustand, REQ-076 Regel 1), `fixed` = Einträge mit `resultStatus === "fixed"`. Vorschläge, KI-Entwürfe und Ergebnisbearbeitungen stehen nicht im Baum und zählen deshalb nie (Regel 2). Text `messages["UI-003.progressCount"](fixed, total)` „<x> of <n> fixed“.
- **Ort:** Kopf des Baum-Bereichs; bei eingeklapptem Baum (52 px) nur im zugänglichen Namen und Tooltip von „Expand plan“ („Expand plan, 3 of 12 fixed“); unter 1024 px sichtbar in der Leiste „Show plan“/„Hide plan“ und in deren Namen („Show plan, 3 of 12 fixed“), im aufgeklappten Bereich kein zweiter Zähler (A-UX-32). Nicht in UI-001 (AC-REQ-076-10).
- **Aktualität (Regel 3):** Der Zähler wird bei jedem Rendern aus `planViewStore.view.nodes` berechnet. Jede ändernde Antwort enthält den neuen Baum (`tree` bei Anlegen, Übernehmen von Vorschlägen, Löschen, Verschieben, Speichern eines Ergebnisses; 2.4, 2.5, 2.9), also aktualisiert er sich im selben Rendern wie Baum und Statussymbol (REQ-053). Andere Fenster: beim erneuten Öffnen des Vorhabens (`GET /api/plans/:planId`); außerdem übernimmt `planViewStore.setNode` seit v0.31 den Status des geöffneten Knotens aus `NodeDetailDto.result` (`result?.status ?? "open"`) in seine Baumzeile, wie bisher `hasAiDraft` (AL-19). Neue oder gelöschte Knoten zeigt ein anderes Fenster erst beim erneuten Öffnen des Vorhabens.
- Kein Endpunkt, kein Feld, keine Datei, kein Ereignis. Kein Sequenzdiagramm: Die Zählung findet in einer Einheit ohne Aufruf statt.

| Zustand | Technisches Verhalten |
|---|---|
| UI-003 Baumkopf | `countFixedNodes` über den geladenen Baum; „0 of 1 fixed“ für ein neues Vorhaben (AC-REQ-076-08) |
| UI-003 Baum eingeklappt / unter 1024 px | Name und Tooltip von „Expand plan“ bzw. Text und Name der Leiste „Show plan“/„Hide plan“ |
| UI-003.loading | kein Zähler, bis der Baum geladen ist |

**Prüfhinweise:** Unit-Test `progress-count.test.ts` (Beispiele aus REQ-076 und AC-REQ-076-01 bis -08); E2E AC-REQ-076-01 bis -10 (F-CNT-01 in 6).

### 2.19 F-18 Arbeitsbereich, Layout-Einstellungen und Zoom [v0.31]

**Bezug:** REQ-077, REQ-052 (Ausnahme), REQ-062, REQ-067, A-17; Design 0.5 UI-003 („Aufbau“, „Banner-Streifen“, „Merken im Browser“, „Trenner der Ergebnis-Spalte“, „Responsive und Barrierefreiheit“), UI-004 und UI-008 (Responsive), `DESIGN.md` (Maße, Dialoggrößen), A-UX-22, A-UX-25, A-UX-28; Baseline v0.10 Abschnitte 3, 4, 6, 8, 9. **Komponenten:** web-ui `WorkspaceLayout`, `ResultSplitter`, `layoutSettingsStore`, `useLayoutTier`, `WorkspaceScreen`, `NodeHeader`, `ObjectiveSection`, `PlanTree`, `ResultSection`, `ModalDialog`, `ContextPanel`; kein Server-Anteil.

**Aufbau.** Über allem wie bisher `ServerDownBanner` (MSG-013) und `AppHeader`. Darunter der **Banner-Streifen** von `WorkspaceScreen` (A-UX-28) mit den Meldungen, die den ganzen Knoten oder das Vorhaben betreffen: MSG-001, MSG-004, MSG-005, MSG-011 und MSG-017 (K-01); außerdem Meldungen aus Aktionen ohne eigene Fläche (Export: MSG-010, MSG-002; MSG-002 aus „Move up/down“). Meldungen einzelner Aktionen stehen an ihrer Stelle: in der Chat-Spalte über der Aktionszeile der Eingabe (MSG-002, MSG-003, MSG-009, MSG-015, Banner von MSG-007; K-02), in der Ergebnis-Spalte (MSG-016, MSG-003 aus „Summarize with AI“, MSG-002 aus „Discard draft“) und in den Dialogen. Darunter `WorkspaceLayout` mit Baum-Bereich (`PlanTree`), Chat-Spalte (`NodeHeader` mit `ObjectiveSection`, `ChatSection`, `ChatComposer`) und Ergebnis-Bereich (`ResultSection`) mit `ResultSplitter` dazwischen.

**Layout-Stufen (`useLayoutTier`).** `matchMedia` mit denselben Grenzen wie `base.css`: `wide` ab 1280 CSS-px, `medium` 1024 bis unter 1280, `narrow` unter 1024 (Browser-Zoom verkleinert die CSS-Breite: 125 % → 1024, 150 % → ca. 853, 200 % → 640 bei 1280 px Fensterbreite). Die Darstellung selbst ist CSS; Code braucht die Stufe nur für Merken, Trenner, Schublade und die Tabs in UI-004.

| Stufe | Baum-Bereich | Ergebnis-Bereich | Trenner | Ein-/Ausklappen |
|---|---|---|---|---|
| `wide` | 260 px, eingeklappt 52 px nach `planCollapsed` | `resultWidth` (320 bis 640 px), eingeklappt 44 px nach `resultCollapsed` | ja | gemerkt (unten) |
| `medium` | 52 px; „Expand plan“ zeigt ihn mit 260 px | fest 320 px; „Collapse/Expand result“ möglich | nein | nur im Fenster |
| `narrow` | Leiste „Show plan“/„Hide plan“ mit Zähler über dem Knotenkopf, Anfang zu (B-1); offen höchstens 40 % der Fensterhöhe, mindestens 120 px, scrollt in sich | Schublade von rechts (React Aria `Modal`/`Dialog`, 420 px bzw. 92 % der Breite), geöffnet mit „Result“ im Knotenkopf, Schließen-Kreuz, Esc, Fokus zurück auf „Result“; Inhalt und Aktionen wie die Spalte, **[v0.35, N-36]** bei server-down dazu MSG-013 (unten) | nein | nur im Fenster |

- *Im Fenster* heißt: Zustand in `WorkspaceLayout` je Stufe, nicht gemerkt, ohne Wirkung auf die gemerkten Werte; er bleibt beim Knotenwechsel und beim Wechsel der Zoomstufe für die Lebensdauer von `WorkspaceLayout` (AL-20). Ab 1280 px gelten wieder die gemerkten Werte (REQ-077 Regel 6, AC-REQ-077-11).
- *Höhe:* Ab 1024 px hat der Rahmen die Höhe des Fensters unter Kopfzeile und Banner-Streifen, jede Spalte scrollt für sich, der Knotenkopf steht oben, die Eingabe unten. Unter 1024 px scrollt die Seite als Ganzes, der Chat-Verlauf hat `min-height: 160px` und scrollt darüber hinaus in sich, die Eingabe steht am Ende der Seite (Flex, nicht `sticky`), der Banner-Streifen scrollt mit (B-2). Die Eingabe wächst bis 6 Zeilen, danach scrollt sie. Alles ohne Messen per Skript.
- *Eingeklappt:* Baum 52 px mit Statussymbolen; `PlanTree` mit Prop `compact`: Zeilen bleiben `row` mit vollem Namen und Tastaturbedienung, der Zeilen-Tooltip zeigt „<voller Titel> · <Statuswort>“ (2.16). Ergebnis 44 px mit Statussymbol und „Expand result“.
- *server-down:* Trenner und Ein-/Ausklappen bleiben bedienbar und nicht `aria-disabled` (Design UI-003 `server-down`); sie brauchen den Server nicht. **[v0.35, N-36]** Dazu gehören „Result“, Schließen-Kreuz und Esc der Schublade. Die Schublade ist ein Dialog im Sinne von Design UI-003 „Zustand server-down in Dialogen“ (Design: „Dialogfläche“). Bei server-down zeigt sie zusätzlich `ServerDownBanner` (MSG-013) als erstes Element über dem Inhalt der Spalte, wie `ModalDialog` (2.2). Grund: Bei offener Schublade blendet React Aria die übrige Seite für Hilfstechnik aus, und unter 1024 px kann das Banner der Seite weggescrollt sein.

**Layout-Einstellungen (`layoutSettingsStore`, REQ-077).**
- *Ort:* `window.localStorage` der Adresse, ein Eintrag mit dem festen Schlüssel `ramifold.layout`, Wert JSON `{"resultWidth": <Zahl>, "planCollapsed": <true|false>, "resultCollapsed": <true|false>}`; jedes Feld darf fehlen. Kein Pfad, keine Vorhaben-, Knoten- oder Instanzkennung, keine Inhalte (REQ-077 Regel 2, Baseline Abschnitt 4). Nur diese Einheit greift auf `localStorage` zu (ESLint `no-restricted-globals` und `no-restricted-properties` für `localStorage` und `sessionStorage` in `src/web` außer dieser Datei); der Server bekommt die Werte nie.
- *Lesen:* einmal beim Laden des Moduls, synchron vor dem ersten Rendern (kein sichtbares Umspringen). Je Feld: `resultWidth` gültig, wenn endliche Zahl von 320 bis 640 (dann gerundet), `planCollapsed` und `resultCollapsed` gültig, wenn boolesch; sonst Standard dieser Einstellung (400, `false`, `false`; REQ-077 Regel 1, AC-REQ-077-10). Nicht parsebarer Wert oder Ausnahme beim Zugriff → alle Standardwerte.
- *Schreiben:* nur in der Stufe `wide` und nur durch die Bedienung des Planers, über `setResultWidth(px)` (klemmt auf 320 bis 640), `setPlanCollapsed(value)` und `setResultCollapsed(value)`. Zuerst ändert sich der Zustand im Fenster; dann liest die Einheit den Eintrag neu, behält dessen gültige Felder, setzt nur das geänderte Feld und schreibt den Eintrag (eine Anweisung, synchron). So überschreibt ein Fenster nie eine Änderung eines anderen Fensters an den anderen Werten (Hinweis aus MAR-2124). Die Breite wird beim Ziehen erst beim Loslassen geschrieben, per Tastatur je Schritt.
- *Fehler:* Jede Ausnahme von `localStorage` (gesperrt, voll, privates Fenster) wird gefangen und verworfen; der Wert gilt bis zum Neuladen nur im Fenster. Keine Meldung, keine Konsolenausgabe, kein Aufruf an den Server, keine Wirkung auf andere Funktionen (REQ-077 Regel 5, AC-REQ-077-09).
- *Kein Live-Abgleich:* kein Listener auf das `storage`-Ereignis; andere Fenster derselben Adresse übernehmen eine Änderung beim Neuladen (REQ-077 Regel 3, AC-REQ-077-12). `127.0.0.1` und `localhost` sowie verschiedene Ports sind verschiedene Adressen (Baseline v0.10).
- Nicht gemerkt: Klappzustand der Knoten (bleibt `planViewStore.expandedIds`, REQ-009), Zustände der Stufen `medium` und `narrow`, Auswahl, „New“.

**Sequenz – Layout-Einstellungen lesen und ändern (F-18).** Wie kommen die Werte aus dem Browser-Speicher, und was geschieht, wenn er nicht nutzbar ist? Vereinfacht: Ziehen und Ein-/Ausklappen laufen wie der Tastenschritt.

```mermaid
sequenceDiagram
  autonumber
  actor P as Planer
  participant WL as WorkspaceLayout
  participant LS as layoutSettingsStore
  participant B as localStorage

  Note over LS,B: beim Laden des Moduls, vor dem ersten Rendern
  LS->>B: getItem ramifold.layout
  alt Eintrag lesbar
    B-->>LS: JSON, jedes Feld geprüft, ungültige Felder Standard
  else fehlt, unlesbar oder Ausnahme
    B-->>LS: Standardwerte 400, ausgeklappt
  end
  P->>WL: Trenner mit Pfeil links (Stufe wide)
  WL->>LS: setResultWidth(416)
  LS->>LS: Zustand im Fenster ändern
  LS->>B: getItem, nur resultWidth setzen, setItem
  alt Speicher nicht nutzbar
    B--xLS: Ausnahme, still verworfen, Wert gilt bis zum Neuladen
  else gespeichert
    B-->>LS: ok
  end
  Note over WL,LS: Stufen medium und narrow: nur Zustand in WorkspaceLayout, kein Aufruf an layoutSettingsStore
```

**Trenner (`ResultSplitter`, nur Stufe `wide` bei ausgeklapptem Ergebnis).** `role="separator"`, `aria-orientation="vertical"`, `aria-valuemin="320"`, `aria-valuemax="640"`, `aria-valuenow` = Breite, `aria-label` „Resize result“ (`messages`, Name der Aktion im Design), `tabIndex=0`, sichtbarer Fokus. Tastatur nach dem Muster „Window Splitter“: ← schiebt den Trenner nach links, das Ergebnis wird 16 px breiter, → 16 px schmaler, mit Umschalt je 64 px; Home 320, End 640 (AL-21). Doppelklick 400. Ziehen mit der Maus nur zusätzlich (Pointer Events mit `setPointerCapture`, Breite = Startbreite + Startposition − aktuelle Position, begrenzt auf 320 bis 640).

**Knotenkopf (`NodeHeader`, `ObjectiveSection`).** „<Nr> <Titel>“ genau einmal (höchstens zwei Zeilen, voller Titel im Tooltip), darunter der Auftrag einzeilig mit „more“/„less“ (`aria-expanded`, klappt an Ort und Stelle als Markdown auf; leer: „No objective.“ ohne „more“). Rechts „Add child“ (Text und `add-child`) und „More actions“ (`IconButton` `more-actions`, React Aria `MenuTrigger`/`Menu`): Rename, Edit objective, Move up, Move down, Trenner, „Delete node …“ (rot, `delete`; nicht an der Wurzel). „Move up“ beim ersten und „Move down“ beim letzten Kind als `disabledKeys`. Nach „Move up/down“ schließt das Menü, der Fokus geht auf „More actions“, Statusmeldung „Moved to position <n>“. Unter 1024 px zusätzlich „Result“ (Statussymbol und Text), nur wenn `WorkspaceLayout` `onOpenResult` übergibt.

**Dialoge (`ModalDialog`, Prop `size`).** `s` 480 px, `m` 640 px, `l` 1240 px (höchstens 92 % der Breite, 90 % der Höhe). In der Stufe `medium` nutzen `m` und `l` 92 % der Breite, in `narrow` füllen `m` und `l` die Breite, `l` ist Vollbild. Schaltflächen rechts, die primäre ganz rechts, die sichere Wahl links davon; Anfangsfokus: Titel bei Hinweisen (UI-005, UI-009), erstes Feld bei Formularen (UI-002, UI-006), sichere Wahl bei Bestätigungen (UI-007, UI-010, „Discard draft“). Größen: UI-002, UI-005, UI-006, UI-009 `m`; UI-007, UI-010 und die Rückfrage „Discard the draft?“ `s`; UI-004 `l`; UI-011 unverändert `m`. UI-008 (`ContextPanel`) überdeckt modal den Ergebnis-Bereich (unter 1024 px die volle Breite); der Chat bleibt sichtbar, ist aber nicht bedienbar (B-3 c); Esc oder „Close“ schließt, Fokus zurück auf „Show context“.

| Zustand | Technisches Verhalten |
|---|---|
| UI-003.default (≥ 1280 px) | drei Spalten nach den gemerkten oder Standardwerten (AC-REQ-077-01, -02, -03) |
| UI-003 `collapsed` | Baum 52 px bzw. Ergebnis 44 px nach `planCollapsed`/`resultCollapsed` |
| UI-003 1024 bis 1279 px | Stufe `medium` (Tabelle oben) |
| UI-003 `narrow` (unter 1024 px), Schublade | Stufe `narrow` (Tabelle oben); Höhe nach B-2 |
| UI-003.server-down (Layout) | Trenner, Klappen und Schublade bedienbar; **[v0.35, N-36]** Schublade mit MSG-013 (oben) |
| UI-004, UI-005, UI-006, UI-007, UI-009, UI-010 (Größe und Responsive) | `ModalDialog` nach Größe und Stufe; UI-004 unter 1024 px mit Tabs „Edit“/„Preview“ (2.5) |
| UI-008 | modal über dem Ergebnis-Bereich |

**Prüfhinweise:** Unit-Tests `layout-settings-store.test.ts` (Lesen mit gültigem, fehlendem, unlesbarem und von Hand geändertem Eintrag; Schreiben nur des geänderten Felds bei fremdem Eintrag; Ausnahmen beim Lesen und Schreiben ohne Konsolenausgabe; Klemmen 700 → 640, 300 → 320), `result-splitter.test.tsx` (Tasten, Grenzen, Doppelklick); E2E F-LAY-01 bis F-LAY-12 in Abschnitt 6 (**[v0.33, N-32]** F-LAY-10: Banner-Streifen; **[v0.35]** F-LAY-11: Dialoge, N-37; F-LAY-12: Schublade bei server-down, N-36).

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

**[v0.31] Fensterlokales Modell – Was hält `web-ui` nur im Fenster oder im Browser?** Gezeigt sind nur Typen, die das Delta v0.5 anlegt oder ändert: `ResultEdit` (Eintrag im `inputStore`, 2.5, 2.17) vollständig, `LayoutSettings` (`layoutSettingsStore`, als JSON unter `ramifold.layout` im Browser, 2.19) vollständig, `PlanViewState` nur mit den neuen Feldern von `planViewStore` (2.5, 2.17). Nichts davon kennt der Server; `aiDraftId`, `adoptedFrom`, `appendedFirstLine`, `resultDialog`, `newSection` und `draftGoneNodeId` dürfen `null` sein.

```mermaid
classDiagram
  class ResultEdit {
    +string text
    +"saved" | "ai_draft" | "empty" basis
    +string aiDraftId
    +string originalText
    +AdoptedFrom adoptedFrom
    +string appendedFirstLine
  }
  class AdoptedFrom {
    +string messageId
    +string at
  }
  class LayoutSettings {
    +number resultWidth
    +boolean planCollapsed
    +boolean resultCollapsed
  }
  class PlanViewState {
    +ResultDialog resultDialog
    +NewSection newSection
    +string draftGoneNodeId
  }
  class ResultDialog {
    +string nodeId
    +"read" | "edit" mode
  }
  class NewSection {
    +string nodeId
    +string versionId
    +string firstLine
  }
  ResultEdit "1" *-- "0..1" AdoptedFrom : Herkunft im Fenster
  PlanViewState "1" *-- "0..1" ResultDialog : UI-004 offen
  PlanViewState "1" *-- "0..1" NewSection : Markierung New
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
.github/workflows/ci.yml, macos-integration.yml, release.yml
THIRD_PARTY_NOTICES.md, README.md
```

**Testordner und CI-Gate (v0.12, N-03; v0.32, N-30; v0.33, N-33; v0.34, N-35).** Das CI-Gate jedes Pull Requests (`ci.yml`, Baseline Abschnitt 11) umfasst genau Lint, Typprüfung, `test/unit`, `test/integration` und `test/e2e`. **[v0.34, N-35]** `test/integration` läuft im CI-Gate auf Ubuntu (`ubuntu-24.04`). Auf macOS (`macos-latest`) läuft es nicht auf Pull Requests, sondern im eigenen Workflow `macos-integration.yml` nach jedem Push auf `main`, nachts und per `workflow_dispatch` auf `main` (Owner-Entscheidung zu #395, Baseline v0.11 Abschnitt 11). Kein Pull Request zeigt dadurch einen macOS-Check; ein roter macOS-Lauf hält keinen Pull Request auf. Meldung und Abnahme: 6. `test/perf` (Zeitmessungen: REQ-053, REQ-054 und **[v0.32, N-30]** Zeitgrenzen aus Baseline, Spezifikation und abgeleiteten Kriterien, z. B. 2.2) gehört **nicht** dazu: Laut Owner-Entscheidung auf MAR-1418 prüft der Owner die Grenzwerte erst am Ende lokal und manuell. Die Trennung entsteht allein über die Auswahl der Testdateien: `playwright.config.ts` hat `testDir: "test/e2e"`, die Vitest-Projekte `unit` und `integration` schließen nur `test/unit/**` bzw. `test/integration/**` ein, und `test/perf` hat eine eigene Konfiguration `playwright.perf.config.ts` (`testDir: "test/perf"`, nur Chromium, `workers: 1`, 1280 × 800), die nur das Skript `test:perf` lädt. Weder `ci.yml` noch `release.yml` rufen `test:perf` auf. Zeitgrenzen werden nur in `test/perf` geprüft. **[v0.32, N-30]** Maßgeblich ist, was ein Test prüft, nicht woher die Zahl stammt (REQ-053, REQ-054, Baseline, diese Spezifikation oder ein abgeleitetes Kriterium `DER-*`): Eine Obergrenze für eine gemessene Dauer und eine Mindestrate einer Verarbeitung stehen nur in `test/perf`. In `test/unit`, `test/integration` und `test/e2e` sind als Zeitvergleich nur erlaubt: (a) technische Limits gegen Hänger (`testTimeout`, die Standard-Wartezeit von `expect` oder eine längere, `vi.waitFor` mit großzügiger Grenze; **[v0.33, N-33]** in `test/e2e` zentral: Testzeit 60 s und `expect.timeout` 15 s in `playwright.config.ts`, Start einer Instanz 30 s (`START_TIMEOUT_MS` in `test/helpers/ramifold-process.ts`); eine eigene Grenze setzt ein Test nur, wenn sie länger ist, mit Kommentar); (b) programmiertes Zeitverhalten von Ramifold (z. B. Freigabe der Bearbeitungssperre 2 s nach dem Ende des SSE-Stroms, 2.5; Timeout 1 s der Sperrprüfung beim Start, 2.1; `SIGKILL` 3 s nach `SIGTERM`, 2.6), geprüft als Untergrenze, eine Obergrenze nur mit mindestens dem doppelten programmierten Wert; (c) Unterscheidungsgrenzen zwischen zwei Abläufen, deren Dauer sich mindestens um den Faktor 2 unterscheidet (z. B. 5 s für „abgebrochen statt `slow_10s` abgewartet“); (d) in Last- und Wettlauftests eine Mindestmenge statt einer Rate (2.12). **[v0.33, N-33]** Ein `timeout` unter 5 s (bis v0.32: unter der Standard-Wartezeit von `expect`, damals 5 s) drückt immer eine Zeitgrenze aus und ist dort nicht erlaubt; in `test/e2e` einer zwischen 5 s und 15 s nur nach (b) oder (c), mit Kommentar. Die Installationsprobe REQ-066 in `release.yml` (5) ist kein Test des CI-Gates und bleibt. Ein Test in `test/perf` gibt je Messreihe 95. Perzentil und Maximum aus und schlägt bei Überschreiten eines Grenzwerts fehl; das betrifft nur den manuellen Lauf mit `npm run build && npm run test:perf` und hält keinen Pull Request auf.

**Nachweis unter Last [v0.33, N-33].** Verlangt ein Issue einen Nachweis unter Last, gilt das Lastprofil: 2 Worker plus CPU-Last, 1-min-Load etwa das Dreifache der Kernzahl (gültig 2,5- bis 4-fach), `nproc` und `uptime` zu Beginn und am Ende im Pull Request; der Vergleichslauf auf `main` im selben Profil. Müssen Schritte während eines Ablaufs fallen, belegt zusätzlich eine nicht eingecheckte Verzögerungsprobe die Ursache (`main` scheitert, Head besteht). Ausfälle über dem Vierfachen sind kein Befund, solange sie im Lastprofil und in der CI nicht auftreten.

**Abhängigkeitsrichtung** (Baseline Abschnitt 12, durch ESLint `no-restricted-imports` erzwungen): `http` → `plan/plan-service` → (`plan/*`, `context`, `agent`, `area`); `http` und `plan` → `events` (`WindowHub`: `event-routes` registriert Ströme, `AiRequestCoordinator` sendet Ereignisse); `events` importiert weder `http` noch `plan`; `context` rein (keine Ein-/Ausgabe); `agent` kennt keinen Plan und meldet über Rückrufe aus `AgentRunSpec`; nur `area` nutzt `node:fs`; `web` importiert vom Server nur `src/shared`. **[v0.31]** ESLint `no-restricted-globals` und `no-restricted-properties`: `localStorage` und `sessionStorage` nur in `src/web/state/layout-settings-store.ts` (2.19).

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
| `apiSchemas` | `src/shared/api-schemas.ts` | zod-Schemata und Typen aller Anfragen und Antworten (DTOs); **[v0.31]** `acquireResultLockRequestSchema` (Zweck der Sperre, 2.5) | alle |
| `sseEvents` | `src/shared/sse-events.ts` | Typen und Schemata der vier SSE-Ereignisse | F-02, F-07 |
| `codes` | `src/shared/codes.ts` | Fehlercodes, Ursachen-Codes (14), Schreib-Ursachen, Unlesbarkeits-Ursachen; `writeCauseOf(errno)`: Zuordnung der Schreibfehler nach 2.0 (v0.23, N-22: bisher in `plan-errors.ts`, jetzt hier, damit auch `WriteQueue` sie nutzt); `errnoCodeOf(error)` mit der Konstante `ERRNO_CODE` (`^E[A-Z0-9]{1,15}$`): einzige Erkennung eines `errno`-Codes nach 2.0 (v0.24, N-24); **[v0.31]** Fehlercode `ai_draft_gone` | CC-12, REQ-003, REQ-072 |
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
| `AiDraftGoneError` **[v0.31]** | `src/server/plan/plan-errors.ts` | Fehlerklasse für `409 ai_draft_gone` (ohne `details`); `ReplaceConfirmationRequiredError` in derselben Datei trägt seit v0.31 optional `aiDraftId` | REQ-071, -073, -075 |
| `TreeModel` | `src/server/plan/tree-model.ts` | reine Baumfunktionen: Ordnung, Nummern, Tiefe, Teilbaum, Zählungen, DTOs; `nodeRefOf(plan, nodeId)`: `{nodeId, nodeNumber}` eines Knotens des Vorhabens oder `null`, wenn es ihn nicht gibt (Knoten einer Meldung `save_failed`, v0.23, N-22) | F-04, REQ-007 bis -010, -015, -063 |
| `positionKeys` | `src/server/plan/position-keys.ts` | Positionsschlüssel erzeugen, auch für die Standardschlüssel von `seedScenarios` (v0.19, N-17). Das Format prüft `positionKeySchema` in `fileSchemas`, weil `area` nicht aus `plan/` importiert (4.1) | REQ-011, -014, -039 |
| `TreeEditService` | `src/server/plan/tree-edit-service.ts` | Knoten anlegen, umbenennen, Auftrag ändern, verschieben, löschen | F-04 |
| `ResultService` | `src/server/plan/result-service.ts` | Ergebnis speichern, Sperre einholen und abgeben; **[v0.31]** Sperre nach Zweck (`edit`, `review_ai_draft`, `adopt`) mit Verwerfen genau des bestätigten KI-Entwurfs im selben Schritt, Prüfung von `discardAiDraftId` beim Freigeben (2.5, 2.17) | F-05 |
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
| `ownSummaryEnd` | `src/web/app/own-summary-end.ts` | **neu in v0.25.** `registerOwnSummaryEnd(deps)`: fensterweite Behandlung des Endes einer eigenen Zusammenfassung nach 2.10 „Ende im auslösenden Fenster“. Ob der Knoten sichtbar ist, fragt es nur über `planViewStore.showsNode`, vor dem ersten Aufruf und nach dem Laden (v0.25 überarbeitet, FIND-041). Knoten sichtbar → KI-Entwurf laden, Eintrag im `inputStore` zum KI-Entwurf machen (ohne Eintrag vorher Sperre holen, dann laden; bei `409 result_locked` kein Eintrag); nicht sichtbar → Eintrag entfernen und eigene Sperre freigeben, ohne Eintrag kein Aufruf an den Server; `windowStore.summaryFailure` nur bei sichtbarem Knoten setzen. Hört auf `windowStore.onOwnRequestEnded` (nur `kind: "summarize"`), unabhängig vom eingehängten Screen; **[v0.31]** öffnet nach `complete` bei sichtbarem Knoten UI-004 über `planViewStore.openResultDialog` (2.10) | F-10, REQ-071, REQ-073 |
| `router` | `src/web/app/router.ts` | Pfade `/` und `/plans/:planId`, Navigation per History-API | FLOW-001 |
| `usePageTitle` | `src/web/app/page-title.ts` | Seitentitel (A-UX-16) | CC-13 |
| `ApiClient` | `src/web/api/api-client.ts` | `fetch` mit Headern und Anfrage-ID, Fehlerkörper → Typen, server-down; Prüffunktionen für Fehlerantworten (`saveFailureCauseOf`, `resultLockedReasonOf`, seit v0.28 `isNodeNotFound` für `404 node_not_found`, 2.4 N-28) | F-02 |
| `EventStreamClient` | `src/web/api/event-stream-client.ts` | `EventSource`, Ereignisse an Stores, kein Wiederverbinden | F-02, F-07 |
| `windowStore` | `src/web/state/window-store.ts` | Verbindung, Instanz, Agent-Befund, laufende Anfrage, Live-Teile, read-only je Vorhaben, Bestätigung; seit v0.25 auch **die eigenen KI-Anfragen dieses Fensters** (alle drei Arten): `ownRequestStarted(requestId, {kind, planId, nodeId})` nach `202`, Erkennen des Endes auch vor der `202`-Antwort, `onOwnRequestEnded(listener)` mit `(request, end)`, `isOwnRequest(requestId)`, `summaryRunningIn(planId, nodeId)` (2.10) und `summaryFailure` (MSG-016/MSG-004 für den Knoten, den das Fenster beim Ende zeigt, `planViewStore.showsNode`). Die bisherige Buchführung in `WorkspaceScreen` (`ownRequests`, `suggestRequests`) zieht hierher. Seit v0.27 `ownSummaryIn(planId, nodeId): string \| null`: die `requestId` der eigenen, noch nicht beendeten Zusammenfassung dieses Knotens ab der `202`-Antwort, sonst `null`; einzige Quelle für Banner und „Stop“ in UI-003.summarizing und für „Stop“ in UI-004.disabled (2.10) | F-02, F-06, F-07, F-09, F-10, F-11, F-12 |
| `planViewStore` | `src/web/state/plan-view-store.ts` | geladener Baum, Knotendetail, Klappzustand; seit v0.25 (überarbeitet, FIND-041) der Zustand „kein Vorhaben“ mit `close()`, aufgerufen nur von `WorkspaceScreen` beim Aushängen (2.4), und die einzige Definition von „Fenster zeigt den Knoten“: `showsNode(planId, nodeId)` (2.10); seit v0.28 (N-28) `goneNodeId` mit `nodeGone(planId, nodeId)` (gewählter Knoten in einem anderen Fenster gelöscht, MSG-004) und `treeReloaded(planId, view)` (Baum neu laden ohne Wechsel der Auswahl) (2.4); **[v0.31]** `resultDialog` mit `openResultDialog`/`closeResultDialog` (UI-004 als Dialog), `newSection` mit `markNewSection`/`clearNewSection` („New“), `draftGoneNodeId` mit `draftGone`/`dismissDraftGone` (MSG-017); alle drei enden mit jeder Änderung der Auswahl, `startLoading` und `close`; `setNode` übernimmt auch `resultStatus` in die Baumzeile (2.5, 2.17, 2.18) | F-03, F-04, F-10, REQ-071 |
| `inputStore` | `src/web/state/input-store.ts` | fensterlokale Eingaben, `beforeunload`; seit v0.25 die reine Funktion `needsReplaceConfirmation(aiDraft, edit)`, einzige Stelle der Regel „ungespeichert“ (2.5 „Begriffe“). Sie ersetzt `hasResultEdit` aus #132 (PR #241), das für die Dialogregel zu grob ist; **[v0.31]** Felder `adoptedFrom` und `appendedFirstLine` in `ResultEdit`, reine Funktion `needsDiscardConfirmation(edit, saved)` (2.5 „Verwerfen“) | REQ-071, -073 |
| `messages` | `src/web/text/messages.ts` | alle Oberflächentexte (MSG, Toasts, Kurztexte der 14 KI-Ursachen und der 4 Ursachen beim Speichern); **[v0.31]** Texte des Designs 0.5, u. a. MSG-017, `UI-003.useInResult` und Unterpunkte, `UI-003.progressCount`, `UI-003.draftInThisWindow`, `UI-003.newSection`, `UI-003.sendHint`, `UI-003.resizeResult`, `UI-004.startedFromMessage`, `UI-010.adopt*`, `UI-005.addSelected`, `UI-009.whatIsSent` | REQ-068 |
| `ProjectListScreen` | `src/web/screens/project-list/ProjectListScreen.tsx` | UI-001 | F-03 |
| `CreateProjectDialog` | `src/web/screens/project-list/CreateProjectDialog.tsx` | UI-002; **[v0.31]** `ModalDialog` `m`, Enter im Feld „Title“ bestätigt (`isSubmitKey`) | F-03 |
| `UnreadableProjectDialog` | `src/web/screens/project-list/UnreadableProjectDialog.tsx` | UI-011 mit Eingabe `{title, cause, location}`; geöffnet von `ProjectListScreen` über „Details“ oder nach `409 plan_unreadable` beim Öffnen (2.3, v0.15, N-10) | F-03 |
| `WorkspaceScreen` | `src/web/screens/workspace/WorkspaceScreen.tsx` | UI-003 Aufbau, Banner-Bereich, Zustände read-only und permission; solange eingehängt, die Folgen beendeter Anfragen in der Anzeige (Chat neu laden, MSG-007, Vorschläge, MSG-015/-009, MSG-016/-004 aus `windowStore.summaryFailure`, „Draft“ bei jedem `complete`). Die Buchführung eigener Anfragen und die Behandlung des Endes für den `inputStore` liegen nicht mehr hier (`windowStore`, `ownSummaryEnd`). Beim Aushängen ruft es `planViewStore.close()` auf, in der Bereinigung eines eigenen `useLayoutEffect` ohne Abhängigkeiten, nicht in der des Ladeeffekts (v0.25 überarbeitet, 2.4, 2.10). Einzige Stelle für den Abbruch einer KI-Anfrage aus der Oberfläche (`POST /api/ai-requests/:requestId/abort`): reicht `onStop` an `ChatSection`, `SuggestionsPanel` und seit v0.27 an `ResultSection` und `ResultEditor`, für die Zusammenfassung gesetzt genau dann, wenn `windowStore.ownSummaryIn(planId, nodeId)` eine `requestId` liefert (2.10). Seit v0.28 (N-28) `404 node_not_found` beim Öffnen, bei „Move up/down“ und beim Laden von `deletion-impact`: `planViewStore.nodeGone`, Baum neu laden, MSG-004 im Banner-Bereich (2.4); seit v0.30 (FIND-045) beim Ende der eigenen Chat-Anfrage mit `reason: "node_deleted"` nur `planViewStore.nodeGone`, ohne Neuladen des Baums (2.7); **[v0.31]** Banner-Streifen (2.19); `onOwnRequestSubmitting(planId, nodeId)` setzt die Ende-Banner der vorigen eigenen Anfrage zurück (2.6). Nicht mehr hier (FIND-048): Aufbau der Spalten, „Show plan“/„Hide plan“ und `planColumnOpen` liegen in `WorkspaceLayout` (2.19); die Öffnungsregel von v0.25 (Eintrag → UI-004) entfällt (2.5 „Öffnen eines Knotens“) | F-04 bis F-13 |
| `WorkspaceLayout` **[v0.31]** | `src/web/screens/workspace/WorkspaceLayout.tsx` | Rahmen von UI-003 unter Kopfzeile und Banner-Streifen: Baum-, Chat- und Ergebnis-Bereich je Stufe (2.19), Ein- und Ausklappen (gemerkt nur in `wide`, sonst Zustand je Stufe im Fenster), Kopf des Baum-Bereichs mit Zähler, Leiste „Show plan“/„Hide plan“, Schublade des Ergebnisses und `onOpenResult` für `NodeHeader` unter 1024 px | REQ-062, -067, -076, -077 |
| `ResultSplitter` **[v0.31]** | `src/web/screens/workspace/ResultSplitter.tsx` | Trenner zwischen Chat und Ergebnis nach dem Muster „Window Splitter“: Tastatur, Doppelklick, Ziehen; meldet die Breite an `layoutSettingsStore` (2.19) | REQ-062, -077 |
| `progressCount` **[v0.31]** | `src/web/screens/workspace/progress-count.ts` | reine Funktion `countFixedNodes(nodes)` → `{fixed, total}` (2.18) | REQ-076 |
| `UseInResultAction` **[v0.31]** | `src/web/screens/workspace/UseInResultAction.tsx` | Menü „Use in result“ an einer übernehmbaren KI-Antwort mit dem ganzen Ablauf aus 2.17: Sperrgründe, `POST …/result-lock` mit `purpose: "adopt"`, UI-010 (Variante `adopt`), Eintrag im `inputStore`, Öffnen von UI-004 | REQ-075, -073, -071 |
| `resultAdoption` **[v0.31]** | `src/web/state/result-adoption.ts` | reine Funktionen der Übernahme: `isAdoptableAnswer`, `adoptionStartText`, `adoptedResultText` (2.17) | REQ-075 |
| `newSectionMarker` **[v0.31]** | `src/web/state/new-section-marker.ts` | reine Funktionen für „New“: `firstContentLine`, `findNewSectionLine` (2.17) | A-19, A-UX-33 |
| `DiscardDraftAction` **[v0.31]** | `src/web/screens/workspace/DiscardDraftAction.tsx` | „Discard draft“ in UI-003 und UI-004: Rückfrage nach `needsDiscardConfirmation`, `DELETE …/result-lock`, Eintrag entfernen, Fehler anzeigen (2.5) | REQ-073, -071 |
| `layoutSettingsStore` **[v0.31]** | `src/web/state/layout-settings-store.ts` | einzige Stelle mit Zugriff auf den Speicher des Browsers: Layout-Einstellungen lesen, prüfen, im Fenster halten und nur das geänderte Feld schreiben; Fehler still (2.19) | REQ-077, -052 |
| `useLayoutTier` **[v0.31]** | `src/web/state/layout-tier.ts` | Layout-Stufe `wide`/`medium`/`narrow` aus `matchMedia` mit den Grenzen aus `base.css` (2.19) | REQ-062, -077 |
| `isSubmitKey` **[v0.31]** | `src/web/components/keyboard-submit.ts` | reine Funktion: löst eine Taste das Absenden aus (`"enter"` oder `"mod_enter"`), nie während einer IME-Eingabe (`isComposing`, `keyCode` 229) (2.7) | REQ-062, A-UX-24 |
| `PlanTree` | `src/web/screens/workspace/PlanTree.tsx` | Baum (React Aria `Tree`), Statussymbole, Marken „Draft“ und „AI running“, „+n“, Klappen; setzt `textValue` aus `treeRowName`; **[v0.31]** Prop `compact` für den eingeklappten Baum (52 px, 2.19) | REQ-007 bis -010, -062 |
| `treeRowText` | `src/web/screens/workspace/tree-row-text.ts` | reine Funktionen `treeRowName` (zugänglicher Name der Baumzeile in fester Reihenfolge) und `treeRowTooltipText` (Tooltip-Text, voller Titel nur bei Kürzung) (2.16) | REQ-062 |
| `TreeRowTooltip` | `src/web/screens/workspace/TreeRowTooltip.tsx` | der eine Tooltip einer Baumzeile (Text aus `treeRowTooltipText`, Kürzung beim Erscheinen gemessen) bei Maus und Tastaturfokus, `Esc`, Portal (2.16) | REQ-062 |
| `NodeHeader` | `src/web/screens/workspace/NodeHeader.tsx` | Knotenkopf, Icon-Zeile der Knotenaktionen, „Delete“; **[v0.31]** Titel einmal, „Add child“, „More actions“ mit ⋯-Menü (Rename, Edit objective, Move up/down, Delete node …), unter 1024 px „Result“ (2.19) | REQ-011 bis -015 |
| `ObjectiveSection` | `src/web/screens/workspace/ObjectiveSection.tsx` | Auftrag anzeigen; **[v0.31]** einzeilig mit „more“/„less“ | REQ-010 |
| `ResultSection` | `src/web/screens/workspace/ResultSection.tsx` | Ergebnis, Rückfluss-Banner, KI-Entwurf-Hinweis, Ergebnis-Aktionen („Edit result“; „Summarize with AI“ seit v0.25 über `SummarizeAction`); seit v0.27 die Laufanzeige der Zusammenfassung nach 2.10 „UI-003 während der Anfrage“: Banner `running` mit `UI-003.summaryRunning` und „Stop“ (`onStop` von `WorkspaceScreen`) bei eigener Anfrage (`UI-003.summarizing`), Kurzform ohne „Stop“ bei fremder, keine bei server-down; **[v0.31]** Kopf mit „Edit result“, „Open result in large view“, „Collapse result“; Metazeile „Saved <Uhrzeit>“; Hinweis „Draft in this window“ mit „Continue editing“ und `DiscardDraftAction`; Pille „New“ mit „Seen“ (2.17); Banner der Spalte (MSG-016, MSG-003 aus „Summarize with AI“) | REQ-041 bis -046, REQ-021 |
| `ResultEditor` | `src/web/screens/workspace/ResultEditor.tsx` | UI-004 einschließlich des Zustands `disabled` mit Laufanzeige-Banner und „Stop“ (v0.25, 2.10; seit v0.27 `onStop` von `WorkspaceScreen`, Banner entfällt bei server-down; an seiner Stelle seit v0.29 der Entwurfshinweis wie vor der Anfrage); hängt `SummarizeAction` in der Fußleiste ein; `404 node_not_found` mit `isNodeNotFound`, MSG-004 als `NodeDeletedBanner`, Zustand in der Einheit (2.4 N-28; hier seit v0.30 genannt); **[v0.31]** Dialog `l` mit Lesen- und Bearbeiten-Modus, unter 1024 px Tabs, Schließen nach 2.5, Metazeile der Übernahme, nach `201` `markNewSection`/`clearNewSection`; hängt `DiscardDraftAction` ein; im Lesen-Modus während einer Zusammenfassung des Knotens die Laufanzeige wie `ResultSection` (2.10, AL-22) | F-05, F-10 |
| `SummarizeAction` | `src/web/screens/workspace/SummarizeAction.tsx` | **neu in v0.25.** Die Schaltfläche „Summarize with AI“ für UI-003 (`ResultSection`) und UI-004 (`ResultEditor`) mit dem ganzen Ablauf aus 2.10 „Auslösen“: Vorbedingungen wie bei „Send“, UI-009, Entscheidung über UI-010 mit `needsReplaceConfirmation` und dessen Anzeige (`ReplaceDraftDialog`), `POST …/summary/request`, Rückfälle bei `409 consent_required` und `409 replace_confirmation_required`, Meldung von `ownRequestStarted`, Rückgabe des Fokus auf ihre Schaltfläche (nach UI-009 und UI-010 und nach `failed` oder `aborted` der Zusammenfassung ihres Knotens; seit v0.27 in UI-003 nur, wenn der Fokus mit dem Banner verloren ging, auch bei server-down; in UI-004 immer, bei server-down seit v0.29 wie in UI-003; 2.10 „Wer was tut“). Andere Fehler gibt sie an die Ansicht weiter, die das Banner zeigt; **[v0.31]** ruft `onOwnRequestSubmitting` vor dem `POST` (2.6); liest `edit` in jeder Ansicht selbst aus dem `inputStore` (2.10 „Auslösen“, FIND-047); ist UI-004 offen, setzt nur die Instanz im Dialog den Fokus | F-10, REQ-041, REQ-073 |
| `ChatSection` | `src/web/screens/workspace/ChatSection.tsx` | Chatverlauf, Laufanzeige, Chat-Aktionen; **[v0.31]** „Send again“ ruft `onOwnRequestSubmitting` vor dem `POST` (2.6) | F-07 |
| `ChatMessageView` | `src/web/screens/workspace/ChatMessageView.tsx` | eine Nachricht mit Marken und „Send again“; **[v0.31]** hängt `UseInResultAction` an übernehmbare Antworten (2.17) | F-07 |
| `ChatComposer` | `src/web/screens/workspace/ChatComposer.tsx` | Eingabe, Send, Suggest, Show context; seit v0.28 `404 node_not_found` → `planViewStore.nodeGone` (2.4 N-28); **[v0.31]** Enter sendet (`isSubmitKey`), Hinweiszeile, Bannerplatz der Chat-Spalte über der Aktionszeile (K-02), „Show suggestions (n)“, ruft `onOwnRequestSubmitting` vor dem `POST` (2.6, 2.7, 2.9) | F-07 |
| `SuggestionsPanel` | `src/web/screens/workspace/SuggestionsPanel.tsx` | UI-005; `404 node_not_found` mit `isNodeNotFound`, MSG-004 als `NodeDeletedBanner` im Banner des Panels, Zustand in der Einheit (2.4 N-28; seit v0.30, FIND-046, statt eigener Prüfung); **[v0.31]** Dialog `m` mit Auswahl, „Add selected (n)“, „Select all“, „Close“ behält die Vorschläge (2.9) | F-09 |
| `NodeFormDialog` | `src/web/screens/workspace/NodeFormDialog.tsx` | UI-006; `404 node_not_found` mit `isNodeNotFound`, MSG-004 als `NodeDeletedBanner`, Zustand in der Einheit (2.4 N-28; hier seit v0.30 genannt); **[v0.31]** `ModalDialog` `m`, Tasten über `isSubmitKey` | F-04 |
| `DeleteNodeDialog` | `src/web/screens/workspace/DeleteNodeDialog.tsx` | UI-007; `404 node_not_found` von `DELETE` mit `isNodeNotFound`, MSG-004 als `NodeDeletedBanner` im Dialog, Zustand in der Einheit (2.4 N-28; seit v0.30, FIND-046, statt eigener Prüfung); **[v0.31]** `ModalDialog` `s`, ausgelöst aus dem ⋯-Menü | F-04 |
| `ContextPanel` | `src/web/screens/workspace/ContextPanel.tsx` | UI-008; **[v0.31]** modal über dem Ergebnis-Bereich (2.19) | F-08 |
| `ReplaceDraftDialog` | `src/web/screens/workspace/ReplaceDraftDialog.tsx` | UI-010; seit v0.25 geöffnet nur von `SummarizeAction` (aus UI-003 oder UI-004); **[v0.31]** zweite Variante `adopt` („Replace with the chat answer?“), geöffnet von `UseInResultAction` (2.17) | F-10 |
| `DataNoticeDialog` | `src/web/components/DataNoticeDialog.tsx` | UI-009 (beide Modi); **[v0.31]** `ModalDialog` `m`, Details als Disclosure (2.11) | F-11 |
| `AppHeader` | `src/web/components/AppHeader.tsx` | Kopfzeile beider Screens, Brotkrumen in UI-003 (Trenner `breadcrumb-separator`), Marken „Simulated AI“ und „Read-only“ | UI-001, UI-003 |
| `ServerDownBanner` | `src/web/components/ServerDownBanner.tsx` | MSG-013 | F-02 |
| `Banner` | `src/web/components/Banner.tsx` | Banner info/warn/error/success, seit v0.25 auch `running` (Laufanzeige UI-004.disabled, seit v0.27 auch UI-003.summarizing: Info-Farben, Symbol `ai-running`, `role="status"`); Symbol nur aus der Variante (`BANNER_ICON`, Erfolg ohne Symbol), in der Textfarbe des Banners (2.16); seit v0.28 `NodeDeletedBanner` (MSG-004) für UI-003 bis UI-007 (2.4 N-28; UI-005 seit v0.30); **[v0.31]** Art `draft` (Hinweis „Draft in this window“), MSG-017 als `info` mit „Dismiss“ | alle |
| `ToastRegion` | `src/web/components/ToastRegion.tsx` | flüchtige Erfolgsmeldungen, ohne Symbol | alle |
| `ModalDialog` | `src/web/components/ModalDialog.tsx` | modaler Dialog mit Banner-Platz (React Aria `Modal`, `Dialog`), optional Schließen-Schaltfläche (`showClose`, Symbol `close`) und Kopfsymbol mit `role="alertdialog"` (`headIcon`, 2.16); **[v0.31]** Prop `size` (`s`, `m`, `l`) mit Breiten je Layout-Stufe (2.19) | UI-002, -006, -007, -009, -010, -011 |
| `StatusBadge` | `src/web/components/StatusBadge.tsx` | Statuspille und Zustandsmarken („not sent“, „incomplete“, „not saved“, „aborted“), Symbol + Text, Symbol und Farben nur aus der Art (2.16) | REQ-007, -062 |
| `Icon` | `src/web/components/Icon.tsx` | Symbole als Inline-SVG aus `lucide-react`; `IconName` und `ICON_MAP` (Bedeutung → kanonischer Lucide-Export), einzige Stelle mit Lucide-Import (2.16); **[v0.31]** Bedeutungen nach Design 0.5 (2.16); `discard-draft` heißt jetzt `discard` (Verwerfen, auch je Vorschlag) | REQ-056, -061 |
| `IconButton` | `src/web/components/IconButton.tsx` | Schaltfläche nur mit Symbol: Tooltip, `aria-label`, deaktiviert per `aria-disabled` und fokussierbar; `TOOLTIP_DELAY_MS` (2.16) | REQ-062 |
| `MarkdownView` | `src/web/components/MarkdownView.tsx` | GFM-Darstellung ohne HTML, URL-Filter, Bilder als Link; **[v0.31]** Prop `markBeforeLine`: Pille „New“ vor dem Block auf oberster Ebene, der in dieser Zeile beginnt (2.17) | REQ-048, -060, -061 |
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
| `src/web/components/Icon.tsx` | Symbole (`ICON_MAP`) | neue Bedeutung nur, wenn die Icon-Tabelle von `DESIGN.md` sie nennt; je Bedeutung genau ein Symbol und umgekehrt, einzige Ausnahme `breadcrumb-separator`/`expand` (`DESIGN.md` v0.4.4; **[v0.31]** nach Design 0.5 `4ee0069` **[Revision 4]** weiterhin die einzige); nur kanonische Lucide-Exporte, keine Aliase; Test `icon-map.test.ts` mitpflegen |
| `src/web/styles/tokens.css` | Design-Tokens | nur aus `DESIGN.md` bzw. `mockups/base.css`; neues Kontrastpaar in `tokens.test.ts` aufnehmen |
| `tools/fake-claude/scenarios.mjs`, `tools/seed/seed-scenarios.ts` | Szenarien | eines je Testbedarf, Name in `snake_case` bzw. `kebab-case` |
| `package.json` | Skripte, Abhängigkeiten | neue Laufzeit-Abhängigkeit nur mit Begründung im Pull Request (R-07) |
| ESLint-Konfiguration **[v0.31]** | Sperre des Browser-Speichers | `localStorage`/`sessionStorage` nur in `layout-settings-store.ts`; keine weitere Ausnahme |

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
| T-16 **[v0.31]** | Sperre nach Zweck, Verwerfen mit Rückfrage, veralteter KI-Entwurf | `ResultService`, `apiSchemas`, `codes`, `AiDraftGoneError`, `DiscardDraftAction`, `needsDiscardConfirmation`, „Review AI draft“ mit Kennung, `planViewStore.draftGone` (MSG-017) | REQ-073 Regel 4, REQ-071 Regel 4 | keine | T-06, T-12 |
| T-17 **[v0.31]** | Übernahme aus dem Chat | `UseInResultAction`, `resultAdoption`, `ReplaceDraftDialog` (Variante), `inputStore` (Felder), `newSectionMarker`, `MarkdownView` (`markBeforeLine`), Herkunft und „New“ in `ResultEditor`/`ResultSection` | REQ-075, REQ-073 Regel 5 | keine | T-16 |
| T-18 **[v0.31]** | Arbeitsbereich nach Design 0.5 | `WorkspaceLayout`, `useLayoutTier`, `NodeHeader` (⋯-Menü), `ObjectiveSection`, `PlanTree` (`compact`), `ResultSection`, `ResultEditor` als Dialog, `ModalDialog` (`size`), `ContextPanel`, `SuggestionsPanel` als Dialog, `DataNoticeDialog`, Banner-Streifen, `isSubmitKey`, Ende-Banner (2.6), `Icon` | REQ-039, -062, -067, REQ-030 (Darstellung) | keine | T-04 bis T-13 |
| T-19 **[v0.31]** | Fortschrittszähler | `progressCount`, `planViewStore.setNode` (Status) | REQ-076 | keine | T-18 |
| T-20 **[v0.31]** | Layout-Einstellungen | `layoutSettingsStore`, `ResultSplitter`, ESLint-Regel | REQ-077, REQ-052 | keine | T-18 |

**[v0.31]** Reihenfolge nach Baseline v0.10 Abschnitt 12: zuerst T-16 und T-17 auf der gebauten Sperre und Verwaltung der KI-Entwürfe, dann T-19, dann T-20; T-18 begleitet. Gebautes ist betroffen (u. a. #131 Öffnungsregel und Rückfrage, #132, #136 bis #138, #109 Tastenbelegung, #124 bis #128 Vorschläge); den Zuschnitt macht der Product Owner. Dazu ohne Gate: #320 (Messung nach `test/perf`, 2.12) und #315 (Ende-Banner, 2.6).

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
| REQ-053 lokale Aktionen | Vorhaben vollständig im Speicher; je Aktion eine Datei; ändernde Antworten liefern den Baum mit; Stempelvergleich mit `stat` (≤ 50 ms bei 200 Knoten); **[v0.31]** Übernahme: eine Anfrage ohne Dateizugriff, Text im Fenster; Layout: nur im Browser; Zähler im selben Rendern wie der Baum | `test/perf/local-actions.spec.ts` (Seed `two-hundred`, je Aktionsart 100 Wiederholungen, 95 % ≤ 1 s, max ≤ 2 s; Export ≤ 5 s; **[v0.31]** zusätzlich „Append as section“ bis UI-004 sichtbar und ein Tastenschritt am Trenner bis zur neuen Breite); **[v0.31]** Stempelvergleich in `test/perf/plan-stamp.spec.ts` (2.12); nicht im CI-Gate, Prüfung durch den Owner am Ende lokal (4.1 N-03) |
| REQ-054 KI-Rückmeldung | `202` vor dem Prozessstart der Antwort; Laufanzeige mit `202`; `ai_chunk` je Teil sofort, SSE ohne Kompression und Pufferung (`reply.raw.write`) | Zeitmessung: `test/perf/ai-feedback.spec.ts` (Playwright, `ramifoldTest`, Szenarien `timestamps` und `parts_5x2s`, 50 Anfragen: Laufanzeige ≤ 1 s, Übergabe an den Coding-Agenten ≤ 2 s, jeder Teil ≤ 1 s nach Lieferung); nicht im CI-Gate, Prüfung durch den Owner am Ende lokal (4.1 N-03, v0.12 N-04). Im CI-Gate ohne Zeitgrenzen: Integration prüft, dass `202` vor dem Prozessstart der Antwort kommt und jeder gelieferte Teil als eigenes `ai_chunk` in Lieferreihenfolge ankommt |
| REQ-055 Integrität | `writeFileAtomic`, Anhängen ganzer Zeilen mit `fsync`, abgerissenes Chat-Ende vor dem nächsten Anhängen bereinigen (2.14), Löschen von den Blättern, Anlegen Wurzel vor `plan.json` | `test/nfr/crash-loop.test.ts`: 20 × `SIGKILL` während des Speicherns **und** während des Anhängens einer gestreamten Antwort (Szenario `parts_5x2s`); nach jedem Abbruch Neustart, im selben Chat eine weitere Frage senden bzw. „Send again“, Ramifold erneut neu starten und alle Vorhaben laden; Erwartung 0 unlesbare Vorhaben. Unit `chat-file.test.ts`: präparierte Dateien mit nicht parsebarem Bruchstück, mit gültiger Zeile ohne `\n`, ohne jedes `\n`; nach dem Anhängen ist jede Zeile parsebar. VM-Ausschalttest manuell (QA), ebenfalls mit Weiterschreiben im selben Chat |
| REQ-056 ohne Internet | keine externen Ressourcen; IBM Plex als eigene Dateien, Lucide als Inline-SVG im Bundle (2.16); **[v0.31]** Übernahme, Zähler und Layout ohne Netz | `test/nfr/offline.sh` (E2E ohne Netz, Linux-Netz-Namespace; **[v0.31]** mit F-ADO-01, F-CNT-01, F-LAY-02); Build-Prüfung der Schriftdateien (2.16) |
| REQ-052 Ausnahme **[v0.31]** | Layout-Werte nur im Browser, ein Eintrag ohne Inhalte und Pfad (2.19) | E2E AC-REQ-077-08 (Inhalt des Eintrags, Prüfsummen, `git status`; F-LAY-09) |
| REQ-057 nur lokal | `listen({host: "127.0.0.1"})` | Integration prüft gebundene Adresse; manuell vom Zweitrechner |
| REQ-058 fremde Webseiten | `requestGuard`, keine CORS, eigener Header, CSP | E2E mit Angriffsseite auf anderem Port |
| REQ-059 keine Zugangsdaten | Ramifold liest und schreibt keine; Umgebung von Claude Code unverändert, nichts protokolliert | `gitleaks` über `.ramifold/` nach Lauf mit echtem Claude Code (QA) |
| REQ-060 keine Ausführung | `MarkdownView`: `remark-gfm`, eigenes Remark-Plugin wandelt HTML-Knoten in Text (sichtbar, nie Element), `urlTransform` lässt nur `http:`, `https:`, `mailto:` zu, Links `target="_blank" rel="noopener noreferrer"`; Titel als React-Text; CSP `script-src 'self'` | E2E-Korpus mit Skript, Ereignis-Attribut, `javascript:`-Link in Chat, Ergebnis, Auftrag, Titel |
| REQ-061 keine Übertragung | Server hat keinen ausgehenden HTTP-Client außer der Sperrprüfung an `127.0.0.1`; Bilder als Link (`MarkdownView`); CSP `connect-src 'self'`, `img-src 'self' data:` | Netzwerkmitschnitt bzw. Netz-Namespace (Abschnitt 6) |
| REQ-062 Barrierefreiheit | React Aria Components (`Tree`, `Dialog`, `Modal`, `Button`, `TextField`, `Checkbox`, `TooltipTrigger`); Fokusrahmen 2 px aus Tokens; Marken mit Symbol und Text; Statussymbol im Baum mit Wort im Namen der Zeile und Tooltip; Icon-Buttons mit Namen, deaktiviert fokussierbar; Live-Regionen laut Design; unter 1024 px Planspalte über „Show plan“/„Hide plan“ mit `aria-expanded` (2.16); **[v0.31]** Trenner nach „Window Splitter“, Menüs und Dialoge aus React Aria, Ausweichlayouts nach 2.19 | axe in jedem E2E-Test je Ansicht; Tastatur-Durchlauf aller Abläufe (**[v0.31]** mit Übernahme und Trenner auf 320, 640 und 480 px); Viewport 640 × 400 als 200-%-Lauf, **[v0.31]** zusätzlich 1024 × 640 und 853 × 533 (F-LAY-05 bis F-LAY-07); `tokens.test.ts` (Kontraste) |
| REQ-063 Fehlerprotokoll | `ErrorReporter` (Abschnitt 2.14); `save_failed` je Schreibvorgang genau einmal nach „Wer `save_failed` meldet“ (v0.23, N-22); `internal_error` je unerwartetem Fehler genau einmal nach „Wer `internal_error` meldet“ (v0.24, N-25); beim Startabbruch TERM-Text als Fehlerzeile und `startup_failed` nur im Protokoll (N-05) | `test/integration/error-reporting.test.ts` mit den zehn Fällen; Fälle REQ-002/REQ-003: `stderr` genau eine Zeile = TERM-Text |
| REQ-064 Testbarkeit | `fake-claude` mit Szenarien, Auswahl per `RAMIFOLD_CLAUDE_CMD` | CI ohne Netzwerk und ohne Claude Code |
| REQ-065 Erweiterbarkeit | Format 1, ULIDs, Chat mit eigener ID und Knotenbezug, Antworten mit `replyTo`, unbekannte Felder bleiben erhalten, `AgentPort` | Architecture Review (Baseline Abschnitt 4) |
| REQ-066 Installation und Start | ein Befehl: `npm install -g https://github.com/MarloNET/Ramifold/releases/download/v0.1.0/ramifold-0.1.0.tgz` (fertig gebautes Paket am GitHub Release, Abschnitt 4.7 „Release“), Start `ramifold [ordner]`; Start ≤ 5 s ohne Warten auf Claude Code | Installationsprobe im Release-Workflow; manuell auf frischem Ubuntu 24.04 und macOS mit demselben Paket (QA, vor der Abnahme) |
| REQ-067 Browser | Playwright mit Chromium, Firefox, WebKit bei 1280 × 800 als Stellvertreter der unterstützten Browser (WebKit = Engine von Safari) | CI: alle E2E-Tests in allen drei Engines bei jedem Pull Request. **Grenze (FIND-031):** Die Playwright-Engines entsprechen etwa der aktuellen Hauptversion; echtes Safari auf macOS und die jeweils vorherige Hauptversion prüft die CI nicht. Dafür vor jeder Abnahme manueller Durchlauf der Abnahme-Abläufe (Vorlage 7.5) mit Tastatur und 200 % Zoom durch QA in Chrome und Firefox der vorherigen Hauptversion und, wenn ein Mac verfügbar ist, in Safari (aktuelle Version). Restrisiko und Owner-Entscheidung: TS-R-09, Briefing „Deine Entscheidungen“ |
| REQ-068 Englisch | alle Texte in `messages.ts` und `terminal-output.ts`, Wortlaut aus dem Design | Durchsicht bei deutscher System- und Browsersprache (QA) |

**Beobachtbarkeit:** nur Terminal und `local/errors.log` (REQ-063); keine Metriken, keine Telemetrie (REQ-061).

---

## 6. Verifikation

**Teststufen und Werkzeuge** (Baseline Abschnitt 11): Unit und Integration mit Vitest (Integration mit echten Temp-Ordnern und echtem `git`; in CI auf Ubuntu bei jedem Pull Request, **[v0.34, N-35]** auf macOS nach dem Merge auf `main`, nachts und von Hand, 4.1); End-to-End mit Playwright Test und `@axe-core/playwright` gegen einen echten Server mit `fake-claude`; manuelle Prüfungen mit echtem Claude Code durch QA vor der Abnahme.

**macOS-Integration nach dem Merge [v0.34, N-35].** Scheitert in `macos-integration.yml` ein Test (Schritt `npm run test:integration`, auch durch Abbruch nach Beginn der Tests, z. B. am Zeitlimit), legt der Workflow eine Inbox-Meldung mit `paperclip-inbox`, `to:product-owner`, `kind:bug-report` an (Lauf, Commit, Auslöser). Ist schon eine solche Meldung offen, ergänzt er sie mit einem Kommentar. Ein Abbruch, bei dem kein Runner zugewiesen wurde oder kein Test gelaufen ist, ist kein Befund; der nächste Lauf prüft denselben Stand mit. Vor der Abnahme hat der Abnahme-Commit einen grünen Lauf von `Integration (macos-latest)`; fehlt er wegen eines Runner-Ausfalls, wird der Lauf dieses Commits neu gestartet.

**Komponententest (Begriff) [v0.33, N-34].** Ein „Komponententest“ in dieser Spezifikation ist ein Vitest-Test in `test/unit` in der Umgebung `node`, ohne DOM (Baseline Abschnitt 3 und 11; 4.7 enthält keine DOM-Umgebung wie `jsdom`, `happy-dom` oder `@testing-library/*`). Er prüft eine Komponente (1) durch statisches Rendern mit `renderToStaticMarkup` (Text, Attribute wie `aria-disabled` und `data-icon`, Formen eines Zustands) und (2) über die reinen Funktionen und Stores, mit denen die Einheit entscheidet (z. B. Schritt 1 von 2.10 „Auslösen“ oder die Herkunft von `edit` für `needsReplaceConfirmation`), bei Bedarf mit Fälschungen für `ApiClient` wie in `own-summary-end.test.ts`. Was eine solche Entscheidung aus dem DOM braucht (z. B. ob `document.activeElement` `null` oder `body` ist), bekommt die Funktion als Parameter. Klicks und Tasten, das Öffnen und Schließen von Dialogen, tatsächliche Fokuswechsel, den Body gesendeter Anfragen und die axe-Prüfung (REQ-062, Abschnitt 5) weist nur E2E nach. Nennt dieser Abschnitt zu einer Interaktion einen „Unit- oder Komponententest“ (F-SUM-17, F-SUM-19, `SummarizeAction` zu F-SUM-20 bis F-SUM-22), prüft dieser die Entscheidung der Einheit; den Ablauf im Browser prüfen die zugehörigen E2E-Fälle.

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
| AC-REQ-073-* | E | `usage_limit_after_30s` (Testuhr bzw. kürzere Szenariozeit), `slow_60s`; seit v0.25 AC-REQ-073-02/-03/-04/-06/-07 auch mit Auslösen aus UI-004 (F-SUM-01 bis F-SUM-15 mit F-SUM-09a/09b, unten); **[v0.31]** AC-REQ-073-03/-04 mit Eintrag aus UI-003 und aus UI-004 im Lesen-Modus (F-SUM-20 bis F-SUM-22, FIND-047) |
| AC-REQ-074-* | I + E | `git pull`, `git checkout` in Temp-Repos |
| AC-REQ-075-*, AC-REQ-073-08 bis -11, AC-REQ-071-09 **[v0.31]** | E (+U, I) | F-ADO, F-DIS (unten); Unit `result-adoption`, `new-section-marker`, `needsDiscardConfirmation`; Integration `result-service` |
| AC-REQ-076-* **[v0.31]** | E (+U) | F-CNT-01; Unit `progress-count` |
| AC-REQ-077-* **[v0.31]** | E (+U) | F-LAY (unten); Unit `layout-settings-store`, `result-splitter` |
| AC-REQ-039-03 **[v0.31]** | E | F-UI5-01 |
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
| F-SUM-07 erneut öffnen | wie F-SUM-06, aber vor „Stop“ zu Knoten 3 und zurück zu 2.2 | Klick auf 2.2 | UI-004 (nicht UI-003) im Zustand `disabled` mit „Stop“; ohne laufende Anfrage UI-004.default mit unverändertem Text; Knotenaktionen und Chat von 2.2 nicht im Dokument | AC-REQ-073-02, A-UX-03 **[v0.31]** Ersetzt durch F-DIS-02: Seit Design 0.5 öffnet ein Knoten mit Eintrag UI-003 mit „Draft in this window“. |
| F-SUM-08 Eingang, während ein anderer Knoten gewählt ist | wie F-SUM-04, Szenario `slow_10s`, danach Knoten 3 gewählt | Eingang abwarten, dann 2.2 öffnen | kein Eintrag mehr für 2.2; `DELETE …/result-lock {discardAiDraftId: null}` gesendet; 2.2 zeigt UI-003 mit „There is an unsaved AI draft for this node.“ und „Review AI draft“; ein zweites Fenster kann „Review AI draft“ in 2.2 öffnen (#136) | Design UI-004 „Erneut öffnen“, REQ-071, TS-A-14 |
| F-SUM-09a Eingang in der Vorhabenliste, Start im Bearbeiten-Modus (**[Revision 4, H-36]**, bis Revision 3 „Start aus UI-004“) | wie F-SUM-08, aber über „Projects“ zur Vorhabenliste gewechselt | Eingang abwarten, Vorhaben und 2.2 öffnen | Noch in der Vorhabenliste: `DELETE …/result-lock {discardAiDraftId: null}` gesendet, kein `GET …/nodes/…` und kein `POST …/result-lock`. Danach wie F-SUM-08 (Behandlung durch `ownSummaryEnd`, ohne eingehängten `WorkspaceScreen`) | 2.10 „Ende im auslösenden Fenster“, TS-A-14 |
| F-SUM-09b Eingang in der Vorhabenliste, Start aus UI-003, ohne Eintrag (v0.25 überarbeitet, FIND-041) | UI-003 von 2.2 ohne KI-Entwurf und ohne Eintrag, Szenario `slow_10s`; „Summarize with AI“ (Direktstart), danach über „Projects“ zur Vorhabenliste gewechselt | Eingang abwarten, Vorhaben und 2.2 öffnen | In der Vorhabenliste kein `POST …/result-lock`, kein `GET …/nodes/…` und kein `DELETE …/result-lock`; kein Eintrag für 2.2. Nach dem Öffnen UI-003 mit „There is an unsaved AI draft for this node.“ und „Review AI draft“; ein zweites Fenster kann „Review AI draft“ in 2.2 öffnen (#136) | 2.10 „Ende im auslösenden Fenster“, REQ-071, TS-A-14 |
| F-SUM-10 Fehler anderswo | wie F-SUM-05, nach dem Start Knoten 3 gewählt | Abbruch abwarten, 2.2 öffnen | **[v0.31]** UI-003 mit „Draft in this window“, kein MSG-016; „Continue editing“ öffnet UI-004 mit unverändertem, bearbeitbarem Text (bis v0.30: UI-004 direkt) | TS-A-15 |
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
| F-SUM-19 read-only und server-down | (a) Szenario `slow_60s`, während des Laufs eine Plandatei von außen geändert und durch eine speichernde Aktion erkannt (MSG-005); (b) Szenario `slow_60s`, während des Laufs Ramifold beendet; (c) wie (b) in UI-004.disabled (im Bearbeiten-Modus, F-SUM-04; **[Revision 4, H-36]**), Fokus vor dem Beenden per Tab auf „Stop“; (d) wie (c), Fokus vor dem Beenden im Feld „Result (Markdown)“ (v0.29) | (a) „Stop“; (b) bis (d) nichts | (a) „Stop“ nicht `aria-disabled`, Ausgang `aborted`, kein Banner; (b) mit MSG-013 verschwindet das Banner, kein deaktiviertes „Stop“ sichtbar, Ergebnis wie geladen, keine Einzelmeldung; (c) ebenso, Text unverändert und markierbar, an der Stelle des Banners der Entwurfshinweis „Unsaved changes“ (`role="status"`), Fokus auf „Summarize with AI“, dessen Aktivieren danach nichts zeigt, auch kein MSG-003 (v0.29); (d) wie (c), der Fokus bleibt im Feld (v0.29). Zusätzlich (Komponententest): Netzwerkfehler auf `POST …/abort` → server-down, nur MSG-013 | Design UI-003 `read-only`, `server-down`; UI-004 `disabled`, `server-down`; AL-12, AL-13 |

**„Summarize with AI“ mit Eintrag aus UI-003 und im Lesen-Modus [v0.31, FIND-047, AL-22].** E2E mit `fake-claude` und Aufzeichnung der Läufe wie F-SUM-01 bis F-SUM-15: Seed `default`, 2.2 mit gespeichertem Konzept „Hybrid-Suche“, ohne KI-Entwurf, Datenabfluss-Hinweis bestätigt; „keine Anfrage“ wie dort.

| ID | Ausgangslage | Aktion | Erwartung | Bezug |
|---|---|---|---|---|
| F-SUM-20 Eintrag, Dialog geschlossen | (a) 2.2, „Edit result“, Text „Hybrid-Suche, überarbeitet“, „Close“; (b) statt dessen eine Chat-Antwort über „Use in result“ → „Replace result“ übernommen, „Close“. Beide Male UI-003 mit „Draft in this window“; Szenario `slow_10s` | „Summarize with AI“ in der Fußleiste der Ergebnis-Spalte, „Keep my draft“; danach erneut, „Summarize and replace“ | UI-010 mit Fokus auf „Keep my draft“; danach keine Anfrage, Eintrag und Hinweis unverändert, Fokus auf „Summarize with AI“ in UI-003. Nach „Summarize and replace“ eine Anfrage mit `replaceConfirmed: true`, `UI-003.summarizing` mit „Stop“, „Discard draft“ im Hinweis `aria-disabled`; nach dem Eingang kein `POST …/result-lock` (Sperre gehalten), UI-004 im Bearbeiten-Modus mit „AI draft, not saved yet“, Fokus im Feld | REQ-073 Regel 2, AC-REQ-073-03, -04; Design UI-003 „Summarize with AI“ |
| F-SUM-21 Eintrag, Lesen-Modus | wie F-SUM-20 (a), danach „Open result in large view“ (Lesen-Modus mit „You have unsaved changes to this result.“) | „Summarize with AI“ im Dialog, „Keep my draft“ | UI-010; keine Anfrage, Eintrag unverändert, Dialog weiter im Lesen-Modus, Fokus auf „Summarize with AI“ im Dialog | AC-REQ-073-03; Design UI-004 „Summarize with AI“ (Lesen-Modus) |
| F-SUM-22 Lesen-Modus ohne Eintrag | 2.2 ohne Eintrag, „Open result in large view“; Szenario `slow_10s` | „Summarize with AI“ im Dialog | kein UI-010, eine Anfrage mit `replaceConfirmed: false`; während des Laufs bleibt der Lesen-Modus mit dem Banner „AI request running in <Nr> <Titel>. A summary is being created. The saved result stays untouched until it arrives.“ und „Stop“, „Edit“ und „Summarize with AI“ `aria-disabled`; nach dem Eingang `POST …/result-lock`, dann Bearbeiten-Modus mit „AI draft, not saved yet“, Fokus im Feld | AL-22, 2.10 „Ende im auslösenden Fenster“ |

Komponententest von `SummarizeAction` dazu: Mit Eintrag im `inputStore` ruft sie `needsReplaceConfirmation` in UI-003, im Lesen- und im Bearbeiten-Modus mit demselben `edit` auf, ohne Eintrag mit `null`.

Unit-Test `window-store.test.ts` zusätzlich: `ownSummaryIn` liefert die `requestId` ab der `202`-Antwort einer eigenen Zusammenfassung des Knotens bis zu ihrem Ende (kam `ai_request_finished` schon vor der `202`-Antwort, liefert es diese Anfrage nie), `null` für fremde Zusammenfassungen, andere Knoten und andere Arten.

**Delta v0.31 (Requirements v0.5, Design 0.5).** E2E mit `fake-claude`, Seed `default`, axe-Prüfung je Ansicht; 2.2 mit gespeichertem Konzept „## Auswahl\nbge-m3 als Kandidat“ (eine Version) und der Antwort von 10:31 wie in REQ-075. „Nichts gespeichert“ heißt: Prüfsummen unter `results/<nodeId>/` und Anzahl der Versionen unverändert. Zwei Fenster sind zwei Seiten im selben Browser-Kontext. Erzwungene Antworten per `page.route`.

| ID | Fall | Erwartung | Bezug |
|---|---|---|---|
| F-ADO-01 | „Append as section“ ohne Bearbeitung und ohne KI-Entwurf; danach Neustart bzw. „Save as concept“ | ohne UI-010 genau Ausgangstext, eine Leerzeile, Antwort; Metazeile „Started from the message of 10:31“; nichts gespeichert, keine KI-Anfrage; nach Neustart Konzept unverändert; nach Speichern zwei Versionen | AC-REQ-075-01, -02, -05 |
| F-ADO-02 | „Replace result“, Ausgangstext leer bei 2.3 („No result yet“), Ausgangstext mit Leerzeilen am Ende | genau die Antwort; leerer Ausgangstext ohne vorangestellte Leerzeile; genau eine Leerzeile (AL-15) | AC-REQ-075-03, -04 |
| F-ADO-03 | Nachrichten des Planers, „incomplete“, „aborted“, „not saved“, leere Antwort | kein Element „Use in result“ | AC-REQ-075-06 |
| F-ADO-04 | eigene Bearbeitung „## Auswahl\nbge-m3 oder e5-large“: Append; Replace mit Ablehnen bzw. Bestätigen | Append ohne Rückfrage an die Bearbeitung; Replace mit UI-010 aus dem Fenster | AC-REQ-075-07, -08, -09 |
| F-ADO-05 | KI-Entwurf (unbearbeitet bzw. in A bearbeitet), 2.2 auch in B offen: Append, Ablehnen bzw. Bestätigen | UI-010 nach der Serverantwort; Ablehnen: Entwurf bleibt, keine Bearbeitung, keine Sperre; Bestätigen: gespeichertes Ergebnis plus Antwort, B nach erneutem Öffnen ohne KI-Entwurf, nur lesbar mit MSG-011 | AC-REQ-075-10, -11, AC-REQ-073-11 |
| F-ADO-06 | KI-Entwurf ändert sich zwischen Rückfrage und Bestätigung; KI-Entwurf ist verschwunden | UI-010 fragt erneut, nichts übernommen; MSG-017, UI-010 zu, Knoten neu geladen | Baseline 9, R-11 |
| F-ADO-07 | Sperrgründe: Bearbeitung in B, Zusammenfassung von 2.2 (`slow_10s`), 2.2 in B gelöscht, read-only | `aria-disabled` mit Kurztext; MSG-003 nur bei der Zusammenfassung; nichts geändert | AC-REQ-075-12, -13, -16, A-UX-31 |
| F-ADO-08 | Chat-Anfrage in 3.1 läuft; Klon mit eingeschlossenen Chats ohne bestätigten Datenabfluss-Hinweis | Übernahme gelingt, kein UI-009, Antwort für 3.1 erscheint danach | AC-REQ-075-14, -15 |
| F-ADO-09 | A bearbeitet 2.3, B löscht 2.3, dann Append in A | genau ein `POST …/result-lock`, MSG-004, kein neuer Eintrag | AL-17 |
| F-ADO-10 | „New“: Append und Speichern; erste Zeile vorher geändert; nur „Edit“ gespeichert; zweimal angehängt (10:31, 10:35); offener Codeblock; „Seen“; Fenster B | Pille vor „## Kosten“ bzw. vor der zweiten Antwort; sonst keine; „Seen“ entfernt sie; B zeigt keine | A-UX-33, A-19 |
| F-DIS-01 | Bearbeitung „Hybrid-Suche, überarbeitet“, Konzept „A“: „Discard draft“ ablehnen bzw. bestätigen | Ablehnen: unverändert; Bestätigen: Konzept „A“, kein Eintrag, Versionen gleich | AC-REQ-073-08, -09 |
| F-DIS-02 | Bearbeitung, dann Knoten 3 und zurück | Hinweis „Draft in this window“, „Continue editing“ öffnet UI-004 mit dem Text; Chat und Knotenaktionen erreichbar | AC-REQ-073-10; ersetzt F-SUM-07 |
| F-DIS-03 | unbearbeiteter KI-Entwurf in A verworfen (mit Rückfrage), B öffnet 2 neu | B ohne KI-Entwurf, bearbeitbar | AC-REQ-071-09, Block E (2) |
| F-DIS-04 | „Edit result“ bzw. „Review AI draft“, dann „Close“ ohne Änderung | kein Eintrag, Sperre frei (B kann bearbeiten); KI-Entwurf-Hinweis wieder da | AL-16 |
| F-DIS-05 | A verwirft den KI-Entwurf, B (veraltet) „Review AI draft“ | MSG-017, UI-004 öffnet nicht, Knoten neu geladen | R-11, AL-18 |
| F-CNT-01 | Ausgangslage REQ-076; Aktionen der AC; B öffnet Vorhaben bzw. 2.3 neu | Zähler je AC; in B nach erneutem Öffnen von 2.3 „4 of 6 fixed“ | AC-REQ-076-01 bis -10, AL-19 |
| F-LAY-01 | frischer Kontext, 1440 × 900 | Ergebnis 400 px, beide ausgeklappt | AC-REQ-077-01 |
| F-LAY-02 | 560 px (Tastatur und Ziehen), Baum zu; Neuladen; Neustart auf demselben Port im selben Kontext | 560 px, Baum zu | AC-REQ-077-02, -03 |
| F-LAY-03 | 700 bzw. 300 px; ←, →, Umschalt, Home, End, Doppelklick | 640 bzw. 320; Schritte 16 und 64; 320, 640, 400 | AC-REQ-077-04 |
| F-LAY-04 | neuer Kontext; zweite Instanz auf anderem Port; Knoten 2 zugeklappt | Standardwerte; X behält 560; Knoten wieder ausgeklappt | AC-REQ-077-05, -06, -07 |
| F-LAY-05 | 1024 × 640 | drei Spalten, Baum 52 px, Ergebnis 320 px, kein `separator`; „Expand plan“ nur im Fenster | REQ-062, A-UX-25 |
| F-LAY-06 | 853 × 533 | einspaltig, „Show plan, <x> of <n> fixed“ zu, Schublade über „Result“, UI-004 mit Tabs; Baum, Chat mit Eingabe und Ergebnis per Tastatur erreichbar | REQ-062, B-1 |
| F-LAY-07 | 640 × 400 mit MSG-005 | Seite scrollt, Chat-Verlauf ≥ 160 px, Eingabe am Seitenende erreichbar, Baum ≤ 40 % der Höhe, „Use in result“ älterer Antworten erreichbar | REQ-062, B-2 |
| F-LAY-08 | gemerkt 560 px und Baum zu; 150 %, „Show plan“; zurück auf 100 % | 560 px, Baum zu | AC-REQ-077-11 |
| F-LAY-09 | Speicher gesperrt (Init-Skript wirft bei `localStorage`); Eintrag nach Änderungen; von Hand 900; A ändert Breite, B klappt danach Baum ein, Neuladen | bis Neuladen 560, danach 400, keine Meldung, kein Eintrag im Fehlerprotokoll; nur `ramifold.layout` mit drei Feldern, ohne „MARKER-LAYOUT-7“ und ohne Pfad, Prüfsummen und `git status` gleich; 400; beide Änderungen erhalten | AC-REQ-077-08, -09, -10, -12 |
| F-LAY-10 **[v0.33, N-32]** | Banner-Streifen: (a) 1440 × 900, Fenster B bearbeitet das Ergebnis von 2.2; A öffnet 2.2, danach „Export“; (b) 1440 × 900, Szenario `not_authenticated`: Chat-Nachricht in 2.2, danach „Suggest sub-items“; (c) 853 × 533, Schublade zu: Übernahme wie F-ADO-06, KI-Entwurf verschwunden | (a) MSG-011 und MSG-010 gleichzeitig im Banner-Streifen, je genau einmal, keine davon in Chat- oder Ergebnis-Spalte; der Streifen liegt zwischen Kopfzeile und `WorkspaceLayout` und reicht über alle drei Spalten; die Reihenfolge der Meldungen im Streifen wird nicht geprüft (Design 0.5 legt keine fest); (b) nach der Chat-Nachricht MSG-001 im Streifen, nicht in der Chat-Spalte; nach „Suggest sub-items“ MSG-015 in der Chat-Spalte direkt über „Suggest sub-items / Show context“, nicht im Streifen; (c) MSG-017 (`info`, „Dismiss“) im Streifen über der Leiste „Show plan“ sichtbar, die Schublade bleibt zu; „Dismiss“ entfernt die Meldung | 2.19 „Aufbau“, A-UX-28, K-01, K-02 |
| F-LAY-11 **[v0.35, N-37]** | Dialoge nach 2.19 „Dialoge“ bei 1440, 1100 und 800 px Breite: UI-002, UI-004 bis UI-007, UI-009 bis UI-011, „Discard the draft?“ | Breite nach Größe und Stufe (`s` 480, `m` 640, `l` 1240 px, höchstens 92 % der Breite; bei 1100 `m` und `l` 92 %; bei 800 `m` und `l` volle Breite, `l` Vollbild), Höhe höchstens 90 %; Anfangsfokus nach Dialogart; Schaltflächen rechts, primäre ganz rechts, sichere Wahl links davon; UI-008 modal über dem Ergebnis-Bereich (bei 800 volle Breite), Fokus zurück auf „Show context“; axe ohne Befund | 2.19 „Dialoge“, `DESIGN.md`, REQ-062; DER-362-01, -02, -04 |
| F-LAY-12 **[v0.35, N-36]** | 853 × 533, Schublade offen; Ramifold beendet | MSG-013 genau einmal in der Schublade (`role="dialog"`) und über der Kopfzeile; „Edit result“ und „Summarize with AI“ `aria-disabled`; Kreuz und Esc schließen die Schublade, Fokus auf „Result“; „Result“ öffnet sie wieder mit MSG-013; axe ohne Befund | 2.2, 2.19, Design UI-003 „Zustand server-down in Dialogen“ |
| F-UI5-01 | vier Vorschläge, A, C, D markiert; „Close“; „Select all“; „Discard all“ nach Änderung; Strg/Cmd+Enter; Enter im Titel | 2.2 A, 2.3 C, 2.4 D, B bleibt offen; Vorschläge bleiben; Rückfrage; Übernahme; nichts | AC-REQ-039-03, A-UX-26 |
| F-KEY-01 | Enter, Umschalt+Enter, Enter während `compositionstart` bzw. mit `keyCode` 229; UI-006 Enter im Titel, Strg+Enter im Auftrag | senden; neue Zeile; nicht senden; bestätigen | A-UX-24, REQ-062 |
| F-BAN-01 | nach MSG-009 bzw. MSG-016 bzw. MSG-007 neue Anfrage desselben Knotens mit verzögerter `202` | Banner vor der `202` weg; offene Vorschläge erst mit der `202` weg | 2.6, MAR-2119 |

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
| REQ-037 bis REQ-040 | 2.8, 2.9 | `SuggestionService`, `parseSuggestions`, `SuggestionsPanel`, `planSession`, `selectHistoryMessages`; **[v0.31]** Dialog UI-005 mit Auswahl (2.9) |
| REQ-041 | 2.8, 2.10 | `SummaryService`, `AiDraftStore`, `planSession`, `selectHistoryMessages`, `SummarizeAction` (v0.25) |
| REQ-042 bis REQ-045 | 2.5 | `ResultService`, `ResultEditor`; **[v0.31]** übernommener Text (2.17) |
| REQ-046 | 2.5 | `computeBackflow`, `ResultSection` |
| REQ-048 | 2.7, 5 | `MarkdownView` |
| REQ-049 | 2.13 | `ExportService`, `renderExport` |
| REQ-050 bis REQ-052 | 2.14 | `AreaInitializer`, `AreaStore`; **[v0.31]** Ausnahme in REQ-052 (2.14, 2.19) |
| REQ-053 bis REQ-068 | 5, 6 | siehe Abschnitt 5; **[v0.31]** REQ-053, -056, -062, -067 auch 2.19 |
| REQ-069 | 2.6 | `AiRequestCoordinator` |
| REQ-070 | 2.1 | `InstanceLock`, `RunningInstanceProbe` |
| REQ-071 | 2.0, 2.2, 2.4 (gelöschter Knoten in UI-003, v0.28 N-28), 2.5, 2.7, 2.10 (Sperrfreigabe am Ende einer Zusammenfassung, v0.25) | `EditLockRegistry`, `WindowHub`, `inputStore`, `ownSummaryEnd` und `planViewStore.showsNode` (v0.25 überarbeitet); `planViewStore.nodeGone`/`treeReloaded`, `NodeDeletedBanner`, `isNodeNotFound` (v0.28); **[v0.31]** 2.5 (Verwerfen), 2.17 (Übernahme): `ResultService`, `UseInResultAction`, `DiscardDraftAction` |
| REQ-072 | 2.3 | `validatePlanTree`, `UnreadableProjectDialog` |
| REQ-073 | 2.5, 2.10 | `AiDraftStore`, `EditLockRegistry`, `inputStore` (`needsReplaceConfirmation`, v0.25), `SummarizeAction`, `windowStore`, `ownSummaryEnd`, `planViewStore` (`showsNode`, `close`; v0.25 überarbeitet), `ResultEditor` (UI-004.disabled); **[v0.31]** 2.5 „Verwerfen“, „Schließen“ (Regel 4), 2.17 (Regel 5): `DiscardDraftAction`, `UseInResultAction`, `ResultService` |
| REQ-074 | 2.12 | `PlanStamp`, `PlanRegistry` |
| REQ-075 **[v0.31]** | 2.17, 2.5 | `UseInResultAction`, `resultAdoption`, `newSectionMarker`, `ResultService`, `inputStore`, `ReplaceDraftDialog` |
| REQ-076 **[v0.31]** | 2.18 | `progressCount`, `WorkspaceLayout`, `planViewStore` |
| REQ-077 **[v0.31]** | 2.19 | `layoutSettingsStore`, `ResultSplitter`, `WorkspaceLayout`, `useLayoutTier` |
| REQ-026, REQ-047 | – | zurückgezogen (Withdrawn v0.2), nichts spezifiziert |
| Owner-Hinweis 1 (Werkzeugfreigabe) | 2.15 | `ToolPolicy`, `PlanService` |
| Owner-Hinweis 2 (REQ-072, REQ-074) | 2.3, 2.12, 2.14 | `validatePlanTree`, MSG-005 |

### 7.2 Flows

| Flow | Spezifiziert in |
|---|---|
| FLOW-001 Start, Vorhaben wählen oder anlegen | 2.1, 2.2, 2.3 |
| FLOW-002 Baum bearbeiten und navigieren | 2.4; **[v0.31]** ⋯-Menü, Zähler (2.18, 2.19) |
| FLOW-003 Chat im Knoten | 2.6, 2.7, 2.8, 2.11; **[v0.31]** Enter sendet (2.7) |
| FLOW-004 Unterpunkte vorschlagen | 2.9; **[v0.31]** Dialog mit Auswahl (2.9) |
| FLOW-005 Ergebnis festlegen und Rückfluss | 2.5, 2.10; seit v0.25 (Design v0.4.7): Schritt 1 in UI-003 oder UI-004 mit Direktstart (2.10 „Auslösen“), Schritt 2 mit sichtbarem, nur lesbarem Text (UI-004.disabled), Fehler oder „Stop“ (2.10 „Ende im auslösenden Fenster“), erneutes Öffnen in UI-004 (2.5 „Öffnungsregel“); seit v0.27 (Design v0.4.8): Schritt 2 in UI-003 als `UI-003.summarizing` mit „Stop“ (2.10 „UI-003 während der Anfrage“, Sequenz „Stop der Zusammenfassung“); **[v0.31]** Weg „Use in result“ (2.17), UI-004 als Dialog und Öffnen eines Knotens mit Eintrag in UI-003 (2.5) |
| FLOW-006 Export | 2.13 |
| FLOW-007 Mehrere Fenster, Änderung von außen | 2.2, 2.5, 2.7, 2.12; **[v0.31]** verworfener KI-Entwurf in anderen Fenstern, MSG-017 (2.17) |
| FLOW-008 Datenabfluss-Hinweis | 2.11 |
| FLOW-009 Ramifold läuft nicht mehr | 2.2 |

### 7.3 Screens, Zustände, Meldungen

Bezug: Design v0.4.8, Commit `dbc95ea` (v0.27; Delta gegenüber v0.4.7 in UI-003 und UI-004 und der Zeile „KI läuft“ von `DESIGN.md`; neuer Zustand `UI-003.summarizing` mit Bild `UI-003/summarizing.png`, keine neuen Screen- oder Meldungs-IDs). Davor Design v0.4.7, Commit `39ef24c` (v0.25; Delta gegenüber v0.4.6 in UI-003, UI-004, UI-010, FLOW-005 und der Zeile „KI läuft“ von `DESIGN.md`, ohne neue Screen-, Zustands- oder Meldungs-IDs; neues Bild `UI-004/summarizing.png` für UI-004.disabled). Davor Design v0.4.6, Commit `5f68ce7` (v0.4.4 `3b6215f` plus Klarstellungen zu FIND-028 in v0.4.5 `e3b6051` und Wortlaut MSG-015/-016 bei `not_authenticated` in v0.4.6). Screens, Zustände und Meldungs-IDs sind gegenüber v0.3.1 unverändert; die Darstellung aller Screens (Look „Werkbank“, mit Icon-Tabelle, Zeilen-Tooltip und Namen der Baumzeile aus v0.4.2, den Dialog-Köpfen aus v0.4.3 sowie der vollständigen Icon-Tabelle, „Bewusst ohne Symbol“ und den Symbolen je Zustand aus v0.4.4) ist in 2.16 abgebildet, ebenso die schmale Breite unter 1024 px.

**[v0.31]** Bezug seit v0.31: Design 0.5, Commit `4ee0069` (**[Revision 4]** bis Revision 3 `ab23166`; geprüft als `f3c5637`, Klärung in `ab23166`, AL-22/AL-23 übernommen in `8a25ab5`, Zitat H-35 in `4ee0069`; neu: Zustand `UI-003.draft no longer available`, `UI-004.permission (Entwurf verworfen)`, MSG-017; UI-003 mit `collapsed`, 1024 bis 1279 px und `narrow` samt Schublade; UI-004 mit Lesen- und Bearbeiten-Modus als Dialog und Zustand `read-running`; UI-005 als Dialog; UI-009 gekürzt; UI-010 mit der Variante „Replace with the chat answer?“).

| Screen | Zustände | Abgebildet in |
|---|---|---|
| UI-001 | default, loading, empty, error, server-down, permission, disabled (validation: nicht anwendbar) | 2.3, 2.2; Darstellung 2.16 |
| UI-002 | default, loading, error, validation, server-down (empty, permission, success: nicht anwendbar; read-only anderer Vorhaben: nicht betroffen) | 2.3; Darstellung 2.16 |
| UI-003 | default, loading, empty, error, read-only, server-down, permission, disabled, success, summarizing (seit v0.27) (validation: nicht anwendbar) | 2.4, 2.5, 2.7, 2.10 (summarizing), 2.12, 2.2; Darstellung 2.16; **[v0.31]** `draft no longer available` (2.17), `collapsed`, 1024 bis 1279 px, `narrow`, Schublade (2.19), „Use in result“ (2.17), Zähler (2.18), Hinweis „Draft in this window“ (2.5) |
| UI-004 | default (seit v0.25 mit „Summarize with AI“), loading, empty (Direktstart), error (auch MSG-001, -003, -016), read-only, server-down, validation, permission, disabled (seit v0.25 ausformuliert, `summarizing.png`), success; Öffnungsregel „Erneut öffnen“ | 2.5, 2.10; Darstellung 2.16; **[v0.31]** Dialog mit Lesen und Bearbeiten, Tabs unter 1024 px, `permission (Entwurf verworfen)`, Herkunft (2.5, 2.17, 2.19); Lesen-Modus während der Zusammenfassung, `read-running` **[Revision 4]** (2.10, AL-22) |
| UI-005 | default, loading, empty, error, validation, permission/disabled, success, read-only, server-down | 2.9; Darstellung 2.16; **[v0.31]** Dialog mit Auswahl (2.9) |
| UI-006 | default, loading, error, validation, disabled, read-only, server-down (empty, permission, success: nicht anwendbar) | 2.4; Darstellung 2.16 |
| UI-007 | default, loading, error, read-only, server-down (empty, validation, permission, success: nicht anwendbar) | 2.4; Darstellung 2.16 |
| UI-008 | default, loading, error (übrige: nicht anwendbar) | 2.8; Darstellung 2.16 |
| UI-009 | default (Bestätigung), Ansichtsmodus, loading, error (übrige: nicht anwendbar) | 2.11; **[v0.31]** Darstellung 2.11 |
| UI-010 | default (seit v0.25 aus UI-003 oder UI-004, nur bei `needsReplaceConfirmation`), read-only (übrige: nicht anwendbar) | 2.10; Darstellung 2.16; **[v0.31]** Variante `adopt` (2.17); aus UI-003 auch bei geänderter Ergebnisbearbeitung (2.10, AL-23) |
| UI-011 | default | 2.3; Darstellung 2.16 |

| Meldung | Auslöser (technisch) | Symbol (2.16) |
|---|---|---|
| MSG-001 | `connected.agent.status` (Startvariante), `409 agent_unavailable`, `ai_request_finished` mit `not_sent` | `Banner` `error` |
| MSG-002 | `500 save_failed` (Ursachen beim Speichern, KL-01), `500 internal_error`/`413` (Kurztext `unknown`, KL-04) | `Banner` `error` |
| MSG-003 | `409 ai_request_running` bzw. `windowStore.aiRequest` (seit v0.25 auch „Summarize with AI“ in UI-004) | `Banner` `warn` (`warning`) |
| MSG-004 | `404 node_not_found`, `ai_request_finished.reason = "node_deleted"` | `Banner` `error` |
| MSG-005 | `409 plan_read_only`, `readOnly` in Antworten | `Banner` `error` (ganzes Fenster) |
| MSG-017 **[v0.31]** | `409 ai_draft_gone` aus UI-010 (Übernahme), „Review AI draft“ oder „Discard draft“ | `Banner` `info` mit „Dismiss“ im Banner-Streifen (K-01) |
| MSG-007 | `ai_request_finished` `incomplete` (nur Chat-Nachrichten) | `Banner` `warn` (`warning`); Marke „incomplete“ `error` |
| MSG-008 | `ChatEntryDto.sessionRebuilt` | kein Symbol (Systemzeile, AL-01) |
| MSG-009 | `ai_request_finished` `failed` + `unusable_result` (suggest) | `Banner` `warn` (`warning`) |
| MSG-015 | `ai_request_finished` `failed` (suggest), Ursache ≠ `unusable_result`; bei `not_authenticated` Variante mit Schritt zur Anmeldung | `Banner` `error` |
| MSG-016 | `ai_request_finished` `failed` (summarize), auch `unusable_result`; bei `not_authenticated` Variante mit Schritt zur Anmeldung; seit v0.25 nur, wenn das auslösende Fenster den Knoten beim Ende zeigt (`planViewStore.showsNode`, `windowStore.summaryFailure`), in UI-003 oder UI-004 | `Banner` `error` |
| Laufanzeige-Banner UI-004.disabled (v0.25, keine MSG-ID) | `windowStore.summaryRunningIn(planId, nodeId)`; Text `UI-004.summaryRunning`; „Stop“ nur bei `ownSummaryIn` (v0.27); bei server-down kein Banner, an seiner Stelle der Entwurfshinweis (v0.27 AL-12, v0.29 AL-13) | `Banner` `running` (`ai-running`), „Stop“ mit `stop` |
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

| Delta 0.5 (`4ee0069` **[Revision 4]**) **[v0.31]**: `uiux-design.md` Abschnitte 5, 6, 11 (A-UX-20 bis A-UX-33, 11.7); `UI-003` bis `UI-010/screen.md`; `DESIGN.md` (Maße, Dialoge, Icons) | 2.5, 2.6, 2.7, 2.9 bis 2.11, 2.16 bis 2.19, 4.3, 6, 8.7 |

**Nicht abgedeckt:** keine. **[v0.31]** Die Klärungen K-01 bis K-04 sind mit Design `ab23166` beantwortet (8.7). **[Revision 4]** AL-22 und AL-23 hat das Design mit `8a25ab5` übernommen, das Zitat in `UI-004.read-running` mit `4ee0069` angeglichen (H-35). Delta v0.4.8: Cross-Check MAR-1974 ohne Finding, Auslegungen AL-10 bis AL-12 und ein Hinweis (8.6); dazu AL-13 aus dem Architecture Review MAR-1983 (FIND-043, v0.29). Delta v0.4.7: Klarstellungen D-1 und D-2 aus dem Cross-Check im Design geschlossen, Auslegung AL-08 (8.5). Design-Lücken DL-01, DL-02 (Design v0.4.2), DL-03 (Design v0.4.3) und DL-04 (Design v0.4.4) geschlossen und übernommen (8.3); Auslegungen aus dem Schlussabgleich AL-01 bis AL-07: Abschnitt 8.4.

---

## 8. Design-Lücken und Klärungen

### 8.1 Wortlaut-Lücken KL-01 bis KL-05 (erledigt)

**[v0.33, H-37]** Alle fünf Punkte sind mit Design v0.3.1 (Commit `7e47484`, MAR-1386 bis MAR-1388) erledigt; maßgeblich ist der Wortlaut in `docs/ux/uiux-design.md`. Herleitung und Tabelle stehen unverändert in der Änderungshistorie H.4.1.

Der Wortlaut in `messages.ts` und `terminal-output.ts` wird ausschließlich aus `docs/ux/uiux-design.md` (Abschnitt 5) übernommen; er ist in v0.4.1 bis v0.4.5 gegenüber v0.3.1 unverändert. v0.4.6 (`5f68ce7`, H-01) ändert nur MSG-015 und MSG-016 bei Ursache `not_authenticated`: Statt „Try again.“ steht der Schritt zur Anmeldung, „Open a terminal, run "claude" and sign in, then try again.“ (MSG-015: „The AI request failed. Cause: Claude Code is not signed in. The plan is unchanged. Open a terminal, run "claude" and sign in, then try again.“; MSG-016: „The AI request failed. Cause: Claude Code is not signed in. Your draft and the saved result are unchanged. Open a terminal, run "claude" and sign in, then try again.“). `messages` führt beide Meldungen deshalb mit je einer Variante für `not_authenticated`, wie MSG-001.

### 8.2 Darstellungsteile DA-01 bis DA-04 (erledigt, Abgleich MAR-1392, nachgezogen auf Design v0.4.2 in MAR-1398, auf v0.4.3 in MAR-1401 und auf v0.4.4 in MAR-1404)

**[v0.33, H-37]** Alle vier Punkte sind geschlossen (Design v0.4.4, `3b6215f`); die Festlegungen stehen in 2.16, 4.3, 4.4, 4.7 und 5 (REQ-056, REQ-062). Herleitung und Tabelle mit den Stellen je Punkt: Änderungshistorie H.4.2.

### 8.3 Design-Lücken aus dem Abgleich (DL-01 bis DL-04 geschlossen)

**[v0.33, H-37]** DL-01 und DL-02 sind mit Design v0.4.2, DL-03 mit v0.4.3 und DL-04 mit v0.4.4 geschlossen; die Festlegungen stehen in 2.16. Keine Design-Lücke ist offen. Herleitung und Tabelle: Änderungshistorie H.4.3. Dazu ein Hinweis ohne Lücke: `mockups/icons.svg` zeigt `file-pen` in einer älteren Lucide-Zeichnung (2.16); umgesetzt wird die Zeichnung aus `lucide-react`, das Mockup kann bei Gelegenheit nachgezogen werden.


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

### 8.6 Delta Design v0.4.8: Auslegungen AL-10 bis AL-13 und Hinweis (v0.27; AL-13 seit v0.29)

Der Cross-Check MAR-1974 (Design v0.4.8 `dbc95ea` gegen Baseline v0.9 und Spezifikation v0.26, Dokument `cross-check` an MAR-1974) fand keinen Konflikt und keine Lücke, die eine Design-Änderung verlangt. Er nennt drei Auslegungen und einen Hinweis; alle sind hier umgesetzt und keiner blockiert. AL-13 kommt aus dem Architecture Review MAR-1983 (FIND-043) und ist seit v0.29 umgesetzt.

| ID | Punkt | Screen / Zustand | Ergebnis | Status |
|---|---|---|---|---|
| AL-10 | Andere Fenster zeigen bei einer Zusammenfassung „im geöffneten Knoten … an Stelle der Antwort nur ‚AI request running in <Nr> <Titel>‘ … ohne ‚Stop‘“, begründet mit „das andere Fenster kennt nur ‚gestartet‘ und ‚beendet‘, nicht die Art der Anfrage“. Technisch kennt jedes Fenster die Art (`AiRequestInfo.kind` in `connected` und `ai_request_started`, 2.0). Eine „Antwort“ im Chat gibt es bei einer Zusammenfassung nicht. | UI-003, Zeile „Laufanzeige in anderen Fenstern“ (CC-07) | Auslegung, kein Widerspruch im Verhalten: Andere Fenster zeigen die Kurzform „AI request running in <Nr> <Titel>“ ohne „Stop“ und ohne den Bannertext unter der Kopfzeile des Abschnitts „Result“, wie auf `main` und in 2.5 (Zeile „UI-003 während einer Zusammenfassung des Knotens“) freigegeben; im Chat erscheint nichts. Umgesetzt in 2.10 „UI-003 während der Anfrage“, F-SUM-18, TS-A-17. Hinweis an den Designer, nicht blockierend: die Begründung bei Gelegenheit ersetzen, z. B. „das andere Fenster zeigt nur die Kurzform unter ‚Result‘“ | umgesetzt (v0.27), Hinweis über die Übergabe an den CEOrchestrator |
| AL-11 | `UI-003/screen.md`, Zeile „Laufanzeige der Zusammenfassung“: „‚Edit result‘ und ‚Summarize with AI‘ sind `aria-disabled` (MSG-003 beim Aktivieren)“. MSG-003 lautet „AI request running in <Nr> <Titel>. … Your request was not sent.“ und gehört laut `uiux-design.md` („Einzelne KI-Anfrage“) und UI-003.disabled zu „Send“, „Suggest sub-items“ und „Summarize with AI“. | UI-003.summarizing | Auslegung: MSG-003 zeigt nur „Summarize with AI“; „Edit result“ bewirkt beim Aktivieren nichts, wie bisher (2.5) und wie in UI-004.disabled („nur ‚Summarize with AI‘ erklärt per MSG-003“). Umgesetzt in 2.10 „UI-003 während der Anfrage“ | umgesetzt (v0.27) |
| AL-12 | `UI-003/screen.md` `server-down`: Die Laufanzeige der Zusammenfassung verschwindet; „Sollte die Laufanzeige nach der Erkennung noch sichtbar sein, ist ‚Stop‘ `aria-disabled`“. UI-004 `disabled` verweist für `server-down` darauf; 2.10 legte für UI-004 bisher ein stehendes Banner mit deaktiviertem „Stop“ fest. | UI-003.summarizing, UI-003.server-down, UI-004.disabled, UI-004.server-down | Festlegung der ersten Lesart für beide Ansichten: Die Laufanzeige (Banner und Kurzform) entfällt, sobald `windowStore.connection === "server_down"`; der Ausweichfall des Designs tritt deshalb nicht ein. Verschwindet dabei der Fokus mit „Stop“, kommt er auf „Summarize with AI“ (Design UI-003 Zeile „Stop“: „durch das Verschwinden des Banners verloren“). Umgesetzt in 2.10, 2.16, F-SUM-19, TS-A-18 | umgesetzt (v0.27) |
| AL-13 | UI-004 `disabled`: „Der Entwurfshinweis wird durch das Info-Banner ersetzt … Zustände `read-only` und `server-down` wie dort“, also wie in UI-003. UI-003 `server-down`: Die Laufanzeige verschwindet, „das Ergebnis bleibt wie geladen, es wird nichts ersetzt“; UI-003 Zeile „Stop“: Fokus auf „Summarize with AI“, „wenn er auf ‚Stop‘ lag oder durch das Verschwinden des Banners verloren ginge“. UI-004 `server-down`: „Banner MSG-013 (`circle-x`), Speichern deaktiviert, Text bleibt stehen“. Was im Editor an der Stelle des Banners steht und wohin der Fokus geht, sagt keine Stelle wörtlich (FIND-043, MAR-1983). | UI-004.disabled, UI-004.server-down | Auslegung ohne neue UI-Entscheidung: Das Banner ersetzt den Entwurfshinweis nur, solange es steht. Verschwindet es bei server-down, zeigt UI-004 den Zustand `server-down` mit dem Element „Entwurfshinweis“ (UI-004 „Angezeigte Daten“) in der Variante wie vor der Anfrage, weil der Eintrag während der Anfrage unverändert bleibt; so beschreibt das Design auch die Ausgänge „Fehler“ und „Stop“ („Zustand wie vor der Anfrage (Hinweis …)“). Der Fokus folgt dem Verweis „wie dort“, also der Regel von UI-003: nur, wenn er mit dem Banner verloren ging. Die Regel „immer“ des Editors gilt für die Ausgänge „Fehler“ und „Stop“. Umgesetzt in 2.10, 2.16, 4.3, 7.3, F-SUM-19 (c) und (d), TS-A-18. Hinweis an den Designer, nicht blockierend: UI-004 `disabled` könnte bei Gelegenheit den Ausgang server-down ausdrücklich nennen (zusammen mit AL-10 und AL-11) | umgesetzt (v0.29) |
| H (Hinweis) | Fokus nach Fehler oder „Stop“: UI-003 (Zeile „Stop“) setzt ihn nur, wenn er auf „Stop“ lag oder verloren ginge; UI-004 `disabled` setzt ihn immer auf „Summarize with AI“ („Fokus ebenfalls auf ‚Summarize with AI‘“), obwohl es „derselbe Ablauf“ heißt. | UI-003.summarizing, UI-004.disabled | Kein Widerspruch im Verhalten, beide Stellen sind eindeutig und umsetzbar; die Spezifikation setzt beide wörtlich um (2.10 „Wer was tut“). Keine Design-Änderung nötig; soll der Editor dieselbe Regel bekommen, ist das eine kleine spätere Design-Klarstellung | kein Finding |

Es gibt keinen offenen Konflikt mit dem Design und keine Änderung der Baseline: Abschnitt 6 der Baseline nennt für Zusammenfassungen schon „nur Laufanzeige mit Abbrechen“, der Abbruch-Endpunkt (2.6) und die Ereignisse (2.0) bleiben unverändert. Die Formulierung „derselbe Weg wie aus UI-003“ in „UI-004 während der Anfrage“ ist auf `UI-003.summarizing` abgestimmt (Empfehlung des Product Owner, weitergegeben im Auftrag MAR-1974).

### 8.7 Delta Design 0.5: Auslegungen AL-14 bis AL-23 und Klärung K-01 bis K-04 [v0.31]

Grundlage: Design `f3c5637` (Product-Owner-Review bestanden) mit der Klärung in `ab23166`, gegen Baseline v0.10 und Requirements v0.5. Der Cross-Check (MAR-2124, MAR-2125) fand keinen Konflikt mit der Baseline; seine Befunde B-1 bis B-3 sind im Design aufgelöst (MAR-2128) und hier umgesetzt (2.17 bis 2.19). Beim Spezifizieren fielen vier Stellen auf, die das Design offenlässt oder in denen es sich widerspricht; sie gehen über den Product Owner an den UI/UX Designer (MAR-2131; der Weg über den CEOrchestrator ist in Paperclip als Delegationszyklus gesperrt, der CEOrchestrator ist auf MAR-2115 informiert). Antwort am 2026-12-14 mit Design `ab23166` (MAR-2132, vom Product Owner geprüft, keine Requirement berührt): K-01, K-02 und K-04 wie vorgeschlagen, K-03 mit eigenen Symbolen statt Ausnahmen. **[Revision 4, FIND-051]** AL-22 und AL-23 (Revision 3) hat das Design mit `8a25ab5` übernommen (MAR-2141, Changelog 11.9e), das Zitat in `read-running` mit `4ee0069` an `UI-003.summarizing` angeglichen (H-35, MAR-2145, Changelog 11.9f); maßgeblich ist `4ee0069`.

| ID | Punkt | Fundstelle | Ergebnis | Status |
|---|---|---|---|---|
| K-01 | Platz von MSG-017 in UI-003: Banner-Streifen oder Ergebnis-Spalte (unter 1024 px eine geschlossene Schublade) | UI-003 Zustand `draft no longer available`; Meldungstabelle | Banner-Streifen, `info`, „Dismiss“, wie MSG-011; sichtbar auch bei geschlossener Schublade (2.17, 2.19) | geklärt (`ab23166`) |
| K-02 | Platz der Banner von Aktionen der Chat-Spalte (MSG-002, MSG-003, MSG-009, MSG-015, Banner von MSG-007) | UI-003 „Banner-Streifen“: „an der Stelle, an der sie auftreten“ | Bannerplatz der Chat-Spalte direkt über „Suggest sub-items / Show context“; Knoten- und Vorhabenmeldungen im Banner-Streifen (2.7, 2.19) | geklärt (`ab23166`) |
| K-03 | „Use in result“ `chevron-down` = `collapse`; „Discard“ je Vorschlag `trash-2` = `delete`, ohne Zeile in der Icon-Tabelle; beides gegen „Ein Icon, eine Bedeutung“ | `DESIGN.md` Icons; `UI-005/screen.md` | Eigene Symbole: „Use in result“ `corner-down-right`; „Verwerfen“ ist eine Bedeutung mit `file-x` für „Discard draft“ und „Discard“ je Vorschlag; `trash-2` bleibt „Knoten löschen“; keine Ausnahme (2.16) | geklärt (`ab23166`) |
| K-04 | Uhrzeit in „Started from the message of <Uhrzeit>“ nach mehreren Übernahmen | UI-004 „Marke der Bearbeitung“ | zuletzt übernommene Nachricht, auch bei mehrfachem Anhängen und Anhängen an eine bestehende Bearbeitung (2.17) | geklärt (`ab23166`) |
| AL-14 | Ende-Banner der vorigen eigenen Anfrage | Entscheidung MAR-2119; UI-005 `loading`/`error` | verschwinden beim Absenden der neuen Anfrage, nicht mit der `202` (2.6) | umgesetzt |
| AL-15 | „eine Leerzeile“ beim Anhängen | REQ-075 Regel 3; UI-003 „Use in result“ | Leerraum am Ende des Ausgangstexts entfällt, damit es genau eine leere Zeile ist; die Antwort bleibt zeichengenau (2.17) | umgesetzt |
| AL-16 | „Ohne Änderungen entsteht keine Ergebnisbearbeitung“ | UI-004 „Close“ | Schließen entfernt einen unveränderten Eintrag (nicht aus einer Übernahme) und gibt die Sperre frei; ein nur angesehener KI-Entwurf bleibt KI-Entwurf (2.5) | umgesetzt |
| AL-17 | Das Fenster fragt bei jeder Übernahme den Server | UI-003 „Ablauf der Rückfrage“; Baseline v0.10 Schlüsselablauf 3 (bisher: „nur gebraucht, wenn ein KI-Entwurf zu verwerfen ist“) | Anfrage auch bei eigener Sperre, wegen gelöschtem Knoten und read-only; Baseline v0.10 Revision 5 angeglichen (2.17) | umgesetzt |
| AL-18 | UI-004 `permission (Entwurf verworfen)` „beim Öffnen, bei Discard draft oder beim Speichern“; UI-003 „Review AI draft“: „UI-004 öffnet nicht“ | UI-004, UI-003 | Beim Öffnen gilt UI-003 (UI-004 öffnet nicht). Bei „Discard draft“ und beim Speichern ist der Fall nicht erreichbar, solange das Fenster die Sperre hält, denn kein anderes Fenster kann den KI-Entwurf dann verwerfen; „Discard draft“ prüft die Kennung trotzdem (Baseline 9), Speichern bleibt wie freigegeben (2.5). **[Revision 3, H-32]** Ebenso bei „Continue editing“, das das Design auch als Auslöser nennt: Es öffnet UI-004 ohne Anfrage (2.5), und solange das Fenster mit Eintrag die Sperre hält, kann kein anderes Fenster den KI-Entwurf verwerfen | umgesetzt |
| AL-19 | Zähler anderer Fenster „spätestens beim erneuten Öffnen … des geänderten Knotens“ | REQ-076 Regel 3 | `setNode` übernimmt den Status des geöffneten Knotens in die Baumzeile; neue und gelöschte Knoten beim erneuten Öffnen des Vorhabens (2.18) | umgesetzt |
| AL-20 | Ein- und Ausklappen im Ausweichlayout „nur Anzeige dieses Fensters“ | UI-003 „Merken im Browser“ | Zustand je Stufe in `WorkspaceLayout`, bleibt beim Knotenwechsel und beim Wechsel der Zoomstufe (2.19) | umgesetzt |
| AL-21 | Pfeiltasten des Trenners „←/→ ändert die Breite um 16 px“ | UI-003 „Trenner“ | Muster „Window Splitter“: ← verbreitert das Ergebnis, → macht es schmaler; Name „Resize result“ (2.19) | umgesetzt |
| AL-22 **[Revision 3]** | UI-004 „Summarize with AI“ „(Bearbeiten- und Lesen-Modus)“: „Dialog bleibt offen im Zustand `disabled` (Editor nur lesbar)“; der Zustand `disabled` beschreibt nur den Editor | UI-004 Aktionen und Zustand `disabled`; Zeile „Lesen-Modus“ | Im Lesen-Modus bleibt der Dialog beim Lesen und zeigt die Laufanzeige der Ergebnis-Spalte, weil er das gespeicherte Ergebnis „wie in UI-003“ zeigt; „Edit“ und „Summarize with AI“ `aria-disabled` wie „Edit result“ in `UI-003.summarizing`; `complete` → Bearbeiten-Modus (2.10, FIND-047) | umgesetzt; **[Revision 4, FIND-051]** im Design übernommen (Commit `8a25ab5`, Changelog 11.9e: Zustand `read-running`, vom Product Owner bestätigt; Zitat angeglichen in `4ee0069`, 11.9f); gemeldet mit MAR-2139 |
| AL-23 **[Revision 3]** | UI-010: „Öffnet nur, wenn … in UI-003 bei KI-Entwurf“ und Navigation „UI-003 (Laufanzeige; nur bei KI-Entwurf ohne Ergebnisbearbeitung)“; dagegen UI-003 und UI-004 „Summarize with AI“: „besteht ein KI-Entwurf (ungespeichert) oder eine Ergebnisbearbeitung mit abweichendem Text: zuerst UI-010“ | UI-010, UI-003, UI-004; REQ-073 Regel 2, AC-REQ-073-03 | Die Spezifikation folgt REQ-073 Regel 2 sowie UI-003 und UI-004: UI-010 auch in UI-003 bei geänderter Ergebnisbearbeitung (2.10, FIND-047). Der Wortlaut in UI-010 stammt aus der Zeit, als ein Knoten mit Eintrag UI-004 öffnete (bis 0.4.8) | keine Wirkung auf die Spezifikation; **[Revision 4, FIND-051]** im Design übernommen (Commit `8a25ab5`, Changelog 11.9e: `UI-010/screen.md` und FLOW-005); gemeldet mit MAR-2139 |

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
| TS-A-14 | (v0.25, Sichtbarkeit überarbeitet nach FIND-041) Endet eine eigene Zusammenfassung, während das auslösende Fenster den Knoten nicht zeigt (`planViewStore.showsNode` falsch; in der Vorhabenliste immer, auch für den zuletzt gewählten Knoten), entfernt es seine Ergebnisbearbeitung und gibt die Sperre sofort frei; ohne Ergebnisbearbeitung (**[v0.31]** gleich, aus welcher Ansicht gestartet; bis v0.30 „Start aus UI-003“, FIND-047) holt es keine Sperre; danach darf jedes Fenster den neuen KI-Entwurf übernehmen | 2.10 „Ende im auslösenden Fenster“, `ownSummaryEnd` | ja (Delta-Briefing 1) |
| TS-A-15 | (v0.25) MSG-016 erscheint nur, wenn das auslösende Fenster den Knoten beim Ende zeigt (`planViewStore.showsNode`); sonst bleibt der Text ohne Meldung unverändert, wie bisher in UI-003 | 2.10, `windowStore.summaryFailure` | nein (Delta-Briefing „So haben wir dich verstanden“) |
| TS-A-16 | (v0.25, Wortlaut überarbeitet nach H-16) Ein leeres Feld macht eine Ergebnisbearbeitung nicht ungespeichert, auch nach Löschen eines gespeicherten Texts; ein KI-Entwurf des Knotens zählt trotzdem (Design UI-010, FLOW-005: „bei leerem Feld … direkt“; Auslegung AL-09 in 8.5) | 2.5 „Begriffe“, `needsReplaceConfirmation` | nein (Delta-Briefing „So haben wir dich verstanden“) |
| TS-A-17 | (v0.27) In anderen Fenstern bleibt die Laufanzeige einer Zusammenfassung die Kurzform „AI request running in <Nr> <Titel>“ unter der Kopfzeile des Abschnitts „Result“, ohne „Stop“ und ohne Bannertext; im Chat erscheint nichts (AL-10) | 2.10 „UI-003 während der Anfrage“, `ResultSection` | nein (Delta-Briefing v0.27 „So haben wir dich verstanden“) |
| TS-A-18 | (v0.27) Bei server-down verschwindet die Laufanzeige der Zusammenfassung in UI-003 und UI-004 mit der Erkennung; ein sichtbares, deaktiviertes „Stop“ gibt es nicht (AL-12). In UI-004 steht an der Stelle des Banners wieder der Entwurfshinweis wie vor der Anfrage, und der Fokus springt nur, wenn er verloren ging (v0.29, AL-13) | 2.10, 2.16, `ResultSection`, `ResultEditor`, `SummarizeAction` | nein (Delta-Briefing v0.27 und Briefing v0.29, „So haben wir dich verstanden“) |
| TS-A-19 | (v0.31) Ende-Banner der vorigen eigenen Anfrage verschwinden beim Absenden der neuen (AL-14) | 2.6, `WorkspaceScreen` | nein (Briefing „So haben wir dich verstanden“) |
| TS-A-20 | (v0.31) Beim Anhängen entfällt Leerraum am Ende des Ausgangstexts (AL-15); Schließen von UI-004 ohne Änderung lässt keine Ergebnisbearbeitung zurück (AL-16) | 2.5, 2.17 | nein (Briefing „So haben wir dich verstanden“) |
| TS-A-21 | (v0.31) Der Zustand „Entwurf in einem anderen Fenster verworfen“ ist beim Speichern und beim Verwerfen im Editor nicht erreichbar, solange das Fenster die Sperre hält (AL-18) | 2.5 | nein (Briefing „Weitere Annahmen“) |
| TS-A-22 | (v0.31) Safari meldet die Taste, die eine IME-Eingabe beendet, mit `keyCode` 229; `isComposing` und `keyCode` 229 zusammen erkennen alle drei Engines | 2.7, `isSubmitKey` | nein (Briefing „Weitere Annahmen“) |

**Offene technische Fragen:** keine. **[v0.31]** Die Design-Klärungen K-01 bis K-04 sind mit `ab23166` beantwortet (8.7). Die Darstellungsteile DA-01 bis DA-04 sind geschlossen (8.2), ebenso alle Design-Lücken DL-01 bis DL-04 (8.3, Design v0.4.2 bis v0.4.4). Die Auslegungen AL-01 bis AL-07 aus dem Schlussabgleich (8.4) sind umgesetzt. Bis v0.6 stand hier, dass keine davon eine Design-Task braucht; das war für AL-05 und den zweiten Teil von AL-06 falsch, weil das Design sie nicht festlegte (FIND-028). Beide wurden über den CEOrchestrator geklärt (MAR-1406) und stehen seit Design v0.4.5 (`e3b6051`) im Design, aktueller Stand v0.4.6 (`5f68ce7`); die übrigen sind aus dem Text des Designs abgeleitet (8.4). Einziger Hinweis an den Designer, nicht blockierend: Mockup `UI-003-workspace/error.html` zeigt an MSG-008 noch `info` (AL-01) und `icons.svg` `file-pen` in älterer Zeichnung (2.16). Seit v0.25 dazu: `DESIGN.md` „Bewusst ohne Symbol“ nennt noch „A summary is being created. …“ (AL-08, 8.5), und `UI-004/screen.md` (Aktion „Summarize with AI“) nennt das leere Feld unscharf (AL-09, 8.5). Seit v0.27 dazu: Die Begründung „kennt nicht die Art der Anfrage“ in `UI-003/screen.md` (Zeile „Laufanzeige in anderen Fenstern“) trifft technisch nicht zu (AL-10, 8.6).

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
| TS-R-16 | (v0.25, Option E) Ob eine Ergebnisbearbeitung ungespeichert ist, prüft nur das Fenster; der Server schützt nur den KI-Entwurf | Ein Fehler in der Dialogregel des Fensters ersetzte eine geänderte Bearbeitung ohne Rückfrage (REQ-073 Regel 2) | Die Regel steht an genau einer Stelle (`needsReplaceConfirmation`, reine Funktion) mit vollständigem Unit-Test und E2E F-SUM-01 bis F-SUM-05, **[v0.31]** dazu F-SUM-20 und F-SUM-21 (Eintrag in UI-003 und im Lesen-Modus; `SummarizeAction` liest `edit` in jeder Ansicht aus dem `inputStore`, FIND-047); der KI-Entwurf bleibt zusätzlich auf dem Server geschützt (F-SUM-13, F-SUM-14). Eine Prüfung auf dem Server ist nicht möglich, weil er den Text der Bearbeitung nicht kennt (2.0) |
| TS-R-17 | (v0.31) Browser melden IME-Eingaben unterschiedlich (`keyCode` ist veraltet) | Enter sendet halbfertigen Text (Requirements RD-1) | `isSubmitKey` an einer Stelle; F-KEY-01 in drei Engines; vor der Abnahme manuell mit japanischer Eingabe in Safari; „Stop“ (REQ-021) |
| TS-R-18 | (v0.31) Der Umbau berührt gebaute Einheiten (Öffnungsregel und Rückfrage #131, #132; Sperre #136 bis #138; Tasten #109; Vorschläge #124 bis #128) | Nacharbeit, bestehende Tests ändern sich (F-SUM-07) | Aufgaben-Kandidaten T-16 bis T-20 mit Reihenfolge (4.6); Zuschnitt durch den Product Owner (Requirements RD-3) |
| TS-R-19 | (v0.31) Die Spezifikation liegt nahe an der Größengrenze eines Paperclip-Dokuments | ein weiteres Delta passt nicht | Briefings und ältere Protokollzeilen in der Änderungshistorie (10); vor dem nächsten Delta die nächste Stufe vorschlagen |
| TS-R-20 | (v0.34, N-35) Ein Fehler nur auf macOS (Dateisystem, Prozesse und Signale, `git` auf macOS) fällt erst nach dem Merge auf | weitere Pull Requests bauen darauf auf; Behebung als Bug statt als Rückgabe; spätestens vor der Abnahme sichtbar | eigener Lauf nach jedem Merge ohne Abbruch durch den nächsten, nächtlicher Lauf, Meldung `kind:bug-report`, grüner Lauf für den Abnahme-Commit, Installation auf frischem macOS durch QA vor der Abnahme (REQ-066); Restrisiko vom Owner angenommen (#395; MAR-2157, 2026-12-15) |

---

## 10. Rückverfolgbarkeit und Änderungsprotokoll

**Rückverfolgbarkeit:** REQ → Feature → Einheiten in 7.1; Flows und Screens in 7.2 und 7.3; Feature → Aufgaben-Kandidat in 4.6; Entscheidungen: ADR-001 (Stack, 4.7), ADR-002 (Auslieferung, 5 REQ-066, `release.yml`), ADR-003 (2.6 bis 2.8), ADR-004 (2.6, 2.15), ADR-005 (2.14, 3), ADR-006 (2.1, 2.12), ADR-007 (2.2). Baseline v0.9 Abschnitte 3 bis 7, 9, 10, 11 werden hier verfeinert, ohne Abweichung; nötige Änderungen sind als Baseline v0.4 (Abschnitt 7), v0.5 (Abschnitte 3 und 6, Schriften und Icons), v0.6 (Abschnitte 2, 3, 9, 10: Schlüsselabläufe, Serialisierung der Prüfung beim Öffnen, abgerissenes Chat-Ende, Release-Weg) v0.8 (Abschnitte 5, 8, 9, 13: Abzweigung der Chat-Sitzung) und v0.9 (Abschnitte 4 und 5: Sitzung nur, wenn sie den ganzen Chat kennt) gemacht. Owner-Entscheidung b (2026-11-25) → 2.6, 2.8 bis 2.10, ADR-003. Owner-Entscheidung a (2026-11-25, TS-R-12) → 2.6, 2.7, 2.8, 3.2, 6, ADR-003. Darstellung → `DESIGN.md` (Stand v0.4.6, unverändert seit v0.4.5) in 2.16, Auslegungen in 8.4. Review-Findings → Änderungshistorie H.3, Zeilen v0.7 (Runde 1), v0.8 (Runde 2: FIND-036) und v0.10 (Runde 3 und 4: FIND-037 bis FIND-039, H-09 bis H-12). Design v0.4.7 (Change Management, Gate MAR-1892, `39ef24c`; Cross-Check MAR-1902 mit D-1, D-2) → 2.5, 2.10, 2.11, 2.16, 4.3, 4.4, 4.6, 6 (F-SUM), 7, 8.5, 9 (TS-A-14 bis TS-A-16, TS-R-16); REQ-073 und AC-REQ-073-02/-03/-04/-06/-07 → 2.5, 2.10, 6; Baseline v0.9 und ADRs v0.7 für v0.25 unverändert. Architecture Review Runde 1 im Gate MAR-1892 (MAR-1912) → Änderungshistorie H.3, Zeile „v0.25, überarbeitet“ (FIND-041, FIND-042, H-16 bis H-18). Design v0.4.8 (Change Management, Gate MAR-1967, `dbc95ea`, Draft PR #261; Cross-Check MAR-1974 mit AL-10 bis AL-12) → 1, 2.5, 2.7, 2.10, 2.16, 4.3, 4.4, 4.6, 6 (F-SUM-16 bis F-SUM-19), 7, 8.6, 9 (TS-A-17, TS-A-18); REQ-021 und AC-REQ-021-02 → 2.6, 2.10 („UI-003 während der Anfrage“), 6; Issues #115 (Nachweis) und #259 (Umsetzung); Baseline v0.9 und ADRs v0.7 für v0.27 unverändert. Architecture Review MAR-1983 zu v0.27 → Änderungsprotokoll v0.29 (FIND-043, FIND-044, H-22). Architecture Review MAR-2030 zu v0.29 → Änderungsprotokoll v0.30 (FIND-045, FIND-046, H-25). **[v0.31]** Requirements v0.5 und Design 0.5 (`ab23166`, geprüft als `f3c5637`; Gate MAR-2115; Cross-Check MAR-2124, MAR-2125, MAR-2128; Klärung MAR-2131/MAR-2132) → 1, 2.0, 2.4 bis 2.7, 2.9 bis 2.12, 2.14, 2.16 bis 2.19, 3.3, 4 bis 9; Baseline v0.10 (Revision 6) Abschnitte 2, 3, 4, 6, 8, 9, 11, 12 werden hier verfeinert; Entscheidung MAR-2119 → 2.6, 2.12, 5. Architecture Review Runde 1 im Gate MAR-2115 (MAR-2135) → Änderungsprotokoll, Zeile „v0.31 (Revision 3)“ (FIND-047, FIND-048, FIND-050, H-31 bis H-33). **[v0.32, N-30]** Entscheidung MAR-2150 (#333) → 2.2, 2.12, 2.13, 4.1. **[v0.33]** Entscheidungen MAR-2158 (#384) → 2.5 (N-31); MAR-2161 (#354) → 2.19, 6 (N-32); MAR-2159 (#378, #337) → 2.6, 2.7, 4.1 (N-33); MAR-2165 (#386, #243) → 6 (N-34). **[v0.34, N-35]** Owner-Entscheidung zu #395 (MAR-2157, 2026-12-15; Bewertung MAR-2180) → 4.1, 6, 9 (TS-R-20); Baseline v0.11 Abschnitt 11. **[v0.35]** Entscheidung MAR-2185 (#427, #416 Punkt 2) → 2.2, 2.19, 6 (N-36: Schublade bei server-down, F-LAY-12; N-37: F-LAY-11).

**Vormerkung H-18 (MAR-1912) erledigt [v0.31].** Baseline v0.10 Revision 5 gleicht in Abschnitt 9 („Nicht gesendet werden …“) den Wortlaut an: Das auslösende Fenster holt den KI-Entwurf nach „beendet“, wenn es den Knoten zeigt, sonst wie andere Fenster beim Öffnen des Knotens (2.10).

**Änderungshistorie (seit v0.29, Strukturmaßnahme H-22, MAR-2020).** Ein Paperclip-Dokument fasst höchstens 524 288 Zeichen; v0.27 lag mit 515 105 Zeichen knapp darunter, v0.28 mit 513 558 Zeichen. Deshalb führt dieses Dokument im Änderungsprotokoll nur die Zeilen ab der ersten Fassung des laufenden Gates „Wie“ (**[v0.31]** derzeit v0.31, Gate MAR-2115; bis v0.30: ab der zuletzt freigegebenen Fassung) und nur das Freigabe-Briefing der laufenden Fassung. Ältere Zeilen, die abgelösten Angaben der Metadaten und alle früheren Freigabe-Briefings stehen unverändert im Begleitdokument „Änderungshistorie“ (Paperclip-Dokument `technical-specification-history`, nach Freigabe `docs/architecture/technical-specification-history.md`): H.1 Metadaten bis v0.34, H.2 Freigabe-Briefings bis v0.30 (seit v0.31 auch das Briefing der Erstfreigabe), H.3 Änderungsprotokoll v0.1 bis v0.30 mit der Zuordnung der Nachträge N-01 bis N-29 zu ihren Fassungen, **[v0.33, H-37]** H.4 Herleitung und Tabellen der erledigten Abschnitte 8.1 bis 8.3 im Wortlaut von v0.32.
- Die Änderungshistorie enthält keine geltende Festlegung. Jede Festlegung, auch aus den Nachträgen, steht in den Abschnitten 1 bis 9 dieses Dokuments; Verweise wie „(v0.24, N-25)“ führen über H.3 zur Herkunft. Bei Widerspruch gilt dieses Dokument.
- Mit jeder neuen Fassung wandern Zeilen, die älter sind als die erste Fassung des laufenden Gates „Wie“ (bis v0.30: als die zuletzt freigegebene Fassung), unverändert in H.3; abgelöste Metadatenangaben und Freigabe-Briefings werden als neuer Unterabschnitt angehängt. In der Änderungshistorie wird am übernommenen Wortlaut nichts geändert oder gelöscht. Ausgenommen sind nur ihre eigenen Angaben, die kein ausgelagerter Wortlaut sind: ihr Kopf (Dokumenttyp, Gehört zu, Version, Status, Datum, Quelle des Wortlauts), ihre Regeln („Zweck und Regeln“) und Überschriften, die den erfassten Umfang nennen (z. B. „bis v0.29“). Sie werden mit jeder Fassung nachgeführt (seit v0.30).
- Die Änderungshistorie wird mit diesem Dokument geprüft, freigegeben und veröffentlicht.
- Ziel: Dieses Dokument bleibt mindestens 30 000 Zeichen unter der Grenze. **[v0.31]** Mit dem Delta v0.5 ist die damals genannte nächste Stufe umgesetzt (Briefing der Erstfreigabe und Protokollzeilen des abgeschlossenen Gates in der Änderungshistorie). Reicht das nicht mehr, schlägt der Software Architect vor dem nächsten Delta die nächste Stufe vor, z. B. die erledigten Tabellen 8.1 bis 8.3 mit einem Verweis. **[Revision 3]** Mit den Korrekturen aus Runde 1 hat v0.31 506 556 Zeichen; die Reserve von 17 732 Zeichen ist kleiner als das Ziel, genügt aber für die weiteren Review-Runden dieses Gates. Vor dem nächsten Delta schlägt der Software Architect deshalb die nächste Stufe vor (erledigte Tabellen 8.1 bis 8.3 in die Änderungshistorie). **[Revision 4]** Nach der redaktionellen Korrektur aus Runde 2 hat v0.31 511 050 Zeichen, Reserve 13 238; Hinweis H-37 (MAR-2142) bestätigt diesen Schritt vor dem nächsten Delta. **[v0.32]** Mit dem Nachtrag N-30 hat v0.32 516 710 Zeichen, Reserve 7 578; der Schritt H-37 bleibt vor dem nächsten Delta. **[v0.33]** Schritt H-37 ausgeführt: Herleitung und Tabellen von 8.1 bis 8.3 stehen in der Änderungshistorie H.4; die Abschnitte behalten Überschrift, Status und Verweis, 8.1 den geltenden Absatz zu `messages.ts`. Mit den Nachträgen N-31 bis N-34 hat v0.33 515 011 Zeichen, Reserve 9 277. Vor dem nächsten Delta schlägt der Software Architect die nächste Stufe vor. **[v0.34]** Mit dem Nachtrag N-35 hat v0.34 520 733 Zeichen, Reserve 3 555. **[v0.35]** Frühere Angaben der Metadaten (Version, Status, Revisionen von Baseline, Design und `ui-constraints`, Review-Runden von v0.31) stehen nur noch als Verweis da (Wortlaut: Änderungshistorie H.1.8). Mit N-36 und N-37 hat v0.35 520 871 Zeichen, Reserve 3 417. Vor dem nächsten Nachtrag schlägt der Software Architect die nächste Stufe vor.

**Änderungsprotokoll** (ab der ersten Fassung des laufenden Gates „Wie“; ältere Fassungen: Änderungshistorie H.3)

| Version | Datum | Änderung | Behobene Findings |
|---|---|---|---|
| v0.31 | 2026-12-14 | **Delta zu Requirements v0.5 und Design 0.5** (Change Management am freigegebenen Slice 0.1, Gate „Wie“ MAR-2115, Runde 1 von 3; Auftrag MAR-2130; Requirements `ee00ffb`, Baseline v0.10 Revision 5, `ui-constraints` v5 Revision 2 [Paperclip-Revision 3 `79f656f2`; Zählung berichtigt in Revision 3 dieser Fassung, FIND-050], Design `design/MAR-2096` @ `ab23166` (geprüft als `f3c5637`, MAR-2128; Klärung K-01 bis K-04 MAR-2131/MAR-2132); Cross-Check MAR-2124, MAR-2125; Entscheidung MAR-2119). **Neu:** 2.17 Übernahme aus dem Chat (REQ-075, REQ-073 Regel 5), 2.18 Fortschrittszähler (REQ-076), 2.19 Arbeitsbereich, Layout-Einstellungen und Zoom (REQ-077, Ausnahme REQ-052, REQ-062, REQ-067), 8.7 (AL-14 bis AL-21, K-01 bis K-04). **Geändert:** 2.0 (`ai_draft_gone`, `replace_confirmation_required {aiDraftId}`), 2.4 (⋯-Menü, Zähler), 2.5 (Sperre nach Zweck, Verwerfen auf dem Server und mit Rückfrage nach REQ-073 Regel 4, Schließen von UI-004, „Öffnen eines Knotens“ löst die Öffnungsregel von v0.25 ab, UI-004 als Dialog), 2.6 (Ende-Banner, MAR-2119 zu #315), 2.7 (Enter sendet, IME), 2.9 (UI-005 als Dialog, AC-REQ-039-03), 2.10 (Dialog nach Eingang, Ende-Banner), 2.11 (UI-009), 2.12 (Messung in `test/perf`, MAR-2119 zu #320), 2.14 (Ausnahme REQ-052), 2.16 (Design 0.5, `ICON_MAP`, `Banner` `draft`), 3.3 (fensterlokales Modell), 4.1, 4.3 (neu `WorkspaceLayout`, `ResultSplitter`, `progressCount`, `UseInResultAction`, `resultAdoption`, `newSectionMarker`, `DiscardDraftAction`, `layoutSettingsStore`, `useLayoutTier`, `isSubmitKey`, `AiDraftGoneError`; Erweiterungen vorhandener Einheiten), 4.4, 4.6 (T-16 bis T-20), 5, 6 (F-ADO, F-DIS, F-CNT, F-LAY, F-UI5, F-KEY, F-BAN; F-SUM-07 ersetzt), 7, 9 (TS-A-19 bis TS-A-22, TS-R-17 bis TS-R-19), 10 (H-18 erledigt). Keine neue ADR, keine Datei- oder Formatänderung, keine Migration, kein neues SSE-Ereignis. **Strukturmaßnahme:** Die Freigabe-Briefings der Nachträge v0.30 und v0.29, des Deltas v0.27, der Verweis auf v0.25 und das Briefing der Erstfreigabe, die Metadaten von v0.30 und die Zeilen v0.27 bis v0.30 dieses Protokolls stehen unverändert in der Änderungshistorie (H.1.4, H.2.3 bis H.2.7, H.3); das Protokoll hier beginnt jetzt mit der ersten Fassung des laufenden Gates. Größe: v0.30 465 491 Zeichen, v0.31 491 536 Zeichen. Mermaid-Prüfung: 26/26 Diagramme gültig (`validate-mermaid.mjs`). | keine (erste Einreichung im Gate MAR-2115) |
| v0.31 (Revision 3) | 2026-12-14 | **Korrektur nach Architecture Review Runde 1** (MAR-2135, `architecture-review` Revision `7da47532-5978-4ccc-b033-ae53061cbc00`, `changes_requested`; Auftrag MAR-2136; Runde 2 von höchstens 3 folgt). Version bleibt v0.31; Grundlage Baseline v0.10 Revision 6 `03f5cb9d-9e52-45f5-94d2-67d42ffdd7d2`, Design `ab23166` unverändert. **FIND-047:** `SummarizeAction` liest `edit` in jeder Ansicht selbst aus dem `inputStore` (UI-003, UI-004 Lesen und Bearbeiten); die Abläufe unterscheiden nach Eintrag statt nach Ansicht. Geändert: 2.5 „Begriffe“ (Aufruf, Beispiel), Zeile „UI-003 während einer Zusammenfassung“, Prüfhinweise (verkürzt, F-DIS-02 statt F-SUM-07); 2.10 „Auslösen“ (`edit`, Schritt 6), Absatz „Mit Eintrag kommt kein `409 result_locked other_window`“ (bisher „Aus UI-004 …“), neuer Absatz „UI-004 im Lesen-Modus während der Anfrage“ (AL-22), Tabelle „Ende im auslösenden Fenster“ (Zeilen `complete` und `failed`), „Wer was tut“ (Fokus bei offenem Dialog), Zustandsabbildung (UI-010.default, „UI-003 und UI-004“, UI-004-Aktion, neue Zeile Lesen-Modus, „UI-003 nach dem Ende anderswo“, „UI-003.permission nach dem Ende“), beide Sequenzen (Note zu `edit`, Zweige nach Eintrag), Prüfhinweise; 4.3 `SummarizeAction`, `ResultEditor`; 6 (Zeile AC-REQ-073-*, F-SUM-10 nach der Öffnungsregel von v0.31, neu F-SUM-20 bis F-SUM-22 und Komponententest `SummarizeAction`); 7.3 (UI-004, UI-010); 8.7 (AL-22 Lesen-Modus während der Anfrage, AL-23 Wortlaut von UI-010 gegen UI-003/UI-004 und REQ-073, beide dem CEOrchestrator gemeldet: MAR-2139); 9 (TS-A-14 nur die Klammer „Start aus UI-003“, Inhalt der bestätigten Annahme unverändert; TS-R-16 Gegenmaßnahme). Fokusregel geprüft: Sie hängt an der Ansicht beim Ende und passt auch nach einem Start aus UI-003 mit Eintrag. **FIND-048:** 4.3 `WorkspaceScreen` ohne „Show plan“/„Hide plan“, `planColumnOpen` und Öffnungsregel, Verweis auf `WorkspaceLayout`. **FIND-050:** Metadaten „`ui-constraints`“ mit den Paperclip-Nummern (Revision 3 `79f656f2`, Revision 2 `74520ace`, Revision 1 `4df1c7d1`); Zeile v0.31 oben mit Vermerk. **Hinweise:** H-31 (2.17 Schritt 3: andere Antworten der zweiten Anfrage schließen UI-010, weiter wie Schritt 4), H-32 (8.7 AL-18: „Continue editing“), H-33 (2.5 Zustand `held → held`, `409` vergibt keine Sperre); H-34 betrifft die Mockup-PNGs (Product Owner). **Briefing:** „Was sich geändert hat“ (2) um die Folge für „Summarize with AI“ ergänzt, „Weitere Annahmen“ um AL-22; sonst unverändert. Änderungshistorie unverändert. Größe: 506 556 Zeichen. Mermaid-Prüfung: 26/26 Diagramme gültig (`validate-mermaid.mjs`). | FIND-047, FIND-048, FIND-050; H-31 bis H-33 |
| v0.31 (Revision 4) | 2026-12-14 | **Redaktionelle Korrektur nach Architecture Review Runde 2** (MAR-2142, `architecture-review` Revision `8f4864c4-8603-43c8-a2c6-456d35052631`, `pass`; Auftrag MAR-2144; danach Prüfung nur des Diffs). **Nur redaktionell, keine Regel und keine Entscheidung geändert, Version bleibt v0.31.** Grundlage Baseline v0.10 Revision 7 `7369cd9d-717c-455f-b382-447835a10bfe` (gegenüber Revision 6 nur Metadaten) und Design `design/MAR-2096` @ `4ee0069` statt `ab23166` (dazwischen `d971eaf` Mockup-Symbole, `8a25ab5` Angleichung AL-22/AL-23, `4ee0069` Zitat in UI-004 `read-running`, H-35; mit `git diff ab23166 4ee0069` geprüft: keine Wirkung auf die Regeln dieser Spezifikation). **FIND-051:** Metadaten „Version“, „Status“, „Architecture Baseline“ (Revision 7), „UI/UX Design“ (`4ee0069`), „Architecture Review“; Briefing „Weitere Annahmen“ (AL-22): Statt „Das Design beschreibt die Sperre nur für den Editor.“ steht die Bestätigung des Product Owners und der Zustand `read-running` im Design, sonst ist das Briefing unverändert; 1 „Umfang“ (Design-Bezug); 2.10 Absatz „UI-004 im Lesen-Modus während der Anfrage“ und Zustandsabbildung (Zustands-ID `UI-004.read-running`); 2.16 „Quelle“ und 4.4 `Icon.tsx` (Design-Bezug, `DESIGN.md` seit `ab23166` unverändert); 7.3 Bezug, Zeilen UI-004 und „Delta 0.5“, „Nicht abgedeckt“; 8.7 Einleitung und Status von AL-22 und AL-23 „im Design übernommen (Commit `8a25ab5`)“. **H-36:** 6, F-SUM-19 (c) „im Bearbeiten-Modus“ statt „Start aus UI-004“; ebenso der Titel von F-SUM-09a (gleicher Wortlaut). **H-35** ist im Design erledigt (`4ee0069`); die Spezifikation erwartete diesen Text schon (F-SUM-22). **H-37:** 10, Größe. Bewusst unverändert: Verweise, die festhalten, wo etwas geklärt wurde (K-01 bis K-04 „geklärt (`ab23166`)“, `ICON_MAP` K-03 in 2.16, Cross-Check in den Metadaten), und die Protokollzeilen v0.31 und Revision 3. Änderungshistorie unverändert. Diff gegen Revision 3 `c03ed587` geprüft. Größe: 511 050 Zeichen. Mermaid-Prüfung: 26/26 Diagramme gültig (`validate-mermaid.mjs`). | FIND-051, H-36 (H-35 im Design, H-37 vermerkt) |
| v0.32 | 2026-12-14 | **Klarstellungs-Nachtrag N-30** (Auftrag MAR-2152, Anlass Inbox-Issue #333, Entscheidung MAR-2150, Meldung MAR-2151), **ohne erneute Freigabe**. Grundlage ist v0.31 (approved, Gate MAR-2115; veröffentlicht mit `e183b82`). Setzt wie N-03 (v0.12) die Owner-Entscheidung MAR-1418 um: Eine Zeitmessung hält keinen Pull Request auf. **N-30:** 4.1 „Testordner und CI-Gate“: Die Regel gilt für jede gemessene Zeitgrenze, egal ob sie aus REQ-053/-054, der Baseline, dieser Spezifikation oder einem abgeleiteten Kriterium `DER-*` stammt; im CI-Gate erlaubt sind nur (a) Limits gegen Hänger, (b) programmiertes Zeitverhalten als Untergrenze oder mit mindestens doppelter Obergrenze, (c) Unterscheidungsgrenzen bei mindestens Faktor 2, (d) Mindestmengen statt Raten; kein `timeout` unter der Standard-Wartezeit von `expect`; die Installationsprobe REQ-066 in `release.yml` bleibt. 2.2: Fenster nach Beenden in server-down im E2E ohne eigene Zeitgrenze, Messung ≤ 1 s (Baseline Abschnitt 6, DER-65-01) in `test/perf/server-down.spec.ts`. 2.12: Der Wettlauftest (FIND-024, DER-63-04) prüft mindestens 40 Öffnungen statt 20 je Sekunde; die Belastung bleibt, sie ist kein Leistungsziel. 2.13: Export ≤ 5 s nur in `test/perf/local-actions.spec.ts` (REQ-053, dort schon umgesetzt). Verhalten, Komponenten, Endpunkte, Texte, Code-Einheiten und die Grenzwerte aus Requirements und Baseline bleiben gleich; neu ist nur die Testdatei `test/perf/server-down.spec.ts`. **Metadaten:** Zeilen „Architecture Baseline“ und „UI/UX Design“ nennen die Freigabe vom 2026-12-14 statt „freigegeben bleibt bis dahin …“; die abgelösten Zeilen von v0.31 stehen in der Änderungshistorie H.1.5. Baseline v0.10, ADRs v0.7, Design 0.5, Freigabe-Briefing v0.31 und Diagramme unverändert. Größe: 516 710 Zeichen. | keine (Entscheidung MAR-2150; Owner-Entscheidung MAR-1418) |
| v0.33 | 2026-12-15 | **Klarstellungs-Nachträge N-31 bis N-34** (Auftrag MAR-2163), **ohne erneute Freigabe**. Grundlage ist v0.32 (veröffentlicht mit `5352b1c`). **N-31** (Inbox-Issue #384, Eskalation #385 Punkt 2, Issue #341, PR #382; Entscheidung MAR-2158, Meldung MAR-2162): 2.5 „Verwerfen auf dem Server“: Mit `discardAiDraftId` weist `DELETE …/result-lock` nur die Sichten `summary_running` und `other_window` ab (`409 result_locked {reason}`); bei `free` verwirft es wie bei `mine`, wenn die Kennung der aktuelle KI-Entwurf ist, sonst `409 ai_draft_gone`. „Muss `mine` sein“ (bis v0.32) passte nicht zu Baseline v0.10 Abschnitt 9, zu „Sperre holen nach Zweck“ Schritt 3 und „Speichern“; 2.0 kennt keinen `reason` für `free`. Prüfhinweise von 2.5: Fall `free` → `200`, KI-Entwurf entfernt. **N-32** (Task #354, Inbox #385 Punkt 1; Entscheidung MAR-2161, Meldung MAR-2164): 6 neuer Fall F-LAY-10 für den Banner-Streifen aus 2.19 „Aufbau“ (K-01, K-02), Prüfhinweise von 2.19. **N-33** (Inbox #378, Bug #337, Bezug #377, #379; Entscheidung MAR-2159): 4.1 zentrale Hänger-Limits in `test/e2e` (Testzeit 60 s, `expect` 15 s, Start 30 s), Untergrenze 5 s für `timeout`, neuer Absatz „Nachweis unter Last“ (Lastprofil); 2.6 `reply` mit `holdAfter` und `releaseFile`; 2.7 Übergang im auslösenden Fenster nach dem Ende eines Chat-Laufs (Design UI-003). **N-34** (Inbox #386, Issue #243, PR #318; Entscheidung MAR-2165): Begriff „Komponententest“ in 6 geklärt (Vitest-Umgebung `node` ohne DOM; Interaktionen, Fokuswechsel, Request-Body und axe nur E2E), neuer Absatz nach „Teststufen und Werkzeuge“; keine neue Abhängigkeit. **H-37** (Hinweis im Architecture Review MAR-2142): Herleitung und Tabellen von 8.1 bis 8.3 unverändert in die Änderungshistorie H.4; die Abschnitte behalten Überschrift, Status und Verweis, 8.1 den geltenden Absatz zu `messages.ts` und `terminal-output.ts`, 8.3 den Hinweis zu `icons.svg`. Kein freigegebenes Verhalten geändert; keine neuen Fehlercodes, `reason`-Werte, Endpunkte oder Code-Einheiten. **Metadaten** nachgeführt (Dokumenttyp, Version, Status, Datum, Architecture Baseline, UI/UX Design, Cross-Check, Architecture Review, Menschliche Freigabe); die abgelösten Zeilen von v0.32 stehen in der Änderungshistorie H.1.6. 2.0, Endpunkttabelle in 2.5, 4.3, Diagramme, Freigabe-Briefing v0.31, Baseline v0.10, ADRs v0.7 und Design 0.5 unverändert. Größe: v0.32 516 710 Zeichen, v0.33 515 011 Zeichen. | H-37 (MAR-2142); sonst keine (Entscheidungen MAR-2158, MAR-2161, MAR-2159, MAR-2165) |
| v0.34 | 2026-12-15 | **Nachtrag N-35 zur Owner-Entscheidung zu #395** (Auftrag MAR-2181; Inbox-Issue #395, Bewertung MAR-2180, Entscheidungskarte `59ab64b2-8d0c-49f0-8bda-50d2a8541be2` an MAR-2157, vom Owner am 2026-12-15 mit „Ja, so umsetzen“ beantwortet, einschließlich Restrisiko und der vier Absicherungen), **ohne erneutes Gate „Wie“ und ohne eigene Review-Runde** (wie v0.12, N-03, Owner-Entscheidung MAR-1418). Grundlage ist v0.33 (veröffentlicht mit `dfaf8ba`). Zugleich ändert Baseline v0.11 den Punkt „CI“ in Abschnitt 11 (bis v0.10: „Integration (Ubuntu und macOS)“ bei jedem Pull Request). **N-35:** 4.1 Ordnerbaum mit `macos-integration.yml`; „Testordner und CI-Gate“: `test/integration` im CI-Gate auf `ubuntu-24.04`, auf `macos-latest` nur in `macos-integration.yml` nach jedem Push auf `main`, nachts und per `workflow_dispatch` auf `main`; kein macOS-Check auf Pull Requests. 6: „Teststufen und Werkzeuge“ präzisiert (bis v0.33: „auf Ubuntu und macOS in CI“); neuer Absatz „macOS-Integration nach dem Merge“ (Meldung `kind:bug-report` an den Product Owner bei Testfehler, Kommentar bei offener Meldung, kein Befund bei Runner-Ausfall, grüner Lauf für den Abnahme-Commit). 9: neues Risiko TS-R-20 (Fehler nur auf macOS erst nach dem Merge; Restrisiko vom Owner angenommen). Umsetzung: Enabler #326 (MAR-2182). Verhalten von Ramifold, Komponenten, Endpunkte, Fehlercodes, Code-Einheiten und Abhängigkeiten unverändert; neu ist nur die Workflow-Datei. **Metadaten** nachgeführt (Dokumenttyp, Version, Status, Datum, Architecture Baseline, UI/UX Design, Owner-Hinweise, Cross-Check, Architecture Review, Menschliche Freigabe); die abgelösten Zeilen von v0.33 stehen in der Änderungshistorie H.1.7. Freigabe-Briefing v0.31, 2, 3, 4.2 bis 4.7, 5, 7, 8, Diagramme, ADRs v0.7 und Design 0.5 unverändert. Größe: v0.33 515 011 Zeichen, v0.34 520 733 Zeichen. | keine (Owner-Entscheidung #395, MAR-2157) |
| v0.35 | 2026-12-16 | **Klarstellungs-Nachträge N-36 und N-37** (Auftrag MAR-2188; Inbox #427 (CR-413-02, #371, PR #413) und #416 Punkt 2 (CR-415-01, #363, PR #415, Story #362); Entscheidung MAR-2185, Meldung MAR-2187), **ohne erneute Freigabe**. Grundlage ist v0.34 (`820b941`). **N-36:** Die Ergebnis-Schublade unter 1024 px ist ein Dialog im Sinne von Design 0.5 UI-003 „Zustand server-down in Dialogen“ („Dialogfläche“, „Dialog von rechts“) und zeigt bei server-down zusätzlich MSG-013. 2.2 Zustandsabbildung: Liste der Dialoge vollständig (bis v0.34 „UI-002, UI-004 bis UI-007, UI-009, UI-010“; dazu UI-008, UI-011 und „Discard the draft?“, die MSG-013 schon über `ModalDialog` zeigen, und die Schublade). 2.19: Zeile `narrow`, Punkt „server-down“, Zustand „UI-003.server-down (Layout)“, Prüfhinweise; 6: F-LAY-12. Umsetzung nur in `WorkspaceLayout`. **N-37:** 6: F-LAY-11 für 2.19 „Dialoge“ (bisher ohne Fall; #363 nannte F-LAY-06, das der Fall 853 × 533 bleibt). Keine neue Anforderung, Meldung, Einheit, kein neuer Endpunkt, Fehlercode oder Text. **Metadaten** nachgeführt; frühere Angaben (Version, Status, Revisionen, Review-Runden von v0.31) nur noch als Verweis, die abgelösten Zeilen von v0.34 stehen in der Änderungshistorie H.1.8. Briefing v0.31, Diagramme, Baseline v0.11, ADRs v0.7 und Design 0.5 unverändert. Größe: v0.35 520 871 Zeichen. | keine (Entscheidung MAR-2185) |
