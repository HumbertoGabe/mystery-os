import { useEffect, useRef } from "react";
import { MAX_EVIDENCE } from "../../case-engine/report.ts";
import type { QuestionHints } from "../../case-engine/hints.ts";
import type { StoredAnswer, VisibleQuestion } from "../../case-engine/report-types.ts";
import type { Answer } from "../../services/crypto/canonical.ts";
import type { EvidenceItem } from "../../services/evidence/types.ts";
import { Button, inputStyle, NewMark } from "../../shared/components/controls.tsx";
import { precisionLabels } from "./answers.ts";

type FieldProps = {
  question: VisibleQuestion;
  answer: Answer | undefined;
  onChange: (answer: Answer) => void;
};

const hours = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0"));

function DateField({ question, answer, onChange }: FieldProps) {
  const value = typeof answer === "string" ? answer : "";
  const { precision = "minute", timeZone = "" } = question;
  const [day = "", hour = ""] = value.split("T");
  return (
    <div>
      <div className="flex gap-2">
        {precision === "minute" ? (
          <input
            type="datetime-local"
            aria-label="Data e hora"
            value={value}
            onChange={(event) => {
              onChange(event.target.value);
            }}
            className={inputStyle}
          />
        ) : (
          <input
            type="date"
            aria-label="Data"
            value={day}
            onChange={(event) => {
              const { value: next } = event.target;
              onChange(precision === "day" ? next : `${next}T${hour}`);
            }}
            className={inputStyle}
          />
        )}
        {precision === "hour" && (
          <select
            aria-label="Hora"
            value={hour}
            onChange={(event) => {
              onChange(`${day}T${event.target.value}`);
            }}
            className={inputStyle}
          >
            <option value="">Hora</option>
            {hours.map((option) => (
              <option key={option} value={option}>
                {option}h
              </option>
            ))}
          </select>
        )}
      </div>
      <p className="mt-1 text-xs text-text-secondary">
        Informe {precisionLabels[precision]}, no fuso {timeZone}.
      </p>
    </div>
  );
}

function AnswerField({ question, answer, onChange }: FieldProps) {
  if (question.type === "date") return <DateField {...{ question, answer, onChange }} />;
  if (question.type === "code") {
    return (
      <input
        aria-label="Resposta"
        autoComplete="off"
        value={typeof answer === "string" ? answer : ""}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className={`${inputStyle} w-64 font-mono`}
      />
    );
  }
  const isMultiple = question.type === "multiple";
  const chosen = typeof answer === "string" ? [answer] : (answer ?? []);
  return (
    <div className="flex flex-col gap-1.5">
      {question.options?.map(({ id, label }) => (
        <label key={id} className="flex items-center gap-2">
          <input
            type={isMultiple ? "checkbox" : "radio"}
            name={question.id}
            checked={chosen.includes(id)}
            onChange={(event) => {
              if (!isMultiple) onChange(id);
              else if (event.target.checked) onChange([...chosen, id]);
              else onChange(chosen.filter((other) => other !== id));
            }}
            className="accent-accent"
          />
          {label}
        </label>
      ))}
    </div>
  );
}

export function QuestionNumber({ number }: { number: number }) {
  return (
    <span className="absolute left-0 grid size-9 place-content-center rounded-full border-2 border-accent font-serif text-lg font-bold text-accent">
      {number}
    </span>
  );
}

export function QuestionForm(props: {
  number: number;
  question: VisibleQuestion;
  /** Revealed during the case, and not seen before. */
  isNew: boolean;
  /** Its group was checked and holds, so it no longer changes. */
  isConfirmed: boolean;
  /** The player asked to be taken to it. */
  isSought: boolean;
  answer: StoredAnswer;
  evidence: EvidenceItem[];
  hints: QuestionHints | undefined;
  onHint: () => void;
  onChange: (answer: StoredAnswer) => void;
}) {
  const {
    number,
    question,
    isNew,
    isConfirmed,
    isSought,
    answer,
    evidence,
    hints,
    onHint,
    onChange,
  } = props;
  const ref = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    if (isSought) ref.current?.scrollIntoView({ block: "center" });
  }, [isSought]);

  const attached = answer.evidenceIds.filter((id) => evidence.some((item) => item.id === id));
  return (
    <fieldset ref={ref} className="relative border-b border-border py-5 pl-13 last:border-0">
      <legend className="sr-only">{question.text}</legend>
      <div aria-hidden="true">
        <QuestionNumber number={number} />
        <h4 className="mb-3 flex items-start gap-3 pt-1.5 text-base font-semibold">
          <span className="min-w-0 flex-1 wrap-anywhere">{question.text}</span>
          {isNew && <NewMark>Novo</NewMark>}
          {isConfirmed && <span className="shrink-0 text-sm text-success">Conferido</span>}
        </h4>
      </div>
      <fieldset disabled={isConfirmed} className="contents">
        <AnswerField
          question={question}
          answer={answer.answer}
          onChange={(next) => {
            onChange({ ...answer, answer: next });
          }}
        />
        <details className="mt-4" open={attached.length > 0 ? true : undefined}>
          <summary className="cursor-pointer text-text-secondary">
            Evidências anexadas: {attached.length} de até {MAX_EVIDENCE}
          </summary>
          <div className="mt-2 flex flex-col gap-1.5">
            {evidence.length === 0 && (
              <p className="text-text-secondary">Você ainda não salvou nenhuma evidência.</p>
            )}
            {evidence.map(({ id, number: itemNumber, title }) => {
              const isAttached = attached.includes(id);
              return (
                <label key={id} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={isAttached}
                    disabled={!isAttached && attached.length >= MAX_EVIDENCE}
                    onChange={() => {
                      const evidenceIds = isAttached
                        ? attached.filter((other) => other !== id)
                        : [...attached, id];
                      onChange({ ...answer, evidenceIds });
                    }}
                    className="accent-accent"
                  />
                  <span className="wrap-anywhere">
                    {itemNumber}. {title}
                  </span>
                </label>
              );
            })}
          </div>
        </details>
        <label className="mt-4 flex flex-col gap-1 text-text-secondary">
          Explicação (opcional, não é avaliada)
          <textarea
            rows={2}
            value={answer.explanation}
            onChange={(event) => {
              onChange({ ...answer, explanation: event.target.value });
            }}
            className={`${inputStyle} resize-y`}
          />
        </label>
      </fieldset>
      {hints && !isConfirmed && (
        <section aria-label="Dicas" className="mt-4">
          {hints.texts.length > 0 && (
            <ol className="mb-3 flex flex-col gap-1 border-l-2 border-accent pl-3 select-text">
              {hints.texts.map((text, index) => (
                <li key={index}>{text}</li>
              ))}
            </ol>
          )}
          {hints.nextLevel === null ? (
            <p className="text-xs text-text-secondary">
              Não há dica nova: você já passou pelo que responde a este quesito.
            </p>
          ) : (
            <Button onClick={onHint}>
              {hints.texts.length === 0 ? "Pedir uma dica" : "Pedir outra dica"}
            </Button>
          )}
        </section>
      )}
    </fieldset>
  );
}
