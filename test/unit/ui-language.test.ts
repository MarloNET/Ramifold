import { describe, expect, it } from "vitest";
import { TerminalOutput } from "../../src/server/cli/terminal-output";
import { messages } from "../../src/web/text/messages";
import {
  fakeAiContents,
  foreignTerminalLines,
  foreignTexts,
  messageSource,
  TERMINAL_METHODS,
} from "../helpers/ui-language";

// Unit test of the comparison of REQ-068 (task #164): texts from `messages` and `TerminalOutput` and contents of the
// planner and of the AI are accepted; every other text, especially a German one, is reported.

const source = messageSource();
const PLANNER = ["Eigenes produktives RAG", "Datenquellen und Ingestion", "## Quellen\n\n- Confluence zuerst"];

describe("foreignTexts", () => {
  it("accepts every fixed text of messages", () => {
    const fixed = Object.values(messages as Record<string, unknown>).filter((value): value is string => typeof value === "string");
    expect(fixed.length).toBeGreaterThan(100);
    expect(foreignTexts(fixed, source, [])).toEqual([]);
  });

  it("accepts texts built from planner contents and numbers", () => {
    const texts = [
      messages["UI-007.title"]("1", "Datenquellen und Ingestion"),
      messages["UI-007.nodeCount"](4),
      messages["UI-003.backflow"]([{ number: "2.1", title: "Chunking" }]),
      messages["UI-003.pageTitle"]("Eigenes produktives RAG", "rag-projekt"),
      messages["MSG-002"](messages["MSG-002.disk_full"]),
      messages["MSG-015.notAuthenticated"],
    ];
    expect(foreignTexts(texts, source, PLANNER)).toEqual([]);
  });

  it("accepts a text that an element shows in pieces, and contents of the planner and of the AI", () => {
    const texts = ["Delete", "Your change was not saved.", "2.1", "Quellen", "Eigenes produktives RAG", "Simulated answer"];
    expect(foreignTexts(texts, source, [...PLANNER, ...fakeAiContents()])).toEqual([]);
  });

  it("accepts the English date formats of the web-ui and reports German ones", () => {
    expect(foreignTexts(["Nov 3, 2026", "Nov 24, 10:42"], source, [])).toEqual([]);
    expect(foreignTexts(["3. Nov. 2026", "24. Dez., 10:42"], source, [])).toEqual(["3. Nov. 2026", "24. Dez., 10:42"]);
  });

  it("reports German texts and English texts that are not in messages", () => {
    const foreign = ["Schließen", "Abbrechen", "Füllen Sie dieses Feld aus.", "Loading…  please wait"];
    expect(foreignTexts(foreign, source, PLANNER)).toEqual(["Schließen", "Abbrechen", "Füllen Sie dieses Feld aus.", "Loading… please wait"]);
  });

  it("reports a German text next to planner content", () => {
    expect(foreignTexts(["Löschen: Datenquellen und Ingestion"], source, PLANNER)).toEqual(["Löschen: Datenquellen und Ingestion"]);
  });

  it("accepts texts joined from several messages around planner content, and paths", () => {
    const texts = ["1 Datenquellen und Ingestion, Concept, Draft, +3, AI running", "/tmp/ramifold-test-x1", ".ramifold/plans/P1/plan.json"];
    expect(foreignTexts(texts, source, PLANNER)).toEqual([]);
  });

  it("reports a German word joined to planner content", () => {
    expect(foreignTexts(["1 Datenquellen und Ingestion, Konzept"], source, PLANNER)).toEqual(["1 Datenquellen und Ingestion, Konzept"]);
  });

  it("reports a cause in MSG-002 that is not one of its short texts", () => {
    const text = messages["MSG-002"]("Keine Berechtigung.");
    expect(foreignTexts([text], source, [])).toEqual([text]);
  });

  it("ignores whitespace differences and empty texts", () => {
    expect(foreignTexts(["  Projects\n", "", "   "], source, [])).toEqual([]);
  });
});

describe("foreignTerminalLines", () => {
  it("covers every method of TerminalOutput", () => {
    const methods = Object.getOwnPropertyNames(TerminalOutput.prototype).filter((name) => !["constructor", "out", "err"].includes(name));
    expect(TERMINAL_METHODS.sort()).toEqual(methods.sort());
  });

  it("accepts the lines of TerminalOutput and the error lines of ErrorReporter", () => {
    const output = [
      "Ramifold is running for /home/planer/code/rag-projekt",
      "Open http://127.0.0.1:4123 in your browser.",
      "Simulated mode: AI answers are simulated and do not come from a real AI.",
      "Cannot start: /tmp/gibt-es-nicht does not exist.",
      'Cannot start: "abc" is not a valid port. Use a whole number from 0 to 65535.',
      "[ramifold] 2026-12-14T10:42:00.123Z save_failed cause=no_permission plan=01JDQ7Z8M3A6Y2W4X5V7T9R2P1 node=1/01JDQ7Z8M3A6Y2W4X5V7T9R2A1 EACCES",
      "",
    ].join("\n");
    expect(foreignTerminalLines(output)).toEqual([]);
  });

  it("reports German lines, Node.js warnings and prose in an error line", () => {
    const lines = [
      "Start nicht möglich: /tmp/x existiert nicht.",
      "(node:123) ExperimentalWarning: something",
      "[ramifold] 2026-12-14T10:42:00.123Z save_failed Speichern fehlgeschlagen",
    ];
    expect(foreignTerminalLines(lines.join("\n"))).toEqual(lines);
  });
});
