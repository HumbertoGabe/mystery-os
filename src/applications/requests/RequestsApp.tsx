import { useEffect, useState } from "react";
import { MAX_EVIDENCE } from "../../case-engine/report.ts";
import type { VisibleRequest } from "../../case-engine/requests.ts";
import { cases, investigation, requests } from "../../case-engine/workspace.ts";
import { applicationIds, type ApplicationProps } from "../../desktop/application.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import type { EvidenceItem } from "../../services/evidence/types.ts";
import { Button, Message, NewMark } from "../../shared/components/controls.tsx";
import { RequestObject } from "../../shared/components/objects.tsx";
import { EvidencePicture } from "../evidence/EvidencePicture.tsx";
import { NoCase } from "../NoCase.tsx";

async function load() {
  const active = await cases.active();
  if (!active) return null;
  return {
    caseId: active.id,
    isClosed: active.status === "closed",
    list: await requests.list(active.id),
    evidence: await investigation.list(active.id),
  };
}

type FormProps = {
  caseId: string;
  request: VisibleRequest;
  evidence: EvidenceItem[];
  isClosed: boolean;
};

function RequestForm({ caseId, request, evidence, isClosed }: FormProps) {
  const { id, title, recipient, description, attempts, isGranted } = request;
  const [chosen, setChosen] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  // Evidence may be removed while the form is open.
  const attached = chosen.filter((one) => evidence.some((item) => item.id === one));
  const send = async () => {
    const result = await requests.send(caseId, id, attached);
    if (result === "repeated") {
      setMessage("Essas mesmas evidências já foram negadas. Mude os anexos.");
      return;
    }
    setChosen([]);
    setMessage("");
  };
  return (
    <section aria-label={title} className="min-w-0 flex-1 overflow-auto p-5">
      <article className="paper mx-auto max-w-[68ch] rounded-sm p-8 text-[0.95rem] leading-7">
        <header className="border-b-3 border-double border-current pb-3">
          <h3 className="font-serif text-2xl font-bold wrap-anywhere">{title}</h3>
          <p className="text-sm text-text-secondary">Para: {recipient}</p>
        </header>
        <p className="mt-4 whitespace-pre-line">{description}</p>

        {attempts.map((attempt, index) => (
          <section
            key={index}
            aria-label={`Resposta ${String(index + 1)}`}
            className="mt-6 border-t border-border pt-4"
          >
            <p
              className={`seal float-right ml-4 rotate-4 rounded-md border-4 border-current px-3 py-0.5 font-serif text-xl font-bold ${attempt.isGranted ? "text-success" : "text-danger"}`}
            >
              {attempt.isGranted ? "Aceito" : "Negado"}
            </p>
            <p className="whitespace-pre-line">{attempt.reply}</p>
            <ul className="mt-2 text-sm text-text-secondary">
              {attempt.evidence.map(({ number, title: name }) => (
                <li key={number} className="wrap-anywhere">
                  Evidência {number}: {name}
                </li>
              ))}
            </ul>
          </section>
        ))}

        {!isGranted && !isClosed && (
          <section aria-label="Anexos" className="mt-6 clear-both border-t border-border pt-4">
            <h4 className="font-serif text-lg font-bold">O que justifica este pedido?</h4>
            {evidence.length === 0 ? (
              <p className="mt-2 text-sm text-text-secondary">
                Você ainda não salvou nenhuma evidência. Salve o que prova alguma coisa e volte aqui.
              </p>
            ) : (
              <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                {evidence.map((item) => {
                  const isChosen = attached.includes(item.id);
                  return (
                    <li key={item.id}>
                      <label className="row flex items-center gap-2.5 p-2 text-sm leading-5">
                        <input
                          type="checkbox"
                          checked={isChosen}
                          disabled={!isChosen && attached.length >= MAX_EVIDENCE}
                          onChange={() => {
                            setMessage("");
                            setChosen(
                              isChosen
                                ? attached.filter((one) => one !== item.id)
                                : [...attached, item.id],
                            );
                          }}
                          className="size-4 shrink-0"
                        />
                        <EvidencePicture
                          item={item}
                          className="size-10 shrink-0 rounded-sm [&_svg]:size-7"
                        />
                        <span className="min-w-0">
                          <span className="block text-xs text-text-secondary">
                            Evidência {item.number}
                          </span>
                          <span className="line-clamp-2 wrap-anywhere">{item.title}</span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button
                tone="primary"
                disabled={attached.length === 0}
                onClick={() => {
                  send().catch(reportStorageFailure);
                }}
              >
                Enviar pedido
              </Button>
              <p role="status" className="text-sm text-text-secondary">
                {message || `${String(attached.length)} de ${String(MAX_EVIDENCE)} anexos`}
              </p>
            </div>
          </section>
        )}
      </article>
    </section>
  );
}

export function RequestsApp({ windowId }: ApplicationProps) {
  const wanted = useDesktop((state) => state.windows[windowId]?.params?.request);
  const data = useLive("requests", load);
  const selected = data?.list.find(({ id }) => id === wanted) ?? data?.list[0];
  const caseId = data?.caseId;
  const newId = selected?.isNew ? selected.id : undefined;
  useEffect(() => {
    if (caseId !== undefined && newId !== undefined) {
      cases.markSeen(caseId, [newId]).catch(reportStorageFailure);
    }
  }, [caseId, newId]);
  if (data === undefined) return null;
  if (data === null) return <NoCase>Abra um caso para fazer pedidos.</NoCase>;
  if (!selected) {
    return (
      <Message art={RequestObject}>
        <p>Neste caso não há nada para pedir até agora.</p>
      </Message>
    );
  }
  return (
    <div className="flex h-full">
      <nav
        aria-label="Pedidos do caso"
        className="w-56 shrink-0 space-y-1 overflow-auto border-r border-border p-2"
      >
        {data.list.map(({ id, title, isGranted, isNew, attempts }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === selected.id}
            onClick={() => {
              useDesktop.getState().showIn(applicationIds.requests, { request: id });
            }}
            className={`row w-full px-3 py-2 text-left text-sm ${id === selected.id ? "bg-selected" : ""}`}
          >
            <span className="flex items-start gap-2 font-semibold wrap-anywhere">
              <span className="min-w-0 flex-1">{title}</span>
              {isNew && <NewMark>Novo</NewMark>}
            </span>
            <span className="text-xs text-text-secondary">
              {isGranted ? "Aceito" : attempts.length > 0 ? "Negado" : "Não enviado"}
            </span>
          </button>
        ))}
      </nav>
      <RequestForm
        key={selected.id}
        caseId={data.caseId}
        request={selected}
        evidence={data.evidence}
        isClosed={data.isClosed}
      />
    </div>
  );
}
