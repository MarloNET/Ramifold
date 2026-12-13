import type { ExportPlanResponseDto } from "../../shared/api-schemas";
import { errnoCodeOf, writeCauseOf } from "../../shared/codes";
import type { AreaStore } from "../area/area-store";
import { ExternalChangeError, type WriteQueue } from "../area/write-queue";
import { localTimeWithOffset, systemClock, type Clock } from "../clock";
import { renderExport } from "./export-renderer";
import { PlanReadOnlyError, SaveFailedError } from "./plan-errors";
import type { PlanRegistry } from "./plan-registry";

// Export of a plan to `plans/<planId>/PLAN.md` (TechSpec 2.13, REQ-049). Owner of the export write job (TechSpec 2.14
// "Wer save_failed meldet"): one job of the plan's WriteQueue compares the stamp, renders the saved state with
// `renderExport` and replaces PLAN.md atomically. PLAN.md is not part of the stamp, so the export itself never counts
// as a change from outside. Order of checks as for every changing action (TechSpec 2.0): unknown or unreadable plan
// (`getLoaded`), read-only, then the stamp in the job.

export class ExportService {
  private readonly clock: Clock;

  constructor(
    private readonly deps: {
      planRegistry: Pick<PlanRegistry, "getLoaded" | "markReadOnly">;
      writeQueue: Pick<WriteQueue, "write">;
      areaStore: Pick<AreaStore, "writeExport">;
      clock?: Clock;
    },
  ) {
    this.clock = deps.clock ?? systemClock;
  }

  /**
   * Writes PLAN.md anew from the saved state, without asking, also over a file changed by hand. `409 plan_read_only`
   * for a read-only plan or a deviating stamp (the plan becomes read-only; nothing written), `500 save_failed` after a
   * write error (reported by WriteQueue; the old PLAN.md stays). The export has no node, so a report has no node part.
   */
  async export(planId: string): Promise<ExportPlanResponseDto> {
    const runtime = await this.deps.planRegistry.getLoaded(planId);
    const { plan } = runtime;
    const readOnly = () => new PlanReadOnlyError(planId, plan.title);
    if (runtime.state === "read_only") throw readOnly();
    try {
      return await this.deps.writeQueue.write(planId, runtime.stamp, () => null, async () => {
        if (runtime.state === "read_only") throw readOnly();
        const now = this.clock.now();
        const relativePath = await this.deps.areaStore.writeExport(planId, renderExport(plan, localTimeWithOffset(now)));
        return { relativePath, exportedAt: now.toISOString() };
      });
    } catch (error) {
      if (error instanceof ExternalChangeError) {
        this.deps.planRegistry.markReadOnly(planId);
        throw readOnly();
      }
      const errno = errnoCodeOf(error);
      if (errno !== null) throw new SaveFailedError(writeCauseOf(errno));
      throw error;
    }
  }
}
