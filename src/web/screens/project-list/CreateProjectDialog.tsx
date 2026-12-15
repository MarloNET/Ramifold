import { useRef, useState, type KeyboardEvent } from "react";
import { Button, Input, Label, Text, TextArea, TextField } from "react-aria-components";
import { createPlanResponseSchema, validationFailedDetailsSchema } from "../../../shared/api-schemas";
import { titleRule, type ValidationRuleName } from "../../../shared/validation-rules";
import { ApiError, saveFailureCauseOf, type ApiClient, type SaveFailureCause } from "../../api/api-client";
import { SaveFailedBanner } from "../../components/Banner";
import { Icon } from "../../components/Icon";
import { isSubmitKey, type SubmitKeyMode } from "../../components/keyboard-submit";
import { ModalDialog } from "../../components/ModalDialog";
import { useServerDown } from "../../state/window-store";
import { messages } from "../../text/messages";

// UI-002 create project (docs/ux/screens/UI-002-create-project/screen.md, TechSpec 2.3): states default, validation,
// loading and success. The title is checked on submit with `titleRule` (the server's rule), not while typing; a
// server `422` shows the same way. Enter in "Title" and Ctrl/Cmd+Enter anywhere in the dialog submit like "Create
// project" (`isSubmitKey`, TechSpec 2.7); Enter in "Objective" is a line break. While the request runs, the fields are
// locked and closing is ignored, so that a created plan is never left behind by a closed dialog. On `201` the caller
// closes the dialog, shows the toast and opens UI-003. A failed save shows MSG-002 with its cause in the dialog
// (UI-002.error, TechSpec 2.0): the dialog stays open with the inputs, and "Create project" again is the retry.

const TITLE_ERROR = {
  required: messages["UI-002.titleRequired"],
  max_length: messages["UI-002.titleTooLong"],
} as const satisfies Record<ValidationRuleName, string>;

export function CreateProjectDialog(props: { api: ApiClient; onClose: () => void; onCreated: (planId: string) => void }) {
  const { api, onClose, onCreated } = props;
  const [title, setTitle] = useState("");
  const [objective, setObjective] = useState("");
  const [titleError, setTitleError] = useState<ValidationRuleName | null>(null);
  const [creating, setCreating] = useState(false);
  const [saveFailure, setSaveFailure] = useState<SaveFailureCause | null>(null);
  // Guards against a second submit before the state update renders (double click).
  const creatingRef = useRef(false);
  const titleInput = useRef<HTMLInputElement>(null);
  // server-down (TechSpec 2.2): MSG-013 in the dialog banner (ModalDialog), "Create project" disabled, the input stays.
  const serverDown = useServerDown();

  const showTitleError = (rule: ValidationRuleName) => {
    setTitleError(rule);
    titleInput.current?.focus();
  };

  const submit = async () => {
    if (creatingRef.current || serverDown) return;
    const checked = titleRule(title);
    if (!checked.valid) {
      showTitleError(checked.rule);
      return;
    }
    setTitleError(null);
    setSaveFailure(null);
    creatingRef.current = true;
    setCreating(true);
    try {
      const created = await api.post("/api/plans", createPlanResponseSchema, { title, objective });
      onCreated(created.planId);
    } catch (error) {
      creatingRef.current = false;
      setCreating(false);
      const fields = error instanceof ApiError && error.body?.error.code === "validation_failed"
        ? validationFailedDetailsSchema.safeParse(error.body.error.details).data?.fields
        : undefined;
      const titleField = fields?.find((field) => field.field === "title");
      if (titleField !== undefined) showTitleError(titleField.rule);
      setSaveFailure(saveFailureCauseOf(error));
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
      title={messages["UI-002.title"]}
      size="m"
      showClose
      onClose={() => !creatingRef.current && onClose()}
      banner={saveFailure === null ? undefined : <SaveFailedBanner cause={saveFailure} />}
      footer={
        <>
          <Button className="button" onPress={() => !creatingRef.current && onClose()}>
            {messages["UI-002.cancel"]}
          </Button>
          {/* A plain button: React Aria's `isPending` announces through a live region that keeps a reference to the
              button after the dialog closed (axe `role-img-alt`) and does not set `aria-busy`. */}
          <button
            type="button"
            className="button button--primary"
            aria-disabled={creating || serverDown || undefined}
            aria-busy={creating || undefined}
            data-pending={creating || undefined}
            onClick={() => void submit()}
          >
            {creating ? messages["UI-002.creating"] : messages["UI-002.create"]}
          </button>
        </>
      }
    >
      <div className="form" onKeyDown={onKeyDown("mod_enter")}>
        <TextField
          className="field"
          value={title}
          onChange={setTitle}
          isReadOnly={creating}
          isInvalid={titleError !== null}
          autoFocus
        >
          <Label>{messages["UI-002.titleLabel"]}</Label>
          <Input ref={titleInput} onKeyDown={onKeyDown("enter")} />
          {titleError !== null && (
            <Text slot="errorMessage" className="field__error" role="alert">
              <Icon name="error" size="compact" />
              {TITLE_ERROR[titleError]}
            </Text>
          )}
        </TextField>
        <TextField className="field" value={objective} onChange={setObjective} isReadOnly={creating}>
          <Label>{messages["UI-002.objectiveLabel"]}</Label>
          <TextArea rows={6} />
        </TextField>
      </div>
    </ModalDialog>
  );
}
