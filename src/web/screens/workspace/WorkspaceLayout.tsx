import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Button, Dialog, Modal, ModalOverlay } from "react-aria-components";
import type { TreeNodeDto } from "../../../shared/api-schemas";
import { Icon } from "../../components/Icon";
import { IconButton } from "../../components/IconButton";
import { ServerDownBanner } from "../../components/ServerDownBanner";
import { STATUS_BADGE_ICON } from "../../components/StatusBadge";
import { layoutSettingsStore } from "../../state/layout-settings-store";
import { useLayoutTier } from "../../state/layout-tier";
import { useServerDown } from "../../state/window-store";
import { messages } from "../../text/messages";
import { ResultSplitter } from "./ResultSplitter";
import { STATUS_WORD } from "./tree-row-text";

// Frame of UI-003 below the header and the banner strip (TechSpec 2.19 "Aufbau", "Layout-Stufen", "Eingeklappt",
// "Höhe"), per layout tier (useLayoutTier):
// - `wide` (from 1280 px): tree area 260 px (collapsed 52 px), chat column (the rest) and result area 400 px (collapsed
//   44 px) side by side, after the layout settings read from the browser when the page loaded (layoutSettingsStore,
//   TechSpec 2.19 "Layout-Einstellungen"; defaults 400 px, both expanded); the splitter (ResultSplitter) changes the
//   width, collapsing and expanding are remembered there too (setPlanCollapsed, setResultCollapsed). The state of
//   `wide` here and the store change together, so the remembered values apply again whenever the window is `wide`.
// - `medium` (1024 to below 1280 px): tree area collapsed to 52 px, "Expand plan" shows it with 260 px; result area
//   fixed 320 px (CSS) with "Collapse/Expand result"; no splitter.
// - `narrow` (below 1024 px): one column; above the node header the bar "Show plan"/"Hide plan" with the counter next to
//   it, initially closed (B-1); the result is a drawer from the right (React Aria `Modal`/`Dialog`), opened with "Result"
//   in the node header (`onOpenResult`), closed with the "x" or Esc, the focus goes back to "Result".
// The state of the tiers is state of this window per tier, kept across node changes and zoom changes for the lifetime of
// the layout (AL-20). From 1024 px the frame has the height of the window and every column scrolls on its own; below,
// the page scrolls (CSS in base.css, no measuring by script). It needs no server and stays usable while Ramifold is
// stopped (UI-003 server-down); the drawer then shows MSG-013 like every open dialog (TechSpec 2.19, N-36).
// The head of the tree area holds the counter "x of n fixed" (TechSpec 2.18 "Ort"); while collapsed only in name and
// tooltip of "Expand plan"; below 1024 px visible next to "Show plan"/"Hide plan" and in its name, where the head is
// hidden (A-UX-32); no counter while the tree loads. `ResultSection` stays mounted (hidden while collapsed or while the
// drawer is closed), so that MSG-011 it puts into the banner strip stays (§8.7 K-01): it is rendered at one place of the
// React tree into one element (`resultHome`), which moves between the result area and the drawer, so that opening and
// closing the drawer keeps its state (checked lock, MSG-002; CR-413-01).

type Folding = { planCollapsed: boolean; resultCollapsed: boolean };

export function WorkspaceLayout(props: {
  /** The content of the tree area; `compact` while it is collapsed. */
  tree: (compact: boolean) => ReactNode;
  /** The chat column: node header, chat history and input; `onOpenResult` for "Result" in the node header below 1024 px. */
  chat: (onOpenResult: (() => void) | undefined) => ReactNode;
  /** The result area, with "Collapse result" when `onCollapse` is given; null while no node is shown. */
  result: ((onCollapse: (() => void) | undefined) => ReactNode) | null;
  /** Status of the shown result for the collapsed result area; null while no node is shown. */
  resultStatus: TreeNodeDto["resultStatus"] | null;
  /** The counter "x of n fixed" (TechSpec 2.18); null while the tree loads. */
  progress: string | null;
}) {
  const { tree, chat, result, resultStatus, progress } = props;
  const tier = useLayoutTier();
  const serverDown = useServerDown();
  const narrow = tier === "narrow";
  const withProgress = (label: string) => (progress === null ? label : `${label}, ${progress}`);
  const [folding, setFolding] = useState<Record<"wide" | "medium", Folding>>({
    wide: { planCollapsed: layoutSettingsStore.get().planCollapsed, resultCollapsed: layoutSettingsStore.get().resultCollapsed },
    medium: { planCollapsed: true, resultCollapsed: false },
  });
  const [resultWidth, setResultWidth] = useState(() => layoutSettingsStore.get().resultWidth);
  const [planOpen, setPlanOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { planCollapsed, resultCollapsed } = narrow ? { planCollapsed: false, resultCollapsed: false } : folding[tier];
  const fold = (change: Partial<Folding>) => {
    if (narrow) return;
    setFolding((current) => ({ ...current, [tier]: { ...current[tier], ...change } }));
    // Remembered only in `wide` (TechSpec 2.19, AL-20); in `medium` only state of this window.
    if (tier !== "wide") return;
    if (change.planCollapsed !== undefined) layoutSettingsStore.setPlanCollapsed(change.planCollapsed);
    if (change.resultCollapsed !== undefined) layoutSettingsStore.setResultCollapsed(change.resultCollapsed);
  };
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
    fold({ resultCollapsed: collapsed });
  };
  const resultContent = result?.(narrow ? undefined : () => toggleResult(true)) ?? null;
  const inDrawer = narrow && drawerOpen && resultContent !== null;
  const [resultHome] = useState(() => {
    const home = document.createElement("div");
    home.style.display = "contents";
    return home;
  });
  const placeResult = useCallback(
    (slot: HTMLElement | null) => {
      slot?.appendChild(resultHome);
    },
    [resultHome],
  );
  // Outside the drawer in the React tree, keys in the result do not reach the Esc handling of the Modal.
  useEffect(() => {
    if (!inDrawer) return;
    const closeOnEscape = (event: KeyboardEvent) => event.key === "Escape" && setDrawerOpen(false);
    resultHome.addEventListener("keydown", closeOnEscape);
    return () => resultHome.removeEventListener("keydown", closeOnEscape);
  }, [inDrawer, resultHome]);
  // React Aria hides the rest of the page but does not set `aria-modal` (as ModalDialog).
  const setAriaModal = useCallback((element: HTMLElement | null) => element?.setAttribute("aria-modal", "true"), []);
  const planLabel = messages[planOpen ? "UI-003.hidePlan" : "UI-003.showPlan"];

  return (
    <div
      ref={frameRef}
      className="workspace"
      style={{ "--result-width-setting": `${resultWidth}px` } as CSSProperties}
      data-plan-open={planOpen}
      data-plan-collapsed={planCollapsed}
      data-result-collapsed={resultCollapsed}
    >
      <aside className="workspace__plan" aria-label={messages["UI-003.plan"]}>
        {/* The h1 while the tree loads; outside `plan-column`, which is hidden below 1024 px while the plan is closed. */}
        {progress === null && <h1 className="visually-hidden">{messages["UI-003.plan"]}</h1>}
        <div className="workspace__plan-bar">
          <Button
            className="button workspace__plan-toggle"
            aria-expanded={planOpen}
            aria-controls="plan-column"
            aria-label={withProgress(planLabel)}
            onPress={() => setPlanOpen((open) => !open)}
          >
            <Icon name={planOpen ? "collapse" : "expand"} />
            {planLabel}
          </Button>
          {/* Next to the bar as in the mockup; the name of the button already says it. */}
          {progress !== null && <span className="workspace__plan-count" aria-hidden="true">{progress}</span>}
        </div>
        <div className="workspace__plan-head">
          {progress !== null && !planCollapsed && <span className="workspace__plan-count">{progress}</span>}
          <span className="workspace__plan-head-spacer" />
          <IconButton
            icon={planCollapsed ? "column-right" : "column-left"}
            label={planCollapsed ? withProgress(messages["UI-003.expandPlan"]) : messages["UI-003.collapsePlan"]}
            ariaExpanded={!planCollapsed}
            onPress={() => fold({ planCollapsed: !planCollapsed })}
          />
        </div>
        <div id="plan-column" className="workspace__tree">
          {tree(planCollapsed)}
        </div>
      </aside>
      <main className="workspace__main">
        <div className="workspace__chat">{chat(narrow && resultContent !== null ? () => setDrawerOpen(true) : undefined)}</div>
        {tier === "wide" && !resultCollapsed && <ResultSplitter width={resultWidth} onResize={setResultWidth} />}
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
          {/* Hidden while collapsed; the result stays mounted (resultHome). */}
          <div hidden={resultCollapsed} ref={inDrawer ? undefined : placeResult} />
        </div>
      </main>
      {createPortal(resultContent, resultHome)}
      {inDrawer && (
        <ModalOverlay className="modal-overlay modal-overlay--panel" isOpen onOpenChange={(open) => !open && setDrawerOpen(false)}>
          <Modal className="modal modal--panel workspace__drawer">
            {/* Named by the heading "Result" of ResultSection. */}
            <Dialog className="modal-dialog workspace__drawer-dialog" aria-labelledby="result-heading" ref={setAriaModal}>
              {/* The drawer is a dialog: MSG-013 first, above the content of the column, as in ModalDialog (TechSpec 2.19, N-36). */}
              {serverDown && <ServerDownBanner />}
              <div ref={placeResult} style={{ display: "contents" }} />
              <IconButton
                icon="close"
                label={messages["ModalDialog.close"]}
                onPress={() => setDrawerOpen(false)}
                className="modal-dialog__close"
              />
            </Dialog>
          </Modal>
        </ModalOverlay>
      )}
    </div>
  );
}
