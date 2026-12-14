import { useEffect } from "react";
import { useServerDown } from "../state/window-store";
import { messages } from "../text/messages";

const MAX_PLAN_TITLE_CODE_POINTS = 40;

/**
 * Sets the page title (CC-13, A-UX-16); null keeps the current one. In the state server-down the title starts with
 * "Stopped – " (TechSpec 2.2).
 */
export function usePageTitle(title: string | null): void {
  const serverDown = useServerDown();
  useEffect(() => {
    const next = title ?? document.title;
    document.title = serverDown ? stoppedTitle(next) : next;
  }, [title, serverDown]);
}

/** The page title in the state server-down: "Stopped – <title>", prefixed once. */
export function stoppedTitle(title: string): string {
  const stopped = messages["pageTitle.stopped"]("");
  return title.startsWith(stopped) ? title : messages["pageTitle.stopped"](title);
}

/** Plan title in the page title of UI-003: over 40 code points shortened to 39 and "…" (TechSpec 2.2). */
export function shortenPlanTitle(title: string): string {
  const codePoints = [...title];
  return codePoints.length > MAX_PLAN_TITLE_CODE_POINTS ? `${codePoints.slice(0, MAX_PLAN_TITLE_CODE_POINTS - 1).join("")}…` : title;
}
