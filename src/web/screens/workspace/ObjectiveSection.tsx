import { MarkdownView } from "../../components/MarkdownView";
import { messages } from "../../text/messages";

// Block "Objective" in the node area of UI-003 (TechSpec 4.3): the objective of the node as saved; empty: "No
// objective." (UI-003.empty). Shown as Markdown (MarkdownView, REQ-048). After "Edit objective" (UI-006) it shows the
// saved new objective without reloading the node (DER-26-02).

export function ObjectiveSection({ objective }: { objective: string }) {
  return (
    <section className="objective" aria-labelledby="objective-heading">
      <h2 id="objective-heading" className="visually-hidden">
        {messages["UI-003.objective"]}
      </h2>
      {objective === "" ? (
        <p className="empty-text">{messages["UI-003.noObjective"]}</p>
      ) : (
        <MarkdownView text={objective} />
      )}
    </section>
  );
}
