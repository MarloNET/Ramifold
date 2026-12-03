import { afterEach, describe, expect, it, vi } from "vitest";
import { PlanService } from "../../src/server/plan/plan-service";
import { startTestApp, TEST_INSTANCE_ID, type TestApp } from "../helpers/http-app";

// Error handler of createHttpApp (TechSpec 2.14 "Wer `internal_error` meldet", v0.24, N-25): `detail` is the class of
// the error (`Error` for a value that is no Error), never the message text.

let t: TestApp | undefined;
afterEach(async () => {
  vi.restoreAllMocks();
  await t?.close();
  t = undefined;
});

async function listPlansFailingWith(value: unknown) {
  vi.spyOn(PlanService.prototype, "listPlans").mockRejectedValueOnce(value);
  t = await startTestApp();
  const windowId = t.windowHub.open({ write: () => true, on: () => undefined });
  return t.app.inject({ url: "/api/plans", headers: { host: t.host, "x-ramifold-instance": TEST_INSTANCE_ID, "x-ramifold-window": windowId } });
}

describe("createHttpApp error handler: internal_error", () => {
  it.each([
    ["a string", "private message text"],
    ["an object", { message: "private message text" }],
    ["undefined", undefined],
  ])("reports a value that is no Error (%s) with detail Error", async (_name, value) => {
    const res = await listPlansFailingWith(value);
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: { code: "internal_error" } });
    expect(t!.errorLines).toHaveLength(1);
    expect(t!.errorLines[0]).toMatch(/ internal_error Error$/);
  });

  it("reports the class of an Error subclass, never its message text", async () => {
    class PrivateFailure extends Error {}
    const res = await listPlansFailingWith(new PrivateFailure("private message text"));
    expect(res.body).not.toContain("private");
    expect(t!.errorLines).toHaveLength(1);
    expect(t!.errorLines[0]).toMatch(/ internal_error PrivateFailure$/);
    expect(t!.errorLines[0]).not.toContain("private");
  });

  it("an Error whose message text is a valid class name still gives its class", async () => {
    await listPlansFailingWith(new RangeError("SecretPlanTitle"));
    expect(t!.errorLines).toEqual([expect.stringMatching(/ internal_error RangeError$/)]);
  });
});
