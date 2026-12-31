import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  AgentFindingBanner,
  AiRequestRunningBanner,
  Banner,
  BANNER_ICON,
  ChatIncompleteBanner,
  ExportedBanner,
  ReadOnlyBanner,
  ResultLockedBanner,
  SaveFailedBanner,
  SuggestionsFailedBanner,
  SummaryFailedBanner,
} from "../../src/web/components/Banner";
import { ServerDownBanner } from "../../src/web/components/ServerDownBanner";
import { messages } from "../../src/web/text/messages";

// TechSpec 2.16 "Banner" (Design v0.4.4, DL-04): the symbol depends only on the variant, success has none.

describe("Banner", () => {
  it("BANNER_ICON: error -> error, warn -> warning, info -> info, running -> ai-running, draft -> draft, success -> null", () => {
    expect(BANNER_ICON).toEqual({ error: "error", warn: "warning", info: "info", running: "ai-running", draft: "draft", success: null });
  });

  it("a success banner renders no element with data-icon", () => {
    const html = renderToStaticMarkup(<Banner variant="success">Exported</Banner>);
    expect(html).not.toContain("data-icon");
    expect(html).toContain('role="status"');
  });

  it.each([
    ["error", "error", "alert"],
    ["warn", "warning", "alert"],
    ["info", "info", "status"],
    ["running", "ai-running", "status"],
    ["draft", "draft", "status"],
  ] as const)("a %s banner shows the symbol %s and has role %s", (variant, icon, role) => {
    const html = renderToStaticMarkup(<Banner variant={variant}>Text</Banner>);
    expect(html.match(/data-icon="([^"]+)"/g)).toEqual([`data-icon="${icon}"`]);
    expect(html).toContain(`role="${role}"`);
    expect(html).toContain(`data-variant="${variant}"`);
    expect(html).toContain("Text");
  });
});

// UI-004.disabled (TechSpec 2.10 "UI-004 während der Anfrage", 2.16): the text of the running indicator banner.
describe("UI-004.summaryRunning", () => {
  it("names the node with its number, the root without one", () => {
    expect(messages["UI-004.summaryRunning"]("2", "Retrieval")).toBe(
      "AI request running in 2 Retrieval. A summary is being created. The draft stays untouched until it arrives.",
    );
    expect(messages["UI-004.summaryRunning"](null, "Eigenes produktives RAG")).toBe(
      "AI request running in Eigenes produktives RAG. A summary is being created. The draft stays untouched until it arrives.",
    );
  });
});

// MSG-001 after the start (TechSpec 2.3, 2.16; DER-35-01, DER-35-06): only for not_found and too_old.
describe("AgentFindingBanner", () => {
  it.each([
    ["not_found", messages["MSG-001.startNotFound"]],
    ["too_old", messages["MSG-001.tooOld"]],
  ] as const)("shows MSG-001 as an error banner with circle-x for %s", (status, text) => {
    const html = renderToStaticMarkup(<AgentFindingBanner status={status} />);
    expect(html).toContain('role="alert"');
    expect(html).toContain('data-variant="error"');
    expect(html.match(/data-icon="([^"]+)"/g)).toEqual(['data-icon="error"']);
    expect(html).toContain(text.replaceAll('"', "&quot;"));
  });

  it.each(["checking", "ok", null] as const)("shows nothing for %s", (status) => {
    expect(renderToStaticMarkup(<AgentFindingBanner status={status} />)).toBe("");
  });

  it("uses the wording of the UI/UX Design (MSG-001, start variants)", () => {
    expect(messages["MSG-001.startNotFound"]).toBe(
      "Claude Code was not found. Install Claude Code, then send your message again. If Ramifold still cannot find it, start Ramifold again from a new terminal. Planning without AI still works.",
    );
    expect(messages["MSG-001.tooOld"]).toBe(
      'Claude Code is too old. Ramifold needs version v2.1.248 or newer. Planning without AI still works. To use AI, open a terminal and run "claude update", then send your message again.',
    );
  });
});

// MSG-001 on request (TechSpec 2.7 UI-003.error; DER-35-03 to DER-35-05): the finding of a request of this window wins
// over the start variant of `connected`.
describe("AgentFindingBanner with a finding of a request", () => {
  it.each([
    ["agent_not_found", "Claude Code is not installed. Install Claude Code, then send your message again. If Ramifold still cannot find it, start Ramifold again from a new terminal."],
    ["agent_too_old", 'Claude Code is too old. Ramifold needs version v2.1.248 or newer. Planning without AI still works. To use AI, open a terminal and run "claude update", then send your message again.'],
    ["not_authenticated", 'Claude Code is not signed in. Open a terminal, run "claude" and sign in, then send your message again.'],
  ] as const)("shows the variant on request for %s, also over a start finding", (problem, text) => {
    for (const status of ["ok", "not_found", null] as const) {
      const html = renderToStaticMarkup(<AgentFindingBanner status={status} problem={problem} />);
      expect(html.match(/role="alert"/g)).toHaveLength(1);
      expect(html.match(/data-icon="([^"]+)"/g)).toEqual(['data-icon="error"']);
      expect(html).toContain(text.replaceAll('"', "&quot;"));
    }
  });
});

// MSG-007 after a chat answer ended incomplete (TechSpec 2.7 UI-003.error; DER-47-01).
describe("ChatIncompleteBanner", () => {
  it.each([
    ["network", "There is no connection to the AI provider."],
    ["usage_limit", "The usage limit of the AI provider was reached."],
    ["provider_error", "The AI provider reported an error."],
  ] as const)("%s: warning banner (role alert, triangle-alert) with MSG-007 and the short text of the cause", (cause, text) => {
    const html = renderToStaticMarkup(<ChatIncompleteBanner cause={cause} />).replaceAll("&quot;", '"');
    expect(html).toContain('data-variant="warn" role="alert"');
    expect(html.match(/data-icon="([^"]+)"/g)).toEqual(['data-icon="warning"']);
    expect(html).toContain(`The AI answer is incomplete. Cause: ${text} Your message is kept; use "Send again" to ask again.`);
  });
});

// MSG-009 and MSG-015 after a failed suggestion request (TechSpec 2.9 UI-005.error; DER-53-02).
describe("SuggestionsFailedBanner", () => {
  const unescape = (html: string) => html.replaceAll("&quot;", '"');

  it("unusable_result: warning banner with triangle-alert and MSG-009", () => {
    const html = renderToStaticMarkup(<SuggestionsFailedBanner cause="unusable_result" />);
    expect(html).toContain('data-variant="warn"');
    expect(html.match(/data-icon="([^"]+)"/g)).toEqual(['data-icon="warning"']);
    expect(html).toContain("The AI returned no usable suggestions. The plan is unchanged. Try again.");
  });

  it("another cause: error banner with circle-x and MSG-015 with the short text of the cause", () => {
    const html = renderToStaticMarkup(<SuggestionsFailedBanner cause="usage_limit" />);
    expect(html).toContain('data-variant="error"');
    expect(html.match(/data-icon="([^"]+)"/g)).toEqual(['data-icon="error"']);
    expect(html).toContain("The AI request failed. Cause: The usage limit of the AI provider was reached. The plan is unchanged. Try again.");
    expect(html).not.toContain("Send again");
  });

  it("not_authenticated: MSG-015 with the step to sign in instead of Try again (AC-REQ-004-03)", () => {
    const html = unescape(renderToStaticMarkup(<SuggestionsFailedBanner cause="not_authenticated" />));
    expect(html).toContain(
      'The AI request failed. Cause: Claude Code is not signed in. The plan is unchanged. Open a terminal, run "claude" and sign in, then try again.',
    );
  });

  it("Stop (aborted_by_planner) shows no banner", () => {
    expect(renderToStaticMarkup(<SuggestionsFailedBanner cause="aborted_by_planner" />)).toBe("");
  });

  it("unknown after an error of the saving at the end (DER-67-08, N-26): MSG-015 with the short text of unknown", () => {
    const html = renderToStaticMarkup(<SuggestionsFailedBanner cause="unknown" />);
    expect(html).toContain('role="alert"');
    expect(html).toContain('data-variant="error"');
    expect(html.match(/data-icon="([^"]+)"/g)).toEqual(['data-icon="error"']);
    expect(html).toContain(
      "The AI request failed. Cause: An unknown error occurred. Details are in the terminal and the error log. The plan is unchanged. Try again.",
    );
  });
});

// MSG-016 after a failed summary (TechSpec 2.10 UI-003.error / UI-004.error; DER-57-03).
describe("SummaryFailedBanner", () => {
  const unescape = (html: string) => html.replaceAll("&quot;", '"');

  it("a cause: error banner with circle-x and MSG-016 with the short text of the cause, without Send again", () => {
    const html = renderToStaticMarkup(<SummaryFailedBanner cause="provider_error" />);
    expect(html).toContain('role="alert"');
    expect(html).toContain('data-variant="error"');
    expect(html.match(/data-icon="([^"]+)"/g)).toEqual(['data-icon="error"']);
    expect(html).toContain("The AI request failed. Cause: The AI provider reported an error. Your draft and the saved result are unchanged. Try again.");
    expect(html).not.toContain("Send again");
  });

  it("unusable_result: the same error banner with the short text of unusable_result", () => {
    const html = renderToStaticMarkup(<SummaryFailedBanner cause="unusable_result" />);
    expect(html).toContain('data-variant="error"');
    expect(html.match(/data-icon="([^"]+)"/g)).toEqual(['data-icon="error"']);
    expect(html).toContain(
      "The AI request failed. Cause: The AI answer was not in the expected format. Your draft and the saved result are unchanged. Try again.",
    );
  });

  it("not_authenticated: MSG-016 with the step to sign in instead of Try again (AC-REQ-004-03)", () => {
    const html = unescape(renderToStaticMarkup(<SummaryFailedBanner cause="not_authenticated" />));
    expect(html).toContain(
      'The AI request failed. Cause: Claude Code is not signed in. Your draft and the saved result are unchanged. Open a terminal, run "claude" and sign in, then try again.',
    );
    expect(html).not.toContain("Try again.");
  });

  it("Stop (aborted_by_planner) shows no banner", () => {
    expect(renderToStaticMarkup(<SummaryFailedBanner cause="aborted_by_planner" />)).toBe("");
  });

  it("unknown after an error of the saving at the end (DER-67-08, N-26): MSG-016 with the short text of unknown", () => {
    const html = renderToStaticMarkup(<SummaryFailedBanner cause="unknown" />);
    expect(html).toContain('role="alert"');
    expect(html).toContain('data-variant="error"');
    expect(html.match(/data-icon="([^"]+)"/g)).toEqual(['data-icon="error"']);
    expect(html).toContain(
      "The AI request failed. Cause: An unknown error occurred. Details are in the terminal and the error log. Your draft and the saved result are unchanged. Try again.",
    );
  });
});

// MSG-002 after a failed write (TechSpec 2.0, 2.16; DER-67-01, DER-67-06): error banner with circle-x and the short
// text of the cause; `unknown` for an unexpected error.
describe("SaveFailedBanner", () => {
  it.each([
    ["no_permission", "Ramifold has no permission to write to the project folder."],
    ["read_only_file_system", "The project folder is on a read-only file system."],
    ["disk_full", "The disk is full."],
    ["file_system_error", "A file system error occurred. Details are in the terminal and the error log."],
    ["unknown", "An unknown error occurred. Details are in the terminal and the error log."],
  ] as const)("shows MSG-002 with the short text of %s as an error alert with circle-x", (cause, shortText) => {
    const html = renderToStaticMarkup(<SaveFailedBanner cause={cause} />);
    expect(html).toContain('role="alert"');
    expect(html).toContain('data-variant="error"');
    expect(html.match(/data-icon="([^"]+)"/g)).toEqual(['data-icon="error"']);
    expect(html).toContain(`Your change was not saved. Cause: ${shortText} Your input is still here; you can try again.`);
  });
});

// MSG-011 in UI-003.permission (TechSpec 2.5, 2.16; DER-62-01, DER-62-02).
describe("ResultLockedBanner", () => {
  it("is an info banner with the text of MSG-011 and the button Check again with refresh-cw", () => {
    const html = renderToStaticMarkup(<ResultLockedBanner onCheckAgain={() => undefined} />);
    expect(html).toContain('role="status"');
    expect(html).toContain('data-variant="info"');
    expect(html).toContain(
      "This result is being edited in another window. If you closed that window just now, it can take a moment (up to about 15 seconds) until you can edit here.",
    );
    expect(html).toMatch(/<button type="button" class="button"><svg[^>]*data-icon="check-again"[^>]*>[\s\S]*Check again<\/button>/);
  });
});

// MSG-005 in the state "read-only" (TechSpec 2.12, 2.16; task #140): error banner (`role="alert"`, `circle-x`) with the
// title of the plan, and "Affected: <number> <title>" when the rejected action was about a node.
describe("ReadOnlyBanner", () => {
  const text = messages["MSG-005"]("Eigenes produktives RAG");

  it("shows MSG-005 with the title of the plan as an error banner", () => {
    const html = renderToStaticMarkup(<ReadOnlyBanner planTitle="Eigenes produktives RAG" affected={null} />);
    expect(html).toContain('role="alert"');
    expect(html.match(/data-icon="([^"]+)"/g)).toEqual(['data-icon="error"']);
    expect(html).toContain(text.replaceAll('"', "&quot;"));
    expect(html).not.toContain("Affected");
  });

  it.each([
    [{ number: "2", title: "Retrieval" }, "Affected: 2 Retrieval"],
    [{ number: null, title: "Eigenes produktives RAG" }, "Affected: Eigenes produktives RAG"],
  ])("names the node of the rejected action %o", (affected, line) => {
    const html = renderToStaticMarkup(<ReadOnlyBanner planTitle="Eigenes produktives RAG" affected={affected} />);
    expect(html).toContain(line);
  });
});

// MSG-010 after the export (TechSpec 2.13, 2.16 AL-03; DER-66-01): success banner (`role="status"`) without a symbol,
// with the path and "Dismiss".
describe("ExportedBanner", () => {
  it("shows MSG-010 with the path as a success banner without symbol and a Dismiss button", () => {
    const html = renderToStaticMarkup(<ExportedBanner relativePath=".ramifold/plans/01JDQ7Z8M3A6Y2W4X5V7T9R1PS/PLAN.md" onDismiss={() => undefined} />);
    expect(html).toContain('role="status"');
    expect(html).toContain('data-variant="success"');
    expect(html).not.toContain("data-icon");
    expect(html).toContain("Exported to .ramifold/plans/01JDQ7Z8M3A6Y2W4X5V7T9R1PS/PLAN.md. Each export overwrites this file.");
    expect(html).toMatch(/<button type="button" class="button">Dismiss<\/button>/);
  });
});

describe("ServerDownBanner (MSG-013, TechSpec 2.2)", () => {
  const MSG_013 =
    "Ramifold is no longer running. Start it again in the terminal, then reload this window or open the address it shows. This window does not reconnect by itself, even if Ramifold starts again on the same port. Text you typed stays in this window; copy it before you reload or close it.";

  it("is an error alert with circle-x, the wording of Design v0.4.6 and no close button", () => {
    const html = renderToStaticMarkup(<ServerDownBanner />);
    expect(messages["MSG-013"]).toBe(MSG_013);
    expect(html).toContain('role="alert"');
    expect(html).toContain('data-icon="error"');
    expect(html).toContain(MSG_013);
    expect(html).not.toContain("<button");
  });

  it("stands in its full-width container above the header in the window", () => {
    expect(renderToStaticMarkup(<ServerDownBanner window />)).toMatch(/^<div class="server-down-banner"><div class="banner" data-variant="error" role="alert">/);
    expect(renderToStaticMarkup(<ServerDownBanner />)).toMatch(/^<div class="banner"/);
  });
});

describe("AiRequestRunningBanner (MSG-003, TechSpec 2.7 UI-003.disabled)", () => {
  it.each([
    ["message", "2.2", "AI request running in 2.2 Embedding-Modell. Your message was not sent."],
    ["request", "2.2", "AI request running in 2.2 Embedding-Modell. Your request was not sent."],
    ["request", null, "AI request running in Embedding-Modell. Your request was not sent."],
  ] as const)("variant %s, number %s: warning banner with role alert and the wording of MSG-003", (variant, nodeNumber, text) => {
    const html = renderToStaticMarkup(<AiRequestRunningBanner variant={variant} nodeNumber={nodeNumber} nodeTitle="Embedding-Modell" />);
    expect(html).toContain('data-variant="warn"');
    expect(html).toContain('role="alert"');
    expect(html).toContain('data-icon="warning"');
    expect(html).toContain(text);
  });

  it("variant references: MSG-018 as a warning alert (#534)", () => {
    const html = renderToStaticMarkup(<AiRequestRunningBanner variant="references" />);
    expect(html).toContain('data-variant="warn" role="alert"');
    expect(html).toContain(
      "Your message was not sent. A node you refer to was moved or deleted in another window. The tree is up to date now. Check the references in your message and send it again.",
    );
  });

  it("variant deletedReference: MSG-019 as a warning alert (#536)", () => {
    const html = renderToStaticMarkup(<AiRequestRunningBanner variant="deletedReference" />);
    expect(html).toContain('data-variant="warn" role="alert"');
    expect(html).toContain("Your message was not sent. It refers to a deleted node. Remove the reference and send it again.");
  });
});
