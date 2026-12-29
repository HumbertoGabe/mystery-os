import { Fragment, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { cases, hints, investigation, reports } from "../../case-engine/workspace.ts";
import type { ApplicationProps } from "../../desktop/application.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { playMusic } from "../../desktop/sound/music.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import { Button } from "../../shared/components/controls.tsx";
import { formatDateTime } from "../../shared/text.ts";
import { NoCase } from "../NoCase.tsx";
import { BackupButton } from "../settings/BackupButton.tsx";
import { ReportDocument } from "./ReportDocument.tsx";
import { ReportForm } from "./ReportForm.tsx";

async function load() {
  const active = await cases.active();
  const draft = active && (await reports.draft(active.id));
  return {
    current: active && draft && { caseId: active.id, draft },
    activeId: active?.id,
    closedCaseId: active?.status === "closed" ? active.id : null,
    canReopen: active !== null && (await reports.canReopen(active.id)),
    newQuestionIds: active?.newQuestionIds ?? [],
    hints: active ? await hints.list(active.id) : null,
    evidence: active ? await investigation.list(active.id) : [],
    closed: await reports.closed(),
  };
}

/** A picture that is still loading would print as a blank. */
async function printWhenReady(): Promise<void> {
  const images = document.querySelectorAll<HTMLImageElement>(".print-only img");
  await Promise.allSettled([...images].map((image) => image.decode()));
  window.print();
}

export function Report({ windowId }: ApplicationProps) {
  const params = useDesktop((state) => state.windows[windowId]?.params);
  const chosenId = params?.reportId;
  const { setDetails } = useDesktop.getState();
  const [printCount, setPrintCount] = useState(0);
  /** Delivered just now, in this window. */
  const [sealedId, setSealedId] = useState<string>();
  /** Marked while the window is open, though being on the screen already counts as seen. */
  const [fresh, setFresh] = useState<string[]>([]);
  const data = useLive("report", load);
  const caseId = data?.current?.caseId;
  const news = (data?.newQuestionIds ?? []).join(" ");
  if (news !== "" && !news.split(" ").every((id) => fresh.includes(id))) {
    setFresh([...fresh, ...news.split(" ")]);
  }
  useEffect(() => {
    if (caseId === undefined || news === "") return;
    cases.markSeen(caseId, news.split(" ")).catch(reportStorageFailure);
  }, [caseId, news]);
  if (!data) return null;

  const { current, activeId, closedCaseId, canReopen, evidence, closed, hints: hintsNow } = data;
  const show = (reportId: string) => {
    setDetails(windowId, { params: { reportId } });
  };
  const chosen =
    closed.find(({ id }) => id === chosenId) ??
    (current ? undefined : (closed.find(({ caseId }) => caseId === closedCaseId) ?? closed[0]));

  if (!current && !chosen) {
    return <NoCase>Abra um caso para responder aos quesitos.</NoCase>;
  }
  const ofCase = closed.filter(({ caseId: id }) => id === activeId);
  const ofOthers = closed.filter(({ caseId: id }) => id !== activeId);
  const lastOfCase = closed.find(({ caseId }) => caseId === closedCaseId);
  const tabStyle = "row w-full px-3 py-2 text-left text-sm";
  return (
    <div className="flex h-full">
      {closed.length > 0 && (
        <nav aria-label="Laudos" className="w-48 shrink-0 overflow-auto border-r border-border p-2">
          {current && (
            <button
              type="button"
              aria-current={!chosen}
              className={tabStyle}
              onClick={() => {
                show("");
              }}
            >
              Laudo em andamento
            </button>
          )}
          {[...ofCase, ...ofOthers].map(({ id, title, submittedAt }) => (
            <Fragment key={id}>
              {id === ofOthers[0]?.id && activeId !== undefined && (
                <h3 className="mt-4 mb-1 px-3 text-xs text-text-secondary">Outros casos</h3>
              )}
              <button
                type="button"
                aria-current={id === chosen?.id}
                className={tabStyle}
                onClick={() => {
                  show(id);
                }}
              >
                <span className="block truncate">{title}</span>
                <span className="text-xs text-text-secondary">{formatDateTime(submittedAt)}</span>
              </button>
            </Fragment>
          ))}
        </nav>
      )}
      <div className="min-w-0 flex-1">
        {chosen ? (
          <div className="flex h-full flex-col">
            <div className="min-h-0 flex-1 overflow-auto bg-black/20 p-5">
              <div
                key={chosen.id}
                className={`${chosen.id === sealedId ? "sealing" : "arrive"} paper mx-auto max-w-[80ch] rounded-sm shadow-xl shadow-black/40`}
              >
                <ReportDocument report={chosen} />
              </div>
            </div>
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-3 text-sm">
              <BackupButton />
              {canReopen && closedCaseId !== null && chosen === lastOfCase && (
                <Button
                  tone="primary"
                  onClick={() => {
                    reports
                      .reopen(closedCaseId)
                      .then(() => {
                        show("");
                      })
                      .catch(reportStorageFailure);
                  }}
                >
                  Tentar de novo
                </Button>
              )}
              <Button
                onClick={() => {
                  setPrintCount(printCount + 1);
                  setTimeout(() => {
                    void printWhenReady();
                  });
                }}
              >
                Imprimir
              </Button>
            </footer>
            {/* Printed in place of the desktop: see the print rules in index.css. */}
            {printCount > 0 &&
              createPortal(
                <div className="print-only">
                  <ReportDocument report={chosen} />
                </div>,
                document.body,
              )}
          </div>
        ) : (
          current && (
            <ReportForm
              key={current.caseId}
              caseId={current.caseId}
              draft={current.draft}
              evidence={evidence}
              hints={hintsNow}
              newQuestionIds={fresh}
              questionId={params?.question}
              onSubmitted={(reportId) => {
                setSealedId(reportId);
                show(reportId);
                playMusic("ending", { isNext: true });
              }}
            />
          )
        )}
      </div>
    </div>
  );
}
