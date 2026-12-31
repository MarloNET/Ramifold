# Knoten beim Schreiben auswählen und als Link sehen: Implementierungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** freigegeben am 31.12.2026, Umsetzung mit Subagenten (superpowers:subagent-driven-development)

**Goal:** Der Planer wählt beim Schreiben im Chat einen Knoten aus und sieht ihn sofort als Link mit Symbol, Nummer und Titel.

**Architecture:** Ein ProseMirror-Feld ersetzt die `<textarea>` in `ChatComposer`. Das Dokument kennt Zeilen, Text, Links und eine Markierung für abgelehnte `#`. Es liegt als JSON-Zeichenkette im `inputStore`. Erkennung, Dokument und Dropdown-Zustand sind reine Funktionen ohne DOM und haben Unit-Tests; das Feld selbst prüfen E2E-Tests. Beim Senden entsteht die Anfrage aus #534, der Server bleibt unverändert.

**Tech Stack:** TypeScript, React 19, ProseMirror, unified/remark-parse, vitest, Playwright.

**Spec:** [`docs/superpowers/specs/2026-12-31-knoten-auswaehlen-design.md`](../specs/2026-12-31-knoten-auswaehlen-design.md) (freigegeben), Story [#536](https://github.com/MarloNET/Ramifold/issues/536)

## Global Constraints

- Worktree `Ramifold-issue-536`, Branch `issue-536-reference-input`. Node 24, einmal `npm ci`.
- Code, Kommentare, Testnamen und Oberflächentexte auf Englisch, wie im Bestand. Oberflächentexte nur in `messages.ts`.
- Neue Pakete, nur diese, in `devDependencies`: `prosemirror-model`, `prosemirror-state`, `prosemirror-view`, `prosemirror-history`, `prosemirror-keymap`, `prosemirror-commands`.
- Keine Änderung unter `src/server` und `src/shared`, an der Chatdatei, `sessions.json`, API oder Content-Security-Policy.
- Es gibt nur eine Erkennungsregel für `#1` (`mark-references.ts`). Feld, Einfügen und Senden nutzen sie alle.
- Andere Eingabefelder bleiben `<textarea>`.
- Der Versuch `../Ramifold-issue-535/spike-535` darf Vorlage sein. Abweichungen stehen in Spezifikation 7.
- `docs/product`, `docs/architecture` und `docs/ux` werden nicht nachgezogen.
- Commits enden mit der Zeile `Co-Authored-By: …` des ausführenden Modells.

## Review Focus

Fälle, die die Spezifikation nicht ausdrücklich nennt. Der Test steht in der genannten Aufgabe.

1. `#` als erstes Zeichen einer Zeile: Markdown liest ein einzelnes `#` als leere Überschrift, das Dropdown muss trotzdem aufgehen (Aufgabe 2).
2. Senden mit Link, während eine KI-Anfrage läuft: MSG-003 erscheint, Text und Link bleiben (Aufgabe 3).
3. Der Titel enthält Markdown oder HTML, z. B. `<b>*A*</b>`: Er steht wörtlich im Link und im Dropdown (Aufgaben 3 und 4).
4. Zwei Links auf denselben Knoten: `references` nennt ihn einmal (Aufgabe 1).
5. Ein Knoten verschwindet, während das Dropdown offen ist: Enter fügt ihn nicht mehr ein (Aufgabe 2).

## Reihenfolge

1 → 2 → 3 → 4 → 5 → 6. Vor E2E jeweils einmal `npm run build`.

## Dateien

| Datei | Aufgabe |
|---|---|
| `src/web/screens/workspace/mark-references.ts` | wo ein Verweis steht oder stehen darf |
| Neu: `src/web/screens/workspace/chat-draft.ts` | Dokumentmodell, Entwurf als JSON, Anfragetext, Umwandeln |
| Neu: `src/web/screens/workspace/reference-search.ts` | Treffer, Plugin für den Dropdown-Zustand |
| Neu: `src/web/screens/workspace/ChatInput.tsx` | Feld: Editor, Tasten, Zwischenablage, Ansagen |
| Neu: `src/web/screens/workspace/ReferenceOptions.tsx` | Dropdown |
| `NodeReferenceLink.tsx` | Anzeige und Name mit dem Feld teilen |
| `ChatComposer.tsx`, `plan-view-store.ts`, `Banner.tsx`, `messages.ts`, `base.css` | Einbau, Senden, MSG-018/019 |
| `package.json`, `THIRD_PARTY_NOTICES.md` | Pakete, Lizenzen |
| Neu: `test/unit/chat-draft.test.ts`, `test/unit/reference-search.test.ts`, `test/e2e/reference-input.spec.ts` | Tests |

---

### Task 1: Erkennung und Entwurf

**Files:**
- Modify: `package.json`, `package-lock.json`, `THIRD_PARTY_NOTICES.md`, `src/web/screens/workspace/mark-references.ts`
- Create: `src/web/screens/workspace/chat-draft.ts`
- Test: `test/unit/mark-references.test.ts`, `test/unit/chat-draft.test.ts`, `test/unit/package-json.test.ts`

**Interfaces (Produces):**

`mark-references.ts` (`markReferences` bleibt bis Aufgabe 3 und nutzt `findReferences`):
- `type NumberedNode = { id: string; number: string | null; title: string }`
- `findReferences(text: string, nodes: readonly { id: string; number: string | null }[]): { start: number; end: number; nodeId: string }[]`: getippte Nummern mit Knoten, nach den Regeln aus #534
- `isReferencePlace(text: string, offset: number): boolean`: Darf das `#` an `offset` einen Verweis beginnen? Prüft das Zeichen davor und, ob die Stelle Text ist.
- `linkedMarkers(text: string): Set<number>`: Anfänge der Markierungen, die Markdown wirklich als Link liest

`chat-draft.ts`:
- `chatSchema`: `doc` aus `paragraph+` (eine Zeile je Absatz), `text`, `reference` (inline, `atom`, `selectable`, Attribute `nodeId`, `number`, `title`), Mark `noReference` (`inclusive: false`), das nur auf dem `#` liegt
- `readDraft(draft: string): Node` und `writeDraft(doc: Node): string`; leeres Dokument ↔ `""`
- `isBlank(draft: string): boolean`
- `toMessage(doc: Node, nodes: readonly NumberedNode[]): { text: string; references: string[] }`
- `hasDeletedReference(doc: Node, nodes: readonly NumberedNode[]): boolean`
- `readableText(content: Fragment, nodes: readonly NumberedNode[]): string`: Links als `#1 Datenquellen`, Zeilen mit `\n`
- `typedNumbers(doc: Node, nodes: readonly NumberedNode[], range?: { from: number; to: number }): { from: number; to: number; node: NumberedNode }[]`: umwandelbare Stellen als Dokumentpositionen, ohne `noReference`

- [ ] **Step 1: Pakete.** `npm install -D prosemirror-model prosemirror-state prosemirror-view prosemirror-history prosemirror-keymap prosemirror-commands`. In `package-json.test.ts` einen Test ergänzen: `THIRD_PARTY_NOTICES.md` enthält den Inhalt von `node_modules/<p>/LICENSE` und eine Überschrift `### <p> <version> (MIT)` für die sechs Pakete sowie `prosemirror-transform`, `orderedmap`, `rope-sequence`, `w3c-keyname`. Lizenztexte alphabetisch im Abschnitt „npm packages bundled into the web interface“ eintragen.
- [ ] **Step 2: Fehlschlagende Tests**

`mark-references.test.ts`, zusätzlich zu den bestehenden Fällen:

```ts
it.each(["＃１", "＃1", "#１"])("finds full-width %s", (text) =>
  expect(findReferences(text, nodes)).toEqual([{ start: 0, end: 2, nodeId: A }]));
it.each([["#", 0, true], ["a #", 2, true], ["a\n#", 2, true], ["(#", 1, true], ["a#", 1, false], ["`#`", 1, false], ["```\n#", 4, false], ["\\#", 1, false], ["##", 1, false]])(
  "isReferencePlace %j at %i", (text, offset, expected) => expect(isReferencePlace(text, offset)).toBe(expected));
```

`chat-draft.test.ts` (Hilfe `doc(...lines)`, Zeile = Liste aus Text, `ref(node)` und `rejected("#")`; Knoten A = 1 „Datenquellen“):

```ts
it("an empty document is an empty draft", () => { expect(writeDraft(readDraft(""))).toBe(""); });
it("a draft keeps lines, links and rejected places", () => expect(readDraft(writeDraft(d)).eq(d)).toBe(true));
it.each([["", true], [writeDraft(doc(["  "], [""])), true], [writeDraft(doc([ref(A)])), false]])("isBlank %#", ...);

// toMessage: [document, text, references]
[doc(["Passt ", ref(A), "?"]), `Passt ${ONE}?`, [A.id]]
[doc([ref(A), " und ", ref(A)]), `${ONE} und ${ONE}`, [A.id]]                 // once per node
[doc(["a  b"], [""], ["  - x"]), "a  b\n\n  - x", []]
[doc([rejected("#"), "1 und ", ref(A)]), `#1 und ${ONE}`, [A.id]]
[doc([`[#1](node:${A.id})`]), `[#1](node:${A.id})`, []]                       // typed literally
[doc(["`", ref(A), "`"]), "`#1`", []]                                         // code
[doc(["Ja!", ref(A)]), `Ja! ${ONE}`, [A.id]] und [doc(["\\", ref(A)]), `\\ ${ONE}`, [A.id]]
it("uses the number of today", ...)   // A is number 4 now → [#4](node:…)
it("hasDeletedReference", ...)        // true only without a node of this id
it("readableText", ...)               // "Passt #1 Datenquellen?\nx"
it("typedNumbers skips rejected places and links and respects the range", ...)
```

- [ ] **Step 3:** `npx vitest run --project unit test/unit/mark-references.test.ts test/unit/chat-draft.test.ts test/unit/package-json.test.ts` → FAIL
- [ ] **Step 4: Umsetzen.**
  - Volle Breite: vor dem Suchen nur `＃`, `０-９` und `．` ersetzen (gleiche Länge, Positionen bleiben).
  - `isReferencePlace`: Den Text mit `#x` statt `#` parsen. Ein einzelnes `#` am Zeilenanfang ergibt sonst eine leere Überschrift ohne Textknoten.
  - Eine private Funktion macht aus dem Dokument einen Text mit Markierungen und eine Zuordnung von Textstelle zu Dokumentposition. `toMessage` und `typedNumbers` nutzen beide diese Funktion.
  - Ein gelöschter Knoten behält in der Markierung die gespeicherte Nummer. Dieser Text wird wegen `hasDeletedReference` nie gesendet.
- [ ] **Step 5:** Tests aus Step 3 → PASS; `npm run typecheck`, `npm run lint` → ohne Fehler
- [ ] **Step 6: Commit.** `Keep a chat draft as a document with references (#536)`

---

### Task 2: Treffer und Zustand des Dropdowns

**Files:**
- Create: `src/web/screens/workspace/reference-search.ts`
- Test: `test/unit/reference-search.test.ts`

**Interfaces:**
- Consumes: `NumberedNode`, `isReferencePlace`, `typedNumbers`, `chatSchema`
- Produces:
  - `nodeOptions<T extends NumberedNode>(query: string, nodes: readonly T[]): { options: T[]; preselected: boolean }`
  - `type ReferenceSearch = { from: number; query: string; index: number }`; `from` ist die Position des `#`, `index` ist `-1` ohne Auswahl
  - `referenceSearch(nodes: () => readonly NumberedNode[]): Plugin`, `searchIn(state: EditorState): ReferenceSearch | null`
  - `moveSelection(state, step: 1 | -1, count: number): Transaction`, `closeSearch(state): Transaction`, `searchAgain(state): Transaction`
  - `rejectReference(state): Transaction`: Mark `noReference` auf das `#` der offenen Suche, Dropdown zu
  - `pickNode(state, node: NumberedNode): Transaction[]` und `convertNumbers(state, nodes, range?): Transaction[]`: nacheinander anzuwenden

- [ ] **Step 1: Fehlschlagende Tests** mit `EditorState` ohne DOM; Hilfe `type(state, text)` fügt Zeichen für Zeichen ein

Knoten: 1 „Phase 3“, 2 „Suche“, 2.1 „Chunking“, 3 „Daten Quellen“.

| `nodeOptions(query)` | Treffer | `preselected` |
|---|---|---|
| `""` | alle in Baumreihenfolge, ohne Wurzel | ja |
| `3` | 3, 1 | ja |
| `2` | 2, 2.1 | ja |
| `2.` | 2, 2.1 | ja |
| `chunk`, `daten q` | 2.1 bzw. 3 | ja |
| `12` bei einem Titel „Phase 12“ | dieser Knoten | nein |
| `xyz` | keine | nein |

| Eingabe | `searchIn` |
|---|---|
| `#` am Zeilenanfang, `a #`, `(#Da` | offen |
| `a#`, `# `, `#xyz weiter`, `` `# `` in geschlossenem Code | `null` |
| `#xyz` | offen ohne Treffer |
| `#1.`, `#1?` (kein Knoten 1.1) | `null` |
| `#1.`, dann `.` gelöscht | offen |
| `#1`, nur Cursor weg und zurück | `null` |
| `#1`, `rejectReference`, dann `2` | `null`; ein neues `#` danach ist offen |
| Transaktion mit Meta `paste` oder aus `prosemirror-history` | `null` |

```ts
it("picking replaces the typed text and keeps the dot of `#2.`", ...)   // "#2." + pickNode(2) → [ref 2]["."]
it("picking adds no space and puts the cursor behind the link", ...)
it("undo after a conversion gives plain text that stays text", ...)     // "#1 " → convertNumbers → undo → "#1 ", typedNumbers = []
it("redo brings the link back", ...)
it("a node gone from the tree is no option any more", ...)              // nodes() ändert sich bei offener Suche → options leer
```

- [ ] **Step 2:** `npx vitest run --project unit test/unit/reference-search.test.ts` → FAIL
- [ ] **Step 3: Umsetzen.**
  - „Nummer mit Satzzeichen“ ist `^\d+(\.\d+)*[.,;:!?)]+$` mit vorhandenem Knoten und ohne weitere Treffer.
  - Neuer Link als zwei Transaktionen: Die erste setzt `noReference` auf das `#` mit `addToHistory: false`, die zweite ersetzt den Text durch den Link und beginnt mit `closeHistory`. So stellt Rückgängig den getippten Text schon als abgelehnt wieder her. Danach folgt wieder `closeHistory`.
  - `convertNumbers` ersetzt von hinten nach vorn, damit Positionen gültig bleiben.
- [ ] **Step 4:** Tests → PASS; `npm run typecheck`, `npm run lint` → ohne Fehler
- [ ] **Step 5: Commit.** `Search nodes behind a typed # (#536)`

---

### Task 3: Neues Eingabefeld und Senden

**Files:**
- Create: `src/web/screens/workspace/ChatInput.tsx`, `test/e2e/reference-input.spec.ts`
- Modify: `ChatComposer.tsx`, `NodeReferenceLink.tsx`, `mark-references.ts` (`markReferences` entfällt samt Tests, deren Fälle gegen `findReferences` laufen), `plan-view-store.ts:48`, `Banner.tsx:64`, `messages.ts`, `base.css:2077-2100`, `test/e2e/fixtures.ts`, betroffene Tests unter `test/e2e`, `test/perf`, `test/real-ai`, `test/unit/banner.test.tsx`

**Interfaces:**
- Consumes: alles aus Aufgabe 1 und 2
- Produces:
  - `ChatInput(props: { labelId: string; hintId: string; draft: string; nodes: readonly TreeNodeDto[]; onChange: (draft: string) => void; onSubmit: () => void; ref: Ref<ChatInputHandle> })`, `type ChatInputHandle = { convertNumbers(): void; focus(): void }`
  - `NodeReferenceText({ node }: { node: TreeNodeDto })` (Symbol, Nummer, Titel) und `referenceName(node: TreeNodeDto): string` („Concept, #1 Datenquellen“) aus `NodeReferenceLink.tsx`
  - `AiRequestRejection` zusätzlich `{ variant: "deletedReference" }`
  - `fixtures.ts`: `messageText(field: Locator): Promise<string>` (Text der Absätze mit `\n` verbunden) und `expectMessage(field: Locator, text: string): Promise<void>` (mit `expect.poll`)

**Texte (`messages.ts`):**
- `MSG-018`: „Your message was not sent. A node you refer to was moved or deleted in another window. The tree is up to date now. Check the references in your message and send it again.“
- `MSG-019`: „Your message was not sent. It refers to a deleted node. Remove the reference and send it again.“
- `UI-003.sendHint`: „Enter sends, Shift+Enter adds a line, # refers to a node.“

- [ ] **Step 1: Bestehende Tests umstellen.** `toHaveValue` am Feld „Message“ wird `expectMessage`, `.chat-composer textarea` wird `getByRole("textbox", { name: "Message" })`. Felder für Ergebnis, Beschreibung und Karten bleiben. In `node-references.spec.ts`: Nach dem Senden mit `409` zeigt das Feld bei „moved“ „Passt das zu #2 Datenquellen?“, bei „deleted“ „Passt das zu #1 Datenquellen · deleted?“. Texte von MSG-018 und Hinweiszeile anpassen.
- [ ] **Step 2: Neue E2E-Tests** in `reference-input.spec.ts` (Plan und Hilfen wie `node-references.spec.ts`, dazu ein Knoten mit Titel `<b>*A*</b>`)

```ts
test("a typed number and a space become a link with symbol, number and title", ...)
  // "Passt #1 gut" → Link "Concept, #1 Datenquellen" im Feld; Anfrage { text: `Passt ${ONE} gut`, references: [ID.n1] }
test("a typed number with punctuation goes along when sent at once", ...)        // "#1?" Enter; "#1." Enter
test("the title of a node is shown as it is written", ...)                       // <b>*A*</b>
test("Shift+Enter adds a line; blank lines and spaces are sent unchanged", ...)
test("the draft with its links is there after another node", ...)
test("the link follows its node: moved, renamed, deleted in this window", ...)
test("a deleted node blocks sending until the link is removed", ...)
  // MSG-019, keine Anfrage an /chat/messages; Backspace entfernt den Link, Enter sendet, Banner weg
test("while an AI request runs, Send keeps text and link", ...)                  // MSG-003
test("changing the node before the 202 arrives empties the draft", ...)
  // route hält die Antwort; Knoten wechseln, zurück, Antwort freigeben → expectMessage ""
test("the link is removed with Backspace and Delete, a click only selects it", ...)
  // nach Klick bleibt die Überschrift die von 2.1
test("the colors in the field are those of the tree", ...)                       // berechnete Farbe je Status open, concept, fixed
```

- [ ] **Step 3:** `npm run build && npx playwright test reference-input.spec.ts` → FAIL
- [ ] **Step 4: `ChatInput` umsetzen.**
  - Attribute: `role="textbox"`, `aria-multiline="true"`, `aria-labelledby`, `aria-describedby`; `prosemirror-view/style/prosemirror.css` importieren.
  - Enter über `isSubmitKey(event, "enter")` ruft `onSubmit`. Leerzeichen und Shift+Enter wandeln die Nummer davor um, das Leerzeichen kommt zuerst.
  - Unterscheidet sich `draft` vom zuletzt gemeldeten Wert, wird der Editor-Zustand daraus neu aufgebaut, der Fokus bleibt.
  - Link im Feld: `role="link"`, Name `referenceName(node)`, Inhalt `NodeReferenceText`. Gelöscht: gespeicherte Nummer und Titel, ` · deleted`, Name „Deleted, #1 Datenquellen“.
- [ ] **Step 5: `ChatComposer.send` umsetzen**, in dieser Reihenfolge: leer → `convertNumbers()` → Entwurf aus dem `inputStore` lesen → bestehende Sperren → `hasDeletedReference` setzt `{ variant: "deletedReference" }` und endet → Datenhinweis → `POST` mit `toMessage`. Verglichen wird nach `202` weiter die Zeichenkette des Entwurfs.
- [ ] **Step 6: CSS.** Regeln von `.chat-composer textarea` auf das neue Feld übertragen: 2 bis 6 Zeilen, Platz für „Send“, sichtbarer Fokus. Der `@supports not`-Block entfällt.
- [ ] **Step 7:** `npm run build`, `npm run test:unit`, `npm run test:e2e`, `npm run typecheck`, `npm run lint` → ohne Fehler
- [ ] **Step 8: Commit.** `Show references as links while writing a chat message (#536)`

---

### Task 4: Dropdown

**Files:**
- Create: `src/web/screens/workspace/ReferenceOptions.tsx`
- Modify: `ChatInput.tsx`, `messages.ts`, `base.css`
- Test: `test/e2e/reference-input.spec.ts`

**Interfaces:**
- Consumes: `searchIn`, `nodeOptions`, `pickNode`, `rejectReference`, `moveSelection`, `closeSearch`, `NodeReferenceText`
- Produces: `ReferenceOptions(props: { id: string; options: readonly TreeNodeDto[]; index: number; anchor: { left: number; top: number }; onPick: (node: TreeNodeDto) => void })`; Eintrags-ID `${id}-${node.id}`

**Texte:** `UI-003.nodeOptions` „Nodes“ (Name der Listbox), `UI-003.noMatchingNode` „No matching node“, `UI-003.referenceAdded(name)` „Reference <name> added“, `UI-003.referenceRemoved(name)` „Reference <name> removed“, `UI-003.referenceSelected(name)` „Reference <name> selected. Delete removes it.“

- [ ] **Step 1: Fehlschlagende E2E-Tests**

```ts
test("# opens the nodes at the cursor, Enter picks and does not send", ...)       // alle Knoten, danach #Daten → ein Eintrag
test("arrow keys and mouse pick; the last entry is followed by the first", ...)
test("a number match comes before a title match", ...)
test("#12 without node 12 is sent as text although a title contains 12", ...)     // Pfeil runter + Enter nimmt den Titel
test("#2. with 2.1: the first Enter makes the link, the second sends it", ...)
test("Escape keeps plain text, also after another node; a later #1 is a link", ...)
  // Anfrage { text: `Issue #1 und ${ONE}`, references: [ID.n1] }
test("no match is shown, writing goes on, Enter sends", ...)                      // "#xyz", "#xyz weiter"
test("a heading is no search", ...)                                               // "# Titel" Enter sendet "# Titel"
test("Tab closes the list and moves on; leaving the field closes it", ...)
test("the list stays inside the window", ...)                                     // 1440 und 800 px Breite, Plan mit 40 Knoten scrollt
test("names, active entry, announcements and axe", ...)
  // aria-activedescendant zeigt auf die Option mit aria-selected="true"; aria-description "Concept";
  // role="status" meldet Treffer fehlt, added, selected, removed
```

- [ ] **Step 2:** `npx playwright test reference-input.spec.ts` → neue Tests FAIL
- [ ] **Step 3: Umsetzen.**
  - Tasten bei offener Liste nach der Tabelle in Spezifikation 3.2. Escape ruft auch `stopPropagation`, damit sich kein Panel dahinter schließt.
  - Position `fixed` über der Zeile des `#`, waagerecht im Fenster gehalten. `onMouseDown` mit `preventDefault`, damit das Feld den Fokus behält.
  - Statusbereich mit `aria-atomic="false"`, Ausgabe 300 ms verzögert (Wert aus dem Versuch).
- [ ] **Step 4:** `npm run build && npx playwright test reference-input.spec.ts node-references.spec.ts accessibility.spec.ts`, `npm run typecheck`, `npm run lint` → ohne Fehler
- [ ] **Step 5: Commit.** `Choose a node from a list while writing (#536)`

---

### Task 5: Zwischenablage, Rückgängig, Eingabehilfen

**Files:**
- Modify: `ChatInput.tsx`, `chat-draft.ts` (`toDOM`/`parseDOM`)
- Test: `test/e2e/reference-input.spec.ts`

**Interfaces:** Consumes: `readableText`, `convertNumbers`, `searchAgain`. HTML in der Zwischenablage: Links als `span[data-node-ref]`, abgelehnte `#` als `span[data-no-reference]`.

- [ ] **Step 1: Fehlschlagende E2E-Tests**

```ts
test("copy and cut keep links and rejected places, also into the chat of another node", ...)
test("other programs get readable text", ...)                   // clipboard.readText() = "x #1 Datenquellen y\nz"
test("a link to a deleted node, or into another plan, is pasted as plain text", ...)
  // zweiter Plan mit eigenem Knoten 1: Anfrage hat references []
test("pasted text with #1 becomes a link at once; one undo makes it text", ...)
test("foreign HTML comes in as plain text with its lines", ...)
test("undo and redo of a link; the undone text is sent without a reference", ...)
test("simulated Japanese input", ...)                            // Fälle aus spike.spec.ts, inkl. "＃１" und "＃日本"
```

- [ ] **Step 2:** → FAIL
- [ ] **Step 3: Umsetzen.**
  - Eigene Inhalte erkennt `handlePaste` an `data-node-ref` oder `data-no-reference`. Alles andere läuft über `view.pasteText`.
  - `transformPasted` ersetzt Links ohne Knoten im aktuellen Plan durch `#<Nummer> <Titel>` mit `noReference` auf dem `#`.
  - Nach dem Einfügen `convertNumbers` nur für den eingefügten Bereich.
  - Nach `compositionend` wartet der Aufruf von `searchAgain` 50 ms (Wert aus dem Versuch).
- [ ] **Step 4:** `npm run build && npx playwright test reference-input.spec.ts`, `npm run typecheck`, `npm run lint` → ohne Fehler. Die Fixtures melden Konsolenfehler, also auch CSP-Verstöße.
- [ ] **Step 5: Commit.** `Copy, paste and undo references in the chat input (#536)`

---

### Task 6: Gesamtlauf und Prüfung von Hand

- [ ] **Step 1: Kommentar** am Kopf von `ChatComposer.tsx` auf das neue Feld, MSG-018 und MSG-019 bringen.
- [ ] **Step 2: Gesamtlauf.** `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:unit`, `npm run test:integration`, `npm run test:e2e`, `npm run test:perf` → ohne Fehler. Größe des JavaScript-Builds (gzip) vorher und nachher notieren, erwartet sind rund 67 kB mehr.
- [ ] **Step 3: Von Hand, durch den Owner:** Orca und Mozc in Google Chrome nach `../Ramifold-issue-535/spike-535/CHECKLISTE.md`, aber in Ramifold. Ergebnis im PR festhalten. Nicht geprüfte Punkte dort als offen nennen.
- [ ] **Step 4: Akzeptanzkriterien** aus #536 einzeln gegen die Tabelle in Spezifikation 8 abhaken.
- [ ] **Step 5: Commit.** `Describe the chat input with references (#536)`
