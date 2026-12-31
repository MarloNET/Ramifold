import type { ReactNode } from "react";
import type { CauseCode } from "../../shared/codes";
import type { SaveFailureCause } from "../api/api-client";
import type { AgentFindingDto } from "../../shared/sse-events";
import type { AgentProblem } from "../state/window-store";
import type { AiRequestRejection } from "../state/plan-view-store";
import { messages } from "../text/messages";
import { Icon, type IconName } from "./Icon";

// Banner (TechSpec 2.16, Design v0.4.4, DL-04): the variant sets colors, role and symbol; callers never choose the
// symbol. The symbol takes the text color of the banner. Error and warning banners are alerts, info, running and success
// status. `running` (running indicator of a summary, UI-004.disabled) has the info colors and the symbol `ai-running`;
// `draft` (notice "Draft in this window" of UI-003, TechSpec v0.31 2.16) the info colors and the symbol `draft`.

export type BannerVariant = "info" | "warn" | "error" | "success" | "running" | "draft";

export const BANNER_ICON: Record<BannerVariant, IconName | null> = {
  error: "error",
  warn: "warning",
  info: "info",
  running: "ai-running",
  draft: "draft",
  // circle-check stays "Fixed plan".
  success: null,
};

export function Banner({ variant, children }: { variant: BannerVariant; children: ReactNode }) {
  const icon = BANNER_ICON[variant];
  return (
    <div className="banner" data-variant={variant} role={variant === "error" || variant === "warn" ? "alert" : "status"}>
      {icon !== null && <Icon name={icon} />}
      <div className="banner__text">{children}</div>
    </div>
  );
}

const AGENT_FINDING_TEXT: Partial<Record<AgentFindingDto["status"], string>> = {
  not_found: messages["MSG-001.startNotFound"],
  too_old: messages["MSG-001.tooOld"],
};

const AGENT_PROBLEM_TEXT: Record<AgentProblem, string> = {
  agent_not_found: messages["MSG-001.notInstalled"],
  agent_too_old: messages["MSG-001.tooOld"],
  not_authenticated: messages["MSG-001.notSignedIn"],
};

/**
 * MSG-001 in UI-001 and UI-003 (TechSpec 2.3, 2.7, 2.16): an error banner for the finding of a request of this window
 * (variant on request: "not installed", "too old", "not signed in"), else for the negative finding of `connected` (start
 * variant "not found", "too old"); `checking` and `ok` without a finding of a request show nothing.
 */
export function AgentFindingBanner({ status, problem = null }: { status: AgentFindingDto["status"] | null; problem?: AgentProblem | null }) {
  const text = problem !== null ? AGENT_PROBLEM_TEXT[problem] : status === null ? undefined : AGENT_FINDING_TEXT[status];
  return text === undefined ? null : <Banner variant="error">{text}</Banner>;
}

/**
 * MSG-003 after an AI action while an AI request of the instance runs (TechSpec 2.7 UI-003.disabled, 2.16): warning
 * banner (`role="alert"`, `triangle-alert`) "AI request running in <Nr> <Titel>. Your message|request was not sent."
 * In its place MSG-018 after a message with an outdated reference (#534), MSG-019 after one with a
 * reference to a deleted node (#536).
 */
export function AiRequestRunningBanner(rejection: AiRequestRejection) {
  if (rejection.variant === "references") return <Banner variant="warn">{messages["MSG-018"]}</Banner>;
  if (rejection.variant === "deletedReference") return <Banner variant="warn">{messages["MSG-019"]}</Banner>;
  return <Banner variant="warn">{messages[`MSG-003.${rejection.variant}`](rejection.nodeNumber, rejection.nodeTitle)}</Banner>;
}

/**
 * MSG-007 in the requesting window after a chat answer ended `incomplete` (TechSpec 2.7 UI-003.error): warning banner
 * with the short text of the cause; the message is kept and can be sent again.
 */
export function ChatIncompleteBanner({ cause }: { cause: CauseCode }) {
  return <Banner variant="warn">{messages["MSG-007"](messages[`MSG-015.${cause}`])}</Banner>;
}

/**
 * End of a failed suggestion request in the requesting window (TechSpec 2.9 UI-005.error): no usable list → warning
 * banner MSG-009; another cause → error banner MSG-015 with the short text of the cause (for `not_authenticated` with
 * the step to sign in); after Stop no banner. Never "Send again".
 */
export function SuggestionsFailedBanner({ cause }: { cause: CauseCode }) {
  if (cause === "aborted_by_planner") return null;
  if (cause === "unusable_result") return <Banner variant="warn">{messages["MSG-009"]}</Banner>;
  if (cause === "not_authenticated") return <Banner variant="error">{messages["MSG-015.notAuthenticated"]}</Banner>;
  return <Banner variant="error">{messages["MSG-015"](messages[`MSG-015.${cause}`])}</Banner>;
}

/**
 * End of a failed summary in the requesting window (TechSpec 2.10 UI-003.error / UI-004.error): error banner MSG-016
 * with the short text of the cause, also for an empty or unusable summary (`unusable_result`); for `not_authenticated`
 * with the step to sign in. After Stop no banner. Never "Send again".
 */
export function SummaryFailedBanner({ cause }: { cause: CauseCode }) {
  if (cause === "aborted_by_planner") return null;
  if (cause === "not_authenticated") return <Banner variant="error">{messages["MSG-016.notAuthenticated"]}</Banner>;
  return <Banner variant="error">{messages["MSG-016"](messages[`MSG-015.${cause}`])}</Banner>;
}

/**
 * MSG-011 in UI-003.permission (TechSpec 2.5, REQ-071): info banner while the result is being edited in another
 * window, with "Check again" (`check-again`), which checks the lock anew without reloading; `aria-disabled` while the
 * window is server-down (TechSpec 2.2).
 */
export function ResultLockedBanner({ onCheckAgain, disabled = false }: { onCheckAgain: () => void; disabled?: boolean }) {
  return (
    <Banner variant="info">
      <div className="banner__with-action">
        <span>{messages["MSG-011"]}</span>
        <button type="button" className="button" aria-disabled={disabled || undefined} onClick={() => !disabled && onCheckAgain()}>
          <Icon name="check-again" />
          {messages["UI-003.checkAgain"]}
        </button>
      </div>
    </Banner>
  );
}

/**
 * MSG-002 after a failed write (TechSpec 2.0, 2.16): error banner with the short text of the cause ("Ursachen beim
 * Speichern", KL-01; `unknown` for an unexpected error, KL-04). In the dialogs UI-002, UI-006, UI-007, above the node head
 * of UI-003 and at the top of UI-004; the input stays, and sending again is the retry.
 */
export function SaveFailedBanner({ cause }: { cause: SaveFailureCause }) {
  return <Banner variant="error">{messages["MSG-002"](messages[`MSG-002.${cause}`])}</Banner>;
}

/**
 * MSG-010 after a successful export (TechSpec 2.13, 2.16 AL-03): success banner without a symbol with the path of
 * PLAN.md relative to the project folder and "Dismiss"; it stays until it is dismissed.
 */
export function ExportedBanner({ relativePath, onDismiss }: { relativePath: string; onDismiss: () => void }) {
  return (
    <Banner variant="success">
      <div className="banner__with-action">
        <span>{messages["MSG-010"](relativePath)}</span>
        <button type="button" className="button" onClick={onDismiss}>
          {messages["Banner.dismiss"]}
        </button>
      </div>
    </Banner>
  );
}

/**
 * MSG-017 (TechSpec v0.31 2.5, 2.16, 2.17; K-01): info banner with "Dismiss" after `409 ai_draft_gone`, in the banner
 * strip of UI-003 and in UI-004.
 */
export function DraftGoneBanner({ onDismiss }: { onDismiss: () => void }) {
  return (
    <Banner variant="info">
      <div className="banner__with-action">
        <span>{messages["MSG-017"]}</span>
        <button type="button" className="button" onClick={onDismiss}>
          {messages["Banner.dismiss"]}
        </button>
      </div>
    </Banner>
  );
}

/** MSG-004 for an action on a node deleted in another window (REQ-071). */
export function NodeDeletedBanner() {
  return <Banner variant="error">{messages["MSG-004"]}</Banner>;
}

/** What MSG-005 names: the plan and the node of the rejected action, null when the state was found on opening. */
export type ReadOnlyNotice = { planTitle: string; affected: { number: string | null; title: string } | null };

/**
 * MSG-005 in the state "read-only" (TechSpec 2.12, 2.16): permanent error banner without a close button, above the node
 * head of UI-003, at the top of UI-004 and in the dialogs UI-005, UI-006, UI-007, UI-010; with "Affected: <number>
 * <title>" as its own line when the rejected action was about a node.
 */
export function ReadOnlyBanner({ planTitle, affected }: ReadOnlyNotice) {
  return (
    <Banner variant="error">
      <p className="banner__line">{messages["MSG-005"](planTitle)}</p>
      {affected !== null && <p className="banner__line">{messages["MSG-005.affected"](affected.number, affected.title)}</p>}
    </Banner>
  );
}
