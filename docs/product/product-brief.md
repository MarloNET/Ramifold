# Product Brief – Ramifold

Version: v0.3 | Status: Approved | Verantwortlich: Product Discovery | Datum: 2026-12-03
Recherche: product-research v0.2 (unverändert, `docs/product/product-research.md`)
Grundlage: freigegebener Brief v0.2 (`docs/product/product-brief.md`, Commit af886be), Brainstorming mit dem Owner MAR-1869 (Fragekarten 5633ed63, 2a137858, 31b88d94, e690e5ff, 6441b951, bdb98ad4, 1324fb9e, 38f48f10, ff3c1cf2), Zusammenfassung MAR-1944

Kennzeichnung: **[Owner]** = vom Owner entschieden; **[Vorschlag]** = Vorschlag von Product Discovery, wird mit der Freigabe des Briefs bestätigt; **[offen]** = noch zu klären.

**Änderungen gegenüber v0.2** (Ergebnis des Brainstormings MAR-1869; Slice 0.1 bleibt unverändert):
- **Leitbild für das Planen** ergänzt: oben grob anfangen, unten Details ausarbeiten, oben nachziehen (Abschnitt 5).
- **Kontextregeln geändert:** jeder Knoten kennt die Gliederung des ganzen Baums; Konzepte der Kinder fließen als „vorläufig“ in die Chats des Elternknotens; Konzepte als Quelle einer Abhängigkeit fließen als „vorläufig“ mit (Abschnitt 5).
- **Abhängigkeiten:** Hauptweg ist der KI-Vorschlag quer durch den Baum, den der Planer bestätigt; von Hand geht auch (Abschnitte 5 und 6, UC-06).
- **KI ändert auf Zuruf** vorgezogen von „später“ nach 0.2; die Leitplanke „KI ändert nichts ohne Bestätigung“ bleibt unverändert und ist präzisiert (Abschnitte 5, 6 und 7, UC-12).
- **Abgleich nach oben** ab 0.3: Auch der direkte Elternknoten bekommt Vorher/Nachher (Abschnitte 5 und 6, UC-07).
- **Roadmap neu sortiert:** 0.2 Verweise, Gliederung, KI ändert auf Zuruf; 0.2b Abhängigkeiten; Verschieben und Dazwischen-Einfügen nach „später“ (Abschnitte 8, 9, 12 und 13).

Änderungen v0.1 → v0.2: siehe Brief v0.2 (Commit af886be).

## 1. Produktvision und Wertversprechen

Ramifold ist ein Open-Source-Werkzeug, mit dem Entwickler größere Software-Vorhaben **Ebene für Ebene mit einer KI planen**. Jeder Punkt im Plan hat eigene Chats. Zwischen den Punkten fließen nur **Ergebnisse** (Auftrag, Konzept, festgelegter Plan) und die **Gliederung** des Baums, nie die Gespräche. Am Ende liegt ein konsistenter Plan als Dateien im Repo und dient Coding-Agenten oder Tickets als Vorgabe.

**Wertversprechen:** Wer heute ein mehrstufiges Vorhaben mit einer KI plant, muss zwischen einem langen, verwässerten Chat und dem ständigen Neu-Erklären in neuen Chats wählen und am Ende alles von Hand zusammenführen. Ramifold nimmt beides ab: Jeder Chat bleibt bei seinem Thema, kennt automatisch die Entscheidungen darüber und den Aufbau des ganzen Plans, kann gezielt auf Ergebnisse anderer Punkte verweisen, und festgelegte Pläne fließen von selbst zurück nach oben. Die KI im Knoten arbeitet über den Coding-Agenten des Nutzers und behält dessen Tools und Skills (z. B. Web-Recherche, Codebasis lesen).

Langfristig: allgemeiner Planungskern mit austauschbaren Profilen; Software ist das erste und vorerst einzige Profil.

## 2. Problem und Zielgruppe

Unverändert gegenüber v0.1.

**Problem:** Planung verzweigt sich wie ein Baum, KI-Chats sind linear. Folgen: Context Rot in langen Chats, wiederholtes Erklären, manuelles Zusammenführen, und Pläne, die nach Änderungen inkonsistent werden.

**Primäre Zielgruppe [Owner]:** einzelne Entwickler, die mit Coding-Agenten (z. B. Claude Code) arbeiten und Vorhaben planen, die über ein einzelnes Feature hinausgehen. Erster Nutzer ist der Owner; erstes Vorhaben: „Eigenes produktives RAG“.

**Sekundär (später):** die Open-Source-Community dieser Entwickler; kleine Teams, die über Git gemeinsam an einem Plan arbeiten.

**Heutige Alternativen:** Plan-Modus des Coding-Agenten, verzweigbare Chats, Spec-Tools (Spec Kit, OpenSpec, Kiro), Hamster, manuell gepflegte Markdown-Dokumente und mehrere Chatfenster.

## 3. Marktumfeld und Wettbewerb

Unverändert gegenüber v0.1 (Details und Quellen: `product-research` v0.2). Am nächsten ist Hamster (SaaS, feste Ebenen); Spec Kit und andere Spec-Tools sind flach; native Plan-Modi liefern einen Plan pro Session; verzweigbare Chats haben keine Ergebnis-Artefakte und keinen Rückfluss.

**Differenzierung:** (1) Vererbt werden Ergebnisse statt Chats, (2) festgelegte Pläne fließen nach oben zurück, (3) die KI prüft Änderungen über Zweige hinweg. **Positionierung [Vorschlag, bestätigt mit v0.1]:** vorgelagerter Planer vor Coding-Agent und Spec-Tools, kein weiteres Spec-Framework.

**Marktrisiken:** Wettbewerber ergänzen Chat pro Knoten und Rückfluss; Plan-Modi werden „gut genug“; Overhead-Vorwurf bei tiefen Bäumen; Nutzungsbedingungen der Agent-Anbieter ändern sich häufig.

## 4. Ziele und Nicht-Ziele

| ID | Ziel |
|---|---|
| GOAL-01 | Ein Entwickler plant ein mehrstufiges Vorhaben, ohne Kontext neu erklären oder Ergebnisse von Hand zusammenführen zu müssen. |
| GOAL-02 | Jeder Planungspunkt trennt Brainstorming (Chat) von Entscheidung (festgelegter Plan); der Gesamtplan ist nachvollziehbar. |
| GOAL-03 | Der Plan bleibt bei Änderungen konsistent: Betroffene Punkte werden erkannt und abgeglichen, nach unten, quer und eine Ebene nach oben. *(geändert: Richtungen ergänzt)* |
| GOAL-04 | Der fertige Plan fließt ohne Medienbruch in die Umsetzung (Dateien im Repo, Coding-Agent, Tickets). |
| GOAL-05 | Die KI im Knoten kann die Tools und Skills nutzen, die der Nutzer aus seinem Coding-Agenten kennt (z. B. Web-Recherche). |
| GOAL-06 | Der Nutzer behält die Kontrolle über seine Daten und seinen Plan: Open Source, lokal, keine Ramifold-Cloud, keine Änderung ohne seine Bestätigung. |

**Nicht-Ziele** (unverändert): Ramifold setzt nicht selbst um (kein Agent-Framework, keine Orchestrierung); kein Projektmanagement-Tool; kein eigenes Spec-Framework; kein SaaS, keine Benutzerkonten; keine Echtzeit-Zusammenarbeit (Teilen höchstens über Git); weitere Profile erst, wenn sich das Software-Profil bewährt hat.

## 5. Produktbild

**Leitbild für das Planen (neu) [Owner]:** oben grob anfangen (top-down: Ziel, grobe Aufteilung, Rahmen), unten die Details ausarbeiten (bottom-up: Kosten, Machbarkeit, Haken), dann oben nachziehen. Die Kontextregeln unten sind auf dieses Hin und Her ausgelegt.

**Rollen:**
- **Planer** (der Nutzer): legt Vorhaben an, baut den Baum, führt die Chats, legt Pläne fest, entscheidet über jede Änderung.
- **KI im Knoten:** führt die Chats eines Knotens, schlägt Unterpunkte, Abhängigkeiten und Zusammenfassungen vor, ändert Konzept und Planentwurf auf Zuruf (mit Bestätigung), prüft Auswirkungen von Änderungen. Läuft zuerst über den Coding-Agenten des Nutzers [Owner], später auch über einen eigenen API-Key.
- **Coding-Agent als Leser** (später): liest den festgelegten Plan beim Umsetzen.

**Fachbegriffe und Objekte:**
- **Vorhaben:** Wurzel eines Baums; gehört zu genau einem **Projektordner** (Repo) und nutzt ein Profil. In 0.1 wird der Ordner beim Start angegeben; Auswahl in der Oberfläche später.
- **Knoten:** Punkt im Baum mit Titel, **Auftrag** und **Status** (offen, Konzept, Plan). Hat genau einen Elternknoten (außer der Wurzel) und beliebig viele Kinder. Die **Nummer** (2, 2.1, 2.1.3) zeigt die aktuelle Position und ändert sich beim Verschieben oder Einfügen (später); Verweise und Abhängigkeiten hängen am Knoten selbst, nicht an seiner Nummer [Owner].
- **Gliederung (neu) [Owner; ab 0.2]:** der ganze Baum mit Nummer, Titel und Status jedes Knotens. Jeder Knoten kennt sie, z. B. weiß 2.1.3, was Knoten 4 ist.
- **Chat:** gehört zu genau einem Knoten; ein Knoten hat **einen oder mehrere Chats** [Owner-Idee, Vorschlag; in 0.1 genau einen Chat, mehrere später]. Jeder Chat bekommt den aktuellen Kontext des Knotens (siehe Kontextregeln). Chats werden nie an andere Knoten oder andere Chats weitergegeben.
- **Ergebnis:** gehört zu einem Knoten; ist **Konzept** (grob, „vorläufig“) oder **festgelegter Plan**. Jede Änderung erzeugt eine neue **Version**; alte Versionen bleiben erhalten. Festlegen kann nur der Planer [Owner].
- **Material** [Owner-Idee, Vorschlag; später]: Datei (Dokument, Bild), die an einen Knoten gehängt ist, z. B. eine Skizze oder ein eigenes Zusatzdokument. Liegt im Projektordner (verknüpft oder beim Anhängen dorthin kopiert) und gehört zum Kontext des Knotens.
- **Verweis** [Owner; ab 0.2]: Der Planer nennt im Chat einen anderen Knoten (z. B. `#2.3.1`); die KI bekommt dann dessen Auftrag und aktuelles Ergebnis. Einmalig und ausdrücklich; keine Abhängigkeit, keine Benachrichtigung.
- **Änderung auf Zuruf (geändert, vorher „Änderungsvorschlag … später“) [Owner; ab 0.2]:** Der Planer bittet im Chat um eine Änderung, z. B. „ergänze im Konzept die Kosten“. Die KI ändert Konzept oder Planentwurf des eigenen Knotens gezielt und zeigt Vorher/Nachher; übernommen wird erst per Klick des Planers.
- **Abhängigkeit (geändert) [Owner; ab 0.2b]:** „Knoten A braucht das Ergebnis von Knoten X“, quer im Baum; keine Kreise. **Hauptweg ist der KI-Vorschlag:** Die KI schlägt Abhängigkeiten quer durch den ganzen Baum vor, wenn sie Unterpunkte vorschlägt, und auf Knopfdruck, nicht automatisch beim Festlegen. Vorschläge kommen mit Begründung; der Planer übernimmt oder lehnt ab, Abgelehntes bleibt einsehbar und lässt sich zurückholen. Von Hand anlegen geht auch. Solange X nicht festgelegt ist, zeigt A „wartet auf X“; das ist eine Anzeige, keine Sperre.
- **Benachrichtigung (geändert):** entsteht, wenn sich ein festgelegter Plan ändert; geht an alle Nachkommen, an die direkten Abnehmer über Abhängigkeiten und, neu, an den **direkten Elternknoten** [Owner; ab 0.3]. Zeigt Vorher und Nachher; die KI schätzt ein (betroffen / teilweise / nicht betroffen, beim Elternknoten: Widerspruch zum Rahmen ja oder nein); der Planer entscheidet. Nach oben nur eine Ebene pro Schritt: Weiter oben kommt die Änderung erst an, wenn der Elternknoten neu festgelegt wird [Owner].
- **Profil:** System-Prompts, Planformat, Bezeichnungen der Ebenen und Exportziele (Software: Epic, Feature, Task).
- **Export:** der Plan als Markdown bzw. Ordnerstruktur im Repo, später als Tickets und für Coding-Agenten lesbar.

**Kontextregeln (Kern des Produkts):**
- **Gliederung (neu) [Owner; ab 0.2]:** Jeder Knoten bekommt die Gliederung des ganzen Baums (Nummer, Titel, Status); keine Ergebnisse, keine Chats, keine Aufträge anderer Knoten außer denen der Vorfahren und Geschwister.
- **Nach unten:** Ein Knoten bekommt Auftrag und Ergebnis aller Vorfahren sowie Titel und Auftrag seiner Geschwister; Material der Vorfahren nur als Verweis (Name, Ort), den die KI bei Bedarf liest. [Vorschlag für Material]
- **Im Knoten:** Jeder Chat bekommt Auftrag, aktuelles Ergebnis und Material des eigenen Knotens. [Vorschlag]
- **Nach oben (geändert):** Festgelegte Pläne der Kinder fließen in Chats und nächste Zusammenfassung des Elternknotens. Konzepte der Kinder fließen, als „vorläufig“ markiert, nur in die Chats des Elternknotens, nicht in seine Zusammenfassung [Owner; ab 0.2b]. Legt der Planer den Elternknoten fest, während Kinder nur Konzepte haben, kommt ein Hinweis, keine Sperre.
- **Quer:** Über einen Verweis nur auf ausdrücklichen Wunsch, über eine Abhängigkeit das Ergebnis von X; nie Chats. **Neu [Owner; ab 0.2b]:** Hat X nur ein Konzept, fließt es als „vorläufig“ mit; beim Festlegen von A kommt ein Hinweis (keine Sperre), und der Plan von A bleibt markiert, bis X festgelegt ist.

**Kernablauf:** Projektordner wählen, Vorhaben anlegen und grob besprechen → KI schlägt Unterpunkte mit Auftrag und mögliche Abhängigkeiten vor → Unterpunkt öffnen; seine Chats kennen den Kontext von oben und die Gliederung, Verweise ergänzen ihn → Konzept im Chat erarbeiten und die KI auf Zuruf ändern lassen → Plan prüfen und festlegen → Plan fließt nach oben; der Elternknoten wird bei Bedarf nachgezogen → bei Änderungen werden Betroffene benachrichtigt und abgeglichen → Export in die Umsetzung.

**Beispiel:** Vorhaben „Eigenes produktives RAG“. Kinder: 1 Datenquellen und Ingestion, 2 Retrieval (2.1 Chunking, 2.2 Embedding-Modell, 2.3 Reranking), 3 Evaluation, 4 Betrieb und Kosten. Beim Vorschlagen der Unterpunkte schlägt die KI vor: „4 braucht 2, weil die Kosten vom Embedding-Modell abhängen“; der Planer übernimmt, 4 zeigt „wartet auf 2“. Im Chat von 2.2 recherchiert die KI Embedding-Modelle im Web; sie kennt Auftrag und Ergebnis von 2 und der Wurzel und aus der Gliederung, dass es „4 Betrieb und Kosten“ gibt. Der Planer schreibt „passt das zu `#1`?“, und die KI bezieht den Plan von 1 ein. Danach: „ergänze im Konzept die Kosten pro Monat“; die KI zeigt Vorher/Nachher, der Planer übernimmt per Klick und legt 2.2 fest. Knoten 2 bekommt Vorher/Nachher; die KI meldet: „passt nicht zum Budgetrahmen von 2“, der Planer zieht 2 nach (ab 0.3).

## 6. Zentrale Use Cases

- **UC-01** Projektordner angeben, Vorhaben anlegen und grob mit der KI besprechen.
- **UC-02** Unterpunkte von der KI ableiten lassen, jeweils mit Auftrag; Unterpunkte anpassen.
- **UC-03** Einen Unterpunkt öffnen und vertiefen (später auch in mehreren Chats); jeder Chat kennt Auftrag und Ergebnisse von oben und (ab 0.2) die Gliederung des ganzen Baums.
- **UC-04** Im Knoten-Chat Tools und Skills nutzen (z. B. Web-Recherche, Codebasis lesen).
- **UC-05** Plan zusammenfassen lassen, prüfen, festlegen; der Plan fließt in den Elternknoten zurück.
- **UC-06 (geändert, 0.2b)** Abhängigkeiten von der KI vorschlagen lassen (beim Vorschlagen von Unterpunkten und auf Knopfdruck, quer durch den Baum), übernehmen oder ablehnen und Abgelehntes zurückholen; Abhängigkeiten auch von Hand anlegen; sehen, worauf ein Punkt wartet und ob er auf einem Konzept aufbaut.
- **UC-07 (geändert, 0.3)** Auf eine Änderung reagieren: Vorher/Nachher sehen, KI-Einschätzung, klären oder als erledigt markieren; auch als Elternknoten, wenn ein Kind neu festgelegt wurde.
- **UC-08** Den Plan exportieren bzw. im Repo ablegen und einem Coding-Agenten oder Tickets als Vorgabe geben.
- **UC-09** Den Baum umbauen: Knoten ein- und ausklappen (0.1), dazwischen einfügen und verschieben (geändert: später).
- **UC-10 (später)** Material (Dokument, Bild) an einen Knoten hängen, damit die KI es kennt.
- **UC-11 (0.2)** Im Chat auf einen anderen Knoten verweisen (z. B. `#2.3.1`), damit die KI dessen Ergebnis einbezieht.
- **UC-12 (geändert, 0.2)** Die KI im Chat bitten, Konzept oder Planentwurf des Knotens gezielt zu ändern; Vorher/Nachher sehen und per Klick übernehmen oder verwerfen.

## 7. Produktweite Leitplanken

- **Mandanten:** Einzelnutzer-Werkzeug, keine Mandanten, keine Benutzerkonten. [bestätigt mit v0.1]
- **Betrieb und Daten:** läuft lokal; Plan, Ergebnisse, Chats und Material liegen im Projektordner des Nutzers; Ramifold betreibt keinen Server und speichert nichts zentral. [Owner]
- **KI ändert nichts ohne Bestätigung (unverändert, präzisiert):** Die KI im Knoten liest (Projektordner, Web), verändert aber weder Plan noch Dateien des Projekts ohne ausdrückliche Bestätigung des Planers. [Owner] Präzisierung [Owner, MAR-1869]: Änderungen auf Zuruf werden als Vorher/Nachher gezeigt und erst per Klick übernommen; Abhängigkeiten der KI sind Vorschläge, bis der Planer sie übernimmt; **Festlegen bleibt immer beim Planer**. Wie die KI Änderungen technisch einbringt (z. B. MCP oder Dateizugriff), entscheidet der Software Architect.
- **KI-Anbindung:** zuerst über den Coding-Agenten des Nutzers, damit Tools und Skills erhalten bleiben [Owner]; in Slice 0.1 nur Claude Code, weitere Coding-Agenten später [Vorschlag]; eigener API-Key später [Owner].
- **Nutzungsbedingungen:** Die Anbindung muss den aktuellen Bedingungen der Anbieter entsprechen; keine Abhängigkeit von einer Grauzone. Der Prototyp nutzt `claude -p` mit dem Abo-Login des Owners; ob das für ein veröffentlichtes Werkzeug zulässig ist, prüft der Software Architect in Gate „Wie“ von Slice 0.1 anhand von Primärquellen. Ist es nicht zulässig, braucht 0.1 den API-Key-Weg als Anbindung.
- **Personenbezogene Daten:** Ramifold verarbeitet bewusst keine; Inhalte gehen an den KI-Anbieter des Nutzers. Nötig: klarer Hinweis darauf, keine Zugangsdaten im Repo.
- **Chats im Git-Repo [bestätigt mit v0.2]:** Plan, Ergebnisse und Export werden mit dem Repo versioniert; Chats standardmäßig nicht (Ramifold schließt sie per Voreinstellung aus), der Nutzer kann sie bewusst einschließen.
- **Plattformen [bestätigt mit v0.2]:** Desktop-Rechner, Bedienung im Browser am PC, kein Smartphone. Slice 0.1 unterstützt Linux und macOS; Windows ist Ziel für ein späteres Release.
- **Sprachen [bestätigt mit v0.2]:** Oberfläche Englisch (Open-Source-Community); die KI antwortet in der Sprache des Nutzers. Weitere Oberflächensprachen später.
- **Lizenz:** Open Source [Owner]; **[offen]** welche Lizenz, Entscheidung des Owners vor der ersten Veröffentlichung.
- **Recht:** voraussichtlich kein Hochrisiko-System nach EU AI Act (keine Rechtsprüfung).
- **Budget und Zeit:** **[offen]**; die Zeit des Owners ist knapp [Owner].

## 8. Release-Roadmap

Vorgeschlagene Produktschritte, keine Termine. Das ist die Richtung, kein endgültiger Zuschnitt: Den genauen Zuschnitt jedes Slice schlägt der Product Owner vor (für 0.2 nach der Abnahme von 0.1), der Owner bestätigt ihn mit Gate „Was“.

| Release | Nutzerziel |
|---|---|
| 0.1 | Ein Entwickler plant ein Vorhaben als Baum mit einem Chat pro Knoten über Claude Code, legt Pläne fest und gibt den Gesamtplan als Dateien an seinen Coding-Agenten weiter. *(unverändert)* |
| 0.2 *(geändert)* | Jeder Knoten kennt den Aufbau des ganzen Plans; der Planer verweist im Chat auf andere Knoten (`#2.3.1`) und lässt die KI Konzept und Planentwurf auf Zuruf ändern, statt sie von Hand nachzuziehen. [Owner] |
| 0.2b *(neu)* | Die KI schlägt Abhängigkeiten quer durch den Baum vor; der Planer sieht, worauf ein Punkt wartet, und Ergebnisse (auch vorläufige Konzepte) fließen dem abhängigen Punkt und dem Elternknoten zu. [Owner] |
| 0.3 *(erweitert)* | Er ändert einen Plan und wird bei allen betroffenen Punkten, einschließlich des direkten Elternknotens, mit Vorher/Nachher und KI-Einschätzung zum Abgleich geführt. [Owner] |
| 0.4 | Sein Coding-Agent liest den Plan beim Umsetzen direkt, und er erzeugt daraus Tickets oder Spec-Tool-Formate. |
| 0.5 | Ein Entwickler ohne Coding-Agent plant mit eigenem API-Key, auch vollständig lokal; weitere Coding-Agenten und Windows. |
| später (Zuschnitt durch den Product Owner) *(geändert)* | Er baut den Baum um (verschieben, dazwischen einfügen), ohne Chats zu verlieren [Owner], und vertieft einen Knoten komfortabler: mehrere Chats pro Knoten, Material am Knoten, Projektordner in der Oberfläche wählen. |
| später | Weitere Profile (z. B. Forschungsprojekt, Event), auch aus der Community. |

Vorbehalt [Owner]: Ist „KI ändert auf Zuruf“ über Claude Code nicht machbar (Prüfung durch den Software Architect), rutscht es von 0.2 nach 0.2b.

## 9. Slice 0.1 und nächster Slice

**Slice 0.1:** unverändert wie im freigegebenen Brief v0.2 (Nutzerziel, enthaltene Abläufe, Fundament); er ist in Umsetzung und wird durch diese Revision nicht geändert. Angepasst sind nur die Verweise in „Bewusst noch nicht enthalten“:
- Verweise auf andere Knoten (`#2.3.1`), Gliederung für alle Knoten, KI ändert Konzept und Planentwurf auf Zuruf → 0.2 [Owner].
- Abhängigkeiten und vorläufige Konzepte nach oben und quer → 0.2b [Owner].
- Versionen anzeigen, Benachrichtigungen, Änderungsabgleich (auch nach oben) → 0.3 (Versionen werden schon gespeichert).
- Knoten verschieben und dazwischen einfügen → später [Owner]. Folge: Wer den Baum grundlegend umbaut, legt Knoten neu an; deren Chats gehen dabei verloren. Das gilt jetzt länger als in v0.2 geplant.
- Mehrere Chats pro Knoten, Material am Knoten, Projektordner in der Oberfläche wählen → später. Strukturierte Rückfragen der KI („Question Tool“) → später nach Machbarkeitsprüfung.
- KI ändert Ergebnisse anderer Knoten oder Dateien des Projekts; Coding-Agent liest den Plan per MCP; Tickets und Spec-Formate → 0.3/0.4 (wie in v0.2). API-Key, weitere Coding-Agenten, Windows → 0.5.

**Nächster Slice (0.2):** Nutzerziel und Richtung wie in der Roadmap (Abschnitt 8). Den genauen Zuschnitt schlägt der Product Owner nach der Abnahme von 0.1 vor, unter Berücksichtigung dessen, was dem Owner bei der Abnahme am meisten fehlte; dieser Brief legt ihn nicht fest.

**Hinweise an Gate „Was“ von 0.2 und 0.2b (Details, nicht Teil des Briefs):** Sammelliste der Abhängigkeitsvorschläge mit Begründung; Bereich „Abgelehnt“ mit Rückgängig; Hinweis „Baum seit letzter Prüfung geändert“ am Knopf; Warnungen beim Festlegen auf vorläufiger Grundlage; Verhalten beim Löschen beteiligter Knoten (Abhängigkeiten, Vorschläge, Verweise); Darstellung von Status und „vorläufig“ in der Gliederung und am Plan.

## 10. Prozessstufe

**Vorschlag: Voll** (unverändert). Ramifold wird als Open Source für externe Nutzer veröffentlicht und bindet Coding-Agenten mit wechselnden Nutzungsbedingungen an.

## 11. Erfolgskriterien

- **Validierung (Prototyp):** erfüllt laut Bewertung des Owners (Brief v0.2).
- **Nach Release 0.1:** Der Owner plant mindestens zwei echte Vorhaben mit Ramifold und gibt den Plan direkt an Claude Code weiter, ohne manuelles Zusammenführen (GOAL-01, GOAL-04); er nutzt dabei mindestens einmal Web-Recherche im Knoten (GOAL-05) und legt jedes Ergebnis selbst fest (GOAL-06).
- **Nach Release 0.2 (neu) [Vorschlag]:** Der Owner passt Konzepte überwiegend auf Zuruf an, statt sie von Hand zu ändern, und übernimmt keine Änderung ohne Vorher/Nachher (GOAL-01, GOAL-06).
- **Nach Release 0.2b (neu) [Vorschlag]:** Der Owner übernimmt Abhängigkeiten überwiegend aus KI-Vorschlägen und erkennt jederzeit, welche Pläne auf einem bloßen Konzept aufbauen (GOAL-02, GOAL-03).
- **Nach Release 0.3:** Bei einer Änderung erkennt die KI-Einschätzung die betroffenen Punkte, einschließlich eines Widerspruchs zum Elternknoten, so, dass der Owner keinen betroffenen Punkt selbst suchen muss (GOAL-03).
- **Nach Veröffentlichung:** Rückmeldungen externer Entwickler bestätigen den Nutzen über den Owner hinaus. [Zielwerte offen]

## 12. Riskanteste Annahmen und Validierung

| Annahme | Warum kritisch | Validierungsvorschlag |
|---|---|---|
| Planen im Baum bleibt im Alltag besser als der Plan-Modus, bei vertretbarem Aufwand. | Der Prototyp ist laut Owner bestanden, der Direktvergleich wurde aber nicht einzeln begründet. | Erfolgskriterium nach 0.1 (zwei echte Vorhaben); bei der Abnahme von 0.1 den Vergleich zum Plan-Modus ausdrücklich abfragen. |
| Die Anbindung über `claude -p` mit Abo-Login ist für ein veröffentlichtes Werkzeug erlaubt und stabil. | Sonst fehlt in 0.1 die Anbindung; die Bedingungen haben sich 2026 mehrfach geändert. | Software Architect prüft Primärquellen in Gate „Wie“ von 0.1; API-Key-Weg als Rückfallebene. |
| Ohne Verschieben und Dazwischen-Einfügen bis „später“ lassen sich echte Vorhaben durchplanen. *(geändert)* | Beim Umbau des Baums gehen Chats verloren; das bleibt jetzt länger so. | Abnahme von 0.1 am echten Vorhaben: Der Owner nennt, was am meisten fehlte. Fehlt der Umbau stark, kann der Product Owner ihn vorziehen; das braucht keine neue Brief-Revision. |
| Die KI kann Konzepte auf Zuruf über Claude Code gezielt ändern, ohne die Bestätigung zu umgehen. *(neu)* | Kern von 0.2 und Voraussetzung, dass die Leitplanke „KI ändert nichts ohne Bestätigung“ hält. | Software Architect prüft die Machbarkeit in Gate „Wie“ von 0.2; sonst rutscht der Punkt nach 0.2b [Owner]. |
| KI-Vorschläge für Abhängigkeiten quer durch den Baum sind überwiegend brauchbar. *(neu)* | Zu viele unpassende Vorschläge machen den Hauptweg zur Last; der Owner hat bewusst den ganzen Baum gewählt. | Erfolgskriterium nach 0.2b; bei der Abnahme fragen, wie viele Vorschläge übernommen wurden. |
| Die Differenzierung hält gegenüber Hamster und Spec-Kit-Extensions. | Ohne sie fehlt ein Grund für Ramifold. | Hands-on-Test von Hamster und der Spec-Kit-Extension „Epic“ vor der Veröffentlichung von 0.1. |
| Andere Entwickler haben denselben Schmerz. | Ohne sie bleibt Ramifold ein Werkzeug für eine Person. | Nach 0.1: Veröffentlichung, 3–5 Gespräche oder Erfahrungsberichte. |

## 13. Entscheidungen, weitere Annahmen, Risiken und offene Fragen

**Entscheidungen des Owners:** alle aus v0.1 und v0.2; neu aus MAR-1869: Leitbild top-down/bottom-up/nachziehen; Abhängigkeiten per KI-Vorschlag quer durch den Baum (beim Vorschlagen von Unterpunkten und auf Knopfdruck), von Hand als Ergänzung, abgelehnte Vorschläge zurückholbar, Wartet-Anzeige ohne Sperre; Konzept als Quelle fließt „vorläufig“ mit und bleibt markiert; Konzepte der Kinder nur in die Chats des Elternknotens (Mittelweg); Abgleich nach oben nur zum direkten Elternknoten (0.3); Gliederung mit Nummer, Titel, Status für alle Knoten; KI ändert auf Zuruf mit Vorher/Nachher und Übernahme per Klick, Festlegen bleibt beim Planer; Roadmap-Richtung 0.2 / 0.2b / 0.3 / später; Brief-Revision jetzt.

**Weitere Annahmen:** Die Gliederung bleibt auch bei großen Bäumen klein genug, um sie jedem Chat mitzugeben (nur Nummer, Titel, Status). Weicht ein festgelegter Plan von dem Konzept ab, auf dem ein abhängiger Plan aufbaut, gilt das ab 0.3 als Änderung mit Vorher/Nachher [im Brainstorming besprochen, Detail für Gate „Was“].

**Risiken:** 0.2 und 0.2b bringen mehr KI-Aufrufe (Abhängigkeitssuche, Änderungen auf Zuruf) und damit mehr Tokens beim Nutzer; die Suche läuft deshalb nur auf Knopfdruck und beim Vorschlagen von Unterpunkten, nicht im Hintergrund [Owner].

**Offene Fragen und Zuordnung:**
1. Nutzungsbedingungen von `claude -p` mit Abo-Login → Software Architect, Gate „Wie“ Slice 0.1.
2. *(geändert)* Machbarkeit und technischer Weg für „KI ändert auf Zuruf“ über Claude Code (MCP, Dateizugriff) → Software Architect, Gate „Wie“ von 0.2; ist es nicht machbar, rutscht es nach 0.2b [Owner]. Strukturierte Rückfragen der KI → Software Architect, wenn sie einem Slice zugeordnet werden.
3. Windows-Unterstützung (nativ oder über WSL) → Software Architect, spätestens für 0.5.
4. Open-Source-Lizenz → Owner, vor der ersten Veröffentlichung.
5. Budget oder Zeitrahmen → Owner, offen.
6. *(neu)* Genauer Zuschnitt von 0.2 und 0.2b → Product Owner nach der Abnahme von 0.1; Details der Abhängigkeitsvorschläge und des Löschverhaltens → Gate „Was“ (Abschnitt 9).

## 14. Empfehlung

**Bauen** (unverändert). Die Revision ändert nicht die Richtung, sondern schärft den Kern: Die Kontextregeln unterstützen jetzt das Hin und Her zwischen grobem Rahmen und Details, das der Owner als sein Vorgehen bestätigt hat. Die Reihenfolge folgt seiner Priorität: zuerst, dass Knoten einander kennen und die KI Konzepte auf Zuruf pflegt (0.2), dann Abhängigkeiten (0.2b), dann der Abgleich einschließlich des Elternknotens (0.3). Slice 0.1 läuft unverändert weiter. Vorbehalte: Die Machbarkeit von „KI ändert auf Zuruf“ klärt der Software Architect; dass Verschieben später kommt, prüft die Abnahme von 0.1.

## 15. Product-Brief-Bestätigung

Status: Approved
Entscheidung: Approved
Bestätigt durch: local-board (Owner)
Datum: 2026-12-03
Referenz: MAR-1948, Freigabekarte d09e7d82, product-brief Revision 1 (04c26e2f-4d49-4bf4-b4ad-67643bbd1a05)
