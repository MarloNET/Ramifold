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
