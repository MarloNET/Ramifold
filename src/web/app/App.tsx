import { useEffect, useMemo, useState } from "react";
import { RouterProvider } from "react-aria-components";
import { consentSchema, exportPlanResponseSchema, instanceInfoSchema } from "../../shared/api-schemas";
import { ApiClient, saveFailureCauseOf } from "../api/api-client";
import { connectEventStream } from "../api/event-stream-client";
import { AppHeader } from "../components/AppHeader";
import { DataNoticeDialog, type DataNoticeMode } from "../components/DataNoticeDialog";
import { ServerDownBanner } from "../components/ServerDownBanner";
import { ToastRegion } from "../components/ToastRegion";
import { ProjectListScreen } from "../screens/project-list/ProjectListScreen";
import { WorkspaceScreen } from "../screens/workspace/WorkspaceScreen";
import { inputStore } from "../state/input-store";
import { planViewStore, usePlanViewState } from "../state/plan-view-store";
import { useServerDown, useWindowState, windowStore } from "../state/window-store";
import { registerOwnSummaryEnd } from "./own-summary-end";
import { navigate, useRoute } from "./router";

// Frame of the window: waits for `connected`, then loads data; router (TechSpec 4.3, 2.2).
// After `connected` it loads GET /api/consent; "Data notice" in the header of both screens opens UI-009 in mode "view"
// when the notice is confirmed, else in mode "confirm" without a remembered action (TechSpec 2.11).
// "Export" in the header of UI-003 writes PLAN.md (TechSpec 2.13); after `200` MSG-010 shows in the workspace
// (`windowStore.exported`); `409 plan_read_only` leads to MSG-005 through ApiClient; `500 save_failed` (or an unexpected
// error) shows MSG-002 with its cause in the workspace (`windowStore.saveFailure` without a node, UI-003.error); the
// old PLAN.md stays (TechSpec 2.13). The server-down banner follows with
// its task.

export function App() {
  const api = useMemo(() => new ApiClient(windowStore), []);
  const route = useRoute();
  const connected = useWindowState((s) => s.connection === "connected");
  const serverDown = useServerDown();
  const simulated = useWindowState((s) => s.connected?.simulated ?? false);
  const instance = useWindowState((s) => s.instance);
  const planTitle = usePlanViewState((s) => (route.name === "plan" && s.planId === route.planId ? (s.view?.title ?? null) : null));
  const readOnly = useWindowState((s) => route.name === "plan" && s.readOnlyPlans.has(route.planId));
  const folderName = instance?.projectFolder.name ?? null;
  const consentConfirmed = useWindowState((s) => s.consentConfirmed);
  const [dataNotice, setDataNotice] = useState<DataNoticeMode | null>(null);

  useEffect(() => registerOwnSummaryEnd({ api, windowStore, planViewStore, inputStore }), [api]);
  useEffect(() => connectEventStream(windowStore), []);

  useEffect(() => {
    if (!connected) return;
    api.get("/api/instance", instanceInfoSchema).then(
      (info) => windowStore.setInstance(info),
      () => undefined,
    );
    api.get("/api/consent", consentSchema).then(
      (consent) => windowStore.setConsentConfirmed(consent.confirmed),
      () => undefined,
    );
  }, [api, connected]);

  return (
    <RouterProvider navigate={navigate}>
      {serverDown && <ServerDownBanner window />}
      <AppHeader
        instance={instance}
        simulated={simulated}
        connected={connected}
        workspace={route.name === "plan" ? { planTitle, readOnly, onExport: () => exportPlan(api, route.planId) } : undefined}
        onDataNotice={() => setDataNotice(consentConfirmed === true ? "view" : "confirm")}
      />
      {route.name === "projects" && <ProjectListScreen api={api} connected={connected} folderName={folderName} />}
      {route.name === "plan" && (
        // One screen per plan: opening another plan starts with the initial state (plan column open).
        <WorkspaceScreen key={route.planId} api={api} connected={connected} planId={route.planId} folderName={folderName} />
      )}
      {dataNotice !== null && (
        <DataNoticeDialog
          api={api}
          mode={dataNotice}
          onClose={() => setDataNotice(null)}
          onConfirmed={() => {
            windowStore.setConsentConfirmed(true);
            setDataNotice(null);
          }}
        />
      )}
      <ToastRegion />
    </RouterProvider>
  );
}

/** POST /api/plans/:planId/export: MSG-010 after `200`, MSG-002 after a failed write, MSG-005 through ApiClient. */
function exportPlan(api: ApiClient, planId: string): void {
  windowStore.setSaveFailure(null);
  api.post(`/api/plans/${planId}/export`, exportPlanResponseSchema, {}).then(
    (answer) => windowStore.planExported(planId, answer.relativePath),
    (error: unknown) => {
      // A failed export replaces the shown MSG-010 like a new export does.
      windowStore.dismissExported();
      const cause = saveFailureCauseOf(error);
      if (cause !== null) windowStore.setSaveFailure({ planId, nodeId: null, cause });
    },
  );
}
