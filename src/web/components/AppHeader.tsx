import { Button, Link, Tooltip, TooltipTrigger } from "react-aria-components";
import type { InstanceInfoDto } from "../../shared/api-schemas";
import { useServerDown } from "../state/window-store";
import { messages } from "../text/messages";
import { Icon } from "./Icon";
import { TOOLTIP_DELAY_MS } from "./IconButton";

// Header of both screens: brand, mark "Simulated AI", link "Data notice"; in UI-001 the project folder, in UI-003 the
// breadcrumbs "Projects" › plan title (TechSpec 2.16, AL-04) and, while the plan is read-only, the mark "Read-only"
// with symbol `locked` (TechSpec 2.12, 2.16). "Data notice" opens UI-009 (TechSpec 2.11). In UI-003 "Export" (symbol
// `export` with text, tooltip) writes PLAN.md (TechSpec 2.13); it is `aria-disabled`, stays focusable and does nothing
// while the plan is read-only or Ramifold no longer runs (UI-003 read-only, server-down). In the state server-down
// "Projects" is `aria-disabled` too: the project list needs Ramifold (TechSpec 2.2).

export function AppHeader(props: {
  instance: InstanceInfoDto | null;
  simulated: boolean;
  /** Whether the window is connected to Ramifold; false while connecting and after server-down. */
  connected: boolean;
  /** Set in UI-003: the title of the opened plan, null while it loads, whether it is read-only, and "Export". */
  workspace?: { planTitle: string | null; readOnly: boolean; onExport: () => void };
  /** "Data notice": opens UI-009. */
  onDataNotice: () => void;
}) {
  const { instance, simulated, connected, workspace, onDataNotice } = props;
  return (
    <header className="app-header">
      <span className="app-header__brand">{messages["AppHeader.brand"]}</span>
      {workspace !== undefined && <Breadcrumbs planTitle={workspace.planTitle} />}
      {workspace?.readOnly === true && (
        <span className="mark mark--read-only">
          <Icon name="locked" />
          {messages["AppHeader.readOnly"]}
        </span>
      )}
      {workspace === undefined && instance && (
        <ProjectFolder
          displayPath={instance.projectFolder.displayPath}
          absolutePath={instance.projectFolder.absolutePath}
        />
      )}
      <div className="app-header__actions">
        {simulated && (
          <span className="mark" title={messages["AppHeader.simulatedAiTooltip"]}>
            <Icon name="simulated-ai" />
            {messages["AppHeader.simulatedAi"]}
          </span>
        )}
        <Link className="app-header__link" onPress={onDataNotice}>
          {messages["AppHeader.dataNotice"]}
        </Link>
        {workspace !== undefined && <ExportButton disabled={workspace.readOnly || !connected} onExport={workspace.onExport} />}
      </div>
    </header>
  );
}

/** "Export" (UI-003): disabled means `aria-disabled`, focusable with its tooltip, pressing does nothing. */
function ExportButton({ disabled, onExport }: { disabled: boolean; onExport: () => void }) {
  return (
    <TooltipTrigger delay={TOOLTIP_DELAY_MS}>
      <Button className="button" aria-disabled={disabled || undefined} onPress={() => !disabled && onExport()}>
        <Icon name="export" />
        {messages["AppHeader.export"]}
      </Button>
      <Tooltip className="tooltip" placement="bottom">
        {messages["AppHeader.export"]}
      </Tooltip>
    </TooltipTrigger>
  );
}

/** "Projects" (link to UI-001), the decorative separator and the plan title, shortened with "…" (UI-003). */
function Breadcrumbs({ planTitle }: { planTitle: string | null }) {
  const serverDown = useServerDown();
  return (
    <nav className="breadcrumbs" aria-label={messages["AppHeader.breadcrumb"]}>
      <Link className="breadcrumbs__link" href="/" isDisabled={serverDown}>
        {messages["AppHeader.projects"]}
      </Link>
      {planTitle !== null && (
        <>
          <Icon name="breadcrumb-separator" />
          <span className="breadcrumbs__here">{planTitle}</span>
        </>
      )}
    </nav>
  );
}

/**
 * "Project folder: <path>", shortened in the middle with "…" when too long (UI-001 screen.md): the beginning is cut
 * off with an ellipsis, the last path segment (the folder name) stays visible. Full path as tooltip.
 */
function ProjectFolder({ displayPath, absolutePath }: { displayPath: string; absolutePath: string }) {
  const text = messages["AppHeader.projectFolder"](displayPath);
  // Path without "/" (the home folder "~"): the whole path is the tail.
  const split = Math.max(text.lastIndexOf("/"), text.length - displayPath.length);
  return (
    <span className="app-header__folder" title={absolutePath}>
      <span className="app-header__folder-head">{text.slice(0, split)}</span>
      <span className="app-header__folder-tail">{text.slice(split)}</span>
    </span>
  );
}
