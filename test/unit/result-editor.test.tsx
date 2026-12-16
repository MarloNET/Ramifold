import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ApiClient } from "../../src/web/api/api-client";
import type { ReadOnlyNotice } from "../../src/web/components/Banner";
import { ResultEditor } from "../../src/web/screens/workspace/ResultEditor";
import type { ResultEdit } from "../../src/web/state/input-store";
import { windowStore } from "../../src/web/state/window-store";

// UI-004.disabled (TechSpec 2.10 "UI-004 während der Anfrage", 2.16; DER-60-01, DER-60-05, DER-60-06): while a summary of
// the node runs, the field is only readable, the four actions are aria-disabled and the running indicator banner stands
// instead of the draft notice, with "Stop" only when the view gets `onStop`. read-only keeps "Stop" usable; server-down
// drops the banner and shows the draft notice as before the request. Static render without DOM (no axe here; axe runs
// in the E2E tests). The window store is the module's own: server-down is final, so those tests come last.

const PLAN_ID = "01JDQ7Z8M3A6Y2W4X5V7T9R4P1";
const NODE = { id: "01JDQ7Z8M3A6Y2W4X5V7T9R4N2", number: "2", title: "Retrieval" };
const EDIT: ResultEdit = { text: "Hybrid-Suche, überarbeitet", basis: "saved", aiDraftId: null, originalText: "Hybrid-Suche" };
const READ_ONLY: ReadOnlyNotice = { planTitle: "Eigenes produktives RAG", affected: null };
const RUNNING_TEXT = "AI request running in 2 Retrieval. A summary is being created. The draft stays untouched until it arrives.";
const noop = () => undefined;

function render(props: { onStop?: (() => void) | null; readOnly?: ReadOnlyNotice | null; edit?: ResultEdit } = {}) {
  return renderToStaticMarkup(
    <ResultEditor
      api={{} as ApiClient}
      planId={PLAN_ID}
      node={NODE}
      saved={null}
      aiDraft={null}
      edit={props.edit ?? EDIT}
      onOwnRequestSubmitting={noop}
      onSaved={noop}
      onClose={noop}
      onStop={props.onStop ?? null}
      summaryFailure={null}
      readOnly={props.readOnly ?? null}
    />,
  );
}

/** The opening tag of the button with the visible text `name`. */
function buttonTag(html: string, name: string): string {
  const match = new RegExp(`<button[^>]*>(?:(?!</button>).)*${name}</button>`).exec(html);
  if (match === null) throw new Error(`no button ${name}`);
  return match[0].slice(0, match[0].indexOf(">") + 1);
}

function statusBanners(html: string): string[] {
  return [...html.matchAll(/<div class="banner" data-variant="([a-z]+)" role="status">/g)].map((m) => m[1]!);
}

const ACTIONS = ["Summarize with AI", "Discard draft", "Save as concept", "Save as fixed plan"];

describe("ResultEditor without a running summary (UI-004.default)", () => {
  it("shows the draft notice and editable actions", () => {
    const html = render({ onStop: noop });
    expect(html).toContain("Unsaved changes");
    expect(html).not.toContain(RUNNING_TEXT);
    expect(html).not.toContain(">Stop<");
    expect(html).not.toContain("aria-readonly");
    for (const name of ACTIONS) expect(buttonTag(html, name)).not.toContain("aria-disabled");
  });
});

describe("ResultEditor while an own summary of the node runs (UI-004.disabled)", () => {
  it("DER-60-01: running banner with Stop instead of the draft notice; field read-only; the four actions aria-disabled", () => {
    windowStore.ownRequestStarted("01JDQ7Z8M3A6Y2W4X5V7T9R4Q1", { kind: "summarize", planId: PLAN_ID, nodeId: NODE.id });
    const html = render({ onStop: noop });
    expect(statusBanners(html)).toEqual(["running"]);
    expect(html).toContain('data-icon="ai-running"');
    expect(html).toContain(RUNNING_TEXT);
    expect(html).not.toContain("Unsaved changes");
    expect(buttonTag(html, "Stop")).not.toContain("aria-disabled");
    expect(html).toContain('data-icon="stop"');
    expect(html).toMatch(/<textarea[^>]*aria-readonly="true"/);
    expect(html).toMatch(/<textarea[^>]*readOnly=""/);
    expect(html).toContain("Hybrid-Suche, überarbeitet");
    for (const name of ACTIONS) expect(buttonTag(html, name)).toContain('aria-disabled="true"');
  });

  it("DER-60-01: without onStop (not the requesting window) the banner has no Stop", () => {
    const html = render({ onStop: null });
    expect(html).toContain(RUNNING_TEXT);
    expect(html).not.toContain(">Stop<");
  });

  it("DER-60-06: read-only keeps Stop usable (not aria-disabled); the actions stay aria-disabled", () => {
    const html = render({ onStop: noop, readOnly: READ_ONLY });
    expect(buttonTag(html, "Stop")).not.toContain("aria-disabled");
    for (const name of ACTIONS) expect(buttonTag(html, name)).toContain('aria-disabled="true"');
  });

  it("DER-60-05: server-down drops the banner (no disabled Stop) and shows the draft notice as before the request, in its variant", () => {
    windowStore.setServerDown();
    expect(windowStore.summaryRunningIn(PLAN_ID, NODE.id)).toBe(true);
    const html = render({ onStop: noop });
    expect(html).not.toContain(RUNNING_TEXT);
    expect(html).not.toContain(">Stop<");
    expect(statusBanners(html)).toEqual(["info"]);
    expect(html).toContain("Unsaved changes");
    expect(render({ onStop: noop, edit: { ...EDIT, basis: "ai_draft", aiDraftId: "d1" } })).toContain("AI draft, not saved yet");
    expect(render({ onStop: noop, edit: { ...EDIT, basis: "empty" } })).toContain("New result, not saved yet");
    expect(html).toMatch(/<textarea[^>]*aria-readonly="true"/);
    expect(html).toContain("Hybrid-Suche, überarbeitet");
    for (const name of ACTIONS) expect(buttonTag(html, name)).toContain('aria-disabled="true"');
  });
});
