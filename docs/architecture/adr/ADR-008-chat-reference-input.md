## ADR-008 – Chat-Eingabefeld mit Verweisen als Link: ProseMirror

- **Slug:** `chat-reference-input`
- **Status:** **angenommen (Owner-Entscheidung 2026-12-30, #535)**
- **Kontext:** #533 und #536: Ein Verweis auf einen Knoten steht schon beim Schreiben als Link mit Statussymbol, Nummer und Titel im Text. Die heutige `<textarea>` kann nur reinen Text zeigen. Eine neue Abhängigkeit ist erlaubt, wenn sie frei lizenziert, gepflegt und mit React 19 nutzbar ist und nur im Chat-Eingabefeld eingesetzt wird (Owner, 2026-12-30). Die Content-Security-Policy aus ADR-007 bleibt unverändert.
- **Optionen** (Größe gzip, selbst gemessen; Ramifolds JavaScript hat heute 257 kB; alle Bausteine MIT, Releases im Dezember 2026):
  1. **ProseMirror** (einzelne Module, ca. 67 kB): stabile 1.x, eigener Knotentyp für den Verweis, Rückgängig als Modul, unabhängig von React. Dropdown und React-Anbindung bauen wir selbst.
  2. Lexical (ca. 120 kB): React-Anbindung und Dropdown-Baustein vorhanden, aber noch 0.x und fast doppelt so groß.
  3. CodeMirror 6 (ca. 89 bis 101 kB): Der Inhalt ist direkt der Markdown-Text. Es schreibt seine Styles aber in ein `<style>`-Element, das `style-src 'self'` blockiert; nötig wären eine Nonce oder Shadow DOM.
  4. Tiptap (ca. 118 kB): setzt auf ProseMirror auf, Verweis-Erweiterung vorhanden; fast doppelte Größe für wenig Ersparnis.
  5. Eigenes `contenteditable`: keine Abhängigkeit, aber Rückgängig, Einfügen und Eingabehilfen müssten wir selbst lösen.
  6. Textfeld mit darübergelegter Darstellung: ausgeschieden. Symbol und Titel stehen nicht im Text, Cursor und Umbruch passen nicht zusammen.
- **Entscheidung:** Option 1. Kleinster Baustein, stabile Schnittstelle, keine Änderung an der Content-Security-Policy.
  - **Verweis:** ein unteilbares Element im Text, das die Knoten-ID trägt. Nummer, Titel, Symbol und Statusfarbe (wie im Baum) kommen aus dem aktuellen Plan.
  - **Speicherform im Versuch:** `[#1](node:<id>)` im Markdown-Text. Es zählt die ID, die Nummer dient nur der Lesbarkeit. Der Entwurf bleibt eine Zeichenkette im `inputStore`. Die endgültige Form legt die Spezifikation fest.
- **Beleg:** Wegwerf-Versuch, nicht übernommen, unter Ramifolds Content-Security-Policy.
  - 15 automatische Tests in Chromium: Dropdown am Cursor, Umwandeln, Escape, Enter und Shift+Enter, Kopieren und Einfügen, Rückgängig, Entwurf, Verschieben und Löschen von Knoten, axe.
  - Echte Tastendrücke in Google Chrome 159 mit Mozc (IBus) und Orca 48.1. Orcas Ansagen wurden als Text mitgelesen, nicht gehört.
  - Lexical, CodeMirror und Tiptap wurden nicht gebaut, sondern nach Paketdaten, Quellcode und gemessener Größe beurteilt.
- **Folgen:** Neue Pakete `prosemirror-model`, `-state`, `-view`, `-history`, `-keymap` und `-commands`; dazu im Versuch rund 370 Zeilen eigener Code. Ihre Lizenztexte, auch die ihrer Abhängigkeiten, gehören in `THIRD_PARTY_NOTICES.md`, weil sie im Oberflächen-Build ausgeliefert werden. Andere Eingabefelder bleiben `<textarea>`. Beim Einbau zu beachten:
  - Eine ausgeschriebene Nummer auch bei Satzzeichen und beim Senden umwandeln (`#1?` und Enter), sonst geht der Verweis verloren.
  - Nach dem Ende einer Eingabehilfe-Komposition erneut suchen. Sonst bleibt das Dropdown nach dem Umwandeln zu, und Enter sendet. `＃１` in voller Breite gilt wie `#1`.
  - Statusmeldungen mit `aria-atomic="false"` und kurz verzögert ausgeben, den Status der Einträge als `aria-description`. Sonst sagt Orca sie nicht an.
  - Jeder neue Verweis ist ein eigener Rückgängig-Schritt.
  - Fremdes HTML nur als reinen Text einfügen. In andere Programme kopiert Ramifold lesbaren Text (`#1 Datenquellen`).
- **Risiken:** ProseMirror hängt im Kern an einem Hauptentwickler und wird auf dessen eigenem Server gepflegt, nicht mehr auf GitHub. NVDA und VoiceOver sind ungetestet. Wörtlich getipptes `[#1](node:…)` würde beim Wiederherstellen eines Entwurfs zum Verweis; die Spezifikation muss das regeln.
- **Umkehrbarkeit:** mittel. Der Entwurf bleibt Text, der Baustein steckt nur im Chat-Eingabefeld. Rückfall laut Owner: Textfeld behalten und den Link nur im Chatverlauf zeigen; das würde #533 und #536 ändern.
