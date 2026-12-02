import { useEffect, useRef, useState, useSyncExternalStore, type RefCallback } from "react";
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
import { ApiError, type ApiClient } from "../../api/api-client";
import { Banner } from "../../components/Banner";
import { Icon } from "../../components/Icon";
import { ModalDialog } from "../../components/ModalDialog";
import { showToast } from "../../components/ToastRegion";
import { inputStore, suggestionCardKey } from "../../state/input-store";
import { messages } from "../../text/messages";

// UI-005 sub-item suggestions (TechSpec 2.9, screen.md UI-005). loading: while a suggestion request runs for the node,
// the status "AI request running in <Nr> <Titel>" with "Stop" in the requesting window (Should); the panel appears only
// once suggestions are there. default: section "Suggested sub-items" with the count text and one card per suggestion
// in the order of the AI (`role="group"`, "Suggestion <n>") with the fields "Title (required)" and "Objective", filled
// with the suggestion. Changed fields are inputs of this window (inputStore) until the card is accepted or discarded.
// "Accept" per card (task #126): validation: the title is checked with `titleRule` (a server `422` the same way), the
// error shows below the title with `circle-x` like in UI-006 and nothing is created. disabled: while the request runs
// the button shows "Accepting…" and the buttons of the panel are disabled. success: the node is the last child, the
// card leaves, the status message "Added <Nr> <Titel>" shows and the focus goes to the next card. empty: after the last
// card the panel closes and the toast "No suggestions left" shows. A failed save shows MSG-002, a read-only plan
// MSG-005 in the panel; card and inputs stay. If the node was created all the same (`save_failed` with `createdCount`),
// tree and suggestions load anew and its card leaves; the banner stays, and with no suggestion left the toast "No
// suggestions left" shows. A suggestion gone meanwhile (`404 suggestion_not_found`) reloads the node.
// "Discard" per card (text button) and "Discard all" (task #128, REQ-040) change only the open suggestions; the tree
// stays as it is. "Discard all" asks "Discard all suggestions?" ("Discard" / "Keep", initial focus on the safe "Keep")
// only if a card was changed; else all cards leave at once. The inputs of discarded cards are dropped. A read-only
// plan shows MSG-005; the cards stay. empty: after the last card the panel closes with the toast "No suggestions left".
// "Accept all" and "Back to node" follow with their tasks.

type CardValues = { title: string; objective: string };

const TITLE_ERROR = {
  required: messages["UI-005.titleRequired"],
  max_length: messages["UI-005.titleTooLong"],
} as const satisfies Record<ValidationRuleName, string>;

export function SuggestionsPanel(props: {
  api: ApiClient;
  planId: string;
  nodeId: string;
  suggestions: readonly SuggestionDto[] | null;
  /** The running suggestion request of this node, or null. */
  running: AiRequestInfo | null;
  /** Only in the requesting window: ends the running request. */
  onStop: (() => void) | null;
  /** `201` of "Accept": new tree and the open rest of the suggestions. */
  onAccepted: (accepted: AcceptSuggestionsResponseDto) => void;
  /** `200` of "Discard" or "Discard all": the open rest of the suggestions; the tree is unchanged. */
  onDiscarded: (remaining: SuggestionDto[]) => void;
  /** The suggestion was accepted or discarded meanwhile: load the node anew. */
  onSuggestionGone: () => void;
  /** `save_failed` after nodes were created: load tree and suggestions anew; the open suggestions, null if not loaded. */
  onPartlyAccepted: () => Promise<readonly SuggestionDto[] | null>;
}) {
  const { api, planId, nodeId, suggestions, running, onStop, onAccepted, onDiscarded, onSuggestionGone, onPartlyAccepted } = props;
  /** The suggestion being accepted, or null. */
  const [accepting, setAccepting] = useState<string | null>(null);
  /** A discard request runs. */
  const [discarding, setDiscarding] = useState(false);
  /** The question "Discard all suggestions?" is open. */
  const [confirmDiscardAll, setConfirmDiscardAll] = useState(false);
  // Guards against a second request before the state update renders (double click).
  const acceptingRef = useRef(false);
  const [titleErrors, setTitleErrors] = useState<ReadonlyMap<string, ValidationRuleName>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const titleInputs = useRef(new Map<string, HTMLInputElement>());
  /** After a card was accepted: the place of the card whose title gets the focus. */
  const focusPlace = useRef<number | null>(null);

  useEffect(() => {
    const place = focusPlace.current;
    if (place === null || suggestions === null) return;
    focusPlace.current = null;
    const next = suggestions[Math.min(place, suggestions.length - 1)];
    if (next !== undefined) titleInputs.current.get(next.suggestionId)?.focus();
  }, [suggestions]);

  const showTitleError = (suggestionId: string, rule: ValidationRuleName | null) => {
    setTitleErrors((current) => {
      const next = new Map(current);
      if (rule === null) next.delete(suggestionId);
      else next.set(suggestionId, rule);
      return next;
    });
    if (rule !== null) titleInputs.current.get(suggestionId)?.focus();
  };

  const accept = async (suggestion: SuggestionDto, values: CardValues, place: number) => {
    if (acceptingRef.current) return;
    const checked = titleRule(values.title);
    if (!checked.valid) {
      showTitleError(suggestion.suggestionId, checked.rule);
      return;
    }
    showTitleError(suggestion.suggestionId, null);
    setError(null);
    acceptingRef.current = true;
    setAccepting(suggestion.suggestionId);
    try {
      const accepted = await api.post(`/api/plans/${planId}/nodes/${nodeId}/suggestions/accept`, acceptSuggestionsResponseSchema, {
        items: [{ suggestionId: suggestion.suggestionId, title: values.title, objective: values.objective }],
      });
      inputStore.set(suggestionCardKey(planId, nodeId, suggestion.suggestionId), "");
      focusPlace.current = place;
      onAccepted(accepted);
      const [created] = accepted.created;
      if (created !== undefined) showToast(messages["UI-005.added"](created.number, created.title));
      if (accepted.remaining.length === 0) showToast(messages["UI-005.noSuggestionsLeft"]);
    } catch (failure) {
      if (!(failure instanceof ApiError) || failure.body === null) return;
      const { code, details } = failure.body.error;
      if (code === "validation_failed") {
        const rule = validationFailedDetailsSchema.safeParse(details).data?.fields.find((field) => field.field === "items[0].title")?.rule;
        if (rule !== undefined) showTitleError(suggestion.suggestionId, rule);
      } else if (code === "suggestion_not_found") {
        onSuggestionGone();
      } else {
        // The node may be created although the save failed (e.g. its stamp afterwards); its suggestion is gone then.
        if (code === "save_failed" && (saveFailedDetailsSchema.safeParse(details).data?.createdCount ?? 0) > 0) {
          inputStore.set(suggestionCardKey(planId, nodeId, suggestion.suggestionId), "");
          void onPartlyAccepted().then((remaining) => {
            if (remaining?.length === 0) showToast(messages["UI-005.noSuggestionsLeft"]);
          });
        }
        setError(errorText(code, details));
      }
    } finally {
      acceptingRef.current = false;
      setAccepting(null);
    }
  };

  /** Discards the given suggestions; `place` is the place of a single discarded card, whose successor gets the focus. */
  const discard = async (suggestionIds: string[], place: number | null) => {
    if (acceptingRef.current) return;
    setError(null);
    acceptingRef.current = true;
    setDiscarding(true);
    try {
      const { remaining } = await api.post(`/api/plans/${planId}/nodes/${nodeId}/suggestions/discard`, discardSuggestionsResponseSchema, {
        suggestionIds,
      });
      for (const suggestionId of suggestionIds) inputStore.set(suggestionCardKey(planId, nodeId, suggestionId), "");
      focusPlace.current = place;
      onDiscarded(remaining);
      if (remaining.length === 0) showToast(messages["UI-005.noSuggestionsLeft"]);
    } catch (failure) {
      if (!(failure instanceof ApiError) || failure.body === null) return;
      setError(errorText(failure.body.error.code, failure.body.error.details));
    } finally {
      acceptingRef.current = false;
      setDiscarding(false);
    }
  };

  const discardAll = () => {
    if (suggestions === null || acceptingRef.current) return;
    const changed = suggestions.some((suggestion) => inputStore.get(suggestionCardKey(planId, nodeId, suggestion.suggestionId)) !== "");
    if (changed) setConfirmDiscardAll(true);
    else void discard(suggestions.map((suggestion) => suggestion.suggestionId), null);
  };

  if (running !== null) {
    return (
      <div className="suggestions-running">
        <p role="status">
          <Icon name="ai-running" />
          {messages["UI-003.aiRequestRunning"](running.nodeNumber, running.nodeTitle)}
        </p>
        {onStop !== null && (
          <button type="button" className="button" onClick={onStop}>
            <Icon name="stop" />
            {messages["UI-003.stop"]}
          </button>
        )}
      </div>
    );
  }
  if (suggestions === null || suggestions.length === 0) return error === null ? null : <Banner variant="error">{error}</Banner>;
  const busy = accepting !== null || discarding;
  return (
    <section className="node-section suggestions" aria-labelledby="suggestions-heading">
      <div className="node-section__head">
        <h2 id="suggestions-heading">{messages["UI-005.heading"]}</h2>
        <div className="suggestions__actions">
          <button type="button" className="button" aria-disabled={busy || undefined} onClick={() => !busy && discardAll()}>
            {messages["UI-005.discardAll"]}
          </button>
        </div>
      </div>
      <p className="suggestions__hint">{messages["UI-005.count"](suggestions.length)}</p>
      {error !== null && <Banner variant="error">{error}</Banner>}
      {suggestions.map((suggestion, index) => (
        <SuggestionCard
          key={suggestion.suggestionId}
          planId={planId}
          nodeId={nodeId}
          suggestion={suggestion}
          position={index + 1}
          titleError={titleErrors.get(suggestion.suggestionId) ?? null}
          titleInputRef={(input) => {
            if (input === null) titleInputs.current.delete(suggestion.suggestionId);
            else titleInputs.current.set(suggestion.suggestionId, input);
          }}
          busy={busy}
          accepting={accepting === suggestion.suggestionId}
          onAccept={(values) => void accept(suggestion, values, index)}
          onDiscard={() => void discard([suggestion.suggestionId], index)}
        />
      ))}
      {confirmDiscardAll && (
        <ModalDialog
          title={messages["UI-005.discardAllTitle"]}
          onClose={() => setConfirmDiscardAll(false)}
          footer={
            <>
              <Button className="button" onPress={() => setConfirmDiscardAll(false)} autoFocus>
                {messages["UI-005.keep"]}
              </Button>
              <Button
                className="button button--primary"
                onPress={() => {
                  setConfirmDiscardAll(false);
                  void discard(suggestions.map((suggestion) => suggestion.suggestionId), null);
                }}
              >
                {messages["UI-005.discard"]}
              </Button>
            </>
          }
        />
      )}
    </section>
  );
}

function SuggestionCard(props: {
  planId: string;
  nodeId: string;
  suggestion: SuggestionDto;
  position: number;
  titleError: ValidationRuleName | null;
  titleInputRef: RefCallback<HTMLInputElement>;
  /** An accept of the panel runs: all buttons are disabled. */
  busy: boolean;
  /** This card is being accepted: "Accepting…". */
  accepting: boolean;
  onAccept: (values: CardValues) => void;
  onDiscard: () => void;
}) {
  const { planId, nodeId, suggestion, position, titleError, titleInputRef, busy, accepting, onAccept, onDiscard } = props;
  const key = suggestionCardKey(planId, nodeId, suggestion.suggestionId);
  const stored = useSyncExternalStore(inputStore.subscribe, () => inputStore.get(key));
  const values: CardValues = stored === "" ? { title: suggestion.title, objective: suggestion.objective } : (JSON.parse(stored) as CardValues);
  // Only a change is an input of the window; back at the suggestion's text there is nothing left to keep.
  const update = (next: CardValues) =>
    inputStore.set(key, next.title === suggestion.title && next.objective === suggestion.objective ? "" : JSON.stringify(next));

  return (
    <div className="suggestion-card" role="group" aria-label={messages["UI-005.suggestion"](position)}>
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
      <TextField className="field" value={values.objective} onChange={(objective) => update({ ...values, objective })}>
        <Label>{messages["UI-005.objectiveLabel"]}</Label>
        <TextArea rows={2} />
      </TextField>
      <div className="suggestion-card__actions">
        <button type="button" className="button button--danger-text" aria-disabled={busy || undefined} onClick={() => !busy && onDiscard()}>
          {messages["UI-005.discard"]}
        </button>
        {/* A plain button like in UI-006: React Aria's `isPending` does not set `aria-busy`. */}
        <button
          type="button"
          className="button"
          aria-disabled={busy || undefined}
          aria-busy={accepting || undefined}
          data-pending={accepting || undefined}
          onClick={() => !busy && onAccept(values)}
        >
          {!accepting && <Icon name="accept" />}
          {accepting ? messages["UI-005.accepting"] : messages["UI-005.accept"]}
        </button>
      </div>
    </div>
  );
}

/** Text of the banner after a failed accept or discard: MSG-005 for a read-only plan, MSG-004 for a deleted node, else MSG-002. */
function errorText(code: string, details: unknown): string {
  if (code === "plan_read_only") {
    const planTitle = planReadOnlyDetailsSchema.safeParse(details).data?.planTitle;
    if (planTitle !== undefined) return messages["MSG-005"](planTitle);
  }
  if (code === "node_not_found") return messages["MSG-004"];
  const cause = code === "save_failed" ? saveFailedDetailsSchema.safeParse(details).data?.cause : undefined;
  return messages["MSG-002"](messages[`MSG-002.${cause ?? "unknown"}`]);
}
