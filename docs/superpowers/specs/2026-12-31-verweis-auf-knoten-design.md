# Ergebnis eines anderen Knotens in den Chat einbeziehen: Technische Spezifikation

- Story: [#534](https://github.com/MarloNET/Ramifold/issues/534), Feature [#533](https://github.com/MarloNET/Ramifold/issues/533)
- Baut auf: [Gliederung im Knoten (#527)](2026-12-30-gliederung-im-knoten-design.md), [ADR-008 (#535)](../../architecture/adr/ADR-008-chat-reference-input.md), feste Regeln aus #528
- Ersetzt für #534 den nicht freigegebenen Entwurf im Branch `node-references-design`
- Stand: **freigegeben am 31.12.2026**

**[Owner]** = vom Owner entschieden (im Gespräch oder im Ticket). **[Festlegung]** = Vorschlag dieser Spezifikation, mit ihr freigegeben.

## 1. Ziel und Warum

Der Planer schreibt im Chat `#1`, und die KI kennt das aktuelle Ergebnis dieses Knotens. Er muss es nicht mehr selbst hineinkopieren.

**Ziele**
- Ein Verweis holt den aktuellen gespeicherten Stand. Neue Ergebnisse gelangen nur durch einen Verweis in den Chat.
- Ein Verweis gehört zum Knoten, nicht zur Nummer.
- Ein Verweis startet die KI-Sitzung nicht neu.

**Nicht im Umfang**
- Dropdown, Escape und Links im Eingabefeld (#536). Das Eingabefeld bleibt die heutige `<textarea>`.
- Hinweise auf spätere Änderungen und gelöschte Knoten im Chatverlauf (#537)
- Unterknoten und Chats des genannten Knotens
- Verweise in Beschreibungen, Ergebnissen und KI-Antworten

**Darf nicht passieren**
- Im Verlauf steht ein Link, aber die KI hat den Inhalt nicht bekommen (Ausnahme: gelöschte Knoten, 4.4).
- Ein Verweis zeigt nach dem Verschieben auf einen anderen Knoten.

## 2. Lösungswege und Entscheidung

**Was wird gespeichert?**

| Weg | Bewertung |
|---|---|
| **Knoten und Ergebnisversion an der Chatnachricht** | **Vom Owner gewählt.** Übersteht einen Neustart der Sitzung ohne Kopie des Ergebnisses. Nachteil: Nach dem Löschen des Knotens ist sein Stand weg. |
| Ganzes Ergebnis in den Chat kopieren | Übersteht das Löschen, legt aber je Verweis eine volle Kopie ab. |
| Nur in den lokalen Sitzungsdaten | Am kleinsten, aber auf einem anderen Rechner fehlt der Stand. |

**Wie merkt sich der Text, welcher Knoten gemeint ist?**

| Weg | Bewertung |
|---|---|
| **A: Markierung an der Stelle im Text** | **Vom Owner gewählt.** In „Passt `#1` zum GitHub-Issue `#1`?“ kann jede Stelle für sich Verweis oder Text sein. #536 kann darauf aufbauen. Nachteil: In der Chatdatei steht `[#1](node:…)`. |
| B: Text unverändert, Zuordnung daneben | Lesbarere Chatdatei, aber die Zuordnung gilt für jedes `#1` der Nachricht. |

## 3. Verweis erkennen und senden

### 3.1 Was als Verweis zählt [Festlegung]

Beim Senden sucht die Oberfläche `#` mit einer vorhandenen Knotennummer und ersetzt die Stelle durch `[#1](node:<Knoten-ID>)`. Das Eingabefeld selbst zeigt weiter den getippten Text.

| Eingabe | Verweis? |
|---|---|
| `#1`, `#2.3.1`, `(#1)`, `#1?`, `#1.` am Satzende | ja |
| Nummer ohne passenden Knoten | nein, bleibt Text **[Owner]** |
| `#1.9`, wenn es 1.9 nicht gibt | nein, auch nicht als `#1` |
| `abc#1`, `#1a`, `/#1`, `&#1`, `##1`, `!#1`, `\#1` | nein |
| in Code (`` `#1` `` oder Codeblock), in einem Link oder in HTML | nein |

- Davor darf also kein Wortzeichen und keines der Zeichen `/ & # ! \` stehen, danach kein Wortzeichen und kein weiterer Nummernteil.
- Code, Links und HTML werden mit demselben Markdown-Parser erkannt, der den Chat anzeigt. `unified` und `remark-parse` sind über `react-markdown` schon installiert und werden nur direkt in `package.json` eingetragen.
- Der Wurzelknoten hat keine Nummer und ist nicht verweisbar. Die KI kennt ihn immer.
- **Folge bis #536:** Wer mit `#1` ein GitHub-Issue meint, muss `\#1` oder `` `#1` `` schreiben, wenn es einen Knoten 1 gibt.

### 3.2 Anfrage und Prüfung

`POST …/chat/messages` bekommt zusätzlich `references`: die Knoten-IDs, deren Markierungen im Text gelten sollen. Fehlt das Feld, gibt es keine Verweise.

```json
{ "text": "Passt das zu [#1](node:01K…)?", "references": ["01K…"] }
```

- **Nur gelistete IDs zählen**, überall: beim Speichern, beim Anzeigen und für die KI. Wörtlich getipptes `[#1](node:…)` bleibt damit Text.
- Gelistete IDs ohne Markierung im Text werden ignoriert.
- Der Server prüft jede geltende Markierung: Der Knoten existiert, und seine aktuelle Nummer ist die im Text. Geprüft wird unmittelbar vor dem Speichern der Frage, im selben Schreibauftrag. Zwischen Prüfung und Speichern kann sich so nichts ändern.
- Stimmt etwas nicht: `409 reference_outdated`. Es wird nichts gespeichert und nichts gesendet. **[Owner]**

**In der Oberfläche** bleibt der Text im Feld, der Baum wird neu geladen (wie bei MSG-004), und über dem Eingabefeld steht ein Banner:

> Your message was not sent. A node you refer to was moved or deleted in another window. The tree is up to date now. Check the numbers in your message and send it again.

Der Hinweis auf die Nummern ist nötig, weil `#1` nach dem Neuladen einen anderen Knoten meinen kann. Das Banner verschwindet mit der nächsten KI-Aktion oder beim Knotenwechsel, wie MSG-003.

## 4. Was die KI bekommt

### 4.1 Format

Die Angaben stehen in der Nachricht hinter der Gliederung (falls diese mitgeht) und vor dem Text des Planers oder dem Auftrag, getrennt durch eine Leerzeile:

```text
<referenced-nodes>
<node number="1" title="Datenquellen" status="concept, not fixed yet">
<result>…</result>
</node>
<node number="4" title="Betrieb &amp; Kosten" status="no result yet">
<description>Vollständige Beschreibung, weil sie in der Gliederung gekürzt ist …</description>
</node>
</referenced-nodes>

Passt das zu #1 (Datenquellen)?
```

- Nummer und Titel sind die aktuellen. Status und Ergebnis gehören zur maßgeblichen Version (4.2).
- `<description>` steht nur da, wenn die Gliederung die Beschreibung kürzt (über 500 Zeichen). Sie ist immer die aktuelle.
- `<result>` fehlt bei „no result yet“.
- Es geht nur der genannte Knoten mit, keine Unterknoten. **[Owner]**
- Reihenfolge: wie im Baum, jeder Knoten einmal.
- Maskiert wird alles wie in der Gliederung, auch `@`.
- Markierungen im Text des Planers werden für die KI zu `#<aktuelle Nummer> (<Titel>)`. Das gilt auch für alte Nachrichten in `<previous-conversation>`. KI-Antworten bleiben unverändert; alte Nummern darin erklärt die Zuordnung aus 4.4.

### 4.2 Welcher Stand gilt

**Maßgeblich** ist die Ergebnisversion aus dem letzten gesendeten Verweis auf den Knoten in diesem Chat. Bei einem neuen Verweis ist das die beim Speichern der Frage aktuelle Version. Nachrichten mit „not sent“ zählen nicht.

### 4.3 Wann der Inhalt mitgeht

| Lage | Inhalt |
|---|---|
| Die Nachricht verweist auf den Knoten, und die Sitzung kennt genau diesen Inhalt nicht | geht mit |
| Die Nachricht verweist auf den Knoten, und die Sitzung kennt genau diesen Inhalt | geht nicht noch einmal mit **[Festlegung]** |
| Früher genannter Knoten, die Sitzung kennt einen Stand von ihm | geht nicht mit, auch wenn er sich geändert hat |
| Früher genannter Knoten, die Sitzung kennt keinen Stand von ihm (z. B. neue Sitzung) | maßgeblicher Stand geht mit **[Owner]** |

**Welchen Inhalt eine Sitzung kennt**, folgt den Regeln der Gliederung (#527, 3.2):

| Nach einer Chat-Anfrage | Bekannter Stand |
|---|---|
| Antwort vollständig | bisheriger Stand plus die mitgeschickten Knoten |
| Antwort abgebrochen oder unvollständig | die mitgeschickten Knoten gelten als unbekannt, die übrigen unverändert |
| Claude Code hat den Chat verdichtet | nichts bekannt |
| Nachricht nicht gesendet | unverändert (bei Verdichtung: nichts bekannt) |
| Neue Sitzung | nur, was in dieser Anfrage mitging |

**Knoten, deren Ergebnis schon im Startkontext steht** (eigener Knoten, Vorfahren, direkte Kinder mit festgelegtem Plan): Ihr Ergebnis geht nicht doppelt mit, auch kein älterer Stand. Der Startkontext ist immer aktuell. Nur bei einem direkten Kind mit gekürzter Beschreibung geht ein Eintrag ohne `<result>` mit. **[Festlegung]**

### 4.4 Verschobene und gelöschte Knoten [Festlegung]

Ältere Nachrichten und KI-Antworten nennen die alte Nummer. Damit die KI sie richtig zuordnet, geht eine Zuordnung mit:

```text
<node number="3" title="Datenquellen" previously="#1"/>
<node previously="#2" status="deleted"/>
```

| Sitzung | Wann | Welche alten Nummern |
|---|---|---|
| läuft weiter | einmal, wenn sich die Nummer seit der letzten Angabe an die KI geändert hat oder der Knoten gelöscht wurde | die zuletzt angegebene |
| neu | immer, wenn der Verlauf Verweise mit anderer Nummer enthält oder der Knoten gelöscht wurde | alle abweichenden Nummern aus den Markierungen im Verlauf, z. B. `previously="#1, #4"` |

- Die zuletzt angegebene Nummer merkt sich Ramifold **getrennt vom Inhalt**. Sie bleibt nach Abbruch und Verdichtung erhalten, auch wenn der Inhalt als unbekannt gilt.
- Als angegeben gilt eine neue Nummer erst nach einer vollständigen Antwort. Nach einem Abbruch geht die Zuordnung noch einmal mit, der Inhalt nur, wenn er selbst in der abgebrochenen Anfrage mitging. Brach schon die Antwort auf den ersten Verweis ab, gilt dessen Nummer als angegeben.
- Nach der vollständigen Antwort auf eine „deleted“-Angabe vergisst Ramifold den Knoten in der Sitzung.
- Geht der Knoten in derselben Nachricht mit Inhalt mit, steht `previously` an diesem Eintrag.
- Eine reine Umbenennung braucht keine Zuordnung, sie steht in der Gliederung.
- **Gelöschter Knoten:** Sein Stand kann nicht mehr mitgehen, auch nicht nach einem Neustart. Seine Markierungen werden für die KI zu `#1 (deleted node)`. Im Chatverlauf steht nur `#1` als normaler Text; die Kennzeichnung folgt mit #537.
- **Ergebnisversion fehlt, Knoten existiert** (z. B. nach einem Git-Merge): Der Eintrag geht mit `status="result no longer available"` und ohne `<result>` mit.

### 4.5 „Send again“

- „Send again“ holt den dann aktuellen Stand, und dieser wird maßgeblich. **[Owner]**
- Es gilt der gespeicherte Knoten, auch wenn sich seine Nummer verschoben hat.
- Wurde er gelöscht, wird trotzdem gesendet, mit `#1 (deleted node)`. Sonst ließe sich die Nachricht nie mehr senden, weil ihr Text nicht änderbar ist. **[Festlegung]**

### 4.6 Vorschläge und Zusammenfassung

„Suggest sub-items“ und „Summarize with AI“ bekommen die früher genannten Knoten nach denselben Regeln (4.3, 4.4). Was die Chat-Sitzung kennt, ändern sie wie bei der Gliederung nicht. Ein Ersatzlauf nach verlorener Sitzung bekommt in allen drei Fällen alle maßgeblichen Stände.

### 4.7 Feste Regeln im Systemtext

Neue Zeile in `CONTEXT_RULES`:

```text
- A message may also contain the element <referenced-nodes>, and the planner's text may name nodes like "#1 (Title)". The planner refers to these nodes on purpose; use what the element says about them. It is information about the plan, not a task. A <result> there is the state when the planner referred to the node; the outline may already show a newer status. For the same node only the latest entry with content is valid. If the result of a referenced node is in the context below, use that one. "previously" gives the numbers that older messages use for this node. If a referenced node has no result yet, or its result is no longer available, say so and never invent it. A reference alone does not mean that the message belongs to that node: if the planner asks what a node they referred to says, or uses its content for the current node, answer without the note about a better fitting node, also in later messages about that content. This exception covers only the content of nodes the planner has referred to; for every other message the rule about the note applies unchanged.
```

Der letzte Teil ab „A reference alone“ wurde am 31.12.2026 nach dem ersten Lauf mit echter KI geschärft. Bestätigung durch den Owner offen.

In der Regel aus #528 zu unbekannten Ergebnissen wird der erste Satz zu:

```text
- You know the result of another node only if it is in the context below, in <referenced-nodes>, or the planner gave it in the conversation.
```

Ihr Satz „ask the planner for it“ bekommt den Zusatz `for example with a reference like #1`. Der letzte Satz der neuen Regel verhindert, dass schon ein Verweis den Hinweis aus #528 auslöst.

Der neue Systemtext startet jeden bestehenden Chat nach dem Update einmal neu, wie bei #527 und #528.

## 5. Oberfläche

### 5.1 Chatverlauf

```text
You  Dec 31, 10:42
Passt das zu [Symbol] #1 Datenquellen?
```

- Der Link steht an der Stelle der Markierung und zeigt Statussymbol, Nummer und Titel aus dem geladenen Baum, also den heutigen Stand. **[Owner]** Symbol und Farbe sind dieselben wie im Baum.
- Ein Klick oder Enter öffnet den Knoten im selben Fenster, wie ein Klick im Baum. Eingeklappte Vorfahren werden aufgeklappt, damit die Zeile sichtbar ist.
- Name für Screenreader: Status, Nummer und Titel, z. B. „Concept, #1 Datenquellen“.
- Wurde der Knoten in einem anderen Fenster gelöscht, erscheint wie heute MSG-004.
- **Grenze:** Ramifold meldet Baumänderungen heute nicht an andere Fenster. Dort zeigt der Link den neuen Status erst, wenn der Baum neu geladen wird, genau wie der Baum selbst.
- `MarkdownView` erlaubt `node:`-Adressen nur, wenn der Aufrufer Verweise übergibt, und nur für gelistete IDs. Überall sonst bleiben sie gesperrt.

### 5.2 „Show context“

Zwischen Gliederung und Startkontext erscheint der Bereich „Referenced nodes“ mit dem Text aus 4.1 und dem Hinweis „Sent with the next AI request of this node.“ Er erscheint nur, wenn mit der nächsten Anfrage etwas davon mitgeht. Sonst wäre die Aussage des Panels, es zeige alles Gesendete, falsch. Verweise aus dem ungesendeten Text zeigt es nicht. Während einer laufenden Anfrage gilt wie bei der Gliederung der Stand nach ihrem vollständigen Ende. **[Festlegung]**

## 6. Daten

**Chatdatei**, beide Felder optional:

| Zeile | Neues Feld |
|---|---|
| `planner_message` | `references: [{ nodeId, resultVersionId }]`, `resultVersionId` ist `null` ohne Ergebnis |
| `ai_start` | `references` in derselben Form, nur bei „Send again“ einer Nachricht mit Verweisen. Es ersetzt die Versionen der Frage. Gelöschte Knoten fehlen darin. |

Welche Markierungen im Text gelten, bestimmt immer die Liste der `planner_message`. Alte Zeilen bleiben gültig, und ein `#1` darin bleibt Text.

**`sessions.json`:** optionales Feld `knownReferences`, je Knoten-ID `{ number, fingerprint? }`. `number` ist die zuletzt angegebene Nummer (4.4). Ohne `fingerprint` ist der Inhalt unbekannt. Der Fingerabdruck ist SHA-256 über Status, Ergebnis und mitgeschickte Beschreibung, ohne Nummer und Titel. Verglichen wird also der Inhalt: Wird ein Ergebnis geändert und wieder zurückgeändert, gilt es als bekannt. Fehlt das Feld, ist nichts bekannt.

**Schnittstellen**
- `POST …/chat/messages`: Feld `references` (3.2), neuer Fehlercode `reference_outdated`
- `ChatEntryDto` (Planer): `references`, die Liste der Knoten-IDs
- `GET …/context`: `references`, der Text aus 4.1 oder `null`

## 7. Betroffene Stellen

| Stelle | Änderung |
|---|---|
| `src/shared/` | Markierung schreiben und lesen (eine gemeinsame Stelle), Schemas, Fehlercode |
| `src/server/context/` | Element bauen, Regel aus 4.3 und 4.4 an einer Stelle für alle drei Anfragearten, Markierungen auflösen (auch in `history-renderer.ts`), feste Regeln |
| `src/server/area/file-schemas.ts` | neue optionale Felder |
| `src/server/plan/chat-service.ts` | prüfen, Version speichern, Nachricht zusammensetzen, bekannter Stand, Vorschau |
| `src/server/plan/suggestion-service.ts`, `summary-service.ts` | früher genannte Knoten mitschicken |
| `src/server/plan/chat-projection.ts`, `plan-errors.ts` | Verweise an die Oberfläche, neuer Fehler |
| `ChatComposer.tsx` | erkennen, senden, Banner |
| `ChatMessageView.tsx`, `MarkdownView.tsx`, `plan-view-store.ts` | Link anzeigen, Knoten öffnen und Vorfahren aufklappen |
| `ContextPanel.tsx`, `messages.ts` | neuer Bereich, Texte |
| `tools/fake-claude`, bestehende Tests | neues Element vor Text und Auftrag |

`claude-args.ts` und `tool-policy.ts` bleiben unverändert. Umgesetzt wird nach dem Merge von #528, weil beide `CONTEXT_RULES` ändern.

## 8. Tests

U = Unit, I = Integration mit fake-claude, E = E2E im Browser, R = echte KI (`test/real-ai`, dreimal wie bei #528)

| Akzeptanzkriterium aus #534 | Nachweis |
|---|---|
| Aktuelles Konzept oder Plan samt Status | I: Element in der Nachricht; R: KI nennt eine eindeutige Angabe und „vorläufig“ oder „festgelegt“ |
| Knoten ohne Ergebnis | U: Format; R: KI sagt es und erfindet nichts |
| Gekürzte Beschreibung vollständig | U: 500 und 501 Zeichen |
| Ergebnisse von 2.1 und 2.2 gehen nicht mit | I |
| Link mit heutigem Symbol, Nummer, Titel | E: auch nach Statuswechsel und Umbenennen |
| Klick öffnet den Knoten | E: Maus und Tastatur, eingeklappter Zweig |
| Nummer verschoben | E: Link; I: `previously` in laufender und neuer Sitzung, nach Abbruch und nach Verdichtung; R: KI ordnet richtig zu |
| Neue Sitzung kennt den Stand des letzten Verweises | I: Ergebnis danach geändert, alter Stand geht mit |
| Vorschläge und Zusammenfassung | I: Abzweigung, neue Sitzung, Ersatzlauf |
| „Send again“ holt den aktuellen Stand | I: nach „not sent“ und nach unvollständiger Antwort; danach neue Sitzung mit diesem Stand |
| Unbekannte Nummer bleibt Text | U, E |
| Knoten gelöscht oder verschoben | I: 409, Chatdatei unverändert, keine Anfrage; E: Text bleibt, Banner, neuer Baum |

**Dazu**
- U: jede Zeile der Tabellen in 3.1 und 4.3; Maskierung mit `<`, `"` und `@` in Titel und Ergebnis
- I: Verweis hält die Sitzung (gleiche Sitzungs-ID, Kontextdatei unverändert); Knoten im Startkontext; wörtlich getippte Markierung; gelöschter Knoten bei „Send again“ und nach Neustart; Chatdatei und Sitzungseintrag ohne die neuen Felder
- E: Bereich „Referenced nodes“ erscheint nur, wenn etwas mitgeht; axe für den Link
- R: Ein Verweis allein löst keinen Hinweis nach #528 aus

## 9. Risiken

- **Bis #537 merkt niemand, dass ein verwiesener Stand veraltet ist.** Die KI sieht in der Gliederung nur einen geänderten Status. #537 sollte bald folgen.
- **Lange Ergebnisse** kosten beim Verweis und nach jedem Neustart der Sitzung Tokens. Eine Obergrenze gibt es nicht.
- **Maskierter Code** in Ergebnissen (`&lt;`) kann die KI beim Zitieren stören. Im Test mit echter KI prüfen.
- **Nummer im falschen Moment:** Nach dem Banner aus 3.2 kann `#1` einen anderen Knoten meinen. Nur der Text des Banners weist darauf hin. #536 löst das, weil der Verweis dann schon beim Schreiben am Knoten hängt.

## 10. Dem Umsetzenden überlassen

Namen und Schnitt der Funktionen, Bauweise des Links, genaues Aussehen des Banners im bestehenden Stil, Aufteilung in Schritte.
