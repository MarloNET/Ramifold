import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "react-aria-components";
import type { TreeNodeDto } from "../../../shared/api-schemas";
import { Icon } from "../../components/Icon";
import { IconButton } from "../../components/IconButton";
import { STATUS_BADGE_ICON } from "../../components/StatusBadge";
import { messages } from "../../text/messages";
import { STATUS_WORD } from "./tree-row-text";

// Frame of UI-003 below the header and the banner strip (TechSpec 2.19 "Aufbau", "Layout-Stufen" row `wide`,
// "Eingeklappt", "Höhe"): tree area (260 px, collapsed 52 px), chat column (the rest) and result area (400 px,
// collapsed 44 px) side by side; from 1024 px the frame has the height of the window below header and banner strip and
// every column scrolls on its own (CSS in base.css, no measuring by script). The head of the tree area holds the
// counter "x of n fixed" (TechSpec 2.18 "Ort") and "Collapse plan"/"Expand plan"; the collapsed tree shows `PlanTree`
// `compact`. The collapsed result area shows the status symbol and "Expand result"; "Collapse result" is in the head of `ResultSection`, which
// stays mounted but hidden while collapsed, so that MSG-011 it puts into the banner strip stays (§8.7 K-01).
// Collapsing is state of this window for the lifetime of the layout (kept across node changes; remembering it in the
// browser follows with task #369); it needs no server and stays usable while Ramifold is stopped (UI-003 server-down).
// Below 1024 px the tree area is an expandable area ("Show plan"/"Hide plan", initially open, window-local; only CSS and
// `data-plan-open`); the tiers `medium` and `narrow` of Design 0.5 follow with task #371. The counter is visible in the
// head of the tree area, only in name and tooltip of "Expand plan" while collapsed, and below 1024 px visible in
// "Show plan"/"Hide plan" and its name, where the head is hidden (A-UX-32); no counter while the tree loads.

export function WorkspaceLayout(props: {
  /** The content of the tree area; `compact` while it is collapsed. */
  tree: (compact: boolean) => ReactNode;
  /** The chat column: node header, chat history and input. */
  chat: ReactNode;
  /** The result area with "Collapse result"; null while no node is shown. */
  result: ((onCollapse: () => void) => ReactNode) | null;
  /** Status of the shown result for the collapsed result area; null while no node is shown. */
  resultStatus: TreeNodeDto["resultStatus"] | null;
  /** The counter "x of n fixed" (TechSpec 2.18); null while the tree loads. */
  progress: string | null;
}) {
  const { tree, chat, result, resultStatus, progress } = props;
  const withProgress = (label: string) => (progress === null ? label : `${label}, ${progress}`);
  const [planColumnOpen, setPlanColumnOpen] = useState(true);
  const [planCollapsed, setPlanCollapsed] = useState(false);
  const [resultCollapsed, setResultCollapsed] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  // The pressed button goes with the change; the focus moves to its counterpart ("Expand result" / "Collapse result").
  const resultToggled = useRef(false);
  useEffect(() => {
    if (!resultToggled.current) return;
    resultToggled.current = false;
    frameRef.current?.querySelector<HTMLElement>('.workspace__result button[aria-expanded]')?.focus();
  }, [resultCollapsed]);
  const toggleResult = (collapsed: boolean) => {
    resultToggled.current = true;
    setResultCollapsed(collapsed);
  };

  return (
    <div
      ref={frameRef}
      className="workspace"
      data-plan-open={planColumnOpen}
      data-plan-collapsed={planCollapsed}
      data-result-collapsed={resultCollapsed}
    >
      <aside className="workspace__plan" aria-label={messages["UI-003.plan"]}>
        <Button
          className="button workspace__plan-toggle"
          aria-expanded={planColumnOpen}
          aria-controls="plan-column"
          aria-label={withProgress(messages[planColumnOpen ? "UI-003.hidePlan" : "UI-003.showPlan"])}
          onPress={() => setPlanColumnOpen((open) => !open)}
        >
          <Icon name={planColumnOpen ? "collapse" : "expand"} />
          {planColumnOpen ? messages["UI-003.hidePlan"] : messages["UI-003.showPlan"]}
          {/* The space keeps the visible text inside the name "Show plan, 3 of 12 fixed" (label in name). */}
          {progress !== null && <> <span className="workspace__plan-count">{progress}</span></>}
        </Button>
        <div className="workspace__plan-head">
          {progress !== null && !planCollapsed && <span className="workspace__plan-count">{progress}</span>}
          <span className="workspace__plan-head-spacer" />
          <IconButton
            icon={planCollapsed ? "column-right" : "column-left"}
            label={planCollapsed ? withProgress(messages["UI-003.expandPlan"]) : messages["UI-003.collapsePlan"]}
            ariaExpanded={!planCollapsed}
            onPress={() => setPlanCollapsed((collapsed) => !collapsed)}
          />
        </div>
        <div id="plan-column" className="workspace__tree">
          {tree(planCollapsed)}
        </div>
      </aside>
      <main className="workspace__main">
        <div className="workspace__chat">{chat}</div>
        <div className="workspace__result">
          {resultCollapsed && (
            <div className="workspace__result-strip">
              <IconButton
                icon="column-left"
                label={messages["UI-003.expandResult"]}
                ariaExpanded={false}
                onPress={() => toggleResult(false)}
              />
              {resultStatus !== null && (
                <span className="workspace__result-status" data-status={resultStatus}>
                  <Icon name={STATUS_BADGE_ICON[resultStatus]} size="compact" />
                  <span className="visually-hidden">{STATUS_WORD[resultStatus]}</span>
                </span>
              )}
            </div>
          )}
          {/* Stays mounted while collapsed: its messages for the whole node (MSG-011) stay in the banner strip (K-01). */}
          <div hidden={resultCollapsed}>{result?.(() => toggleResult(true))}</div>
        </div>
      </main>
    </div>
  );
}
