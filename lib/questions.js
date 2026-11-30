// Question cards in a node chat: Claude appends a ```ramifold-questions block with JSON to its
// answer; we cut it out, validate it and store it next to the message. The user's choices go back
// to Claude as an ordinary chat message (the built-in AskUserQuestion tool does not work in `claude -p`).
'use strict';

const MAX_QUESTIONS = 4;
const MAX_OPTIONS = 4;
const FENCE = 'ramifold-questions';

const QUESTION_RULES = `# Asking the user questions (question cards)
When a real decision is due that has a few clear options, you may ask the user with question cards instead of prose.
Use them sparingly: only for genuine decisions, not for small talk or things you can decide or research yourself.
To ask, end your answer with exactly one fenced block like this and write nothing after it:
\`\`\`${FENCE}
{"questions":[{"question":"Full question ending with a question mark?","header":"Short tag","multiSelect":false,"options":[{"label":"Option (1-5 words)","description":"What it means, trade-offs","recommended":true},{"label":"Other option","description":"..."}]}]}
\`\`\`
- 1-${MAX_QUESTIONS} questions, each with 2-${MAX_OPTIONS} distinct options. The UI adds a free-text answer itself; do not add an "Other" option.
- "header" is a tag of at most 12 characters.
- Set "multiSelect": true only when the options do not exclude each other.
- If you have a well-founded recommendation, mark at most one option per question with "recommended": true and give the reason in its description.
- Write the explanation before the block in normal text; the block holds only the questions.
- The user's answers arrive as the next chat message. If the user replies with something else instead, discuss it and ask again later if still needed.`;

const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);

function normalizeQuestion(q) {
  if (!q || typeof q !== 'object') return null;
  const question = str(q.question, 500);
  if (!question) return null;
  const seen = new Set();
  const options = [];
  for (const o of Array.isArray(q.options) ? q.options : []) {
    const label = str(o && o.label, 120);
    if (!label || seen.has(label)) continue;
    seen.add(label);
    options.push({ label, description: str(o.description, 600), recommended: o.recommended === true });
    if (options.length === MAX_OPTIONS) break;
  }
  if (options.length < 2) return null;
  let hadRecommended = false;
  for (const o of options) {
    if (o.recommended && hadRecommended) o.recommended = false;
    if (o.recommended) hadRecommended = true;
  }
  return { question, header: str(q.header, 20), multiSelect: q.multiSelect === true, options };
}

// Returns {text, questions}: text without the block, questions validated (or null).
// A missing or broken block leaves the text untouched so nothing Claude wrote gets lost.
function extractQuestions(text) {
  const re = new RegExp('```' + FENCE + '[ \\t]*\\r?\\n([\\s\\S]*?)```', 'g');
  let match;
  let last = null;
  while ((match = re.exec(text))) last = match;
  if (!last) return { text, questions: null };
  let data;
  try {
    data = JSON.parse(last[1]);
  } catch {
    return { text, questions: null };
  }
  const list = Array.isArray(data) ? data : data && data.questions;
  const questions = (Array.isArray(list) ? list : []).map(normalizeQuestion).filter(Boolean).slice(0, MAX_QUESTIONS);
  if (!questions.length) return { text, questions: null };
  const rest = (text.slice(0, last.index) + text.slice(last.index + last[0].length)).trim();
  return { text: rest, questions };
}

// Checks the user's answers against the open questions; throws a readable error otherwise.
// answers: [{selected: [label, ...], custom: "..."}], one per question.
function normalizeAnswers(questions, answers) {
  if (!Array.isArray(answers) || answers.length !== questions.length) {
    throw new Error('Please answer every question.');
  }
  return questions.map((q, i) => {
    const a = answers[i] || {};
    const labels = new Set(q.options.map((o) => o.label));
    const selected = [...new Set((Array.isArray(a.selected) ? a.selected : []).map(String))].filter((l) => labels.has(l));
    const custom = str(a.custom, 2000);
    if (!q.multiSelect && selected.length + (custom ? 1 : 0) > 1) {
      throw new Error(`Question ${i + 1} allows only one answer.`);
    }
    if (!selected.length && !custom) throw new Error(`Question ${i + 1} has no answer.`);
    return { selected, custom };
  });
}

function formatAnswers(questions, answers, note = '') {
  const lines = ['Antworten auf deine Fragen:'];
  questions.forEach((q, i) => {
    const a = answers[i];
    const parts = [...a.selected];
    if (a.custom) parts.push(`Eigene Antwort: ${a.custom}`);
    lines.push(`${i + 1}. ${q.question} → ${parts.join('; ')}`);
  });
  const extra = str(note, 4000);
  if (extra) lines.push('', extra);
  return lines.join('\n');
}

// Plain-text version for the chat history handed to a new Claude session.
function questionsAsText(questions) {
  const lines = ['[Question cards shown to the user]'];
  questions.forEach((q, i) => {
    lines.push(`${i + 1}. ${q.question}${q.multiSelect ? ' (multiple answers allowed)' : ''}`);
    for (const o of q.options) {
      lines.push(`   - ${o.label}${o.recommended ? ' (recommended)' : ''}${o.description ? `: ${o.description}` : ''}`);
    }
  });
  return lines.join('\n');
}

module.exports = { QUESTION_RULES, extractQuestions, normalizeAnswers, formatAnswers, questionsAsText, FENCE };
