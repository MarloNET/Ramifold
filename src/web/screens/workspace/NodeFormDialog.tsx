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
import { ApiError, type ApiClient } from "../../api/api-client";
import { Icon } from "../../components/Icon";
import { ModalDialog } from "../../components/ModalDialog";
import { messages } from "../../text/messages";

// UI-006 node form (docs/ux/screens/UI-006-node-form/screen.md, TechSpec 2.4), modes "Add child" and "Rename": states
// default, validation, loading and success. "Add child": title "Add child to <number> <title>" (root without number),
// fields "Title (required)" and "Objective" (empty), button "Add node". "Rename": title "Rename <number> <title>",
// field "Title (required)" with the current title, button "Save title". Focus in the first field. The title is
// checked on submit with `titleRule`; a server `422` shows the same way, and the node keeps its title (AC-REQ-012-02).
// Ctrl/Cmd+Enter submits like the primary button. While the request runs, the button shows "Saving…", the fields are
// locked and closing is ignored. On success the caller closes the dialog and shows the toast. Cancel, "x" and ESC
// close without change; React Aria returns the focus to the node action. The mode "Edit objective" and the errors in
// the dialog (MSG-002, -004, -005, read-only, server-down) follow with their tasks.

const TITLE_ERROR = {
  required: messages["UI-006.titleRequired"],
  max_length: messages["UI-006.titleTooLong"],
} as const satisfies Record<ValidationRuleName, string>;

export type NodeFormNode = { id: string; number: string | null; title: string };

/** "Add child" to `node` or "Rename" `node`. */
export type NodeFormMode = { kind: "add-child" | "rename"; node: NodeFormNode };

export function NodeFormDialog(props: {
  api: ApiClient;
  planId: string;
  mode: NodeFormMode;
  onClose: () => void;
  onAdded: (added: AddNodeResponseDto) => void;
  onRenamed: (tree: TreeNodeDto[]) => void;
}) {
  const { api, planId, mode, onClose, onAdded, onRenamed } = props;
  const { node } = mode;
  const renaming = mode.kind === "rename";
  const [title, setTitle] = useState(renaming ? node.title : "");
  const [objective, setObjective] = useState("");
  const [titleError, setTitleError] = useState<ValidationRuleName | null>(null);
  const [saving, setSaving] = useState(false);
  // Guards against a second submit before the state update renders (double click).
  const savingRef = useRef(false);
  const titleInput = useRef<HTMLInputElement>(null);

  const showTitleError = (rule: ValidationRuleName) => {
    setTitleError(rule);
    titleInput.current?.focus();
  };

  const save = async () => {
    if (renaming) {
      const { tree } = await api.request("PATCH", `/api/plans/${planId}/nodes/${node.id}`, updateNodeResponseSchema, { title });
      onRenamed(tree);
    } else {
      onAdded(await api.post(`/api/plans/${planId}/nodes`, addNodeResponseSchema, { parentId: node.id, title, objective }));
    }
  };

  const submit = async () => {
    if (savingRef.current) return;
    const checked = titleRule(title);
    if (!checked.valid) {
      showTitleError(checked.rule);
      return;
    }
    setTitleError(null);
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
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void submit();
    }
  };

  return (
    <ModalDialog
      title={renaming ? messages["UI-006.renameTitle"](node.number, node.title) : messages["UI-006.addChildTitle"](node.number, node.title)}
      showClose
      onClose={() => !savingRef.current && onClose()}
      footer={
        <>
          <Button className="button" onPress={() => !savingRef.current && onClose()}>
            {messages["UI-006.cancel"]}
          </Button>
          {/* A plain button like in UI-002: React Aria's `isPending` does not set `aria-busy`. */}
          <button
            type="button"
            className="button button--primary"
            aria-disabled={saving || undefined}
            aria-busy={saving || undefined}
            data-pending={saving || undefined}
            onClick={() => void submit()}
          >
            {saving ? messages["UI-006.saving"] : renaming ? messages["UI-006.saveTitle"] : messages["UI-006.addNode"]}
          </button>
        </>
      }
    >
      <div className="form" onKeyDown={onKeyDown}>
        <TextField
          className="field"
          value={title}
          onChange={setTitle}
          isReadOnly={saving}
          isInvalid={titleError !== null}
          autoFocus
        >
          <Label>{messages["UI-006.titleLabel"]}</Label>
          <Input ref={titleInput} />
          {titleError !== null && (
            <Text slot="errorMessage" className="field__error" role="alert">
              <Icon name="error" size="compact" />
              {TITLE_ERROR[titleError]}
            </Text>
          )}
        </TextField>
        {!renaming && (
          <TextField className="field" value={objective} onChange={setObjective} isReadOnly={saving}>
            <Label>{messages["UI-006.objectiveLabel"]}</Label>
            <TextArea rows={6} />
          </TextField>
        )}
      </div>
    </ModalDialog>
  );
}
