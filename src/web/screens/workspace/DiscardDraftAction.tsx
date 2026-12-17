import { useId, useRef, useState } from "react";
import { Button } from "react-aria-components";
import { releaseResultLockResponseSchema, type NodeDetailDto } from "../../../shared/api-schemas";
import { ApiError, isNodeNotFound, saveFailureCauseOf, type ApiClient, type SaveFailureCause } from "../../api/api-client";
import { ReadOnlyBanner, type ReadOnlyNotice } from "../../components/Banner";
import { Icon } from "../../components/Icon";
import { ModalDialog } from "../../components/ModalDialog";
import { inputStore, needsDiscardConfirmation, resultEditKey } from "../../state/input-store";
import { useServerDown, useWindowState } from "../../state/window-store";
import { messages } from "../../text/messages";
import { resultEditOf } from "./SummarizeAction";

// "Discard draft" (TechSpec v0.31 2.5 "Verwerfen", 4.3; Design UI-003, UI-004; REQ-073 rule 4, REQ-071 rule 4) in the
// foot of UI-004 and in the hint "Draft in this window" of UI-003. Activating it reads the edit of this window from the
// `inputStore` and asks "Discard the draft?" (alert dialog in the pattern of UI-007, text of the mockup with number and
// title of the node, "Keep editing" with the initial focus, "Discard draft") exactly when `needsDiscardConfirmation(edit, saved)` holds; otherwise it discards at once.
// Discarding sends `DELETE …/result-lock {discardAiDraftId}` with the id of the AI draft the edit started from (else
// null); on `200` the view is told (it closes UI-004) and the entry leaves the `inputStore`, so "Draft" goes. Saved
// result and versions stay. On an error the entry stays and the view shows `discardFailureOf(error)`: MSG-017 for
// `409 ai_draft_gone`, MSG-004 for a deleted node, MSG-002 for `500`; `409 plan_read_only` shows MSG-005 through the
// window state (ApiClient), a network error MSG-013. The button stays focusable with `aria-disabled` while a summary of
// the node runs, while the plan is read-only, at server-down and for a reason of the view.

/** What the view shows after a failed discard; null when the window state shows it (MSG-005, MSG-013). */
export type DiscardFailure = { kind: "draft-gone" } | { kind: "node-gone" } | { kind: "save-failed"; cause: SaveFailureCause };

export function discardFailureOf(error: unknown): DiscardFailure | null {
  if (error instanceof ApiError && error.body?.error.code === "ai_draft_gone") return { kind: "draft-gone" };
  if (isNodeNotFound(error)) return { kind: "node-gone" };
  const cause = saveFailureCauseOf(error);
  return cause === null ? null : { kind: "save-failed", cause };
}

export function DiscardDraftAction(props: {
  api: ApiClient;
  planId: string;
  /** The node; number and title name it in the text of the question. */
  node: { id: string; number: string | null; title: string };
  /** The saved result of the node, the reference of `needsDiscardConfirmation`. */
  saved: NodeDetailDto["result"];
  /** MSG-005 while the plan is read-only, null otherwise. */
  readOnly: ReadOnlyNotice | null;
  /** Disabled for a reason of the view (UI-004: saving, AI draft discarded in another window). */
  disabled?: boolean;
  /** After `200`: the edit is discarded in the instance. */
  onDiscarded: () => void;
  /** Before the attempt with null, after a failed one with its message. */
  onFailed: (failure: DiscardFailure | null) => void;
  /** True while `DELETE …/result-lock` runs (UI-004: field read-only, Close, x and Esc do nothing; bug #437). */
  onPending?: (pending: boolean) => void;
}) {
  const { api, planId, node, saved, readOnly, disabled = false, onDiscarded, onFailed, onPending } = props;
  const nodeId = node.id;
  const descriptionId = useId();
  const serverDown = useServerDown();
  const summaryRunning = useWindowState(
    (s) => s.aiRequest?.kind === "summarize" && s.aiRequest.planId === planId && s.aiRequest.nodeId === nodeId,
  );
  const [confirm, setConfirm] = useState(false);
  // Guards against a second request before the answer to the first (double click).
  const requestingRef = useRef(false);
  const locked = summaryRunning || readOnly !== null || serverDown || disabled;

  const discard = async () => {
    // `aria-disabled` does not stop `onPress`: while locked, the open question stays (UI-003 "Dialoge im Zustand read-only").
    if (locked) return;
    setConfirm(false);
    const edit = resultEditOf(planId, nodeId);
    if (edit === null || requestingRef.current) return;
    requestingRef.current = true;
    onFailed(null);
    onPending?.(true);
    try {
      await api.delete(`/api/plans/${planId}/nodes/${nodeId}/result-lock`, releaseResultLockResponseSchema, {
        discardAiDraftId: edit.basis === "ai_draft" ? edit.aiDraftId : null,
      });
    } catch (error) {
      onFailed(discardFailureOf(error));
      return;
    } finally {
      requestingRef.current = false;
      onPending?.(false);
    }
    onDiscarded();
    inputStore.set(resultEditKey(planId, nodeId), "");
  };

  const activate = () => {
    const edit = resultEditOf(planId, nodeId);
    if (locked || edit === null) return;
    if (needsDiscardConfirmation(edit, saved)) setConfirm(true);
    else void discard();
  };

  return (
    <>
      <button type="button" className="button button--danger-text" aria-disabled={locked || undefined} onClick={activate}>
        <Icon name="discard" />
        {messages["UI-004.discardDraft"]}
      </button>
      {confirm && (
        <ModalDialog
          title={messages["UI-004.discardTitle"]}
          size="s"
          headIcon={{ icon: "warning", tone: "error" }}
          describedBy={descriptionId}
          onClose={() => setConfirm(false)}
          banner={readOnly === null ? undefined : <ReadOnlyBanner {...readOnly} />}
          footer={
            <>
              <Button className="button" onPress={() => setConfirm(false)} autoFocus>
                {messages["UI-004.keepEditing"]}
              </Button>
              <Button className="button button--danger" aria-disabled={locked || undefined} onPress={() => void discard()}>
                {messages["UI-004.discardDraft"]}
              </Button>
            </>
          }
        >
          <p id={descriptionId}>{messages["UI-004.discardText"](node.number, node.title)}</p>
        </ModalDialog>
      )}
    </>
  );
}
