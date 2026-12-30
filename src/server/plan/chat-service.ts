import type {
  ChatViewDto,
  ContextPreviewDto,
  ResendChatMessageRequestDto,
  SendChatMessageRequestDto,
  SendChatMessageResponseDto,
} from "../../shared/api-schemas";
import { errnoCodeOf, writeCauseOf, type CauseCode } from "../../shared/codes";
import { nonEmptyTextRule } from "../../shared/validation-rules";
import type { AgentRunResult } from "../agent/agent-port";
import type { AreaStore } from "../area/area-store";
import { ChatFileWithoutNewlineError } from "../area/chat-file";
import type { ChatEventLine } from "../area/file-schemas";
import type { LoadedChat, LoadedPlan } from "../area/plan-validator";
import { ExternalChangeError, type WriteQueue } from "../area/write-queue";
import { isoNow, systemClock, type Clock } from "../clock";
import { buildContext, buildOutline, contextFingerprint, contextWithHistory, messageWithOutline, type ContextNode } from "../context/context-builder";
import type { ChatEntry } from "../context/history-messages";
import { renderHistory } from "../context/history-renderer";
import { outlineNeeded, planSession, sessionEntryAfterChatRun, type ChatRunOutcome, type SessionPlan } from "../context/session-planner";
import { newId } from "../ids";
import type { WindowHub } from "../events/window-hub";
import type { ErrorReporter } from "../observability/error-reporter";
import type { AiRequestCoordinator, AiRequestEnd, AiRequestRun } from "./ai-request-coordinator";
import { projectChat, type RunningChat } from "./chat-projection";
import { NodeNotFoundError, NotResendableError, PlanReadOnlyError, SaveFailedError, ValidationFailedError } from "./plan-errors";
import type { PlanRegistry } from "./plan-registry";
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
  /** "Send again": the status of the resent question when it was sent again; null when sending a new question. */
  resendOf: "not_sent" | "incomplete" | null;
  chatId: string | null;
  fingerprint: string;
  /** Fingerprint of the plan outline, whether it went with the message, and whether the chat was compacted (#527). */
  outlineFingerprint: string;
  outlineSent: boolean;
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
   * empty, other windows show only the running indicator (CC-07) and the requesting window has the live parts.
   */
  chatView(planId: string, nodeId: string, chat: LoadedChat | null): ChatViewDto {
    const view = projectChat(chat, this.runningChat(planId, nodeId));
    return { ...view, entries: view.entries.map((entry) => (entry.kind === "ai" && entry.status === "running" ? { ...entry, text: "" } : entry)) };
  }

  /**
   * POST …/chat/messages (TechSpec 2.6, 2.7): preconditions of the coordinator, then the question is appended (step 6),
   * the session planned and the run started; answers once the process runs (`202`). An empty text or one of spaces
   * only is `422 {field: "text", rule: "required"}` and nothing is saved (AC-REQ-017-02).
   */
  async sendMessage(planId: string, nodeId: string, windowId: string, input: SendChatMessageRequestDto): Promise<SendChatMessageResponseDto> {
    const run = newChatRun({ planId, nodeId, windowId, questionId: newId(), text: input.text, resendOf: null });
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
    const run = newChatRun({ planId, nodeId, windowId, questionId: input.messageId, text: "", resendOf: null });
    const check = async () => {
      const { plan } = await this.deps.planRegistry.getLoaded(planId);
      const chat = plan.chats.get(nodeId) ?? null;
      const entries = projectChat(chat, this.runningChat(planId, nodeId)).entries;
      const question = entries.find((entry) => entry.kind === "planner" && entry.id === input.messageId);
      const latest = entries.at(-1);
      const ofQuestion = latest !== undefined && (latest.kind === "planner" ? latest.id : latest.replyTo) === input.messageId;
      if (chat === null || question === undefined || !ofQuestion || !latest.resendable) {
        throw new NotResendableError(planId, nodeId, input.messageId);
      }
      run.text = question.text;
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
        finish: (result) => this.finish(run, result),
      });
      // No session entry on this machine, but earlier messages: the session was lost (TechSpec 2.8, AC-REQ-029-03).
      if (run.sessionRebuilt) await this.reportSessionRebuilt(run);
      return { requestId, messageId: run.questionId };
    } catch (error) {
      if (this.current === run) this.current = null;
      throw error;
    }
  }

  /** Step 6: `planner_message`; the first question of a node creates the chat file with its header. */
  private async appendQuestion(run: ChatRun): Promise<void> {
    const line: ChatEventLine = { t: "planner_message", id: run.questionId, text: run.text, at: isoNow(this.clock) };
    this.current = run;
    let written: string | null;
    try {
      written = await this.writeChat(run, () => [line]);
    } catch (error) {
      throw this.saveFailed(error);
    }
    if (written === null) throw new NodeNotFoundError(run.planId, run.nodeId);
    run.chatId = written;
  }

  /**
   * GET …/context (TechSpec 2.8, REQ-036): the context file the next chat message of the node would get, built anew from
   * the saved plan with the same session planning as the run (`nextContext`), and the plan outline; no stamp check.
   * `NodeNotFoundError` (404) for an unknown node. While a request of the node runs, its session does not know the chat
   * yet; whether the outline goes with the next message is then shown as after the complete end of the run (#527).
   */
  async previewContext(planId: string, nodeId: string): Promise<ContextPreviewDto> {
    const { plan } = await this.deps.planRegistry.getLoaded(planId);
    const chat = plan.chats.get(nodeId) ?? null;
    const next = await this.nextContext(planId, nodeId, projectChat(chat).entries);
    const run = this.runningChat(planId, nodeId) === null ? null : this.current;
    const sent =
      run === null
        ? next.outline.sent
        : run.compacted || run.fingerprint !== next.fingerprint || run.outlineFingerprint !== next.outline.fingerprint;
    return {
      text: next.context,
      sessionMode: next.session.mode === "resume" ? "resume" : "new",
      includesHistory: next.session.history.length > 0,
      outline: { text: next.outline.text, sent },
    };
  }

  /**
   * Step 7 (TechSpec 2.8): the chat before this request is the chat without the question just appended; for "Send
   * again" the whole chat, and the history of a new session ends before the resent question. The context and session
   * come from `nextContext` like for GET …/context. The plan outline goes before the text only if the session does not
   * know it; the one new run after `session_unknown` always gets it (#527).
   */
  private async prepare(run: ChatRun, requestId: string): Promise<AiRequestRun> {
    run.requestId = requestId;
    const { plan } = await this.deps.planRegistry.getLoaded(run.planId);
    const all = projectChat(plan.chats.get(run.nodeId) ?? null).entries;
    const entries =
      run.resendOf !== null
        ? all
        : all.filter((entry) => (entry.kind === "planner" ? entry.id !== run.questionId : entry.replyTo !== run.questionId));
    const resendMessageId = run.resendOf !== null ? run.questionId : undefined;
    const { fingerprint, outline, session, context, rebuild } = await this.nextContext(run.planId, run.nodeId, entries, resendMessageId);
    run.fingerprint = fingerprint;
    run.outlineFingerprint = outline.fingerprint;
    run.outlineSent = outline.sent;
    run.historyThroughMessageId = session.historyThroughMessageId;
    run.sessionRebuilt = session.sessionRebuilt;
    const withOutline = messageWithOutline(outline.text, run.text);
    const message = outline.sent ? withOutline : run.text;
    if (session.mode === "resume" && session.sessionId !== null && rebuild !== null) {
      run.rebuildHistoryThroughMessageId = rebuild.session.historyThroughMessageId;
      const fallback = { context: rebuild.context, message: withOutline };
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
   * plan from the same state, and whether it goes with the message (#527).
   */
  private async nextContext(planId: string, nodeId: string, entries: readonly ChatEntry[], resendMessageId?: string) {
    const { plan } = await this.deps.planRegistry.getLoaded(planId);
    const nodes = contextNodes(plan);
    const baseText = buildContext({ title: plan.title, nodes }, nodeId);
    if (baseText === null) throw new NodeNotFoundError(planId, nodeId);
    const outlineText = buildOutline(nodes, nodeId);
    const chat = plan.chats.get(nodeId) ?? null;
    const sessionEntry = chat === null ? null : await this.deps.areaStore.readSessionEntry(chat.chatId);
    const fingerprint = contextFingerprint(baseText);
    const input = { kind: "chat" as const, fingerprint, entries, resendMessageId, sessionEntry, agent: this.deps.agent };
    const withHistory = (plan: SessionPlan) => contextWithHistory(baseText, renderHistory(plan.history));
    const session = planSession(input);
    const rebuildSession = session.mode === "resume" ? planSession({ ...input, sessionUnknown: true }) : null;
    const rebuild = rebuildSession === null ? null : { session: rebuildSession, context: withHistory(rebuildSession) };
    const outlineFingerprint = contextFingerprint(outlineText);
    const outline = { text: outlineText, fingerprint: outlineFingerprint, sent: outlineNeeded(session, sessionEntry, outlineFingerprint) };
    return { fingerprint, outline, session, context: withHistory(session), rebuild };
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
      lines.push({ t: "ai_start", id, replyTo: run.questionId, sessionRebuilt: run.sessionRebuilt, at });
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
   * the session entry by the rule of FIND-039.
   */
  private async finish(run: ChatRun, result: AgentRunResult): Promise<AiRequestEnd> {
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
                cause === null
                  ? { t: "ai_end", id: run.answerId, status: outcome, at: now }
                  : { t: "ai_end", id: run.answerId, status: outcome, cause, at: now },
              ];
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
   * Writing `sessions.json` may fail; then the previous entry stays and the outcome of the run is unchanged. A compaction
   * in a run that stores no entry of its own only takes the known plan outline from the previous one (#527).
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
      compacted: run.compacted,
      historyThroughMessageId: run.historyThroughMessageId,
      now: this.clock.now(),
    });
    if (run.chatId === null) return;
    const previous = newEntry === null && run.compacted ? await areaStore.readSessionEntry(run.chatId) : null;
    const entry = previous === null ? newEntry : { ...previous, outlineFingerprint: undefined };
    if (entry === null) return;
    await areaStore.writeSessionEntry(run.chatId, entry).catch(() => undefined);
  }

  /**
   * One write job of the plan's WriteQueue: the node must still exist (else null, nothing written); the first lines of a
   * node create its chat file, later ones are appended to the chat of the node (TechSpec 2.14: earliest `createdAt`,
   * then smallest `chatId`). The loaded plan takes the lines over after the write. Returns the chat id. A read-only plan
   * and a stamp deviating from the files (the plan becomes read-only) are `PlanReadOnlyError` with nothing written
   * (TechSpec 2.12).
   */
  private async writeChat(run: ChatRun, build: () => ChatEventLine[]): Promise<string | null> {
    const runtime = await this.deps.planRegistry.getLoaded(run.planId);
    const { plan } = runtime;
    const readOnly = () => new PlanReadOnlyError(run.planId, plan.title);
    if (runtime.state === "read_only") throw readOnly();
    const written = this.deps.writeQueue.write(run.planId, runtime.stamp, () => nodeRefOf(plan, run.nodeId), async (touch) => {
      if (runtime.state === "read_only") throw readOnly();
      if (!plan.nodes.some((node) => node.id === run.nodeId)) return null;
      const lines = build();
      const chat = plan.chats.get(run.nodeId);
      if (chat === undefined) {
        const header = { t: "chat" as const, id: newId(), nodeId: run.nodeId, createdAt: isoNow(this.clock) };
        touch(`chats/${header.id}.jsonl`);
        await this.deps.areaStore.createChat(run.planId, header, lines);
        plan.chats.set(run.nodeId, { chatId: header.id, header, events: [...lines] });
        return header.id;
      }
      touch(`chats/${chat.chatId}.jsonl`);
      await this.deps.areaStore.appendChat(run.planId, chat.chatId, lines);
      chat.events.push(...lines);
      return chat.chatId;
    });
    return written.catch((error: unknown) => {
      if (!(error instanceof ExternalChangeError)) throw error;
      this.deps.planRegistry.markReadOnly(run.planId);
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
function newChatRun(start: Pick<ChatRun, "planId" | "nodeId" | "windowId" | "questionId" | "text" | "resendOf">): ChatRun {
  return {
    ...start,
    answerId: newId(),
    requestId: "",
    chatId: null,
    fingerprint: "",
    outlineFingerprint: "",
    outlineSent: false,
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
