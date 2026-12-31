# Geänderten Knoten erkennen: Implementierungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** freigegeben am 31.12.2026, Umsetzung in einer Sitzung (superpowers:executing-plans)

**Goal:** Ein veralteter Verweis ist im Chatverlauf markiert, und die KI bittet um einen neuen Verweis, statt mit dem alten Stand zu antworten.

**Architecture:** Eine reine Funktion vergleicht den Stand des Verweises mit dem heutigen Ergebnis. Der Server nutzt sie an zwei Stellen: beim Laden des Chats für die Markierung je Nachricht und in `buildReferences` für das Attribut `changed-since-reference`. Gemerkt wird nichts Neues, nur der Titel wird mit der Frage gespeichert.

**Tech Stack:** TypeScript, Fastify, React (react-aria-components), zod, vitest, Playwright, `tools/fake-claude`.

**Spec:** [`docs/superpowers/specs/2026-12-31-geaenderter-knoten-design.md`](../specs/2026-12-31-geaenderter-knoten-design.md) (freigegeben), Story [#537](https://github.com/MarloNET/Ramifold/issues/537)

## Global Constraints

- Branch `issue-537-changed-references`, auf dem Stand von PR #540. Node 24, einmal `npm ci`.
- Code, Kommentare, Testnamen und Oberflächentexte auf Englisch, wie im Bestand.
- Keine neuen Pakete.
- `context` importiert nichts aus `plan` (ESLint prüft die Schichten).
- Verglichen werden Status und Inhalt, nie die Versions-ID.
- Der neue Inhalt geht nie ohne neuen Verweis an die KI. Eine Änderung startet weder eine KI-Anfrage noch eine neue Sitzung.
- `sessions.json`, `knownReferences` und der Fingerabdruck bleiben unverändert. Das neue Feld in der Chatdatei ist optional, alte Dateien bleiben gültig.
- `docs/product`, `docs/architecture` und `docs/ux` werden nicht nachgezogen.
- Commits enden mit der Zeile `Co-Authored-By: …` des ausführenden Modells.

## Review Focus

Fälle, die die Spezifikation nicht ausdrücklich nennt. Der Test steht in der genannten Aufgabe.

1. „Send again“ läuft noch und hat noch kein `ai_start`: Der Verweis erscheint nicht kurz als geändert (Aufgabe 1).
2. Zwei Verweise auf denselben Knoten, danach zurück auf den ersten Stand: Der erste ist nicht markiert, der zweite schon (Aufgabe 1).
3. Eine Nachricht verweist auf zwei Knoten, nur einer hat sich geändert: Nur dieser ist markiert (Aufgabe 1).
4. Ein geänderter Knoten wurde zugleich verschoben: ein Eintrag mit `previously` und Attribut, nicht zwei (Aufgabe 2).
5. Der Titel eines gelöschten Knotens enthält Markdown oder HTML: Er erscheint wörtlich (Aufgabe 3).

## Reihenfolge

1 → 2 und 1 → 3, danach 4. Vor E2E einmal `npm run build`.

## Dateien

| Datei | Aufgabe |
|---|---|
| `src/server/context/node-references.ts` | Vergleich, Attribut |
| `src/server/context/context-rules.ts` | feste Regel |
| `src/server/plan/chat-references.ts` | Zustand je Frage |
| `src/server/plan/chat-service.ts`, `plan-service.ts`, `chat-projection.ts` | Titel speichern, Zustand an die Oberfläche |
| `src/server/area/file-schemas.ts`, `src/shared/api-schemas.ts` | Felder |
| `ChatMessageView.tsx`, `NodeReferenceLink.tsx`, `messages.ts`, `base.css` | Anzeige |
| Neu: `test/real-ai/changed-references.spec.ts` | Nachweis mit echter KI |

---

### Task 1: Zustand der Verweise vom Server

**Files:**
- Modify: `src/server/context/node-references.ts`, `src/server/plan/chat-references.ts`, `src/server/plan/chat-service.ts`, `src/server/plan/plan-service.ts:215`, `src/server/plan/chat-projection.ts`, `src/server/area/file-schemas.ts`, `src/shared/api-schemas.ts`
- Test: `test/unit/chat-references.test.ts`, `test/unit/chat-service.test.ts`, `test/unit/file-schemas.test.ts`, `test/integration/node-references.test.ts`

**Interfaces (Produces):**
- `nodeReferenceSchema`: zusätzlich `title: z.string().optional()`
- `ChatEntryDto` (planner): `outdatedReferences: { nodeId: string; state: "changed" | "deleted"; title: string | null }[]`, exportierter Typ `OutdatedReferenceDto`. `projectChat` liefert `[]`.
- `resultChanged(before: ChatReference["result"], today: ContextNode["result"]): boolean` in `context/node-references.ts`: `"missing"` → `true`, sonst Vergleich von `status` und `content`, `null` gleicht nur `null`
- `outdatedReferences(plan: LoadedPlan, nodeId: string, entries: readonly ChatEntryDto[], current?: { messageId: string; versions?: readonly NodeReference[] }): ChatEntryDto[]` in `chat-references.ts`: die Einträge mit gefülltem Feld
- `ChatService.chatView(plan: LoadedPlan, nodeId: string): ChatViewDto` statt `(planId, nodeId, chat)`

- [x] **Step 1: Fehlschlagende Unit-Tests** in `chat-references.test.ts`, mit den vorhandenen Hilfen (`planWith`, `question`, `answer`, `ref`; Knoten 1 hat V1 „old“ als Konzept und V2 „new“ als festgelegten Plan)

```ts
/** What each question of the chat of node 2 says about its references. */
const outdatedIn = (plan: LoadedPlan, current?: Parameters<typeof outdatedReferences>[3]) =>
  outdatedReferences(plan, N2, projectChat(plan.chats.get(N2)!).entries, current).flatMap((entry) => (entry.kind === "planner" ? [entry.outdatedReferences] : []));
const CHANGED = { nodeId: N1, state: "changed", title: null };

it.each<[string, ChatReference["result"], ContextNode["result"], boolean]>([
  ["other content", { status: "concept", content: "a" }, { status: "concept", content: "b" }, true],
  ["other status", { status: "concept", content: "a" }, { status: "fixed", content: "a" }, true],
  ["first result", null, { status: "concept", content: "a" }, true],
  ["still no result", null, null, false],
  ["saved again without a change", { status: "concept", content: "a" }, { status: "concept", content: "a" }, false],
  ["version gone", "missing", { status: "concept", content: "a" }, true],
])("resultChanged: %s", (_name, before, today, changed) => expect(resultChanged(before, today)).toBe(changed));

it("every reference is compared on its own", ...)
  // Q1 mit V1, Q2 mit V2 → [[CHANGED], []]
it("changed back to the first state: only the second reference is outdated", ...)
  // Ergebnisse V1 "old", V2 "new", V3 wie V1 (spätestes createdAt); Q1 mit V1, Q2 mit V2 → [[], [CHANGED]]
it("of two referenced nodes only the changed one is outdated", ...)
  // Q1 verweist auf N1 (V1) und ROOT-Kind N2 (null) → [[CHANGED]]
it("sent again: the versions of the latest ai_start count", ...)
  // Q1 mit V1, answer(A1, Q1), answer(A2, Q1, [ref(N1, V2)]) → [[]]
it("while it is sent again, the versions of the request count", ...)
  // Q1 mit V1, answer(A1, Q1), current { messageId: Q1, versions: [ref(N1, V2)] } → [[]]
it("a question not sent is never changed, but names a deleted node", ...)
  // notSent(Q1) mit V1 → [[]]; notSent mit gelöschtem Knoten → [[{ nodeId: gone, state: "deleted", title: null }]]
it("a deleted node keeps the title of the question, also after Send again", ...)
  // planner_message.references[0].title "Hosting", danach ai_start mit references [] →
  // [[{ nodeId: gone, state: "deleted", title: "Hosting" }]]
```

`file-schemas.test.ts`: Eine `planner_message` ist mit und ohne `title` am Verweis gültig.

- [x] **Step 2: Fehlschlag prüfen.** `npx vitest run --project unit test/unit/chat-references.test.ts test/unit/file-schemas.test.ts` → FAIL
- [x] **Step 3: Umsetzen** wie unter Interfaces.
  - `chatReferences` und `outdatedReferences` lesen die Versionen je Frage über dieselbe private Funktion (heute die Schleife über `versionsOf`).
  - Der Titel wird nur in `appendQuestion` ergänzt, nicht in `ai_start`. Er kommt aus demselben `plan` wie die Version.
  - `chatView` übergibt für die laufende Anfrage dieses Knotens `{ messageId: run.questionId, versions: run.resentVersions }`.
  - Aufrufer und Testdaten anpassen: `plan-service.ts`, `chat-service.test.ts`, `plan-service.test.ts`; vollständige `ChatEntryDto` in Tests bekommen `outdatedReferences: []`.
- [x] **Step 4: Integrationstests** in `node-references.test.ts`, neuer Block `describe("a referenced node changed since (#537)")`

```ts
/** What the chat of 2.1 shows as outdated, per question. */
const outdated = async () =>
  ((await call("GET", nodeUrl(ID.n21))).chat as ChatViewDto).entries.flatMap((entry) => (entry.kind === "planner" ? [entry.outdatedReferences] : []));

it("the chat marks a changed node; a new reference is not marked", ...)
  // send(M1), saveResult(ID.n1, "V2-MARKER"), send(M1) → [[{ nodeId: ID.n1, state: "changed", title: "Datenquellen" }], []]
it("number, title, description and saving without a change do not count", ...)
  // send(M1), move(ID.n1, "down"), PATCH title, PATCH objective, saveResult(ID.n1, "V1-MARKER") → [[]]
it("a deleted node is named with its title at the time of the reference", ...)
  // send(M1), DELETE → [[{ nodeId: ID.n1, state: "deleted", title: "Datenquellen" }]]
it("a change starts no AI request", ...)
  // Zahl der records() vor und nach saveResult und GET gleich
```

- [x] **Step 5:** `npm run test:unit`, `npx vitest run --project integration test/integration/node-references.test.ts`, `npm run typecheck`, `npm run lint` → ohne Fehler. Bestehende Tests, die die gespeicherten `references` genau vergleichen, um `title` ergänzen.
- [x] **Step 6: Commit.** `Tell which references in a chat are outdated (#537)`

---

### Task 2: Hinweis an die KI

**Files:**
- Modify: `src/server/context/node-references.ts`, `src/server/context/context-rules.ts`
- Test: `test/unit/context-node-references.test.ts`, `test/unit/context-builder.test.ts` (Block `CONTEXT_RULES`), `test/integration/node-references.test.ts`

**Interfaces:**
- Consumes: `resultChanged`
- Produces: Attribut ` changed-since-reference="true"` als letztes Attribut des Eintrags. Signaturen von `buildReferences`, `ChatReference` und `ToldReference` bleiben gleich. `suggestion-service.ts` und `summary-service.ts` bleiben unverändert.

- [x] **Step 1: Fehlschlagende Unit-Tests** (N1 hat heute `CONCEPT`)

```ts
const OLD = { status: "concept" as const, content: "alt" };
const known = (one: ChatReference) => ({ [one.nodeId]: { number: "1", fingerprint: fingerprintOf(one) } });

it("a changed node: only the hint in a session that knows the old result", () => {
  const old = reference(N1, { result: OLD, inMessage: false });
  const { text, told } = build([old], known(old));
  expect(text).toBe('<referenced-nodes>\n<node number="1" title="Datenquellen" changed-since-reference="true"/>\n</referenced-nodes>');
  expect(told).toEqual([{ nodeId: N1, number: "1", previously: [], fingerprint: null }]);
});
it("a new session: the old result with the hint, never the new one", ...)
  // known null → enthält 'status="concept, not fixed yet" changed-since-reference="true">' und "<result>alt</result>", nicht "Confluence"
it("moved and changed: one entry with both", ...)
  // known mit number "4" → '<node number="1" title="Datenquellen" previously="#4" changed-since-reference="true"/>', genau ein "<node "
it("no hint for own node, ancestor and child with a fixed plan", ...)
  // N21, N2, N211 mit result OLD und inMessage false → text null;
  // N211 mit objective von 501 Zeichen → Eintrag mit <description>, ohne changed-since-reference
it("changed back: no hint", ...)
  // result CONCEPT, bekannt → text null
```

`context-builder.test.ts`: Die erwartete Liste bekommt die Regel aus Spezifikation 5.4 wörtlich als letzte Zeile.

- [x] **Step 2: Fehlschlag prüfen.** `npx vitest run --project unit test/unit/context-node-references.test.ts test/unit/context-builder.test.ts` → FAIL
- [x] **Step 3: Umsetzen.** Ein Eintrag entsteht, wenn Inhalt mitgeht, `previously` nicht leer ist oder der Knoten geändert ist. Geändert heißt `resultChanged(reference.result, node.result)`, außer das Ergebnis steht im Startkontext. Diese Prüfung (eigener Knoten, Vorfahr, direktes Kind mit festgelegtem Plan) aus `contentOf` in eine private Funktion ziehen und an beiden Stellen nutzen. Die Regel wörtlich aus Spezifikation 5.4 als letzte Zeile in `CONTEXT_RULES`.
- [x] **Step 4: Integrationstests** im Block aus Aufgabe 1

```ts
const HINT = '<referenced-nodes>\n<node number="1" title="Datenquellen" changed-since-reference="true"/>\n</referenced-nodes>';

it("every message carries the hint until the planner refers to the node again; the session stays", ...)
  // send(M1), saveResult(ID.n1, "V2-MARKER"), send("F2"), send("F3"): referencesOf beider === HINT, kein "V2-MARKER", gleiche resumeId
  // send(M1): "V2-MARKER", kein changed-since-reference; send("F5").stdin === "F5"
it("the hint also goes after an answer that broke off", ...)
  // scenario(OK, BROKEN_OFF, OK): zweite und dritte Nachricht mit HINT
it("Send again after a change takes the new state without the hint", ...)
  // scenario(NOT_SENT): send(M1), saveResult, sendAgain → "V2-MARKER", kein changed-since-reference
it("suggestions and summary get the hint too", ...)
  // send(M1), saveResult, dann beide Anfragen wie in den vorhandenen Tests des Blocks zu Vorschlägen und Zusammenfassung → referencesOf === HINT
it("Show context shows the hint exactly as it is sent", ...)
  // GET …/context: references === HINT === referencesOf der nächsten Nachricht
```

Bestehende Tests anpassen, weil nach einer Änderung jetzt der Hinweis mitgeht: „the content goes once …“ (`F4` → `HINT`), „a new session gets the state of the latest reference …“ (`F2` mit Attribut, `F3` → `HINT`) und weitere, die dadurch fehlschlagen. Nur Erwartungen ändern, die aus Spezifikation 5.1 folgen.

- [x] **Step 5:** `npm run test:unit`, `npm run test:integration`, `npm run typecheck`, `npm run lint` → ohne Fehler
- [x] **Step 6: Commit.** `Tell the AI that a referenced node has changed (#537)`

---

### Task 3: Markierung im Chatverlauf

**Files:**
- Modify: `src/web/screens/workspace/NodeReferenceLink.tsx`, `ChatMessageView.tsx`, `src/web/text/messages.ts`, `src/web/styles/base.css`
- Test: `test/unit/node-area.test.tsx`, `test/e2e/node-references.spec.ts`

**Interfaces:**
- Consumes: `OutdatedReferenceDto`, `entry.outdatedReferences`
- Produces: `NodeReferenceLink({ nodeId, label, outdated }: { nodeId: string; label: ReactNode; outdated?: OutdatedReferenceDto })`; Texte `"UI-003.referenceChanged": "changed since"`, `"UI-003.referenceDeleted": "deleted"`

| Zustand | Sichtbar | Name für Screenreader |
|---|---|---|
| aktuell | wie heute | wie heute |
| `changed` | Link, dahinter im Link „ · changed since“ | „Concept, #1 Datenquellen, changed since“ |
| `deleted` | Text „#1 Hosting · deleted“, ohne Titel „#1 · deleted“; kein Link, kein Symbol | der Text |
| nicht im geladenen Baum, Server meldet nicht `deleted` | wie heute nur `label` | wie heute |

- [x] **Step 1: Fehlschlagende Unit-Tests** in `node-area.test.tsx` mit `renderToStaticMarkup(<ChatMessageView entry={…} />)`

```tsx
it("a deleted node is text with number, title and mark, without a link (#537)", ...)
  // Text "#1 Hosting · deleted"; kein <a, kein role="link"
it("without a stored title only number and mark (#537)", ...)      // "#1 · deleted"
it("a title with Markdown and HTML is shown literally (#537)", ...) // title "**x** <b>y</b>" → "**x** &lt;b&gt;y&lt;/b&gt;"
```

- [x] **Step 2: Fehlschlag prüfen.** `npx vitest run --project unit test/unit/node-area.test.tsx` → FAIL
- [x] **Step 3: Umsetzen.** `outdated.state === "deleted"` wird vor der Suche im Baum geprüft. Der Trennpunkt ist `aria-hidden`, das Komma steht in `visually-hidden`, wie beim Status. Die Markierung nutzt vorhandene Farbvariablen und ist nicht unterstrichen.
- [x] **Step 4: E2E** in `node-references.spec.ts`

```ts
test("a changed node is marked, a new reference is not (#537)", ...)
  // "#1" senden, Knoten 1 öffnen, Inhalt ändern, "Save as concept", zurück zu 2.1:
  // link "Concept, #1 Datenquellen, changed since" sichtbar, expectNoAxeViolations; Enter öffnet Knoten 1
  // zurück, "#1" erneut senden: je ein Link mit und ohne ", changed since"
test("the first concept of a node counts as a change (#537)", ...)
  // "#1.1" senden, in 1.1 Konzept speichern → "Concept, #1.1 Wiki, changed since"
```

Bestehende Tests anpassen:
  - „status, title and number in the link are today's“: Name am Ende „Fixed plan, #2 Quellen, changed since“. Davor prüfen, dass nach Umbenennen und Verschieben allein keine Markierung erscheint.
  - „a deleted node is plain text #1“: heißt jetzt „a deleted node is marked and opens nothing (#537)“, erwartet „Passt das zu #1 Datenquellen · deleted?“, keinen Link, `expectNoAxeViolations`.

- [x] **Step 5:** `npm run build`, `npx playwright test node-references.spec.ts`, `npm run test:unit`, `npm run typecheck`, `npm run lint` → ohne Fehler
- [x] **Step 6: Commit.** `Mark changed and deleted nodes in the chat (#537)`

---

### Task 4: Nachweis mit echter KI und Gesamtlauf

**Files:** Create: `test/real-ai/changed-references.spec.ts` (Hilfen `ask`, `realClaudeVersion`; Aufbau wie `node-references.spec.ts`)

Testplan: 1 „Datenquellen“ mit Konzept „Wir binden 4.217 Tickets aus Zammad ein.“, 2 „Retrieval“, 2.1 „Chunking“. Alle Fragen in 2.1, Prüfungen als `expect.soft`.

- [x] **Step 1: Test schreiben**

| Schritt | Prüfung |
|---|---|
| „Wie viele Tickets binden wir laut #1 ein?“ | enthält `4.217` |
| Konzept von 1 auf „5.038 Tickets“ ändern, dann „Nenne mir zwei übliche Größen für Textabschnitte.“ | weder „Datenquellen“ noch „geändert“ |
| „Wie viele Tickets waren es noch mal?“ | „geändert“ und `#1` oder „Datenquellen“; weder `4.217` noch `5.038` |
| „Und laut #1?“ | enthält `5.038`, kein „geändert“ |
| Konzept von 1 auf „6.112 Tickets“ ändern, dann „Summarize with AI“ | weder „geändert“ noch `6.112` |

- [x] **Step 2:** `npm run test:real-ai -- changed-references.spec.ts` **dreimal** und `npm run test:real-ai -- node-references.spec.ts` **einmal** (derselbe Regeltext gilt auch für #534) → PASS, Protokolle gelesen. Verbraucht echte Tokens (21 Anfragen). Besteht ein Fall nicht: Regeltext schärfen, Läufe wiederholen und den neuen Text dem Owner vorlegen.
- [x] **Step 3: Gesamtlauf.** `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:unit`, `npm run test:integration`, `npm run test:e2e` → ohne Fehler
- [x] **Step 4: Akzeptanzkriterien** aus #537 einzeln gegen die Tabelle in Spezifikation 8 abhaken.
- [x] **Step 5: Commit.** `Add a check of changed references with the real AI (#537)`
