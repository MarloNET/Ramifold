import { useId, useRef, useState } from "react";
import { Button } from "react-aria-components";
import {
  deleteNodeResponseSchema,
  type DeleteNodeResponseDto,
  type DeletionImpactDto,
} from "../../../shared/api-schemas";
import { ApiError, saveFailureCauseOf, type ApiClient, type SaveFailureCause } from "../../api/api-client";
import { Banner, ReadOnlyBanner, SaveFailedBanner, type ReadOnlyNotice } from "../../components/Banner";
import { Icon } from "../../components/Icon";
import { ModalDialog } from "../../components/ModalDialog";
import { messages } from "../../text/messages";

// UI-007 delete dialog (docs/ux/screens/UI-007-delete-node/screen.md, TechSpec 2.4, 2.16): warning dialog
// (`role="alertdialog"`, head symbol `warning` in `error`) with title "Delete <number> <title>?", the text and the
// numbers of the subtree from `deletion-impact` as a list (rows with 0 stay, singular and plural). The initial focus is
// on "Cancel"; Cancel and ESC close without deleting, and React Aria returns the focus to "Delete" in the node header.
// "Delete permanently" sends DELETE; while it runs, the button shows "Deleting…", both buttons are disabled and ESC is
// ignored. On success the caller closes the dialog. A failed delete shows MSG-002 with its cause in the dialog
// (UI-007.error, TechSpec 2.0), `404 node_not_found` shows MSG-004; the dialog stays open with its head unchanged, and
// "Delete permanently" again is the retry. While the plan is read-only (TechSpec 2.12; also after its own `409
// plan_read_only`) the dialog stays open with MSG-005 in its banner, "Delete permanently" is `aria-disabled` and does
// nothing, and Cancel and ESC stay active. Server-down follows with its task.

export type DeleteNodeTarget = { id: string; number: string | null; title: string };

/** The banner of UI-007.error: MSG-004 for a node that no longer exists, otherwise MSG-002 with its cause. */
type DeleteFailure = { kind: "node-not-found" } | { kind: "save-failed"; cause: SaveFailureCause };

export function DeleteNodeDialog(props: {
  api: ApiClient;
  planId: string;
  node: DeleteNodeTarget;
  impact: DeletionImpactDto;
  onClose: () => void;
  onDeleted: (deleted: DeleteNodeResponseDto) => void;
  /** MSG-005 while the plan is read-only, null otherwise. */
  readOnly?: ReadOnlyNotice | null;
}) {
  const { api, planId, node, impact, onClose, onDeleted, readOnly = null } = props;
  const [deleting, setDeleting] = useState(false);
  const [failure, setFailure] = useState<DeleteFailure | null>(null);
  // Guards against a second request before the state update renders (double click).
  const deletingRef = useRef(false);
  const descriptionId = useId();

  const close = () => !deletingRef.current && onClose();

  const confirm = async () => {
    if (deletingRef.current || readOnly !== null) return;
    deletingRef.current = true;
    setDeleting(true);
    setFailure(null);
    try {
      onDeleted(await api.request("DELETE", `/api/plans/${planId}/nodes/${node.id}`, deleteNodeResponseSchema, {}));
    } catch (error) {
      deletingRef.current = false;
      setDeleting(false);
      setFailure(deleteFailureOf(error));
    }
  };

  return (
    <ModalDialog
      title={messages["UI-007.title"](node.number, node.title)}
      headIcon={{ icon: "warning", tone: "error" }}
      describedBy={descriptionId}
      onClose={close}
      banner={
        readOnly !== null ? (
          <ReadOnlyBanner {...readOnly} />
        ) : failure === null ? undefined : failure.kind === "node-not-found" ? (
          <Banner variant="error">{messages["MSG-004"]}</Banner>
        ) : (
          <SaveFailedBanner cause={failure.cause} />
        )
      }
      footer={
        <>
          <Button className="button" autoFocus aria-disabled={deleting || undefined} onPress={close}>
            {messages["UI-007.cancel"]}
          </Button>
          {/* A plain button like in UI-006: React Aria's `isPending` does not set `aria-busy`. */}
          <button
            type="button"
            className="button button--danger"
            aria-disabled={deleting || readOnly !== null || undefined}
            aria-busy={deleting || undefined}
            data-pending={deleting || undefined}
            onClick={() => void confirm()}
          >
            {!deleting && <Icon name="delete" />}
            {deleting ? messages["UI-007.deleting"] : messages["UI-007.deletePermanently"]}
          </button>
        </>
      }
    >
      <div id={descriptionId}>
        <p>{messages["UI-007.text"]}</p>
        <ul className="delete-impact">
          <li>{messages["UI-007.nodeCount"](impact.nodeCount)}</li>
          <li>{messages["UI-007.chatCount"](impact.chatCount)}</li>
          <li>{messages["UI-007.fixedPlanCount"](impact.fixedPlanCount)}</li>
        </ul>
      </div>
    </ModalDialog>
  );
}

/** The banner of UI-007.error; null for an answer without MSG-004 or MSG-002 (for example a network error or MSG-005). */
function deleteFailureOf(error: unknown): DeleteFailure | null {
  if (error instanceof ApiError && error.body?.error.code === "node_not_found") return { kind: "node-not-found" };
  const cause = saveFailureCauseOf(error);
  return cause === null ? null : { kind: "save-failed", cause };
}
