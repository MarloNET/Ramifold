import { CAUSE_CODES, type CauseCode } from "../../shared/codes";
import type { AiRequestFinishedEvent, AiRequestInfo } from "../../shared/sse-events";
import type { AgentGateway } from "../agent/agent-gateway";
import type { AbortReason, AgentRunFile, AgentRunHandle, AgentRunResult, AgentRunSpec, AgentSession } from "../agent/agent-port";
import type { AreaStore } from "../area/area-store";
import { isoNow, systemClock, type Clock } from "../clock";
import type { WindowHub } from "../events/window-hub";
import { newId } from "../ids";
import type { ErrorReporter } from "../observability/error-reporter";
import type { ConsentService } from "./consent-service";
import {
  AgentUnavailableError,
  AiRequestNotFoundError,
  AiRequestRunningError,
  NodeNotFoundError,
  PlanReadOnlyError,
  SaveFailedError,
  writeCauseOf,
} from "./plan-errors";
import type { PlanRegistry } from "./plan-registry";
import { buildTree } from "./tree-model";

// One AI request per instance (TechSpec 2.6, REQ-069): preconditions 1 to 7, the run files, the only start of the
// agent, abort, end and the orderly shutdown (TechSpec 2.1), and the one fallback run after `session_unknown` of a fork
// (TechSpec 2.8). Knows neither chat nor suggestions: the kind services hand over checks, context, message and their
// saving as an AiRequestOrder.

export type AiRequestKind = AiRequestInfo["kind"];

/** What `ai_request_finished` reports about the end; set by the kind service (chat: TechSpec 2.7). */
export type AiRequestEnd = Pick<AiRequestFinishedEvent, "outcome" | "cause" | "saved" | "reason">;

/** Context, message for stdin and session of a run, built in step 7 while the slot is held (TechSpec 2.6, 2.8). */
export type AiRequestRun = { context: string; message: string; session: AgentSession };

/** An AI request of a kind service (chat, suggestions, summary); every hook is optional except `prepare`. */
export type AiRequestOrder = {
  kind: AiRequestKind;
  planId: string;
  nodeId: string;
  /** The window that started the request. */
  windowId: string;
  /** Step 2: kind-specific check (for example text not empty); throws to reject. */
  check?(): void | Promise<void>;
  /** Step 6: kind-specific saving before the run (only chat: append the question). */
  saveBefore?(): Promise<void>;
  /** Step 7: reads chat and session entry, builds the context and plans the session. */
  prepare(requestId: string): Promise<AiRequestRun>;
  /**
   * Fallback after a `fork` run ended with `session_unknown` (TechSpec 2.8, suggestions and summary only): the run with
   * a new one-time session, started exactly once under the same request id while the slot stays held. Without it, or
   * if it throws, the `session_unknown` of the fork is the end.
   */
  prepareFallback?(requestId: string): Promise<AiRequestRun>;
  onText?(text: string): void;
  onSessionId?(sessionId: string): void;
  /**
   * End of the request, before the slot is freed: kind-specific saving (chat: answer and session entry, TechSpec
   * 2.7). Without it, or if it throws, the end is derived from the result with `saved: false`.
   */
  finish?(result: AgentRunResult): Promise<AiRequestEnd>;
};

type Slot = {
  info: AiRequestInfo;
  windowId: string;
  startedAt: string;
  handle: AgentRunHandle | null;
  /** Set by `abort()` and `stopForShutdown()`; a fallback run is then no longer started. */
  abortedBy: AbortReason | null;
  /** Resolves once the end is handled completely (slot free, files deleted, event sent, error reported). */
  ended: Promise<void> | null;
  /** Resolves once the start attempt of steps 4 to 7 has ended, however (TechSpec 2.6, v0.20, N-18). */
  attempt: Promise<void>;
};

/** The answer to a request caught by the orderly shutdown: neither fulfilled nor rejected (TechSpec 2.6, N-18). */
const NO_ANSWER = new Promise<never>(() => undefined);

/** Causes that end a request without an entry in the error report (TechSpec 2.6 "Ende jeder Anfrage", 2.14). */
const UNREPORTED_CAUSES: readonly CauseCode[] = ["aborted_by_planner", "external_change"];

export class AiRequestCoordinator {
  private slot: Slot | null = null;
  /** Set synchronously by `stopForShutdown()` and never reset (TechSpec 2.6, v0.20, N-18). */
  private stopping = false;
  private readonly clock: Clock;

  constructor(
    private readonly deps: {
      /** Canonical project folder; working directory of every run. */
      projectFolder: string;
      planRegistry: Pick<PlanRegistry, "getLoaded">;
      consentService: Pick<ConsentService, "assertConfirmed">;
      agentGateway: Pick<AgentGateway, "ensureAvailable" | "runFiles" | "run">;
      areaStore: Pick<AreaStore, "writeRunFiles" | "deleteRunFiles">;
      windowHub: Pick<WindowHub, "aiRequestStarted" | "aiRequestFinished">;
      errorReporter: Pick<ErrorReporter, "report">;
      clock?: Clock;
    },
  ) {
    this.clock = deps.clock ?? systemClock;
  }

  /** The running AI request, or null (TechSpec 3.3). */
  get running(): AiRequestInfo | null {
    return this.slot?.info ?? null;
  }

  /**
   * Preconditions 1 to 7 of TechSpec 2.6 in this order; the slot is taken synchronously in step 3 and freed again by
   * every later rejection. Returns once the run files are saved and the process is started, before `202`. Once the
   * orderly shutdown has begun, the returned promise never settles: in step 3 before any slot is taken, or at the check
   * point right before `AgentGateway.run` (TechSpec 2.6, v0.20, N-18).
   */
  async start(order: AiRequestOrder): Promise<{ requestId: string }> {
    // 1. Plan readable and not read-only, node exists.
    const runtime = await this.deps.planRegistry.getLoaded(order.planId);
    if (runtime.state === "read_only") throw new PlanReadOnlyError(order.planId, runtime.plan.title);
    const node = buildTree(runtime.plan).find((candidate) => candidate.id === order.nodeId);
    if (node === undefined) throw new NodeNotFoundError(order.planId, order.nodeId);
    // 2. Kind-specific check.
    await order.check?.();
    // 3. No new request after the shutdown has begun; slot free, else 409 with the running request; taken here
    // without an await in between.
    if (this.stopping) return NO_ANSWER;
    if (this.slot !== null) throw new AiRequestRunningError(this.slot.info);
    const requestId = newId();
    const info: AiRequestInfo = {
      requestId,
      planId: order.planId,
      nodeId: order.nodeId,
      nodeNumber: node.number,
      nodeTitle: node.title,
      kind: order.kind,
    };
    let attemptEnded!: () => void;
    const attempt = new Promise<void>((resolve) => (attemptEnded = resolve));
    let spec!: AgentRunSpec;
    const slot: Slot = {
      info,
      windowId: order.windowId,
      startedAt: isoNow(this.clock),
      handle: null,
      abortedBy: null,
      ended: null,
      attempt,
    };
    this.slot = slot;
    try {
      // 4. Data notice confirmed.
      await this.deps.consentService.assertConfirmed();
      // 5. Claude Code available by the last finding or a new check.
      await this.ensureAgent(info);
      // 6. Kind-specific saving before the run.
      await order.saveBefore?.();
      // 7. Context and session, run files, start.
      const run = await order.prepare(requestId);
      spec = {
        requestId,
        projectFolder: this.deps.projectFolder,
        ...run,
        onText: (text) => order.onText?.(text),
        onSessionId: (sessionId) => order.onSessionId?.(sessionId),
      };
      slot.handle = await this.startRun(info, spec);
    } catch (error) {
      if (this.slot === slot) this.slot = null;
      attemptEnded();
      throw error;
    }
    if (slot.handle === null) {
      // Stopped at the check point: no process, no event, no hook of the kind and no answer.
      if (this.slot === slot) this.slot = null;
      attemptEnded();
      return NO_ANSWER;
    }
    slot.ended = this.settle(slot, order, spec);
    this.deps.windowHub.aiRequestStarted(info);
    attemptEnded();
    return { requestId };
  }

  /**
   * POST /api/ai-requests/:requestId/abort (TechSpec 2.6, REQ-021): ends the process (SIGTERM, after 3 s SIGKILL) and
   * resolves once the request has ended and the slot is free; `404 ai_request_not_found` if it no longer runs.
   */
  async abort(requestId: string): Promise<void> {
    const slot = this.slot;
    if (slot?.info.requestId !== requestId || slot.handle === null || slot.ended === null) {
      throw new AiRequestNotFoundError();
    }
    slot.abortedBy = "planner";
    slot.handle.abort("planner");
    await slot.ended;
  }

  /**
   * Hook of the orderly shutdown (TechSpec 2.1, 2.6 "Beenden während einer KI-Anfrage", REQ-028): sets `stopping`
   * before any await, waits for a start attempt of steps 4 to 7 (it ends at the check point or with its own outcome),
   * then a running request ends with `instance_stopped`, its kind service saves as usual, the slot is freed and the run
   * files are deleted. Resolves at once without a held slot.
   */
  async stopForShutdown(): Promise<void> {
    this.stopping = true;
    const slot = this.slot;
    if (slot === null) return;
    // A started run has `ended` set before its attempt ends; only a start attempt still running is waited for.
    if (slot.ended === null) await slot.attempt;
    if (slot.handle === null || slot.ended === null) return;
    slot.abortedBy ??= "instance_stopped";
    slot.handle.abort("instance_stopped");
    await slot.ended;
  }

  /** Precondition 5: a negative finding is checked again; still negative → 409, reported as `ai_request_failed`. */
  private async ensureAgent(info: AiRequestInfo): Promise<void> {
    const finding = await this.deps.agentGateway.ensureAvailable();
    if (finding.status === "ok") return;
    const cause = finding.status === "too_old" ? "agent_too_old" : "agent_not_found";
    await this.deps.errorReporter.report({
      kind: "ai_request_failed",
      cause,
      planId: info.planId,
      nodeId: info.nodeId,
      nodeNumber: info.nodeNumber,
      requestKind: info.kind,
    });
    throw new AgentUnavailableError(cause);
  }

  /**
   * Step 7 "Dateien eines Laufs" (TechSpec 2.6 N-07, N-08): files from the adapter, written by LocalStateFiles, then
   * the start. A failed write → `500 save_failed` without a process; a contract violation of the adapter →
   * `500 internal_error`. In both cases the files written so far are deleted. null: the orderly shutdown had begun at
   * the check point right before the start (v0.20, N-18); no process, the files are deleted and `instance_stopped` is
   * reported without `detail`.
   */
  private async startRun(info: AiRequestInfo, spec: AgentRunSpec): Promise<AgentRunHandle | null> {
    let files: AgentRunFile[];
    try {
      files = this.deps.agentGateway.runFiles(spec);
    } catch (error) {
      throw await this.internalError(error);
    }
    try {
      await this.deps.areaStore.writeRunFiles(spec.requestId, files);
    } catch (error) {
      await this.deleteRunFiles(spec.requestId);
      const errno = (error as NodeJS.ErrnoException | null)?.code;
      if (typeof errno !== "string" || !errno.startsWith("E")) throw await this.internalError(error);
      const cause = writeCauseOf(errno);
      await this.deps.errorReporter.report({
        kind: "save_failed",
        cause,
        planId: info.planId,
        nodeId: info.nodeId,
        nodeNumber: info.nodeNumber,
        detail: errno,
      });
      throw new SaveFailedError(cause);
    }
    // Check point "Beenden": synchronously right before the start, without an await in between.
    if (this.stopping) {
      await this.deleteRunFiles(spec.requestId);
      if (this.slot?.info === info) this.slot = null;
      await this.deps.errorReporter.report({
        kind: "ai_request_failed",
        cause: "instance_stopped",
        planId: info.planId,
        nodeId: info.nodeId,
        nodeNumber: info.nodeNumber,
        requestKind: info.kind,
      });
      return null;
    }
    try {
      return this.deps.agentGateway.run(spec);
    } catch (error) {
      await this.deleteRunFiles(spec.requestId);
      throw await this.internalError(error);
    }
  }

  /** Waits for the run, starts the fallback run if due, then handles the end. */
  private async settle(slot: Slot, order: AiRequestOrder, spec: AgentRunSpec): Promise<void> {
    const first = await slot.handle!.done;
    const forkUnknown = spec.session.mode === "fork" && first.outcome === "failed" && first.cause === "session_unknown";
    if (!forkUnknown || order.prepareFallback === undefined) return this.end(slot, order, first);
    const { result, reported } = await this.fallback(slot, order.prepareFallback, spec, first);
    await this.end(slot, order, result, reported);
  }

  /**
   * The fallback run after `session_unknown` of a fork (TechSpec 2.8 "Ablauf bei Vorschlägen und Zusammenfassung"):
   * exactly once, same request id, run files written anew under the same names (context with the whole chat, settings
   * unchanged), the same message on stdin; the idle limit applies anew. Never a second fallback. Stopped by the planner
   * or the orderly shutdown before its start, it ends like that abort without a process; if preparing or writing
   * fails, the `session_unknown` of the fork is the end and the error is reported like in step 7 (write error →
   * `save_failed` with `errno`, else `internal_error`), not as `ai_request_failed`.
   */
  private async fallback(
    slot: Slot,
    prepareFallback: (requestId: string) => Promise<AiRequestRun>,
    spec: AgentRunSpec,
    unknown: AgentRunResult,
  ): Promise<{ result: AgentRunResult; reported: boolean }> {
    try {
      const next: AgentRunSpec = { ...spec, ...(await prepareFallback(spec.requestId)) };
      if (slot.abortedBy === null && !this.stopping) {
        const files = this.deps.agentGateway.runFiles(next);
        try {
          await this.deps.areaStore.writeRunFiles(spec.requestId, files);
        } catch (error) {
          const errno = (error as NodeJS.ErrnoException | null)?.code;
          if (typeof errno !== "string" || !errno.startsWith("E")) throw error;
          const { info } = slot;
          await this.deps.errorReporter.report({
            kind: "save_failed",
            cause: writeCauseOf(errno),
            planId: info.planId,
            nodeId: info.nodeId,
            nodeNumber: info.nodeNumber,
            detail: errno,
          });
          return { result: unknown, reported: true };
        }
      }
      // Check point synchronously right before the start, like for the first run (TechSpec 2.6, N-18).
      if (this.stopping) slot.abortedBy ??= "instance_stopped";
      if (slot.abortedBy === "planner") {
        return { result: { outcome: "aborted", cause: "aborted_by_planner", sessionId: null }, reported: false };
      }
      if (slot.abortedBy === "instance_stopped") {
        return { result: { outcome: "failed", cause: "instance_stopped", sessionId: null, exitCode: null, signal: null }, reported: false };
      }
      slot.handle = this.deps.agentGateway.run(next);
    } catch (error) {
      await this.internalError(error);
      return { result: unknown, reported: true };
    }
    return { result: await slot.handle.done, reported: false };
  }

  /**
   * End of every request (TechSpec 2.6): kind-specific saving, then free the slot, delete the run files, send
   * `ai_request_finished` to all windows and report the error (all causes except abort by the planner, change from
   * outside and node deletion). `reported`: the error is reported already (the fallback run could not start).
   */
  private async end(slot: Slot, order: AiRequestOrder, result: AgentRunResult, reported = false): Promise<void> {
    let end: AiRequestEnd;
    try {
      end = order.finish === undefined ? endOf(result) : await order.finish(result);
    } catch {
      end = endOf(result);
    }
    if (this.slot === slot) this.slot = null;
    const { info } = slot;
    await this.deleteRunFiles(info.requestId);
    this.deps.windowHub.aiRequestFinished({
      requestId: info.requestId,
      planId: info.planId,
      nodeId: info.nodeId,
      kind: info.kind,
      ...end,
    });
    if (reported || end.outcome === "complete" || end.cause === null || end.reason !== null) return;
    if (UNREPORTED_CAUSES.includes(end.cause)) return;
    await this.deps.errorReporter.report({
      kind: "ai_request_failed",
      cause: end.cause,
      planId: info.planId,
      nodeId: info.nodeId,
      nodeNumber: info.nodeNumber,
      requestKind: info.kind,
      detail: result.outcome === "failed" ? processDetail(result) : undefined,
    });
  }

  /** Deleting is best effort: a failure is ignored, `clearTempDir` removes what stays at the next start. */
  private async deleteRunFiles(requestId: string): Promise<void> {
    await this.deps.areaStore.deleteRunFiles(requestId).catch(() => undefined);
  }

  /** Reports `internal_error` with the error class (never the message) and returns the error for `500 internal_error`. */
  private async internalError(error: unknown): Promise<unknown> {
    const detail = error instanceof Error ? error.constructor.name : "Error";
    await this.deps.errorReporter.report({ kind: "internal_error", detail });
    return error;
  }
}

/** The end without a kind-specific saving: nothing saved, the cause from the run. */
function endOf(result: AgentRunResult): AiRequestEnd {
  switch (result.outcome) {
    case "complete":
      return { outcome: "complete", cause: null, saved: false, reason: null };
    case "aborted":
      return { outcome: "aborted", cause: result.cause, saved: false, reason: null };
    case "failed":
      return { outcome: "incomplete", cause: toCauseCode(result.cause), saved: false, reason: null };
  }
}

/** `session_unknown` is internal (TechSpec 2.6 rule 7); if it reaches the end, it counts as `unknown`. */
function toCauseCode(cause: string): CauseCode {
  return (CAUSE_CODES as readonly string[]).includes(cause) ? (cause as CauseCode) : "unknown";
}

/** `detail` of `ai_request_failed`: `exit=<code>` or `signal=<sig>` (TechSpec 2.14). */
function processDetail(result: Extract<AgentRunResult, { outcome: "failed" }>): string | undefined {
  if (result.signal !== null) return `signal=${result.signal}`;
  if (result.exitCode !== null) return `exit=${result.exitCode}`;
  return undefined;
}
