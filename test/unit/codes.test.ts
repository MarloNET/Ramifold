import { describe, expect, it } from "vitest";
import { errnoCodeOf, writeCauseOf } from "../../src/shared/codes";

// TechSpec 2.0 "errno-Code" (v0.24, N-24): a code after `^E[A-Z0-9]{1,15}$` is an errno code; Node.js' own codes
// (`ERR_…`) and other codes with `_` are not. Cause of a failed write by "Zuordnung der Schreibfehler" (N-22).

describe("errnoCodeOf", () => {
  it.each(["ENOSPC", "EACCES", "EDQUOT", "ELOOP"])("returns the errno code %s", (code) => {
    expect(errnoCodeOf(Object.assign(new Error("injected"), { code }))).toBe(code);
  });

  it.each([
    ["ERR_INVALID_ARG_VALUE", Object.assign(new Error("injected"), { code: "ERR_INVALID_ARG_VALUE" })],
    ["ERR_FS_FILE_TOO_LARGE", Object.assign(new Error("injected"), { code: "ERR_FS_FILE_TOO_LARGE" })],
    ["EAI_AGAIN", Object.assign(new Error("injected"), { code: "EAI_AGAIN" })],
    ["a missing code", new Error("injected")],
    ["a code that is not a string", Object.assign(new Error("injected"), { code: 28 })],
    ["null", null],
    ["undefined", undefined],
  ])("returns null for %s", (_name, error) => {
    expect(errnoCodeOf(error)).toBeNull();
  });
});

describe("writeCauseOf", () => {
  it.each([
    ["EACCES", "no_permission"],
    ["EPERM", "no_permission"],
    ["EROFS", "read_only_file_system"],
    ["ENOSPC", "disk_full"],
    ["EDQUOT", "disk_full"],
    ["EIO", "file_system_error"],
    ["ELOOP", "file_system_error"],
  ])("maps %s to %s", (errno, cause) => {
    expect(writeCauseOf(errno)).toBe(cause);
  });
});
