import { useEffect, useId, useState } from "react";
import { Button } from "react-aria-components";
import { contextPreviewSchema, type ContextPreviewDto } from "../../../shared/api-schemas";
import type { ApiClient } from "../../api/api-client";
import { Icon } from "../../components/Icon";
import { ModalDialog } from "../../components/ModalDialog";
import { messages } from "../../text/messages";

// UI-008 show context (docs/ux/screens/UI-008-context/screen.md, TechSpec 2.8): side panel as a modal dialog with the
// title "Context for <Nr> <Titel>", the hint, and the context text in a read-only, keyboard-focusable, scrollable area
// (monospace, `tabindex="0"`, named by the title). Above it the outline of the whole plan in an area of the same kind,
// with whether it goes with the next request (#527); between them the node's own result, likewise (#546), and the
// referenced nodes, only if they go with it (#534).
// Every opening loads GET …/context anew (the text is built on every call): "Loading
// context…" while it runs (UI-008.loading), the text (UI-008.default), or on any failure the error text with the symbol
// `error` in the colour `error` in the area, no banner (UI-008.error, AL-07). "Close", "x" and ESC
// close; the focus returns to "Show context" (ModalDialog). No copy button.

type ContextState = { kind: "loading" } | { kind: "default"; preview: ContextPreviewDto } | { kind: "error" };

export function ContextPanel(props: {
  api: ApiClient;
  planId: string;
  node: { id: string; number: string | null; title: string };
  onClose: () => void;
}) {
  const { api, planId, node, onClose } = props;
  const [state, setState] = useState<ContextState>({ kind: "loading" });
  const hintId = useId();
  const title = messages["UI-008.title"](node.number, node.title);

  useEffect(() => {
    let current = true;
    api.get(`/api/plans/${planId}/nodes/${node.id}/context`, contextPreviewSchema).then(
      (preview) => current && setState({ kind: "default", preview }),
      () => current && setState({ kind: "error" }),
    );
    return () => {
      current = false;
    };
  }, [api, planId, node.id]);

  return (
    <ModalDialog
      title={title}
      variant="panel"
      focusTitle
      showClose
      describedBy={hintId}
      onClose={onClose}
      footer={
        <Button className="button button--primary" onPress={onClose}>
          {messages["UI-008.close"]}
        </Button>
      }
    >
      <p id={hintId} className="context-panel__hint">
        {messages["UI-008.hint"]}
      </p>
      {state.kind === "default" && (
        <>
          <h3 className="context-panel__heading">{messages["UI-008.outline"]}</h3>
          <p className="context-panel__hint">{messages[state.preview.outline.sent ? "UI-008.outlineSent" : "UI-008.outlineKnown"]}</p>
          <pre className="context-panel__outline" tabIndex={0} role="region" aria-label={messages["UI-008.outline"]}>
            {state.preview.outline.text}
          </pre>
          <h3 className="context-panel__heading">{messages["UI-008.currentResult"]}</h3>
          <p className="context-panel__hint">{messages[state.preview.currentResult.sent ? "UI-008.outlineSent" : "UI-008.outlineKnown"]}</p>
          <pre className="context-panel__result" tabIndex={0} role="region" aria-label={messages["UI-008.currentResult"]}>
            {state.preview.currentResult.text}
          </pre>
          {state.preview.references !== null && (
            <>
              <h3 className="context-panel__heading">{messages["UI-008.references"]}</h3>
              <p className="context-panel__hint">{messages["UI-008.outlineSent"]}</p>
              <pre className="context-panel__outline" tabIndex={0} role="region" aria-label={messages["UI-008.references"]}>
                {state.preview.references}
              </pre>
            </>
          )}
          <h3 className="context-panel__heading">{messages["UI-008.context"]}</h3>
        </>
      )}
      <pre
        className="context-panel__text"
        tabIndex={0}
        role="region"
        aria-label={title}
        aria-busy={state.kind === "loading" || undefined}
        data-state={state.kind}
      >
        {state.kind === "loading" && messages["UI-008.loading"]}
        {state.kind === "default" && state.preview.text}
        {state.kind === "error" && (
          <span className="context-panel__error">
            <Icon name="error" />
            {messages["UI-008.error"]}
          </span>
        )}
      </pre>
    </ModalDialog>
  );
}
