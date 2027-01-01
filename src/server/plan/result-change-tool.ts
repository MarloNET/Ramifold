import { randomBytes, timingSafeEqual } from "node:crypto";
import type { AiRequestKind } from "./ai-request-coordinator";
import type { PlanRegistry } from "./plan-registry";
import { applyResultChange } from "./result-change";
import { latestResultVersion } from "./tree-model";

// Access of the running AI request to the tool propose_result_change (#547, ADR-009): its token, the text of the result
// the AI knows, the rejections and the last recorded proposal. Saves nothing; the chat saves the proposal with its answer.

/** A change recorded for the running answer; `baseVersionId`: the result it was made for, null without one. */
export type ResultChangeProposal = { baseVersionId: string | null; content: string };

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
  rejections: number;
  proposal: ResultChangeProposal | null;
};

/** From this rejection on the AI is told to stop, and no further call is taken. */
const MAX_REJECTIONS = 3;

const RECORDED = "Recorded. Ramifold shows it to the planner after your answer. Do not say that it is saved.";
const ENDED = "This request has ended. The result was not changed.";
const NOT_IN_THIS_REQUEST = "This tool is not available for this task. The result was not changed. Finish the task without it.";
const STOP = "Do not call this tool again in this answer. Tell the planner that the change failed.";

export class ResultChangeTool {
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
    this.access = { ...request, token, told: null, known: null, rejections: 0, proposal: null };
    return { url, token };
  }

  /** The text of the result the AI knows with this request. */
  told(requestId: string, content: string | null): void {
    if (this.access?.requestId === requestId) this.access = { ...this.access, told: content, known: content };
  }

  /** New run after `session_unknown`: known text as with `told`, no proposal, no rejections. */
  restart(requestId: string): void {
    const access = this.access;
    // A new object, so that a call of the first run that is still running records nothing (see `call`).
    if (access?.requestId === requestId) this.access = { ...access, known: access.told, rejections: 0, proposal: null };
  }

  accepts(token: string): boolean {
    if (this.access === null) return false;
    const expected = Buffer.from(this.access.token);
    const actual = Buffer.from(token);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }

  /** A call of the tool: records the change, or rejects it with a reason and the current text. */
  async call(token: string, input: unknown): Promise<ToolAnswer> {
    const access = this.access;
    if (access === null || !this.accepts(token)) return refused(ENDED);
    if (access.kind !== "chat") return refused(NOT_IN_THIS_REQUEST);
    const { state, plan } = await this.deps.planRegistry.getLoaded(access.planId);
    // The request may have ended or started its new run meanwhile.
    if (this.access !== access) return refused(ENDED);
    if (access.rejections >= MAX_REJECTIONS) return refused(STOP);
    if (state === "read_only") return reject(access, "The plan is read-only at the moment.");
    if (!plan.nodes.some((node) => node.id === access.nodeId)) return reject(access, "The node was deleted.");

    const version = latestResultVersion(plan.results.get(access.nodeId) ?? []);
    const current = version?.content ?? null;
    const currentText = current === null ? "The node has no result." : `The current result:\n${current}`;
    if (current !== access.known) {
      access.known = current;
      return reject(access, "The result has changed since you last got it. Base your change on the current one.", currentText);
    }
    const outcome = applyResultChange(current, input);
    if (!outcome.ok) return reject(access, outcome.reason, currentText);
    access.proposal = { baseVersionId: version?.id ?? null, content: outcome.content };
    return { isError: false, text: RECORDED };
  }

  /** Ends the access; the last recorded proposal. */
  close(requestId: string): ResultChangeProposal | null {
    if (this.access?.requestId !== requestId) return null;
    const { proposal } = this.access;
    this.access = null;
    return proposal;
  }
}

function refused(text: string): ToolAnswer {
  return { isError: true, text };
}

/** The current text comes last, so that nothing after it can be taken for a part of it. */
function reject(access: Access, reason: string, currentText?: string): ToolAnswer {
  access.rejections += 1;
  const parts = [`Rejected: ${reason}`];
  if (access.rejections >= MAX_REJECTIONS) parts.push(STOP);
  if (access.proposal !== null) parts.push("Ramifold still shows the planner your last recorded change.");
  if (currentText !== undefined) parts.push(currentText);
  return refused(parts.join("\n\n"));
}
