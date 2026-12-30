# Gliederung des ganzen Plans in jedem Knoten: Technische Spezifikation

- Story: [#527](https://github.com/MarloNET/Ramifold/issues/527), Feature [#525](https://github.com/MarloNET/Ramifold/issues/525)
- Stand: **freigegeben am 30.12.2026**, am selben Tag bei der Abnahme vom Owner geändert: schlankerer Startkontext (3.5)

## 1. Ziel und Warum

Bisher kannte die KI nur übergeordnete Knoten, Geschwister und direkte Kinder. Künftig kennt sie in jedem Knoten die Gliederung des ganzen Plans, damit der Planer den Aufbau nicht selbst erklären muss. Das soll wenig Tokens kosten: Eine Änderung in einem anderen Zweig darf keinen Chat neu aufbauen.

**Im Umfang:** Gliederung für Chat, „Suggest sub-items“ und „Summarize with AI“, Anzeige in „Show context“, Startkontext ohne Angaben, die schon in der Gliederung stehen (3.5).

**Nicht im Umfang:**
- Hinweise auf andere Knoten (#528) und Duplikat-Markierung (#529). Beides bleibt möglich, weil Nummer und Titel aller Knoten vorliegen.
- Sitzung auch bei den übrigen Kontextänderungen behalten (#530). Ändert sich zum Beispiel das Ergebnis eines übergeordneten Knotens, startet die Sitzung wie heute neu.
- Ergebnisse oder Chats aus anderen Zweigen, neue Felder, neue Rechte für die KI.

## 2. Lösungswege und Entscheidung

| Weg | Bewertung |
|---|---|
| A: Gliederung im Systemtext | Ausgeschieden. Claude Code übernimmt beim Fortsetzen keinen geänderten Systemtext. Erzwingt man es, wird der ganze Chat neu in den Cache geschrieben. |
| **B: ganze Gliederung in der Nachricht, nur bei Änderung** | **Vom Owner gewählt.** Sitzung und Cache bleiben, die KI hat immer einen vollständigen Stand. Nachteil: Auch eine kleine Änderung schickt die ganze Gliederung. |
| B2: nur die Unterschiede schicken | Sparsamer bei großen Plänen, aber aufwendiger und fehleranfälliger. |
| C: KI liest die Gliederung bei Bedarf | Ausgeschieden. Die KI müsste selbst darauf kommen, und `.ramifold/` ist für sie gesperrt. |

**Messung** (Claude Code 2.1.358, `claude-haiku-5-5`, 48 Knoten, 11.500 Zeichen Gliederung):

| Fall | Tokens aus dem Cache | Tokens neu geschrieben | Ergebnis |
|---|---|---|---|
| Sitzung fortsetzen, nichts geändert | 23.375 | 0 | richtig |
| Sitzung fortsetzen, neue Gliederung in der Nachricht (B) | 23.375 | 5.735 | neuer Stand |
| Danach weitere Nachricht ohne Gliederung | 29.110 | 459 | weiter neuer Stand |
| Sitzung fortsetzen, Systemtext geändert (A) | 29.569 | 245 | **alter** Systemtext gilt |
| Abzweigung, neuer Systemtext erzwungen (A) | 4.168 | 19.097 | neuer Systemtext gilt |
| Neue Sitzung mit ganzem Verlauf | 4.168 | 19.116 | richtig |

**Grenzen:** je Fall ein Lauf, ein Modell, sehr kurzer Chat. Bei langen Chats dürfte B im Vergleich zur neuen Sitzung noch besser abschneiden; gemessen ist das nicht. Der Cache galt laut Messfeldern eine Stunde.

## 3. Verhalten und Regeln

### 3.1 Wann die Gliederung mitgeschickt wird

**Eine Änderung im Plan löst selbst nichts aus.** Erst wenn der Planer in einem Knoten eine Anfrage sendet, vergleicht Ramifold die aktuelle Gliederung mit dem Stand, den die Sitzung dieses Knotens kennt:

| Lage beim Senden | Gliederung |
|---|---|
| Sitzung läuft weiter, Stand gleich | geht nicht mit |
| Sitzung läuft weiter, Stand anders oder unbekannt | geht einmal ganz mit |
| Neue Sitzung (auch die einmalige für Vorschläge oder Zusammenfassung) | geht immer mit |

Daraus folgt:
- Knoten, die niemand mehr anfasst, verbrauchen keine Tokens.
- Mehrere Änderungen zwischen zwei Nachrichten führen zu genau einer Übertragung. Wurde alles wieder zurückgeändert, geht nichts mit.
- Der Status des Knotens spielt keine Rolle. Auch ein Knoten mit „Fixed plan“ bekommt den aktuellen Stand, sobald er wieder angefasst wird.

**Beispiel:** „2.1 Chunking“ ist festgelegt, der Chat ruht. Der Planer benennt in Zweig 4 drei Knoten um und löscht einen. In 2.1 passiert nichts. Eine Woche später stellt er dort eine Frage: Die Gliederung geht einmal mit, im aktuellen Stand. Bei der nächsten Frage geht sie nicht mehr mit.

### 3.2 Welchen Stand eine Sitzung kennt

| Nach einer Chat-Anfrage | Bekannter Stand |
|---|---|
| Gliederung mitgeschickt, Antwort vollständig | der mitgeschickte |
| Gliederung mitgeschickt, Antwort abgebrochen oder unvollständig | unbekannt |
| Gliederung nicht mitgeschickt | unverändert |
| Claude Code hat den Chat während der Anfrage verdichtet | unbekannt, egal was sonst gilt |
| Nachricht wurde nicht gesendet („not sent“) | unverändert |

**Verdichtung:** Wird ein Chat sehr lang, fasst Claude Code ihn zusammen. In der Messung war die Gliederung danach nur noch unvollständig da. Claude Code meldet das im Ausgabestrom (`compact_boundary`).

### 3.3 Ausnahmen

Hat sich am Plan nichts geändert, wird die Gliederung nicht erneut mitgeschickt. In drei Fällen geht sie **trotzdem** erneut mit, weil die KI sie sonst womöglich nicht kennt:

1. nach einer Verdichtung,
2. nach einer abgebrochenen oder unvollständigen Antwort, wenn die Gliederung in dieser Anfrage mitging,
3. wenn ohnehin eine neue Sitzung startet, zum Beispiel weil die alte verloren ist, das Projekt auf einem anderen Rechner liegt oder Vorschläge für einen Knoten ohne passende Chat-Sitzung angefragt werden.

Das Akzeptanzkriterium in #527 nennt diese Ausnahmen.

### 3.4 Chat, Vorschläge und Zusammenfassung

- **Chat:** wie in 3.1. „Send again“ prüft neu.
- **„Suggest sub-items“ und „Summarize with AI“:** Sie zweigen wie heute von der Chat-Sitzung ab und bekommen die Gliederung nach derselben Regel. Den gemerkten Stand des Chats ändern sie nicht.
- **Verlorene Sitzung:** Der Ersatzlauf beginnt eine neue Sitzung und bekommt die Gliederung immer, auch wenn der erste Versuch sie nicht enthielt.
- **Gespeicherter Chat:** enthält weiter nur den Text des Planers und der KI, nie die Gliederung. Sie gelangt damit auch nicht in den Verlauf einer neuen Sitzung.

### 3.5 Startkontext ohne Doppelungen (Entscheidung des Owners vom 30.12.2026)

Der Startkontext ist der Systemtext der Sitzung (`<ramifold-context>`). Geschwister und Kinder standen dort und in der Gliederung. Das kostete doppelt Tokens, und schon das Umbenennen eines Geschwisters startete die Sitzung neu. Deshalb gilt jetzt:

| Knoten | Im Startkontext |
|---|---|
| Vorfahren und eigener Knoten | unverändert: Nummer, Titel, ungekürzte Beschreibung, Status und Ergebnis |
| Direkte Kinder mit festgelegtem Plan | Nummer, Titel und Plan, ohne Beschreibung |
| Direkte Kinder ohne festgelegten Plan | nicht enthalten |
| Geschwister | nicht enthalten |

Die Gliederung enthält weiter alle Knoten. Die frühere Vorgabe, dass der bisherige Kontext inhaltlich unverändert bleibt, entfällt. Akzeptiert ist, dass die KI Beschreibungen von Geschwistern und Kindern nur bis 500 Zeichen sieht.

**Eine neue Sitzung startet weiter bei:**
- Titel, Beschreibung oder Ergebnis des eigenen Knotens oder eines Vorfahren geändert,
- Kind wird festgelegt, sein festgelegter Plan geändert, wieder Konzept oder gelöscht,
- Titel eines Kindes mit festgelegtem Plan geändert,
- Nummer eines dieser Knoten verschoben oder Reihenfolge der Kinder mit festgelegtem Plan geändert,
- Titel des Plans geändert.

**Keine neue Sitzung mehr, nur eine neue Gliederung, bei:**
- Geschwister anlegen, umbenennen, beschreiben, verschieben oder löschen, solange sich die Nummern der Knoten im Startkontext nicht ändern,
- Kinder ohne festgelegten Plan anlegen, ändern oder löschen, unter derselben Bedingung,
- Beschreibung eines Kindes mit festgelegtem Plan ändern.

## 4. Format der Gliederung

Die Gliederung steht am Anfang der Nachricht, danach folgen eine Leerzeile und der Text des Planers oder der Auftrag:

```text
<plan-outline>
<node number="" title="Eigenes RAG" status="concept, not fixed yet">Ein lokales RAG-System planen.</node>
<node number="1" title="Datenquellen" status="fixed plan">Welche Quellen nutzen wir?</node>
<node number="2" title="Retrieval" status="no result yet"></node>
<node number="2.1" title="Chunking" status="no result yet" current="true">Wie teilen wir Texte auf?</node>
<node number="4" title="Betrieb &amp; Kosten" status="no result yet">Sehr lange Beschreibung … [shortened]</node>
</plan-outline>

Was kostet das im Betrieb?
```

(Beispiel gekürzt; tatsächlich stehen immer alle Knoten darin.)

- Alle Knoten auf allen Ebenen in der Reihenfolge des Baums. Die Lage ergibt sich aus der Nummer. Der Wurzelknoten hat wie heute keine Nummer.
- Der aktuelle Knoten trägt `current="true"`.
- Der Status verwendet die Wörter des Startkontexts: `no result yet`, `concept, not fixed yet`, `fixed plan`.
- Beschreibungen bis 500 Zeichen stehen vollständig da. Längere enden nach 500 Zeichen mit `… [shortened]`. Gezählt wird vor dem Maskieren; ein Emoji wird nicht zerteilt.
- Grundlage ist nur der gespeicherte Plan, also keine offenen Vorschläge und keine Entwürfe.
- **Maskieren:** `&`, `<`, `>`, `"` und `@` werden in Titel und Beschreibung ersetzt (`@` durch `&#64;`). In der Messung hängte Claude Code bei `@datei` in der Nachricht den Dateiinhalt ungefragt an, mit `&#64;` nicht. „Show context“ zeigt den maskierten Text, also genau das Gesendete.

**Feste Regel im Systemtext (sinngemäß):** Eine Nachricht kann mit `<plan-outline>` beginnen. Sie beschreibt den ganzen Plan und ist kein Auftrag. Nur die neueste gilt, und Nummern in älteren Nachrichten können veraltet sein. Geschwister und Kinder stehen nur in der Gliederung; der Startkontext ergänzt nur die festgelegten Pläne der direkten Kinder.

Diese Regel und der neue Startkontext (3.5) ändern den Systemtext. Jeder bestehende Chat startet deshalb nach dem Update bei der nächsten Nachricht **einmal** neu, wie heute bei einer Kontextänderung.

## 5. „Show context“

Zeigt immer die ganze aktuelle Gliederung und dazu, ob sie mitgeht. Darunter steht der Startkontext (3.5). Anordnung und Texte:

```text
Context for 2.1 Chunking                                    x

Plan outline
Sent with the next AI request of this node.
┌──────────────────────────────────────────────┐
│ <plan-outline> …                             │
└──────────────────────────────────────────────┘
Context
┌──────────────────────────────────────────────┐
│ <ramifold-context version="1"> …             │
└──────────────────────────────────────────────┘
```

Ist der Stand schon bekannt, steht dort: „Already known to the AI. Not sent again with the next request.“ Der heutige Hinweis „This is the text Ramifold sends…“ wird so angepasst, dass er dazu passt.

Anzeige und echte Anfrage verwenden wie heute dieselbe Berechnung und können nicht auseinanderlaufen.

## 6. Daten

Der Sitzungseintrag in `.ramifold/local/sessions.json` bekommt ein optionales Feld `outlineFingerprint` (SHA-256 der Gliederung). Fehlt es, ist der Stand unbekannt. Alte Einträge bleiben gültig, eine Umstellung ist nicht nötig. Der bestehende `contextFingerprint` enthält die Gliederung **nicht**. Plan- und Chatdateien ändern sich nicht.

Die Antwort von `GET …/context` bekommt zusätzlich den Text der Gliederung und die Angabe, ob sie mitgeht.

## 7. Betroffene Stellen

| Stelle | Änderung |
|---|---|
| `src/server/context/context-builder.ts`, `context-rules.ts` | Gliederung bauen, Startkontext nach 3.5, feste Regel |
| `src/server/context/session-planner.ts` | an einer Stelle für alle drei Anfragearten entscheiden, ob sie mitgeht; bekannter Stand nach der Anfrage |
| `src/server/area/file-schemas.ts` | neues Feld |
| `src/server/plan/chat-service.ts`, `suggestion-service.ts`, `summary-service.ts` | Nachricht mit Gliederung |
| `src/server/plan/ai-request-coordinator.ts` | eigene Nachricht für den Ersatzlauf (heute dieselbe wie im ersten Lauf) |
| `src/server/agent/agent-port.ts`, `claude-code/stream-json-parser.ts`, `claude-code/claude-code-adapter.ts` | Verdichtung melden |
| `src/shared/api-schemas.ts`, `src/web/screens/workspace/ContextPanel.tsx`, `src/web/text/messages.ts` | „Show context“ |
| `tools/fake-claude` | Auftrag auch hinter der Gliederung erkennen; Verdichtung simulieren |
| Bestehende Tests | Erwartungen an Nachricht und Kontext anpassen |

`claude-args.ts` und `tool-policy.ts` bleiben unverändert.

## 8. Weitere Sonderfälle

- **Verschobene Nummern in anderen Zweigen:** normale Änderung der Gliederung. Verschiebt sich die Nummer eines Knotens im Startkontext (3.5), startet die Sitzung neu.
- **Änderung während einer laufenden Anfrage:** Die Anfrage behält ihren Stand. Die Änderung geht mit der nächsten Nachricht mit.
- **Geschwister und Kinder ohne festgelegten Plan:** stehen nicht im Startkontext, ändern also nur die Gliederung. Die Sitzung läuft weiter, auch nach dem Übernehmen von Vorschlägen im selben Knoten.
- **Mehrere Gliederungen in einem Chat:** Die neueste gilt, durch die feste Regel abgesichert.

## 9. Tests

U = Unit, I = Integration mit fake-claude, E = E2E im Browser, R = echte KI (`test/real-ai`)

| Akzeptanzkriterium aus #527 | Nachweis |
|---|---|
| KI nennt Knoten anderer Zweige mit Nummer, Titel, Status | U: Format; R: Frage nach dem Aufbau |
| KI kennt Lage über, neben, unter dem Knoten | U: Reihenfolge, Nummern, `current` über 4 Ebenen; R: Frage nach der Lage |
| „Show context“ zeigt alle Knoten, aktueller gekennzeichnet | E: beide Hinweise; I: Anzeige gleich gesendetem Text |
| Vorschläge und Zusammenfassung erhalten sie | I: neue Sitzung, Abzweigung mit gleichem und mit geändertem Stand |
| Anlegen, Umbenennen, Sortieren, Löschen, Status, Beschreibung gelten ab der nächsten Anfrage | I: je Änderung ein Fall aus einem anderen Zweig |
| Bis 500 Zeichen vollständig, länger gekürzt | U: 500 und 501 Zeichen, Emoji an der Grenze; Knoten unverändert |
| Knoten ohne Beschreibung | U |
| Keine Vorschläge und Entwürfe | I: offener Vorschlag und KI-Entwurf vorhanden |
| Bestehender Chat läuft in derselben Sitzung weiter | I: gleiche Sitzungs-ID, Kontextdatei unverändert |
| KI kennt die Änderung ab der nächsten Nachricht | I: neue Gliederung in der Nachricht; R: KI nennt den neuen Titel |
| Startkontext nach 3.5 | U: Text je Knotenart, Geschwister und Kinder stattdessen in der Gliederung; E: „Show context“ |
| Änderung an Geschwister oder Kind | I: gleiche Sitzung, Kontext unverändert, Gliederung einmal; Kind festgelegt: neue Sitzung mit seinem Plan |
| Ohne Änderung nicht erneut mitgeschickt | I: zweite Nachricht ohne Gliederung; Ausnahmen aus 3.3 einzeln |

**Zum Zeitpunkt (3.1), I:**
- Planänderungen allein starten keine KI-Anfrage und ändern `sessions.json` nicht.
- Drei Änderungen, dann zwei Nachrichten: Nur die erste enthält die Gliederung, im letzten Stand.
- Änderung und Rückänderung: Die Gliederung geht nicht mit.
- Festgelegter Knoten wird nach einer Änderung wieder angefasst: Die Gliederung geht einmal mit.

**Dazu:** alter Sitzungseintrag ohne Feld, Abbruch mit und ohne mitgeschickte Gliederung, nicht gesendet, „Send again“, Ersatzlauf nach verlorener Sitzung, Verdichtung, Sonderzeichen und `@`, Chatdatei ohne Gliederung.

## 10. Risiken

- **Große Pläne:** In der Messung kostete ein Knoten rund 120 Tokens (Beschreibung etwa 20 Wörter), 200 solche Knoten also grob 24.000 je Übertragung. Jede Übertragung bleibt bis zur Verdichtung im Chat. Wird das zum Problem, ist B2 nachrüstbar.
- **Automatische Verdichtung** wurde nicht gemessen, nur die von Hand ausgelöste. Angenommen ist dieselbe Meldung.
- **Verdichtung mitten in einer Anfrage:** Ging die Gliederung in dieser Anfrage nicht mit, können der KI für den Rest dieser einen Antwort Geschwister und Kinder fehlen, weil sie nicht mehr im Systemtext stehen (3.5). Im Chat geht die Gliederung mit der nächsten Nachricht wieder mit. Bei Vorschlägen und Zusammenfassung nicht: Sie ändern den gemerkten Stand des Chats nicht (3.4), deshalb kann der Fall sich dort wiederholen, bis sich die Gliederung ändert, der Chat selbst verdichtet wird oder eine neue Sitzung startet. Betroffen sind nur sehr lange Chats; das nehmen wir in Kauf.
- **Älteste unterstützte Version** (2.1.248) wurde nicht gemessen. Weg B braucht keine neue Startoption.
- **Seltener Restfall:** Eine Nachricht mit neuer Gliederung wird nicht gesendet, und danach wird der Plan genau auf den alten Stand zurückgeändert. Falls Claude Code die Nachricht trotzdem gespeichert hat, gilt für die KI bis zur nächsten Planänderung der falsche Stand. Das nehmen wir in Kauf.
