import type {
  AcceptSuggestionsRequestDto,
  AcceptSuggestionsResponseDto,
  DiscardSuggestionsResponseDto,
  RequestSuggestionsResponseDto,
  SuggestionDto,
} from "../../shared/api-schemas";
import type { CauseCode } from "../../shared/codes";
import { titleRule } from "../../shared/validation-rules";
import type { AgentRunResult, AgentSession } from "../agent/agent-port";
import type { AreaStore } from "../area/area-store";
import type { KnownReferences } from "../area/file-schemas";
import type { LoadedPlan } from "../area/plan-validator";
import { WriteQueue } from "../area/write-queue";
import {
  buildContext,
  buildCurrentResult,
  buildOutline,
  contextFingerprint,
  contextWithHistory,
  messageWithCurrentResult,
  messageWithOutline,
} from "../context/context-builder";
import { suggestSubItemsTask } from "../context/context-rules";
import { renderHistory } from "../context/history-renderer";
import { buildReferences, messageWithReferences } from "../context/node-references";
import { outlineNeeded, planSession, resultNeeded, type SessionPlanInput } from "../context/session-planner";
import type { AiRequestCoordinator, AiRequestEnd, AiRequestRun } from "./ai-request-coordinator";
import { projectChat } from "./chat-projection";
import { chatReferences } from "./chat-references";
import { contextNodes } from "./chat-service";
import { NodeNotFoundError, PlanReadOnlyError, SaveFailedError, SuggestionNotFoundError, ValidationFailedError } from "./plan-errors";
import type { PlanRegistry } from "./plan-registry";
import { parseSuggestions } from "./suggestion-parser";
import type { OpenSuggestion, SuggestionStore } from "./suggestion-store";
import type { TreeEditService } from "./tree-edit-service";
import { buildTree } from "./tree-model";

// Sub-item suggestions (TechSpec 2.9, F-09, REQ-037): requested as an AI request of kind `suggest` over the
// AiRequestCoordinator. Step 7 builds the base text, reads chat and session entry and lets planSession choose a fork of
// the chat session or a new one-off session (TechSpec 2.8); the task goes only over stdin. Open suggestions of the node
// are discarded as soon as the server accepts the request (KL-05). At the end the answer is checked by parseSuggestions
// and kept in SuggestionStore. The session id of the run is discarded: `sessions.json` and the chat file stay unchanged.
// Accepting creates the nodes with TreeEditService; discarding changes only the store.

/**
 * A suggestion request from its start to its end. `nodeIds`: node number → id as in the outline the AI gets, so a number
 * in its answer names the right node even if the plan changes meanwhile (#529).
 */
type SuggestRun = { planId: string; nodeId: string; ended: boolean; nodeIds: ReadonlyMap<string, string> };

/** The suggestions for the windows; a similar node that is deleted meanwhile is no longer named. */
function suggestionDtos(plan: LoadedPlan, suggestions: readonly OpenSuggestion[]): SuggestionDto[] {
  const byId = new Map(buildTree(plan).map((node) => [node.id, node]));
  return suggestions.map(({ suggestionId, title, objective, similarNodeId }) => {
    const similar = similarNodeId === null ? undefined : byId.get(similarNodeId);
    const similarNode = similar === undefined || similar.number === null ? null : { number: similar.number, title: similar.title };
    return { suggestionId, title, objective, similarNode };
  });
}

export class SuggestionService {
  /**
   * Accepts and discards of a plan one after another, each up to its last change of the store: the next one checks the
   * final state (created or still open), also after `save_failed`.
   */
  private readonly acceptQueue = new WriteQueue();

  constructor(
    private readonly deps: {
      planRegistry: Pick<PlanRegistry, "getLoaded">;
      areaStore: Pick<AreaStore, "readSessionEntry">;
      aiRequestCoordinator: Pick<AiRequestCoordinator, "start">;
      suggestionStore: Pick<SuggestionStore, "list" | "replace" | "remove">;
      treeEditService: Pick<TreeEditService, "addChildren">;
      agent: SessionPlanInput["agent"];
    },
  ) {}

  /** `NodeDetailDto.suggestions`: the open suggestions of the node in the order of the AI, null if there are none. */
  openSuggestions(plan: LoadedPlan, nodeId: string): SuggestionDto[] | null {
    const list = this.deps.suggestionStore.list(plan.planId, nodeId);
    return list.length === 0 ? null : suggestionDtos(plan, list);
  }

  /**
   * POST …/suggestions/request (TechSpec 2.9): preconditions of the coordinator (TechSpec 2.6), then the run starts;
   * answers once the process runs (`202`). From then on the earlier open suggestions of the node are gone.
   */
  async requestSuggestions(planId: string, nodeId: string, windowId: string): Promise<RequestSuggestionsResponseDto> {
    const run: SuggestRun = { planId, nodeId, ended: false, nodeIds: new Map() };
    const accepted = await this.deps.aiRequestCoordinator.start({
      kind: "suggest",
      planId,
      nodeId,
      windowId,
      prepare: () => this.prepare(run),
      finish: (result) => this.finish(run, result),
    });
    // The end can come before the `202`; it has replaced the list already.
    if (!run.ended) this.deps.suggestionStore.replace(planId, nodeId, []);
    return accepted;
  }

  /**
   * POST …/suggestions/accept (TechSpec 2.9 "Übernehmen", REQ-038, REQ-039): all titles are checked first (`titleRule`,
   * `422` with `items[<i>].title`, nothing created); a read-only plan is `409 plan_read_only`. Then one node per entry
   * is created as last child of the node in the order of the entries, in one write job; inside it the node must exist
   * and every suggestion must still be open (`404 suggestion_not_found`, e.g. accepted or discarded in another
   * window); the same suggestion twice in `items` is `404` before writing. Accepted suggestions leave the store;
   * after `save_failed` those of the `createdCount` created nodes. Accepts of a plan run one after another.
   */
  async accept(planId: string, nodeId: string, items: AcceptSuggestionsRequestDto["items"]): Promise<AcceptSuggestionsResponseDto> {
    const fields: { field: string; rule: "required" | "max_length" }[] = [];
    const children = items.map((item, i) => {
      const title = titleRule(item.title);
      if (!title.valid) fields.push({ field: `items[${i}].title`, rule: title.rule });
      return { title: title.valid ? title.value : "", objective: item.objective };
    });
    if (fields.length > 0) throw new ValidationFailedError(fields);
    const runtime = await this.deps.planRegistry.getLoaded(planId);
    if (runtime.state === "read_only") throw new PlanReadOnlyError(planId, runtime.plan.title);
    const store = this.deps.suggestionStore;
    const suggestionIds = items.map((item) => item.suggestionId);
    // The same suggestion twice would become two nodes; the second entry names a suggestion the first one accepts.
    if (new Set(suggestionIds).size !== suggestionIds.length) throw new SuggestionNotFoundError(planId, nodeId);
    // Checked inside the write job, so that the result cannot change before the nodes are written.
    const checkOpen = () => {
      const open = new Set(store.list(planId, nodeId).map((suggestion) => suggestion.suggestionId));
      if (!suggestionIds.every((id) => open.has(id))) throw new SuggestionNotFoundError(planId, nodeId);
    };
    return this.acceptQueue.run(planId, async () => {
      try {
        const { created, tree } = await this.deps.treeEditService.addChildren(planId, nodeId, children, checkOpen);
        store.remove(planId, nodeId, suggestionIds);
        return { created, tree, remaining: suggestionDtos(runtime.plan, store.list(planId, nodeId)) };
      } catch (error) {
        const createdCount = error instanceof SaveFailedError ? error.details?.createdCount : undefined;
        if (typeof createdCount === "number") store.remove(planId, nodeId, suggestionIds.slice(0, createdCount));
        throw error;
      }
    });
  }

  /**
   * POST …/suggestions/discard (TechSpec 2.9 "Verwerfen", REQ-040): removes the given suggestions of the node from the
   * store; the tree stays unchanged. A read-only plan is `409 plan_read_only`. A suggestion gone meanwhile (accepted or
   * discarded in another window) is ignored. Runs in the queue of the accepts, so it does not change the store while an
   * accept writes. Answers the open rest.
   */
  async discard(planId: string, nodeId: string, suggestionIds: readonly string[]): Promise<DiscardSuggestionsResponseDto> {
    const runtime = await this.deps.planRegistry.getLoaded(planId);
    if (runtime.state === "read_only") throw new PlanReadOnlyError(planId, runtime.plan.title);
    const store = this.deps.suggestionStore;
    return this.acceptQueue.run(planId, async () => {
      store.remove(planId, nodeId, suggestionIds);
      return { remaining: suggestionDtos(runtime.plan, store.list(planId, nodeId)) };
    });
  }

  /**
   * Step 7 (TechSpec 2.8): base text and fingerprint from the saved plan, the whole chat and its session entry. A fork
   * gets the context file of the next chat message; the one new run after `session_unknown` and a one-off session get
   * all messages of the chat. The plan outline goes before the task like for a chat message (#527), and between them
   * the node's own result (#546) and the nodes the chat refers to (#534).
   */
  private async prepare(run: SuggestRun): Promise<AiRequestRun> {
    const { plan } = await this.deps.planRegistry.getLoaded(run.planId);
    const node = buildTree(plan).find((candidate) => candidate.id === run.nodeId);
    const nodes = contextNodes(plan);
    const baseText = buildContext({ title: plan.title, nodes }, run.nodeId);
    if (node === undefined || baseText === null) throw new NodeNotFoundError(run.planId, run.nodeId);
    const outline = buildOutline(nodes, run.nodeId);
    const ownResult = buildCurrentResult(nodes.find((candidate) => candidate.id === run.nodeId)?.result ?? null);
    run.nodeIds = new Map(nodes.flatMap(({ number, id }) => (number === null ? [] : [[number, id] as const])));
    const chat = plan.chats.get(run.nodeId) ?? null;
    const input: SessionPlanInput = {
      kind: "suggest",
      fingerprint: contextFingerprint(baseText),
      entries: projectChat(chat).entries,
      sessionEntry: chat === null ? null : await this.deps.areaStore.readSessionEntry(chat.chatId),
      agent: this.deps.agent,
    };
    const session = planSession(input);
    const context = contextWithHistory(baseText, renderHistory(session.history, nodes));
    const task = suggestSubItemsTask(node.number === null ? node.title : `${node.number} ${node.title}`);
    const references = chatReferences(plan, run.nodeId);
    const withReferences = (known: KnownReferences | null) =>
      messageWithReferences(buildReferences({ references, nodes, nodeId: run.nodeId, known }).text, task);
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
   * End of the run (TechSpec 2.9 "Antwort prüfen", UI-005 states): a usable list replaces the open suggestions
   * (`complete`); no usable list is `failed` `unusable_result`, any other cause `failed` with it, Stop `aborted`. Nothing
   * is written to files. A node deleted meanwhile gets no suggestions.
   */
  private async finish(run: SuggestRun, result: AgentRunResult): Promise<AiRequestEnd> {
    run.ended = true;
    const store = this.deps.suggestionStore;
    store.replace(run.planId, run.nodeId, []);
    const { plan } = await this.deps.planRegistry.getLoaded(run.planId);
    if (!plan.nodes.some((node) => node.id === run.nodeId)) {
      return { outcome: "failed", cause: null, saved: false, reason: "node_deleted" };
    }
    switch (result.outcome) {
      case "complete": {
        const suggestions = parseSuggestions(result.resultText);
        if (suggestions === null) return { outcome: "failed", cause: "unusable_result", saved: false, reason: null };
        store.replace(
          run.planId,
          run.nodeId,
          suggestions.map(({ title, objective, similarTo }) => ({
            title,
            objective,
            similarNodeId: similarTo === null ? null : (run.nodeIds.get(similarTo) ?? null),
          })),
        );
        return { outcome: "complete", cause: null, saved: false, reason: null };
      }
      case "aborted":
        return { outcome: "aborted", cause: result.cause, saved: false, reason: null };
      case "failed": {
        // `session_unknown` is internal; after the one fallback run it counts as `unknown`.
        const cause: CauseCode = result.cause === "session_unknown" ? "unknown" : result.cause;
        return { outcome: "failed", cause, saved: false, reason: null };
      }
    }
  }
}
