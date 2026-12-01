import type { AreaStore } from "../area/area-store";
import { isoNow, systemClock, type Clock } from "../clock";
import type { ErrorReporter } from "../observability/error-reporter";
import { writeCauseOf } from "../../shared/codes";
import { ConsentRequiredError, SaveFailedError } from "./plan-errors";

/** Version of the data notice text in UI-009; written to `consent.json` (TechSpec 3.2). */
export const NOTICE_VERSION = 1;

/**
 * Confirmation of the data notice per project folder (TechSpec 2.11, REQ-030): stored only in `.ramifold/local/consent.json`
 * (never in Git) and independent of the read-only state of a plan.
 */
export class ConsentService {
  private readonly clock: Clock;

  constructor(
    private readonly deps: {
      areaStore: Pick<AreaStore, "readConsent" | "writeConsent">;
      errorReporter: Pick<ErrorReporter, "report">;
      clock?: Clock;
    },
  ) {
    this.clock = deps.clock ?? systemClock;
  }

  /** True if `consent.json` holds a valid confirmation; a missing or unreadable file counts as not confirmed. */
  async isConfirmed(): Promise<boolean> {
    const consent = await this.deps.areaStore.readConsent();
    return consent !== null && consent.noticeVersion >= NOTICE_VERSION;
  }

  /** Precondition 4 of every AI request (TechSpec 2.6, REQ-030): `409 consent_required` while not confirmed. */
  async assertConfirmed(): Promise<void> {
    if (!(await this.isConfirmed())) throw new ConsentRequiredError();
  }

  /**
   * Stores the confirmation atomically. A failed write (errno code) is reported as `save_failed` (TechSpec 2.14) and
   * thrown as `500 save_failed` with its cause (TechSpec 2.0); any other error is passed on.
   */
  async confirm(): Promise<void> {
    try {
      await this.deps.areaStore.writeConsent({ confirmedAt: isoNow(this.clock), noticeVersion: NOTICE_VERSION });
    } catch (error) {
      const errno = (error as NodeJS.ErrnoException | null)?.code;
      if (typeof errno !== "string" || !errno.startsWith("E")) throw error;
      const cause = writeCauseOf(errno);
      await this.deps.errorReporter.report({ kind: "save_failed", cause, detail: errno });
      throw new SaveFailedError(cause);
    }
  }
}
