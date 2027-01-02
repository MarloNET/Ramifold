import { useId, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import type { AnswerDto, AskedQuestionsDto, QuestionDto } from "../../../shared/api-schemas";
import { Icon } from "../../components/Icon";
import { isSubmitKey } from "../../components/keyboard-submit";
import { inputStore } from "../../state/input-store";
import { messages } from "../../text/messages";
import { Toggle } from "./ResultChangeView";

// The questions of the AI (#558), below its answer in the chat: open one after the other with "Next" and "Back", and
// "Send answers" at the last one (#559); answered only the heading, because questions and answers stand in the message
// below; closed behind "Show questions". All texts of the AI are plain text. Ramifold adds "Own answer" as the last
// option (#560): typing chooses it. With `multiSelect` the options are checkboxes (#562). "Skip" leaves one of several
// questions without an answer (#561). Started answers are an input of the window and survive changing the node; if the
// questions were answered or closed elsewhere, the card says so and shows the typed answers to copy (#563). The chat is a
// live region that announces only heading and question.

/**
 * The questions whose answers this window is sending, has sent (`202`) or may have sent: a failed write can come after
 * the message was saved, and the next load of the chat decides. Outside the components: the planner may leave
 * the node and come back before the answer of Ramifold.
 */
export const sentAnswers = new Map<string, "sending" | "sent" | "unsure">();

export function QuestionsView(props: {
  questions: AskedQuestionsDto;
  /** Key of the started answers in the input store. */
  inputKey: string;
  /** The plan is read-only or Ramifold has ended. */
  disabled: boolean;
  onSend: (questionsId: string, answers: (AnswerDto | null)[]) => Promise<void>;
}) {
  const { inputKey, onSend } = props;
  const { id, state, questions } = props.questions;
  const [expanded, setExpanded] = useState(false);
  const headingId = useId();
  /** The started answers to questions that are no longer open, until the planner leaves the node. */
  const [unsent, setUnsent] = useState<Started | null>(null);
  const unsentRef = useRef<HTMLDivElement>(null);
  const noLongerOpenRef = useRef<HTMLParagraphElement>(null);
  /** "Send answers" was used here, so a rejection may take the focus away with the open card. */
  const triedToSend = useRef(false);
  // With every load of the chat.
  useLayoutEffect(() => {
    const sent = sentAnswers.get(id);
    if (state === "open") {
      if (sent === "unsure") sentAnswers.delete(id);
      return;
    }
    const kept = keptAnswers(inputKey, id);
    if (kept === null || sent === "sending") return;
    inputStore.set(inputKey, "");
    if (sent === undefined) setUnsent(kept);
  }, [props.questions, id, state, inputKey]);
  useLayoutEffect(() => {
    if (unsent === null) return;
    if (triedToSend.current && document.activeElement === document.body) noLongerOpenRef.current?.focus();
    // The chat has just scrolled to its end, maybe below a long answer; the text is gone once the planner leaves the node.
    unsentRef.current?.scrollIntoView({ block: "nearest" });
  }, [unsent]);
  return (
    <div className="questions" role="group" aria-labelledby={headingId}>
      {state === "open" ? (
        <OpenQuestions
          questionsId={id}
          questions={questions}
          inputKey={inputKey}
          headingId={headingId}
          disabled={props.disabled}
          onSend={(answers) => {
            triedToSend.current = true;
            return onSend(id, answers);
          }}
        />
      ) : (
        <h3 id={headingId}>
          {state === "answered" && <Icon name="accept" />}
          {messages[`UI-003.questions.${state}`]}
        </h3>
      )}
      {unsent !== null && (
        <div ref={unsentRef} className="questions__question questions__unsent">
          <p ref={noLongerOpenRef} tabIndex={-1}>
            {messages["UI-003.questionsNoLongerOpen"]}
          </p>
          <UnsentAnswers questions={questions} choices={unsent.choices} />
        </div>
      )}
      {state === "closed" && (
        <div aria-live="off">
          <Toggle expanded={expanded} label={messages["UI-003.showQuestions"]} onToggle={() => setExpanded(!expanded)} />
          {expanded && questions.map((question) => <ClosedQuestion key={question.question} question={question} />)}
        </div>
      )}
    </div>
  );
}

/** The chosen options and the text of "Own answer", which stays when "Own answer" is no longer chosen or the question is skipped. */
type Choice = { selected: number[]; ownSelected: boolean; own: string; skipped: boolean };
const NOTHING_CHOSEN = { selected: [], ownSelected: false };
/** The started answers: the shown question and the choice of each. */
type Started = { position: number; choices: Choice[] };

/** The answers to exactly these questions that the window has kept; null without any. */
function keptAnswers(inputKey: string, questionsId: string): Started | null {
  const json = inputStore.get(inputKey);
  if (json === "") return null;
  const kept = JSON.parse(json) as Started & { questionsId: string };
  return kept.questionsId === questionsId ? { position: kept.position, choices: kept.choices } : null;
}

/** null if nothing is chosen or the question is skipped; an empty own answer does not count. */
function answerOf({ selected, ownSelected, own }: Choice): AnswerDto | null {
  const ownAnswer = ownSelected && own.trim() !== "" ? own : null;
  return selected.length === 0 && ownAnswer === null ? null : { selected: selected.toSorted((a, b) => a - b), own: ownAnswer };
}

/** Shows one question at a time and keeps the choice of each. */
function OpenQuestions(props: {
  questionsId: string;
  questions: QuestionDto[];
  inputKey: string;
  headingId: string;
  disabled: boolean;
  onSend: (answers: (AnswerDto | null)[]) => Promise<void>;
}) {
  const { questionsId, questions, inputKey, headingId, disabled, onSend } = props;
  const count = questions.length;
  const [{ position, choices }, setStarted] = useState<Started>(
    () => keptAnswers(inputKey, questionsId) ?? { position: 0, choices: questions.map(() => ({ ...NOTHING_CHOSEN, own: "", skipped: false })) },
  );
  const questionRef = useRef<HTMLLegendElement>(null);
  const reasonId = useId();
  const last = position === count - 1;
  const answers = choices.map(answerOf);
  const { skipped } = choices[position]!;
  const nothingToSend = count > 1 && last && answers.every((answer) => answer === null);
  const forwardDisabled = disabled || (answers[position] === null && !skipped) || nothingToSend;
  const change = (started: Started) => {
    // Until the chat is loaded anew the card shows what goes or went to the AI.
    if (["sending", "sent"].includes(sentAnswers.get(questionsId) ?? "")) return;
    setStarted(started);
    const empty = started.choices.every(({ selected, ownSelected, own, skipped }) => selected.length === 0 && !ownSelected && own === "" && !skipped);
    inputStore.set(inputKey, empty ? "" : JSON.stringify({ questionsId, ...started }));
  };
  const goTo = (next: number, nextChoices = choices) => {
    flushSync(() => change({ position: next, choices: nextChoices }));
    questionRef.current?.focus();
  };
  /** "Next", or "Send answers" at the last question; the questions before it are answered or skipped, else "Next" had stopped there. */
  const forward = () => {
    if (forwardDisabled) return;
    if (last) void onSend(answers);
    else goTo(position + 1);
  };
  const skip = () => {
    if (disabled) return;
    goTo(last ? position : position + 1, choices.with(position, { ...choices[position]!, ...NOTHING_CHOSEN, skipped: true }));
  };
  return (
    <>
      <h3 id={headingId}>{count === 1 ? messages["UI-003.questions.open"] : messages["UI-003.questionOf"](position + 1, count)}</h3>
      <OpenQuestion
        key={position}
        question={questions[position]!}
        questionRef={questionRef}
        disabled={disabled}
        choice={choices[position]!}
        onChoose={(choice) => change({ position, choices: choices.with(position, { ...choice, skipped: false }) })}
        onSubmit={forward}
      />
      <div className="questions__foot" aria-live="off">
        <div className="questions__actions">
          {position > 0 && (
            <button type="button" className="button" aria-disabled={disabled || undefined} onClick={() => !disabled && goTo(position - 1)}>
              {messages["UI-003.previousQuestion"]}
            </button>
          )}
          {count > 1 && (
            <button
              type="button"
              className="button questions__skip"
              aria-disabled={disabled || undefined}
              // The second click of a double click would skip the next question unseen.
              onClick={({ detail }) => detail < 2 && skip()}
            >
              {messages["UI-003.skipQuestion"]}
            </button>
          )}
          <button
            type="button"
            className="button button--primary"
            aria-disabled={forwardDisabled || undefined}
            aria-describedby={nothingToSend ? reasonId : undefined}
            // The second click of a double click may have been meant for "Next", which stood here before.
            onClick={({ detail }) => (!last || detail < 2) && forward()}
          >
            {messages[last ? "UI-003.sendAnswers" : "UI-003.nextQuestion"]}
          </button>
        </div>
        {nothingToSend && <p id={reasonId}>{messages["UI-003.answerNeeded"]}</p>}
        <p>{messages[count === 1 ? "UI-003.questionClosesHint" : "UI-003.questionsCloseHint"]}</p>
      </div>
    </>
  );
}

function OpenQuestion(props: {
  question: QuestionDto;
  questionRef: RefObject<HTMLLegendElement | null>;
  disabled: boolean;
  choice: Choice;
  onChoose: (choice: Choice) => void;
  /** Enter in the field of the own answer. */
  onSubmit: () => void;
}) {
  const { question, questionRef, disabled, choice, onChoose, onSubmit } = props;
  const baseId = useId();
  const { multiSelect } = question;
  const type = multiSelect ? "checkbox" : "radio";
  const { selected, ownSelected } = choice;
  const chooseOption = (index: number) => {
    if (!multiSelect) onChoose({ ...choice, selected: [index], ownSelected: false });
    else onChoose({ ...choice, selected: selected.includes(index) ? selected.filter((other) => other !== index) : [...selected, index] });
  };
  const chooseOwn = (change: Partial<Choice>) => onChoose({ ...choice, selected: multiSelect ? selected : [], ownSelected: true, ...change });
  return (
    <fieldset className="questions__question" role={multiSelect ? undefined : "radiogroup"}>
      <legend ref={questionRef} tabIndex={-1} aria-describedby={choice.skipped ? `${baseId}-skipped` : undefined}>
        {question.question}
      </legend>
      <div className="questions__options" aria-live="off">
        {choice.skipped && (
          <p id={`${baseId}-skipped`} className="questions__skipped">
            {messages["UI-003.skipped"]}
          </p>
        )}
        {question.options.map((option, index) => {
          const optionId = `${baseId}-${index}`;
          return (
            <label key={option.label} className="questions__option">
              <input
                type={type}
                name={baseId}
                disabled={disabled}
                checked={selected.includes(index)}
                onChange={() => chooseOption(index)}
                // The label also holds the description, which would become part of the name.
                aria-labelledby={`${optionId}-label`}
                aria-describedby={`${optionId}-description`}
              />
              <OptionText option={option} id={optionId} />
            </label>
          );
        })}
        <label className="questions__option">
          <input type={type} name={baseId} disabled={disabled} checked={ownSelected} onChange={(event) => chooseOwn({ ownSelected: event.target.checked })} />
          <span className="questions__label">{messages["UI-003.ownAnswer"]}</span>
        </label>
        <textarea
          className="questions__own"
          rows={2}
          aria-label={messages["UI-003.ownAnswerField"]}
          // Not disabled: the typed text can still be selected and copied.
          readOnly={disabled}
          value={choice.own}
          onChange={(event) => chooseOwn({ own: event.target.value })}
          onKeyDown={(event) => {
            if (!isSubmitKey(event.nativeEvent, "enter")) return;
            event.preventDefault();
            // Never only other options: the planner sees the cursor in this field. Not by key repeat either: the key may still
            // be down from the question before.
            if (ownSelected && choice.own.trim() !== "" && !event.repeat) onSubmit();
          }}
        />
      </div>
    </fieldset>
  );
}

/** Every typed answer, also one that was not chosen, as plain text to copy. */
function UnsentAnswers({ questions, choices }: { questions: QuestionDto[]; choices: Choice[] }) {
  const typed = questions.flatMap(({ question }, index) => (choices[index]!.own.trim() === "" ? [] : [{ question, own: choices[index]!.own }]));
  if (typed.length === 0) return null;
  return (
    <>
      <p>{messages["UI-003.answersNotSent"]}</p>
      <dl aria-live="off">
        {typed.map(({ question, own }) => (
          <div key={question}>
            <dt>{question}</dt>
            <dd className="chat-message__plain">{own}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function ClosedQuestion({ question }: { question: QuestionDto }) {
  return (
    <div className="questions__question">
      <p>{question.question}</p>
      <ul className="questions__options">
        {question.options.map((option) => (
          <li key={option.label} className="questions__option">
            <OptionText option={option} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function OptionText({ option, id }: { option: QuestionDto["options"][number]; id?: string }) {
  return (
    <span className="questions__text">
      <span id={id && `${id}-label`} className="questions__label">
        <span>{option.label}</span> {option.recommended && <span className="questions__recommended">{messages["UI-003.recommended"]}</span>}
      </span>
      <span id={id && `${id}-description`} className="questions__description">
        {option.description}
      </span>
    </span>
  );
}
