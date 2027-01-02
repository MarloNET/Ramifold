import fsp from "node:fs/promises";
import path from "node:path";
import { TerminalOutput } from "../../src/server/cli/terminal-output";
import { messages } from "../../src/web/text/messages";

const { demoAnswers } = (await import(path.resolve(import.meta.dirname, "../../tools/fake-claude/scenarios.mjs"))) as {
  demoAnswers: { chat: string; suggest: string; summarize: string };
};

// Comparison for REQ-068 (task #164): every collected text of the web-ui and every terminal line must come from
// `messages` or `TerminalOutput`; the only exceptions are contents of the planner and of the AI. A text that is neither
// is reported as foreign (for example a German text of the browser or of a library).

/** Stands for a value a text is built with (title, number, path); it becomes a wildcard in the pattern. */
const SLOT = "";

type Messages = typeof messages;
type FunctionKey = { [K in keyof Messages]: Messages[K] extends (...args: never[]) => string ? K : never }[keyof Messages];
type Children = readonly { number: string; title: string }[];

const AI_CAUSES = Object.keys(messages).filter((key) => /^MSG-015\.[a-z_]+$/.test(key)) as (keyof Messages)[];
const SAVE_CAUSES = Object.keys(messages).filter((key) => /^MSG-002\.[a-z_]+$/.test(key)) as (keyof Messages)[];
const causeTexts = (keys: (keyof Messages)[]) => keys.map((key): [string] => [messages[key] as string]);
const nodeRef: [string | null, string][] = [[SLOT, SLOT], [null, SLOT]];
const counts: [number][] = [[1], [7]];
const one: Children = [{ number: SLOT, title: SLOT }];

/**
 * The arguments each text function is rendered with. Causes are the real short texts, so a cause from elsewhere is
 * foreign; everything else is a slot. Typed over all function keys: a new text function does not compile without samples.
 */
const MESSAGE_SAMPLES: { [K in FunctionKey]: Parameters<Messages[K]>[] } = {
  "AppHeader.projectFolder": [[SLOT]],
  "MSG-002": causeTexts(SAVE_CAUSES),
  "MSG-003.message": nodeRef,
  "MSG-003.request": nodeRef,
  "MSG-005": [[SLOT]],
  "MSG-005.affected": nodeRef,
  "MSG-007": causeTexts(AI_CAUSES),
  "MSG-010": [[SLOT]],
  "MSG-015": causeTexts(AI_CAUSES),
  "MSG-016": causeTexts(AI_CAUSES),
  "UI-001.pageTitle": [[SLOT]],
  "pageTitle.stopped": [[SLOT]],
  "UI-003.pageTitle": [[SLOT, SLOT]],
  "UI-003.aiRequestRunning": nodeRef,
  "UI-003.summaryRunning": nodeRef,
  "UI-003.deletedReference": [[SLOT, SLOT]],
  "UI-003.referenceAdded": [[SLOT]],
  "UI-003.referenceRemoved": [[SLOT]],
  "UI-003.referenceSelected": [[SLOT]],
  "UI-004.summaryRunning": nodeRef,
  "UI-003.newSection": [[SLOT]],
  "UI-003.movedToPosition": counts,
  "UI-003.resultChangeCounts": [[1, 1], [7, 7]],
  "UI-003.unchangedLines": counts,
  "UI-003.questionOf": [[1, 4]],
  "UI-003.progressCount": [[3, 12]],
  "UI-003.backflow": [[one], [[...one, ...one]]],
  "UI-004.saved": [[SLOT]],
  "UI-004.startedFromMessage": [[SLOT]],
  "UI-004.discardText": nodeRef,
  "UI-005.title": nodeRef,
  "UI-005.count": counts,
  "UI-005.suggestion": counts,
  "UI-005.selectSuggestion": counts,
  "UI-005.possibleDuplicate": [[SLOT, SLOT]],
  "UI-005.selectedCount": [[3, 12]],
  "UI-005.addSelected": counts,
  "UI-005.added": counts,
  "UI-005.showSuggestions": counts,
  "UI-006.addChildTitle": nodeRef,
  "UI-006.renameTitle": nodeRef,
  "UI-006.editObjectiveTitle": nodeRef,
  "UI-007.title": nodeRef,
  "UI-007.nodeCount": counts,
  "UI-007.chatCount": counts,
  "UI-007.fixedPlanCount": counts,
  "UI-008.title": nodeRef,
  "UI-010.text": nodeRef,
  "UI-010.adoptText": nodeRef,
  "UI-011.title": [[SLOT]],
};

/** Arguments of each method of TerminalOutput; `errorLine` takes the line of ErrorReporter (ERROR_LINE). */
const TERMINAL_SAMPLES: { [K in keyof TerminalOutput]: Parameters<TerminalOutput[K]>[] } = {
  ready: [[SLOT, 7]],
  simulatedMode: [[]],
  agentNotFound: [[]],
  agentTooOld: [[]],
  folderProblem: [[SLOT, "missing"], [SLOT, "not_a_folder"], [SLOT, "not_writable"]],
  alreadyRunning: [[SLOT, 7]],
  processNotResponding: [[7, SLOT]],
  areaDamaged: [[SLOT]],
  areaFromNewerVersion: [[SLOT]],
  invalidPort: [[SLOT]],
  portInUse: [[7]],
  unexpectedError: [[SLOT]],
  errorLine: [],
};

/**
 * Error line of ErrorReporter (TechSpec 2.14): `[ramifold] <at> <kind>` and then only `key=value` tokens and one
 * detail without spaces (errno code, exit code, signal); no prose.
 */
const ERROR_LINE = /^\[ramifold\] \d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z [a-z_]+( [a-z]+=\S+)*( [^\s=]+)?$/;

/** Dates and times the web-ui formats with `Intl.DateTimeFormat("en-US")`: "Nov 24, 2026", "Nov 24, 10:42". */
const ENGLISH_DATE = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2}(, \d{4})?(, \d{2}:\d{2})?$/;

/** A path (project folder, file in the Ramifold area): one word with a slash, data and not language. */
const PATH = /^[^\s/]*\/\S*$/;

export type TextSource = {
  /** Full texts with a wildcard per slot and per number. */
  patterns: RegExp[];
  /** The fixed parts between the slots; an element can show a text in several pieces. */
  pieces: string[];
};

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function toSource(texts: string[]): TextSource {
  const patterns = texts.map(
    (text) => new RegExp(`^${escape(normalize(text)).replaceAll(SLOT, "(.+?)").replace(/\d+/g, "\\d+")}$`, "s"),
  );
  const pieces = texts.flatMap((text) => normalize(text).split(new RegExp(`${SLOT}|\\d+`))).map((piece) => piece.trim());
  return { patterns, pieces: pieces.filter((piece) => /\p{L}/u.test(piece)) };
}

export function normalize(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** All texts of `messages`, text functions rendered with their samples. */
export function messageSource(): TextSource {
  const samples = MESSAGE_SAMPLES as Record<string, unknown[][]>;
  const texts = Object.entries(messages).flatMap(([key, value]) =>
    typeof value === "string" ? [value] : samples[key]!.map((args) => (value as (...a: unknown[]) => string)(...args)),
  );
  return toSource(texts);
}

/** All lines of TerminalOutput, rendered with their samples. */
export function terminalSource(): TextSource {
  const lines: string[] = [];
  const stream = { write: (text: string) => (lines.push(...text.split("\n").filter(Boolean)), true) };
  const terminal = new TerminalOutput({ stdout: stream, stderr: stream });
  for (const [method, samples] of Object.entries(TERMINAL_SAMPLES)) {
    for (const args of samples) (terminal[method as keyof TerminalOutput] as (...a: unknown[]) => void)(...args);
  }
  return toSource(lines);
}

/** Method names of TerminalOutput (for the completeness check of the samples). */
export const TERMINAL_METHODS = Object.keys(TERMINAL_SAMPLES);

/** Contents of the AI that the simulated Claude Code answers with (tools/fake-claude/scenarios.mjs). */
export function fakeAiContents(): string[] {
  const suggestions = (JSON.parse(demoAnswers.suggest) as { suggestions: { title: string; objective: string }[] }).suggestions;
  return [demoAnswers.chat, demoAnswers.summarize, ...suggestions.flatMap((s) => [s.title, s.objective])];
}

/**
 * Contents of the planner and of the AI as saved in the Ramifold area of `projectFolder`: every string value of the
 * JSON and JSONL files (titles, objectives, results, chat messages, AI answers, suggestions).
 */
export async function areaContents(projectFolder: string): Promise<string[]> {
  const area = path.join(projectFolder, ".ramifold");
  const entries = await fsp.readdir(area, { recursive: true, withFileTypes: true }).catch(() => []);
  const strings: string[] = [];
  const collect = (value: unknown) => {
    if (typeof value === "string") strings.push(value);
    else if (value !== null && typeof value === "object") Object.values(value).forEach(collect);
  };
  for (const entry of entries) {
    if (!entry.isFile() || !/\.jsonl?$/.test(entry.name)) continue;
    const text = await fsp.readFile(path.join(entry.parentPath, entry.name), "utf8").catch(() => "");
    for (const line of entry.name.endsWith(".jsonl") ? text.split("\n") : [text]) {
      try {
        collect(JSON.parse(line));
      } catch {
        // an empty line or a deliberately damaged file of a seed scenario: no content
      }
    }
  }
  return strings;
}

/**
 * The texts among `texts` that come neither from `source` nor from `contents`. A text is accepted if it
 * - contains no letter (numbers like "2.1", punctuation),
 * - matches a full text of the source or an English date,
 * - is part of a content (Markdown is shown without its marks, an answer arrives in parts),
 * - or, once every content it contains is cut out, consists only of fixed pieces of the source.
 */
export function foreignTexts(texts: string[], source: TextSource, contents: string[]): string[] {
  const contentParts = [...new Set(contents.flatMap((c) => [normalize(c), ...c.split("\n").map(normalize)]))]
    .filter((c) => c.length >= 2)
    .sort((a, b) => b.length - a.length);
  const fromSource = (text: string) =>
    !/\p{L}/u.test(text) ||
    PATH.test(text) ||
    ENGLISH_DATE.test(text) ||
    source.patterns.some((pattern) => pattern.test(text)) ||
    source.pieces.some((piece) => piece.includes(text));
  const accepted = (text: string) => {
    if (fromSource(text)) return true;
    // a part of a content: rendered Markdown, a streamed part of an answer
    if (contentParts.some((content) => content.includes(text))) return true;
    let rest = [text];
    for (const content of contentParts) rest = rest.flatMap((part) => part.split(content));
    // texts joined from several messages ("<title>, <status>, Draft", "<title> · <status>"): digits and punctuation
    // separate the parts
    const parts = rest.flatMap((part) => part.split(/[^\p{L}\s'’…-]+/u)).map(normalize);
    return parts.filter((part) => /\p{L}/u.test(part)).every(fromSource);
  };
  return [...new Set(texts.map(normalize).filter(Boolean))].filter((text) => !accepted(text));
}

/** The terminal lines among `output` that are neither a line of TerminalOutput nor an error line of ErrorReporter. */
export function foreignTerminalLines(output: string): string[] {
  const source = terminalSource();
  return output
    .split("\n")
    .filter((line) => line.trim() !== "")
    .filter((line) => !ERROR_LINE.test(line) && !source.patterns.some((pattern) => pattern.test(normalize(line))));
}
