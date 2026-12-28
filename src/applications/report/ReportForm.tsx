import { useState } from "react";
import type { StoredAnswer } from "../../case-engine/report-types.ts";
import type { ReportDraft } from "../../case-engine/reports.ts";
import { reports } from "../../case-engine/workspace.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import type { EvidenceItem } from "../../services/evidence/types.ts";
import { ConfirmDialog } from "../../shared/components/ConfirmDialog.tsx";
import { Button } from "../../shared/components/controls.tsx";
import { isAnswered } from "./answers.ts";
import { QuestionForm } from "./QuestionForm.tsx";

type ReportFormProps = {
  caseId: string;
  draft: ReportDraft;
  evidence: EvidenceItem[];
  onSubmitted: (reportId: string) => void;
};

export function ReportForm({ caseId, draft, evidence, onSubmitted }: ReportFormProps) {
  const { title, questions } = draft;
  // Typed text lives here: reading it back from the database would move the cursor.
  const [answers, setAnswers] = useState<Record<string, StoredAnswer>>(() =>
    Object.fromEntries(draft.answers.map((answer) => [answer.questionId, answer])),
  );
  const [showsCheck, setShowsCheck] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const answerTo = (questionId: string): StoredAnswer =>
    answers[questionId] ?? { caseId, questionId, explanation: "", evidenceIds: [] };
  const issues = questions.flatMap((question, index) => {
    const { answer, evidenceIds } = answerTo(question.id);
    const name = `Quesito ${String(index + 1)}`;
    if (!isAnswered(question, answer)) return [`${name}: sem resposta.`];
    const hasEvidence = evidence.some(({ id }) => evidenceIds.includes(id));
    return hasEvidence ? [] : [`${name}: resposta sem evidência.`];
  });

  const submit = async () => {
    setIsBusy(true);
    try {
      const result = await reports.submit(caseId);
      if (result.ok) onSubmitted(result.value.id);
    } catch (error) {
      reportStorageFailure(error);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="relative flex h-full flex-col text-sm">
      <header className="border-b border-border px-5 py-3">
        <h3 className="text-base font-semibold wrap-anywhere">{title}</h3>
        <p className="text-xs text-text-secondary">
          Tudo é salvo enquanto você escreve. O caso só se encerra quando você entregar o laudo.
        </p>
      </header>
      <div className="min-h-0 flex-1 overflow-auto">
        {questions.map((question, index) => (
          <QuestionForm
            key={question.id}
            number={index + 1}
            question={question}
            answer={answerTo(question.id)}
            evidence={evidence}
            onChange={(answer) => {
              setAnswers((current) => ({ ...current, [question.id]: answer }));
              reports.saveAnswer(answer).catch(reportStorageFailure);
            }}
          />
        ))}
      </div>
      {showsCheck && (
        <section aria-label="Conferência" className="border-t border-border bg-elevated px-5 py-3">
          {issues.length === 0 ? (
            <p>Todos os quesitos têm resposta e evidência.</p>
          ) : (
            <ul>
              {issues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          )}
          <p className="mt-1 text-xs text-text-secondary">
            A Conferência não diz se as respostas estão certas.
          </p>
        </section>
      )}
      <footer className="flex justify-end gap-2 border-t border-border p-3">
        <Button
          aria-pressed={showsCheck}
          onClick={() => {
            setShowsCheck(!showsCheck);
          }}
        >
          Conferência
        </Button>
        <Button
          tone="primary"
          disabled={isBusy}
          onClick={() => {
            setIsConfirming(true);
          }}
        >
          {isBusy ? "Entregando…" : "Entregar laudo"}
        </Button>
      </footer>
      {isConfirming && (
        <ConfirmDialog
          label="Confirmar entrega"
          text="Entregar o laudo e encerrar o caso?"
          detail={
            issues.length === 0
              ? "Depois disso, as respostas não podem mudar."
              : `A Conferência tem ${issues.length === 1 ? "1 pendência" : `${String(issues.length)} pendências`}. Depois da entrega, as respostas não podem mudar.`
          }
          action="Entregar"
          onConfirm={() => void submit()}
          onClose={() => {
            setIsConfirming(false);
          }}
        />
      )}
    </div>
  );
}
