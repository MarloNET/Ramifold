import { newId } from "../ids";
import {
  formatSseEvent,
  SSE_EVENT_AI_CHUNK,
  SSE_EVENT_AI_REQUEST_FINISHED,
  SSE_EVENT_AI_REQUEST_STARTED,
  SSE_EVENT_CONNECTED,
  type AgentFindingDto,
  type AiChunkEvent,
  type AiRequestFinishedEvent,
  type AiRequestInfo,
  type ConnectedEvent,
} from "../../shared/sse-events";

// SSE streams of the windows (TechSpec 2.2). Window ids, `connected` with the running AI request and the finding about
// Claude Code (2.6), ping, the events `ai_request_started` and `ai_request_finished` to all windows (2.6), and the text
// parts `ai_chunk` only to the requesting window (2.7, CC-07). Once the stream of a window ended, it reports
// `windowClosed` to the EditLockRegistry, which releases the locks of the window after 2 s (2.5); ids are never reused.

export type EventStream = {
  write(chunk: string): unknown;
  on(event: "close", listener: () => void): unknown;
};

/** Told when the SSE stream of a window ended (implemented by EditLockRegistry, TechSpec 2.5). */
export type WindowClosedListener = { windowClosed(windowId: string): void };

/** Finding about the agent (implemented by AgentGateway). */
export type AgentFindingSource = {
  readonly finding: AgentFindingDto;
  /** Resolves once the first check is done. */
  whenChecked(): Promise<void>;
};

export const PING_INTERVAL_MS = 5000;
/** `connected` waits for the first check of Claude Code at most this long, then it says `checking` (TechSpec 2.2). */
export const CONNECTED_WAIT_MS = 3000;

export class WindowHub {
  private readonly windows = new Map<string, EventStream>();
  /** Windows that got `connected`; only they get further events, so that `connected` is always the first. */
  private readonly connected = new Set<string>();
  private aiRequest: AiRequestInfo | null = null;

  constructor(
    private readonly instance: {
      instanceId: string;
      simulated: boolean;
      agent: AgentFindingSource;
      editLockRegistry?: WindowClosedListener;
    },
  ) {}

  /**
   * Registers the stream of a new window and returns the new window id. `connected` follows once the first check of
   * Claude Code is done, at the latest after 3 s (then `checking`, which shows no banner).
   */
  open(stream: EventStream): string {
    const windowId = newId();
    this.windows.set(windowId, stream);
    const ping = setInterval(() => stream.write(": ping\n\n"), PING_INTERVAL_MS);
    ping.unref?.();
    let wait: ReturnType<typeof setTimeout> | undefined;
    stream.on("close", () => {
      clearInterval(ping);
      clearTimeout(wait);
      if (!this.windows.delete(windowId)) return;
      this.connected.delete(windowId);
      this.instance.editLockRegistry?.windowClosed(windowId);
    });
    const waited = new Promise<void>((resolve) => {
      wait = setTimeout(resolve, CONNECTED_WAIT_MS);
      wait.unref?.();
    });
    void Promise.race([this.instance.agent.whenChecked(), waited]).then(() => {
      clearTimeout(wait);
      if (!this.windows.has(windowId)) return;
      const connected: ConnectedEvent = {
        instanceId: this.instance.instanceId,
        windowId,
        aiRequest: this.aiRequest,
        agent: this.instance.agent.finding,
        simulated: this.instance.simulated,
      };
      stream.write(formatSseEvent(SSE_EVENT_CONNECTED, connected));
      this.connected.add(windowId);
    });
    return windowId;
  }

  isOpen(windowId: string): boolean {
    return this.windows.has(windowId);
  }

  /** `ai_request_started` to all windows; windows that connect later get the request in `connected` (TechSpec 2.6). */
  aiRequestStarted(info: AiRequestInfo): void {
    this.aiRequest = info;
    this.broadcast(SSE_EVENT_AI_REQUEST_STARTED, info);
  }

  /** `ai_request_finished` to all windows, without contents (TechSpec 2.6); from now on `connected` says no request. */
  aiRequestFinished(event: AiRequestFinishedEvent): void {
    if (this.aiRequest?.requestId === event.requestId) this.aiRequest = null;
    this.broadcast(SSE_EVENT_AI_REQUEST_FINISHED, event);
  }

  /** `ai_chunk` only to the window that started the request (TechSpec 2.0, CC-07); nothing if it is closed. */
  aiChunk(windowId: string, event: AiChunkEvent): void {
    if (!this.connected.has(windowId)) return;
    this.windows.get(windowId)?.write(formatSseEvent(SSE_EVENT_AI_CHUNK, event));
  }

  private broadcast(name: string, data: unknown): void {
    const chunk = formatSseEvent(name, data);
    for (const windowId of this.connected) this.windows.get(windowId)?.write(chunk);
  }
}
