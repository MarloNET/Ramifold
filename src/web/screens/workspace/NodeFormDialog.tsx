import { useRef, useState, type KeyboardEvent } from "react";
import { Button, Input, Label, Text, TextArea, TextField } from "react-aria-components";
import {
  addNodeResponseSchema,
  updateNodeResponseSchema,
  validationFailedDetailsSchema,
  type AddNodeResponseDto,
  type TreeNodeDto,
} from "../../../shared/api-schemas";
import { titleRule, type ValidationRuleName } from "../../../shared/validation-rules";
import { ApiError, isNodeNotFound, saveFailureCauseOf, type ApiClient, type SaveFailureCause } from "../../api/api-client";
import { NodeDeletedBanner, ReadOnlyBanner, SaveFailedBanner, type ReadOnlyNotice } from "../../components/Banner";
import { Icon } from "../../components/Icon";
import { isSubmitKey, type SubmitKeyMode } from "../../components/keyboard-submit";
import { ModalDialog } from "../../components/ModalDialog";
import { useServerDown } from "../../state/window-store";
import { messages } from "../../text/messages";

// UI-006 node form (docs/ux/screens/UI-006-node-form/screen.md, TechSpec 2.4), modes "Add child", "Rename" and "Edit
// objective": states default, validation, loading and success. "Add child": title "Add child to <number> <title>" (root
// without number), fields "Title (required)" and "Objective" (empty), button "Add node". "Rename": title "Rename
// <number> <title>", field "Title (required)" with the current title, button "Save title". "Edit objective": title
// "Edit objective of <number> <title>", field "Objective" with the current objective (no length limit, may be empty),
// button "Save objective". Focus in the first field. The title is checked on submit with `titleRule`; a server `422`
// shows the same way, and the node keeps its title (AC-REQ-012-02). Enter in "Title" and Ctrl/Cmd+Enter anywhere in
// the dialog submit like the primary button (`isSubmitKey`, TechSpec 2.7); Enter in "Objective" is a line break.
// While the request runs, the button shows "Saving…", the fields are locked and closing is ignored. On success the
// caller closes the dialog and shows the toast. Cancel, "x" and ESC close without change; React Aria returns the focus
// to the node action. A failed save shows MSG-002 with its cause in the dialog (UI-006.error, TechSpec 2.0): the dialog
// stays open with the inputs, and the primary button again is the retry. While the plan is read-only (TechSpec 2.12;
// also when its own save was rejected with `409 plan_read_only`) the dialog stays open with MSG-005 in its banner, the
// primary button is `aria-disabled` and does nothing, the fields keep their text, and Cancel, "x" and ESC stay active.
// A `404 node_not_found` shows MSG-004 instead of MSG-002 (REQ-071). Server-down follows with its task.

const TITLE_ERROR = {
  required: messages["UI-006.titleRequired"],
  max_length: messages["UI-006.titleTooLong"],
} as const satisfies Record<ValidationRuleName, string>;

export type NodeFormNode = { id: string; number: string | null; title: string; objective: string };

/** "Add child" to `node`, "Rename" `node` or "Edit objective" of `node`. */
export type NodeFormMode = { kind: "add-child" | "rename" | "edit-objective"; node: NodeFormNode };

const DIALOG_TITLE = {
  "add-child": messages["UI-006.addChildTitle"],
  rename: messages["UI-006.renameTitle"],
  "edit-objective": messages["UI-006.editObjectiveTitle"],
} as const satisfies Record<NodeFormMode["kind"], (number: string | null, title: string) => string>;

const PRIMARY_BUTTON = {
  "add-child": messages["UI-006.addNode"],
  rename: messages["UI-006.saveTitle"],
  "edit-objective": messages["UI-006.saveObjective"],
} as const satisfies Record<NodeFormMode["kind"], string>;

export function NodeFormDialog(props: {
  api: ApiClient;
  planId: string;
  mode: NodeFormMode;
  onClose: () => void;
  onAdded: (added: AddNodeResponseDto) => void;
  onRenamed: (tree: TreeNodeDto[]) => void;
  onObjectiveChanged: (tree: TreeNodeDto[], objective: string) => void;
  /** MSG-005 while the plan is read-only, null otherwise. */
  readOnly?: ReadOnlyNotice | null;
}) {
  const { api, planId, mode, onClose, onAdded, onRenamed, onObjectiveChanged, readOnly = null } = props;
  // server-down (TechSpec 2.2): MSG-013 in the dialog banner (ModalDialog), confirmation disabled, the fields keep their text.
  const serverDown = useServerDown();
  const { node, kind } = mode;
  const hasTitle = kind !== "edit-objective";
  const hasObjective = kind !== "rename";
  const [title, setTitle] = useState(kind === "rename" ? node.title : "");
  const [objective, setObjective] = useState(kind === "edit-objective" ? node.objective : "");
  const [titleError, setTitleError] = useState<ValidationRuleName | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveFailure, setSaveFailure] = useState<SaveFailureCause | null>(null);
  const [nodeMissing, setNodeMissing] = useState(false);
  // Guards against a second submit before the state update renders (double click).
  const savingRef = useRef(false);
  const titleInput = useRef<HTMLInputElement>(null);

  const showTitleError = (rule: ValidationRuleName) => {
    setTitleError(rule);
    titleInput.current?.focus();
  };

  const save = async () => {
    if (kind === "add-child") {
      onAdded(await api.post(`/api/plans/${planId}/nodes`, addNodeResponseSchema, { parentId: node.id, title, objective }));
      return;
    }
    const path = `/api/plans/${planId}/nodes/${node.id}`;
    if (kind === "rename") {
      onRenamed((await api.request("PATCH", path, updateNodeResponseSchema, { title })).tree);
    } else {
      onObjectiveChanged((await api.request("PATCH", path, updateNodeResponseSchema, { objective })).tree, objective);
    }
  };

  const submit = async () => {
    if (savingRef.current || readOnly !== null || serverDown) return;
    if (hasTitle) {
      const checked = titleRule(title);
      if (!checked.valid) {
        showTitleError(checked.rule);
        return;
      }
    }
    setTitleError(null);
    setSaveFailure(null);
    setNodeMissing(false);
    savingRef.current = true;
    setSaving(true);
    try {
      await save();
    } catch (error) {
      savingRef.current = false;
      setSaving(false);
      const fields = error instanceof ApiError && error.body?.error.code === "validation_failed"
        ? validationFailedDetailsSchema.safeParse(error.body.error.details).data?.fields
        : undefined;
      const titleField = fields?.find((field) => field.field === "title");
      if (titleField !== undefined) showTitleError(titleField.rule);
      if (isNodeNotFound(error)) setNodeMissing(true);
      else setSaveFailure(saveFailureCauseOf(error));
    }
  };

  // "mod_enter" on the whole form, "enter" on the single-line "Title" (TechSpec 2.7).
  const onKeyDown = (mode: SubmitKeyMode) => (event: KeyboardEvent) => {
    if (isSubmitKey(event.nativeEvent, mode)) {
      event.preventDefault();
      void submit();
    }
  };

  return (
    <ModalDialog
      title={DIALOG_TITLE[kind](node.number, node.title)}
      size="m"
      showClose
      onClose={() => !savingRef.current && onClose()}
      banner={
        readOnly !== null ? (
          <ReadOnlyBanner {...readOnly} />
        ) : nodeMissing ? (
          <NodeDeletedBanner />
        ) : saveFailure === null ? undefined : (
          <SaveFailedBanner cause={saveFailure} />
        )
      }
      footer={
        <>
          <Button className="button" onPress={() => !savingRef.current && onClose()}>
            {messages["UI-006.cancel"]}
          </Button>
          {/* A plain button like in UI-002: React Aria's `isPending` does not set `aria-busy`. */}
          <button
            type="button"
            className="button button--primary"
            aria-disabled={saving || readOnly !== null || serverDown || undefined}
            aria-busy={saving || undefined}
            data-pending={saving || undefined}
            onClick={() => void submit()}
          >
            {saving ? messages["UI-006.saving"] : PRIMARY_BUTTON[kind]}
          </button>
        </>
      }
    >
      <div className="form" onKeyDown={onKeyDown("mod_enter")}>
        {hasTitle && (
          <TextField
            className="field"
            value={title}
            onChange={setTitle}
            isReadOnly={saving}
            isInvalid={titleError !== null}
            autoFocus
          >
            <Label>{messages["UI-006.titleLabel"]}</Label>
            <Input ref={titleInput} onKeyDown={onKeyDown("enter")} />
            {titleError !== null && (
              <Text slot="errorMessage" className="field__error" role="alert">
                <Icon name="error" size="compact" />
                {TITLE_ERROR[titleError]}
              </Text>
            )}
          </TextField>
        )}
        {hasObjective && (
          <TextField className="field" value={objective} onChange={setObjective} isReadOnly={saving} autoFocus={!hasTitle}>
            <Label>{messages["UI-006.objectiveLabel"]}</Label>
            <TextArea rows={6} />
          </TextField>
        )}
      </div>
    </ModalDialog>
  );
}
