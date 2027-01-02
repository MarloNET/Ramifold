import { useId, useState } from "react";
import type { AnswerDto, AskedQuestionsDto, QuestionDto } from "../../../shared/api-schemas";
import { Icon } from "../../components/Icon";
import { messages } from "../../text/messages";
import { Toggle } from "./ResultChangeView";

// The question of the AI (#558), below its answer in the chat: open with its options and "Send answers"; answered only
// the heading, because question and answer stand in the message below; closed behind "Show questions". All texts of the
// AI are plain text. The chat is a live region that announces only heading and question.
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

function OpenQuestion({ question, disabled, onSend }: { question: QuestionDto; disabled: boolean; onSend: (answer: AnswerDto) => Promise<void> }) {
  const [selected, setSelected] = useState<number | null>(null);
  const baseId = useId();
  const sendDisabled = disabled || selected === null;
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
                  checked={selected === index}
                  onChange={() => setSelected(index)}
                  // The label also holds the description, which would become part of the name.
                  aria-labelledby={`${optionId}-label`}
                  aria-describedby={`${optionId}-description`}
                />
                <OptionText option={option} id={optionId} />
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="questions__foot" aria-live="off">
        <button
          type="button"
          className="button button--primary"
          aria-disabled={sendDisabled || undefined}
          onClick={() => !sendDisabled && void onSend({ selected: [selected], own: null })}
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
