import { CAUSE_CODES, errnoCodeOf, writeCauseOf, type CauseCode } from "../../shared/codes";
import type { AiRequestFinishedEvent, AiRequestInfo } from "../../shared/sse-events";
import type { AgentGateway } from "../agent/agent-gateway";
import type { AgentRunHandle, AgentRunResult, AgentRunSpec, AgentSession } from "../agent/agent-port";
import type { AreaStore } from "../area/area-store";
import { isoNow, systemClock, type Clock } from "../clock";
import type { WindowHub } from "../events/window-hub";
import { newId } from "../ids";
import { errorClassOf, type ErrorReporter } from "../observability/error-reporter";
import type { ConsentService } from "./consent-service";
import {
  AgentUnavailableError,
  AiRequestNotFoundError,
  AiRequestRunningError,
  NodeNotFoundError,
  PlanReadOnlyError,
  SaveFailedError,
} from "./plan-errors";
import type { PlanRegistry } from "./plan-registry";
import type { ResultChangeProposal, ResultChangeTool } from "./result-change-tool";
import { buildTree } from "./tree-model";

// One AI request per instance (TechSpec 2.6, REQ-069): preconditions 1 to 7, the run files, the only start of the
// agent, abort, end and the orderly shutdown (TechSpec 2.1). Knows neither chat nor suggestions: the kind services
// hand over checks, context, message and their saving as an AiRequestOrder.

export type AiRequestKind = AiRequestInfo["kind"];

/** What `ai_request_finished` reports about the end; set by the kind service (chat: TechSpec 2.7). */
export type AiRequestEnd = Pick<AiRequestFinishedEvent, "outcome" | "cause" | "saved" | "reason">;

/**
 * Context, message for stdin and session of a run, built in step 7 while the slot is held (TechSpec 2.6, 2.8).
 * `fallback`: the context with the whole chat and the message for the one new run after a fork (suggestions, summary)
 * or a resumed chat session ended with `session_unknown` (TechSpec 2.7, 2.8).
 */
export type AiRequestRun = { context: string; message: string; session: AgentSession; fallback?: { context: string; message: string } };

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
  onText?(text: string): void;
  onSessionId?(sessionId: string): void;
  onCompacted?(): void;
  /** Called right before the one new run after `session_unknown` starts (chat: the session is rebuilt, TechSpec 2.7). */
  onFallback?(): void;
  /**
   * End of the request, before the slot is freed: kind-specific saving (chat: answer and session entry, TechSpec
   * 2.7). Without it, or if it throws, the end is derived from the result with `saved: false`. `proposal`: the last
   * change of the result the AI proposed in the last run (#547), however that run ended.
   */
  finish?(result: AgentRunResult, proposal: ResultChangeProposal | null): Promise<AiRequestEnd>;
};

type Slot = {
  info: AiRequestInfo;
  windowId: string;
  startedAt: string;
  handle: AgentRunHandle | null;
  /** Stop was requested by the planner; no fallback run starts after it. */
  abortRequested: boolean;
  /** Resolves once the end is handled completely (slot free, files deleted, event sent, error reported). */
  ended: Promise<void> | null;
  /** Resolves once the start attempt of steps 4 to 7 has ended, however (TechSpec 2.6, v0.20, N-18). */
  attempt: Promise<void>;
  /** Set when a subtree with the node is deleted: settles once its files are deleted (TechSpec 2.4 "Löschen" (1)). */
  deletion: Promise<void> | null;
};

/** The answer to a request caught by the orderly shutdown: neither fulfilled nor rejected (TechSpec 2.6, N-18). */
const NO_ANSWER = new Promise<never>(() => undefined);

/** The end of a request whose node was deleted (TechSpec 2.4 "Löschen" (1), 2.7 "Knoten gelöscht"). */
const NODE_DELETED: AiRequestEnd = { outcome: "failed", cause: null, saved: false, reason: "node_deleted" };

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
      /** Open from the request id to the end of the last run, for every kind, so that all have the same tools (#547). */
      resultTool: Pick<ResultChangeTool, "open" | "restart" | "close">;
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
    const slot: Slot = {
      info,
      windowId: order.windowId,
      startedAt: isoNow(this.clock),
      handle: null,
      abortRequested: false,
      ended: null,
      attempt,
      deletion: null,
    };
    this.slot = slot;
    let spec!: AgentRunSpec;
    let fallback: AiRequestRun["fallback"];
    try {
      const resultTool = this.deps.resultTool.open({ requestId, kind: order.kind, planId: order.planId, nodeId: order.nodeId });
      // 4. Data notice confirmed.
      await this.deps.consentService.assertConfirmed();
      // 5. Claude Code available by the last finding or a new check.
      await this.ensureAgent(info);
      // 6. Kind-specific saving before the run.
      await order.saveBefore?.();
      // 7. Context and session, run files, start.
      const { fallback: fallbackRun, ...run } = await order.prepare(requestId);
      spec = {
        requestId,
        projectFolder: this.deps.projectFolder,
        ...run,
        resultTool,
        onText: (text) => order.onText?.(text),
        onSessionId: (sessionId) => order.onSessionId?.(sessionId),
        onCompacted: () => order.onCompacted?.(),
      };
      fallback = fallbackRun;
      slot.handle = await this.startRun(info, spec);
    } catch (error) {
      this.deps.resultTool.close(requestId);
      if (this.slot === slot) this.slot = null;
      attemptEnded();
      throw error;
    }
    if (slot.handle === null) {
      // Stopped at the check point: no process, no event, no hook of the kind and no answer.
      this.deps.resultTool.close(requestId);
      if (this.slot === slot) this.slot = null;
      attemptEnded();
      return NO_ANSWER;
    }
    slot.ended = this.runToEnd(slot, order, spec, fallback);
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
    slot.abortRequested = true;
    slot.handle.abort("planner");
    await slot.ended;
  }

  /**
   * Deleting a subtree (TechSpec 2.4 "Löschen" (1), AC-REQ-015-05): a request running for a node of `nodeIds` in the
   * plan ends with `reason: "node_deleted"`. A start attempt of steps 4 to 7 is waited for; then the process is ended
   * (SIGTERM, after 3 s SIGKILL) and no fallback run starts. The end of the request waits until `deleted` has settled,
   * so the kind service finds the node deleted and writes nothing more. Resolves once the request has ended and the
   * slot is free; at once without such a request.
   */
  async endForDeletion(planId: string, nodeIds: ReadonlySet<string>, deleted: Promise<unknown>): Promise<void> {
    const slot = this.slot;
    if (slot === null || slot.info.planId !== planId || !nodeIds.has(slot.info.nodeId)) return;
    slot.deletion = deleted.then(
      () => undefined,
      () => undefined,
    );
    slot.abortRequested = true;
    if (slot.ended === null) await slot.attempt;
    if (slot.handle === null || slot.ended === null) return;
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
    slot.handle.abort("instance_stopped");
    await slot.ended;
  }

  /**
   * Waits for the run; a fork or a resumed chat session that ends with `session_unknown` is followed by exactly one new
   * run under the same requestId (TechSpec 2.7 "Ende des Laufs (Chat)", 2.8 "Ablauf bei Vorschlägen und
   * Zusammenfassung"): the context file is written anew with the whole chat, the message on stdin is the one of the
   * fallback, the settings file stays the same, and the slot is kept. A fallback run never gets a further fallback.
   * Stop or the orderly shutdown before the fallback starts, also while its files are written, end the request as
   * aborted or `instance_stopped` without a second run.
   */
  private async runToEnd(slot: Slot, order: AiRequestOrder, spec: AgentRunSpec, fallbackRun: AiRequestRun["fallback"]): Promise<void> {
    let result = await slot.handle!.done;
    if (result.outcome === "failed" && result.cause === "session_unknown" && spec.session.mode !== "new" && fallbackRun !== undefined) {
      if (slot.abortRequested) result = { outcome: "aborted", cause: "aborted_by_planner", sessionId: null };
      else if (this.stopping) result = { ...result, cause: "instance_stopped" };
      else {
        const fallback: AgentRunSpec = { ...spec, ...fallbackRun, session: { mode: "new" } };
        // A failed write is reported there; the request then ends as `unknown`.
        const written = await this.writeRunFiles(slot.info, fallback).then(
          () => true,
          async (error: unknown) => (await this.reportUnanswered(error), false),
        );
        // Stop or the orderly shutdown may arrive while the files are written; checked right before the start.
        if (written && slot.abortRequested) result = { outcome: "aborted", cause: "aborted_by_planner", sessionId: null };
        else if (written && this.stopping) result = { ...result, cause: "instance_stopped" };
        else if (written) {
          this.deps.resultTool.restart(spec.requestId);
          order.onFallback?.();
          const handle = await this.run(fallback).catch(async (error: unknown) => void (await this.reportUnanswered(error)));
          if (handle !== undefined) {
            slot.handle = handle;
            result = await handle.done;
          }
        }
      }
    }
    const proposal = this.deps.resultTool.close(spec.requestId);
    // A deletion of the node: its files go first, so the kind service writes nothing more (TechSpec 2.4 "Löschen").
    if (slot.deletion !== null) await slot.deletion;
    await this.end(slot, order, result, proposal);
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
    await this.writeRunFiles(info, spec);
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
    return this.run(spec);
  }

  /** The run files from the adapter, written by LocalStateFiles; on failure the files written so far are deleted. */
  private async writeRunFiles(info: AiRequestInfo, spec: AgentRunSpec): Promise<void> {
    // A contract violation is passed on unchanged; nothing is written yet.
    const files = this.deps.agentGateway.runFiles(spec);
    try {
      await this.deps.areaStore.writeRunFiles(spec.requestId, files);
    } catch (error) {
      await this.deleteRunFiles(spec.requestId);
      const errno = errnoCodeOf(error);
      if (errno === null) throw error;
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
  }

  /** Starts the process; a contract violation deletes the run files and is `500 internal_error`. */
  private async run(spec: AgentRunSpec): Promise<AgentRunHandle> {
    try {
      return this.deps.agentGateway.run(spec);
    } catch (error) {
      await this.deleteRunFiles(spec.requestId);
      throw error;
    }
  }

  /**
   * End of every request (TechSpec 2.6): kind-specific saving, then free the slot, delete the run files, send
   * `ai_request_finished` to all windows and report the error (all causes except abort by the planner, change from
   * outside and node deletion). An error passed on by the saving of the kind ends in no HTTP answer: it is reported
   * here once before `ai_request_finished`, and the end is derived per kind (TechSpec 2.14, v0.26, N-26).
   */
  private async end(slot: Slot, order: AiRequestOrder, result: AgentRunResult, proposal: ResultChangeProposal | null): Promise<void> {
    let end: AiRequestEnd;
    try {
      end = order.finish === undefined ? endOf(result) : await order.finish(result, proposal);
    } catch (error) {
      await this.reportUnanswered(error);
      end = endAfterFailedFinish(order.kind, result);
    }
    if (slot.deletion !== null && (await this.nodeDeleted(slot.info))) end = NODE_DELETED;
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
    if (end.outcome === "complete" || end.cause === null || end.reason !== null) return;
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

  /** The node of the request is no longer in its loaded plan; an unreadable plan counts as not deleted. */
  private async nodeDeleted(info: AiRequestInfo): Promise<boolean> {
    try {
      const { plan } = await this.deps.planRegistry.getLoaded(info.planId);
      return !plan.nodes.some((node) => node.id === info.nodeId);
    } catch {
      return false;
    }
  }

  /** Deleting is best effort: a failure is ignored, `clearTempDir` removes what stays at the next start. */
  private async deleteRunFiles(requestId: string): Promise<void> {
    await this.deps.areaStore.deleteRunFiles(requestId).catch(() => undefined);
  }

  /**
   * An error of the fallback run or of the saving at the end ends in no HTTP answer, so the error handler of
   * createHttpApp never sees it: an unexpected error is reported here once, a `save_failed` was reported already
   * (TechSpec 2.14, N-22, N-25, N-26, N-27).
   */
  private async reportUnanswered(error: unknown): Promise<void> {
    if (error instanceof SaveFailedError) return;
    await this.deps.errorReporter.report({ kind: "internal_error", detail: errorClassOf(error) });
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

/**
 * The end after the saving of the kind threw (TechSpec 2.14 "Fehler beim Speichern am Ende einer KI-Anfrage", N-26):
 * the chat as without saving; suggestions and summary have neither suggestions nor a new AI draft, so a complete run
 * is `failed` `unknown` and a failed run `failed` with its cause.
 */
function endAfterFailedFinish(kind: AiRequestKind, result: AgentRunResult): AiRequestEnd {
  if (kind === "chat" || result.outcome === "aborted") return endOf(result);
  const cause = result.outcome === "complete" ? "unknown" : toCauseCode(result.cause);
  return { outcome: "failed", cause, saved: false, reason: null };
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
