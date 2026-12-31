# Knoten beim Schreiben auswählen und als Link sehen: Technische Spezifikation

- Story: [#536](https://github.com/MarloNET/Ramifold/issues/536), Feature [#533](https://github.com/MarloNET/Ramifold/issues/533)
- Baut auf: [Verweis auf Knoten (#534)](2026-12-31-verweis-auf-knoten-design.md), [Geänderter Knoten (#537)](2026-12-31-geaenderter-knoten-design.md), [ADR-008 (#535)](../../architecture/adr/ADR-008-chat-reference-input.md)
- Stand: **Entwurf, noch nicht freigegeben**

**[Owner]** = vom Owner entschieden (im Gespräch oder im Ticket). **[Festlegung]** = Vorschlag dieser Spezifikation, wird mit ihr freigegeben.

## 1. Ziel und Warum

Der Planer sieht schon beim Schreiben, auf welchen Knoten er verweist. Heute wird `#1` erst beim Senden zum Verweis, und wer ein GitHub-Issue meint, muss `\#1` schreiben.

**Ziele**
- Ein Verweis steht vor dem Senden als Link mit Symbol, Nummer und Titel im Text.
- Der Link hängt am Knoten, nicht an der Nummer.
- Der Planer kann einen Verweis mit Escape ablehnen.

**Nicht im Umfang**
- Verweise in Beschreibungen oder Ergebnissen, mehrere Knoten auf einmal auswählen
- Formatierung (fett, Listen) im Eingabefeld: Es bleibt ein Feld für Markdown-Text.
- Baumänderungen an andere offene Fenster melden
- Entwürfe über ein Neuladen der Seite hinaus behalten

**Darf nicht passieren**
- Eine mit Escape abgelehnte Stelle geht als Verweis mit.
- Enter übernimmt einen anderen Knoten als den ausgeschriebenen.
- Text geht verloren, wenn das Senden scheitert.

## 2. Lösungswege und Entscheidung

Das Feld selbst ist mit ADR-008 entschieden: ProseMirror. Offen war, wie sich der Entwurf Links und Escape-Stellen merkt.

| Weg | Bewertung |
|---|---|
| **A: Dokument als JSON im `inputStore`** | **Vom Owner gewählt.** Links und Escape-Stellen sind eindeutig, der Store bleibt unverändert. Nachteil: Rückgängig reicht nicht über einen Knotenwechsel zurück. |
| B: Markdown-Text wie im Versuch | Lesbar, aber wörtlich getipptes `[#1](node:…)` und Escape-Stellen brauchen Maskierung, und der Titel gelöschter Knoten fehlt. |
| C: Editor-Zustand im Speicher | Rückgängig bliebe erhalten, braucht aber einen zweiten Speicher neben dem `inputStore`. |

## 3. Schreiben

```text
        ┌────────────────────────────┐
        │ ◐ #1    Datenquellen       │ ← ausgewählt
        │ ○ #1.1  Wiki               │
        │ ● #3    Phase 1 abnehmen   │
        └────────────────────────────┘
Message
┌──────────────────────────────────────┐
│ Passt das zu #1|              [Send] │
└──────────────────────────────────────┘
nach Enter:  Passt das zu ◐ #1 Datenquellen|
```

### 3.1 Wo ein Verweis möglich ist

Es gelten die Regeln aus #534, 3.1, unverändert: Davor kein Wortzeichen und keines der Zeichen `/ & # ! \`, nicht in Code, Links oder HTML. Dieselben Regeln entscheiden über Dropdown, automatisches Umwandeln und Senden. `＃１` in voller Breite gilt wie `#1`.

### 3.2 Dropdown

- Es öffnet sich beim Tippen von `#` und wieder, wenn der Planer hinter einem nicht abgelehnten `#` weitertippt oder löscht, z. B. von `#1.` zurück zu `#1`. **[Festlegung]** Cursor bewegen, Klicken, Einfügen und Rückgängigmachen öffnen es nicht. Es steht am `#`, über der Zeile, und bleibt im Fenster.
- Es zeigt Statussymbol, Nummer und Titel aller Knoten mit Nummer, auch des eigenen. Der Wurzelknoten hat keine Nummer und fehlt. Lange Listen scrollen.
- **Filter:** Die Nummer beginnt mit der Eingabe, oder der Titel enthält sie. Groß- und Kleinschreibung zählt nicht.
- **Reihenfolge:** erst Treffer nach Nummer, dann Treffer nach Titel, jeweils wie im Baum. Sonst stünde bei `#3` ein Knoten „1 Phase 3“ oben. **[Owner]** Der erste Eintrag ist vorausgewählt.
- **Ausnahme:** Ist die Eingabe nur eine Nummer und passt sie nur zu Titeln, ist nichts vorausgewählt. Beispiel: `#12` meint ein GitHub-Issue, Knoten 12 gibt es nicht, aber Knoten 3 heißt „Phase 12“. Enter sendet dann `#12` als Text, mit Pfeil runter oder Klick bleibt der Titel wählbar. **[Festlegung]**
- **Kein Treffer:** Das Dropdown zeigt „No matching node“. **[Owner]**

| Taste bei offenem Dropdown | Wirkung |
|---|---|
| Pfeil hoch/runter | Auswahl bewegen, am Ende von vorn |
| Enter, Klick auf einen Eintrag | übernehmen, sendet nicht |
| Enter ohne Treffer oder ohne ausgewählten Eintrag | sendet normal, ohne Treffer **[Owner]** |
| Escape | abbrechen (3.4); schließt sonst nichts |
| Shift+Enter | Zeilenumbruch, Dropdown zu |
| Tab | Dropdown zu, Fokus geht weiter |

- Es schließt sich auch, wenn das Feld den Fokus verliert, wenn direkt nach `#` ein Leerzeichen kommt (`# Überschrift`) und wenn die Eingabe ein Leerzeichen enthält und kein Knoten passt.
- Nach dem Übernehmen steht der Cursor direkt hinter dem Link. Es wird kein Leerzeichen eingefügt, damit `?` direkt folgen kann. **[Festlegung]**

### 3.3 Ausgeschriebene Nummer

| Eingabe | Ergebnis |
|---|---|
| `#1` und Leerzeichen oder Shift+Enter | wird zum Link, das Leerzeichen bzw. der Umbruch bleibt |
| `#1?` und Leerzeichen | wird zum Link, das Satzzeichen bleibt |
| `#1?` und Enter | wird zum Link und geht sofort mit |
| `#1.` und Enter, ohne Knoten 1.1 | wie `#1?`: Das Dropdown ist zu und meldet nicht „No matching node“ |
| `#2.` und Enter, es gibt 2.1 | Knoten 2 steht oben, dann 2.1 usw. Das erste Enter macht `#2` zum Link und behält den Punkt, das zweite sendet **[Owner]** |
| `#99` ohne passenden Knoten | bleibt Text |
| Eingefügter Text mit `#1` | wird sofort zum Link **[Owner]** |

Beim Senden wandelt das Feld auch alle übrigen passenden Nummern um, z. B. wenn der Planer nach `#1` weggeklickt hat.

### 3.4 Escape und Rückgängig

- Escape macht genau diese Stelle zu normalem Text, auch wenn der Planer dort weitertippt. Ein neues `#1` weiter hinten öffnet das Dropdown wieder. **[Owner]**
- Wird das `#` gelöscht und neu getippt, zählt es als neu.
- Jeder neue Link ist ein eigener Rückgängig-Schritt. Strg+Z stellt den getippten Text wieder her, und dieser bleibt Text wie nach Escape. **[Owner]**

### 3.5 Link im Text

- Aussehen wie der Link im Chatverlauf: Statussymbol in der Farbe des Baums, Nummer, Titel. Alles kommt aus dem geladenen Baum und folgt ihm sofort.
- Der Link ist unteilbar. Rücktaste direkt dahinter und Entf direkt davor löschen ihn ganz. Pfeiltasten können ihn markieren. **[Owner]**
- Ein Klick markiert ihn und öffnet den Knoten nicht. **[Owner]**
- **Knoten gelöscht:** `#1 Datenquellen · deleted`, ohne Statussymbol, wie im Chatverlauf. Nummer und Titel sind die vom Einfügen des Links.

### 3.6 Kopieren und Einfügen

- Innerhalb des Chatfelds bleiben Links beim Kopieren und Ausschneiden Links, auch in den Chat eines anderen Knotens. **[Owner]**
- Gibt es den Knoten im aktuellen Plan nicht, z. B. nach dem Einfügen in ein anderes Vorhaben, wird der Link zu Text. Dieser gilt wie nach Escape abgelehnt, sonst würde `#1` dort auf einen fremden Knoten zeigen. **[Festlegung]**
- Mit Escape abgelehnte Stellen bleiben beim Kopieren innerhalb des Chatfelds abgelehnt. **[Festlegung]**
- In andere Programme geht lesbarer Text: `#1 Datenquellen`. **[Owner]**
- Fremder Inhalt kommt als reiner Text herein, Umbrüche und Leerzeichen bleiben. **[Owner]**

## 4. Senden

### 4.1 Was gesendet wird

Anfrage und Server bleiben wie in #534: Text mit `[#1](node:<ID>)` und die Liste `references`. Die Nummer in der Markierung ist die aus dem geladenen Baum.

- Eine mit Escape abgelehnte Stelle geht als `#1` ohne Verweis mit.
- Steht vor einem Link `!` oder `\`, wird dazwischen ein Leerzeichen gesendet. Markdown würde den Link sonst als Bild oder Text lesen. **[Festlegung]**
- Steht ein Link beim Senden in Code, in einem getippten Markdown-Link oder in HTML, z. B. weil der Planer nachträglich Backticks setzt, geht er als Text `#1` ohne Verweis mit. **[Festlegung]**
- Nach `202` leert sich das Feld nur, wenn sich der Entwurf seit dem Senden nicht geändert hat, wie heute.

### 4.2 Gelöschter Knoten im Entwurf [Owner]

Ist der Knoten im geladenen Baum nicht mehr vorhanden, wird nichts gesendet. Der Text bleibt, und über dem Feld steht (neu, MSG-019):

> Your message was not sent. It refers to a deleted node. Remove the reference and send it again.

Geprüft wird nach den heutigen Sperren (leer, nur lesen, Server aus, laufende KI-Anfrage). Der Hinweis verschwindet wie MSG-003 mit der nächsten KI-Aktion oder beim Knotenwechsel.

### 4.3 Änderung in einem anderen Fenster

Wie heute lehnt der Server mit `409 reference_outdated` ab, der Text bleibt, und der Baum lädt neu. Danach zeigt der Link die neue Nummer oder „deleted“. Ramifold sendet **nicht** automatisch noch einmal. **[Owner]** MSG-018 heißt künftig:

> Your message was not sent. A node you refer to was moved or deleted in another window. The tree is up to date now. Check the references in your message and send it again.

## 5. Entwurf

- Der Entwurf bleibt eine Zeichenkette unter `chatInputKey` im `inputStore`, jetzt mit dem ProseMirror-Dokument als JSON. Es enthält Zeilen, Text, Links (`nodeId`, `number`, `title`) und die Escape-Markierung am `#`.
- Ein leeres Feld wird als `""` abgelegt. Sonst fragt das Fenster beim Schließen nach, obwohl nichts im Feld steht.
- „Leer“ für „Send“ heißt wie heute: nur Leerraum. Ein einzelner Link ist nicht leer.
- Das Feld übernimmt Änderungen des Stores, die nicht von ihm selbst kommen. Beispiel: senden, Knoten wechseln, zurückkommen, dann erst kommt `202` und leert den Entwurf.
- Es gibt keine Migration, weil Entwürfe ein Neuladen nicht überstehen.

**Keine Änderung** an Chatdatei, `sessions.json`, API und Server.

## 6. Barrierefreiheit

- Das Feld bleibt ein mehrzeiliges Textfeld mit dem Namen „Message“ und dem Hinweis darunter. Der Hinweis heißt künftig „Enter sends, Shift+Enter adds a line, # refers to a node.“ **[Festlegung]**
- Das Dropdown ist eine Listbox. Der Fokus bleibt im Feld, der aktive Eintrag wird über `aria-activedescendant` angesagt, sein Status als `aria-description`.
- Statusmeldungen: kein Treffer, Link hinzugefügt, markiert, entfernt. Beim Markieren gehören Status bzw. „deleted“ dazu. Sie stehen in einem Bereich mit `aria-atomic="false"` und kommen leicht verzögert (Ergebnis aus ADR-008).
- Der Link hat den gleichen Namen wie im Chatverlauf, z. B. „Concept, #1 Datenquellen“.
- Geprüft wird automatisch (axe, Rollen und Namen) und von Hand mit Orca in Google Chrome. NVDA und VoiceOver bleiben ungetestet, weil Ramifold nur Linux unterstützt.

## 7. Architektur und betroffene Stellen

- **Neue Pakete** (ADR-008): `prosemirror-model`, `-state`, `-view`, `-history`, `-keymap`, `-commands`. Sie stehen wie React unter `devDependencies`, weil sie in den Oberflächen-Build eingehen. Zusammen ca. 67 kB gzip.
- **Content-Security-Policy** bleibt unverändert. Das Stylesheet von ProseMirror kommt in den Build.
- **Eingabehilfen:** Während einer Komposition löst Enter nichts aus. Nach ihrem Ende wird erneut nach `#` gesucht (ADR-008).
- Der Versuch liegt noch lokal unter `Ramifold-issue-535/spike-535`, ist aber nicht eingecheckt. Er darf als Vorlage dienen. Abweichend davon gilt: Entwurf als JSON (5), kein Leerzeichen nach dem Übernehmen (3.2), Schließen bei `# ` (3.2), Reihenfolge der Treffer (3.2), Umwandeln beim Einfügen (3.3).

| Stelle | Änderung |
|---|---|
| `src/web/screens/workspace/` (neu) | Eingabefeld, Dokumentmodell, Dropdown |
| `ChatComposer.tsx` | neues Feld statt `<textarea>`, Prüfung auf gelöschte Knoten |
| `mark-references.ts` | Erkennung auch beim Schreiben und Einfügen nutzbar, ohne zweite Regel |
| `NodeReferenceLink.tsx` | Symbol, Nummer und Titel mit dem Link im Feld teilen, ohne Klick |
| `plan-view-store.ts`, `Banner.tsx`, `messages.ts` | MSG-019, neuer Text für MSG-018, Hinweiszeile, Ansagen |
| `base.css` | Feld wächst wie heute von 2 bis 6 Zeilen, Dropdown |
| `package.json`, `THIRD_PARTY_NOTICES.md`, `package-json.test.ts` | Pakete und Lizenztexte, auch die der Abhängigkeiten |
| bestehende E2E-, Perf- und Real-AI-Tests | Feld ist kein `<textarea>` mehr, `toHaveValue` und `inputValue` gehen nicht |

## 8. Tests

U = Unit, E = E2E im Browser, H = von Hand

| Akzeptanzkriterium aus #536 | Nachweis |
|---|---|
| `#` öffnet das Dropdown mit Symbol, Nummer, Titel | E |
| Filtern nach Nummer oder Titel | U: Filter und Reihenfolge, auch `3` bei „1 Phase 3“; E: `#12` und Enter bei „3 Phase 12“ sendet Text |
| Auswahl steht als Link im Text | E: Maus und Tastatur |
| Gleiche Farbe wie im Baum | E: berechnete Farbe in Baum, Dropdown und Link, je Status |
| Nummer und Leerzeichen wird zum Link | E |
| `#1?` und sofort senden | E: Anfrage enthält den Verweis; auch `#1.` und `#2.` mit und ohne Unterknoten |
| Escape: Text, kein Verweis | E: Anfrage ohne Verweis, auch nach Knotenwechsel; zweites `#1` wird zum Link |
| Enter übernimmt und sendet nicht | E |
| Entwurf mit Links nach Knotenwechsel | E |
| Nummer verschoben: neue Nummer, selber Knoten | E: im selben und in einem anderen Fenster |
| Tastatur und Screenreader | E: axe, Rollen, Namen, Ansagen; H: Orca |
| Kein Treffer | E: Hinweis, weiterschreiben, Enter sendet |
| Gelöschter Knoten im Entwurf | E: „deleted“, MSG-019, keine Anfrage; nach dem Entfernen wird gesendet |

**Dazu**
- U: Dokument in Anfragetext und zurück aus JSON; wörtlich getipptes `[#1](node:…)`; `!` und `\` vor einem Link; Link in Code; leeres Feld ergibt `""`
- E: Rückgängig und Wiederholen, danach senden; Kopieren, Ausschneiden, Einfügen, auch mit abgelehnten Stellen, gelöschten Knoten und in ein anderes Vorhaben; fremdes HTML; `# Überschrift` und Enter; simulierte japanische Eingabe; Text, der während des Sendens getippt wird; Knotenwechsel, bevor `202` kommt; keine CSP-Meldung in der Konsole
- H: Mozc

## 9. Risiken

- **Viele bestehende Tests** greifen auf das Feld zu. Ein Testhelfer für den Feldinhalt hält die Änderung klein.
- **ProseMirror** hängt im Kern an einem Hauptentwickler (ADR-008).
- **Text aus dem Chatverlauf:** Kopiert der Planer dort `#1 Datenquellen` und fügt es ein, wird `#1` zum Link, und der Titel steht dahinter noch einmal. Das ist sofort sichtbar und wird vorerst hingenommen.
- **Rückfall** laut ADR-008: Textfeld behalten und den Link nur im Chatverlauf zeigen.

## 10. Dem Umsetzenden überlassen

Namen und Schnitt der Dateien, Bauweise der ProseMirror-Plugins, genaue Texte der Ansagen, Größe und Aussehen des Dropdowns im bestehenden Stil, Aufteilung in Schritte.
