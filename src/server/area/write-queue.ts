import type { PlanStamp } from "./plan-stamp";
import { errnoCodeOf, writeCauseOf } from "../../shared/codes";
import type { ErrorReporter } from "../observability/error-reporter";
import { ChatFileWithoutNewlineError } from "./chat-file";

// Jobs per plan one after another (TechSpec 2.0, 2.12, FIND-024): write jobs (compare stamp, write, refresh stamp)
// and check jobs when opening run in the order they were enqueued; a job ends only after its stamp is refreshed.
// Jobs of different plans do not wait for each other.

/**
 * The stamp of the plan differs from the files before a write job (TechSpec 2.12 "Bei Abweichung"): nothing was
 * written. Not a write error, so WriteQueue reports nothing (REQ-063); the owner of the job marks the plan read-only.
 */
export class ExternalChangeError extends Error {
  constructor(readonly planId: string) {
    super(`The files of plan ${planId} were changed from outside.`);
    this.name = "ExternalChangeError";
  }
}

export class WriteQueue {
  private readonly tails = new Map<string, Promise<void>>();

  constructor(private readonly errorReporter?: Pick<ErrorReporter, "report">) {}

  run<T>(planId: string, job: () => Promise<T>): Promise<T> {
    const previous = this.tails.get(planId) ?? Promise.resolve();
    const result = previous.then(job);
    const tail = result.then(
      () => undefined,
      () => undefined,
    );
    this.tails.set(planId, tail);
    void tail.then(() => {
      if (this.tails.get(planId) === tail) this.tails.delete(planId);
    });
    return result;
  }

  /**
   * Write job (TechSpec 2.12): first the stamp is compared with the files; on a deviation nothing is written and the
   * job fails with `ExternalChangeError`. Then the job announces each path it is about to touch (relative to the plan
   * folder) with `touch`; afterwards the stamp is refreshed for all of them, also if the job fails midway, so that own
   * writes never count as a change from outside. `stamp` is null only when a plan is created.
   */
  write<T>(
    planId: string,
    stamp: Pick<PlanStamp, "matchesDisk" | "refresh"> | null,
    subject: () => { nodeId: string; nodeNumber: string | null } | null,
    job: (touch: (relPath: string) => void) => Promise<T>,
  ): Promise<T> {
    return this.run(planId, async () => {
      if (stamp !== null && !(await stamp.matchesDisk())) throw new ExternalChangeError(planId);
      const touched: string[] = [];
      try {
        try {
          return await job((relPath) => touched.push(relPath));
        } finally {
          await stamp?.refresh(touched);
        }
      } catch (error) {
        const errno = errnoCodeOf(error);
        if (errno !== null || error instanceof ChatFileWithoutNewlineError) {
          const node = subject();
          const report = {
            kind: "save_failed",
            cause: errno === null ? "file_system_error" : writeCauseOf(errno),
            planId,
            ...(errno === null ? {} : { detail: errno }),
          } as const;
          await this.errorReporter?.report(node === null ? report : { ...report, ...node });
        }
        throw error;
      }
    });
  }
}
