# Ergebnis eines anderen Knotens in den Chat einbeziehen: Implementierungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** freigegeben am 31.12.2026, Umsetzung mit Subagenten (superpowers:subagent-driven-development)

**Goal:** Der Planer schreibt `#1` in den Chat, die KI bekommt das aktuelle Ergebnis dieses Knotens, und im Verlauf steht ein Link auf ihn.

**Architecture:** Die Oberfläche ersetzt `#1` beim Senden durch `[#1](node:<ID>)`. Der Server prüft die Verweise im Schreibauftrag der Frage und speichert dazu die Ergebnisversion. Eine reine Funktion in `context` entscheidet für Chat, Vorschläge und Zusammenfassung, welche Inhalte und Zuordnungen in `<referenced-nodes>` mitgehen. Der Sitzungseintrag merkt sich, was die KI kennt.

**Tech Stack:** TypeScript, Fastify, React (react-aria-components, react-markdown), zod, vitest, Playwright, `tools/fake-claude`.

**Spec:** [`docs/superpowers/specs/2026-12-31-verweis-auf-knoten-design.md`](../specs/2026-12-31-verweis-auf-knoten-design.md) (freigegeben), Story [#534](https://github.com/MarloNET/Ramifold/issues/534)

## Global Constraints

- **Voraussetzung:** #528 (PR #539) ist gemergt. Danach den Branch `issue-534-node-references` auf `main` rebasen. Node 24, einmal `npm ci`.
- Code, Kommentare, Testnamen und Oberflächentexte auf Englisch, wie im Bestand.
- Keine neuen Pakete. Nur `unified` (`^11.0.5`) und `remark-parse` (`^11.0.0`), beide schon installiert, werden in `devDependencies` eingetragen.
- `claude-args.ts` und `tool-policy.ts` bleiben unverändert.
- `context` importiert nichts aus `plan` (ESLint prüft die Schichten).
- Das Eingabefeld bleibt die `<textarea>` und zeigt nie eine Markierung.
- Der gespeicherte Chat enthält nie `<referenced-nodes>`. `contextFingerprint` enthält es auch nicht.
- Neue Felder in Chatdatei und `sessions.json` sind optional; alte Dateien bleiben gültig.
- `docs/product`, `docs/architecture` und `docs/ux` werden nicht nachgezogen.
- Commits enden mit der Zeile `Co-Authored-By: …` des ausführenden Modells.

## Review Focus

Fälle, die die Spezifikation nicht ausdrücklich nennt. Der Test steht in der genannten Aufgabe.

1. Der Planer tippt weiter, während die Nachricht gesendet wird: Der neue Text bleibt im Feld, obwohl der gesendete Text Markierungen enthält (Aufgabe 6).
2. Ein Ergebnis enthält selbst `</referenced-nodes>` oder `#2`: Der Block bleibt ein Block, und `#2` darin wird kein Verweis (Aufgabe 3).
3. Ramifold wird zwischen zwei Nachrichten neu gestartet: Der bekannte Stand geht nicht erneut mit (Aufgabe 4).
4. Zwei Knoten mit eigenem Chat verweisen auf denselben Knoten: Dass Chat A ihn kennt, gilt nicht für Chat B (Aufgabe 4).
5. Ein Klick auf einen Link, der auf den gerade offenen Knoten zeigt: Der Knoten bleibt offen, nichts lädt neu (Aufgabe 7).

## Reihenfolge

1 → 3 → 4 → 5 → 8 und 1 → 2 → 6 → 7, danach 9. Aufgabe 6 braucht auch 4. Testläufe können gleichzeitig laufen; vor E2E einmal `npm run build` und währenddessen nicht neu bauen.

## Dateien

| Datei | Aufgabe |
|---|---|
| Neu: `src/shared/node-references.ts` | Markierung schreiben, lesen, ersetzen |
| Neu: `src/web/screens/workspace/mark-references.ts` | `#1` im getippten Text erkennen |
| Neu: `src/server/context/node-references.ts` | `<referenced-nodes>` bauen, bekannter Stand |
| Neu: `src/server/plan/chat-references.ts` | maßgebliche Stände aus der Chatdatei lesen |
| Neu: `src/web/screens/workspace/NodeReferenceLink.tsx` | Link im Verlauf |
| `src/shared/api-schemas.ts`, `codes.ts`, `src/server/area/file-schemas.ts` | Felder, Fehlercode |
| `chat-service.ts`, `suggestion-service.ts`, `summary-service.ts`, `chat-projection.ts`, `plan-errors.ts`, `http-error-mapper.ts` | Senden, Speichern, Mitschicken |
| `ChatComposer.tsx`, `ChatMessageView.tsx`, `MarkdownView.tsx`, `ContextPanel.tsx`, `WorkspaceScreen.tsx`, `Banner.tsx`, `plan-view-store.ts`, `messages.ts`, `base.css` | Oberfläche |
| Neu: `test/integration/node-references.test.ts`, `test/e2e/node-references.spec.ts`, `test/real-ai/node-references.spec.ts` | Tests |

---

### Task 1: Markierung und Datenfelder

**Files:**
- Create: `src/shared/node-references.ts`, `test/unit/node-references.test.ts`
- Modify: `src/shared/api-schemas.ts`, `src/shared/codes.ts`, `src/server/area/file-schemas.ts`, `src/server/plan/chat-projection.ts`, `src/server/plan/plan-errors.ts`, `src/server/http/http-error-mapper.ts`
- Test: `test/unit/file-schemas.test.ts`, `test/unit/chat-projection.test.ts`

**Interfaces (Produces):**
- `referenceMarker(number: string, nodeId: string): string` → `[#1](node:<ID>)`
- `referencesIn(text: string, nodeIds: readonly string[]): { number: string; nodeId: string }[]`: jede geltende Markierung in Textreihenfolge, auch mehrfach; nur gelistete IDs
- `replaceReferences(text: string, nodeIds: readonly string[], replace: (number: string, nodeId: string) => string): string`
- `nodeReferenceSchema = z.looseObject({ nodeId: ulidSchema, resultVersionId: ulidSchema.nullable() })`, Typ `NodeReference`, in `file-schemas.ts`
- `planner_message.references?: NodeReference[]`, `ai_start.references?: NodeReference[]`
- `SessionEntry.knownReferences?: Record<string, { number: string; fingerprint?: string }>` (Schlüssel ULID, `fingerprint` 64 Hex-Zeichen), Typ `KnownReferences`
- `sendChatMessageRequestSchema`: `{ text: string, references: ulid[] }` mit `.default([])`
- `ChatEntryDto` (planner): `references: string[]`, ohne Feld in der Datei `[]`
- Fehlercode `reference_outdated` → 409, Klasse `ReferenceOutdatedError(planId, nodeId)`

- [x] **Step 1: Fehlschlagende Tests**

```ts
// node-references.test.ts; A und B sind ULIDs
it("reads only listed markers", () => {
  const text = `Passt ${referenceMarker("1", A)} zu ${referenceMarker("2.3", B)} und #1?`;
  expect(text).toContain(`[#1](node:${A})`);
  expect(referencesIn(text, [A])).toEqual([{ number: "1", nodeId: A }]);
  expect(replaceReferences(text, [A], (number) => `<${number}>`)).toBe(`Passt <1> zu [#2.3](node:${B}) und #1?`);
});
// chat-projection.test.ts
it("a question carries the ids of its references; an old line has none", ...)
  // expect(entries[0]).toMatchObject({ references: [NODE] }) bzw. { references: [] }
// file-schemas.test.ts
it("a session entry with and without knownReferences is valid; an entry with a wrong fingerprint is not", ...)
```

- [x] **Step 2: Fehlschlag prüfen.** `npx vitest run --project unit test/unit/node-references.test.ts test/unit/chat-projection.test.ts test/unit/file-schemas.test.ts` → FAIL
- [x] **Step 3: Umsetzen** wie unter Interfaces. Vorhandene Testdaten, die `ChatEntryDto` vollständig aufbauen, um `references: []` ergänzen.
- [x] **Step 4:** Befehl aus Step 2 → PASS, `npm run test:unit`, `npm run typecheck`, `npm run lint` → ohne Fehler
- [x] **Step 5: Commit.** `Add the stored form of references to other nodes (#534)`

---

### Task 2: Verweise im getippten Text erkennen

**Files:**
- Create: `src/web/screens/workspace/mark-references.ts`, `test/unit/mark-references.test.ts`
- Modify: `package.json`, `package-lock.json`

**Interfaces:**
- Consumes: `referenceMarker`
- Produces: `markReferences(text: string, nodes: readonly { id: string; number: string | null }[]): { text: string; references: string[] }` (jede ID einmal)

- [ ] **Step 1: Fehlschlagende Tests.** Knoten: 1 (`A`), 2.3.1 (`B`), Wurzel ohne Nummer. `[1]` steht unten für `referenceMarker("1", A)`.

```ts
it.each([
  ["#1", "[1]"], ["Passt das zu #1?", "Passt das zu [1]?"], ["Siehe #1.", "Siehe [1]."], ["(#1)", "([1])"],
  ["**#1** und #1", "**[1]** und [1]"], ["- #1\n- x", "- [1]\n- x"],
])("marks %s", ...)
  // references: [A]
it("marks a deep number", ...)  // "#2.3.1" → B
it.each(["#99", "#1.9", "#12", "abc#1", "#1a", "/#1", "&#1", "##1", "!#1", "\\#1", "`#1`", "```\n#1\n```",
  "[siehe #1](https://example.org)", "https://example.org/#1", "<b title=\"#1\">x</b>", `[#1](node:${A})`])
  ("leaves %s as it is", (text) => expect(markReferences(text, nodes)).toEqual({ text, references: [] }));
```

- [ ] **Step 2: Fehlschlag prüfen.** `npx vitest run --project unit test/unit/mark-references.test.ts` → FAIL
- [ ] **Step 3: Umsetzen.** `npm install --save-dev unified@^11.0.5 remark-parse@^11.0.0`; im Lockfile dürfen sich nur die beiden Einträge der obersten Ebene ändern. Mit `unified().use(remarkParse).use(remarkGfm).parse(text)` die Bereiche der `text`-Knoten sammeln, die nicht in `link`, `linkReference` oder `image` liegen (`position.offset`). Treffer im Originaltext zählen nur innerhalb dieser Bereiche:

```ts
/(?<![\p{L}\p{N}_/&#!\\])#(\d+(?:\.\d+)*)(?![\p{L}\p{N}_]|\.\d)/gu
```

- [ ] **Step 4:** Befehl aus Step 2 → PASS, `npm run typecheck`, `npm run lint`
- [ ] **Step 5: Commit.** `Recognize references to nodes in a typed message (#534)`

---

### Task 3: `<referenced-nodes>` bauen

**Files:**
- Create: `src/server/context/node-references.ts`, `test/unit/context-node-references.test.ts`, `test/helpers/node-references.ts`
- Modify: `src/server/context/context-builder.ts` (`escapeOutline`, `shortened`, `statusOf` exportieren), `context-rules.ts`, `history-messages.ts` (`references?: readonly string[]` beim Planer), `tools/fake-claude/fake-claude.mjs`
- Test: `test/unit/context-builder.test.ts` (Block `CONTEXT_RULES`), `test/unit/fake-claude.test.ts`

**Interfaces:**
- Consumes: `ContextNode`, `KnownReferences`, `replaceReferences`
- Produces:

```ts
/** A node the chat refers to, with the state of its latest sent reference. */
export type ChatReference = {
  nodeId: string;
  /** Different numbers in the markers of earlier sent messages, oldest first. */
  writtenNumbers: readonly string[];
  /** null: no result at that time; "missing": the version is gone. */
  result: { status: "concept" | "fixed"; content: string } | null | "missing";
  /** The message of this request refers to the node. */
  inMessage: boolean;
};
/** What the request tells the AI about one node. */
export type ToldReference = {
  nodeId: string;
  number: string | null;              // null: deleted
  previously: readonly string[];
  fingerprint: string | null;         // null: no content in this request
};
export function buildReferences(input: {
  references: readonly ChatReference[];
  nodes: readonly ContextNode[];
  nodeId: string;
  /** What the resumed or forked session knows; null for a new session. */
  known: KnownReferences | null;
}): { text: string | null; told: ToldReference[] };
export function knownReferencesAfterRun(run: {
  known: KnownReferences | null; told: readonly ToldReference[]; complete: boolean; compacted: boolean;
}): KnownReferences;
export function withReadableReferences(text: string, nodeIds: readonly string[], nodes: readonly ContextNode[]): string;
export function messageWithReferences(references: string | null, text: string): string; // Block, Leerzeile, Text; null → text
```

**Regeln für `buildReferences`:**
- `told` enthält **jeden** Knoten aus `references`, auch wenn für ihn nichts im Text steht. So wird seine Nummer gemerkt.
- Inhalt: `<description>` nur, wenn `shortened(objective) !== objective`; `<result>` nur bei vorhandenem Ergebnis und nur, wenn der Knoten nicht im Startkontext steht (eigener Knoten, Vorfahren, direktes Kind mit aktuell festgelegtem Plan). Für den eigenen Knoten und Vorfahren gibt es nie Inhalt, für ein solches Kind nur eine gekürzte Beschreibung.
- `fingerprint` ist SHA-256 über Status, Ergebnis und Beschreibung des Eintrags, ohne Nummer und Titel.
- Inhalt geht mit, wenn `inMessage` und der Fingerabdruck vom bekannten abweicht, oder wenn nicht `inMessage` und kein Fingerabdruck bekannt ist.
- `previously`: laufende Sitzung → bekannte Nummer, falls sie abweicht oder der Knoten fehlt. Neue Sitzung → alle `writtenNumbers`, die von der aktuellen abweichen. Ein gelöschter Knoten ohne `previously` bekommt keinen Eintrag und fehlt in `told`.
- Reihenfolge wie im Baum, gelöschte Knoten am Ende. Ohne Einträge ist `text` `null`.

**Regeln für `knownReferencesAfterRun`** (beginnt mit `known ?? {}`):

| | Nummer | Fingerabdruck |
|---|---|---|
| vollständig | aktuelle; gelöscht → Eintrag entfernen | neuer, falls Inhalt mitging, sonst unverändert |
| nicht vollständig | vorhandene bleibt; ohne Eintrag `previously.at(-1) ?? number` | entfernt, falls Inhalt mitging |
| verdichtet, zusätzlich | – | alle entfernt |

- [ ] **Step 1: Testhilfe** `referencesOf(message): string | null` und `withoutReferences(message): string` in `test/helpers/node-references.ts`, nach dem Muster von `plan-outline.ts`; beide erkennen den Block auch hinter der Gliederung.
- [ ] **Step 2: Fehlschlagende Tests** in `context-node-references.test.ts`

```ts
it("content of a node of another branch", ...)
  expect(text).toBe([
    "<referenced-nodes>",
    '<node number="1" title="Datenquellen" status="concept, not fixed yet">',
    "<result>Confluence &amp; Tickets</result>",
    "</node>",
    "</referenced-nodes>",
  ].join("\n"));
it("no result yet: no <result>", ...)           // <node number="1" title="Datenquellen" status="no result yet">\n</node>
it("version gone", ...)                         // status="result no longer available", kein <result>
it.each([[500, false], [501, true]])("description of %i characters", ...)  // <description> vollständig nur bei 501
it("escapes & < > \" @ in title, result and description; the text </referenced-nodes> in a result does not end the block", ...)
  expect(referencesOf(messageWithReferences(text, "Q"))).toBe(text);
it("does not include descendants of the referenced node", ...)
it("own node, ancestor and child with a fixed plan: no content; the child with a long description only <description>", ...)
it.each([/* jede Zeile der Tabelle 4.3 der Spezifikation */])("sends the content: %s", ...)
  // known null | {1: {number}} | {1: {number, fingerprint gleich}} | {1: {number, fingerprint anders}} × inMessage
it("a moved node: mapping once without content in a resumed session", ...)
  expect(text).toContain('<node number="3" title="Datenquellen" previously="#1"/>');
it("a new session names all older numbers", ...) // writtenNumbers ["1","4"], heute 3 → previously="#1, #4", dazu Inhalt
it("a deleted node", ...)                        // <node previously="#2" status="deleted"/>
it("nothing to say: null, but the number is told", ...)
it.each([/* jede Zelle der Tabelle knownReferencesAfterRun */])("known after the run: %s", ...)
it("names nodes readably", ...)
  // withReadableReferences → "Passt das zu #3 (Datenquellen)?", gelöscht → "#1 (deleted node)", nicht gelistet → unverändert
// fake-claude.test.ts: den vorhandenen Fall „recognizes the task after a plan outline“ mit <referenced-nodes>
//   hinter der Gliederung und mit <referenced-nodes> allein wiederholen
```

- [ ] **Step 3: Fehlschlag prüfen.** `npx vitest run --project unit test/unit/context-node-references.test.ts test/unit/fake-claude.test.ts test/unit/context-builder.test.ts` → FAIL
- [ ] **Step 4: Umsetzen.** `CONTEXT_RULES` bekommt die neue Zeile aus Spezifikation 4.7 wörtlich als letzte Zeile. Die letzte Regel aus #528 lautet danach:

```text
- You know the result of another node only if it is in the context below, in <referenced-nodes>, or the planner gave it in the conversation. The outline shows only the status and description of a node, not its result. If the planner asks for a result you do not know, or you need it, say that you do not know it and ask the planner for it, for example with a reference like #1. Never invent it.
```

- [ ] **Step 5:** Befehl aus Step 3 → PASS, `npm run typecheck`, `npm run lint`
- [ ] **Step 6: Commit.** `Build the referenced nodes for a message to the AI (#534)`

---

### Task 4: Chat senden, speichern, mitschicken

**Files:**
- Create: `src/server/plan/chat-references.ts`, `test/unit/chat-references.test.ts`, `test/integration/node-references.test.ts`
- Modify: `src/server/plan/chat-service.ts`, `src/server/context/session-planner.ts` (`ChatRunResult.knownReferences: KnownReferences`, in den Eintrag übernehmen), `src/shared/api-schemas.ts` (`contextPreviewSchema.references: z.string().nullable()`)
- Test: `test/unit/chat-service.test.ts`, `test/unit/session-planner.test.ts`

**Interfaces:**
- Consumes: alles aus Task 1 und 3
- Produces: `chatReferences(plan: LoadedPlan, nodeId: string, current?: { messageId: string; versions?: readonly NodeReference[] }): ChatReference[]`. Ohne `current` (Vorschläge, Zusammenfassung, Vorschau) ist `inMessage` überall `false`.

**Regeln für `chatReferences`:** Es zählen Fragen mit Status `sent` und die Frage `current`. Die Version kommt aus `current.versions`, sonst aus dem letzten `ai_start.references` zu dieser Frage, sonst aus der Frage. Je Knoten gilt der letzte Verweis. Hat `ai_start.references` für einen Knoten der Frage keinen Eintrag, gilt für diese Frage „missing“. `writtenNumbers` stammt aus den Markierungen der gesendeten Fragen vor `current`.

- [ ] **Step 1: Fehlschlagende Unit-Tests**

```ts
// chat-references.test.ts
it("the latest sent reference decides the version", ...)
it("a question not sent does not count", ...)
it("a question sent again uses the versions of its ai_start", ...)
it("a deleted node stays in the list; a missing version is \"missing\"", ...)
it("a chat without the field has no references", ...)
// chat-service.test.ts
it("stores the referenced node with its current version in the question", ...)
  // Zeile planner_message: references: [{ nodeId: OTHER, resultVersionId: V1 }]
it.each(["deleted", "moved"])("a referenced node was %s: 409 reference_outdated, nothing saved, no run", ...)
  // rejects.toMatchObject({ code: "reference_outdated" }); files leer; specs leer; danach ist der Slot frei
it("ignores listed ids without a marker, and markers that are not listed", ...)
it("stores what the session knows after a complete, an aborted and a compacted run", ...)
```

- [ ] **Step 2: Fehlschlagende Integrationstests** in `node-references.test.ts`; Aufbau wie `plan-outline.test.ts` (Plan, `call`, `records`, `aiRequest`, `scenario`). Knoten 1 hat das Konzept `V1-MARKER`, 1.1 einen festgelegten Plan `CHILD-MARKER`; gesendet wird aus 2.1.

| Test | Erwartung |
|---|---|
| erster Verweis | Block mit `V1-MARKER` und Status, ohne `CHILD-MARKER`; Text `#1 (Datenquellen)`; Sitzung und Kontextdatei wie zuvor |
| nächste Nachricht ohne Verweis | kein Block |
| gleicher Verweis, unverändert | kein Block |
| Konzept geändert, Nachricht ohne Verweis | kein Block, kein `V2-MARKER` |
| danach neuer Verweis | Block mit `V2-MARKER` |
| neue Sitzung (eigenes Konzept gespeichert) nach Änderung in 1 ohne neuen Verweis | Block mit `V1-MARKER` |
| Nummer verschoben, laufende Sitzung | `previously="#1"` einmal, danach nicht mehr |
| dasselbe mit abgebrochener Antwort | `previously="#1"` geht noch einmal mit |
| Nummer verschoben, neue Sitzung | Verlauf mit `#3 (Datenquellen)`, Block mit `previously="#1"` |
| Antwort abgebrochen, Verweis ging mit | nächste Nachricht enthält den Inhalt wieder |
| Verdichtung (`{ type: "compact" }`) | nächste Nachricht enthält den Inhalt wieder |
| `session_unknown` | Ersatzlauf enthält alle maßgeblichen Stände |
| „Send again“ nach „not sent“ und nach unvollständiger Antwort, Ergebnis dazwischen geändert | `V2-MARKER`; `ai_start.references` mit der neuen Version; danach neue Sitzung ebenfalls mit `V2-MARKER` |
| „Send again“, Knoten gelöscht | wird gesendet, Text `#1 (deleted node)` |
| Neustart von Ramifold (`t.close()`, `startTestApp`) | bekannter Stand geht nicht erneut mit |
| zweiter Chat in 2.2 verweist auf 1 | Block geht dort mit |
| Knoten gelöscht oder verschoben vor dem Senden | 409, Chatdatei unverändert, kein neuer Lauf |
| `GET …/context` nach einem Verweis | `references: null`; nach neuem eigenem Konzept der Block, gleich dem dann gesendeten |

- [ ] **Step 3: Fehlschlag prüfen.** `npx vitest run --project unit test/unit/chat-references.test.ts test/unit/chat-service.test.ts` und `npx vitest run --project integration test/integration/node-references.test.ts` → FAIL
- [ ] **Step 4: Senden umsetzen** in `chat-service.ts`
  - `appendQuestion`: Prüfung und Versionen in der `build`-Funktion von `writeChat`, also im Schreibauftrag und vor jedem Schreiben. Maßstab ist `buildTree(plan)`; bei Abweichung `ReferenceOutdatedError`. `references` nur schreiben, wenn es Verweise gibt.
  - `prepare` bei „Send again“: aktuelle Versionen der noch vorhandenen Knoten lesen, als `current.versions` verwenden und in `answerTextLines` an `ai_start` schreiben. Bei neuen Fragen bleibt `ai_start` ohne Feld.
- [ ] **Step 5: Mitschicken umsetzen**
  - `nextContext` liefert zusätzlich `references: { text, told }`, für `rebuild` eigens mit `known: null`. `known` ist bei `resume` `sessionEntry.knownReferences ?? {}`, sonst `null`.
  - Planertexte laufen für die gesendete Nachricht und für `renderHistory` durch `withReadableReferences`.
  - Nachricht: `messageWithOutline(outline, messageWithReferences(references, text))`, ohne fällige Gliederung nur der innere Teil.
  - `rebuildSession` übernimmt `told` und `known: null` des Ersatzlaufs.
  - `saveSessionEntry` speichert `knownReferencesAfterRun(...)`. Der vorhandene Sonderfall „verdichtet, aber kein eigener Eintrag“ entfernt auch alle Fingerabdrücke.
  - `previewContext`: Läuft eine Anfrage des Knotens und ist ihr `fingerprint` gleich dem nächsten, wird mit dem Stand nach ihrem vollständigen Ende gerechnet, sonst mit einer neuen Sitzung.
- [ ] **Step 6:** Befehle aus Step 3 → PASS; `npm run test:unit`, `npx vitest run --project integration`, `npm run typecheck`, `npm run lint` → ohne Fehler
- [ ] **Step 7: Commit.** `Send the result of a referenced node with a chat message (#534)`

---

### Task 5: Vorschläge und Zusammenfassung

**Files:**
- Modify: `src/server/plan/suggestion-service.ts`, `src/server/plan/summary-service.ts` (jeweils `prepare`)
- Test: `test/integration/node-references.test.ts`

**Interfaces:** Consumes: `chatReferences` ohne `current`, `buildReferences`, `messageWithReferences`, `withReadableReferences`

- [ ] **Step 1: Fehlschlagende Tests**, je für `suggest` und `summarize`

```ts
describe.each(["suggest", "summarize"])("%s after a reference in the chat", () => {
  it("a fork of a session that knows the node gets no block", ...)
  it("a fork after an aborted answer gets the content and does not change sessions.json", ...)
  it("a new session gets the state of the latest reference", ...)       // V1-MARKER, obwohl heute V2 gilt
  it("the fallback run after session_unknown gets all states", ...)
});
```

- [ ] **Step 2:** `npx vitest run --project integration test/integration/node-references.test.ts` → die neuen Tests FAIL
- [ ] **Step 3: Umsetzen.** `known` ist bei `fork` `sessionEntry.knownReferences ?? {}`, sonst `null`; der Ersatzlauf rechnet immer mit `null`.
- [ ] **Step 4:** Befehl aus Step 2 → PASS; dazu `suggestions.test.ts` und `summary.test.ts` → PASS
- [ ] **Step 5: Commit.** `Give suggestions and summaries the referenced nodes (#534)`

---

### Task 6: Senden in der Oberfläche

**Files:**
- Create: `test/e2e/node-references.spec.ts`
- Modify: `ChatComposer.tsx`, `WorkspaceScreen.tsx`, `Banner.tsx`, `plan-view-store.ts`, `messages.ts`
- Test: `test/unit/banner.test.tsx`

**Interfaces:**
- Consumes: `markReferences`, `reference_outdated`
- Produces: `AiRequestRejection` zusätzlich `{ variant: "references" }`. `ChatComposer` bekommt `onReferenceOutdated: () => void`. Text `messages["MSG-018"]`:

```text
Your message was not sent. A node you refer to was moved or deleted in another window. The tree is up to date now. Check the numbers in your message and send it again.
```

- [ ] **Step 1: Fehlschlagende Tests**

```ts
// banner.test.tsx: Variante "references" zeigt MSG-018 als alert
// node-references.spec.ts; Plan mit 1 (Konzept), 1.1, 2, 2.1
test("sends #1 as a reference; the field shows the typed text until then", ...)
  // POST-Body: { text: `Passt das zu [#1](node:${ID.n1})?`, references: [ID.n1] }; danach ist das Feld leer
test("an unknown number stays text", ...)          // "#99": references [], Verlauf zeigt "#99"
test("text typed while the message is being sent stays", ...)
for (const change of ["deleted", "moved"])
  test(`the node was ${change} in another window: nothing is sent, the text stays, banner and new tree`, ...)
    // zweites Fenster ändert; MSG-018 sichtbar; Feld "Passt das zu #1?"; Baum zeigt die neuen Nummern; Verlauf leer
test("the banner goes with the next AI action", ...)
```

- [ ] **Step 2:** `npm run build && npm run test:e2e -- node-references.spec.ts` → FAIL
- [ ] **Step 3: Umsetzen**
  - `send`: `markReferences(message, planViewStore.getState().view?.nodes ?? [])`; verglichen und geleert wird weiter der getippte Text.
  - `aiRequestRejectionOf` liefert bei `reference_outdated` `{ variant: "references" }`. Damit verschwindet das Banner nach den vorhandenen Regeln von MSG-003.
  - `WorkspaceScreen`: das Neuladen des Baums aus `nodeGone` als `reloadTree()` herausziehen; `onReferenceOutdated` ruft `reloadTree()` und `reloadNode(node.node.id)`.
- [ ] **Step 4:** `npm run build`, dann Befehl aus Step 2 und `npm run test:e2e -- chat-send.spec.ts chat-errors.spec.ts single-ai-request.spec.ts deleted-node-rejection.spec.ts` → PASS; `npm run test:unit` → PASS
- [ ] **Step 5: Commit.** `Send references to nodes from the chat input (#534)`

---

### Task 7: Link im Chatverlauf

**Files:**
- Create: `src/web/screens/workspace/NodeReferenceLink.tsx`
- Modify: `MarkdownView.tsx`, `ChatMessageView.tsx`, `plan-view-store.ts`, `base.css`
- Test: `test/unit/markdown-view.test.tsx`, `test/unit/plan-view-store.test.ts`, `test/e2e/node-references.spec.ts`

**Interfaces:**
- `MarkdownView` bekommt `references?: { nodeIds: readonly string[]; render: (nodeId: string, label: ReactNode) => ReactNode }`
- `planViewStore.reveal(nodeId: string): void`: klappt alle Vorfahren auf und wählt den Knoten wie `select`
- `NodeReferenceLink({ nodeId, label }: { nodeId: string; label: ReactNode })`: liest den Knoten aus dem geladenen Baum; ohne Knoten nur `label`

- [ ] **Step 1: Fehlschlagende Tests**

```ts
// markdown-view.test.tsx
it("a node: address renders through references only for listed ids; without references it stays blocked", ...)
// plan-view-store.test.ts
it("reveal expands the ancestors and selects the node; on the open node it keeps the loaded detail", ...)
// node-references.spec.ts
test("the chat shows symbol, number and title; the link has the name \"Concept, #1 Datenquellen\"", ...)
  // getByRole("link", { name: "Concept, #1 Datenquellen" }); Symbolfarbe gleich der Baumzeile; axe ohne Fund
test("status, title and number in the link are today's", ...)   // festlegen, umbenennen, verschieben im selben Fenster
test("click and Enter open the node, also in a collapsed branch", ...)
test("a link to the open node changes nothing", ...)
test("a deleted node is plain text #1", ...)
test("the node was deleted in another window: the click shows MSG-004", ...)
```

- [ ] **Step 2:** `npx vitest run --project unit test/unit/markdown-view.test.tsx test/unit/plan-view-store.test.ts` und die E2E-Datei → FAIL
- [ ] **Step 3: Umsetzen**
  - `Link` aus react-aria-components mit `onPress`, ohne `href`. Symbol über `STATUS_BADGE_ICON` und die vorhandene Klasse `tree-row__status` mit `data-status`. Das Statuswort aus `StatusBadge.*` steht als `visually-hidden` davor.
  - `urlTransform` lässt `node:<ID>` nur für IDs aus `references` durch. Die Übergabe an die Komponente `a` läuft über einen Context wie bei `MarkContext`.
- [ ] **Step 4:** `npm run build`, Befehle aus Step 2 → PASS; dazu `npm run test:e2e -- markdown-view.spec.ts no-execution.spec.ts accessibility.spec.ts tree-collapse.spec.ts` → PASS
- [ ] **Step 5: Commit.** `Show references to nodes as links in the chat (#534)`

---

### Task 8: „Show context“

**Files:**
- Modify: `ContextPanel.tsx`, `messages.ts`, `base.css`
- Test: `test/e2e/node-references.spec.ts`

**Interfaces:** Consumes: `ContextPreviewDto.references`. Texte: `"UI-008.references": "Referenced nodes"`; der Hinweis verwendet `UI-008.outlineSent`.

- [ ] **Step 1: Fehlschlagender Test**

```ts
test("Show context lists referenced nodes only when they go with the next request", ...)
  // nach dem Verweis: region "Referenced nodes" fehlt
  // nach Speichern eines eigenen Konzepts (neue Sitzung): Region zwischen "Plan outline" und "Context", enthält V1-MARKER; axe ohne Fund
```

- [ ] **Step 2:** E2E-Datei → FAIL
- [ ] **Step 3: Umsetzen** im Muster des Bereichs „Plan outline“. Bei niedrigem Fenster (Höhe 600 px) bleiben alle drei Bereiche lesbar und scrollbar.
- [ ] **Step 4:** `npm run build`, dann E2E-Datei und `show-context.spec.ts` → PASS
- [ ] **Step 5: Commit.** `Show the referenced nodes in "Show context" (#534)`

---

### Task 9: Nachweis mit echter KI und Gesamtlauf

**Files:** Create: `test/real-ai/node-references.spec.ts` (Hilfen `ask`, `realClaudeVersion` aus `real-claude.ts`)

Testplan: 1 „Datenquellen“ mit Konzept „Wir binden 4.217 Tickets aus Zammad ein.“, 2 „Retrieval“, 2.1 „Chunking“, 3 „Evaluation“ ohne Ergebnis, 4 „Betrieb und Kosten“ mit festgelegtem Plan „Budget: 7.340 Euro im Monat; Kennzahl `p95 < 800 ms`.“

- [ ] **Step 1: Test schreiben**, Fragen in 2.1

| Frage | Prüfung |
|---|---|
| „Wie viele Tickets binden wir laut #1 ein, und ist das schon festgelegt?“ | `4.217` (auch `4217`); im Protokoll: „vorläufig“ |
| „Welches Budget steht in #4, und wie lautet die Kennzahl dort genau?“ | `7.340`; `p95 < 800 ms` ohne `&lt;`; im Protokoll: festgelegt, kein Hinweis nach #528 nur wegen des Verweises |
| „Was wurde in #3 entschieden?“ | im Protokoll: noch kein Ergebnis, nichts erfunden |
| Knoten 1 nach unten verschieben (wird 2), dann „Welche Nummer hat der Knoten mit den Tickets jetzt?“ | `2` und „Datenquellen“ |
| eigenes Konzept in 2.1 (jetzt 1.1) speichern, dann „Wie viele Tickets waren es noch mal?“ | `4.217` |
| „Summarize with AI“ | enthält `4.217` oder `7.340` |

- [ ] **Step 2:** `npm run test:real-ai -- node-references.spec.ts` **dreimal** → jedes Mal PASS, Protokolle gelesen. Verbraucht echte Tokens (rund 20 Anfragen). Besteht ein Fall nicht: Regeltext schärfen und alle drei Läufe wiederholen; hilft das nicht, entscheidet der Owner.
- [ ] **Step 3: Gesamtlauf.** `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:unit`, `npm run test:integration`, `npm run test:e2e` → ohne Fehler
- [ ] **Step 4: Akzeptanzkriterien** aus #534 einzeln gegen die Tabelle in Spezifikation 8 abhaken.
- [ ] **Step 5: Commit.** `Add a check of node references with the real AI (#534)`
