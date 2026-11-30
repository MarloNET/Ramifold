import type { PlanStamp } from "./plan-stamp";

// Jobs per plan one after another (TechSpec 2.0, 2.12, FIND-024): write jobs (compare stamp, write, refresh stamp)
// and check jobs when opening run in the order they were enqueued; a job ends only after its stamp is refreshed.
// Jobs of different plans do not wait for each other.

export class WriteQueue {
  private readonly tails = new Map<string, Promise<void>>();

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
   * Write job (TechSpec 2.12): the job announces each path it is about to touch (relative to the plan folder) with
   * `touch`; afterwards the stamp is refreshed for all of them, also if the job fails midway, so that own writes never
   * count as a change from outside. The stamp comparison before writing follows with task #139.
   */
  write<T>(planId: string, stamp: Pick<PlanStamp, "refresh">, job: (touch: (relPath: string) => void) => Promise<T>): Promise<T> {
    return this.run(planId, async () => {
      const touched: string[] = [];
      try {
        return await job((relPath) => touched.push(relPath));
      } finally {
        await stamp.refresh(touched);
      }
    });
  }
}
