import { describe, expect, it } from "vitest";
import { IdempotencyCache, type CachedResponse } from "../../src/server/http/idempotency-cache";

// IdempotencyCache (TechSpec 2.0 "Idempotenz"): status and body per X-Ramifold-Request-Id for 10 minutes, at most
// 1 000 entries (oldest evicted first); a repetition gets the stored answer, while the first runs it waits for it.

const response = (payload: string, statusCode = 201): CachedResponse => ({ statusCode, contentType: "application/json", payload });

describe("IdempotencyCache", () => {
  it("returns null for a new id and the stored response for a repetition", async () => {
    const cache = new IdempotencyCache();
    expect(cache.begin("a")).toBeNull();
    cache.complete("a", response('{"planId":"1"}'));
    await expect(cache.begin("a")).resolves.toEqual(response('{"planId":"1"}'));
    expect(cache.begin("b")).toBeNull();
  });

  it("lets a repetition wait while the first request is still running", async () => {
    const cache = new IdempotencyCache();
    expect(cache.begin("a")).toBeNull();
    const repeated = cache.begin("a");
    expect(repeated).not.toBeNull();
    let settled = false;
    void repeated!.then(() => (settled = true));
    await Promise.resolve();
    expect(settled).toBe(false);
    cache.complete("a", response("{}", 422));
    await expect(repeated).resolves.toEqual(response("{}", 422));
  });

  it("forgets an abandoned request: a waiting repetition gets null and the next begin is new", async () => {
    const cache = new IdempotencyCache();
    cache.begin("a");
    const repeated = cache.begin("a");
    cache.abandon("a");
    await expect(repeated).resolves.toBeNull();
    expect(cache.begin("a")).toBeNull();
  });

  it("retains the sent failure response and does not run the action again for the same id", async () => {
    const cache = new IdempotencyCache();
    cache.begin("failed-write");
    const waiting = cache.begin("failed-write");
    cache.complete("failed-write", response('{"error":{"code":"save_failed"}}', 500));
    await expect(waiting).resolves.toEqual(response('{"error":{"code":"save_failed"}}', 500));
    await expect(cache.begin("failed-write")).resolves.toEqual(response('{"error":{"code":"save_failed"}}', 500));
    expect(cache.begin("retry-with-new-id")).toBeNull();
  });

  it("keeps a response for 10 minutes", async () => {
    let now = 1_000_000;
    const cache = new IdempotencyCache({ now: () => now });
    cache.begin("a");
    cache.complete("a", response("{}"));
    now += 10 * 60 * 1000 - 1;
    expect(cache.begin("a")).not.toBeNull();
    now += 1;
    expect(cache.begin("a")).toBeNull();
  });

  it("keeps at most 1 000 entries and evicts the oldest first", async () => {
    const cache = new IdempotencyCache();
    for (let i = 0; i < 1001; i++) {
      cache.begin(`id-${i}`);
      cache.complete(`id-${i}`, response(String(i)));
    }
    await expect(cache.begin("id-1")).resolves.toEqual(response("1"));
    await expect(cache.begin("id-1000")).resolves.toEqual(response("1000"));
    expect(cache.begin("id-0")).toBeNull();
  });
});
