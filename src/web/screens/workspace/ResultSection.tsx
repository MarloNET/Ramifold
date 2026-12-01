import type { Ref } from "react";
import type { NodeDetailDto } from "../../../shared/api-schemas";
import { Banner } from "../../components/Banner";
import { Icon } from "../../components/Icon";
import { MarkdownView } from "../../components/MarkdownView";
import { StatusBadge } from "../../components/StatusBadge";
import { messages } from "../../text/messages";

// Section "Result" of UI-003 (TechSpec 2.5 "Zustandsabbildung"): status pill with symbol and word, the action "Edit
// result" (`pencil`, opens UI-004) and the content of the current version; without a version "No result yet." with the
// pill "No result yet" (UI-003.empty). The content as Markdown (MarkdownView, REQ-048). Above the head the backflow note
// (REQ-046) as info banner with the children from `backflow` (singular or plural text); the server computes it on
// every load, so it disappears once the node's result is saved again. AI draft and the result lock follow with their
// tasks.

export function ResultSection(props: {
  result: NodeDetailDto["result"];
  backflow: NodeDetailDto["backflow"];
  onEditResult: () => void;
  /** "Edit result", so that the focus can return to it when the editor closes (UI-004 "Discard draft"). */
  editResultRef?: Ref<HTMLButtonElement>;
}) {
  const { result, backflow, onEditResult, editResultRef } = props;
  return (
    <section className="node-section" aria-labelledby="result-heading">
      {backflow.length > 0 && <Banner variant="info">{messages["UI-003.backflow"](backflow)}</Banner>}
      <div className="node-section__head">
        <h2 id="result-heading">{messages["UI-003.result"]}</h2>
        <StatusBadge kind={result?.status ?? "open"} />
        <div className="node-section__actions">
          <button type="button" className="button" ref={editResultRef} onClick={onEditResult}>
            <Icon name="edit-result" />
            {messages["UI-003.editResult"]}
          </button>
        </div>
      </div>
      {result === null ? (
        <p className="result-empty">{messages["UI-003.noResult"]}</p>
      ) : (
        <div className="result-content">
          <MarkdownView text={result.content} />
        </div>
      )}
    </section>
  );
}
