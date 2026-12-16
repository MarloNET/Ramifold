import { useRef } from "react";
import { Button, Menu, MenuItem, MenuTrigger, Popover } from "react-aria-components";
import { resultLockResponseSchema, type NodeDetailDto } from "../../../shared/api-schemas";
import type { ApiClient } from "../../api/api-client";
import { Icon } from "../../components/Icon";
import { inputStore as windowInputs, needsDiscardConfirmation, resultEditKey, type InputStore, type ResultEdit } from "../../state/input-store";
import { firstContentLine } from "../../state/new-section-marker";
import { planViewStore, type PlanViewStore } from "../../state/plan-view-store";
import { adoptedResultText, adoptionStartText, type AdoptableAnswer } from "../../state/result-adoption";
import { messages } from "../../text/messages";

// "Use in result" at a complete AI answer of UI-003 (TechSpec 2.17, REQ-075; screen.md UI-003 "Use in result"): menu
// button (`corner-down-right`, React Aria `MenuTrigger`/`Menu`) with "Append as section" and "Replace result". It is
// always in the DOM and in the tab order; at the latest answer that can be used it is always visible, at older ones only
// while the message is hovered or holds the focus (CSS). Esc closes the menu and the focus returns to the button.
// An entry asks the server first, also if this window holds the lock (step 1: `POST …/result-lock` with
// `purpose: "adopt"`); after `200` the window adds the answer to its result edit (step 5): nothing is saved, no AI request
// is sent, and the data notice (UI-009) plays no part. Then `planViewStore.openResultDialog` opens UI-004 in edit mode, with
// "Unsaved changes", the line "Started from the message of <time>" and the focus in "Result (Markdown)"; until UI-004 is a
// dialog (task #356) its entry in the inputStore shows it in the chat column. One request at a time (double click).
// The additional text of an entry is part of its name (no `description` slot), so that name and visible text agree (axe
// `label-content-name-mismatch`).
// Not yet here: UI-010 before "Replace result" over a changed own edit and after `409 replace_confirmation_required`
// (task #346), and the reasons for a disabled action and the other rejections (task #348); until then they change nothing.

export type AdoptionMode = "append" | "replace";

/** Element id of the action at an answer, so that the focus can return to its button when UI-004 closes. */
export const useInResultId = (answerId: string) => `use-in-result-${answerId}`;

/**
 * Steps 1, 2 (case without question) and 5 of TechSpec 2.17 "Ablauf": takes the lock with purpose `adopt`, then sets the
 * result edit of the node to the start text with the answer and opens UI-004. Resolves true if the edit was set.
 */
export async function adoptAnswer(
  deps: {
    api: Pick<ApiClient, "post">;
    inputStore: Pick<InputStore, "get" | "set">;
    planViewStore: Pick<PlanViewStore, "openResultDialog">;
  },
  target: { planId: string; nodeId: string; saved: NodeDetailDto["result"] },
  answer: AdoptableAnswer,
  mode: AdoptionMode,
): Promise<boolean> {
  const { planId, nodeId, saved } = target;
  try {
    await deps.api.post(`/api/plans/${planId}/nodes/${nodeId}/result-lock`, resultLockResponseSchema, { purpose: "adopt", discardAiDraftId: null });
  } catch {
    // UI-010 after `409 replace_confirmation_required` follows with task #346, the other answers with task #348.
    return false;
  }
  const key = resultEditKey(planId, nodeId);
  const json = deps.inputStore.get(key);
  const edit = json === "" ? null : (JSON.parse(json) as ResultEdit);
  // REQ-075 rule 4 b: replacing a changed own edit asks with UI-010 first (task #346); until then nothing is replaced.
  if (mode === "replace" && edit !== null && needsDiscardConfirmation(edit, saved)) return false;
  const text = adoptedResultText(adoptionStartText(edit, false, saved), answer.text, mode);
  const origin = {
    adoptedFrom: { messageId: answer.id, at: answer.at },
    appendedFirstLine: mode === "append" ? firstContentLine(answer.text) : null,
  };
  const next: ResultEdit =
    edit !== null && edit.basis !== "ai_draft"
      ? { ...edit, text, ...origin }
      : { text, basis: saved === null ? "empty" : "saved", aiDraftId: null, originalText: saved?.content ?? "", ...origin };
  deps.inputStore.set(key, JSON.stringify(next));
  deps.planViewStore.openResultDialog(planId, nodeId, "edit");
  return true;
}

export function UseInResultAction(props: {
  api: ApiClient;
  planId: string;
  nodeId: string;
  answer: AdoptableAnswer;
  /** The latest answer of the chat that can be used: the button is always visible. */
  latest: boolean;
}) {
  const { api, planId, nodeId, answer, latest } = props;
  // Guards against a second request before the answer to the first (double click).
  const requestingRef = useRef(false);

  const adopt = async (mode: AdoptionMode) => {
    if (requestingRef.current) return;
    requestingRef.current = true;
    const shown = planViewStore.getState().node;
    const saved = shown?.node.id === nodeId ? shown.result : null;
    try {
      await adoptAnswer({ api, inputStore: windowInputs, planViewStore }, { planId, nodeId, saved }, answer, mode);
    } finally {
      requestingRef.current = false;
    }
  };

  return (
    <div id={useInResultId(answer.id)} className="chat-message__actions use-in-result" data-latest={latest || undefined}>
      <MenuTrigger>
        <Button className="button use-in-result__button">
          {messages["UI-003.useInResult"]}
          <Icon name="use-in-result" />
        </Button>
        <Popover className="menu-popover use-in-result__menu" placement="top start">
          <Menu<object> className="menu" aria-label={messages["UI-003.useInResult"]} onAction={(key) => void adopt(key as AdoptionMode)}>
            <MenuItem id="append" className="menu__item" textValue={messages["UI-003.appendAsSection"]}>
              <span className="menu__text">
                <span>{messages["UI-003.appendAsSection"]}</span>{" "}
                <span className="menu__description">{messages["UI-003.appendAsSectionDescription"]}</span>
              </span>
            </MenuItem>
            <MenuItem id="replace" className="menu__item" textValue={messages["UI-003.replaceResult"]}>
              <span className="menu__text">
                <span>{messages["UI-003.replaceResult"]}</span>{" "}
                <span className="menu__description">{messages["UI-003.replaceResultDescription"]}</span>
              </span>
            </MenuItem>
          </Menu>
        </Popover>
      </MenuTrigger>
    </div>
  );
}
