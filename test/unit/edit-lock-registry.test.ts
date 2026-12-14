import { describe, expect, it } from "vitest";
import { EditLockRegistry, RESULT_LOCK_RELEASE_DELAY_MS } from "../../src/server/plan/edit-lock-registry";

// TechSpec 2.5 "Bearbeitungssperre" (REQ-071, task #136): one lock per result with the window that holds it, seen from
// each window as `free`, `mine` or `other_window`; a running summary (`summaryRunning`, TechSpec 2.10) takes precedence.

const PLAN = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
const NODE = "01JDQ7Z8M3A6Y2W4X5V7T9R1N1";
const OTHER_NODE = "01JDQ7Z8M3A6Y2W4X5V7T9R1N2";
const A = "01JDQ7Z8M3A6Y2W4X5V7T9RWA0";
const B = "01JDQ7Z8M3A6Y2W4X5V7T9RWB0";

describe("EditLockRegistry", () => {
  it("a result is free for every window until a window takes the lock", () => {
    const registry = new EditLockRegistry();
    expect(registry.view(PLAN, NODE, A)).toBe("free");
    expect(registry.view(PLAN, NODE, B)).toBe("free");
  });

  it("DER-62-01: the window that takes the lock sees mine, every other window other_window; other results stay free", () => {
    const registry = new EditLockRegistry();
    expect(registry.acquire(PLAN, NODE, A)).toBe("mine");
    expect(registry.view(PLAN, NODE, A)).toBe("mine");
    expect(registry.view(PLAN, NODE, B)).toBe("other_window");
    expect(registry.view(PLAN, OTHER_NODE, B)).toBe("free");
  });

  it("DER-62-03: another window cannot take a held lock; the holder takes it again", () => {
    const registry = new EditLockRegistry();
    registry.acquire(PLAN, NODE, A);
    expect(registry.acquire(PLAN, NODE, B)).toBe("other_window");
    expect(registry.view(PLAN, NODE, A)).toBe("mine");
    expect(registry.acquire(PLAN, NODE, A)).toBe("mine");
  });

  it("DER-62-04: while a summary runs nobody takes the lock, and summary_running takes precedence over a held lock", () => {
    const registry = new EditLockRegistry();
    registry.setSummaryRunning(PLAN, NODE);
    expect(registry.acquire(PLAN, NODE, A)).toBe("summary_running");
    expect(registry.view(PLAN, NODE, A)).toBe("summary_running");
    registry.clearSummaryRunning(PLAN, NODE);
    expect(registry.view(PLAN, NODE, A)).toBe("free");

    registry.acquire(PLAN, NODE, A);
    registry.setSummaryRunning(PLAN, NODE);
    expect(registry.view(PLAN, NODE, A)).toBe("summary_running");
    expect(registry.view(PLAN, NODE, B)).toBe("summary_running");
    expect(registry.acquire(PLAN, NODE, B)).toBe("summary_running");
    registry.clearSummaryRunning(PLAN, NODE);
    expect(registry.view(PLAN, NODE, A)).toBe("mine");
    expect(registry.view(PLAN, NODE, B)).toBe("other_window");
  });

  it("deleting a node drops its lock and summary flag; other nodes keep theirs (TechSpec 2.5 held → free)", () => {
    const registry = new EditLockRegistry();
    registry.acquire(PLAN, NODE, A);
    registry.acquire(PLAN, OTHER_NODE, A);
    registry.setSummaryRunning(PLAN, NODE);
    registry.discardNodes(PLAN, [NODE]);
    expect(registry.view(PLAN, NODE, B)).toBe("free");
    expect(registry.view(PLAN, OTHER_NODE, B)).toBe("other_window");
  });

  it("locks belong to the instance: a new registry (restart) is empty", () => {
    new EditLockRegistry().acquire(PLAN, NODE, A);
    expect(new EditLockRegistry().view(PLAN, NODE, B)).toBe("free");
  });
});

/** Clock under test control: `advance` moves the time and runs the callbacks that are due (TechSpec 2.5 release delay). */
function controlledClock() {
  let now = Date.parse("2026-12-07T09:00:00.000Z");
  const timers: { at: number; callback: () => void }[] = [];
  return {
    now: () => new Date(now),
    setTimeout: (callback: () => void, delayMs: number) => void timers.push({ at: now + delayMs, callback }),
    advance(ms: number) {
      now += ms;
      for (const timer of timers.filter((t) => t.at <= now)) {
        timers.splice(timers.indexOf(timer), 1);
        timer.callback();
      }
    },
  };
}

describe("EditLockRegistry release (TechSpec 2.5 Freigabe, DER-62-05)", () => {
  it("the release delay after a window closes is 2 s, within the baseline limit of about 15 s", () => {
    expect(RESULT_LOCK_RELEASE_DELAY_MS).toBe(2000);
  });

  it("DER-62-05: the holder releases the lock (save, discard): it is free for every window and another window takes it", () => {
    const registry = new EditLockRegistry(controlledClock());
    registry.acquire(PLAN, NODE, A);
    registry.acquire(PLAN, OTHER_NODE, A);
    registry.release(PLAN, NODE, A);
    expect(registry.view(PLAN, NODE, A)).toBe("free");
    expect(registry.view(PLAN, NODE, B)).toBe("free");
    expect(registry.view(PLAN, OTHER_NODE, B)).toBe("other_window");
    expect(registry.acquire(PLAN, NODE, B)).toBe("mine");
  });

  it("another window cannot release a lock it does not hold; releasing a free lock changes nothing", () => {
    const registry = new EditLockRegistry(controlledClock());
    registry.release(PLAN, NODE, A);
    expect(registry.view(PLAN, NODE, A)).toBe("free");
    registry.acquire(PLAN, NODE, A);
    registry.release(PLAN, NODE, B);
    expect(registry.view(PLAN, NODE, A)).toBe("mine");
    expect(registry.view(PLAN, NODE, B)).toBe("other_window");
  });

  it("DER-62-05: once the window's SSE stream ended, its locks stay held (releasing) and are free exactly 2 s later", () => {
    const clock = controlledClock();
    const registry = new EditLockRegistry(clock);
    registry.acquire(PLAN, NODE, A);
    registry.acquire(PLAN, OTHER_NODE, A);
    registry.windowClosed(A);
    expect(registry.view(PLAN, NODE, B)).toBe("other_window");
    expect(registry.acquire(PLAN, NODE, B)).toBe("other_window");
    clock.advance(RESULT_LOCK_RELEASE_DELAY_MS - 1);
    expect(registry.view(PLAN, NODE, B)).toBe("other_window");
    clock.advance(1);
    expect(registry.view(PLAN, NODE, B)).toBe("free");
    expect(registry.view(PLAN, OTHER_NODE, B)).toBe("free");
    expect(registry.acquire(PLAN, NODE, B)).toBe("mine");
  });

  it("closing a window releases only its own locks; a lock another window took in the meantime stays", () => {
    const clock = controlledClock();
    const registry = new EditLockRegistry(clock);
    registry.acquire(PLAN, NODE, A);
    registry.acquire(PLAN, OTHER_NODE, B);
    registry.windowClosed(A);
    registry.discardNodes(PLAN, [NODE]);
    expect(registry.acquire(PLAN, NODE, B)).toBe("mine");
    clock.advance(RESULT_LOCK_RELEASE_DELAY_MS);
    expect(registry.view(PLAN, NODE, B)).toBe("mine");
    expect(registry.view(PLAN, OTHER_NODE, B)).toBe("mine");
  });

  it("a window without a lock closes without effect on other windows", () => {
    const clock = controlledClock();
    const registry = new EditLockRegistry(clock);
    registry.acquire(PLAN, NODE, A);
    registry.windowClosed(B);
    clock.advance(RESULT_LOCK_RELEASE_DELAY_MS);
    expect(registry.view(PLAN, NODE, A)).toBe("mine");
  });

  it("a running summary still takes precedence while the lock of a closed window is releasing", () => {
    const clock = controlledClock();
    const registry = new EditLockRegistry(clock);
    registry.acquire(PLAN, NODE, A);
    registry.setSummaryRunning(PLAN, NODE);
    registry.windowClosed(A);
    clock.advance(RESULT_LOCK_RELEASE_DELAY_MS);
    expect(registry.view(PLAN, NODE, B)).toBe("summary_running");
    registry.clearSummaryRunning(PLAN, NODE);
    expect(registry.view(PLAN, NODE, B)).toBe("free");
  });
});
