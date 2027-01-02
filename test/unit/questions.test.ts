import { describe, expect, it } from "vitest";
import { answersText, answersValid, checkQuestions } from "../../src/server/plan/questions";

// Questions of the AI to the planner (#558), pure.

const option = (label: string, recommended = false, description = `About ${label}.`) => ({ label, description, recommended });
const two = [option("Camp", true), option("Tent")];
const ask = (question: unknown, options: unknown = two, extra: object = {}) => ({ questions: [{ question, multiSelect: false, options, ...extra }] });

describe("checkQuestions (AC-22)", () => {
  it.each([2, 4])("takes one question with %i options, exactly one of them recommended", (count) => {
    const options = ["A", "B", "C", "D"].slice(0, count).map((label, index) => option(label, index === 1));
    expect(checkQuestions(ask("Where?", options))).toEqual({ ok: true, questions: [{ question: "Where?", multiSelect: false, options }] });
  });

  it.each([1, 2])("takes a question with several answers and %i recommendations (#562)", (count) => {
    const options = ["A", "B", "C"].map((label, index) => option(label, index < count));
    expect(checkQuestions(ask("What?", options, { multiSelect: true }))).toEqual({ ok: true, questions: [{ question: "What?", multiSelect: true, options }] });
  });

  const several = (...texts: string[]) => ({ questions: texts.flatMap((text) => ask(text).questions) });
  it("takes four questions, also with the same titles in different questions", () => {
    const outcome = checkQuestions(several("A?", "B?", "C?", "D?"));
    expect(outcome).toEqual({ ok: true, questions: ["A?", "B?", "C?", "D?"].map((question) => ({ question, multiSelect: false, options: two })) });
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
    ["no questions", { questions: [] }, /^questions: must have 1 to 4 questions$/],
    ["five questions", several("A?", "B?", "C?", "D?", "E?"), /^questions: must have 1 to 4 questions$/],
    ["a question twice", several("A?", "B?", " A? "), /^questions: every question must be different$/],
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
    ["no recommendation", ask("A?", [option("Camp"), option("Tent")]), /^questions\[0\]\.options: exactly one option must be recommended$/],
    ["two recommendations", ask("A?", [option("Camp", true), option("Tent", true)]), /^questions\[0\]\.options: exactly one option must be recommended$/],
    ["no recommendation with multiSelect", ask("A?", [option("Camp"), option("Tent")], { multiSelect: true }), /^questions\[0\]\.options: at least one option must be recommended$/],
    ["a recommendation that is no boolean", ask("A?", [{ ...option("Camp"), recommended: "yes" }, option("Tent", true)]), /options\[0\]\.recommended: /],
    ["no multiSelect", { questions: [{ question: "A?", options: two }] }, /^questions\[0\]\.multiSelect: /],
    ["a multiSelect that is no boolean", ask("A?", two, { multiSelect: "yes" }), /^questions\[0\]\.multiSelect: /],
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

  const chosen = (...selected: number[]) => ({ selected, own: null });
  const own = (text: string) => ({ selected: [], own: text });

  it("the text has each question with the title of the chosen option", () => {
    expect(answersText([camp], [chosen(0)])).toBe("Wie wollt ihr übernachten?\n  → Festes Zeltcamp");
    expect(answersText([camp, budget], [chosen(1), chosen(0)])).toBe(
      "Wie wollt ihr übernachten?\n  → Eigenes Zelt\nWie hoch ist das Budget?\n  → 500 €",
    );
  });

  it.each([
    ["trimmed", " \n Im Auto\t\n", "Im Auto"],
    ["several lines stay one answer", "Im Auto\n\n  oder so\r\n→ Eigenes Zelt\u2028Ende", "Im Auto\n    \n      oder so\n    → Eigenes Zelt\n    Ende"],
    ["worded like an option", "Festes Zeltcamp", "Festes Zeltcamp"],
    ["with an arrow and special characters", "→ *a* #1 <b> & @x", "→ *a* #1 <b> & @x"],
  ])("the text has the own answer (#560): %s", (_name, text, shown) => {
    expect(answersText([camp, budget], [own(text), chosen(1)])).toBe(
      `Wie wollt ihr übernachten?\n  → Own answer: ${shown}\nWie hoch ist das Budget?\n  → 1000 €`,
    );
  });

  it("the text has a skipped question as Skipped (#561)", () => {
    expect(answersText([camp, budget], [chosen(1), null])).toBe("Wie wollt ihr übernachten?\n  → Eigenes Zelt\nWie hoch ist das Budget?\n  → Skipped");
  });

  it("AC-25: questions can be skipped as long as one is answered (#561)", () => {
    const four = [camp, budget, question("Wann?", "Mai", "Juni"), question("Womit?", "Bus", "Bahn")];
    expect(answersValid([camp, budget], [chosen(0), null])).toBe(true);
    expect(answersValid(four, [null, null, null, own("Im Auto")])).toBe(true);
    expect(answersValid([camp], [null])).toBe(false);
    expect(answersValid(four, [null, null, null, null])).toBe(false);
    expect(answersValid([camp, budget], [chosen(0)])).toBe(false);
    expect(answersValid([camp, budget], [chosen(0), null, null])).toBe(false);
    expect(answersValid([camp, budget], [chosen(2), null])).toBe(false);
  });

  it("AC-25: need exactly one known option or a not empty own answer for each question", () => {
    for (const answer of [chosen(0), chosen(1), own("Im Auto")]) expect(answersValid([camp], [answer])).toBe(true);
    const invalid = [chosen(), chosen(2), chosen(-1), chosen(0, 1), chosen(0, 0), own(""), own(" \n\t"), { selected: [0], own: "Im Auto" }, { selected: [0], own: " " }];
    for (const answers of [[], [chosen(0), chosen(0)], ...invalid.map((answer) => [answer])]) {
      expect(answersValid([camp], answers), JSON.stringify(answers)).toBe(false);
    }
  });

  const gear = { ...question("Was nehmt ihr mit?", "Schlafsack", "Zelt", "Kocher"), multiSelect: true };

  it("AC-25 (#562): with multiSelect need at least one known option or a not empty own answer, each once", () => {
    const valid = [chosen(1), chosen(0, 1, 2), chosen(2, 0), own("Karte"), { selected: [0, 2], own: "Karte" }];
    for (const answer of valid) expect(answersValid([gear], [answer]), JSON.stringify(answer)).toBe(true);
    const invalid = [chosen(), chosen(0, 0), chosen(0, 3), chosen(-1, 0), own(" \n"), { selected: [0], own: "" }, { selected: [0, 1], own: " \t" }];
    for (const answer of invalid) expect(answersValid([gear], [answer]), JSON.stringify(answer)).toBe(false);
  });

  it("the text has several options in the order of the card, then the own answer (#562)", () => {
    expect(answersText([gear, camp], [{ selected: [2, 0], own: "Karte" }, chosen(1)])).toBe(
      "Was nehmt ihr mit?\n  → Schlafsack\n  → Kocher\n  → Own answer: Karte\nWie wollt ihr übernachten?\n  → Eigenes Zelt",
    );
  });
});
