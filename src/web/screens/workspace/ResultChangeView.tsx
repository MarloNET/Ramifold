import { memo, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  applyResultChangeResponseSchema,
  discardResultChangeResponseSchema,
  type ResultChangeDto,
} from "../../../shared/api-schemas";
import { ApiError, isNodeNotFound, saveFailureCauseOf, type ApiClient } from "../../api/api-client";
import { Icon } from "../../components/Icon";
import { inputStore } from "../../state/input-store";
import { planViewStore, usePlanViewState } from "../../state/plan-view-store";
import { useServerDown, useWindowState, windowStore } from "../../state/window-store";
import { messages } from "../../text/messages";
import { lineDiff, type DiffBlock, type DiffLine } from "./line-diff";

// A change of the result that the AI proposes (#547), below its answer in the chat: the state as heading, before and
// after of the Markdown source, and "Discard" and "Apply". Lines and words are shown as plain text, never as HTML.
// At the newest proposal the lines are always shown, at older ones behind "Show changes".
// After an action the card stays mounted and takes the focus, because its buttons go. The chat is a live region that
// announces only the heading.

const SIGN: Record<DiffLine["kind"], string> = { same: "\u00a0", added: "+", removed: "−" };

export function ResultChangeView(props: {
  api: ApiClient;
  planId: string;
  nodeId: string;
  change: ResultChangeDto;
  /** The newest proposal of the chat. */
  latest: boolean;
  /** After a `409`: the node loads anew. */
  onReload: () => void;
}) {
  const { api, planId, nodeId, change, latest, onReload } = props;
  const { state, before, beforeKnown, after } = change;
  const [expanded, setExpanded] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const headingId = useId();
  const reasonId = useId();
  // Guards against a second request before the answer to the first (double click).
  const requestingRef = useRef(false);
  const diff = useMemo(() => (beforeKnown ? lineDiff(before ?? "", after) : null), [before, beforeKnown, after]);
  const unavailable = useUnavailable(planId, nodeId);
  const discardReason = unavailable.both;
  const applyReason = unavailable.both ?? unavailable.apply;
  const reason = state === "open" ? applyReason : discardReason;

  // During the render, because the focused button is gone after the commit.
  const hadFocus = cardRef.current?.contains(document.activeElement) ?? false;
  useLayoutEffect(() => {
    if (hadFocus && document.activeElement === document.body) cardRef.current!.focus({ preventScroll: true });
  }, [state]);

  const act = async (action: "apply" | "discard") => {
    if (requestingRef.current || (action === "apply" ? applyReason : discardReason) !== null) return;
    requestingRef.current = true;
    windowStore.setSaveFailure(null);
    const load = planViewStore.nodeLoadStarted();
    const url = `/api/plans/${planId}/nodes/${nodeId}/result-changes/${change.id}/${action}`;
    try {
      if (action === "apply") {
        const applied = await api.post(url, applyResultChangeResponseSchema, {});
        planViewStore.resultSaved(planId, nodeId, applied, null);
        planViewStore.chatChanged(planId, nodeId, applied.chat, load);
      } else {
        const { chat } = await api.post(url, discardResultChangeResponseSchema, {});
        planViewStore.chatChanged(planId, nodeId, chat, load);
      }
    } catch (error) {
      if (isNodeNotFound(error)) planViewStore.nodeGone(planId, nodeId);
      else if (error instanceof ApiError && error.status === 409) onReload();
      const cause = saveFailureCauseOf(error);
      if (cause !== null) windowStore.setSaveFailure({ planId, nodeId, cause });
    } finally {
      requestingRef.current = false;
    }
  };

  const action = (name: "apply" | "discard", label: string, disabledReason: string | null) => (
    <button
      type="button"
      className={name === "apply" ? "button button--primary" : "button"}
      aria-disabled={disabledReason !== null || undefined}
      aria-describedby={disabledReason === null ? undefined : reasonId}
      onClick={() => void act(name)}
    >
      {label}
    </button>
  );

  return (
    <div ref={cardRef} className="result-change" role="group" aria-labelledby={headingId} tabIndex={-1}>
      <div className="result-change__head">
        <h3 id={headingId}>{messages[`UI-003.resultChange.${state}`]}</h3>
        {diff !== null && (
          <span className="result-change__counts" aria-live="off">
            <span aria-hidden="true">{`+${diff.added} −${diff.removed}`}</span>
            <span className="visually-hidden">{messages["UI-003.resultChangeCounts"](diff.added, diff.removed)}</span>
          </span>
        )}
      </div>
      <div className="result-change__body" aria-live="off">
        {!latest && <Toggle expanded={expanded} label={messages["UI-003.showChanges"]} onToggle={() => setExpanded(!expanded)} />}
        {(latest || expanded) && (
          <div className="result-change__lines">
            {diff === null ? (
              <p className="result-change__text">{after}</p>
            ) : (
              diff.blocks.map((block, i) => (block.kind === "collapsed" ? <CollapsedLines key={i} block={block} /> : <Lines key={i} lines={block.lines} />))
            )}
          </div>
        )}
        {state === "outdated" && <p className="result-change__note">{messages["UI-003.resultChangeOutdated"]}</p>}
        {(state === "open" || state === "outdated") && (
          <>
            {reason !== null && (
              <p id={reasonId} className="result-change__note">
                {reason}
              </p>
            )}
            <div className="result-change__actions">
              {action("discard", messages["UI-003.discardChange"], discardReason)}
              {state === "open" && action("apply", messages["UI-003.applyChange"], applyReason)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Why both actions or only "Apply" are not available now; the first reason that holds counts. */
function useUnavailable(planId: string, nodeId: string): { both: string | null; apply: string | null } {
  const serverDown = useServerDown();
  const readOnly = useWindowState((s) => s.readOnlyPlans.has(planId));
  const summaryRunning = useWindowState(() => windowStore.summaryRunningIn(planId, nodeId));
  const hasEdit = () => inputStore.hasResultEdit(planId, nodeId);
  const editing = useSyncExternalStore(inputStore.subscribe, hasEdit, hasEdit);
  const otherWindow = usePlanViewState((s) => s.node?.node.id === nodeId && s.node.resultLock === "other_window");
  const fixed = usePlanViewState((s) => s.node?.node.id === nodeId && s.node.result?.status === "fixed");

  let both: string | null = null;
  if (serverDown) both = messages["UI-003.applyServerDownReason"];
  else if (readOnly) both = messages["UI-003.useInResultReadOnlyReason"];
  let apply: string | null = null;
  if (summaryRunning) apply = messages["UI-003.useInResultSummaryRunningReason"];
  else if (editing) apply = messages["UI-003.applyUnsavedChangesReason"];
  else if (otherWindow) apply = messages["UI-003.useInResultOtherWindowReason"];
  else if (fixed) apply = messages["UI-003.applyFixedPlanReason"];
  return { both, apply };
}

/** Shows and hides the details of a card below an answer; also used by QuestionsView. */
export function Toggle({ expanded, label, onToggle }: { expanded: boolean; label: string; onToggle: () => void }) {
  return (
    <button type="button" className="result-change__toggle" aria-expanded={expanded} onClick={onToggle}>
      <Icon name={expanded ? "collapse" : "expand"} />
      {label}
    </button>
  );
}

function CollapsedLines({ block }: { block: DiffBlock }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <Toggle expanded={expanded} label={messages["UI-003.unchangedLines"](block.lines.length)} onToggle={() => setExpanded(!expanded)} />
      {expanded && <Lines lines={block.lines} />}
    </>
  );
}

/** `memo`: the chat renders anew with every part of a running answer, and a change can have many lines. */
const Lines = memo(function Lines({ lines }: { lines: readonly DiffLine[] }) {
  return lines.map((line, i) => (
    <div key={i} className="result-change__line" data-kind={line.kind}>
      <span className="result-change__sign" aria-hidden="true">
        {SIGN[line.kind]}
      </span>
      {line.kind !== "same" && <span className="visually-hidden">{messages[`UI-003.line.${line.kind}`]}</span>}
      <span className="result-change__text">{line.parts.map((part, n) => (part.changed ? <mark key={n}>{part.text}</mark> : part.text))}</span>
    </div>
  ));
});
