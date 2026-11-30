import type { ReactNode } from "react";
import type { AgentFindingDto } from "../../shared/sse-events";
import { messages } from "../text/messages";
import { Icon, type IconName } from "./Icon";

// Banner (TechSpec 2.16, Design v0.4.4, DL-04): the variant sets colors, role and symbol; callers never choose the
// symbol. The symbol takes the text color of the banner. Error and warning banners are alerts, info and success status.

export type BannerVariant = "info" | "warn" | "error" | "success";

export const BANNER_ICON: Record<BannerVariant, IconName | null> = {
  error: "error",
  warn: "warning",
  info: "info",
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

/**
 * MSG-001 after the start in UI-001 and UI-003 (TechSpec 2.3, 2.16): an error banner for the negative finding of
 * `connected` ("not found", "too old"); `checking` and `ok` show nothing.
 */
export function AgentFindingBanner({ status }: { status: AgentFindingDto["status"] | null }) {
  const text = status === null ? undefined : AGENT_FINDING_TEXT[status];
  return text === undefined ? null : <Banner variant="error">{text}</Banner>;
}
