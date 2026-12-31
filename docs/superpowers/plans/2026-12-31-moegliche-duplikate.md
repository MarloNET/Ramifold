# Mögliche Duplikate bei Vorschlägen: Implementierungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** freigegeben am 31.12.2026, Umsetzung in einer Sitzung (superpowers:executing-plans)

**Goal:** Vorschläge, die einem vorhandenen Knoten ähneln, sind mit dessen Nummer und Titel markiert und beim Öffnen nicht ausgewählt.

**Architecture:** Die KI nennt je Vorschlag in `similarTo` die Nummer des ähnlichen Knotens. `SuggestionService` löst sie mit den beim Start der Anfrage gemerkten Nummern in eine Knoten-ID auf, `SuggestionStore` hält die ID im Speicher. Bei jeder Antwort bildet der Server daraus `similarNode` mit aktueller Nummer und aktuellem Titel; der Dialog zeigt die Markierung und leitet die Vorauswahl davon ab.

**Tech Stack:** TypeScript, Fastify, React (react-aria-components), zod, vitest, Playwright, `tools/fake-claude`.

**Spec:** [`docs/superpowers/specs/2026-12-31-moegliche-duplikate-design.md`](../specs/2026-12-31-moegliche-duplikate-design.md) (freigegeben), Story [#529](https://github.com/MarloNET/Ramifold/issues/529)

## Global Constraints

- Branch `issue-529-possible-duplicates`.
- Code, Kommentare, Testnamen und Oberflächentexte auf Englisch, wie im Bestand. Keine neuen Pakete.
- `CONTEXT_RULES` bleibt unverändert, damit bestehende Chats nicht neu starten.
- `acceptSuggestionsRequestSchema` sowie Plan-, Chat- und Sitzungsdateien bleiben unverändert.
- Eine fehlende oder falsche Angabe in `similarTo` macht einen Vorschlag nie unbrauchbar.
- `docs/product`, `docs/architecture` und `docs/ux` werden nicht nachgezogen.
- Commits enden mit der Zeile `Co-Authored-By: …` des ausführenden Modells.

## Review Focus

Fälle, die die Spezifikation nicht ausdrücklich nennt. Der Test steht in der genannten Aufgabe.

1. Die KI schreibt `"#4"` oder `"4 Betrieb und Kosten"` statt `"4"`: Der Knoten wird trotzdem erkannt (Aufgabe 1).
2. Ab zehn Geschwistern: `"2.10"` trifft Knoten 2.10, nicht 2.1 (Aufgabe 1).
3. Der Planer hakt einen markierten Vorschlag an und verwirft danach einen anderen: Sein Häkchen bleibt (Aufgabe 2).
4. Alle Vorschläge sind markiert: Nichts ist ausgewählt, „Add selected (0)“ ist deaktiviert, „Select all“ wählt alle (Aufgabe 2).
5. Der Titel des ähnlichen Knotens ist sehr lang oder enthält HTML: Er bricht um und erscheint wörtlich (Aufgabe 2).

## Abweichungen von der Spezifikation (nur Testaufbau)

- Kein neues Szenario in `tools/fake-claude/scenarios.mjs`: Die Tests geben die Antwort wie bisher über eine Szenariodatei vor (`useSuggestions`).
- Umbenennen, Verschieben, Löschen und Planänderung während der Anfrage prüft ein Unit-Test am echten `SuggestionService` statt eines Integrationstests.

---

### Task 1: Ähnlichen Knoten vom Auftrag bis zur Schnittstelle

**Files:**
- Modify: `src/server/context/context-rules.ts` (`suggestSubItemsTask`), `src/server/plan/suggestion-parser.ts`, `src/server/plan/suggestion-store.ts`, `src/server/plan/suggestion-service.ts`, `src/server/plan/plan-service.ts:217`, `src/shared/api-schemas.ts:233`
- Test: `test/unit/suggestion-parser.test.ts`, `test/unit/suggestion-store.test.ts`, `test/unit/suggestion-service.test.ts`, `test/integration/suggestions.test.ts`; Form anpassen in `test/unit/fake-claude.test.ts` (`SUGGEST_TASK`), `test/unit/plan-view-store.test.ts`, `test/unit/workspace-reload-suggestions.test.tsx`

**Interfaces (Produces):**
- `ParsedSuggestion = { title: string; objective: string; similarTo: string | null }`, `similarTo` ist nur die Nummer
- `OpenSuggestion = { suggestionId: string; title: string; objective: string; similarNodeId: string | null }`, exportiert aus `suggestion-store.ts`; `list` liefert `OpenSuggestion[]`, `replace` nimmt `{ title: string; objective: string; similarNodeId?: string | null }[]` (fehlt → `null`)
- `suggestionSchema`: zusätzlich `similarNode: z.object({ number: z.string(), title: z.string() }).nullable()`
- `SuggestionService.openSuggestions(plan: LoadedPlan, nodeId: string): SuggestionDto[] | null` statt `(planId, nodeId)`

- [ ] **Step 1: Fehlschlagende Parser-Tests** (vorhandene Erwartungen in der Datei um `similarTo: null` ergänzen)

```ts
it.each<[string, unknown, string | null]>([
  ["a number", "4", "4"],
  ["ten or more siblings", "2.10", "2.10"],
  ["with #", "#4", "4"],
  ["with the title", " 4 Betrieb und Kosten", "4"],
  ["empty", "", null],
  ["missing", undefined, null],
  ["a JSON number", 2.1, null],
  ["null", null, null],
  ["a title only", "Betrieb und Kosten", null],
])("similarTo: %s", (_name, similarTo, expected) => {
  expect(parseSuggestions(JSON.stringify({ suggestions: [{ title: "A", similarTo }] }))).toEqual([{ title: "A", objective: "", similarTo: expected }]);
});
```

- [ ] **Step 2: Fehlschlagende Service-Tests** in `suggestion-service.test.ts`, mit `setup()`; `plan.nodes` ist dort veränderbar. Knoten `COSTS` („Betrieb und Kosten“, Position `a1`, Kind von `ROOT`, also Nummer 2) vor der Anfrage ergänzen

```ts
const SIMILAR = JSON.stringify({ suggestions: [
  { title: "Laufende Ausgaben", objective: "", similarTo: "2" },
  { title: "Neu", objective: "", similarTo: "" },
  { title: "Unbekannt", objective: "", similarTo: "9.9" },
] });
const similarNodes = (t: ReturnType<typeof setup>) => t.service.openSuggestions(t.plan, NODE)!.map((suggestion) => suggestion.similarNode);

it("#529: a similar node is named with number and title; an empty or unknown number gives no mark")
  // → [{ number: "2", title: "Betrieb und Kosten" }, null, null]
it("#529: the number counts as of the start of the request")
  // nach request() einen Knoten mit Position "a0V" vor COSTS einfügen, dann endRun(SIMILAR) → [{ number: "3", title: "Betrieb und Kosten" }, null, null]
it("#529: after the end the mark follows renaming and moving, and goes when the node is deleted")
  // umbenannt in "Betrieb" und Position "Zz" → { number: "1", title: "Betrieb" }; aus plan.nodes entfernt → null
```

Den Auftragstext im Test AC-REQ-037-01 durch den Wortlaut aus Abschnitt 5 der Spezifikation ersetzen, ebenso `SUGGEST_TASK` in `fake-claude.test.ts`.

- [ ] **Step 3: Fehlschlagender Integrationstest** in `suggestions.test.ts`: `useSuggestions` um das optionale Feld `similarTo` erweitern, drei Vorschläge A (`similarTo: "1"`), B (`"1"`), C (ohne)

```ts
it("#529: the open rest keeps its mark after accept and discard; the new node has nothing of it", async () => {
  // Knotendetail: A und B haben similarNode { number: "1", title: "Datenquellen und Ingestion" }, C null
  // C übernehmen → remaining gleich [A, B] mit similarNode; A verwerfen → remaining gleich [B] mit similarNode
  // B übernehmen → Object.keys(neue Knotendatei) gleich Object.keys(Knotendatei von C); der Text der Datei enthält weder "similar" noch "Datenquellen"
});
```

- [ ] **Step 4: Tests laufen lassen**

Run: `npx vitest run --project unit test/unit/suggestion-parser.test.ts test/unit/suggestion-service.test.ts && npx vitest run --project integration test/integration/suggestions.test.ts`
Expected: FAIL, `similarTo` und `similarNode` fehlen

- [ ] **Step 5: Umsetzen**
  - `suggestSubItemsTask`: Wortlaut aus Abschnitt 5 der Spezifikation.
  - Parser: nur bei `typeof similarTo === "string"`, Nummer mit `/^\s*#?(\d+(?:\.\d+)*)(?=\s|$)/`.
  - `SuggestRun` bekommt `nodeIds: ReadonlyMap<string, string>` (Nummer → ID), anfangs leer. `prepare` füllt sie aus demselben `nodes`, aus dem `buildOutline` entsteht, ohne den Wurzelknoten. `finish` löst `similarTo` damit auf.
  - Eine private Methode bildet `SuggestionDto[]` aus Plan und `OpenSuggestion[]` über `buildTree(plan)`. `openSuggestions`, `accept` und `discard` nutzen sie. Nach `accept` zählt der Plan nach dem Schreiben.
  - `plan-service.ts`: `openSuggestions(plan, nodeId)`.
  - Kommentare zu Lebensdauer und Inhalt des Stores und des Parsers ergänzen.

- [ ] **Step 6: Alles prüfen**

Run: `npm run typecheck && npm run lint && npm run test:unit && npm run test:integration`
Expected: PASS. Bestehende Erwartungen, die `remaining` mit Einträgen aus dem Store vergleichen, auf `similarNode: null` umstellen.

- [ ] **Step 7: Commit** `Let the AI name a similar node for each suggestion (#529)`

---

### Task 2: Markierung und Vorauswahl im Dialog

**Files:**
- Modify: `src/web/screens/workspace/SuggestionsPanel.tsx`, `src/web/text/messages.ts` (nach `UI-005.selectSuggestion`), `src/web/styles/base.css` (nach `.suggestion-card .field`), `test/helpers/ui-language.ts` (`MESSAGE_SAMPLES`)
- Create: `test/e2e/possible-duplicates.spec.ts`

**Interfaces:**
- Consumes: `SuggestionDto.similarNode` aus Aufgabe 1
- Produces: `messages["UI-005.possibleDuplicate"](number: string, title: string)` → `Possible duplicate of ${number} ${title}`

- [ ] **Step 1: Fehlschlagende E2E-Tests.** Aufbau (`useSuggestions`, `seed`, `openSuggestions`, `card`, `recordAccepts`, `expectNoAxeViolations`) nach dem Muster von `accept-all-suggestions.spec.ts`. Plan: 1 „Datenquellen“, 2 „Retrieval“, 3 „Betrieb und Kosten“. Vorschläge in 2: A „Abfrage umformulieren“, B „Laufende Ausgaben und Hosting“ (`similarTo: "3"`), C „Caching“ (`similarTo: ""`)

```ts
const mark = (page: Page, n: number) => card(page, n).getByText(/^Possible duplicate of /);

test("#529: a similar suggestion names the node and is not selected on opening, all others are")
  // mark(2) hat den Text "Possible duplicate of 3 Betrieb und Kosten"; mark(1), mark(3) toHaveCount(0)
  // Häkchen 1 und 3 gesetzt, 2 nicht; "2 of 3 selected"; "Add selected (2)"
  // Häkchen 2: toHaveAccessibleDescription("Possible duplicate of 3 Betrieb und Kosten"); expectNoAxeViolations
test("#529: closing and opening again starts with the same selection")
  // 2 anhaken, 1 abhaken, "Close", "Show suggestions (3)" → 1 und 3 gesetzt, 2 nicht
test("#529: a marked suggestion can be selected, changed and added; the new node has nothing of the mark")
  // Titel von 2 auf "Hosting" ändern → Markierung bleibt; anhaken, 1 verwerfen → Häkchen des Vorschlags bleibt gesetzt; "Add selected (2)"
  // recordAccepts: jeder Eintrag hat genau die Schlüssel suggestionId, title, objective
  // Baum enthält 2.1 "Hosting"; nach dem Öffnen steht nirgends "Possible duplicate"
test("#529: all suggestions marked: nothing is selected, Select all selects them")
  // zwei Vorschläge mit similarTo "3" → "0 of 2 selected", "Add selected (0)" aria-disabled="true"; "Select all" → "2 of 2 selected"
test("#529: a long title with HTML stands literally and wraps")
  // Titel von Knoten 3: `<b>Kosten</b> ` + "x".repeat(180) → Text wörtlich sichtbar; dialog.scrollWidth <= dialog.clientWidth
```

- [ ] **Step 2: Fehlschlag prüfen**

Run: `npm run build && npx playwright test test/e2e/possible-duplicates.spec.ts`
Expected: FAIL, keine Markierung, alle Vorschläge ausgewählt

- [ ] **Step 3: Umsetzen**
  - Auswahl: `unselected` durch `choices: ReadonlyMap<string, boolean>` ersetzen (nur eigene Häkchen). Ausgewählt ist `choices.get(suggestionId) ?? similarNode === null`. Beim Schließen verschwindet der Zustand mit der Komponente, wie heute.
  - Markierung: `<p className="suggestion-card__duplicate" id=…>` mit `<Icon name="warning" size="compact" />` und dem Text, zwischen Titel- und Objective-Feld. ID über `useId`, `SelectionCheckbox` bekommt dafür `describedBy?: string` → `aria-describedby`.
  - Stil: Farbe `var(--warning-text)`, `overflow-wrap: anywhere`, Abstand unten wie `.suggestion-card .field` (10px).
  - `MESSAGE_SAMPLES`: `"UI-005.possibleDuplicate": [[SLOT, SLOT]]`, sonst scheitert `typecheck`.
  - Kopfkommentar der Datei: „every opening starts with all cards selected“ anpassen.

- [ ] **Step 4: Prüfen**

Run: `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run test:e2e`
Expected: PASS, auch die bestehenden Tests zu UI-005

- [ ] **Step 5: Commit** `Mark possible duplicates in the suggestions dialog (#529)`

---

### Task 3: Nachweis mit echter KI

**Files:**
- Create: `test/real-ai/possible-duplicates.spec.ts`

**Interfaces:**
- Consumes: `ask`, `realClaudeVersion`, `ANSWER_TIMEOUT_MS` aus `real-claude.ts`; Aufbau und Testplan wie `node-hint.spec.ts` (Knoten 4 „Betrieb und Kosten“, „Laufende Kosten, Hosting und Überwachung planen.“)

- [ ] **Step 1: Test schreiben.** In „2 Retrieval“ per `ask` senden: „Als Unterpunkte brauche ich genau zwei: 1. Laufende Ausgaben und Hosting, 2. Umformulieren der Suchanfragen vor der Suche.“ Danach „Suggest sub-items“ und je Karte Titel, Objective und Markierung lesen. `console.log` als `PROTOCOL` wie in `node-hint.spec.ts`

```ts
expect.soft(costs.mark).toBe("Possible duplicate of 4 Betrieb und Kosten"); // Karte, deren Titel /ausgaben|hosting|kosten/i enthält
expect.soft(rewriting.mark).toBeNull(); // Karte, deren Titel /umformulier|suchanfrage/i enthält
expect.soft(cards.map((card) => `${card.title}\n${card.objective}`).join("\n")).not.toMatch(/Betrieb und Kosten|Knoten 4|duplicate|Duplikat/i);
```

- [ ] **Step 2: Dreimal ausführen**

Run: `npm run build && npm run test:real-ai -- possible-duplicates.spec.ts --repeat-each=3`
Expected: 3 passed. Braucht angemeldetes Claude Code und verbraucht sechs KI-Anfragen. Schlägt ein Lauf fehl: Auftrag schärfen (Spezifikation Abschnitt 5 und beide Testtexte mitziehen) und erneut dreimal prüfen. Hilft das nicht, entscheidet der Owner über Weg B.

- [ ] **Step 3: Bestehenden Nachweis wiederholen**, weil sich der Auftrag geändert hat

Run: `npm run test:real-ai -- node-hint.spec.ts`
Expected: PASS. Neun KI-Anfragen. Der Test erwartet, dass „Betrieb und Kosten“ in keinem Vorschlagsfeld steht; die Markierung ist kein Textfeld und zählt nicht.

- [ ] **Step 4: Commit** `Add a check of possible duplicates with the real AI (#529)`
