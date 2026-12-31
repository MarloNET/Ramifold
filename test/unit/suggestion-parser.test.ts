import { describe, expect, it } from "vitest";
import { parseSuggestions } from "../../src/server/plan/suggestion-parser";

// parseSuggestions (TechSpec 2.9 "Antwort prüfen", REQ-037): code block, empty array, missing title, extra text.

const three = {
  suggestions: [
    { title: "Kandidaten vergleichen", objective: "Drei Modelle gegenüberstellen." },
    { title: "Lizenz und Betriebskosten prüfen", objective: "Lizenzbedingungen klären." },
    { title: "Referenz-Evaluation festlegen", objective: "Testfragen bestimmen." },
  ],
};

describe("parseSuggestions", () => {
  it("returns the suggestions with title and objective in the order of the AI", () => {
    expect(parseSuggestions(JSON.stringify(three))).toEqual(three.suggestions.map((suggestion) => ({ ...suggestion, similarTo: null })));
  });

  it("removes an enclosing ```json code block", () => {
    const text = "```json\n" + JSON.stringify(three, null, 2) + "\n```";
    expect(parseSuggestions(text)).toEqual(three.suggestions.map((suggestion) => ({ ...suggestion, similarTo: null })));
  });

  it("parses from the first { to the last } and ignores extra text around it", () => {
    const text = `Here are my suggestions:\n${JSON.stringify(three)}\nI hope they help.`;
    expect(parseSuggestions(text)).toEqual(three.suggestions.map((suggestion) => ({ ...suggestion, similarTo: null })));
  });

  it("an empty array is not usable", () => {
    expect(parseSuggestions(JSON.stringify({ suggestions: [] }))).toBeNull();
  });

  it("one entry without a title makes the whole list unusable", () => {
    const text = JSON.stringify({ suggestions: [{ title: "A", objective: "" }, { objective: "A suggestion without a title" }] });
    expect(parseSuggestions(text)).toBeNull();
  });

  it("a title of spaces only or not a string is not usable", () => {
    expect(parseSuggestions(JSON.stringify({ suggestions: [{ title: "   " }] }))).toBeNull();
    expect(parseSuggestions(JSON.stringify({ suggestions: [{ title: 42 }] }))).toBeNull();
  });

  it("a missing objective becomes an empty string; a title over 200 code points is taken over unchanged", () => {
    const long = "x".repeat(250);
    expect(parseSuggestions(JSON.stringify({ suggestions: [{ title: long }] }))).toEqual([{ title: long, objective: "", similarTo: null }]);
  });

  it("text without suggestions, invalid JSON or no array is not usable", () => {
    expect(parseSuggestions("I cannot suggest anything here.")).toBeNull();
    expect(parseSuggestions("{not json}")).toBeNull();
    expect(parseSuggestions(JSON.stringify({ suggestions: "none" }))).toBeNull();
    expect(parseSuggestions(JSON.stringify({ items: three.suggestions }))).toBeNull();
    expect(parseSuggestions("")).toBeNull();
  });

  it.each<[string, unknown, string | null]>([
    ["a number", "4", "4"],
    ["ten or more siblings", "2.10", "2.10"],
    ["with #", "#4", "4"],
    ["with the title", " 4 Betrieb und Kosten", "4"],
    ["with a full stop", "4.", "4"],
    ["with a full stop and the title", "2.10. Betrieb und Kosten", "2.10"],
    ["with a colon and the title", "4: Betrieb und Kosten", "4"],
    ["two numbers", "4, 2.1", "4"],
    ["a word that starts with a number", "2.1x", null],
    ["empty", "", null],
    ["missing", undefined, null],
    ["a JSON number, because 2.10 would be 2.1", 2.1, null],
    ["null", null, null],
    ["a title only", "Betrieb und Kosten", null],
  ])("#529: similarTo %s", (_name, similarTo, expected) => {
    expect(parseSuggestions(JSON.stringify({ suggestions: [{ title: "A", similarTo }] }))).toEqual([{ title: "A", objective: "", similarTo: expected }]);
  });
});
