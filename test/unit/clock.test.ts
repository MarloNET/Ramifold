import { afterEach, describe, expect, it } from "vitest";
import { localTimeWithOffset } from "../../src/server/clock";

// The export time of PLAN.md in local time of the computer with its offset to UTC (TechSpec 2.13, DER-66-02).

const originalTz = process.env.TZ;

afterEach(() => {
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});

describe("localTimeWithOffset", () => {
  it("formats local time with a positive offset (Berlin in winter)", () => {
    process.env.TZ = "Europe/Berlin";
    expect(localTimeWithOffset(new Date("2026-11-24T09:42:30.000Z"))).toBe("2026-11-24 10:42 (UTC+01:00)");
  });

  it("follows daylight saving time (Berlin in summer)", () => {
    process.env.TZ = "Europe/Berlin";
    expect(localTimeWithOffset(new Date("2026-07-01T22:05:00.000Z"))).toBe("2026-07-02 00:05 (UTC+02:00)");
  });

  it("formats a negative offset with minutes and UTC itself", () => {
    process.env.TZ = "America/St_Johns";
    expect(localTimeWithOffset(new Date("2026-11-24T09:42:00.000Z"))).toBe("2026-11-24 06:12 (UTC-03:30)");
    process.env.TZ = "UTC";
    expect(localTimeWithOffset(new Date("2026-01-05T03:04:00.000Z"))).toBe("2026-01-05 03:04 (UTC+00:00)");
  });
});
