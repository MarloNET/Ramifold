import type { NodeDetailDto } from "../../../shared/api-schemas";
import { StatusBadge } from "../../components/StatusBadge";
import { messages } from "../../text/messages";

// Section "Result" of UI-003 (TechSpec 2.5 "Zustandsabbildung"): status pill and the content of the current version;
// without a version "No result yet." with the pill "No result yet" (UI-003.empty). Display only; editing, backflow
// banner, AI draft and the Markdown view follow with their tasks (#89, #90).

export function ResultSection({ result }: { result: NodeDetailDto["result"] }) {
  return (
    <section className="node-section" aria-labelledby="result-heading">
      <div className="node-section__head">
        <h2 id="result-heading">{messages["UI-003.result"]}</h2>
        <StatusBadge kind={result?.status ?? "open"} />
      </div>
      {result === null ? (
        <p className="result-empty">{messages["UI-003.noResult"]}</p>
      ) : (
        <div className="result-content plain-text">{result.content}</div>
      )}
    </section>
  );
}
