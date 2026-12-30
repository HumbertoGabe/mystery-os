import type { QuestionHints } from "../../case-engine/hints.ts";
import { Button } from "../../shared/components/controls.tsx";

/** What was already said about a question, and the way to ask for more. */
export function HintBox({ hints, onAsk }: { hints: QuestionHints; onAsk: () => void }) {
  const { texts, nextLevel } = hints;
  return (
    <section aria-label="Dicas">
      {texts.length > 0 && (
        <ol className="mb-3 flex flex-col gap-1 border-l-2 border-accent pl-3 select-text">
          {texts.map((text, index) => (
            <li key={index} className="arrive">
              {text}
            </li>
          ))}
        </ol>
      )}
      {nextLevel === null ? (
        <p className="text-xs text-text-secondary">
          Não há dica nova: você já passou pelo que responde a este quesito.
        </p>
      ) : (
        <Button onClick={onAsk}>
          {texts.length === 0 ? "Pedir uma dica" : "Pedir outra dica"}
        </Button>
      )}
    </section>
  );
}
