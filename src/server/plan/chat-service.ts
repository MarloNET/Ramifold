import { isDeepStrictEqual } from "node:util";
import type {
  ChatViewDto,
  ContextPreviewDto,
  QuestionDto,
  ResendChatMessageRequestDto,
  SendAnswersRequestDto,
  SendChatMessageRequestDto,
  SendChatMessageResponseDto,
} from "../../shared/api-schemas";
import { errnoCodeOf, writeCauseOf, type CauseCode } from "../../shared/codes";
import { referencesIn } from "../../shared/node-references";
import { nonEmptyTextRule } from "../../shared/validation-rules";
import type { AgentRunResult } from "../agent/agent-port";
import type { AreaStore } from "../area/area-store";
import { ChatFileWithoutNewlineError } from "../area/chat-file";
import type { ChatEventLine, KnownReferences, NodeReference } from "../area/file-schemas";
import type { LoadedPlan } from "../area/plan-validator";
import { ExternalChangeError, type WriteQueue } from "../area/write-queue";
import { isoNow, systemClock, type Clock } from "../clock";
import {
  buildContext,
  buildCurrentResult,
  buildMessage,
  buildOutline,
  contextFingerprint,
  contextWithHistory,
  type ContextNode,
} from "../context/context-builder";
import type { ChatEntry } from "../context/history-messages";
import { renderHistory } from "../context/history-renderer";
import {
  buildReferences,
  knownReferencesAfterRun,
  withoutKnownContent,
  withReadableReferences,
  type ToldReference,
} from "../context/node-references";
import { outlineNeeded, planSession, resultNeeded, sessionEntryAfterChatRun, type ChatRunOutcome, type SessionPlan } from "../context/session-planner";
import { newId } from "../ids";
import type { WindowHub } from "../events/window-hub";
import type { ErrorReporter } from "../observability/error-reporter";
import type { AiRequestCoordinator, AiRequestEnd, AiRequestRun } from "./ai-request-coordinator";
import { projectChat, type RunningChat } from "./chat-projection";
import { chatReferences, currentVersions, outdatedReferences } from "./chat-references";
import { NodeNotFoundError, NotResendableError, PlanReadOnlyError, QuestionsNotOpenError, ReferenceOutdatedError, SaveFailedError, ValidationFailedError } from "./plan-errors";
import type { PlanRegistry } from "./plan-registry";
import { answersText, answersValid } from "./questions";
import { withResultChanges } from "./result-change";
import type { RamifoldTools, ToolOutput } from "./ramifold-tools";
import { buildTree, latestResultVersion, nodeRefOf } from "./tree-model";

// Chat of a node (TechSpec 2.7, F-07): sending a message as an AI request of kind `chat` over the AiRequestCoordinator
// (the only access to the agent). Step 6 appends the question, step 7 builds the context and plans the session
// (TechSpec 2.8); at the end the answer and the session entry are saved before the slot is freed (FIND-039). Every
// write is one job of the plan's WriteQueue. Every text part goes at once as `ai_chunk` to the requesting window
// (REQ-020, REQ-054); the file gets the collected parts as one `ai_text` at the latest 1 s after the oldest unwritten
// part and at the end (AC-REQ-028-03). A resumed session that Claude Code no longer knows (`session_unknown`) is
// rebuilt once with the whole chat (TechSpec 2.7, 2.8, REQ-029). "Send again" sends the same question once more
// without a copy: nothing is appended before the run, a `not_sent` question gets `planner_status sent` before the
// `ai_start` of its answer, and after an `incomplete` answer the new answer is a further one with the same `replyTo`.
// References to other nodes (#534): checked and saved with their result version in the write job of the question; what
// the session does not know of them goes with the message (`buildReferences`), never into the chat or the context text.

/** The collected text parts are written at the latest this long after the oldest unwritten part (TechSpec 2.7). */
export const CHAT_TEXT_WRITE_INTERVAL_MS = 1000;

/** A chat request from the appended question to its end. */
type ChatRun = {
  planId: string;
  nodeId: string;
  questionId: string;
  answerId: string;
  windowId: string;
  requestId: string;
  text: string;
  /** Id of the questions of the AI that `text` answers (#558); null for every other message. */
  answersTo: string | null;
  /** Ids of the nodes whose markers in `text` are references (#534). */
  referenceIds: readonly string[];
  /** "Send again" of a message with references: their versions of now, saved with `ai_start`; else undefined. */
  resentVersions: NodeReference[] | undefined;
  /** What the resumed session knew of the referenced nodes (null: a new session), and what this request told it. */
  knownReferences: KnownReferences | null;
  toldReferences: readonly ToldReference[];
  /** `toldReferences` of the one new session after `session_unknown`. */
  rebuildToldReferences: readonly ToldReference[];
  /** "Send again": the status of the resent question when it was sent again; null when sending a new question. */
  resendOf: "not_sent" | "incomplete" | null;
  chatId: string | null;
  fingerprint: string;
  /** Fingerprint of the plan outline, whether it went with the message, and whether the chat was compacted (#527). */
  outlineFingerprint: string;
  outlineSent: boolean;
  /** The same for the node's own result (#546). */
  resultFingerprint: string;
  resultSent: boolean;
  compacted: boolean;
  historyThroughMessageId: string | null;
  sessionRebuilt: boolean;
  /** Last message of the history of the one new session after `session_unknown`; null without a resumed session. */
  rebuildHistoryThroughMessageId: string | null;
  sessionId: string | null;
  /** Text parts of the answer so far. */
  answer: string;
  /** Time of the first text part (`at` of `ai_start`). */
  firstTextAt: string | null;
  /** Number of text parts so far (`seq` of `ai_chunk`). */
  parts: number;
  /** Text parts not yet handed to a write, and the timer that writes them. */
  unwritten: string;
  writeTimer: ReturnType<typeof setTimeout> | null;
  /** `ai_start` is part of a write already. */
  startWritten: boolean;
  /** The writes of the answer during the run, one after another. */
  writes: Promise<void>;
  /** Why parts are no longer written: the node was deleted, the plan was changed from outside, or a write failed (reported once). */
  stopped: "node_deleted" | "external_change" | "save_failed" | null;
};

/**
 * The plan was changed from outside during the run (TechSpec 2.7 "Änderung von außen erkannt", 2.12): nothing written
 * from the detection on, no session entry, not reported (the coordinator skips `external_change`).
 */
const EXTERNAL_CHANGE: AiRequestEnd = { outcome: "failed", cause: "external_change", saved: false, reason: null };

/** Causes that mean "not sent" when no text part came (TechSpec 2.7 "Ende des Laufs (Chat)"). */
const NOT_SENT_CAUSES: readonly CauseCode[] = ["not_authenticated", "agent_not_found"];

export class ChatService {
  private current: ChatRun | null = null;
  private readonly clock: Clock;

  constructor(
    private readonly deps: {
      planRegistry: Pick<PlanRegistry, "getLoaded" | "markReadOnly">;
      /** The write queue shared with PlanRegistry, so chat writes and other writes of a plan run one after another. */
      writeQueue: Pick<WriteQueue, "write">;
      areaStore: Pick<AreaStore, "createChat" | "appendChat" | "readSessionEntry" | "writeSessionEntry">;
      aiRequestCoordinator: Pick<AiRequestCoordinator, "start">;
      ramifoldTools: Pick<RamifoldTools, "told">;
      windowHub: Pick<WindowHub, "aiChunk">;
      agent: { kind: string; capabilities: { canForkSession: boolean } };
      errorReporter: Pick<ErrorReporter, "report">;
      clock?: Clock;
    },
  ) {
    this.clock = deps.clock ?? systemClock;
  }

  /** The running chat request of the node (question and answer id) for `projectChat`; null if there is none. */
  runningChat(planId: string, nodeId: string): RunningChat | null {
    const run = this.current;
    if (run === null || run.planId !== planId || run.nodeId !== nodeId) return null;
    return { replyTo: run.questionId, aiMessageId: run.answerId };
  }

  /**
   * The chat of a node for GET …/nodes/:nodeId (TechSpec 2.7 "Projektion"): the text of the running answer is always
   * empty, other windows show only the running indicator (CC-07) and the requesting window has the live parts. Each
   * question says which of its references are outdated (#537), each answer which change of the result it proposes (#547).
   */
  chatView(plan: LoadedPlan, nodeId: string): ChatViewDto {
    const running = this.runningChat(plan.planId, nodeId);
    const view = projectChat(plan.chats.get(nodeId) ?? null, running);
    const current = running === null ? undefined : { messageId: running.replyTo, versions: this.current?.resentVersions };
    const entries = withResultChanges(plan, nodeId, outdatedReferences(plan, nodeId, view.entries, current));
    return { ...view, entries: entries.map((entry) => (entry.kind === "ai" && entry.status === "running" ? { ...entry, text: "" } : entry)) };
  }

  /**
   * POST …/chat/messages (TechSpec 2.6, 2.7): preconditions of the coordinator, then the question is appended (step 6),
   * the session planned and the run started; answers once the process runs (`202`). An empty text or one of spaces
   * only is `422 {field: "text", rule: "required"}` and nothing is saved (AC-REQ-017-02).
   */
  async sendMessage(planId: string, nodeId: string, windowId: string, input: SendChatMessageRequestDto): Promise<SendChatMessageResponseDto> {
    const run = newChatRun({ planId, nodeId, windowId, questionId: newId(), text: input.text, referenceIds: input.references, resendOf: null });
    return this.start(run, {
      check: () => {
        const text = nonEmptyTextRule(input.text);
        if (!text.valid) throw new ValidationFailedError([{ field: "text", rule: text.rule }]);
      },
      saveBefore: () => this.appendQuestion(run),
    });
  }

  /**
   * POST …/chat/resend (TechSpec 2.7): sends the question `messageId` again; the latest entry of the chat must be this
   * question with `not_sent` or an `incomplete` answer to it, else `409 not_resendable` (checked in step 2 and again in
   * step 6 while the slot is held). Nothing is appended before the run; the history of a new session ends before the
   * question.
   */
  async resendMessage(planId: string, nodeId: string, windowId: string, input: ResendChatMessageRequestDto): Promise<SendChatMessageResponseDto> {
    // Text, chat and kind of the resend come from the check.
    const run = newChatRun({ planId, nodeId, windowId, questionId: input.messageId, text: "", referenceIds: [], resendOf: null });
    const check = async () => {
      const { plan } = await this.deps.planRegistry.getLoaded(planId);
      const chat = plan.chats.get(nodeId) ?? null;
      const entries = projectChat(chat, this.runningChat(planId, nodeId)).entries;
      const question = entries.filter((entry) => entry.kind === "planner").find((entry) => entry.id === input.messageId);
      const latest = entries.at(-1);
      const ofQuestion = latest !== undefined && (latest.kind === "planner" ? latest.id : latest.replyTo) === input.messageId;
      if (chat === null || question === undefined || !ofQuestion || !latest.resendable) {
        throw new NotResendableError(planId, nodeId, input.messageId);
      }
      run.text = question.text;
      run.answersTo = question.answersTo;
      run.referenceIds = question.references;
      run.chatId = chat.chatId;
      run.resendOf = latest.kind === "planner" ? "not_sent" : "incomplete";
    };
    return this.start(run, {
      check,
      saveBefore: async () => {
        await check();
        this.current = run;
      },
    });
  }

  /**
   * POST …/chat/answers (#558): a message of the planner whose text is built from the questions `questionsId` and the
   * chosen options, own answers and skipped questions. The questions must be open, else `409 questions_not_open`, checked in step 2 and again in the write
   * job of the message; answers that do not fit them are `422 {field: "answers", rule: "required"}`.
   */
  async sendAnswers(planId: string, nodeId: string, windowId: string, { questionsId, answers }: SendAnswersRequestDto): Promise<SendChatMessageResponseDto> {
    const run = newChatRun({ planId, nodeId, windowId, questionId: newId(), text: "", referenceIds: [], resendOf: null });
    run.answersTo = questionsId;
    return this.start(run, {
      check: async () => {
        const questions = openQuestions((await this.deps.planRegistry.getLoaded(planId)).plan, nodeId, questionsId);
        if (!answersValid(questions, answers)) throw new ValidationFailedError([{ field: "answers", rule: "required" }]);
        run.text = answersText(questions, answers);
      },
      saveBefore: () => this.appendQuestion(run),
    });
  }

  /** Starts the chat request of `run` over the AiRequestCoordinator; `202 {requestId, messageId}` once the run has started. */
  private async start(run: ChatRun, hooks: { check: () => void | Promise<void>; saveBefore: () => Promise<void> }): Promise<SendChatMessageResponseDto> {
    const { planId, nodeId, windowId } = run;
    try {
      const { requestId } = await this.deps.aiRequestCoordinator.start({
        kind: "chat",
        planId,
        nodeId,
        windowId,
        ...hooks,
        prepare: (requestId) => this.prepare(run, requestId),
        onText: (text) => this.receiveText(run, text),
        onSessionId: (sessionId) => (run.sessionId = sessionId),
        onCompacted: () => (run.compacted = true),
        onFallback: () => this.rebuildSession(run),
        finish: (result, output) => this.finish(run, result, output),
      });
      // No session entry on this machine, but earlier messages: the session was lost (TechSpec 2.8, AC-REQ-029-03).
      if (run.sessionRebuilt) await this.reportSessionRebuilt(run);
      return { requestId, messageId: run.questionId };
    } catch (error) {
      if (this.current === run) this.current = null;
      throw error;
    }
  }

  /**
   * Step 6: `planner_message`; the first question of a node creates the chat file with its header. In the same write job
   * every referenced node must still have the number of its marker, else `409 reference_outdated` and nothing is saved;
   * answered questions must still be open (#558).
   */
  private async appendQuestion(run: ChatRun): Promise<void> {
    const at = isoNow(this.clock);
    const question = (plan: LoadedPlan): ChatEventLine => {
      if (run.answersTo !== null) openQuestions(plan, run.nodeId, run.answersTo);
      const markers = referencesIn(run.text, run.referenceIds);
      const tree = buildTree(plan);
      const titleOf = (nodeId: string) => tree.find((node) => node.id === nodeId)?.title;
      const outdated = markers.find(({ number, nodeId }) => tree.find((node) => node.id === nodeId)?.number !== number);
      if (outdated !== undefined) throw new ReferenceOutdatedError(run.planId, outdated.nodeId);
      run.referenceIds = [...new Set(markers.map(({ nodeId }) => nodeId))];
      const references = run.referenceIds.length === 0 ? {} : { references: currentVersions(plan, run.referenceIds).map((reference) => ({ ...reference, title: titleOf(reference.nodeId) })) };
      return { t: "planner_message", id: run.questionId, text: run.text, ...references, ...(run.answersTo === null ? {} : { answersTo: run.answersTo }), at };
    };
    this.current = run;
    run.chatId = await this.appendLines(run, (plan) => [question(plan)]);
  }

  /**
   * Writes the lines of `build` as an action of the planner, also without a chat request; `build` gets the plan inside the
   * write job, and an error of it writes nothing. `404` for an unknown node, a failed write is `500 save_failed`.
   */
  async appendLines(node: { planId: string; nodeId: string }, build: (plan: LoadedPlan) => ChatEventLine[]): Promise<string> {
    let written: string | null;
    try {
      written = await this.writeChat(node, build);
    } catch (error) {
      throw this.saveFailed(error);
    }
    if (written === null) throw new NodeNotFoundError(node.planId, node.nodeId);
    return written;
  }

  /**
   * GET …/context (TechSpec 2.8, REQ-036): the context file the next chat message of the node would get, built anew from
   * the saved plan with the same session planning as the run (`nextContext`), and the plan outline and the node's own result;
   * no stamp check.
   * `NodeNotFoundError` (404) for an unknown node. While a request of the node runs, its session does not know the chat
   * yet; whether the outline, the own result and the referenced nodes go with the next message is then shown as after the
   * complete end of the run (#527, #534, #546).
   */
  async previewContext(planId: string, nodeId: string): Promise<ContextPreviewDto> {
    const { plan } = await this.deps.planRegistry.getLoaded(planId);
    const chat = plan.chats.get(nodeId) ?? null;
    const next = await this.nextContext(planId, nodeId, projectChat(chat).entries);
    const run = this.runningChat(planId, nodeId) === null ? null : this.current;
    // A part of the message goes again while a request runs only if that request will not have told the session its current state.
    const sent = (part: { fingerprint: string; sent: boolean }, runFingerprint: string | undefined) =>
      run === null ? part.sent : run.compacted || run.fingerprint !== next.fingerprint || runFingerprint !== part.fingerprint;
    let { references } = next;
    if (run !== null) {
      const resent = run.resentVersions === undefined ? undefined : { messageId: run.questionId, versions: run.resentVersions };
      references = buildReferences({
        references: chatReferences(plan, nodeId, resent).map((reference) => ({ ...reference, inMessage: false })),
        nodes: next.nodes,
        nodeId,
        known: run.fingerprint === next.fingerprint ? knownReferencesOf(run, true) : null,
      });
    }
    return {
      text: next.context,
      sessionMode: next.session.mode === "resume" ? "resume" : "new",
      includesHistory: next.session.history.length > 0,
      outline: { text: next.outline.text, sent: sent(next.outline, run?.outlineFingerprint) },
      currentResult: { text: next.result.text, sent: sent(next.result, run?.resultFingerprint) },
      references: references.text,
    };
  }

  /**
   * Step 7 (TechSpec 2.8): the chat before this request is the chat without the question just appended; for "Send
   * again" the whole chat, and the history of a new session ends before the resent question. The context and session
   * come from `nextContext` like for GET …/context. The plan outline goes before the text only if the session does not
   * know it; the one new run after `session_unknown` always gets it (#527). The same applies to the node's own result,
   * which goes after the outline (#546). The referenced nodes go between them and the text (#534); "Send again" of a
   * message with references takes their versions of now.
   */
  private async prepare(run: ChatRun, requestId: string): Promise<AiRequestRun> {
    run.requestId = requestId;
    const { plan } = await this.deps.planRegistry.getLoaded(run.planId);
    const all = projectChat(plan.chats.get(run.nodeId) ?? null).entries;
    const entries =
      run.resendOf !== null
        ? all
        : all.filter((entry) => (entry.kind === "planner" ? entry.id !== run.questionId : entry.replyTo !== run.questionId));
    if (run.resendOf !== null && run.referenceIds.length > 0) run.resentVersions = currentVersions(plan, run.referenceIds);
    const current = { messageId: run.questionId, versions: run.resentVersions };
    const { fingerprint, outline, result, references, nodes, session, context, rebuild, known } = await this.nextContext(run.planId, run.nodeId, entries, current);
    run.fingerprint = fingerprint;
    run.outlineFingerprint = outline.fingerprint;
    run.outlineSent = outline.sent;
    run.resultFingerprint = result.fingerprint;
    run.resultSent = result.sent;
    run.historyThroughMessageId = session.historyThroughMessageId;
    run.sessionRebuilt = session.sessionRebuilt;
    run.knownReferences = known;
    run.toldReferences = references.told;
    // Also if it does not go with this message: the session then knows exactly this text.
    this.deps.ramifoldTools.told(requestId, nodes.find((node) => node.id === run.nodeId)?.result?.content ?? null);
    const readable = withReadableReferences(run.text, run.referenceIds, nodes);
    // Claude Code attaches the file of an `@file` in a message, and the answer on a card must never attach one (#558).
    const text = run.answersTo === null ? readable : readable.replace(/@/g, "&#64;");
    const parts = { outline: outline.sent ? outline.text : null, result: result.sent ? result.text : null, references: references.text };
    const message = buildMessage(parts, text);
    if (session.mode === "resume" && session.sessionId !== null && rebuild !== null) {
      run.rebuildHistoryThroughMessageId = rebuild.session.historyThroughMessageId;
      run.rebuildToldReferences = rebuild.references.told;
      const rebuildParts = { outline: outline.text, result: result.text, references: rebuild.references.text };
      const fallback = { context: rebuild.context, message: buildMessage(rebuildParts, text) };
      return { context, message, session: { mode: "resume", sessionId: session.sessionId }, fallback };
    }
    return { context, message, session: { mode: "new" } };
  }

  /**
   * Claude Code reported `session_unknown` for the resumed session (TechSpec 2.7 "Ende des Laufs (Chat)"): the one new
   * run gets all earlier messages; its answer shows MSG-008 and its session is stored. The failed run gave no answer.
   */
  private rebuildSession(run: ChatRun): void {
    run.sessionRebuilt = true;
    run.historyThroughMessageId = run.rebuildHistoryThroughMessageId;
    run.outlineSent = true;
    run.resultSent = true;
    run.knownReferences = null;
    run.toldReferences = run.rebuildToldReferences;
    run.compacted = false;
    run.sessionId = null;
    run.answer = "";
    run.firstTextAt = null;
    run.unwritten = "";
    if (run.writeTimer !== null) clearTimeout(run.writeTimer);
    run.writeTimer = null;
    void this.reportSessionRebuilt(run);
  }

  /** `ai_session_rebuilt` (TechSpec 2.14, REQ-063): one terminal line and one log entry per rebuilt session. */
  private async reportSessionRebuilt(run: ChatRun): Promise<void> {
    try {
      const { plan } = await this.deps.planRegistry.getLoaded(run.planId);
      const nodeNumber = buildTree(plan).find((node) => node.id === run.nodeId)?.number ?? null;
      await this.deps.errorReporter.report({ kind: "ai_session_rebuilt", planId: run.planId, nodeId: run.nodeId, nodeNumber });
    } catch {
      // Reporting is best effort; the chat goes on.
    }
  }

  /**
   * The context of the next chat message of a node (TechSpec 2.8): base text and fingerprint from the saved plan, the
   * session entry of the chat, and planSession deciding between resume and a new session with history. The only place
   * that builds it, so the run and GET …/context never differ (AC-REQ-036-01). For a resumed session also the plan and
   * context of the one new session after `session_unknown` (`rebuild`), else null. `outline`: the outline of the whole
   * plan from the same state, and whether it goes with the message (#527). `result`: the same for the node's own result
   * (#546). `references`: the referenced nodes that go with it, and `known`, what the resumed session knows of them
   * (#534). `current`: the question of the request; the history of a new session ends before it.
   */
  private async nextContext(planId: string, nodeId: string, entries: readonly ChatEntry[], current?: { messageId: string; versions?: readonly NodeReference[] }) {
    const { plan } = await this.deps.planRegistry.getLoaded(planId);
    const nodes = contextNodes(plan);
    const baseText = buildContext({ title: plan.title, nodes }, nodeId);
    if (baseText === null) throw new NodeNotFoundError(planId, nodeId);
    const outlineText = buildOutline(nodes, nodeId);
    const resultText = buildCurrentResult(nodes, nodeId);
    const chat = plan.chats.get(nodeId) ?? null;
    const sessionEntry = chat === null ? null : await this.deps.areaStore.readSessionEntry(chat.chatId);
    const fingerprint = contextFingerprint(baseText);
    const input = { kind: "chat" as const, fingerprint, entries, resendMessageId: current?.messageId, sessionEntry, agent: this.deps.agent };
    const withHistory = (plan: SessionPlan) => contextWithHistory(baseText, renderHistory(plan.history, nodes));
    const session = planSession(input);
    const rebuildSession = session.mode === "resume" ? planSession({ ...input, sessionUnknown: true }) : null;
    const known = session.mode === "resume" ? (sessionEntry?.knownReferences ?? {}) : null;
    const allReferences = chatReferences(plan, nodeId, current);
    const referencesFor = (knownBefore: KnownReferences | null) => buildReferences({ references: allReferences, nodes, nodeId, known: knownBefore });
    const rebuild =
      rebuildSession === null ? null : { session: rebuildSession, context: withHistory(rebuildSession), references: referencesFor(null) };
    const outlineFingerprint = contextFingerprint(outlineText);
    const outline = { text: outlineText, fingerprint: outlineFingerprint, sent: outlineNeeded(session, sessionEntry, outlineFingerprint) };
    const resultFingerprint = contextFingerprint(resultText);
    const result = { text: resultText, fingerprint: resultFingerprint, sent: resultNeeded(session, sessionEntry, resultFingerprint) };
    return { fingerprint, outline, result, references: referencesFor(known), known, nodes, session, context: withHistory(session), rebuild };
  }

  /**
   * A text part (TechSpec 2.7 "Während des Laufs"): at once as `ai_chunk` to the requesting window; into the file with
   * the other unwritten parts at the latest 1 s after the oldest of them. Once parts are no longer written, they go to
   * the window with `saved: false`.
   */
  private receiveText(run: ChatRun, text: string): void {
    run.firstTextAt ??= isoNow(this.clock);
    run.answer += text;
    run.parts += 1;
    this.deps.windowHub.aiChunk(run.windowId, {
      requestId: run.requestId,
      messageId: run.answerId,
      seq: run.parts,
      text,
      saved: run.stopped === null,
    });
    if (run.stopped !== null) return;
    run.unwritten += text;
    if (run.writeTimer === null) {
      run.writeTimer = setTimeout(() => void this.writeUnwritten(run), CHAT_TEXT_WRITE_INTERVAL_MS);
      run.writeTimer.unref?.();
    }
  }

  /** Hands the unwritten parts (with `ai_start` before the first) to a write after the earlier ones. */
  private writeUnwritten(run: ChatRun): Promise<void> {
    run.writeTimer = null;
    const lines = this.answerTextLines(run);
    run.writes = run.writes.then(async () => {
      if (run.stopped !== null) return;
      try {
        if ((await this.writeChat(run, () => lines)) === null) run.stopped = "node_deleted";
      } catch (error) {
        run.stopped = error instanceof PlanReadOnlyError ? "external_change" : "save_failed";
        await this.reportWriteFailure(run, error);
      }
    });
    return run.writes;
  }

  /**
   * `ai_start` if not written yet, before it `planner_status sent` when a `not_sent` question was sent again, and the
   * unwritten parts as one `ai_text`; takes them from the run.
   */
  private answerTextLines(run: ChatRun): ChatEventLine[] {
    const id = run.answerId;
    const lines: ChatEventLine[] = [];
    if (!run.startWritten) {
      const at = run.firstTextAt ?? isoNow(this.clock);
      if (run.resendOf === "not_sent") lines.push({ t: "planner_status", id: run.questionId, status: "sent", at });
      const references = run.resentVersions === undefined ? {} : { references: run.resentVersions };
      lines.push({ t: "ai_start", id, replyTo: run.questionId, sessionRebuilt: run.sessionRebuilt, ...references, at });
      run.startWritten = true;
    }
    if (run.unwritten !== "") lines.push({ t: "ai_text", id, text: run.unwritten });
    run.unwritten = "";
    return lines;
  }

  /**
   * End of the run (TechSpec 2.7 "Ende des Laufs (Chat)"), before the slot is freed: after the writes during the run,
   * the rest of the answer (`ai_start` if not written yet, the unwritten parts) and `ai_end`, or `planner_status
   * not_sent` for `not_authenticated`/`agent_not_found` without a text part (nothing when an `incomplete` answer was
   * sent again); nothing if the node was deleted, and nothing more after a failed write (`saved: false`). A change from
   * outside, found before any append of the run, ends it as `failed` `external_change` without a session entry. Then
   * the session entry by the rule of FIND-039. A change of the result the AI proposed is saved only with a complete
   * answer, in the same write after its `ai_end` (#547); its questions directly before it, so that a write that breaks
   * off after them leaves an incomplete answer (#558).
   */
  private async finish(run: ChatRun, result: AgentRunResult, { proposal, questions }: ToolOutput): Promise<AiRequestEnd> {
    try {
      if (run.writeTimer !== null) clearTimeout(run.writeTimer);
      run.writeTimer = null;
      await run.writes;
      if (run.stopped === "node_deleted") return { outcome: "failed", cause: null, saved: false, reason: "node_deleted" };
      if (run.stopped === "external_change") return EXTERNAL_CHANGE;
      const { outcome, cause } = outcomeOf(run, result);
      let saved = false;
      if (run.stopped === null) {
        const now = isoNow(this.clock);
        const lines: ChatEventLine[] =
          outcome === "not_sent"
            ? run.resendOf === "incomplete"
              ? []
              : [{ t: "planner_status", id: run.questionId, status: "not_sent", cause: cause!, at: now }]
            : [
                ...this.answerTextLines(run),
                ...(outcome === "complete" && questions !== null
                  ? [{ t: "questions" as const, id: newId(), answerId: run.answerId, questions, at: now }]
                  : []),
                cause === null
                  ? { t: "ai_end", id: run.answerId, status: outcome, at: now }
                  : { t: "ai_end", id: run.answerId, status: outcome, cause, at: now },
              ];
        if (outcome === "complete" && proposal !== null) {
          lines.push({ t: "result_change", id: newId(), answerId: run.answerId, mode: "review", ...proposal, at: now });
        }
        try {
          if (lines.length > 0 && (await this.writeChat(run, () => lines)) === null) {
            return { outcome: "failed", cause: null, saved: false, reason: "node_deleted" };
          }
          saved = true;
        } catch (error) {
          if (error instanceof PlanReadOnlyError) return EXTERNAL_CHANGE;
          await this.reportWriteFailure(run, error);
        }
      }
      await this.saveSessionEntry(run, outcome, saved, result);
      return { outcome, cause, saved, reason: null };
    } finally {
      if (this.current === run) this.current = null;
    }
  }

  /**
   * A failed write of the answer: WriteQueue reported `save_failed`; an error without errno is `internal_error` with its
   * class (TechSpec 2.14, CR-214-04). A write refused for a read-only plan is reported nowhere (REQ-063).
   */
  private async reportWriteFailure(run: ChatRun, error: unknown): Promise<void> {
    if (error instanceof PlanReadOnlyError) return;
    if (this.saveFailed(error) === error) {
      const detail = error instanceof Error ? error.constructor.name : "Error";
      await this.deps.errorReporter.report({ kind: "internal_error", detail }).catch(() => undefined);
    }
  }

  /**
   * Writing `sessions.json` may fail; then the previous entry stays and the outcome of the run is unchanged. A run
   * that stores no entry of its own only takes from the previous one what the session may no longer know as the latest
   * state: the plan outline (#527) and the own result (#546) if they went with the message, and after a compaction both
   * and the content of the referenced nodes (#534). Without such a change nothing is written.
   */
  private async saveSessionEntry(run: ChatRun, outcome: ChatRunOutcome, answerSaved: boolean, result: AgentRunResult): Promise<void> {
    const { areaStore } = this.deps;
    const newEntry = sessionEntryAfterChatRun({
      outcome,
      sessionId: run.sessionId ?? result.sessionId,
      answerId: outcome === "not_sent" ? null : run.answerId,
      answerSaved,
      agentKind: this.deps.agent.kind,
      contextFingerprint: run.fingerprint,
      outlineFingerprint: run.outlineFingerprint,
      outlineSent: run.outlineSent,
      resultFingerprint: run.resultFingerprint,
      resultSent: run.resultSent,
      compacted: run.compacted,
      knownReferences: knownReferencesOf(run, outcome === "complete"),
      historyThroughMessageId: run.historyThroughMessageId,
      now: this.clock.now(),
    });
    if (run.chatId === null) return;
    let entry = newEntry;
    if (entry === null) {
      const previous = await areaStore.readSessionEntry(run.chatId);
      if (previous === null) return;
      entry = { ...previous };
      if (run.compacted || run.outlineSent) delete entry.outlineFingerprint;
      if (run.compacted || run.resultSent) delete entry.resultFingerprint;
      if (run.compacted && entry.knownReferences) entry.knownReferences = withoutKnownContent(entry.knownReferences);
      if (isDeepStrictEqual(entry, previous)) return;
    }
    await areaStore.writeSessionEntry(run.chatId, entry).catch(() => undefined);
  }

  /**
   * One write job of the plan's WriteQueue: the node must still exist (else null, nothing written); the first lines of a
   * node create its chat file, later ones are appended to the chat of the node (TechSpec 2.14: earliest `createdAt`,
   * then smallest `chatId`). The loaded plan takes the lines over after the write. Returns the chat id. A read-only plan
   * and a stamp deviating from the files (the plan becomes read-only) are `PlanReadOnlyError` with nothing written
   * (TechSpec 2.12).
   */
  private async writeChat({ planId, nodeId }: { planId: string; nodeId: string }, build: (plan: LoadedPlan) => ChatEventLine[]): Promise<string | null> {
    const runtime = await this.deps.planRegistry.getLoaded(planId);
    const { plan } = runtime;
    const readOnly = () => new PlanReadOnlyError(planId, plan.title);
    if (runtime.state === "read_only") throw readOnly();
    const written = this.deps.writeQueue.write(planId, runtime.stamp, () => nodeRefOf(plan, nodeId), async (touch) => {
      if (runtime.state === "read_only") throw readOnly();
      if (!plan.nodes.some((node) => node.id === nodeId)) return null;
      const lines = build(plan);
      const chat = plan.chats.get(nodeId);
      if (chat === undefined) {
        const header = { t: "chat" as const, id: newId(), nodeId, createdAt: isoNow(this.clock) };
        touch(`chats/${header.id}.jsonl`);
        await this.deps.areaStore.createChat(planId, header, lines);
        plan.chats.set(nodeId, { chatId: header.id, header, events: [...lines] });
        return header.id;
      }
      touch(`chats/${chat.chatId}.jsonl`);
      await this.deps.areaStore.appendChat(planId, chat.chatId, lines);
      chat.events.push(...lines);
      return chat.chatId;
    });
    return written.catch((error: unknown) => {
      if (!(error instanceof ExternalChangeError)) throw error;
      this.deps.planRegistry.markReadOnly(planId);
      throw readOnly();
    });
  }

  /**
   * Converts a failed chat write to `SaveFailedError` after WriteQueue has reported it; a file
   * without any `\n` (only from outside) counts as `file_system_error`. Other errors are passed on.
   */
  private saveFailed(error: unknown): unknown {
    const errno = errnoCodeOf(error);
    if (errno === null && !(error instanceof ChatFileWithoutNewlineError)) return error;
    const cause = errno === null ? "file_system_error" : writeCauseOf(errno);
    return new SaveFailedError(cause);
  }
}

/** A chat request before its start; `requestId`, context and session follow in step 7. */
function newChatRun(start: Pick<ChatRun, "planId" | "nodeId" | "windowId" | "questionId" | "text" | "referenceIds" | "resendOf">): ChatRun {
  return {
    ...start,
    answerId: newId(),
    requestId: "",
    answersTo: null,
    resentVersions: undefined,
    knownReferences: null,
    toldReferences: [],
    rebuildToldReferences: [],
    chatId: null,
    fingerprint: "",
    outlineFingerprint: "",
    outlineSent: false,
    resultFingerprint: "",
    resultSent: false,
    compacted: false,
    historyThroughMessageId: null,
    sessionRebuilt: false,
    rebuildHistoryThroughMessageId: null,
    sessionId: null,
    answer: "",
    firstTextAt: null,
    parts: 0,
    unwritten: "",
    writeTimer: null,
    startWritten: false,
    writes: Promise.resolve(),
    stopped: null,
  };
}

/** The questions `questionsId` of the chat of the node; `409 questions_not_open` unless the planner can answer them now. */
function openQuestions(plan: LoadedPlan, nodeId: string, questionsId: string): QuestionDto[] {
  const { entries } = projectChat(plan.chats.get(nodeId) ?? null);
  const asked = entries.flatMap((entry) => (entry.kind === "ai" && entry.questions?.id === questionsId ? [entry.questions] : []))[0];
  if (asked?.state !== "open") throw new QuestionsNotOpenError();
  return asked.questions;
}

/** What the session knows of the referenced nodes after the run (#534). */
function knownReferencesOf(run: ChatRun, complete: boolean): KnownReferences {
  return knownReferencesAfterRun({ known: run.knownReferences, told: run.toldReferences, complete, compacted: run.compacted });
}

/** Outcome and cause of a chat run by the table "Ende des Laufs (Chat)" (TechSpec 2.7). */
function outcomeOf(run: ChatRun, result: AgentRunResult): { outcome: Exclude<ChatRunOutcome, "external_change" | "node_deleted">; cause: CauseCode | null } {
  switch (result.outcome) {
    case "complete":
      return { outcome: "complete", cause: null };
    case "aborted":
      return { outcome: "aborted", cause: result.cause };
    case "failed": {
      // `session_unknown` is internal; it reaches the end only if the one new run could not start: `unknown`.
      const cause: CauseCode = result.cause === "session_unknown" ? "unknown" : result.cause;
      if (NOT_SENT_CAUSES.includes(cause) && run.answer === "") return { outcome: "not_sent", cause };
      return { outcome: "incomplete", cause };
    }
  }
}

/** The nodes of the plan in tree order with number and current result, for buildContext (TechSpec 2.8); also used by SuggestionService and SummaryService. */
export function contextNodes(plan: LoadedPlan): ContextNode[] {
  const files = new Map(plan.nodes.map((node) => [node.id, node]));
  return buildTree(plan).map((node) => {
    const version = latestResultVersion(plan.results.get(node.id) ?? []);
    return {
      id: node.id,
      parentId: node.parentId,
      number: node.number,
      title: node.title,
      objective: files.get(node.id)?.objective ?? "",
      result: version === null ? null : { status: version.status, content: version.content },
    };
  });
}
