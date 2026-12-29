import type { ClosedReport, QuestionResult } from "../../case-engine/report-types.ts";
import { formatInvestigationTime } from "../../services/clock/investigation-clock.ts";
import { formatDateTime } from "../../shared/text.ts";
import { CustodyLog, toolLabels } from "../evidence/CustodyLog.tsx";
import { describeAnswer } from "./answers.ts";
import { QuestionNumber } from "./QuestionForm.tsx";

const results: Record<QuestionResult, { label: string; style: string }> = {
  proven: { label: "Comprovado", style: "text-success" },
  unproven: { label: "Correto, sem prova suficiente", style: "text-warning" },
  unconfirmed: { label: "Não confirmado", style: "text-danger" },
};

const difficultyLabels = { relaxed: "Relaxado", normal: "Normal", realistic: "Realista" };

export function ReportDocument({ report }: { report: ClosedReport }) {
  const { ending, questions, hiddenQuestions, method, failedAttempts, resolution, revelations } =
    report;
  const { interruptedInterviews = 0, deniedRequests = 0, decisions = [] } = report;
  return (
    <article
      aria-label="Laudo pericial"
      className="mx-auto max-w-[80ch] p-9 text-sm leading-6 select-text"
    >
      <header className="border-b border-border pb-4">
        <h3
          aria-label={`Laudo pericial: ${report.title}`}
          className="mb-3 border-b-3 border-double border-current pb-3 text-center font-serif text-3xl font-bold"
        >
          Laudo pericial
          <span className="block font-sans text-base font-normal wrap-anywhere">
            {report.title}
          </span>
        </h3>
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
          {failedAttempts !== undefined && failedAttempts > 0 && (
            <>
              <br />
              Entregas não confirmadas antes desta: {failedAttempts}
            </>
          )}
          {interruptedInterviews > 0 && (
            <>
              <br />
              Depoimentos interrompidos: {interruptedInterviews}
            </>
          )}
          {deniedRequests > 0 && (
            <>
              <br />
              Pedidos negados: {deniedRequests}
            </>
          )}
        </p>
      </header>

      <section aria-label="Conclusão" className="border-b border-border py-5">
        <p className="seal float-right mb-2 ml-5 rotate-5 rounded-md border-4 border-current px-4 py-1.5 text-center text-danger">
          <span className="block font-serif text-2xl leading-7 font-bold">Encerrado</span>
          <span className="text-xs font-semibold">{formatDateTime(report.submittedAt)}</span>
        </p>
        <h4 className="font-serif text-xl font-bold">{ending.title}</h4>
        <p className="mt-2 whitespace-pre-line">{ending.text}</p>
      </section>

      {resolution !== undefined && (
        <section aria-label="Resolução" className="border-b border-border py-5">
          <h4 className="font-serif text-xl font-bold">O que aconteceu</h4>
          <p className="mt-2 whitespace-pre-line">{resolution}</p>
        </section>
      )}

      {revelations !== undefined && (
        <section aria-label="Onde estava cada coisa" className="border-b border-border py-5">
          <h4 className="font-serif text-xl font-bold">Onde estava cada coisa</h4>
          <ol className="mt-3 space-y-4">
            {revelations.map(({ text, sources }, index) => (
              <li key={index} className="break-inside-avoid border-l-3 border-accent pl-4">
                <p className="whitespace-pre-line">{text}</p>
                <ul className="mt-1.5 text-text-secondary">
                  {sources.map(({ name, deviceName, evidenceNumber }) => (
                    <li key={`${deviceName}:${name}`} className="wrap-anywhere">
                      <span className="font-semibold">{name}</span>
                      {deviceName !== "" && `, em ${deviceName}`}.{" "}
                      {evidenceNumber === undefined ? (
                        "Você não salvou."
                      ) : (
                        <span className="font-semibold text-success">
                          Sua evidência {evidenceNumber}.
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section aria-label="Quesitos" className="border-b border-border py-4">
        <h4 className="font-serif text-lg font-bold">Quesitos</h4>
        <ol>
          {questions.map(({ question, answer, explanation, result, evidence }, index) => (
            <li key={question.id} className="relative mt-5 break-inside-avoid pl-13">
              <QuestionNumber number={index + 1} />
              <p className="pt-1 text-base font-semibold wrap-anywhere">{question.text}</p>
              <p className="wrap-anywhere">
                {describeAnswer(question, answer)}
                <span className={`ml-3 font-semibold ${results[result].style}`}>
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
                        <img src={image} alt={label} className="max-h-72 max-w-full rounded-sm" />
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

      {decisions.length > 0 && (
        <section aria-label="Decisões do perito" className="border-b border-border py-4">
          <h4 className="font-serif text-lg font-bold">Decisões do perito</h4>
          <dl>
            {decisions.map(({ text, choice }, index) => (
              <div key={index} className="mt-3 break-inside-avoid wrap-anywhere">
                <dt className="font-semibold">{text}</dt>
                <dd>{choice ?? "Em aberto"}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section aria-label="Método" className="py-4">
        <h4 className="mb-2 font-serif text-lg font-bold">Método</h4>
        {method.length === 0 ? (
          <p className="text-text-secondary">Nenhuma evidência foi anexada.</p>
        ) : (
          <CustodyLog log={method} />
        )}
      </section>
    </article>
  );
}
