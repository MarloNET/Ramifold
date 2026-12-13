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
import { ApiError, isNodeNotFound, type ApiClient } from "../../api/api-client";
import { Banner, NodeDeletedBanner, ReadOnlyBanner, type ReadOnlyNotice } from "../../components/Banner";
import { Icon } from "../../components/Icon";
import { ModalDialog } from "../../components/ModalDialog";
import { showToast } from "../../components/ToastRegion";
import { inputStore, suggestionCardKey } from "../../state/input-store";
import { useServerDown } from "../../state/window-store";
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
// "Accept all" (task #127, REQ-039, the primary button): checks all titles first; with one invalid nothing is accepted,
// every invalid title shows its error, the focus goes to the first invalid field and the message "Fix the titles marked
// above to accept all." shows below the cards (A-UX-09); a server `422` the same way. Else one request with all cards in
// the order of the suggestions; the nodes become the last children, and with no suggestion left the panel closes with
// the toast "No suggestions left". While it runs the button shows "Accepting…" and the buttons of the panel are
// disabled. A failed save and a suggestion gone meanwhile are handled as for "Accept".
// "Back to node" (task #125, `SuggestionsToggle`): a text button next to the node title while the node has open
// suggestions and no suggestion request runs for it; it hides the panel and then reads "Show suggestions (n)", which
// shows it again. Hiding discards nothing: the suggestions stay in the instance and changed cards in the inputStore.
// read-only (TechSpec 2.12, UI-005 "Zustand read-only"): while the plan is read-only the banner of the panel shows
// MSG-005, "Accept", "Accept all", "Discard", "Discard all" and "Discard" in the question are `aria-disabled` and do
// nothing; the cards keep their text to read and copy. server-down (TechSpec 2.2, UI-005): the same actions and "Stop"
// are `aria-disabled`, the cards keep their text; MSG-013 stands above the header and in the question.

type CardValues = { title: string; objective: string };
type AcceptEntry = { suggestion: SuggestionDto; values: CardValues };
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
  /** MSG-005 while the plan is read-only, null otherwise. */
  readOnly?: ReadOnlyNotice | null;
}) {
  const { api, planId, nodeId, suggestions, running, onStop, onAccepted, onDiscarded, onSuggestionGone, onPartlyAccepted, readOnly = null } = props;
  /** The suggestion being accepted, or null. */
  const [accepting, setAccepting] = useState<string | null>(null);
  /** An "Accept all" request runs. */
  const [acceptingAll, setAcceptingAll] = useState(false);
  /** "Accept all" found an invalid title: "Fix the titles marked above to accept all." */
  const [fixTitles, setFixTitles] = useState(false);
  /** A discard request runs. */
  const [discarding, setDiscarding] = useState(false);
  /** The question "Discard all suggestions?" is open. */
  const [confirmDiscardAll, setConfirmDiscardAll] = useState(false);
  // Guards against a second request before the state update renders (double click).
  const acceptingRef = useRef(false);
  const [titleErrors, setTitleErrors] = useState<ReadonlyMap<string, ValidationRuleName>>(new Map());
  const [error, setError] = useState<PanelError | null>(null);
  const titleInputs = useRef(new Map<string, HTMLInputElement>());
  /** After a card was accepted: the place of the card whose title gets the focus. */
  const focusPlace = useRef<number | null>(null);
  const serverDown = useServerDown();

  useEffect(() => {
    const place = focusPlace.current;
    if (place === null || suggestions === null) return;
    focusPlace.current = null;
    const next = suggestions[Math.min(place, suggestions.length - 1)];
    if (next !== undefined) titleInputs.current.get(next.suggestionId)?.focus();
  }, [suggestions]);

  /**
   * Shows or clears the title error of the given cards (null: valid) and focuses the first invalid title of them.
   * Returns true if one was invalid.
   */
  const showTitleErrors = (checked: readonly (readonly [suggestionId: string, rule: ValidationRuleName | null])[]): boolean => {
    setTitleErrors((current) => {
      const next = new Map(current);
      for (const [suggestionId, rule] of checked) {
        if (rule === null) next.delete(suggestionId);
        else next.set(suggestionId, rule);
      }
      return next;
    });
    const firstInvalid = checked.find(([, rule]) => rule !== null);
    if (firstInvalid !== undefined) titleInputs.current.get(firstInvalid[0])?.focus();
    return firstInvalid !== undefined;
  };

  /** Checks the titles of the entries on the client (`titleRule`); shows the errors. Returns true if all are valid. */
  const checkTitles = (entries: readonly AcceptEntry[]): boolean =>
    !showTitleErrors(entries.map(({ suggestion, values }) => {
      const checked = titleRule(values.title);
      return [suggestion.suggestionId, checked.valid ? null : checked.rule] as const;
    }));

  /**
   * Sends the entries in their order to `accept`. `place` is the place of a single accepted card, whose successor gets
   * the focus; null for "Accept all".
   */
  const submit = async (entries: readonly AcceptEntry[], place: number | null) => {
    const all = place === null;
    setError(null);
    setFixTitles(false);
    acceptingRef.current = true;
    if (all) setAcceptingAll(true);
    else setAccepting(entries[0]?.suggestion.suggestionId ?? null);
    const clearInputs = (accepted: readonly AcceptEntry[]) => {
      for (const { suggestion } of accepted) inputStore.set(suggestionCardKey(planId, nodeId, suggestion.suggestionId), "");
    };
    try {
      const accepted = await api.post(`/api/plans/${planId}/nodes/${nodeId}/suggestions/accept`, acceptSuggestionsResponseSchema, {
        items: entries.map(({ suggestion, values }) => ({ suggestionId: suggestion.suggestionId, title: values.title, objective: values.objective })),
      });
      clearInputs(entries);
      focusPlace.current = place;
      onAccepted(accepted);
      const [created] = accepted.created;
      if (!all && created !== undefined) showToast(messages["UI-005.added"](created.number, created.title));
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
        const invalid = showTitleErrors(
          entries.map(({ suggestion }, i) => [suggestion.suggestionId, fields.find((field) => field.field === `items[${i}].title`)?.rule ?? null] as const),
        );
        if (all && invalid) setFixTitles(true);
      } else if (code === "suggestion_not_found") {
        onSuggestionGone();
      } else {
        // The first nodes may be created although the save failed (e.g. a stamp afterwards); their suggestions are gone.
        const createdCount = code === "save_failed" ? (saveFailedDetailsSchema.safeParse(details).data?.createdCount ?? 0) : 0;
        if (createdCount > 0) {
          clearInputs(entries.slice(0, createdCount));
          void onPartlyAccepted().then((remaining) => {
            if (remaining?.length === 0) showToast(messages["UI-005.noSuggestionsLeft"]);
          });
        }
        setError({ kind: "message", text: errorText(code, details) });
      }
    } finally {
      acceptingRef.current = false;
      setAccepting(null);
      setAcceptingAll(false);
    }
  };

  const accept = (suggestion: SuggestionDto, values: CardValues, place: number) => {
    if (acceptingRef.current) return;
    const entries = [{ suggestion, values }];
    if (checkTitles(entries)) void submit(entries, place);
  };

  const acceptAll = () => {
    if (suggestions === null || acceptingRef.current) return;
    const entries = suggestions.map((suggestion) => ({
      suggestion,
      values: cardValues(suggestion, inputStore.get(suggestionCardKey(planId, nodeId, suggestion.suggestionId))),
    }));
    if (checkTitles(entries)) void submit(entries, null);
    else setFixTitles(true);
  };

  /** Discards the given suggestions; `place` is the place of a single discarded card, whose successor gets the focus. */
  const discard = async (suggestionIds: string[], place: number | null) => {
    if (acceptingRef.current) return;
    setError(null);
    setFixTitles(false);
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
      if (isNodeNotFound(failure)) {
        setError({ kind: "node-not-found" });
        return;
      }
      if (!(failure instanceof ApiError) || failure.body === null) return;
      setError({ kind: "message", text: errorText(failure.body.error.code, failure.body.error.details) });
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
          <button type="button" className="button" aria-disabled={serverDown || undefined} onClick={() => !serverDown && onStop()}>
            <Icon name="stop" />
            {messages["UI-003.stop"]}
          </button>
        )}
      </div>
    );
  }
  const errorBanner =
    readOnly !== null ? (
      <ReadOnlyBanner {...readOnly} />
    ) : error === null ? null : error.kind === "node-not-found" ? (
      <NodeDeletedBanner />
    ) : (
      <Banner variant="error">{error.text}</Banner>
    );
  if (suggestions === null || suggestions.length === 0) return error === null ? null : errorBanner;
  // Disabled while a request of the panel runs and while the plan is read-only.
  const busy = accepting !== null || acceptingAll || discarding || readOnly !== null || serverDown;
  return (
    <section className="node-section suggestions" aria-labelledby="suggestions-heading">
      <div className="node-section__head">
        <h2 id="suggestions-heading">{messages["UI-005.heading"]}</h2>
        <div className="suggestions__actions">
          <button type="button" className="button" aria-disabled={busy || undefined} onClick={() => !busy && discardAll()}>
            {messages["UI-005.discardAll"]}
          </button>
          <button
            type="button"
            className="button button--primary"
            aria-disabled={busy || undefined}
            aria-busy={acceptingAll || undefined}
            data-pending={acceptingAll || undefined}
            onClick={() => !busy && acceptAll()}
          >
            {!acceptingAll && <Icon name="accept" />}
            {acceptingAll ? messages["UI-005.accepting"] : messages["UI-005.acceptAll"]}
          </button>
        </div>
      </div>
      <p className="suggestions__hint">{messages["UI-005.count"](suggestions.length)}</p>
      {errorBanner}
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
      {fixTitles && <Banner variant="error">{messages["UI-005.fixTitlesToAcceptAll"]}</Banner>}
      {confirmDiscardAll && (
        <ModalDialog
          title={messages["UI-005.discardAllTitle"]}
          onClose={() => setConfirmDiscardAll(false)}
          banner={readOnly === null ? undefined : <ReadOnlyBanner {...readOnly} />}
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

/** "Back to node" while the panel shows, "Show suggestions (n)" while it is hidden (UI-005 Aktionen). */
export function SuggestionsToggle(props: { count: number; hidden: boolean; onToggle: () => void }) {
  const { count, hidden, onToggle } = props;
  return (
    <Button className="button button--text node-header__suggestions" onPress={onToggle}>
      {hidden ? messages["UI-005.showSuggestions"](count) : messages["UI-005.backToNode"]}
    </Button>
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
  const values = cardValues(suggestion, stored);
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

/** Text of the banner after a failed accept or discard: MSG-005 for a read-only plan, else MSG-002. */
function errorText(code: string, details: unknown): string {
  if (code === "plan_read_only") {
    const planTitle = planReadOnlyDetailsSchema.safeParse(details).data?.planTitle;
    if (planTitle !== undefined) return messages["MSG-005"](planTitle);
  }
  const cause = code === "save_failed" ? saveFailedDetailsSchema.safeParse(details).data?.cause : undefined;
  return messages["MSG-002"](messages[`MSG-002.${cause ?? "unknown"}`]);
}
