import { useId, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import type { AnswerDto, AskedQuestionsDto, QuestionDto } from "../../../shared/api-schemas";
import { Icon } from "../../components/Icon";
import { isSubmitKey } from "../../components/keyboard-submit";
import { messages } from "../../text/messages";
import { Toggle } from "./ResultChangeView";

// The questions of the AI (#558), below its answer in the chat: open one after the other with "Next" and "Back", and
// "Send answers" at the last one (#559); answered only the heading, because questions and answers stand in the message
// below; closed behind "Show questions". All texts of the AI are plain text. Ramifold adds "Own answer" as the last
// option (#560): typing chooses it. The chat is a live region that announces only heading and question.

export function QuestionsView(props: {
  questions: AskedQuestionsDto;
  /** The plan is read-only or Ramifold has ended. */
  disabled: boolean;
  onSend: (questionsId: string, answers: AnswerDto[]) => Promise<void>;
}) {
  const { id, state, questions } = props.questions;
  const [expanded, setExpanded] = useState(false);
  const headingId = useId();
  return (
    <div className="questions" role="group" aria-labelledby={headingId}>
      {state === "open" ? (
        <OpenQuestions questions={questions} headingId={headingId} disabled={props.disabled} onSend={(answers) => props.onSend(id, answers)} />
      ) : (
        <h3 id={headingId}>
          {state === "answered" && <Icon name="accept" />}
          {messages[`UI-003.questions.${state}`]}
        </h3>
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

/** The chosen option and the text of "Own answer", which stays when another option is chosen. */
type Choice = { selected: number | "own" | null; own: string };

/** null if nothing is chosen or the own answer is empty. */
function answerOf({ selected, own }: Choice): AnswerDto | null {
  if (selected === "own") return own.trim() === "" ? null : { selected: [], own };
  return selected === null ? null : { selected: [selected], own: null };
}

/** Shows one question at a time and keeps the choice of each. */
function OpenQuestions(props: { questions: QuestionDto[]; headingId: string; disabled: boolean; onSend: (answers: AnswerDto[]) => Promise<void> }) {
  const { questions, headingId, disabled, onSend } = props;
  const count = questions.length;
  const [position, setPosition] = useState(0);
  const [choices, setChoices] = useState<Choice[]>(() => questions.map(() => ({ selected: null, own: "" })));
  const questionRef = useRef<HTMLLegendElement>(null);
  const last = position === count - 1;
  const answers = choices.map(answerOf);
  const forwardDisabled = disabled || answers[position] === null;
  const goTo = (next: number) => {
    flushSync(() => setPosition(next));
    questionRef.current?.focus();
  };
  /** "Next", or "Send answers" at the last question; the questions before it have an answer, else "Next" had stopped there. */
  const forward = () => {
    if (forwardDisabled) return;
    if (last) void onSend(answers.filter((answer) => answer !== null));
    else goTo(position + 1);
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
        onChoose={(choice) => setChoices(choices.with(position, choice))}
        onSubmit={forward}
      />
      <div className="questions__foot" aria-live="off">
        <div className="questions__actions">
          {position > 0 && (
            <button type="button" className="button" aria-disabled={disabled || undefined} onClick={() => !disabled && goTo(position - 1)}>
              {messages["UI-003.previousQuestion"]}
            </button>
          )}
          <button
            type="button"
            className="button button--primary"
            aria-disabled={forwardDisabled || undefined}
            // The second click of a double click may have been meant for "Next", which stood here before.
            onClick={({ detail }) => (!last || detail < 2) && forward()}
          >
            {messages[last ? "UI-003.sendAnswers" : "UI-003.nextQuestion"]}
          </button>
        </div>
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
  return (
    <fieldset className="questions__question" role="radiogroup" disabled={disabled}>
      <legend ref={questionRef} tabIndex={-1}>
        {question.question}
      </legend>
      <div className="questions__options" aria-live="off">
        {question.options.map((option, index) => {
          const optionId = `${baseId}-${index}`;
          return (
            <label key={option.label} className="questions__option">
              <input
                type="radio"
                name={baseId}
                checked={choice.selected === index}
                onChange={() => onChoose({ ...choice, selected: index })}
                // The label also holds the description, which would become part of the name.
                aria-labelledby={`${optionId}-label`}
                aria-describedby={`${optionId}-description`}
              />
              <OptionText option={option} id={optionId} />
            </label>
          );
        })}
        <label className="questions__option">
          <input type="radio" name={baseId} checked={choice.selected === "own"} onChange={() => onChoose({ ...choice, selected: "own" })} />
          <span className="questions__label">{messages["UI-003.ownAnswer"]}</span>
        </label>
        <textarea
          className="questions__own"
          rows={2}
          aria-label={messages["UI-003.ownAnswerField"]}
          value={choice.own}
          onChange={(event) => onChoose({ selected: "own", own: event.target.value })}
          onKeyDown={(event) => {
            if (!isSubmitKey(event.nativeEvent, "enter")) return;
            event.preventDefault();
            // Never another option: the planner sees the cursor in this text. Not by key repeat either: the key may still
            // be down from the question before.
            if (choice.selected === "own" && !event.repeat) onSubmit();
          }}
        />
      </div>
    </fieldset>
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
