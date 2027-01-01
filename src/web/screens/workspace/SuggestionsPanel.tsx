import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent, type RefCallback } from "react";
import { Button, Input, Label, Text, TextArea, TextField } from "react-aria-components";
import {
  acceptSuggestionsResponseSchema,
  discardSuggestionsResponseSchema,
  planReadOnlyDetailsSchema,
  saveFailedDetailsSchema,
  validationFailedDetailsSchema,
  type AcceptSuggestionsResponseDto,
  type SuggestionDto,
} from "../../../shared/api-schemas";
import type { AiRequestInfo } from "../../../shared/sse-events";
import { titleRule, type ValidationRuleName } from "../../../shared/validation-rules";
import { ApiError, isNodeNotFound, saveFailureCauseOf, type ApiClient } from "../../api/api-client";
import { Banner, NodeDeletedBanner, ReadOnlyBanner, type ReadOnlyNotice } from "../../components/Banner";
import { Icon } from "../../components/Icon";
import { IconButton } from "../../components/IconButton";
import { isSubmitKey } from "../../components/keyboard-submit";
import { ModalDialog } from "../../components/ModalDialog";
import { showToast } from "../../components/ToastRegion";
import { inputStore, suggestionCardKey } from "../../state/input-store";
import { useServerDown, windowStore } from "../../state/window-store";
import { messages } from "../../text/messages";

// UI-005 sub-item suggestions (TechSpec 2.9, screen.md UI-005), rendered by WorkspaceScreen only while there is something
// to show. loading: while a suggestion request runs for the node, the status "AI request running in <Nr> <Titel>" with
// "Stop" in the requesting window (Should) stands in the chat column. Else the dialog (size m, initial focus on its
// title) "Suggested sub-items for <Nr> <Titel>": count text, one card per suggestion in the order of the AI
// (`role="group"`, "Suggestion <n>") with checkbox, "Title (required)", "Objective" and "Discard", and the foot.
// Changed fields are inputs of this window (inputStore) until the card is added or discarded. The selection is state of
// the dialog: every opening starts with all cards selected except those similar to an existing node (#529), which show
// "Possible duplicate of <Nr> <Titel>" below the title.
// "Add selected (n)", also Ctrl/Cmd+Enter anywhere in the dialog, sends the selected cards in the order of the list;
// cards that are not selected stay open and not selected. The titles of the selected cards are checked first (`titleRule`,
// a server `422` the same way): with one invalid nothing is created, the errors show below the titles, the focus goes to
// the first invalid field and "Fix the titles marked above to add the selection." shows below the cards. While the request
// runs the button shows "Adding…", the buttons are disabled and the dialog does not close. success: "Added <n>
// sub-items", as a toast and in a status of the dialog, because the toast region is inert behind it. empty: with no
// suggestion left the dialog closes (its caller gets no suggestions) with the toast "No suggestions left".
// A failed save shows MSG-002 in the dialog, a read-only plan MSG-005, a deleted node MSG-004; cards and inputs stay. If
// nodes were created all the same (`save_failed` with `createdCount`), tree and suggestions load anew and their cards
// leave; with no suggestion left the dialog is gone, so MSG-002 goes to the chat column (`windowStore.saveFailure`). A
// suggestion gone meanwhile (`404 suggestion_not_found`) reloads them as well.
// "Discard" per card and "Discard all" (REQ-040) change only the open suggestions. "Discard all" asks "Discard all
// suggestions?" (size s, initial focus on the safe "Keep") only if a card was changed.
// "Close", the close button and ESC keep all open suggestions (REQ-037); "Show suggestions (n)" in ChatComposer opens them.
// read-only (TechSpec 2.12) and server-down (2.2): "Add selected", "Discard", "Discard all" and "Stop" are
// `aria-disabled` and do nothing; the cards keep their text to read and copy, "Close" stays usable.

type CardValues = { title: string; objective: string };
type PanelError = { kind: "node-not-found" } | { kind: "message"; text: string };

/** The fields of a card: its window-local input (`stored`, JSON) or else the suggestion. */
function cardValues(suggestion: SuggestionDto, stored: string): CardValues {
  return stored === "" ? { title: suggestion.title, objective: suggestion.objective } : (JSON.parse(stored) as CardValues);
}

const TITLE_ERROR = {
  required: messages["UI-005.titleRequired"],
  max_length: messages["UI-005.titleTooLong"],
} as const satisfies Record<ValidationRuleName, string>;

export function SuggestionsPanel(props: {
  api: ApiClient;
  planId: string;
  node: { id: string; number: string | null; title: string };
  /** The open suggestions; empty only while a request runs. */
  suggestions: readonly SuggestionDto[];
  /** The running suggestion request of this node, or null. */
  running: AiRequestInfo | null;
  /** Only in the requesting window: ends the running request. */
  onStop: (() => void) | null;
  /** `201` of "Add selected": new tree and the open rest of the suggestions. */
  onAccepted: (accepted: AcceptSuggestionsResponseDto) => void;
  /** `200` of "Discard" or "Discard all": the open rest of the suggestions; the tree is unchanged. */
  onDiscarded: (remaining: SuggestionDto[]) => void;
  /** Loads tree and suggestions anew after they changed in the instance; the open suggestions, null if not loaded. */
  onReload: () => Promise<readonly SuggestionDto[] | null>;
  /** Closes the dialog; the suggestions stay open. */
  onClose: () => void;
  /** MSG-005 while the plan is read-only, null otherwise. */
  readOnly: ReadOnlyNotice | null;
}) {
  const { api, planId, node, suggestions, running, onStop, onAccepted, onDiscarded, onReload, onClose, readOnly } = props;
  const nodeId = node.id;
  /** The check marks the planner changed since opening; every other card has its default (`isSelected`). */
  const [choices, setChoices] = useState<ReadonlyMap<string, boolean>>(new Map());
  /** The running request of the dialog, or null. */
  const [pending, setPending] = useState<"add" | "discard" | null>(null);
  /** Number of nodes of the last "Add selected", for the status of the dialog. */
  const [addedCount, setAddedCount] = useState<number | null>(null);
  /** The question "Discard all suggestions?" is open. */
  const [confirmDiscardAll, setConfirmDiscardAll] = useState(false);
  // Guards against a second request before the state update renders (double click).
  const pendingRef = useRef(false);
  const [titleErrors, setTitleErrors] = useState<ReadonlyMap<string, ValidationRuleName>>(new Map());
  const [error, setError] = useState<PanelError | null>(null);
  const titleInputs = useRef(new Map<string, HTMLInputElement>());
  /** After cards left: the place of the card whose title gets the focus. */
  const focusPlace = useRef<number | null>(null);
  const serverDown = useServerDown();

  useEffect(() => {
    const place = focusPlace.current;
    if (place === null) return;
    focusPlace.current = null;
    const next = suggestions[Math.min(place, suggestions.length - 1)];
    if (next !== undefined) titleInputs.current.get(next.suggestionId)?.focus();
  }, [suggestions]);

  // The banner stands at the top of the dialog; the list can be scrolled down when the request fails.
  const hint = useRef<HTMLParagraphElement>(null);
  const hasBanner = error !== null || readOnly !== null;
  useEffect(() => {
    if (hasBanner) hint.current?.scrollIntoView({ block: "center" });
  }, [hasBanner]);

  if (running !== null) {
    return (
      <div className="suggestions-running">
        <p role="status">
          <Icon name="ai-running" />
          {messages["UI-003.aiRequestRunning"](running.nodeNumber, running.nodeTitle)}
        </p>
        {onStop !== null && (
          <button type="button" className="button" aria-disabled={serverDown || undefined} onClick={() => !serverDown && onStop()}>
            <Icon name="stop" />
            {messages["UI-003.stop"]}
          </button>
        )}
      </div>
    );
  }

  const isSelected = (suggestion: SuggestionDto) => choices.get(suggestion.suggestionId) ?? suggestion.similarNode === null;
  const selected = suggestions.filter(isSelected);
  const actionsDisabled = pending !== null || readOnly !== null || serverDown;

  const select = (suggestionIds: readonly string[], checked: boolean) =>
    setChoices((current) => new Map([...current, ...suggestionIds.map((suggestionId) => [suggestionId, checked] as const)]));

  const clearInputs = (suggestionIds: readonly string[]) => {
    for (const suggestionId of suggestionIds) inputStore.set(suggestionCardKey(planId, nodeId, suggestionId), "");
  };

  const start = (request: "add" | "discard") => {
    pendingRef.current = true;
    setPending(request);
    setError(null);
    setAddedCount(null);
  };
  const finish = () => {
    pendingRef.current = false;
    setPending(null);
  };

  /** Shows the title errors (none: all valid) and focuses the first invalid title. Returns true if one was invalid. */
  const showTitleErrors = (errors: readonly (readonly [suggestionId: string, rule: ValidationRuleName])[]): boolean => {
    setTitleErrors(new Map(errors));
    const [first] = errors;
    if (first !== undefined) titleInputs.current.get(first[0])?.focus();
    return first !== undefined;
  };

  const addSelected = async () => {
    if (pendingRef.current || actionsDisabled || selected.length === 0) return;
    const items = selected.map((suggestion) => ({
      suggestionId: suggestion.suggestionId,
      ...cardValues(suggestion, inputStore.get(suggestionCardKey(planId, nodeId, suggestion.suggestionId))),
    }));
    const invalid = showTitleErrors(
      items.flatMap(({ suggestionId, title }) => {
        const checked = titleRule(title);
        return checked.valid ? [] : [[suggestionId, checked.rule] as const];
      }),
    );
    if (invalid) return;
    start("add");
    try {
      const accepted = await api.post(`/api/plans/${planId}/nodes/${nodeId}/suggestions/accept`, acceptSuggestionsResponseSchema, { items });
      clearInputs(items.map((item) => item.suggestionId));
      focusPlace.current = 0;
      onAccepted(accepted);
      setAddedCount(accepted.created.length);
      showToast(messages["UI-005.added"](accepted.created.length));
      if (accepted.remaining.length === 0) showToast(messages["UI-005.noSuggestionsLeft"]);
    } catch (failure) {
      if (isNodeNotFound(failure)) {
        setError({ kind: "node-not-found" });
        return;
      }
      if (!(failure instanceof ApiError) || failure.body === null) return;
      const { code, details } = failure.body.error;
      if (code === "validation_failed") {
        const fields = validationFailedDetailsSchema.safeParse(details).data?.fields ?? [];
        showTitleErrors(
          items.flatMap(({ suggestionId }, i) => {
            const field = fields.find((each) => each.field === `items[${i}].title`);
            return field === undefined ? [] : [[suggestionId, field.rule] as const];
          }),
        );
        return;
      }
      // The first nodes may be created although the save failed (e.g. a stamp afterwards); their suggestions are gone.
      const createdCount = code === "save_failed" ? (saveFailedDetailsSchema.safeParse(details).data?.createdCount ?? 0) : 0;
      if (code !== "suggestion_not_found") setError({ kind: "message", text: errorText(code, details) });
      if (code !== "suggestion_not_found" && createdCount === 0) return;
      clearInputs(items.slice(0, createdCount).map((item) => item.suggestionId));
      const remaining = await onReload();
      if (remaining?.length !== 0) return;
      showToast(messages["UI-005.noSuggestionsLeft"]);
      const cause = saveFailureCauseOf(failure);
      if (createdCount > 0 && cause !== null) windowStore.setSaveFailure({ planId, nodeId, cause });
    } finally {
      finish();
    }
  };

  /** Discards the given suggestions; `place` is the place of a single discarded card, whose successor gets the focus. */
  const discard = async (suggestionIds: string[], place: number | null) => {
    if (pendingRef.current) return;
    start("discard");
    try {
      const { remaining } = await api.post(`/api/plans/${planId}/nodes/${nodeId}/suggestions/discard`, discardSuggestionsResponseSchema, {
        suggestionIds,
      });
      clearInputs(suggestionIds);
      focusPlace.current = place;
      onDiscarded(remaining);
      if (remaining.length === 0) showToast(messages["UI-005.noSuggestionsLeft"]);
    } catch (failure) {
      if (isNodeNotFound(failure)) {
        setError({ kind: "node-not-found" });
        return;
      }
      if (!(failure instanceof ApiError) || failure.body === null) return;
      setError({ kind: "message", text: errorText(failure.body.error.code, failure.body.error.details) });
    } finally {
      finish();
    }
  };

  const allIds = suggestions.map((suggestion) => suggestion.suggestionId);
  const discardAll = () => {
    const changed = allIds.some((suggestionId) => inputStore.get(suggestionCardKey(planId, nodeId, suggestionId)) !== "");
    if (changed) setConfirmDiscardAll(true);
    else void discard(allIds, null);
  };

  const close = () => {
    if (!pendingRef.current) onClose();
  };

  const onKeyDownCapture = (event: KeyboardEvent) => {
    // Keys of the question "Discard all suggestions?" pass through here in the React tree as well.
    if (confirmDiscardAll || !isSubmitKey(event.nativeEvent, "mod_enter")) return;
    event.preventDefault();
    event.stopPropagation();
    void addSelected();
  };

  const readOnlyBanner = readOnly === null ? undefined : <ReadOnlyBanner {...readOnly} />;
  return (
    // React events of the dialog pass through here in spite of its portal. In the capture phase, because a focused React
    // Aria button ("Discard", close button) would take Ctrl/Cmd+Enter as a press.
    <div onKeyDownCapture={onKeyDownCapture}>
      <ModalDialog
        title={messages["UI-005.title"](node.number, node.title)}
        size="m"
        focusTitle
        showClose
        onClose={close}
        banner={
          readOnlyBanner ??
          (error === null ? undefined : error.kind === "node-not-found" ? <NodeDeletedBanner /> : <Banner variant="error">{error.text}</Banner>)
        }
        footer={
          <>
            <label className="suggestions__select-all">
              <SelectionCheckbox
                checked={selected.length === suggestions.length}
                mixed={selected.length > 0 && selected.length < suggestions.length}
                onChange={(checked) => select(allIds, checked)}
              />
              {messages["UI-005.selectAll"]}
              <span className="suggestions__selected">{messages["UI-005.selectedCount"](selected.length, suggestions.length)}</span>
            </label>
            <button
              type="button"
              className="button button--text suggestions__discard-all"
              aria-disabled={actionsDisabled || undefined}
              onClick={() => !actionsDisabled && discardAll()}
            >
              {messages["UI-005.discardAll"]}
            </button>
            <button type="button" className="button" aria-disabled={pending !== null || undefined} onClick={close}>
              {messages["UI-005.close"]}
            </button>
            {/* A plain button like in UI-006: React Aria's `isPending` does not set `aria-busy`. */}
            <button
              type="button"
              className="button button--primary"
              aria-disabled={actionsDisabled || selected.length === 0 || undefined}
              aria-busy={pending === "add" || undefined}
              data-pending={pending === "add" || undefined}
              onClick={() => void addSelected()}
            >
              {pending !== "add" && <Icon name="accept" />}
              {pending === "add" ? messages["UI-005.adding"] : messages["UI-005.addSelected"](selected.length)}
            </button>
          </>
        }
      >
        <p ref={hint} className="suggestions__hint">{messages["UI-005.count"](suggestions.length)}</p>
        <p className="visually-hidden" role="status">
          {addedCount !== null && messages["UI-005.added"](addedCount)}
        </p>
        {suggestions.map((suggestion, index) => (
          <SuggestionCard
            key={suggestion.suggestionId}
            planId={planId}
            nodeId={nodeId}
            suggestion={suggestion}
            position={index + 1}
            selected={isSelected(suggestion)}
            onSelectedChange={(checked) => select([suggestion.suggestionId], checked)}
            titleError={titleErrors.get(suggestion.suggestionId) ?? null}
            titleInputRef={(input) => {
              if (input === null) titleInputs.current.delete(suggestion.suggestionId);
              else titleInputs.current.set(suggestion.suggestionId, input);
            }}
            discardDisabled={actionsDisabled}
            onDiscard={() => void discard([suggestion.suggestionId], index)}
          />
        ))}
        {selected.some((suggestion) => titleErrors.has(suggestion.suggestionId)) && (
          <Banner variant="error">{messages["UI-005.fixTitles"]}</Banner>
        )}
        {confirmDiscardAll && (
          <ModalDialog
            title={messages["UI-005.discardAllTitle"]}
            size="s"
            onClose={() => setConfirmDiscardAll(false)}
            banner={readOnlyBanner}
            footer={
              <>
                <Button className="button" onPress={() => setConfirmDiscardAll(false)} autoFocus>
                  {messages["UI-005.keep"]}
                </Button>
                <Button
                  className="button button--primary"
                  aria-disabled={readOnly !== null || serverDown || undefined}
                  onPress={() => {
                    if (readOnly !== null || serverDown) return;
                    setConfirmDiscardAll(false);
                    void discard(allIds, null);
                  }}
                >
                  {messages["UI-005.discardAll"]}
                </Button>
              </>
            }
          />
        )}
      </ModalDialog>
    </div>
  );
}

/** Checkbox with the state "mixed", which HTML offers only as a DOM property. */
function SelectionCheckbox(props: { checked: boolean; mixed?: boolean; label?: string; describedBy?: string; onChange: (checked: boolean) => void }) {
  const { checked, mixed = false, label, describedBy, onChange } = props;
  return (
    <input
      type="checkbox"
      className="suggestions__checkbox"
      ref={(input) => {
        if (input !== null) input.indeterminate = mixed;
      }}
      aria-checked={mixed ? "mixed" : checked}
      aria-label={label}
      aria-describedby={describedBy}
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
    />
  );
}

function SuggestionCard(props: {
  planId: string;
  nodeId: string;
  suggestion: SuggestionDto;
  position: number;
  selected: boolean;
  onSelectedChange: (selected: boolean) => void;
  titleError: ValidationRuleName | null;
  titleInputRef: RefCallback<HTMLInputElement>;
  discardDisabled: boolean;
  onDiscard: () => void;
}) {
  const { planId, nodeId, suggestion, position, selected, onSelectedChange, titleError, titleInputRef, discardDisabled, onDiscard } = props;
  const key = suggestionCardKey(planId, nodeId, suggestion.suggestionId);
  const stored = useSyncExternalStore(inputStore.subscribe, () => inputStore.get(key));
  const values = cardValues(suggestion, stored);
  const { similarNode } = suggestion;
  const duplicateId = useId();
  // Only a change is an input of the window; back at the suggestion's text there is nothing left to keep.
  const update = (next: CardValues) =>
    inputStore.set(key, next.title === suggestion.title && next.objective === suggestion.objective ? "" : JSON.stringify(next));

  return (
    <div className="suggestion-card" role="group" aria-label={messages["UI-005.suggestion"](position)}>
      <SelectionCheckbox
        checked={selected}
        label={messages["UI-005.selectSuggestion"](position)}
        describedBy={similarNode === null ? undefined : duplicateId}
        onChange={onSelectedChange}
      />
      <div className="suggestion-card__fields">
        <TextField className="field" value={values.title} onChange={(title) => update({ ...values, title })} isInvalid={titleError !== null}>
          <Label>{messages["UI-005.titleLabel"]}</Label>
          <Input ref={titleInputRef} />
          {titleError !== null && (
            <Text slot="errorMessage" className="field__error" role="alert">
              <Icon name="error" size="compact" />
              {TITLE_ERROR[titleError]}
            </Text>
          )}
        </TextField>
        {similarNode !== null && (
          <p className="suggestion-card__duplicate" id={duplicateId}>
            <Icon name="warning" size="compact" />
            {messages["UI-005.possibleDuplicate"](similarNode.number, similarNode.title)}
          </p>
        )}
        <TextField className="field" value={values.objective} onChange={(objective) => update({ ...values, objective })}>
          <Label>{messages["UI-005.objectiveLabel"]}</Label>
          <TextArea rows={2} />
        </TextField>
      </div>
      <IconButton
        icon="discard"
        label={messages["UI-005.discard"]}
        className="button--danger-text"
        isDisabled={discardDisabled}
        onPress={onDiscard}
      />
    </div>
  );
}

/** Text of the banner after a failed add or discard: MSG-005 for a read-only plan, else MSG-002. */
function errorText(code: string, details: unknown): string {
  if (code === "plan_read_only") {
    const planTitle = planReadOnlyDetailsSchema.safeParse(details).data?.planTitle;
    if (planTitle !== undefined) return messages["MSG-005"](planTitle);
  }
  const cause = code === "save_failed" ? saveFailedDetailsSchema.safeParse(details).data?.cause : undefined;
  return messages["MSG-002"](messages[`MSG-002.${cause ?? "unknown"}`]);
}
