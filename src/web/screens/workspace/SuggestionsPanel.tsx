import { useSyncExternalStore } from "react";
import { Input, Label, TextArea, TextField } from "react-aria-components";
import type { SuggestionDto } from "../../../shared/api-schemas";
import type { AiRequestInfo } from "../../../shared/sse-events";
import { Icon } from "../../components/Icon";
import { inputStore, suggestionCardKey } from "../../state/input-store";
import { messages } from "../../text/messages";

// UI-005 sub-item suggestions (TechSpec 2.9, screen.md UI-005). loading: while a suggestion request runs for the node,
// the status "AI request running in <Nr> <Titel>" with "Stop" in the requesting window (Should); the panel appears only
// once suggestions are there. default: section "Suggested sub-items" with the count text and one card per suggestion
// in the order of the AI (`role="group"`, "Suggestion <n>") with the fields "Title (required)" and "Objective", filled
// with the suggestion. Changed fields are inputs of this window (inputStore) until the card is accepted or discarded.
// Accept, Discard, their "all" variants, the title check and "Back to node" follow with their tasks.

type CardValues = { title: string; objective: string };

export function SuggestionsPanel(props: {
  planId: string;
  nodeId: string;
  suggestions: readonly SuggestionDto[] | null;
  /** The running suggestion request of this node, or null. */
  running: AiRequestInfo | null;
  /** Only in the requesting window: ends the running request. */
  onStop: (() => void) | null;
}) {
  const { planId, nodeId, suggestions, running, onStop } = props;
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
  if (suggestions === null || suggestions.length === 0) return null;
  return (
    <section className="node-section suggestions" aria-labelledby="suggestions-heading">
      <div className="node-section__head">
        <h2 id="suggestions-heading">{messages["UI-005.heading"]}</h2>
      </div>
      <p className="suggestions__hint">{messages["UI-005.count"](suggestions.length)}</p>
      {suggestions.map((suggestion, index) => (
        <SuggestionCard key={suggestion.suggestionId} planId={planId} nodeId={nodeId} suggestion={suggestion} position={index + 1} />
      ))}
    </section>
  );
}

function SuggestionCard(props: { planId: string; nodeId: string; suggestion: SuggestionDto; position: number }) {
  const { planId, nodeId, suggestion, position } = props;
  const key = suggestionCardKey(planId, nodeId, suggestion.suggestionId);
  const stored = useSyncExternalStore(inputStore.subscribe, () => inputStore.get(key));
  const values: CardValues = stored === "" ? { title: suggestion.title, objective: suggestion.objective } : (JSON.parse(stored) as CardValues);
  // Only a change is an input of the window; back at the suggestion's text there is nothing left to keep.
  const update = (next: CardValues) =>
    inputStore.set(key, next.title === suggestion.title && next.objective === suggestion.objective ? "" : JSON.stringify(next));

  return (
    <div className="suggestion-card" role="group" aria-label={messages["UI-005.suggestion"](position)}>
      <TextField className="field" value={values.title} onChange={(title) => update({ ...values, title })}>
        <Label>{messages["UI-005.titleLabel"]}</Label>
        <Input />
      </TextField>
      <TextField className="field" value={values.objective} onChange={(objective) => update({ ...values, objective })}>
        <Label>{messages["UI-005.objectiveLabel"]}</Label>
        <TextArea rows={2} />
      </TextField>
    </div>
  );
}
