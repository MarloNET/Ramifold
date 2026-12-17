import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ModalDialog } from "../../src/web/components/ModalDialog";
import { ReplaceDraftDialog } from "../../src/web/screens/workspace/ReplaceDraftDialog";

// UI-010 variant "Replace with the chat answer?" (task #346, DER-345-01; TechSpec 2.17 "Zustandsabbildung") as component
// test (TechSpec 6 "Komponententest (Begriff)", N-34): the statically rendered wording, the role and the read-only state.
// React Aria's Modal renders nothing without a DOM, so ModalDialog is replaced by its role rule (alert dialog with a head
// symbol); initial focus, Esc and focus trap are checked in E2E (test/e2e/replace-chat-answer.spec.ts, F-ADO-04).

vi.mock("../../src/web/components/ModalDialog", () => ({
  ModalDialog: (props: Parameters<typeof ModalDialog>[0]) => (
    <div role={props.headIcon === undefined ? "dialog" : "alertdialog"} data-size={props.size} data-icon={props.headIcon?.icon} data-tone={props.headIcon?.tone}>
      <h2>{props.title}</h2>
      {props.banner}
      {props.children}
      <footer>{props.footer}</footer>
    </div>
  ),
}));

const node = { number: "2.2", title: "Embedding-Modell" };
const render = (readOnly: Parameters<typeof ReplaceDraftDialog>[0]["readOnly"] = null) =>
  renderToStaticMarkup(<ReplaceDraftDialog variant="adopt" node={node} readOnly={readOnly} onKeep={() => undefined} onReplace={() => undefined} />);

describe("ReplaceDraftDialog variant adopt (UI-010 Replace with the chat answer?)", () => {
  it("DER-345-01: alert dialog of size S with the warning symbol, title, text and the two buttons in this order", () => {
    const html = render();
    expect(html).toMatch(/^<div role="alertdialog" data-size="s" data-icon="warning" data-tone="status-concept">/);
    expect(html).toContain("<h2>Replace the unsaved changes?</h2>");
    expect(html).toContain(
      ">2.2 Embedding-Modell has unsaved changes or an unsaved AI draft. If you continue, the chat answer replaces them in the editor. Nothing is saved yet.</p>",
    );
    expect(html).toMatch(/<footer><button[^>]*>Keep my changes<\/button><button[^>]*class="button button--primary"[^>]*>Replace with chat answer<\/button><\/footer>/);
    // No summary wording and no summary symbol on the primary button.
    expect(html).not.toContain("Summarize");
    expect(html).not.toContain('data-icon="summarize"');
    expect(html).not.toContain("aria-disabled");
  });

  it("read-only: MSG-005 in the dialog, Replace with chat answer aria-disabled, Keep my changes stays active", () => {
    const html = render({ planTitle: "Eigenes produktives RAG", affected: null });
    expect(html).toContain("Eigenes produktives RAG");
    expect(html).toMatch(/<button[^>]*aria-disabled="true"[^>]*>Replace with chat answer<\/button>/);
    expect(html).not.toMatch(/<button[^>]*aria-disabled="true"[^>]*>Keep my changes/);
  });

  it("the summary variant keeps its wording", () => {
    const html = renderToStaticMarkup(<ReplaceDraftDialog node={node} onKeep={() => undefined} onReplace={() => undefined} />);
    expect(html).toContain("<h2>Replace the unsaved draft?</h2>");
    expect(html).toContain(">Keep my draft</button>");
    expect(html).toContain("Summarize and replace");
  });
});
