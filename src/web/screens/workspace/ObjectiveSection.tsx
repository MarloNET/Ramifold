import { messages } from "../../text/messages";

// Block "Objective" in the node area of UI-003 (TechSpec 4.3): the objective of the node as saved; empty: "No
// objective." (UI-003.empty). Shown as plain text until the Markdown view of task #89.

export function ObjectiveSection({ objective }: { objective: string }) {
  return (
    <section className="objective" aria-labelledby="objective-heading">
      <h2 id="objective-heading" className="visually-hidden">
        {messages["UI-003.objective"]}
      </h2>
      {objective === "" ? (
        <p className="empty-text">{messages["UI-003.noObjective"]}</p>
      ) : (
        <p className="plain-text">{objective}</p>
      )}
    </section>
  );
}
