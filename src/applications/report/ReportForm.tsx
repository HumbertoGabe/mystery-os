import { useState } from "react";
import type { QuestionHints } from "../../case-engine/hints.ts";
import type { StoredAnswer } from "../../case-engine/report-types.ts";
import type { ReportDraft } from "../../case-engine/reports.ts";
import { hints as hintService, reports } from "../../case-engine/workspace.ts";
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
  /** By question. Null when there are none to give. */
  hints: Record<string, QuestionHints> | null;
  onSubmitted: (reportId: string) => void;
};

export function ReportForm({ caseId, draft, evidence, hints, onSubmitted }: ReportFormProps) {
  const { title, questions } = draft;
  // Typed text lives here: reading it back from the database would move the cursor.
  const [answers, setAnswers] = useState<Record<string, StoredAnswer>>(() =>
    Object.fromEntries(draft.answers.map((answer) => [answer.questionId, answer])),
  );
  const [showsCheck, setShowsCheck] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [isUnconfirmed, setIsUnconfirmed] = useState(false);
  const [answerHintFor, setAnswerHintFor] = useState<string | null>(null);

  const takeHint = (questionId: string) => {
    hintService.take(caseId, questionId).catch(reportStorageFailure);
  };

  const answerTo = (questionId: string): StoredAnswer =>
    answers[questionId] ?? { caseId, questionId, explanation: "", evidenceIds: [] };
  const issues = questions.flatMap((question, index) => {
    const { answer, evidenceIds } = answerTo(question.id);
    const name = `Quesito ${String(index + 1)}`;
    if (!isAnswered(question, answer)) return [`${name}: sem resposta.`];
    const hasEvidence = evidence.some(({ id }) => evidenceIds.includes(id));
    return hasEvidence ? [] : [`${name}: resposta sem evidência.`];
  });

  const submit = async (isFinal = false) => {
    setIsBusy(true);
    try {
      const result = await reports.submit(caseId, { isFinal });
      if (result.ok) onSubmitted(result.value.id);
      else if (result.error.code === "NOT_CONFIRMED") setIsUnconfirmed(true);
    } catch (error) {
      reportStorageFailure(error);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="relative flex h-full flex-col text-sm">
      <div className="min-h-0 flex-1 overflow-auto bg-black/20 p-5">
        <div className="paper mx-auto max-w-[80ch] rounded-sm px-9 pt-8 pb-3 shadow-xl shadow-black/40">
          <header className="border-b border-border pb-3">
            <div className="mb-3 border-b-3 border-double border-current pb-3 text-center">
              <p className="font-serif text-3xl font-bold">Laudo pericial</p>
              <h3 className="mt-1 text-base wrap-anywhere">{title}</h3>
            </div>
            <p className="text-text-secondary">
              Tudo é salvo enquanto você escreve. O caso só se encerra quando você entregar o laudo.
            </p>
          </header>
          {questions.map((question, index) => (
            <QuestionForm
              key={question.id}
              number={index + 1}
              question={question}
              answer={answerTo(question.id)}
              evidence={evidence}
              hints={hints?.[question.id]}
              onHint={() => {
                if (hints?.[question.id]?.nextLevel === 3) setAnswerHintFor(question.id);
                else takeHint(question.id);
              }}
              onChange={(answer) => {
                setAnswers((current) => ({ ...current, [question.id]: answer }));
                reports.saveAnswer(answer).catch(reportStorageFailure);
              }}
            />
          ))}
        </div>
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
      {answerHintFor !== null && (
        <ConfirmDialog
          label="Confirmar dica"
          text="A próxima dica entrega a resposta deste ponto."
          detail="As duas primeiras continuam aqui, se você quiser tentar mais um pouco."
          action="Quero a resposta"
          onConfirm={() => {
            takeHint(answerHintFor);
          }}
          onClose={() => {
            setAnswerHintFor(null);
          }}
        />
      )}
      {isUnconfirmed && (
        <ConfirmDialog
          label="Laudo não confirmado"
          text="Alguma coisa neste laudo não se confirma."
          detail="Você pode voltar ao caso e continuar, ou encerrar assim mesmo e ver o final."
          cancel="Voltar ao caso"
          action="Encerrar"
          onConfirm={() => void submit(true)}
          onClose={() => {
            setIsUnconfirmed(false);
          }}
        />
      )}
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
