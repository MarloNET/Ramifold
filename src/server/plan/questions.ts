import { z } from "zod";
import type { AnswerDto, QuestionDto } from "../../shared/api-schemas";
import { QUESTION_LIMITS } from "../../shared/validation-rules";
import { decodeAt } from "./result-change";

// Questions of the AI that the planner answers with a click (#558), pure.

const LINE_BREAK = /[\n\v\f\r\u0085\u2028\u2029]/;

/** One line of plain text, trimmed, with 1 to `max` Unicode code points. */
const line = (max: number) =>
  z
    .string()
    .transform((text) => decodeAt(text).trim())
    .refine((text) => text !== "", "must not be empty")
    .refine((text) => [...text].length <= max, `must have at most ${max} characters`)
    .refine((text) => !LINE_BREAK.test(text), "must be one line");

const { maxQuestions, minOptions, maxOptions } = QUESTION_LIMITS;
const questionsRule = `must have 1 to ${maxQuestions} questions`;
const optionsRule = `must have ${minOptions} to ${maxOptions} options`;

const inputSchema = z.strictObject({
  questions: z
    .array(
      z
        .strictObject({
          question: line(QUESTION_LIMITS.question),
          multiSelect: z.boolean(),
          options: z
            .array(z.strictObject({ label: line(QUESTION_LIMITS.label), description: line(QUESTION_LIMITS.description), recommended: z.boolean() }))
            .min(minOptions, optionsRule)
            .max(maxOptions, optionsRule)
            .refine((options) => new Set(options.map(({ label }) => label)).size === options.length, "every label must be different"),
        })
        .refine(({ multiSelect, options }) => multiSelect || options.filter(({ recommended }) => recommended).length === 1, {
          path: ["options"],
          error: "exactly one option must be recommended",
        })
        .refine(({ multiSelect, options }) => !multiSelect || options.some(({ recommended }) => recommended), {
          path: ["options"],
          error: "at least one option must be recommended",
        }),
    )
    .min(1, questionsRule)
    .max(maxQuestions, questionsRule)
    .refine((questions) => new Set(questions.map(({ question }) => question)).size === questions.length, "every question must be different"),
});

/** The questions of a call of `ask_questions`; `reason` is written for the AI, which can correct its call. */
export function checkQuestions(input: unknown): { ok: true; questions: QuestionDto[] } | { ok: false; reason: string } {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: parsed.error.issues.map(describeIssue).join("; ") };
  return { ok: true, questions: parsed.data.questions };
}

/** `questions[0].options[1].label: must be one line` */
function describeIssue({ path, message }: z.core.$ZodIssue): string {
  const field = path.map((key) => (typeof key === "number" ? `[${key}]` : `.${String(key)}`)).join("").slice(1);
  return field === "" ? message : `${field}: ${message}`;
}

/**
 * Whether the answers fit the questions: for each one known option or a not empty own answer, with `multiSelect` also
 * several, or null for a skipped question (#561), but not for all.
 */
export function answersValid(questions: readonly QuestionDto[], answers: readonly (AnswerDto | null)[]): boolean {
  return (
    answers.length === questions.length &&
    answers.some((answer) => answer !== null) &&
    answers.every((answer, index) => {
      if (answer === null) return true;
      const { selected, own } = answer;
      const { multiSelect, options } = questions[index]!;
      const count = selected.length + (own === null ? 0 : 1);
      return (
        (multiSelect ? count > 0 : count === 1) &&
        new Set(selected).size === selected.length &&
        selected.every((option) => options[option] !== undefined) &&
        own?.trim() !== ""
      );
    })
  );
}

/** The message of the planner with valid answers, as it is saved and as the AI gets it. */
export function answersText(questions: readonly QuestionDto[], answers: readonly (AnswerDto | null)[]): string {
  return questions
    .flatMap(({ question, options }, index) => {
      const answer = answers[index] ?? null;
      if (answer === null) return [question, "  → Skipped"];
      const { selected, own } = answer;
      return [question, ...options.filter((_option, number) => selected.includes(number)).map(({ label }) => `  → ${label}`), ...(own === null ? [] : [ownAnswerText(own)])];
    })
    .join("\n");
}

/** Further lines are indented, so that none of them reads like another answer or question. */
function ownAnswerText(own: string): string {
  return `  → Own answer: ${own.trim().replace(/\r\n/g, "\n").split(LINE_BREAK).join("\n    ")}`;
}
