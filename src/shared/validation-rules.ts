// Validation rules for the dialogs and the server alike (TechSpec 2.0, 4.3): the web-ui checks on submit, the server
// at its boundary; a violation is `422 validation_failed` with `{fields: [{field, rule}]}`.

export type ValidationRuleName = "required" | "max_length";

export type RuleResult = { valid: true; value: string } | { valid: false; rule: ValidationRuleName };

export const TITLE_MAX_LENGTH = 200;

/** Title of a plan or node (TechSpec 2.0, 3.1): trimmed, 1 to 200 Unicode code points; returns the trimmed value. */
export function titleRule(title: string): RuleResult {
  const value = title.trim();
  if (value === "") return { valid: false, rule: "required" };
  if ([...value].length > TITLE_MAX_LENGTH) return { valid: false, rule: "max_length" };
  return { valid: true, value };
}

/** Limits of the questions of the AI to the planner (#558, #559); the texts in Unicode code points. */
export const QUESTION_LIMITS = { maxQuestions: 4, question: 300, label: 80, description: 200, minOptions: 2, maxOptions: 4 } as const;

/**
 * A text that must not be empty, for example a result (TechSpec 2.5, 3.1): trimmed only for the check; returns the
 * text unchanged, because it is saved as typed.
 */
export function nonEmptyTextRule(text: string): RuleResult {
  return text.trim() === "" ? { valid: false, rule: "required" } : { valid: true, value: text };
}
