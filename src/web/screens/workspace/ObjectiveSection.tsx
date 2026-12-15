import { useId, useState } from "react";
import { MarkdownView } from "../../components/MarkdownView";
import { messages } from "../../text/messages";

// Objective in the node header of UI-003 (TechSpec 2.19 "Knotenkopf", 4.3): the objective of the node as saved, one
// line with "more"; "more" expands it in place as Markdown (MarkdownView, REQ-048) at full length, then "less"
// (`aria-expanded`). Empty: "No objective." without "more" (UI-003.empty). After "Edit objective" (UI-006) it shows the
// saved new objective without reloading the node (DER-26-02).

export function ObjectiveSection({ objective }: { objective: string }) {
  const [expanded, setExpanded] = useState(false);
  const contentId = useId();
  return (
    <section className="objective" aria-labelledby="objective-heading" data-expanded={expanded}>
      <h2 id="objective-heading" className="visually-hidden">
        {messages["UI-003.objective"]}
      </h2>
      {objective === "" ? (
        <p className="empty-text">{messages["UI-003.noObjective"]}</p>
      ) : (
        <>
          <div id={contentId} className="objective__text">
            <MarkdownView text={objective} />
          </div>
          <button
            type="button"
            className="button button--text objective__more"
            aria-expanded={expanded}
            aria-controls={contentId}
            onClick={() => setExpanded((open) => !open)}
          >
            {messages[expanded ? "UI-003.objectiveLess" : "UI-003.objectiveMore"]}
          </button>
        </>
      )}
    </section>
  );
}
