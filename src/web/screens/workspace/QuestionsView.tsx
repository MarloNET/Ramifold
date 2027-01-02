import { useId, useState } from "react";
import type { AnswerDto, AskedQuestionsDto, QuestionDto } from "../../../shared/api-schemas";
import { Icon } from "../../components/Icon";
import { isSubmitKey } from "../../components/keyboard-submit";
import { messages } from "../../text/messages";
import { Toggle } from "./ResultChangeView";

// The question of the AI (#558), below its answer in the chat: open with its options and "Send answers"; answered only
// the heading, because question and answer stand in the message below; closed behind "Show questions". All texts of the
// AI are plain text. Ramifold adds "Own answer" as the last option (#560): typing chooses it. The chat is a live region that announces only heading and question.
// The tool takes one question with one answer; a card for several comes with #559.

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
      <h3 id={headingId}>
        {state === "answered" && <Icon name="accept" />}
        {messages[`UI-003.questions.${state}`]}
      </h3>
      {state === "open" && <OpenQuestion question={questions[0]!} disabled={props.disabled} onSend={(answer) => props.onSend(id, [answer])} />}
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

function OpenQuestion({ question, disabled, onSend }: { question: QuestionDto; disabled: boolean; onSend: (answer: AnswerDto) => Promise<void> }) {
  const [choice, setChoice] = useState<Choice>({ selected: null, own: "" });
  const baseId = useId();
  const answer = disabled ? null : answerOf(choice);
  const send = () => {
    if (answer !== null) void onSend(answer);
  };
  return (
    <>
      <fieldset className="questions__question" role="radiogroup" disabled={disabled}>
        <legend>{question.question}</legend>
        <div className="questions__options" aria-live="off">
          {question.options.map((option, index) => {
            const optionId = `${baseId}-${index}`;
            return (
              <label key={option.label} className="questions__option">
                <input
                  type="radio"
                  name={baseId}
                  checked={choice.selected === index}
                  onChange={() => setChoice({ ...choice, selected: index })}
                  // The label also holds the description, which would become part of the name.
                  aria-labelledby={`${optionId}-label`}
                  aria-describedby={`${optionId}-description`}
                />
                <OptionText option={option} id={optionId} />
              </label>
            );
          })}
          <label className="questions__option">
            <input type="radio" name={baseId} checked={choice.selected === "own"} onChange={() => setChoice({ ...choice, selected: "own" })} />
            <span className="questions__label">{messages["UI-003.ownAnswer"]}</span>
          </label>
          <textarea
            className="questions__own"
            rows={2}
            aria-label={messages["UI-003.ownAnswerField"]}
            value={choice.own}
            onChange={(event) => setChoice({ selected: "own", own: event.target.value })}
            onKeyDown={(event) => {
              if (!isSubmitKey(event.nativeEvent, "enter")) return;
              event.preventDefault();
              // Never another option: the planner sees the cursor in this text.
              if (choice.selected === "own") send();
            }}
          />
        </div>
      </fieldset>
      <div className="questions__foot" aria-live="off">
        <button
          type="button"
          className="button button--primary"
          aria-disabled={answer === null || undefined}
          onClick={send}
        >
          {messages["UI-003.sendAnswers"]}
        </button>
        <p>{messages["UI-003.questionClosesHint"]}</p>
      </div>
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
