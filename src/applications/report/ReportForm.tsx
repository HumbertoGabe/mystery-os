import { Fragment, useState } from "react";
import type { QuestionHints } from "../../case-engine/hints.ts";
import type { StoredAnswer } from "../../case-engine/report-types.ts";
import type { ReportDraft, ReportError } from "../../case-engine/reports.ts";
import { hints as hintService, reports } from "../../case-engine/workspace.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { playMusic } from "../../desktop/sound/music.ts";
import type { EvidenceItem } from "../../services/evidence/types.ts";
import { ConfirmDialog } from "../../shared/components/ConfirmDialog.tsx";
import { Button } from "../../shared/components/controls.tsx";
import { isAnswered } from "./answers.ts";
import { DecisionForm } from "./DecisionForm.tsx";
import { GroupCheck } from "./GroupCheck.tsx";
import { QuestionForm } from "./QuestionForm.tsx";

type ReportFormProps = {
  caseId: string;
  draft: ReportDraft;
  evidence: EvidenceItem[];
  /** By question. Null when there are none to give. */
  hints: Record<string, QuestionHints> | null;
  newQuestionIds: string[];
  /** The one to show first. */
  questionId: string | undefined;
  onSubmitted: (reportId: string) => void;
};

function describeFailure({ unconfirmed }: ReportError): string {
  if (unconfirmed === undefined) {
    return "Alguma coisa neste laudo não se confirma, ou ainda falta descobrir.";
  }
  if (unconfirmed === 0) return "O que você respondeu se confirma, mas ainda falta descobrir algo.";
  return unconfirmed === 1
    ? "1 quesito não se confirma."
    : `${String(unconfirmed)} quesitos não se confirmam.`;
}

export function ReportForm(props: ReportFormProps) {
  const { caseId, draft, evidence, hints, newQuestionIds, questionId, onSubmitted } = props;
  const { title, questions, groups, decisions, hasResolution } = draft;
  // Typed text lives here: reading it back from the database would move the cursor.
  const [answers, setAnswers] = useState<Record<string, StoredAnswer>>(() =>
    Object.fromEntries(draft.answers.map((answer) => [answer.questionId, answer])),
  );
  const [showsCheck, setShowsCheck] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [failure, setFailure] = useState<ReportError | null>(null);
  const [isGivingUp, setIsGivingUp] = useState(false);
  const [answerHintFor, setAnswerHintFor] = useState<string | null>(null);

  const giveUp = hasResolution ? "Desistir e ver a resolução" : "Desistir e ver o final";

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
  decisions.forEach(({ id }, index) => {
    if (!answerTo(id).answer) issues.push(`Decisão ${String(index + 1)}: em aberto.`);
  });
  const change = (answer: StoredAnswer) => {
    setAnswers((current) => ({ ...current, [answer.questionId]: answer }));
    reports.saveAnswer(answer).catch(reportStorageFailure);
  };
  const numberOf = (id: string) => questions.findIndex((question) => question.id === id) + 1;

  const submit = async (isFinal = false) => {
    setIsBusy(true);
    try {
      const result = await reports.submit(caseId, { isFinal });
      const isDelivered = result.ok || result.error.code === "NOT_CONFIRMED";
      // The same whether it is confirmed or not.
      if (isDelivered) playMusic("submitted");
      if (result.ok) onSubmitted(result.value.id);
      else if (result.error.code === "NOT_CONFIRMED") setFailure(result.error);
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
              Tudo é salvo enquanto você escreve. Se o laudo entregue não se confirmar, dá para
              tentar de novo.
            </p>
          </header>
          {questions.map((question, index) => {
            const group = groups.find(({ questionIds }) => questionIds.includes(question.id));
            const numbers = group?.questionIds.map(numberOf).sort((a, b) => a - b) ?? [];
            return (
              <Fragment key={question.id}>
                <QuestionForm
                  number={index + 1}
                  isConfirmed={group?.state === "confirmed"}
                  question={question}
                  isNew={newQuestionIds.includes(question.id)}
                  isSought={question.id === questionId}
                  answer={answerTo(question.id)}
                  evidence={evidence}
                  hints={hints?.[question.id]}
                  onHint={() => {
                    if (hints?.[question.id]?.nextLevel === 3) setAnswerHintFor(question.id);
                    else takeHint(question.id);
                  }}
                  onChange={change}
                />
                {group && numbers.at(-1) === index + 1 && (
                  <GroupCheck caseId={caseId} group={group} numbers={numbers} />
                )}
              </Fragment>
            );
          })}
          {decisions.length > 0 && (
            <section aria-label="Decisões do perito" className="border-t border-border py-5">
              <h4 className="font-serif text-xl font-bold">Decisões do perito</h4>
              <p className="mt-1 text-text-secondary">
                Aqui não há certo nem errado. O que você decidir muda o que acontece depois.
              </p>
              {decisions.map((decision, index) => (
                <DecisionForm
                  key={decision.id}
                  number={index + 1}
                  decision={decision}
                  choice={answerTo(decision.id).answer}
                  onChoose={(answer) => {
                    change({ ...answerTo(decision.id), answer });
                  }}
                />
              ))}
            </section>
          )}
        </div>
      </div>
      {showsCheck && (
        <section aria-label="Conferência" className="border-t border-border bg-elevated px-5 py-3">
          {issues.length === 0 ? (
            <p>Não falta preencher nada.</p>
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
      {failure && (
        <ConfirmDialog
          label="Laudo não confirmado"
          text={describeFailure(failure)}
          detail="Suas respostas continuam aqui. Volte às pistas e entregue de novo quando quiser."
          cancel="Tentar de novo"
          action={giveUp}
          onConfirm={() => {
            setIsGivingUp(true);
          }}
          onClose={() => {
            setFailure(null);
          }}
        />
      )}
      {isGivingUp && (
        <ConfirmDialog
          label="Desistir do caso"
          text="Desistir e encerrar o caso?"
          detail={
            hasResolution
              ? "Você vai ler o que aconteceu de verdade. Depois disso, só reiniciando o caso."
              : "Este caso não tem uma resolução escrita, só o final das suas respostas."
          }
          cancel="Continuar no caso"
          action={giveUp}
          onConfirm={() => void submit(true)}
          onClose={() => {
            setIsGivingUp(false);
          }}
        />
      )}
      {isConfirming && (
        <ConfirmDialog
          label="Confirmar entrega"
          text="Entregar o laudo?"
          detail={
            (issues.length === 0
              ? ""
              : `A Conferência tem ${issues.length === 1 ? "1 pendência" : `${String(issues.length)} pendências`}. `) +
            "Se tudo se confirmar, o caso se encerra. Se não, você pode tentar de novo."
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
