import { describe, expect, it } from "vitest";
import type { ConsentFile } from "../../src/server/area/file-schemas";
import type { ErrorReport } from "../../src/server/observability/error-reporter";
import { ConsentService } from "../../src/server/plan/consent-service";
import { SaveFailedError } from "../../src/server/plan/plan-errors";
import { writeCauseOf } from "../../src/shared/codes";
import { errnoError } from "../helpers/fault-fs";

// Confirmation of the data notice (TechSpec 2.11, 3.2, REQ-030).

const AT = "2026-11-30T08:00:00.000Z";

function setup(options: { stored?: ConsentFile | null; writeError?: unknown } = {}) {
  const written: ConsentFile[] = [];
  const reports: ErrorReport[] = [];
  const service = new ConsentService({
    areaStore: {
      readConsent: async () => options.stored ?? null,
      writeConsent: async (consent) => {
        if (options.writeError !== undefined) throw options.writeError;
        written.push(consent);
      },
    },
    errorReporter: { report: async (report) => void reports.push(report) },
    clock: { now: () => new Date(AT) },
  });
  return { service, written, reports };
}

describe("ConsentService.isConfirmed", () => {
  it("is false without consent.json (missing or unreadable)", async () => {
    await expect(setup({ stored: null }).service.isConfirmed()).resolves.toBe(false);
  });

  it("is true with a stored confirmation of notice version 1", async () => {
    await expect(setup({ stored: { confirmedAt: AT, noticeVersion: 1 } }).service.isConfirmed()).resolves.toBe(true);
  });
});

describe("ConsentService.confirm", () => {
  it("writes confirmedAt from the clock and noticeVersion 1", async () => {
    const { service, written, reports } = setup();
    await service.confirm();
    expect(written).toEqual([{ confirmedAt: AT, noticeVersion: 1 }]);
    expect(reports).toEqual([]);
  });

  it.each([
    ["EACCES", "no_permission"],
    ["EPERM", "no_permission"],
    ["EROFS", "read_only_file_system"],
    ["ENOSPC", "disk_full"],
    ["EDQUOT", "disk_full"],
    ["ELOOP", "file_system_error"],
    ["EIO", "file_system_error"],
  ] as const)("a write error %s is 500 save_failed with cause %s and one error report", async (errno, cause) => {
    const { service, reports } = setup({ writeError: errnoError(errno) });
    const error = await service.confirm().catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(SaveFailedError);
    expect(error).toMatchObject({ code: "save_failed", details: { cause } });
    expect(reports).toEqual([{ kind: "save_failed", cause, detail: errno }]);
  });

  it.each([
    ["without code", new TypeError("boom")],
    ["with a code that is no errno code (N-24)", Object.assign(new Error("boom"), { code: "ERR_INVALID_ARG_VALUE" })],
  ])("passes an error %s on unchanged and reports nothing (500 internal_error)", async (_name, failure) => {
    const { service, reports } = setup({ writeError: failure });
    await expect(service.confirm()).rejects.toBe(failure);
    expect(reports).toEqual([]);
  });
});

describe("writeCauseOf", () => {
  it("maps any other errno code to file_system_error (TechSpec 2.0)", () => {
    expect(writeCauseOf("EBUSY")).toBe("file_system_error");
  });
});

describe("ConsentService.assertConfirmed (TechSpec 2.6 precondition 4)", () => {
  it("throws 409 consent_required while not confirmed", async () => {
    const error = await setup({ stored: null }).service.assertConfirmed().catch((caught: unknown) => caught);
    expect(error).toMatchObject({ code: "consent_required" });
  });

  it("resolves when confirmed", async () => {
    await expect(setup({ stored: { confirmedAt: AT, noticeVersion: 1 } }).service.assertConfirmed()).resolves.toBeUndefined();
  });
});
