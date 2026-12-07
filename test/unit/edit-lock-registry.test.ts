import { describe, expect, it } from "vitest";
import { EditLockRegistry } from "../../src/server/plan/edit-lock-registry";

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
