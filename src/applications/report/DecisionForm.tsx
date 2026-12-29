import type { VisibleDecision } from "../../case-engine/report-types.ts";
import type { Answer } from "../../services/crypto/canonical.ts";

type DecisionFormProps = {
  number: number;
  decision: VisibleDecision;
  choice: Answer | undefined;
  onChoose: (optionId: string) => void;
};

const questions = {
  version: "Qual versão o laudo adota?",
  private: "Isto é pessoal. Vai para o laudo?",
};

/** Which version to adopt, or whether something private goes in. Nobody grades it. */
export function DecisionForm({ number, decision, choice, onChoose }: DecisionFormProps) {
  const { id, kind, text, options } = decision;
  return (
    <fieldset className="mt-5 border-l-3 border-accent pl-4">
      <legend className="sr-only">{`Decisão ${String(number)}: ${text}`}</legend>
      <p aria-hidden="true" className="text-base font-semibold wrap-anywhere">
        {number}. {text}
      </p>
      <p className="mb-2 text-text-secondary">{questions[kind]}</p>
      <div className="flex flex-col gap-1.5">
        {options.map((option) => (
          <label key={option.id} className="flex items-center gap-2">
            <input
              type="radio"
              name={id}
              checked={choice === option.id}
              onChange={() => {
                onChoose(option.id);
              }}
              className="accent-accent"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
