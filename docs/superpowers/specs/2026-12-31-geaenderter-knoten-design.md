# Geänderten Knoten erkennen: Technische Spezifikation

- Story: [#537](https://github.com/MarloNET/Ramifold/issues/537), Feature [#533](https://github.com/MarloNET/Ramifold/issues/533)
- Baut auf: [Verweis auf Knoten (#534)](2026-12-31-verweis-auf-knoten-design.md)
- Stand: **Entwurf, noch nicht freigegeben**

**[Owner]** = vom Owner entschieden (im Gespräch oder im Ticket). **[Festlegung]** = Vorschlag dieser Spezifikation, wird mit ihr freigegeben.

## 1. Ziel und Warum

Der Planer arbeitet nicht unbemerkt mit einem veralteten Stand weiter. Er sieht im Chatverlauf, welcher Verweis veraltet ist, und die KI bittet um einen neuen Verweis, wenn es wieder um den Knoten geht.

**Nicht im Umfang**
- Neuen Inhalt automatisch nachladen, Vorher/Nachher-Vergleich, Benachrichtigungen außerhalb des Chats
- Änderungen an andere offene Fenster melden **[Owner]**

**Darf nicht passieren**
- Neuer Inhalt gelangt ohne neuen Verweis in den Chat.
- Eine Änderung startet von selbst eine KI-Anfrage oder eine neue Sitzung.

## 2. Lösungswege und Entscheidung

| Weg für den KI-Hinweis | Bewertung |
|---|---|
| **A: bei jeder Nachricht, solange der Verweis veraltet ist** | **Vom Owner gewählt.** Nichts zu merken, übersteht Abbruch und Verdichtung. Kostet eine Zeile je geändertem Knoten und Nachricht. |
| B: einmal je Änderung | Spart diese Zeilen, braucht aber Buchführung je Sitzung. In langen Chats kann die KI den Hinweis übersehen. |
| In der Gliederung | Verworfen: Bei jeder Änderung ginge die ganze Gliederung neu mit. |

## 3. Was als Änderung zählt

Verglichen wird der Stand des Verweises mit dem heutigen Ergebnis des Knotens, und zwar **Status und Inhalt**, nicht die Versions-ID. **[Festlegung]**

| Lage | Geändert? |
|---|---|
| Inhalt oder Status anders | ja **[Owner]** |
| Beim Verweis kein Ergebnis, heute eines | ja **[Owner]** |
| Nur Nummer, Titel oder Beschreibung anders | nein **[Owner]** |
| Unverändert neu gespeichert, oder geändert und wieder zurückgeändert | nein |
| Gespeicherte Ergebnisversion fehlt (z. B. nach einem Git-Merge) | ja, weil sich Gleichheit nicht belegen lässt |
| Knoten gelöscht | eigener Zustand „gelöscht“ |

Der Stand des Verweises ist die mit der Frage gespeicherte Version, nach „Send again“ die Version aus dem letzten `ai_start` (#534, 4.5 und 6). Der Vergleich steht an einer Stelle und gilt für Oberfläche und KI.

## 4. Chatverlauf

```text
You  Dec 31, 10:42
Passt das zu [Symbol] #1 Datenquellen · changed since?

You  Dec 31, 11:15
Und zu #2 Hosting · deleted?
```

- **Geändert:** Der Link bleibt wie bisher und öffnet den Knoten. Dahinter steht „changed since“. Der Zusatz gehört zum Namen des Links, z. B. „Concept, #1 Datenquellen, changed since“.
- **Gelöscht:** Nummer aus der Nachricht, gespeicherter Titel und „deleted“, als Text ohne Link und ohne Statussymbol. **[Owner]** Bei Nachrichten von vor #537 fehlt der Titel, dort steht nur die Nummer.
- Beide Zustände sind am Text erkennbar, nicht nur an der Farbe.
- **Jeder Verweis wird für sich verglichen.** Verweist der Planer erneut, bleibt der alte Verweis markiert, der neue nicht. **[Festlegung]**
- Nachrichten mit „not sent“ zeigen nie „changed since“, weil „Send again“ ohnehin den dann aktuellen Stand holt. „deleted“ zeigen sie. **[Festlegung]**
- Die Markierung erscheint auch bei Knoten, deren Ergebnis die KI aus dem Startkontext immer aktuell kennt (5.2).
- **Aktualität:** Der Server berechnet den Zustand bei jedem Laden des Knotens, also beim Öffnen und nach jedem Senden. Ein zweites offenes Fenster zeigt ihn erst dann. **[Owner]** Bis dahin führt ein Klick auf einen gelöschten Knoten wie heute zu MSG-004.
- Der Zustand vom Server gilt. Meldet er „deleted“, erscheint kein Link, auch wenn der geladene Baum den Knoten noch enthält. Fehlt ein Knoten nur im geladenen Baum, bleibt es wie heute bei der Nummer als Text.

## 5. Was die KI bekommt

### 5.1 Format

Das Element aus #534 bekommt ein Attribut:

```text
<referenced-nodes>
<node number="1" title="Datenquellen" changed-since-reference="true"/>
</referenced-nodes>
```

- Es steht in **jeder** Anfrage, solange der **letzte** gesendete Verweis auf den Knoten veraltet ist. **[Owner]**
- Geht derselbe Knoten mit Inhalt mit (neue Sitzung: alter Stand) oder mit `previously`, steht das Attribut an diesem Eintrag. Es gibt je Knoten nur einen Eintrag.
- Der neue Inhalt geht nicht mit. Den neuen Status sieht die KI wie heute in der Gliederung.
- Ein neuer Verweis macht den neuen Stand maßgeblich. Der Inhalt geht mit, das Attribut entfällt.
- Der Fingerabdruck in `knownReferences` ändert sich durch das Attribut nicht. `sessions.json` bleibt unverändert.
- Für gelöschte Knoten bleibt es bei `status="deleted"` aus #534.

### 5.2 Wann kein Hinweis mitgeht [Festlegung]

Steht das Ergebnis im Startkontext (eigener Knoten, Vorfahren, direkte Kinder mit festgelegtem Plan), kennt die KI den neuen Stand schon. Ein Hinweis wäre dort falsch.

### 5.3 Vorschläge und Zusammenfassung [Festlegung]

„Suggest sub-items“ und „Summarize with AI“ bekommen das Attribut über denselben Code. Sie können aber nicht nachfragen. Sie arbeiten deshalb wie heute mit dem Stand des letzten Verweises und erwähnen die Änderung nicht im Ergebnis. Der Planer sieht sie an der Markierung im Chat.

### 5.4 Feste Regel im Systemtext

Neue Zeile in `CONTEXT_RULES`, nach der Regel zu `<referenced-nodes>`:

```text
- changed-since-reference="true" on a referenced node means: its result has changed since the planner last referred to it, and you do not know the new result. The mark counts only for the message it comes with; without it, what you know about the node is up to date. If answering the message needs the result of that node, do not answer that part from the old result: say that the node, with number and title, has changed since, and ask the planner to refer to it again, for example with #1. Answer the rest of the message as usual. If the message does not need that result, do not mention the change. In suggested sub-items and in the text of a result never mention it; there, use the result you know.
```

Der neue Systemtext startet jeden bestehenden Chat nach dem Update einmal neu, wie bei #534. Gespeicherte Chats bleiben.

### 5.5 „Show context“

Der Bereich „Referenced nodes“ zeigt den Hinweis mit, weil er dasselbe Element anzeigt. Solange ein Verweis veraltet ist, ist der Bereich also sichtbar.

## 6. Daten und Schnittstelle

- **Chatdatei:** `references` in `planner_message` bekommt das optionale Feld `title`, den Titel beim Verweis. Alte Zeilen bleiben gültig. Bei „Send again“ gilt weiter der Titel aus der Frage.
- **`ChatEntryDto` (Planer):** `references` bleibt die Liste der IDs. Neu ist `outdatedReferences: [{ nodeId, state: "changed" | "deleted", title: string | null }]`. Aktuelle Verweise fehlen darin.

## 7. Betroffene Stellen

| Stelle | Änderung |
|---|---|
| `src/server/area/file-schemas.ts` | optionales `title` |
| `src/server/plan/chat-references.ts` | Titel speichern, Vergleich aus 3, Zustand je Frage und für den letzten Verweis |
| `src/server/plan/chat-service.ts` | Zustand in `chatView` ergänzen |
| `src/server/context/node-references.ts`, `context-rules.ts` | Attribut, Regel |
| `src/shared/api-schemas.ts` | `outdatedReferences` |
| `ChatMessageView.tsx`, `NodeReferenceLink.tsx`, `messages.ts`, `base.css` | Anzeige |
| bestehende Tests | neues Feld und Regeltext |

`suggestion-service.ts`, `summary-service.ts`, `session-planner.ts` und `fake-claude` brauchen voraussichtlich keine Änderung.

## 8. Tests

U = Unit, I = Integration mit fake-claude, E = E2E im Browser, R = echte KI (dreimal, wie bei #534)

| Akzeptanzkriterium aus #537 | Nachweis |
|---|---|
| Konzept, Plan oder Status geändert: Markierung | U: jede Zeile der Tabelle in 3; E |
| Erstes Konzept zählt | U, E |
| Nummer, Titel, Beschreibung zählen nicht | U, E |
| KI sagt es und bittet um neuen Verweis | R: nennt den Knoten, nennt den alten Wert nicht als Antwort |
| Anderes Thema: keine Erwähnung | R |
| Nur der Hinweis, nicht der neue Inhalt | I: laufende Sitzung, neue Sitzung, zweite Nachricht in Folge |
| Neuer Verweis: neuer Stand | I: Inhalt geht mit, Attribut fehlt; E: nur der alte Verweis markiert; R |
| Keine KI-Anfrage durch eine Änderung | I |
| Gelöscht: markiert, öffnet nichts | E: mit Titel; U: alte Nachricht ohne Titel |

**Dazu**
- U: Startkontext ohne Hinweis; Attribut zusammen mit Inhalt und mit `previously`; „not sent“; Titel mit Markdown-Zeichen
- I: „Send again“ nach einer Änderung; Sitzung bleibt bestehen; Vorschläge und Zusammenfassung
- E: Name für Screenreader, axe
- R: Zusammenfassung erwähnt die Änderung nicht

## 9. Risiken

- **Die KI erwähnt die Änderung zu oft oder zu selten.** Das hängt am Regeltext. Schärfungen nach dem Lauf mit echter KI legt die Umsetzung dem Owner vor.
- **Zusammenfassungen und Vorschläge können auf einem alten Stand beruhen.** Darauf weist nur die Markierung im Chat hin.

## 10. Dem Umsetzenden überlassen

Namen und Schnitt der Funktionen, genaues Aussehen der Markierung im bestehenden Stil, Aufteilung in Schritte.
