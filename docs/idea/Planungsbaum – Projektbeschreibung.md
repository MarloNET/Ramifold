# Planungsbaum – Projektbeschreibung

Nov 24, 2026 · @Marlon

## Die Idee

Planungsbaum ist ein Werkzeug, mit dem man Software-Vorhaben Ebene für Ebene mit einer KI plant. Jeder Punkt im Plan ist ein eigener Chat, und zwischen den Punkten werden nur die Ergebnisse weitergegeben, nie die Gespräche.

Der Kern ist allgemein und funktioniert für jede Art von Planung. Das Projekt startet aber bewusst als Planungstool für Softwareentwicklung, weil der Nutzen dort am größten ist: Der fertige Plan fließt direkt in die Umsetzung.

## Warum die Idee entstanden ist

Planung spannt sich wie ein Baum auf, Chats mit einer KI sind aber linear. Wer heute ein Feature mit einer KI plant, erlebt meist diesen Ablauf:

1. Man fragt „Wie würdest du Feature X angehen?“ und bekommt Schritte 1 bis 5, alle noch grob.
2. Um Schritt 1 zu vertiefen, gibt es nur zwei schlechte Wege. Im selben Chat weiterzumachen macht ihn lang und unübersichtlich, und frühe Nebenthemen verwässern die Antworten. Ein neuer Chat heißt, alles noch einmal zu erklären.
3. Beim Vertiefen spaltet sich Schritt 1 oft wieder in Unterpunkte auf.
4. Am Ende muss man alles von Hand zusammenführen, damit der ursprüngliche Chat weiß, wie Schritt 1 jetzt im Detail aussieht.

In Teams löst man das längst mit Strukturen wie Epic, Feature und Task. Planungsbaum gibt dieser bewährten Arbeitsweise eine KI-Unterstützung, statt eine neue Methode zu erfinden.

## Warum man das braucht

- **Sauberer Kontext:** Jedes Gespräch bleibt bei seinem Thema und seiner Detailebene.
- **Nichts doppelt erklären:** Unterpunkte kennen automatisch, was oben entschieden wurde.
- **Kein manuelles Zusammenführen:** Ergebnisse fließen von selbst nach oben zurück.
- **Besseres Denken:** Wer Konzepte und Pläne festhalten muss, trennt Brainstorming von Entscheidungen.
- **Konsistenz:** Ändert sich oben etwas, merken die betroffenen Punkte das.
- **Direkter Weg in die Umsetzung:** Der fertige Plan liegt als Dateien im Repo und dient Tickets oder Coding-Agenten als Vorgabe.

## Wie es funktioniert

Ein Vorhaben ist ein Baum aus Knoten. Dazu kommen Querverweise zwischen Zweigen, und über beide Wege fließen nur Ergebnisse.

&#91;embedded content: Baum und Abhängigkeiten am Beispiel Benachrichtigungen\]

Durchgezogene Linien bilden den Baum. Gestrichelte Pfeile sind Abhängigkeiten, über die nur das Ergebnis eines Punkts zu seinem Abnehmer fließt.

### Jeder Knoten hat zwei Teile

- **Einen eigenen Chat** zum Brainstormen, Nachfragen und Konzepte verstehen, mit allem Hin und Her.
- **Ein Ergebnis:** den Auftrag (was hier zu klären ist) und dazu ein **Konzept** (der grobe Stand, noch nicht final) oder einen **festgelegten Plan** (der abgegebene Stand).

### Ablauf

1. Thema anlegen und grob mit der KI besprechen.
2. Die KI leitet aus dem Gespräch Unterpunkte ab, jeder mit einem fertigen Auftrag als Startkontext.
3. Einen Unterpunkt öffnen: Ein neuer Chat startet, der den Kontext von oben schon kennt.
4. Geht es auch dort tiefer, beliebig weiter verzweigen, also 2, 2.1, 2.1.3.
5. Ist ein Punkt durchdacht, fasst die KI den vereinbarten Plan zusammen. Man prüft ihn und legt ihn fest, dann wird er nach oben gemeldet.

### Regeln für den Kontext

- **Nach unten:** Ein Knoten bekommt Auftrag und Konzept oder Plan aller Ebenen darüber, außerdem Titel und Auftrag der Nachbarpunkte. Den Chat der Eltern bekommt er nie.
- **Nach oben:** Festgelegte Pläne der Unterpunkte fließen in den Elternknoten ein, in dessen Chat und in dessen nächste Zusammenfassung.
- **Konzept reicht:** Auch ein noch grobes Elternkonzept geht nach unten, gekennzeichnet als „noch nicht final“.

### Abhängigkeiten quer im Baum

Der Baum bleibt die Grundstruktur. Dazu kommen Querverweise der Form „Dieser Punkt braucht das Ergebnis von Punkt X“.

- Weitergegeben wird nur das Ergebnis von X, nicht sein Chat und nicht seine Ebenen darüber.
- Über diesen Weg gibt es keine Rückmeldung nach oben, und Kreise sind ausgeschlossen.
- Ist X noch nicht festgelegt, steht beim abhängigen Punkt „wartet auf X“. Daraus ergibt sich eine sinnvolle Reihenfolge fürs Planen und Umsetzen.

### Änderungen und Benachrichtigungen

- Ändert sich ein Konzept oder Plan, bekommt der Knoten eine neue Version, und der alte Stand wird gespeichert.
- Benachrichtigt werden alle Punkte darunter und die direkten Abnehmer über Abhängigkeiten. Deren Kinder werden nicht benachrichtigt, damit keine Benachrichtigungsketten entstehen.
- Der betroffene Punkt zeigt Vorher und Nachher. Die KI prüft auf Wunsch, ob er betroffen, teilweise betroffen oder nicht betroffen ist, und macht einen Vorschlag. Danach bespricht man das im Chat oder markiert es als erledigt.

### Ergebnis

Am Ende steht ein vollständiger, konsistenter Plan als Baum. Er wird als Markdown exportiert oder liegt direkt als Dateien im Repo, als Vorgabe für Tickets oder für die Umsetzung mit einem Coding-Agenten wie Claude Code.

## Ausrichtung: allgemeiner Kern, Software als erstes Profil

Der Mechanismus ist nicht softwarespezifisch: Baum, Ergebnis als Schnittstelle, Abhängigkeiten und Benachrichtigungen funktionieren genauso für eine Produkteinführung, eine Abschlussarbeit oder einen Umzug. Das Projekt trennt deshalb einen allgemeinen Kern von austauschbaren Profilen und startet mit dem Profil Softwareentwicklung.

| Schicht | Was dazugehört | Beispiel Softwareentwicklung |
| --- | --- | --- |
| Kern | Knoten, Chat, Konzept und Plan, Kontextregeln, Abhängigkeiten, Versionen, Benachrichtigungen | (enthält nichts über Software) |
| Profil | System-Prompt, Plan-Format, Bezeichnungen der Ebenen, Exportziele | Prompts für technische Planung; Plan mit Datenmodell, Schnittstellen, Akzeptanzkriterien, offenen technischen Fragen; Ebenen Epic, Feature, Task; Export als Repo-Ordner und GitHub Issues |

Warum der Start mit Software:

- **Größter Nutzen:** Der Plan fließt direkt in die Umsetzung. Ein allgemeines Planungstool endet oft als schöne Gliederung und konkurriert mit Notion, Mindmaps und ähnlichen Werkzeugen.
- **Bessere Standards:** Gezielte Prompts und Plan-Formate liefern bessere Ergebnisse als allgemeine Vorgaben.
- **Klare Zielgruppe:** Entwickler, die mit KI planen, verstehen das Tool sofort und tragen als Open-Source-Community bei.

Weitere Profile wie Forschungsprojekt, Event oder Businessplan können später dazukommen, auch aus der Community, ohne dass der Kern geändert werden muss.

## Abgrenzung

Planungsbaum verbindet zwei Ansätze, die es bisher nur getrennt gibt: Gespräche pro Ebene, Ergebnisse als Schnittstelle.

| Ansatz | Was er kann | Was fehlt |
| --- | --- | --- |
| Verzweigbare Chats (z. B. in ChatGPT) | Von jeder Stelle abzweigen | Kontrolliert zurückführen, abgleichen, bei Änderungen benachrichtigen |
| Spec-driven-Development-Tools (z. B. Spec Kit, Task Master) | Specs in Tasks zerlegen, im Repo arbeiten | Offenes, dialogisches Planen pro Ebene |
| Allgemeine Planungstools (z. B. Notion, Mindmaps) | Strukturieren und gliedern | KI-Gespräch pro Punkt, Kontextregeln, Weg in die Umsetzung |

## Technische Richtung und Stand

Planungsbaum wird ein normales Programm, kein Agent-Framework: Die Logik steckt in der Datenstruktur, also im Baum, in den Abhängigkeiten und in den Versionen. Jeder KI-Aufruf baut nur den passenden Kontext zusammen und speichert die Antwort.

- **Daten:** ein Ordner pro Knoten im Repo, etwa mit `auftrag.md`, `konzept.md`, `plan.md` und `chat.jsonl`, versioniert mit Git.
- **App:** eine lokale Web-App (z. B. React oder Svelte mit kleinem Node-Server), optional als Desktop-App mit Tauri.
- **KI:** eigener API-Key, mehrere Anbieter (Claude, OpenAI, lokal über Ollama).
- **Anbindung:** optional ein MCP-Server, damit Coding-Agenten wie Claude Code den Plan beim Umsetzen lesen können.
- **Lizenz:** Open Source.

**Stand:** Ein Prototyp mit Baum, Chat pro Knoten, Konzept und Plan, Kontextregeln, Abhängigkeiten und Benachrichtigungen läuft auf claude.ai. Er dient dazu, den Ablauf an echten Vorhaben zu testen, bevor die Open-Source-Version entsteht.
