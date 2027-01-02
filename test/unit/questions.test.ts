import { describe, expect, it } from "vitest";
import { answersText, answersValid, checkQuestions } from "../../src/server/plan/questions";

// Questions of the AI to the planner (#558), pure.

const option = (label: string, recommended = false, description = `About ${label}.`) => ({ label, description, recommended });
const two = [option("Camp", true), option("Tent")];
const ask = (question: unknown, options: unknown = two, extra: object = {}) => ({ questions: [{ question, options, ...extra }] });

describe("checkQuestions (AC-22)", () => {
  it.each([2, 4])("takes one question with %i options, exactly one of them recommended", (count) => {
    const options = ["A", "B", "C", "D"].slice(0, count).map((label, index) => option(label, index === 1));
    expect(checkQuestions(ask("Where?", options))).toEqual({ ok: true, questions: [{ question: "Where?", multiSelect: false, options }] });
  });

  it("trims every text and reads &#64; as @", () => {
    const outcome = checkQuestions(ask(" Ask me&#64;x.org?\n", [option("\t&#64;a ", true, " b&#64; "), option("Tent")]));
    expect(outcome).toEqual({
      ok: true,
      questions: [{ question: "Ask me@x.org?", multiSelect: false, options: [option("@a", true, "b@"), option("Tent")] }],
    });
  });

  it("counts the limits in code points after trimming", () => {
    const text = (length: number) => ` ${"🏕".repeat(length)} `;
    expect(checkQuestions(ask(text(300), [option(text(80), true, text(200)), option("Tent")]))).toMatchObject({ ok: true });
    expect(checkQuestions(ask("&#64;".repeat(300)))).toMatchObject({ ok: true });
  });

  const long = (length: number) => "🏕".repeat(length);
  it.each<[string, unknown, RegExp]>([
    ["no questions", { questions: [] }, /^questions: .*exactly one/],
    ["two questions", { questions: [...ask("A?").questions, ...ask("B?").questions] }, /^questions: .*exactly one/],
    ["no field questions", {}, /^questions: /],
    ["no object", "x", /expected object/],
    ["one option", ask("A?", [option("Camp", true)]), /options: .*2 to 4/],
    ["five options", ask("A?", [option("1", true), option("2"), option("3"), option("4"), option("5")]), /options: .*2 to 4/],
    ["an empty question", ask(" \n"), /question: .*empty/],
    ["an empty title", ask("A?", [option(" ", true), option("Tent")]), /options\[0\]\.label: .*empty/],
    ["an empty description", ask("A?", [option("Camp", true), option("Tent", false, "")]), /options\[1\]\.description: .*empty/],
    ["a long question", ask(long(301)), /question: .*300/],
    ["a long title", ask("A?", [option("Camp", true), option(long(81))]), /options\[1\]\.label: .*80/],
    ["a long description", ask("A?", [option("Camp", true, long(201)), option("Tent")]), /options\[0\]\.description: .*200/],
    ["a line break \\n", ask("A\nB?"), /question: .*one line/],
    ["a line break \\r", ask("A?", [option("Camp", true), option("Te\rnt")]), /options\[1\]\.label: .*one line/],
    ["a line break \\u2028", ask("A?", [option("Camp", true, "a\u2028b"), option("Tent")]), /options\[0\]\.description: .*one line/],
    ["a title twice", ask("A?", [option("Camp", true), option(" Camp ")]), /options: .*different/],
    ["no recommendation", ask("A?", [option("Camp"), option("Tent")]), /options: .*recommended/],
    ["two recommendations", ask("A?", [option("Camp", true), option("Tent", true)]), /options: .*recommended/],
    ["a recommendation that is no boolean", ask("A?", [{ ...option("Camp"), recommended: "yes" }, option("Tent", true)]), /options\[0\]\.recommended: /],
    ["multiSelect", ask("A?", two, { multiSelect: true }), /questions\[0\]: .*"multiSelect"/],
    ["an unknown field of an option", ask("A?", [{ ...option("Camp", true), preview: "x" }, option("Tent")]), /options\[0\]: .*"preview"/],
    ["an unknown field", { ...ask("A?"), nodeId: "1" }, /"nodeId"/],
  ])("rejects with a reason that names the field: %s", (_name, input, reason) => {
    expect(checkQuestions(input)).toEqual({ ok: false, reason: expect.stringMatching(reason) });
  });
});

describe("answers (#558)", () => {
  const question = (text: string, ...labels: string[]) => ({ question: text, multiSelect: false, options: labels.map((label, index) => option(label, index === 0)) });
  const camp = question("Wie wollt ihr übernachten?", "Festes Zeltcamp", "Eigenes Zelt");
  const budget = question("Wie hoch ist das Budget?", "500 €", "1000 €");

  it("the text has each question with the title of the chosen option", () => {
    expect(answersText([camp], [{ selected: [0] }])).toBe("Wie wollt ihr übernachten?\n  → Festes Zeltcamp");
    expect(answersText([camp, budget], [{ selected: [1] }, { selected: [0] }])).toBe(
      "Wie wollt ihr übernachten?\n  → Eigenes Zelt\nWie hoch ist das Budget?\n  → 500 €",
    );
  });

  it("AC-25: need exactly one known option for each question", () => {
    for (const selected of [[0], [1]]) expect(answersValid([camp], [{ selected }])).toBe(true);
    for (const answers of [[], [{ selected: [0] }, { selected: [0] }], [{ selected: [] }], [{ selected: [2] }], [{ selected: [-1] }], [{ selected: [0, 1] }], [{ selected: [0, 0] }]]) {
      expect(answersValid([camp], answers), JSON.stringify(answers)).toBe(false);
    }
  });
});
