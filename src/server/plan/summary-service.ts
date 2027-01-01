import type { RequestSummaryRequestDto, RequestSummaryResponseDto } from "../../shared/api-schemas";
import type { AgentRunResult, AgentSession } from "../agent/agent-port";
import type { AreaStore } from "../area/area-store";
import type { KnownReferences } from "../area/file-schemas";
import { isoNow, systemClock, type Clock } from "../clock";
import {
  buildContext,
  buildCurrentResult,
  buildOutline,
  contextFingerprint,
  contextWithHistory,
  messageWithCurrentResult,
  messageWithOutline,
} from "../context/context-builder";
import { summarizeTask } from "../context/context-rules";
import { renderHistory } from "../context/history-renderer";
import { buildReferences, messageWithReferences } from "../context/node-references";
import { outlineNeeded, planSession, resultNeeded, type SessionPlanInput } from "../context/session-planner";
import { newId } from "../ids";
import type { AiDraftStore } from "./ai-draft-store";
import type { AiRequestCoordinator, AiRequestEnd, AiRequestRun } from "./ai-request-coordinator";
import { contextNodes } from "./chat-service";
import { projectChat } from "./chat-projection";
import { chatReferences } from "./chat-references";
import type { EditLockRegistry } from "./edit-lock-registry";
import { NodeNotFoundError, ReplaceConfirmationRequiredError, ResultLockedError } from "./plan-errors";
import type { PlanRegistry } from "./plan-registry";
import { buildTree } from "./tree-model";

// "Summarize with AI" (TechSpec 2.10, F-10; REQ-041, REQ-073): an AI request of kind `summarize` over the
// AiRequestCoordinator. Step 7 builds the base text, reads chat and session entry and lets planSession fork the chat
// session or plan a new one-time session; the task goes only over stdin. A fork that ends with `session_unknown` gets
// exactly one fallback run with the whole chat, run by the coordinator from `fallback` (TechSpec 2.8). While the request runs, the result of the node is
// `summary_running` (EditLockRegistry). A complete, non-empty result becomes the AI draft of the instance (AiDraftStore);
// result status, chat and `sessions.json` stay unchanged. Server rule after option E (TechSpec 2.10): (1) the lock of
// another window refuses the request with `409 result_locked other_window`; (2) an existing AI draft needs
// `replaceConfirmed` (dialog UI-010 in web-ui); (3) the lock of this window is no reason for a 409, because only the
// window knows the text of its result edit.

export class SummaryService {
  private readonly clock: Clock;

  constructor(
    private readonly deps: {
      planRegistry: Pick<PlanRegistry, "getLoaded">;
      areaStore: Pick<AreaStore, "readSessionEntry">;
      aiRequestCoordinator: Pick<AiRequestCoordinator, "start">;
      agent: { kind: string; capabilities: { canForkSession: boolean } };
      aiDraftStore: Pick<AiDraftStore, "get" | "set">;
      editLockRegistry: Pick<EditLockRegistry, "view" | "setSummaryRunning" | "clearSummaryRunning">;
      clock?: Clock;
    },
  ) {
    this.clock = deps.clock ?? systemClock;
  }

  /**
   * POST …/summary/request (TechSpec 2.6, 2.10): the preconditions of the coordinator with the additional checks of
   * step 2 (rule 1: another window holds the lock → `409 result_locked other_window`; rule 2: an AI draft exists and
   * `replaceConfirmed` is not true → `409 replace_confirmation_required`); answers once the process runs (`202`).
   */
  async requestSummary(planId: string, nodeId: string, windowId: string, input: RequestSummaryRequestDto): Promise<RequestSummaryResponseDto> {
    let running = false;
    try {
      return await this.deps.aiRequestCoordinator.start({
        kind: "summarize",
        planId,
        nodeId,
        windowId,
        check: () => {
          if (this.deps.editLockRegistry.view(planId, nodeId, windowId) === "other_window") throw new ResultLockedError("other_window");
          if (this.deps.aiDraftStore.get(planId, nodeId) !== null && input.replaceConfirmed !== true) {
            throw new ReplaceConfirmationRequiredError();
          }
        },
        prepare: () => {
          this.deps.editLockRegistry.setSummaryRunning(planId, nodeId);
          running = true;
          return this.prepare(planId, nodeId);
        },
        finish: (result) => this.finish(planId, nodeId, result),
      });
    } catch (error) {
      if (running) this.deps.editLockRegistry.clearSummaryRunning(planId, nodeId);
      throw error;
    }
  }

  /**
   * Step 7 (TechSpec 2.8): base text and fingerprint from the saved plan, the whole saved chat and the session entry;
   * planSession forks the chat session (context of the next chat message) or plans a new one-time session with the
   * whole chat. A fork also gets the context with the whole chat for the one fallback run after `session_unknown`. The
   * plan outline goes before the task like for a chat message (#527), and between them the
   * node's own result (#546) and the nodes the chat refers to (#534).
   */
  private async prepare(planId: string, nodeId: string): Promise<AiRequestRun> {
    const { plan } = await this.deps.planRegistry.getLoaded(planId);
    const node = buildTree(plan).find((candidate) => candidate.id === nodeId);
    const nodes = contextNodes(plan);
    const baseText = buildContext({ title: plan.title, nodes }, nodeId);
    if (node === undefined || baseText === null) throw new NodeNotFoundError(planId, nodeId);
    const outline = buildOutline(nodes, nodeId);
    const ownResult = buildCurrentResult(nodes.find((candidate) => candidate.id === nodeId)?.result ?? null);
    const chat = plan.chats.get(nodeId) ?? null;
    const input: SessionPlanInput = {
      kind: "summarize",
      fingerprint: contextFingerprint(baseText),
      entries: projectChat(chat).entries,
      sessionEntry: chat === null ? null : await this.deps.areaStore.readSessionEntry(chat.chatId),
      agent: this.deps.agent,
    };
    const session = planSession(input);
    const context = contextWithHistory(baseText, renderHistory(session.history, nodes));
    const task = summarizeTask(node.number === null ? node.title : `${node.number} ${node.title}`);
    const references = chatReferences(plan, nodeId);
    const withReferences = (known: KnownReferences | null) =>
      messageWithReferences(buildReferences({ references, nodes, nodeId, known }).text, task);
    const ofSession = withReferences(session.mode === "fork" ? (input.sessionEntry?.knownReferences ?? {}) : null);
    const withResult = resultNeeded(session, input.sessionEntry, contextFingerprint(ownResult)) ? messageWithCurrentResult(ownResult, ofSession) : ofSession;
    const message = outlineNeeded(session, input.sessionEntry, contextFingerprint(outline)) ? messageWithOutline(outline, withResult) : withResult;
    if (session.mode !== "fork" || session.sessionId === null) return { context, message, session: { mode: "new" } };
    const wholeChat = planSession({ ...input, sessionUnknown: true });
    const fallback = {
      context: contextWithHistory(baseText, renderHistory(wholeChat.history, nodes)),
      message: messageWithOutline(outline, messageWithCurrentResult(ownResult, withReferences(null))),
    };
    const agentSession: AgentSession = { mode: "fork", sessionId: session.sessionId };
    return { context, message, session: agentSession, fallback };
  }

  /**
   * End of the run (TechSpec 2.10 "Ende"), before the slot is freed: a complete result that is not empty after trimming
   * replaces the AI draft of the node; empty → `failed` `unusable_result`; an error or an abort leaves everything
   * unchanged; nothing if the node was deleted, and an error then ends with `node_deleted` instead of its cause, so it
   * is not reported (TechSpec 2.6 "Ende jeder Anfrage"). `summaryRunning` is cleared in every case.
   */
  private async finish(planId: string, nodeId: string, result: AgentRunResult): Promise<AiRequestEnd> {
    try {
      switch (result.outcome) {
        case "aborted":
          return { outcome: "aborted", cause: result.cause, saved: false, reason: null };
        case "failed":
          if (await this.nodeDeleted(planId, nodeId)) return NODE_DELETED;
          // `session_unknown` is internal; after a fork it was handled by the fallback run.
          return { outcome: "failed", cause: result.cause === "session_unknown" ? "unknown" : result.cause, saved: false, reason: null };
        case "complete": {
          if (result.resultText.trim() === "") return { outcome: "failed", cause: "unusable_result", saved: false, reason: null };
          if (await this.nodeDeleted(planId, nodeId)) return NODE_DELETED;
          this.deps.aiDraftStore.set(planId, nodeId, { draftId: newId(), content: result.resultText, createdAt: isoNow(this.clock) });
          return { outcome: "complete", cause: null, saved: true, reason: null };
        }
      }
    } finally {
      this.deps.editLockRegistry.clearSummaryRunning(planId, nodeId);
    }
  }

  private async nodeDeleted(planId: string, nodeId: string): Promise<boolean> {
    const { plan } = await this.deps.planRegistry.getLoaded(planId);
    return !plan.nodes.some((node) => node.id === nodeId);
  }
}

const NODE_DELETED: AiRequestEnd = { outcome: "failed", cause: null, saved: false, reason: "node_deleted" };
