import { describe, expect, it } from "vitest";
import type { ChatEntryDto } from "../../src/shared/api-schemas";
import type { ResultEdit } from "../../src/web/state/input-store";
import { adoptedResultText, adoptionStartText, isAdoptableAnswer } from "../../src/web/state/result-adoption";

// resultAdoption (TechSpec 2.17 "Übernehmbar", "Textregeln"): which answers can be used in the result, the start text and
// the text of the result edit (REQ-075 rules 2 and 3, AL-15; AC-REQ-075-01, -03, -04, -06, -07; DER-342-03).

const ANSWER = "## Kosten\nSelbst gehostet ca. 40 € im Monat";
const SAVED = { versionId: "01JDQ7Z8M3A6Y2W4X5V7T9R1V1", status: "concept" as const, content: "## Auswahl\nbge-m3 als Kandidat", savedAt: "2026-12-14T09:00:00.000Z" };

const ai = (patch: Partial<Extract<ChatEntryDto, { kind: "ai" }>> = {}): ChatEntryDto => ({
  kind: "ai",
  id: "01JDQ7Z8M3A6Y2W4X5V7T9R1M2",
  replyTo: "01JDQ7Z8M3A6Y2W4X5V7T9R1M1",
  text: ANSWER,
  at: "2026-12-14T09:31:00.000Z",
  status: "complete",
  cause: null,
  sessionRebuilt: false,
  derived: false,
  resendable: false,
  resultChange: null,
  questions: null,
  ...patch,
});

describe("isAdoptableAnswer (TechSpec 2.17 Übernehmbar, AC-REQ-075-06)", () => {
  it("a complete AI answer with text that this window does not mark not saved can be used", () => {
    expect(isAdoptableAnswer(ai(), false)).toBe(true);
  });

  it("a message of the planner, an incomplete, an aborted and a running answer cannot", () => {
    const planner: ChatEntryDto = { kind: "planner", id: "01JDQ7Z8M3A6Y2W4X5V7T9R1M1", text: "Was kostet der Betrieb?", at: "2026-12-14T09:30:00.000Z", status: "sent", cause: null, resendable: false, references: [], outdatedReferences: [], answersTo: null };
    expect(isAdoptableAnswer(planner, false)).toBe(false);
    expect(isAdoptableAnswer(ai({ status: "incomplete", cause: "timeout" }), false)).toBe(false);
    expect(isAdoptableAnswer(ai({ status: "aborted", cause: "aborted_by_planner" }), false)).toBe(false);
    expect(isAdoptableAnswer(ai({ status: "running" }), false)).toBe(false);
  });

  it("an answer without text or only with blanks cannot", () => {
    expect(isAdoptableAnswer(ai({ text: "" }), false)).toBe(false);
    expect(isAdoptableAnswer(ai({ text: " \n\t " }), false)).toBe(false);
  });

  it("an answer with the mark not saved in this window (MSG-012) cannot", () => {
    expect(isAdoptableAnswer(ai(), true)).toBe(false);
  });
});

describe("adoptionStartText (TechSpec 2.17 Textregeln, REQ-075 rule 2)", () => {
  const edit = (basis: ResultEdit["basis"], text: string): ResultEdit => ({ text, basis, aiDraftId: basis === "ai_draft" ? "D1" : null, originalText: SAVED.content });

  it("without an own result edit: the saved result; without a saved result: empty", () => {
    expect(adoptionStartText(null, false, SAVED)).toBe(SAVED.content);
    expect(adoptionStartText(null, false, null)).toBe("");
  });

  it("with an own result edit not from an AI draft: its text (AC-REQ-075-07)", () => {
    expect(adoptionStartText(edit("saved", "## Auswahl\nbge-m3 oder e5-large"), false, SAVED)).toBe("## Auswahl\nbge-m3 oder e5-large");
    expect(adoptionStartText(edit("empty", "Eigener Text"), false, null)).toBe("Eigener Text");
  });

  it("the text of an AI draft is never the start text, also after editing: the saved result", () => {
    expect(adoptionStartText(edit("ai_draft", "KI-Entwurf, bearbeitet"), false, SAVED)).toBe(SAVED.content);
    expect(adoptionStartText(edit("ai_draft", "KI-Entwurf"), false, null)).toBe("");
  });

  it("after a discarded AI draft: the saved result, also with an own result edit", () => {
    expect(adoptionStartText(edit("saved", "Eigene Bearbeitung"), true, SAVED)).toBe(SAVED.content);
  });
});

describe("adoptedResultText (TechSpec 2.17 Textregeln, AL-15, DER-342-03)", () => {
  it("append: start text, exactly one empty line, the answer (AC-REQ-075-01)", () => {
    expect(adoptedResultText(SAVED.content, ANSWER, "append")).toBe("## Auswahl\nbge-m3 als Kandidat\n\n## Kosten\nSelbst gehostet ca. 40 € im Monat");
  });

  it("append to an own result edit (AC-REQ-075-07)", () => {
    expect(adoptedResultText("## Auswahl\nbge-m3 oder e5-large", ANSWER, "append")).toBe("## Auswahl\nbge-m3 oder e5-large\n\n" + ANSWER);
  });

  it("append to an empty start text: exactly the answer without a leading empty line (AC-REQ-075-04)", () => {
    expect(adoptedResultText("", "Cross-Encoder verwenden", "append")).toBe("Cross-Encoder verwenden");
    expect(adoptedResultText(" \n\n ", "Cross-Encoder verwenden", "append")).toBe("Cross-Encoder verwenden");
  });

  it("append: empty lines and blanks at the end of the start text go, exactly one empty line stays", () => {
    expect(adoptedResultText("Text\n\n\n", ANSWER, "append")).toBe("Text\n\n" + ANSWER);
    expect(adoptedResultText("Text  \t\n \n", ANSWER, "append")).toBe("Text\n\n" + ANSWER);
    expect(adoptedResultText("Text\r\n\r\n", ANSWER, "append")).toBe("Text\n\n" + ANSWER);
  });

  it("append: blanks at the start of the start text stay", () => {
    expect(adoptedResultText("  eingerückt", ANSWER, "append")).toBe("  eingerückt\n\n" + ANSWER);
  });

  it("replace: exactly the answer (AC-REQ-075-03)", () => {
    expect(adoptedResultText(SAVED.content, ANSWER, "replace")).toBe(ANSWER);
    expect(adoptedResultText("", ANSWER, "replace")).toBe(ANSWER);
  });

  it("the answer stays exact to the character in both modes, with blanks and empty lines around it", () => {
    const answer = "\n  ## Kosten  \n\nZeile mit Leerzeichen am Ende   \n\n";
    expect(adoptedResultText("Start", answer, "append")).toBe("Start\n\n" + answer);
    expect(adoptedResultText("Start", answer, "replace")).toBe(answer);
  });
});
