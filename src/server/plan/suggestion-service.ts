import type { RequestSuggestionsResponseDto, SuggestionDto } from "../../shared/api-schemas";
import type { CauseCode } from "../../shared/codes";
import type { AgentRunResult, AgentSession } from "../agent/agent-port";
import type { AreaStore } from "../area/area-store";
import { buildContext, contextFingerprint, contextWithHistory } from "../context/context-builder";
import { suggestSubItemsTask } from "../context/context-rules";
import { renderHistory } from "../context/history-renderer";
import { planSession, type SessionPlanInput } from "../context/session-planner";
import type { AiRequestCoordinator, AiRequestEnd, AiRequestRun } from "./ai-request-coordinator";
import { projectChat } from "./chat-projection";
import { contextNodes } from "./chat-service";
import { NodeNotFoundError } from "./plan-errors";
import type { PlanRegistry } from "./plan-registry";
import { parseSuggestions } from "./suggestion-parser";
import type { SuggestionStore } from "./suggestion-store";
import { buildTree } from "./tree-model";

// Sub-item suggestions (TechSpec 2.9, F-09, REQ-037): requested as an AI request of kind `suggest` over the
// AiRequestCoordinator. Step 7 builds the base text, reads chat and session entry and lets planSession choose a fork of
// the chat session or a new one-off session (TechSpec 2.8); the task goes only over stdin. Open suggestions of the node
// are discarded as soon as the server accepts the request (KL-05). At the end the answer is checked by parseSuggestions
// and kept in SuggestionStore. The session id of the run is discarded: `sessions.json` and the chat file stay unchanged.
// Accepting and discarding single suggestions follow with their tasks.

/** A suggestion request from its start to its end. */
type SuggestRun = { planId: string; nodeId: string; ended: boolean };

export class SuggestionService {
  constructor(
    private readonly deps: {
      planRegistry: Pick<PlanRegistry, "getLoaded">;
      areaStore: Pick<AreaStore, "readSessionEntry">;
      aiRequestCoordinator: Pick<AiRequestCoordinator, "start">;
      suggestionStore: Pick<SuggestionStore, "list" | "replace">;
      agent: SessionPlanInput["agent"];
    },
  ) {}

  /** `NodeDetailDto.suggestions`: the open suggestions of the node in the order of the AI, null if there are none. */
  openSuggestions(planId: string, nodeId: string): SuggestionDto[] | null {
    const list = this.deps.suggestionStore.list(planId, nodeId);
    return list.length === 0 ? null : list;
  }

  /**
   * POST …/suggestions/request (TechSpec 2.9): preconditions of the coordinator (TechSpec 2.6), then the run starts;
   * answers once the process runs (`202`). From then on the earlier open suggestions of the node are gone.
   */
  async requestSuggestions(planId: string, nodeId: string, windowId: string): Promise<RequestSuggestionsResponseDto> {
    const run: SuggestRun = { planId, nodeId, ended: false };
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
   * Step 7 (TechSpec 2.8): base text and fingerprint from the saved plan, the whole chat and its session entry. A fork
   * gets the context file of the next chat message; the one new run after `session_unknown` and a one-off session get
   * all messages of the chat.
   */
  private async prepare(run: SuggestRun): Promise<AiRequestRun> {
    const { plan } = await this.deps.planRegistry.getLoaded(run.planId);
    const node = buildTree(plan).find((candidate) => candidate.id === run.nodeId);
    const baseText = buildContext({ title: plan.title, nodes: contextNodes(plan) }, run.nodeId);
    if (node === undefined || baseText === null) throw new NodeNotFoundError(run.planId, run.nodeId);
    const chat = plan.chats.get(run.nodeId) ?? null;
    const input: SessionPlanInput = {
      kind: "suggest",
      fingerprint: contextFingerprint(baseText),
      entries: projectChat(chat).entries,
      sessionEntry: chat === null ? null : await this.deps.areaStore.readSessionEntry(chat.chatId),
      agent: this.deps.agent,
    };
    const session = planSession(input);
    const context = contextWithHistory(baseText, renderHistory(session.history));
    const message = suggestSubItemsTask(node.number === null ? node.title : `${node.number} ${node.title}`);
    if (session.mode !== "fork" || session.sessionId === null) return { context, message, session: { mode: "new" } };
    const fallback = planSession({ ...input, sessionUnknown: true });
    const agentSession: AgentSession = { mode: "fork", sessionId: session.sessionId };
    return { context, message, session: agentSession, fallbackContext: contextWithHistory(baseText, renderHistory(fallback.history)) };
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
        store.replace(run.planId, run.nodeId, suggestions);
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
