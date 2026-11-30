import { useId, useRef, useState } from "react";
import { Button } from "react-aria-components";
import {
  deleteNodeResponseSchema,
  saveFailedDetailsSchema,
  type DeleteNodeResponseDto,
  type DeletionImpactDto,
} from "../../../shared/api-schemas";
import { ApiError, type ApiClient } from "../../api/api-client";
import { Banner } from "../../components/Banner";
import { Icon } from "../../components/Icon";
import { ModalDialog } from "../../components/ModalDialog";
import { messages } from "../../text/messages";

// UI-007 delete dialog (docs/ux/screens/UI-007-delete-node/screen.md, TechSpec 2.4, 2.16): warning dialog
// (`role="alertdialog"`, head symbol `warning` in `error`) with title "Delete <number> <title>?", the text and the
// numbers of the subtree from `deletion-impact` as a list (rows with 0 stay, singular and plural). The initial focus is
// on "Cancel"; Cancel and ESC close without deleting, and React Aria returns the focus to "Delete" in the node header.
// "Delete permanently" sends DELETE; while it runs, the button shows "Deleting…", both buttons are disabled and ESC is
// ignored. On success the caller closes the dialog. A failure shows a banner in the dialog (UI-007.error): `404` MSG-004,
// `500 save_failed` MSG-002 with its cause, any other error answer MSG-002 with `unknown`; the head stays unchanged.
// MSG-005 (read-only) and the states read-only and server-down follow with their tasks.

export type DeleteNodeTarget = { id: string; number: string | null; title: string };

export function DeleteNodeDialog(props: {
  api: ApiClient;
  planId: string;
  node: DeleteNodeTarget;
  impact: DeletionImpactDto;
  onClose: () => void;
  onDeleted: (deleted: DeleteNodeResponseDto) => void;
}) {
  const { api, planId, node, impact, onClose, onDeleted } = props;
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Guards against a second request before the state update renders (double click).
  const deletingRef = useRef(false);
  const descriptionId = useId();

  const close = () => !deletingRef.current && onClose();

  const confirm = async () => {
    if (deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    setError(null);
    try {
      onDeleted(await api.request("DELETE", `/api/plans/${planId}/nodes/${node.id}`, deleteNodeResponseSchema, {}));
    } catch (failure) {
      deletingRef.current = false;
      setDeleting(false);
      setError(errorText(failure));
    }
  };

  return (
    <ModalDialog
      title={messages["UI-007.title"](node.number, node.title)}
      headIcon={{ icon: "warning", tone: "error" }}
      describedBy={descriptionId}
      onClose={close}
      banner={error === null ? undefined : <Banner variant="error">{error}</Banner>}
      footer={
        <>
          <Button className="button" autoFocus aria-disabled={deleting || undefined} onPress={close}>
            {messages["UI-007.cancel"]}
          </Button>
          {/* A plain button like in UI-006: React Aria's `isPending` does not set `aria-busy`. */}
          <button
            type="button"
            className="button button--danger"
            aria-disabled={deleting || undefined}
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

/** Text of the banner in UI-007.error; null without an error answer (network error: the window shows server-down). */
function errorText(failure: unknown): string | null {
  if (!(failure instanceof ApiError) || failure.body === null) return null;
  const { code, details } = failure.body.error;
  if (code === "node_not_found") return messages["MSG-004"];
  const cause = code === "save_failed" ? saveFailedDetailsSchema.safeParse(details).data?.cause : undefined;
  return messages["MSG-002"](messages[`MSG-002.${cause ?? "unknown"}`]);
}
