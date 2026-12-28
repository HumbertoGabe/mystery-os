import type { ClosedReport, QuestionResult } from "../../case-engine/report-types.ts";
import { formatInvestigationTime } from "../../services/clock/investigation-clock.ts";
import { formatDateTime } from "../../shared/text.ts";
import { CustodyLog, toolLabels } from "../evidence/CustodyLog.tsx";
import { describeAnswer } from "./answers.ts";

const results: Record<QuestionResult, { label: string; style: string }> = {
  proven: { label: "Comprovado", style: "text-success" },
  unproven: { label: "Correto, sem prova suficiente", style: "text-warning" },
  unconfirmed: { label: "Não confirmado", style: "text-danger" },
};

const difficultyLabels = { relaxed: "Relaxado", normal: "Normal", realistic: "Realista" };

export function ReportDocument({ report }: { report: ClosedReport }) {
  const { ending, questions, hiddenQuestions, method } = report;
  return (
    <article aria-label="Laudo pericial" className="mx-auto max-w-[75ch] p-6 text-sm leading-6 select-text">
      <header className="border-b border-border pb-4">
        <h3 className="text-xl font-semibold wrap-anywhere">Laudo pericial: {report.title}</h3>
        <p className="text-text-secondary">
          Caso {report.caseId}, versão {report.version}
          <br />
          Data do caso: {formatDateTime(report.startsAt, report.timeZone)}
          <br />
          Entregue em {formatDateTime(report.submittedAt)}, com{" "}
          {formatInvestigationTime(report.investigationMs)} de investigação
          {report.hintsUsed !== undefined && (
            <>
              <br />
              Dicas usadas: {report.hintsUsed}
              {report.difficulty && ` (modo ${difficultyLabels[report.difficulty]})`}
            </>
          )}
        </p>
      </header>

      <section aria-label="Conclusão" className="border-b border-border py-4">
        <h4 className="text-lg font-semibold">{ending.title}</h4>
        <p className="mt-2 whitespace-pre-line">{ending.text}</p>
      </section>

      <section aria-label="Quesitos" className="border-b border-border py-4">
        <h4 className="font-semibold">Quesitos</h4>
        <ol>
          {questions.map(({ question, answer, explanation, result, evidence }, index) => (
            <li key={question.id} className="mt-4 break-inside-avoid">
              <p className="font-medium wrap-anywhere">
                {index + 1}. {question.text}
              </p>
              <p className="wrap-anywhere">
                {describeAnswer(question, answer)}
                <span className={`ml-2 font-medium ${results[result].style}`}>
                  {results[result].label}
                </span>
              </p>
              {explanation !== "" && (
                <p className="whitespace-pre-line text-text-secondary">{explanation}</p>
              )}
              <ul className="mt-1 border-l border-border pl-3">
                {evidence.map(({ number, title, sha256, findings, crops = [] }) => (
                  <li key={number} className="mt-1 wrap-anywhere">
                    Evidência {number}: {title}
                    <span className="block font-mono text-xs text-text-secondary">{sha256}</span>
                    {findings.map(({ tool, label, value }) => (
                      <span key={`${tool}:${label}:${value}`} className="block text-xs">
                        {label}: {value} ({toolLabels[tool]})
                      </span>
                    ))}
                    {crops.map(({ label, image }, position) => (
                      <figure key={position} className="mt-2 break-inside-avoid">
                        <img src={image} alt={label} className="max-h-72 max-w-full rounded" />
                        <figcaption className="text-xs text-text-secondary">{label}</figcaption>
                      </figure>
                    ))}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
        {hiddenQuestions > 0 && (
          <p className="mt-4 text-text-secondary">
            {hiddenQuestions === 1
              ? "1 quesito não chegou a ser revelado."
              : `${String(hiddenQuestions)} quesitos não chegaram a ser revelados.`}
          </p>
        )}
      </section>

      <section aria-label="Método" className="py-4">
        <h4 className="mb-2 font-semibold">Método</h4>
        {method.length === 0 ? (
          <p className="text-text-secondary">Nenhuma evidência foi anexada.</p>
        ) : (
          <CustodyLog log={method} />
        )}
      </section>
    </article>
  );
}
