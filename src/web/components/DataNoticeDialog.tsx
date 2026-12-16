import { useId, useRef, useState } from "react";
import { Button, Disclosure, DisclosurePanel } from "react-aria-components";
import { confirmConsentResponseSchema, saveFailedDetailsSchema } from "../../shared/api-schemas";
import { ApiError, type ApiClient } from "../api/api-client";
import { useServerDown } from "../state/window-store";
import { messages } from "../text/messages";
import { Banner } from "./Banner";
import { Icon } from "./Icon";
import { ModalDialog } from "./ModalDialog";

// UI-009 data notice (docs/ux/screens/UI-009-data-notice/screen.md, TechSpec 2.11, REQ-030): modal dialog without head
// symbol and without close "x", initial focus on the title. Both modes show the same text: always visible what is sent
// to the AI provider of Claude Code and that Ramifold itself sends nothing anywhere else (AC-REQ-030-05); below it the
// disclosure "What exactly is sent", closed at every opening, with the list and the lines about the session logs in
// ~/.claude/ and the web search.
// Mode "confirm": checkbox "I understand and want to continue" (empty), "Cancel" and "Continue". "Continue" stays
// focusable with `aria-disabled` and `aria-describedby` on the checkbox until it is checked; then it sends
// PUT /api/consent and shows "Saving…" (UI-009.loading; checkbox, Cancel and ESC are locked). On success the caller
// closes the dialog and runs the remembered action, if any. A failure shows MSG-002 in the dialog (UI-009.error) and
// nothing is sent. Cancel and ESC close without confirmation.
// Mode "view" (notice already confirmed): no checkbox and no Cancel, the line "You confirmed this notice for this
// project folder." and "Close".

export type DataNoticeMode = "confirm" | "view";

export function DataNoticeDialog(props: {
  api: ApiClient;
  mode: DataNoticeMode;
  /** Cancel, ESC (mode "confirm") or Close (mode "view"): closes without confirmation. */
  onClose: () => void;
  /** After `200` of PUT /api/consent. */
  onConfirmed: () => void;
}) {
  const { api, mode, onClose, onConfirmed } = props;
  const [understood, setUnderstood] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Guards against a second request before the state update renders (double click).
  const savingRef = useRef(false);
  const checkboxId = useId();
  // server-down (TechSpec 2.2): MSG-013 in the dialog banner (ModalDialog), "Continue" disabled.
  const serverDown = useServerDown();

  const close = () => !savingRef.current && onClose();

  const confirm = async () => {
    if (!understood || savingRef.current || serverDown) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      await api.put("/api/consent", confirmConsentResponseSchema, { confirmed: true });
      onConfirmed();
    } catch (failure) {
      savingRef.current = false;
      setSaving(false);
      setError(errorText(failure));
    }
  };

  return (
    <ModalDialog
      title={messages["UI-009.title"]}
      focusTitle
      onClose={close}
      banner={error === null ? undefined : <Banner variant="error">{error}</Banner>}
      footer={
        mode === "view" ? (
          <Button className="button button--primary" onPress={onClose}>
            {messages["UI-009.close"]}
          </Button>
        ) : (
          <>
            <Button className="button" aria-disabled={saving || undefined} onPress={close}>
              {messages["UI-009.cancel"]}
            </Button>
            {/* A plain button like in UI-006: React Aria's `isPending` does not set `aria-busy`. */}
            <button
              type="button"
              className="button button--primary data-notice__continue"
              aria-disabled={!understood || saving || serverDown || undefined}
              aria-describedby={checkboxId}
              aria-busy={saving || undefined}
              data-pending={saving || undefined}
              onClick={() => void confirm()}
            >
              {saving ? messages["UI-009.saving"] : messages["UI-009.continue"]}
            </button>
          </>
        )
      }
    >
      <p>{messages["UI-009.intro"]}</p>
      <Disclosure className="data-notice__details">
        {({ isExpanded }) => (
          <>
            <Button slot="trigger" className="data-notice__details-toggle">
              <Icon name={isExpanded ? "collapse" : "expand"} />
              {messages["UI-009.details"]}
            </Button>
            <DisclosurePanel className="data-notice__details-panel">
              <ul className="data-notice__list">
                <li>{messages["UI-009.planContent"]}</li>
                <li>{messages["UI-009.context"]}</li>
                <li>{messages["UI-009.files"]}</li>
              </ul>
              <p>{messages["UI-009.sessionLogs"]}</p>
              <p>{messages["UI-009.webSearch"]}</p>
            </DisclosurePanel>
          </>
        )}
      </Disclosure>
      {mode === "view" ? (
        <p className="data-notice__confirmed">{messages["UI-009.confirmed"]}</p>
      ) : (
        <label className="data-notice__check">
          <input
            id={checkboxId}
            type="checkbox"
            checked={understood}
            disabled={saving}
            onChange={(event) => setUnderstood(event.target.checked)}
          />
          {messages["UI-009.understand"]}
        </label>
      )}
    </ModalDialog>
  );
}

/** MSG-002 in UI-009.error; null without an error answer (network error: the window shows server-down). */
function errorText(failure: unknown): string | null {
  if (!(failure instanceof ApiError) || failure.body === null) return null;
  const { code, details } = failure.body.error;
  const cause = code === "save_failed" ? saveFailedDetailsSchema.safeParse(details).data?.cause : undefined;
  return messages["MSG-002"](messages[`MSG-002.${cause ?? "unknown"}`]);
}
