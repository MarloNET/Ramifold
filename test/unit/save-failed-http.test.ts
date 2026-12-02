import { describe, expect, it } from "vitest";
import { toHttpError } from "../../src/server/http/http-error-mapper";
import { SaveFailedError } from "../../src/server/plan/plan-errors";
import { writeCauseOf } from "../../src/shared/codes";

describe("toHttpError write failures (DER-67-02, DER-67-05)", () => {
  it.each([
    ["EACCES", "no_permission"],
    ["EPERM", "no_permission"],
    ["EROFS", "read_only_file_system"],
    ["ENOSPC", "disk_full"],
    ["EDQUOT", "disk_full"],
    ["EIO", "file_system_error"],
    ["ELOOP", "file_system_error"],
  ] as const)("maps %s in the job owner without exposing the system message", (code, cause) => {
    expect(writeCauseOf(code)).toBe(cause);
    expect(toHttpError(new SaveFailedError(writeCauseOf(code)))).toEqual({
      statusCode: 500,
      body: { error: { code: "save_failed", details: { cause } } },
    });
    expect(toHttpError(Object.assign(new Error("private path and content"), { code }))).toEqual({
      statusCode: 500,
      body: { error: { code: "internal_error" } },
    });
  });

  it("maps unexpected errors to internal_error without details", () => {
    expect(toHttpError(new Error("private path and content"))).toEqual({
      statusCode: 500,
      body: { error: { code: "internal_error" } },
    });
  });

  it("maps oversized input to payload_too_large with the limit", () => {
    expect(toHttpError({ code: "FST_ERR_CTP_BODY_TOO_LARGE", message: "private path and content" })).toEqual({
      statusCode: 413,
      body: { error: { code: "payload_too_large", details: { limitBytes: 10 * 1024 * 1024 } } },
    });
  });
});
