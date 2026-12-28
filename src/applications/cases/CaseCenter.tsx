import { useRef, useState } from "react";
import type { CaseDetails, CaseSummary } from "../../case-engine/cases.ts";
import { cases, investigation } from "../../case-engine/workspace.ts";
import { applicationIds, type ApplicationProps } from "../../desktop/application.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import { ConfirmDialog } from "../../shared/components/ConfirmDialog.tsx";
import { Button, Message } from "../../shared/components/controls.tsx";
import { MarkdownView } from "../../shared/markdown/MarkdownView.tsx";
import { importData, importFile, type ImportOutcome } from "./import-case.ts";

const statusLabels = { new: "Novo", active: "Em andamento", closed: "Encerrado" };
const difficultyLabels = { 1: "Fácil", 2: "Média", 3: "Difícil" };
const deviceLabels = { laptop: "Notebook", phone: "Celular", usb: "Pen drive" };

async function openCase(caseId: string): Promise<void> {
  // Counts the last seconds for the case that was open until now.
  await investigation.saveTime();
  await cases.open(caseId);
}

function ImportButton({ onOutcome }: { onOutcome: (outcome: ImportOutcome) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [isBusy, setIsBusy] = useState(false);

  const receive = async (file: File) => {
    setIsBusy(true);
    try {
      onOutcome(await importFile(file));
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <>
      <input
        ref={ref}
        type="file"
        accept=".mystery"
        aria-label="Arquivo do caso"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Clearing it lets the same file be chosen again after a failure.
          if (file) void receive(file);
          event.target.value = "";
        }}
      />
      <Button tone="primary" disabled={isBusy} onClick={() => ref.current?.click()}>
        {isBusy ? "Importando…" : "Importar caso"}
      </Button>
    </>
  );
}

function Details({ details, onReset }: { details: CaseDetails; onReset: () => void }) {
  const open = useDesktop((state) => state.open);
  const { id, title, summary, status, isActive, briefing, people, devices, folderId, notices } = details;
  const showFolder = (directoryId: string) => {
    open(applicationIds.explorer, { params: { directoryId } });
  };

  return (
    <article aria-label={title} className="flex min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-border p-4">
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-semibold wrap-anywhere">{title}</h3>
          <p className="text-xs text-text-secondary">
            {details.estimatedMinutes} min · Dificuldade: {difficultyLabels[details.difficulty]} ·
            Versão {details.version}
          </p>
        </div>
        {isActive && (
          <Button
            tone="primary"
            onClick={() => {
              open(applicationIds.report);
            }}
          >
            {status === "closed" ? "Ver laudo" : "Laudo pericial"}
          </Button>
        )}
        {status !== "new" && <Button onClick={onReset}>Reiniciar</Button>}
        {!isActive && (
          <Button tone="primary" onClick={() => void openCase(id)}>
            {status === "new" ? "Iniciar caso" : "Abrir caso"}
          </Button>
        )}
      </header>
      {status === "new" ? (
        <p className="p-4 text-sm leading-6 select-text">{summary}</p>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto">
          {notices.length > 0 && (
            <section aria-label="Novidades" className="border-b border-border p-4 text-sm select-text">
              <h4 className="mb-2 font-medium">Novidades</h4>
              <ul className="flex flex-col gap-2">
                {notices.toReversed().map(({ title: heading, body }, index) => (
                  <li key={notices.length - index}>
                    <p>{heading}</p>
                    <p className="text-text-secondary">{body}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <MarkdownView text={briefing.body} />
          {isActive && (
            <section className="border-t border-border p-4">
              <h4 className="mb-2 text-sm font-medium">Dispositivos e arquivos</h4>
              <ul className="flex flex-wrap gap-2">
                {devices.flatMap(({ name, kind, rootIds }) =>
                  rootIds.map((rootId) => (
                    <li key={rootId}>
                      <Button
                        onClick={() => {
                          showFolder(rootId);
                        }}
                      >
                        {name} ({deviceLabels[kind]})
                      </Button>
                    </li>
                  )),
                )}
                <li>
                  <Button
                    onClick={() => {
                      showFolder(folderId);
                    }}
                  >
                    Pasta do caso
                  </Button>
                </li>
              </ul>
            </section>
          )}
          {people.length > 0 && (
            <section className="border-t border-border p-4 text-sm select-text">
              <h4 className="mb-2 font-medium">Pessoas</h4>
              <dl className="flex flex-col gap-2">
                {people.map((person) => (
                  <div key={person.id}>
                    <dt>{person.name}</dt>
                    <dd className="text-text-secondary">{person.description}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      )}
    </article>
  );
}

function CaseList(props: {
  items: CaseSummary[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
}) {
  return (
    <ul className="min-h-0 flex-1 overflow-auto p-2">
      {props.items.map(({ id, title, status, isActive }) => (
        <li key={id}>
          <button
            type="button"
            aria-current={id === props.selectedId}
            onClick={() => {
              props.onSelect(id);
            }}
            className="w-full rounded px-3 py-2 text-left text-sm hover:bg-elevated aria-[current=true]:bg-elevated"
          >
            <span className="block truncate">{title}</span>
            <span className={`text-xs ${isActive ? "text-accent" : "text-text-secondary"}`}>
              {isActive ? "Aberto agora" : statusLabels[status]}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function CaseCenter({ windowId }: ApplicationProps) {
  const chosenId = useDesktop((state) => state.windows[windowId]?.params?.caseId);
  const setDetails = useDesktop((state) => state.setDetails);
  const [isResetting, setIsResetting] = useState(false);
  const [update, setUpdate] = useState<Uint8Array | null>(null);

  const items = useLive("cases", () => cases.list());
  const selectedId =
    items?.find(({ id }) => id === chosenId)?.id ??
    items?.find(({ isActive }) => isActive)?.id ??
    items?.[0]?.id;
  const details = useLive(selectedId ?? "", () =>
    selectedId === undefined ? Promise.resolve(null) : cases.get(selectedId),
  );

  if (!items) return null;
  const select = (caseId: string) => {
    setDetails(windowId, { params: { caseId } });
  };
  const handleOutcome = (outcome: ImportOutcome) => {
    if (outcome.status === "done") select(outcome.caseId);
    if (outcome.status === "needsReset") setUpdate(outcome.data);
  };

  return (
    <div className="relative flex h-full">
      {items.length === 0 ? (
        <div className="flex-1">
          <Message>
            <p>Nenhum caso instalado. Importe um arquivo .mystery para começar.</p>
            <ImportButton onOutcome={handleOutcome} />
          </Message>
        </div>
      ) : (
        <>
          <nav aria-label="Casos" className="flex w-52 shrink-0 flex-col border-r border-border">
            <CaseList items={items} selectedId={selectedId} onSelect={select} />
            <div className="border-t border-border p-3">
              <ImportButton onOutcome={handleOutcome} />
            </div>
          </nav>
          {details && (
            <Details
              details={details}
              onReset={() => {
                setIsResetting(true);
              }}
            />
          )}
        </>
      )}
      {isResetting && details && (
        <ConfirmDialog
          label="Confirmar reinício"
          text={`Reiniciar ${details.title}?`}
          detail="O progresso e a pasta do caso serão apagados. Suas anotações fora dela e os laudos entregues ficam."
          action="Reiniciar"
          onConfirm={() => void cases.reset(details.id)}
          onClose={() => {
            setIsResetting(false);
          }}
        />
      )}
      {update && (
        <ConfirmDialog
          label="Confirmar atualização"
          text="Esta versão mudou itens que você já usou."
          detail="Para atualizar, o caso precisa ser reiniciado. O progresso e a pasta do caso serão apagados."
          action="Atualizar e reiniciar"
          onConfirm={() => void importData(update, true).then(handleOutcome)}
          onClose={() => {
            setUpdate(null);
          }}
        />
      )}
    </div>
  );
}
