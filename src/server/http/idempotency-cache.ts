import type { FastifyInstance, FastifyRequest } from "fastify";
import { isApiRequest } from "./security-headers";

// Idempotency of changing requests (TechSpec 2.0, Baseline 9): status and body of the answer per
// `X-Ramifold-Request-Id` for 10 minutes, at most 1 000 entries (oldest evicted first). A repetition of the same id gets
// the stored answer without running the action again; while the first still runs, the repetition waits for its answer.

export type CachedResponse = { statusCode: number; contentType: string | undefined; payload: string };

type Entry = {
  /** Settles with the answer, or with null if the first request ended without one (for example aborted). */
  response: Promise<CachedResponse | null>;
  settle(response: CachedResponse | null): void;
  /** null while the first request runs. */
  expiresAt: number | null;
};

const TTL_MS = 10 * 60 * 1000;
const MAX_ENTRIES = 1000;
const CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export class IdempotencyCache {
  /** In insertion order, so the first key is the oldest entry. */
  private readonly entries = new Map<string, Entry>();
  private readonly now: () => number;

  constructor(options: { now?: () => number } = {}) {
    this.now = options.now ?? Date.now;
  }

  /**
   * Starts a request: null if the id is new (the caller answers, then calls `complete` or `abandon`); otherwise the
   * stored answer, or the answer of the first request once it is there (null if that one is abandoned).
   */
  begin(requestId: string): Promise<CachedResponse | null> | null {
    const existing = this.entries.get(requestId);
    if (existing !== undefined && (existing.expiresAt === null || existing.expiresAt > this.now())) return existing.response;
    this.entries.delete(requestId);
    let settle: (response: CachedResponse | null) => void = () => undefined;
    const response = new Promise<CachedResponse | null>((resolve) => (settle = resolve));
    this.entries.set(requestId, { response, settle, expiresAt: null });
    while (this.entries.size > MAX_ENTRIES) this.entries.delete(this.entries.keys().next().value!);
    return null;
  }

  /** Stores the answer of the first request for 10 minutes and passes it to waiting repetitions. */
  complete(requestId: string, response: CachedResponse): void {
    const entry = this.entries.get(requestId);
    if (entry === undefined || entry.expiresAt !== null) return;
    entry.expiresAt = this.now() + TTL_MS;
    entry.settle(response);
  }

  /** Forgets a request that ended without an answer; waiting repetitions get null. */
  abandon(requestId: string): void {
    const entry = this.entries.get(requestId);
    if (entry === undefined || entry.expiresAt !== null) return;
    this.entries.delete(requestId);
    entry.settle(null);
  }
}

/**
 * Hooks for all changing `/api` requests with a request id; registered after `requestGuard`, so rejected requests
 * (missing headers, foreign origin) never reach the cache.
 */
export function registerIdempotency(app: FastifyInstance, cache: IdempotencyCache): void {
  const running = new WeakMap<FastifyRequest, string>();

  app.addHook("onRequest", async (request, reply) => {
    const requestId = request.headers["x-ramifold-request-id"];
    if (!CHANGING_METHODS.has(request.method) || !isApiRequest(request) || typeof requestId !== "string") return;
    for (;;) {
      const stored = cache.begin(requestId);
      if (stored === null) {
        running.set(request, requestId);
        return;
      }
      const response = await stored;
      if (response !== null) {
        if (response.contentType !== undefined) reply.header("Content-Type", response.contentType);
        return reply.code(response.statusCode).send(response.payload);
      }
    }
  });

  app.addHook("onSend", async (request, reply, payload) => {
    const requestId = running.get(request);
    if (requestId === undefined) return payload;
    running.delete(request);
    if (typeof payload !== "string") cache.abandon(requestId);
    else {
      const contentType = reply.getHeader("content-type");
      cache.complete(requestId, {
        statusCode: reply.statusCode,
        contentType: typeof contentType === "string" ? contentType : undefined,
        payload,
      });
    }
    return payload;
  });

  const abandon = async (request: FastifyRequest) => {
    const requestId = running.get(request);
    if (requestId === undefined) return;
    running.delete(request);
    cache.abandon(requestId);
  };
  app.addHook("onResponse", abandon);
  app.addHook("onRequestAbort", abandon);
}
