/** Time source of the server; tests replace it. */
export type Clock = { now(): Date };

/** Clock that also calls back after a delay, for example the release of a result lock (TechSpec 2.5); tests control both. */
export type TimerClock = Clock & { setTimeout(callback: () => void, delayMs: number): void };

/** Its timers never keep the process alive on shutdown. */
export const systemClock: TimerClock = {
  now: () => new Date(),
  setTimeout: (callback, delayMs) => {
    setTimeout(callback, delayMs).unref?.();
  },
};

/** Current time as ISO-8601 in UTC with milliseconds (TechSpec 2.0), e.g. `2026-11-24T09:42:00.000Z`. */
export function isoNow(clock: Clock): string {
  return clock.now().toISOString();
}

/** Local time of the computer to the minute with its offset to UTC (TechSpec 2.13), e.g. `2026-11-24 10:42 (UTC+01:00)`. */
export function localTimeWithOffset(date: Date): string {
  const two = (value: number) => String(value).padStart(2, "0");
  const offset = -date.getTimezoneOffset();
  const sign = offset < 0 ? "-" : "+";
  const day = `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
  const time = `${two(date.getHours())}:${two(date.getMinutes())}`;
  return `${day} ${time} (UTC${sign}${two(Math.floor(Math.abs(offset) / 60))}:${two(Math.abs(offset) % 60)})`;
}
