import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ApiClient } from "../../src/web/api/api-client";
import type { ModalDialog } from "../../src/web/components/ModalDialog";
import { ResultEditor } from "../../src/web/screens/workspace/ResultEditor";
import type { ResultEdit } from "../../src/web/state/input-store";
import { windowStore } from "../../src/web/state/window-store";
import { messages } from "../../src/web/text/messages";

// States of UI-004 (task #356) as rendered by ResultEditor. React Aria's Modal and the layout tier need a browser, so
// both are replaced here; focus, tabs and keyboard are covered by test/e2e/result-dialog.spec.ts.

vi.mock("../../src/web/components/ModalDialog", () => ({
  ModalDialog: (props: Parameters<typeof ModalDialog>[0]) => (
    <div role="dialog" data-size={props.size}>
      <h2>{props.title}</h2>
      {props.headDetails}
      {props.banner}
      {props.children}
      <footer>{props.footer}</footer>
    </div>
  ),
}));
vi.mock("../../src/web/state/layout-tier", () => ({ useLayoutTier: () => "wide" }));

const PLAN = "01JDQ7Z8M3A6Y2W4X5V7T9R1P0";
const NODE = { id: "01JDQ7Z8M3A6Y2W4X5V7T9R1N2", number: "2.2", title: "Embedding-Modell" };
// The test process runs in its own time zone; the expected time is formatted the same way.
const AT = "2026-12-14T09:31:00.000Z";
const TIME = new Date(AT).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const SAVED = { versionId: "01JDQ7Z8M3A6Y2W4X5V7T9R1V1", status: "concept" as const, content: "## Gespeichert", savedAt: AT };
const EDIT: ResultEdit = { text: "Geändert", basis: "saved", aiDraftId: null, originalText: SAVED.content };

type Props = Parameters<typeof ResultEditor>[0];
const render = (props: Partial<Props>) =>
  renderToStaticMarkup(
    <ResultEditor
      api={{} as ApiClient}
      planId={PLAN}
      node={NODE}
      mode="edit"
      saved={SAVED}
      backflow={[]}
      resultLock="mine"
      aiDraft={null}
      edit={EDIT}
      summaryFailure={null}
      onStop={null}
      readOnly={null}
      onEdit={() => Promise.resolve()}
      onCheckLock={() => Promise.resolve("free")}
      onOwnRequestSubmitting={() => undefined}
      onSaved={() => undefined}
      onDiscarded={() => undefined}
      onClose={() => undefined}
      {...props}
    />,
  );

/** The buttons of the foot in tab order, with "(disabled)" for `aria-disabled`. */
const foot = (html: string) =>
  [.../<footer>([\s\S]*)<\/footer>/.exec(html)![1]!.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].map(
    ([, attributes, content]) => content!.replace(/<[^>]+>/g, "") + (attributes!.includes('aria-disabled="true"') ? " (disabled)" : ""),
  );

const running = { requestId: "R", planId: PLAN, nodeId: NODE.id, nodeNumber: "2.2", nodeTitle: "Embedding-Modell", kind: "summarize" as const };
afterEach(() =>
  windowStore.aiRequestFinished({ requestId: "R", planId: PLAN, nodeId: NODE.id, kind: "summarize", outcome: "failed", cause: "network", saved: false, reason: null }),
);

describe("ResultEditor in read mode (DER-355-02)", () => {
  it("UI-004.default: size l, node, saved status, Saved <time>, backflow, text; Summarize with AI, Close, Edit", () => {
    const html = render({ mode: "read", edit: null, backflow: [{ nodeId: "c", number: "2.2.1", title: "Kosten" }] });
    expect(html).toContain('data-size="l"><h2>Result</h2>');
    expect(html).toContain("2.2 Embedding-Modell");
    expect(html).toContain(">Concept</span>");
    expect(html).toContain(`Saved ${TIME}`);
    expect(html).toContain("Child 2.2.1 Kosten was fixed after this result was last saved.");
    expect(html).toContain("<h2>Gespeichert</h2>");
    expect(html).not.toContain(messages["UI-003.draftInThisWindow"]);
    expect(foot(html)).toEqual(["Summarize with AI", "Close", "Edit"]);
  });

  it("with an edit of this window: the saved text, above it the notice with Continue editing", () => {
    const html = render({ mode: "read" });
    expect(html.indexOf("You have unsaved changes to this result.")).toBeLessThan(html.indexOf("Gespeichert"));
    expect(html).toContain(">Continue editing</button>");
    expect(html).not.toContain("Geändert");
  });

  it("UI-004.empty: No result yet. with Edit", () => {
    const html = render({ mode: "read", edit: null, saved: null });
    expect(html).toContain("No result yet.</p>");
    expect(foot(html)).toContain("Edit");
  });

  it("UI-004.permission: MSG-011, being edited in another window, Edit and Summarize with AI disabled", () => {
    const html = render({ mode: "read", edit: null, resultLock: "other_window" });
    expect(html).toContain(messages["MSG-011"]);
    expect(html).toContain("being edited in another window");
    expect(foot(html)).toEqual(["Summarize with AI (disabled)", "Close", "Edit (disabled)"]);
  });

  it("while a summary of the node runs Edit and Summarize with AI are disabled", () => {
    windowStore.aiRequestStarted(running);
    expect(foot(render({ mode: "read", edit: null }))).toEqual(["Summarize with AI (disabled)", "Close", "Edit (disabled)"]);
  });
});

describe("ResultEditor in edit mode", () => {
  it.each([
    ["Unsaved changes", EDIT, SAVED],
    ["AI draft, not saved yet", { ...EDIT, basis: "ai_draft", aiDraftId: "D" }, SAVED],
    ["New result, not saved yet", { ...EDIT, basis: "empty", originalText: "" }, null],
  ] as const)("UI-004.default: the mark %s with the symbol draft, role status", (mark, edit, saved) => {
    const html = render({ edit, saved });
    expect(html).toMatch(new RegExp(`role="status"><svg[^>]*data-icon="draft"[\\s\\S]*?</svg>${mark}</span>`));
    expect(html).toContain("<h2>Edit result</h2>");
    expect(html).not.toContain("Started from the message");
    expect(foot(html)).toEqual(["Summarize with AI", "Discard draft", "Close", "Save as concept", "Save as fixed plan"]);
  });

  it.each([SAVED, null])("DER-342-02: after Use in result Unsaved changes and Started from the message of <time>, also without a result", (saved) => {
    const html = render({ saved, edit: { ...EDIT, basis: saved === null ? "empty" : "saved", adoptedFrom: { messageId: "M", at: AT }, appendedFirstLine: null } });
    expect(html).toContain("Unsaved changes");
    expect(html).not.toContain("New result, not saved yet");
    expect(html).toContain(`Started from the message of ${TIME}`);
  });

  const lockedFoot = ["Summarize with AI (disabled)", "Discard draft (disabled)", "Close", "Save as concept (disabled)", "Save as fixed plan (disabled)"];

  it("UI-004.disabled: while a summary of the node runs the field is only readable, only Close is active", () => {
    windowStore.aiRequestStarted(running);
    const html = render({});
    expect(html).toMatch(/<textarea[^>]*readOnly=""/);
    expect(foot(html)).toEqual(lockedFoot);
  });

  it("UI-004.read-only: MSG-005, the field only readable, only Close is active", () => {
    const html = render({ readOnly: { planTitle: "Plan", affected: null } });
    expect(html).toContain("was changed outside Ramifold");
    expect(html).toMatch(/<textarea[^>]*readOnly=""/);
    expect(foot(html)).toEqual(lockedFoot);
  });

  it("UI-004.error: MSG-016 of a failed summary, and MSG-004 when the node was deleted", () => {
    expect(render({ summaryFailure: { planId: PLAN, nodeId: NODE.id, cause: "network", reason: null } })).toContain('role="alert"');
    expect(render({ summaryFailure: { planId: PLAN, nodeId: NODE.id, cause: null, reason: "node_deleted" } })).toContain(messages["MSG-004"]);
  });
});

/** The opening tag of the button with the visible text `name`. */
function buttonTag(html: string, name: string): string {
  const match = new RegExp(`<button[^>]*>(?:(?!</button>).)*${name}</button>`).exec(html);
  if (match === null) throw new Error(`no button ${name}`);
  return match[0].slice(0, match[0].indexOf(">") + 1);
}
const statusBanners = (html: string) => [...html.matchAll(/<div class="banner" data-variant="([a-z]+)" role="status">/g)].map((m) => m[1]!);
const RUNNING_TEXT = "AI request running in 2.2 Embedding-Modell. A summary is being created. The draft stays untouched until it arrives.";
const ACTIONS = ["Summarize with AI", "Discard draft", "Save as concept", "Save as fixed plan"];
const noop = () => undefined;

// UI-004.read-running (task #357, DER-355-06; TechSpec 2.10 "UI-004 im Lesen-Modus während der Anfrage", AL-22): the
// running indicator of the section "Result" at the top of the dialog, above the text.
describe("ResultEditor in read mode while a summary of the node runs (UI-004.read-running)", () => {
  const READ_RUNNING_TEXT = "AI request running in 2.2 Embedding-Modell. A summary is being created. The saved result stays untouched until it arrives.";
  const describedBy = (tag: string) => /aria-describedby="([^"]+)"/.exec(tag)?.[1];

  it("without a running summary: no running indicator, Edit without a description", () => {
    const html = render({ mode: "read", edit: null, onStop: noop });
    expect(html).not.toContain("AI request running");
    expect(html).not.toContain(">Stop<");
    expect(buttonTag(html, "Edit")).not.toContain("aria-describedby");
  });

  it("DER-355-06: with onStop the banner running with Stop above the saved text; Edit and Summarize with AI aria-disabled, described by the indicator", () => {
    windowStore.aiRequestStarted(running);
    const html = render({ mode: "read", edit: null, onStop: noop });
    expect(statusBanners(html)).toEqual(["running"]);
    expect(html).toMatch(new RegExp(`<span id="([^"]+)">${READ_RUNNING_TEXT.replace(/\./g, "\\.")}</span><button type="button" class="button"><svg[^>]*data-icon="stop"`));
    expect(html.indexOf(READ_RUNNING_TEXT)).toBeLessThan(html.indexOf("<h2>Gespeichert</h2>"));
    const id = /<span id="([^"]+)">AI request running/.exec(html)![1];
    for (const name of ["Edit", "Summarize with AI"]) {
      expect(buttonTag(html, name)).toContain('aria-disabled="true"');
      expect(describedBy(buttonTag(html, name))).toBe(id);
    }
    expect(buttonTag(html, "Close")).not.toContain("aria-disabled");
    expect(html).not.toContain("<textarea");
  });

  it("DER-355-06: without onStop (another window) the short form of UI-003.summarizing without Stop", () => {
    windowStore.aiRequestStarted(running);
    const html = render({ mode: "read", edit: null, onStop: null });
    expect(html).toMatch(/<p class="ai-running-indicator" role="status" id="([^"]+)"><svg[^>]*data-icon="ai-running"[\s\S]*?AI request running in 2\.2 Embedding-Modell<\/p>/);
    expect(html).not.toContain("A summary is being created");
    expect(html).not.toContain(">Stop<");
    const id = /<p class="ai-running-indicator" role="status" id="([^"]+)"/.exec(html)![1];
    for (const name of ["Edit", "Summarize with AI"]) expect(describedBy(buttonTag(html, name))).toBe(id);
  });

  it("DER-355-06: read-only keeps Stop usable; with an edit of this window the notice with Continue editing stays", () => {
    windowStore.aiRequestStarted(running);
    const html = render({ mode: "read", onStop: noop, readOnly: { planTitle: "Plan", affected: null } });
    expect(buttonTag(html, "Stop")).not.toContain("aria-disabled");
    expect(html).toContain("You have unsaved changes to this result.");
    expect(html).toContain(">Continue editing</button>");
  });
});

// UI-004.disabled (TechSpec 2.10 "UI-004 während der Anfrage"; task #133). The window store is the module's own and
// server-down is final, so that test comes last.
describe("ResultEditor in edit mode while a summary of the node runs (UI-004.disabled)", () => {
  it("without a running summary: the mark, no banner, no Stop, no aria-readonly", () => {
    const html = render({ onStop: noop });
    expect(html).toContain("Unsaved changes");
    expect(html).not.toContain(RUNNING_TEXT);
    expect(html).not.toContain(">Stop<");
    expect(html).not.toContain("aria-readonly");
    for (const name of ACTIONS) expect(buttonTag(html, name)).not.toContain("aria-disabled");
  });

  it("DER-60-01: running banner with Stop instead of the mark; field read-only; the four actions aria-disabled", () => {
    windowStore.aiRequestStarted(running);
    const html = render({ onStop: noop });
    expect(statusBanners(html)).toEqual(["running"]);
    expect(html).toContain('data-icon="ai-running"');
    expect(html).toContain(RUNNING_TEXT);
    expect(html).not.toContain("Unsaved changes");
    expect(buttonTag(html, "Stop")).not.toContain("aria-disabled");
    expect(html).toContain('data-icon="stop"');
    expect(html).toMatch(/<textarea[^>]*aria-readonly="true"/);
    expect(html).toMatch(/<textarea[^>]*readOnly=""/);
    expect(html).toContain("Geändert");
    for (const name of ACTIONS) expect(buttonTag(html, name)).toContain('aria-disabled="true"');
  });

  it("DER-60-01: without onStop (not the requesting window) the banner has no Stop", () => {
    windowStore.aiRequestStarted(running);
    const html = render({ onStop: null });
    expect(html).toContain(RUNNING_TEXT);
    expect(html).not.toContain(">Stop<");
  });

  it("DER-60-06: read-only keeps Stop usable (not aria-disabled); the actions stay aria-disabled", () => {
    windowStore.aiRequestStarted(running);
    const html = render({ onStop: noop, readOnly: { planTitle: "Plan", affected: null } });
    expect(buttonTag(html, "Stop")).not.toContain("aria-disabled");
    for (const name of ACTIONS) expect(buttonTag(html, name)).toContain('aria-disabled="true"');
  });

  it("DER-60-05: server-down drops the banner (no disabled Stop) and shows the mark as before the request, in its variant", () => {
    windowStore.aiRequestStarted(running);
    windowStore.setServerDown();
    expect(windowStore.summaryRunningIn(PLAN, NODE.id)).toBe(true);
    const html = render({ onStop: noop });
    expect(html).not.toContain(RUNNING_TEXT);
    expect(html).not.toContain(">Stop<");
    expect(statusBanners(html)).toEqual([]);
    expect(html).toContain("Unsaved changes");
    expect(render({ onStop: noop, edit: { ...EDIT, basis: "ai_draft", aiDraftId: "d1" } })).toContain("AI draft, not saved yet");
    expect(render({ onStop: noop, edit: { ...EDIT, basis: "empty" } })).toContain("New result, not saved yet");
    expect(html).toMatch(/<textarea[^>]*aria-readonly="true"/);
    expect(html).toContain("Geändert");
    for (const name of ACTIONS) expect(buttonTag(html, name)).toContain('aria-disabled="true"');
    // UI-004.read-running (DER-355-06): no running indicator in read mode either, Edit stays disabled.
    for (const onStop of [noop, null]) {
      const read = render({ mode: "read", edit: null, onStop });
      expect(read).not.toContain("AI request running");
      expect(read).not.toContain(">Stop<");
      expect(buttonTag(read, "Edit")).toContain('aria-disabled="true"');
    }
  });
});
