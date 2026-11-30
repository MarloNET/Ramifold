import { newId } from "../ids";
import { formatSseEvent, SSE_EVENT_CONNECTED, type AgentFindingDto, type ConnectedEvent } from "../../shared/sse-events";

// SSE streams of the windows (TechSpec 2.2). Window ids, `connected` with the finding about Claude Code (2.6) and
// ping; the AI request events follow with F-06/F-07.

export type EventStream = {
  write(chunk: string): unknown;
  on(event: "close", listener: () => void): unknown;
};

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

  constructor(private readonly instance: { instanceId: string; simulated: boolean; agent: AgentFindingSource }) {}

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
      this.windows.delete(windowId);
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
        aiRequest: null,
        agent: this.instance.agent.finding,
        simulated: this.instance.simulated,
      };
      stream.write(formatSseEvent(SSE_EVENT_CONNECTED, connected));
    });
    return windowId;
  }

  isOpen(windowId: string): boolean {
    return this.windows.has(windowId);
  }
}
