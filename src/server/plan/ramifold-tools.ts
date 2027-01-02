import { randomBytes, timingSafeEqual } from "node:crypto";
import type { QuestionDto } from "../../shared/api-schemas";
import type { LoadedPlan } from "../area/plan-validator";
import type { AiRequestKind } from "./ai-request-coordinator";
import type { PlanRegistry } from "./plan-registry";
import { checkQuestions } from "./questions";
import { applyResultChange } from "./result-change";
import { latestResultVersion } from "./tree-model";

// Access of the running AI request to the tools of Ramifold (ADR-009): propose_result_change (#547) and ask_questions
// (#558). Its token, the text of the result the AI knows, the rejections and the last recorded call of each tool. Saves
// nothing; the chat saves proposal and questions with their answer.

export type RamifoldToolName = "propose_result_change" | "ask_questions";

/** A change recorded for the running answer; `baseVersionId`: the result it was made for, null without one. */
export type ResultChangeProposal = { baseVersionId: string | null; content: string };

/** What the AI handed over with its answer: the last recorded call of each tool. */
export type ToolOutput = { proposal: ResultChangeProposal | null; questions: QuestionDto[] | null };

/** The answer of a tool call, written for the AI. */
export type ToolAnswer = { isError: boolean; text: string };

type Access = {
  requestId: string;
  kind: AiRequestKind;
  planId: string;
  nodeId: string;
  token: string;
  /** The text that went with the messages of the request; a new run starts with it again. */
  told: string | null;
  /** The text the AI knows now: `told`, or the one of a later rejection. */
  known: string | null;
  /** Counted for each tool on its own. */
  rejections: Record<RamifoldToolName, number>;
} & ToolOutput;

/** From this rejection on the AI is told to stop, and no further call is taken. */
const MAX_REJECTIONS = 3;

/** Without a call yet; a new object for every run, because the calls change it. */
const nothingCalled = () => ({ rejections: { propose_result_change: 0, ask_questions: 0 }, proposal: null, questions: null });

const RECORDED: Record<RamifoldToolName, string> = {
  propose_result_change: "Recorded. Ramifold shows it to the planner after your answer. Do not say that it is saved.",
  ask_questions: "Recorded. Ramifold shows the questions below your answer. End your answer now. Do not repeat the questions and do not assume answers.",
};
const NOT_DONE: Record<RamifoldToolName, string> = {
  propose_result_change: "The result was not changed.",
  ask_questions: "The questions were not recorded.",
};
const STOP = "Do not call this tool again in this answer.";

export class RamifoldTools {
  /** At most one AI request runs per instance (REQ-069), so there is at most one access. */
  private access: Access | null = null;

  constructor(
    private readonly deps: {
      planRegistry: Pick<PlanRegistry, "getLoaded">;
      /** Port of the HTTP server; known only once it listens. */
      port(): number;
    },
  ) {}

  /** Opens the access of a request; the token is valid until `close`, also for the new run after `session_unknown`. */
  open(request: { requestId: string; kind: AiRequestKind; planId: string; nodeId: string }): { url: string; token: string } {
    const url = `http://127.0.0.1:${this.deps.port()}/mcp`;
    const token = randomBytes(32).toString("base64url");
    this.access = { ...request, token, told: null, known: null, ...nothingCalled() };
    return { url, token };
  }

  /** The text of the result the AI knows with this request. */
  told(requestId: string, content: string | null): void {
    if (this.access?.requestId === requestId) this.access = { ...this.access, told: content, known: content };
  }

  /** New run after `session_unknown`: known text as with `told`, no recorded call, no rejections. */
  restart(requestId: string): void {
    const access = this.access;
    // A new object, so that a call of the first run that is still running records nothing (see `call`).
    if (access?.requestId === requestId) this.access = { ...access, known: access.told, ...nothingCalled() };
  }

  accepts(token: string): boolean {
    if (this.access === null) return false;
    const expected = Buffer.from(this.access.token);
    const actual = Buffer.from(token);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }

  /** A call of a tool: records the change or the questions, or rejects them with a reason. */
  async call(token: string, name: RamifoldToolName, input: unknown): Promise<ToolAnswer> {
    const ended = refused(`This request has ended. ${NOT_DONE[name]}`);
    const access = this.access;
    if (access === null || !this.accepts(token)) return ended;
    if (access.kind !== "chat") return refused(`This tool is not available for this task. ${NOT_DONE[name]} Finish the task without it.`);
    const { state, plan } = await this.deps.planRegistry.getLoaded(access.planId);
    // The request may have ended or started its new run meanwhile.
    if (this.access !== access) return ended;
    if (access.rejections[name] >= MAX_REJECTIONS) return refused(closing(access, name).join("\n\n"));
    if (state === "read_only") return reject(access, name, "The plan is read-only at the moment.");
    if (!plan.nodes.some((node) => node.id === access.nodeId)) return reject(access, name, "The node was deleted.");
    return name === "ask_questions" ? ask(access, input) : propose(access, plan, input);
  }

  /** Ends the access; the last recorded call of each tool. */
  close(requestId: string): ToolOutput {
    if (this.access?.requestId !== requestId) return { proposal: null, questions: null };
    const { proposal, questions } = this.access;
    this.access = null;
    return { proposal, questions };
  }
}

/** Records the change; a rejection also gives the current text of the result. */
function propose(access: Access, plan: LoadedPlan, input: unknown): ToolAnswer {
  const version = latestResultVersion(plan.results.get(access.nodeId) ?? []);
  const current = version?.content ?? null;
  const currentText = current === null ? "The node has no result." : `The current result:\n${current}`;
  if (current !== access.known) {
    access.known = current;
    return reject(access, "propose_result_change", "The result has changed since you last got it. Base your change on the current one.", currentText);
  }
  const outcome = applyResultChange(current, input);
  if (!outcome.ok) return reject(access, "propose_result_change", outcome.reason, currentText);
  access.proposal = { baseVersionId: version?.id ?? null, content: outcome.content };
  return { isError: false, text: RECORDED.propose_result_change };
}

function ask(access: Access, input: unknown): ToolAnswer {
  const outcome = checkQuestions(input);
  if (!outcome.ok) return reject(access, "ask_questions", outcome.reason);
  access.questions = outcome.questions;
  return { isError: false, text: RECORDED.ask_questions };
}

function refused(text: string): ToolAnswer {
  return { isError: true, text };
}

/** The current text comes last, so that nothing after it can be taken for a part of it. */
function reject(access: Access, name: RamifoldToolName, reason: string, currentText?: string): ToolAnswer {
  access.rejections[name] += 1;
  const parts = [`Rejected: ${reason}`, ...closing(access, name)];
  if (currentText !== undefined) parts.push(currentText);
  return refused(parts.join("\n\n"));
}

/** What the planner still sees of the tool, and from the last rejection on the end of its calls. */
function closing(access: Access, name: RamifoldToolName): string[] {
  const last = access.rejections[name] >= MAX_REJECTIONS;
  if (name === "propose_result_change") {
    return [
      ...(last ? [`${STOP} Tell the planner that the change failed.`] : []),
      ...(access.proposal === null ? [] : ["Ramifold still shows the planner your last recorded change."]),
    ];
  }
  if (access.questions === null) return last ? [`${STOP} Ask your questions in plain text.`] : [];
  // The recorded questions are shown, so they must not come as text too.
  return ["Ramifold still shows your last recorded questions.", ...(last ? [`${STOP} End your answer now.`] : [])];
}
