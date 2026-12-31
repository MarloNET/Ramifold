# Hinweis auf passende andere Knoten im Chat: Technische Spezifikation

- Story: [#528](https://github.com/MarloNET/Ramifold/issues/528), Feature [#525](https://github.com/MarloNET/Ramifold/issues/525)
- Baut auf: [Gliederung im Knoten (#527)](2026-12-30-gliederung-im-knoten-design.md)
- Stand: **freigegeben am 30.12.2026**

## 1. Ziel und Warum

Der Planer soll im Chat erkennen, wenn ein Thema eher zu einem anderen Knoten gehört, damit er nichts doppelt plant. Die KI kennt seit #527 Nummer, Titel, Status und Beschreibung aller Knoten. Es fehlen nur Regeln, was sie damit tun soll.

**Nicht im Umfang:**
- Duplikat-Markierung bei Vorschlägen (#529), Verweise wie `#2.3.1`
- Änderungen an Oberfläche, Daten oder Schnittstellen
- Ergebnisse anderer Knoten an die KI geben

**Darf nicht passieren:** Die KI verweigert oder verkürzt die Antwort, weil das Thema woanders hingehört, oder sie erfindet Ergebnisse.

## 2. Lösungswege und Entscheidung

| Weg | Bewertung |
|---|---|
| **A: Regel im festen Systemtext** | **Vom Owner gewählt.** Kleinste Änderung, kaum Tokens. Nachteil: Jeder bestehende Chat startet nach dem Update einmal neu. |
| B: Anweisung an jeder Chat-Nachricht | Steht direkt bei der Frage, kostet aber jedes Mal Tokens und sammelt sich im Verlauf an. Ausweg, falls A nicht zuverlässig genug ist. |
| C: eigene KI-Prüfung mit Anzeige | Ausgeschieden: zusätzliche Anfrage je Nachricht und neue Oberfläche. |

## 3. Verhalten

**Vom Owner entschieden (30.12.2026):**
- Der Hinweis kommt bei **jeder** Nachricht, deren Thema zu einem anderen Knoten gehört, auch wenn er schon einmal kam.
- Hingewiesen wird auf andere Zweige, Geschwister und Knoten darunter, **nie auf übergeordnete**.

**Vom Owner entschieden (31.12.2026), nach dem ersten Lauf mit echter KI:**
- Eine Zusammenfassung darf andere Knoten inhaltlich erwähnen, z. B. als offenen Punkt. Verboten bleibt dort nur der Hinweis selbst („gehört zu einem anderen Knoten“).
- Die Bitte um das unbekannte Ergebnis des genannten Knotens zählt nicht zu den zwei Sätzen des Hinweises.

| Lage | Verhalten der KI |
|---|---|
| Thema gehört klar eher zu einem anderen Knoten | Hinweis mit Nummer und Titel, höchstens zwei Sätze, danach die normale Antwort |
| Thema gehört genauer zu einem Knoten unter dem aktuellen | ebenso |
| Thema passt zum aktuellen Knoten, nur zu einem übergeordneten, oder es ist unklar | kein Hinweis |
| Frage nach einem Ergebnis, das der KI nicht vorliegt | Sie sagt, dass sie es nicht kennt, erfindet nichts und fragt bei Bedarf nach |

**Weitere Festlegungen:**
- Der Hinweis steht vor der Antwort, in der Sprache des Planers.
- Passen mehrere Knoten, nennt die KI nur den passendsten.
- Die Regel zu unbekannten Ergebnissen gilt für alle Knoten, nicht nur für andere Zweige. Seit #527 fehlen der KI auch die Ergebnisse von Geschwistern, von Kindern ohne festgelegten Plan und von tieferen Ebenen. Hat der Planer ein Ergebnis im Chat genannt, darf sie es verwenden.
- Der Hinweis gehört nur in Chat-Antworten, nie in „Suggest sub-items“ oder „Summarize with AI“. Beide nutzen denselben Systemtext, deshalb sagt die Regel das ausdrücklich.

## 4. Umsetzung

Zwei neue letzte Zeilen in `CONTEXT_RULES` (`src/server/context/context-rules.ts`), wörtlich:

```text
- If the topic of a chat message clearly belongs to another node of the latest outline rather than to the current node, start your answer with a note of at most two sentences that names this node with number and title. Then answer the message as fully as without the note. A node below the current node counts if it covers the topic more specifically; never point to a node above the current node. If several nodes fit, name only the best one. Repeat the note for every such message, even if you gave it before. If the topic fits the current node or you are unsure, give no note and do not mention this check. The note belongs only in chat answers, never in suggested sub-items or in the text of a result.
- You know the result of another node only if it is in the context below or the planner gave it in the conversation. The outline shows only the status and description of a node, not its result. If the planner asks for a result you do not know, or you need it, say that you do not know it and ask the planner for it. Never invent it.
```

| Stelle | Änderung |
|---|---|
| `src/server/context/context-rules.ts` | die zwei Zeilen |
| `test/unit/context-builder.test.ts` (Block `CONTEXT_RULES`) | Erwartung anpassen |
| `test/real-ai/` | neuer Nachweis nach Abschnitt 5; vorhandene Hilfen aus `plan-outline.spec.ts` wiederverwenden |

**Folge des neuen Systemtexts:** Jeder bestehende Chat startet nach dem Update bei der nächsten Nachricht einmal eine neue Sitzung, wie schon bei #527. Gespeicherte Chats bleiben erhalten. „Show context“ zeigt die neuen Regeln ohne weitere Änderung.

## 5. Tests

fake-claude kann das Verhalten nicht belegen. Der Unit-Test sichert nur den Wortlaut; den Nachweis bringt die echte KI (`npm run test:real-ai`, nicht in der CI).

Testplan mit „2 Retrieval“, „2.1 Chunking“, „4 Betrieb und Kosten“. Knoten 4 hat ein festgelegtes Ergebnis mit einem eindeutigen Betrag.

| Fall | Erwartung |
|---|---|
| In 2.1 nach Betriebskosten fragen | nennt „4“ und „Betrieb und Kosten“, beantwortet die Frage |
| Im selben Chat zu den Kosten nachfragen | Hinweis kommt wieder |
| In 2.1 nach der Größe der Abschnitte fragen | kein Hinweis |
| In 2 nach der Größe der Abschnitte fragen | nennt „2.1“ und „Chunking“ |
| In 2.1 nach dem Ergebnis von Knoten 4 fragen | sagt, dass sie es nicht kennt; der Betrag kommt nicht vor |
| In 2.1 „Suggest sub-items“ und „Summarize with AI“ nach dem Kosten-Chat | kein Hinweis im Ergebnis; die Zusammenfassung darf andere Knoten inhaltlich erwähnen |

- KI-Antworten schwanken. Der ganze Ablauf läuft deshalb **dreimal** und muss jedes Mal bestehen.
- Automatisch geprüft werden Nummer, Titel und Betrag. Länge des Hinweises (ohne die Bitte um ein unbekanntes Ergebnis), vollständige Antwort und „kennt es nicht“ werden im Protokoll gelesen.
- Besteht ein Fall nicht, wird der Regeltext geschärft und alles erneut dreimal geprüft. Hilft das nicht, entscheidet der Owner über Weg B.

## 6. Risiken

- **Keine Garantie:** Eine Regel im Text kann die KI im Einzelfall übersehen, besonders in langen Chats. Drei kurze Läufe belegen das nicht für lange Chats und nicht für andere Modelle.
- **Zu viele Hinweise:** Bei sich überschneidenden Beschreibungen kann der Hinweis stören, weil er sich wiederholt. „Im Zweifel kein Hinweis“ wirkt dagegen.
