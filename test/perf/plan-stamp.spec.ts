import { expect, test } from "@playwright/test";
import { areaPaths } from "../../src/server/area/area-paths";
import { PlanStamp } from "../../src/server/area/plan-stamp";
import { writeSeedPlan } from "../../tools/seed/seed-scenarios";
import { createTempProject } from "../helpers/temp-project";

// TechSpec 2.12 "Prüfhinweise" and 5 (REQ-053): the comparison of the plan stamp with `stat` (matchesDisk) takes at
// most 50 ms for a plan with 200 nodes (95th percentile of 20 runs). TechSpec 4.1 "Testordner und CI-Gate" (N-03):
// not part of the CI gate; prints 95th percentile and maximum and fails above the limit (`npm run test:perf`).
// No browser: the server modules are called directly.

const RUNS = 20;
const LIMIT_P95_MS = 50;

test("REQ-053 PlanStamp.matchesDisk compares a plan with 200 nodes, results and chats in at most 50 ms (p95 of 20 runs)", async () => {
  const project = await createTempProject();
  try {
    const planId = "01JDQ7Z8M3A6Y2W4X5V7T9R2P0";
    const id = (i: number) => `01JDQ7Z8M3A6Y2W4X5V7T9${String(i).padStart(4, "0")}`;
    const nodes = Array.from({ length: 200 }, (_, i) => ({ id: id(i), parentId: i === 0 ? null : id(Math.floor((i - 1) / 4)), title: `Node ${i}` }));
    const createdAt = "2026-11-20T08:00:00.000Z";
    await writeSeedPlan(project.dir, {
      planId,
      createdAt,
      nodes,
      results: nodes.slice(0, 100).map((node, i) => ({ id: id(1000 + i), nodeId: node.id, status: "concept" as const, content: "Text", createdAt })),
      chats: nodes.slice(0, 50).map((node, i) => ({ id: id(2000 + i), nodeId: node.id, createdAt, events: [] })),
    });
    const stamp = await PlanStamp.capture(areaPaths(project.dir), planId);
    expect(stamp.paths()).toHaveLength(351);
    await stamp.matchesDisk();
    const durations: number[] = [];
    for (let run = 0; run < RUNS; run += 1) {
      const start = performance.now();
      expect(await stamp.matchesDisk()).toBe(true);
      durations.push(performance.now() - start);
    }
    durations.sort((a, b) => a - b);
    const p95 = durations[Math.ceil(0.95 * RUNS) - 1]!;
    const max = durations[RUNS - 1]!;
    const line = `PlanStamp.matchesDisk (351 paths): n=${RUNS}, p95=${p95.toFixed(1)} ms, max=${max.toFixed(1)} ms, limit p95 ${LIMIT_P95_MS} ms`;
    console.log(line);
    test.info().annotations.push({ type: "REQ-053", description: line });
    expect(p95, `95th percentile ≤ ${LIMIT_P95_MS} ms`).toBeLessThanOrEqual(LIMIT_P95_MS);
  } finally {
    await project.cleanup();
  }
});
