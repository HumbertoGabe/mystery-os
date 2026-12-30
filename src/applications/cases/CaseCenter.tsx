import { useEffect, useRef, useState, type ComponentType } from "react";
import type { CaseDetails, CaseSummary } from "../../case-engine/cases.ts";
import { cases, investigation } from "../../case-engine/workspace.ts";
import { applicationIds, type ApplicationProps } from "../../desktop/application.ts";
import { openTarget } from "../../desktop/open-target.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import { ConfirmDialog } from "../../shared/components/ConfirmDialog.tsx";
import { Button, Message, NewMark } from "../../shared/components/controls.tsx";
import type { IconProps } from "../../shared/components/icons.tsx";
import { BriefcaseObject, FolderObject } from "../../shared/components/objects.tsx";
import { deviceKinds, groupByKind } from "../../shared/device-kinds.ts";
import { MarkdownView } from "../../shared/markdown/MarkdownView.tsx";
import { playMusic } from "../../desktop/sound/music.ts";
import { settleNotes } from "../notepad/autosave.ts";
import { ignoreFilesOf } from "./case-folder.ts";
import { importData, importFile, type ImportOutcome } from "./import-case.ts";

const statusLabels = { new: "Novo", active: "Em andamento", closed: "Encerrado" };
const difficultyLabels = { 1: "Fácil", 2: "Média", 3: "Difícil" };

async function openCase(caseId: string): Promise<void> {
  // Its windows are about to be put away, with anything still being saved.
  await settleNotes();
  // Counts the last seconds for the case that was open until now.
  await investigation.saveTime();
  const before = await cases.active();
  await cases.open(caseId);
  useDesktop.getState().changeCase(before?.id ?? null, caseId);
  playMusic("opening");
}

/** For whatever takes the progress away. */
async function resetCase(caseId: string, reset: () => Promise<unknown>): Promise<void> {
  // A note saved later would come back in a case that no longer has it.
  await settleNotes();
  const before = await cases.active();
  await reset();
  useDesktop.getState().forgetCase(caseId, before?.id === caseId);
}

function ImportButton(props: {
  tone: "primary" | "quiet";
  onOutcome: (outcome: ImportOutcome) => void;
}) {
  const { tone, onOutcome } = props;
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
      <Button tone={tone} disabled={isBusy} onClick={() => ref.current?.click()}>
        {isBusy ? "Importando…" : "Importar caso"}
      </Button>
    </>
  );
}

function Difficulty({ level }: { level: CaseSummary["difficulty"] }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className="mr-1">Dificuldade: {difficultyLabels[level]}</span>
      {([1, 2, 3] as const).map((step) => (
        <span
          key={step}
          aria-hidden="true"
          className={`h-2 w-4 border border-current ${step <= level ? "bg-current" : ""}`}
        />
      ))}
    </span>
  );
}

function PlaceButton(props: {
  icon: ComponentType<IconProps>;
  name: string;
  detail: string;
  label: string;
  isNew?: boolean;
  onClick: () => void;
}) {
  const { icon: Icon, name, detail, label, isNew = false, onClick } = props;
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex items-center gap-3 rounded-xl border border-border bg-background px-4 py-2.5 text-left text-sm hover:bg-elevated"
    >
      <Icon className="size-10 shrink-0" />
      <span>
        <span className="block font-semibold">{name}</span>
        <span className="text-text-secondary">{detail}</span>
      </span>
      {isNew && <NewMark>Novo</NewMark>}
    </button>
  );
}

const sectionTitle = "mb-2 font-serif text-lg font-bold";

/** After the summary. Seeing it means that the player got there. */
function BriefingEnd({ caseId }: { caseId: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
      observer.disconnect();
      cases.markBriefingRead(caseId).catch(reportStorageFailure);
    });
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
    };
  }, [caseId]);
  return <div ref={ref} className="h-px" />;
}

function Details(props: { details: CaseDetails; onReset: () => void; onDelete: () => void }) {
  const { details, onReset, onDelete } = props;
  const open = useDesktop((state) => state.open);
  const { id, title, summary, status, isActive, briefing, people, devices, folderId, notices } =
    details;
  const showFolder = (directoryId: string) => {
    open(applicationIds.explorer, { params: { directoryId } });
  };

  return (
    <article
      aria-label={title}
      className="arrive paper relative m-3 flex min-w-0 flex-1 flex-col rounded-lg border-10 border-[#ddbb82] shadow-xl shadow-black/40"
    >
      {/* The clip that holds the pages. */}
      <span
        aria-hidden="true"
        className="absolute -top-4 left-7 h-14 w-5 rounded-full border-4 border-[#6f8794]"
      />
      <header className="border-b border-border py-5 pr-6 pl-18">
        <h3 className="font-serif text-2xl leading-8 font-bold wrap-anywhere">{title}</h3>
        <p className="mt-1 flex flex-wrap gap-x-5 text-sm text-text-secondary">
          <span>
            {details.estimatedMinutes} min, versão {details.version}
          </span>
          <Difficulty level={details.difficulty} />
        </p>
      </header>
      {status === "new" ? (
        <p className="min-h-0 flex-1 overflow-auto p-6 leading-7 select-text">{summary}</p>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto">
          {notices.length > 0 && (
            <section
              aria-label="Novidades"
              className="border-b border-border px-6 py-4 text-sm select-text"
            >
              <h4 className={sectionTitle}>Novidades</h4>
              <ul className="flex flex-col gap-2">
                {notices.toReversed().map(({ title: heading, body, target }, index) => {
                  const text = (
                    <>
                      <span className="block font-semibold">{heading}</span>
                      <span className="block text-text-secondary">{body}</span>
                    </>
                  );
                  return (
                    <li key={notices.length - index} className="border-l-4 border-stamp/70">
                      {isActive && target ? (
                        <button
                          type="button"
                          onClick={() => {
                            openTarget(target).catch(reportStorageFailure);
                          }}
                          className="flex w-full items-center gap-3 rounded-r-lg py-1 pr-2 pl-3 text-left hover:bg-elevated"
                        >
                          <span className="min-w-0 flex-1">{text}</span>
                          <span className="font-semibold text-accent">Abrir</span>
                        </button>
                      ) : (
                        <div className="py-1 pl-3">{text}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          <div className="*:mx-0">
            <MarkdownView text={briefing.body} />
          </div>
          {isActive && status === "active" && <BriefingEnd caseId={id} />}
          {isActive && (
            <section className="border-t border-border px-6 py-4">
              <h4 className={sectionTitle}>Dispositivos e arquivos</h4>
              <ul className="flex flex-wrap gap-2.5">
                {groupByKind(devices, ({ kind }) => kind).flatMap(({ label, object, items }) =>
                  items.flatMap(({ name, rootIds, isNew }) =>
                    rootIds.map((rootId) => (
                      <li key={rootId}>
                        <PlaceButton
                          icon={object}
                          name={name}
                          detail={label}
                          label={`${name} (${label})`}
                          isNew={isNew}
                          onClick={() => {
                            showFolder(rootId);
                          }}
                        />
                      </li>
                    )),
                  ),
                )}
                <li>
                  <PlaceButton
                    icon={FolderObject}
                    name="Pasta do caso"
                    detail="Suas cópias e notas"
                    label="Pasta do caso"
                    onClick={() => {
                      showFolder(folderId);
                    }}
                  />
                </li>
              </ul>
            </section>
          )}
          {people.length > 0 && (
            <section className="border-t border-border px-6 py-4 text-sm select-text">
              <h4 className={sectionTitle}>Pessoas</h4>
              <dl className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-x-6 gap-y-3">
                {people.map((person) => (
                  <div key={person.id}>
                    <dt className="font-semibold">{person.name}</dt>
                    <dd className="text-text-secondary">{person.description}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      )}
      <footer className="flex flex-wrap gap-2.5 border-t border-border px-6 py-3">
        {!isActive && (
          <Button tone="primary" onClick={() => void openCase(id)}>
            {status === "new" ? "Iniciar caso" : "Abrir caso"}
          </Button>
        )}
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
        <Button className="ml-auto" onClick={onDelete}>
          Apagar
        </Button>
      </footer>
    </article>
  );
}

const folderColors = { new: "bg-[#8daa9b]", active: "bg-[#ddbb82]", closed: "bg-[#96a6af]" };

/** Folders with a tab. The open case is pulled out of the pile. */
function CaseList(props: {
  items: CaseSummary[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
}) {
  return (
    <ul className="cascade flex min-h-0 flex-1 flex-col gap-1.5 overflow-auto p-3 pr-1">
      {props.items.map(({ id, title, status, isActive, difficulty, deviceKinds: kinds }) => (
        <li key={id} className={isActive ? "pl-4" : "pr-4"}>
          <button
            type="button"
            aria-current={id === props.selectedId}
            onClick={() => {
              props.onSelect(id);
            }}
            className="group block w-full text-left text-sm text-[#2b2318] outline-none"
          >
            <span
              className={`relative z-1 inline-block rounded-t-lg px-4 pt-1 text-xs leading-5 font-bold ${folderColors[status]}`}
            >
              {isActive ? "Aberto agora" : statusLabels[status]}
            </span>
            <span
              className={`flex min-h-24 flex-col gap-1.5 rounded-xl rounded-tl-none p-4 shadow-md shadow-black/40 group-hover:brightness-105 group-focus-visible:outline-3 group-focus-visible:outline-accent group-aria-[current=true]:ring-3 group-aria-[current=true]:ring-bar-active ${folderColors[status]}`}
            >
              <span className="line-clamp-2 font-serif text-lg leading-6 font-bold wrap-anywhere">
                {title}
              </span>
              <Difficulty level={difficulty} />
              {kinds.length > 0 && (
                <span className="flex gap-2">
                  {kinds.map((kind, index) => {
                    const { icon: Icon, label } = deviceKinds[kind];
                    return (
                      <span key={index} title={label}>
                        <Icon className="size-5" />
                      </span>
                    );
                  })}
                </span>
              )}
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
  const [asking, setAsking] = useState<"reset" | "delete" | null>(null);
  const [update, setUpdate] = useState<{ caseId: string; data: Uint8Array } | null>(null);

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
    if (outcome.status === "needsReset") setUpdate(outcome);
  };

  return (
    <div className="relative flex h-full">
      {items.length === 0 ? (
        <div className="flex-1">
          <Message art={BriefcaseObject}>
            <p className="max-w-sm">
              Nenhum caso instalado. Coloque um arquivo .mystery na pasta “casos” do jogo e volte
              para cá, ou escolha um arquivo.
            </p>
            <ImportButton tone="primary" onOutcome={handleOutcome} />
          </Message>
        </div>
      ) : (
        <>
          <nav aria-label="Casos" className="flex w-[30%] max-w-80 min-w-52 shrink-0 flex-col">
            <CaseList items={items} selectedId={selectedId} onSelect={select} />
            <div className="p-3">
              <ImportButton tone="quiet" onOutcome={handleOutcome} />
            </div>
          </nav>
          {details && (
            <Details
              key={details.id}
              details={details}
              onReset={() => {
                setAsking("reset");
              }}
              onDelete={() => {
                setAsking("delete");
              }}
            />
          )}
        </>
      )}
      {asking === "reset" && details && (
        <ConfirmDialog
          label="Confirmar reinício"
          text={`Reiniciar ${details.title}?`}
          detail="O progresso e a pasta do caso serão apagados, com as anotações feitas neste caso. Os laudos entregues ficam."
          action="Reiniciar"
          onConfirm={() => {
            resetCase(details.id, () => cases.reset(details.id)).catch(reportStorageFailure);
          }}
          onClose={() => {
            setAsking(null);
          }}
        />
      )}
      {asking === "delete" && details && (
        <ConfirmDialog
          label="Confirmar exclusão"
          text={`Apagar ${details.title}?`}
          detail={`${
            details.status === "new"
              ? "O caso sai da Central."
              : "O caso sai da Central, com o progresso, a pasta do caso e as anotações feitas nele. Os laudos entregues ficam."
          } Para jogar de novo, use Importar caso.`}
          action="Apagar"
          onConfirm={() => {
            resetCase(details.id, async () => {
              await ignoreFilesOf(details.id);
              await cases.remove(details.id);
            }).catch(reportStorageFailure);
          }}
          onClose={() => {
            setAsking(null);
          }}
        />
      )}
      {update && (
        <ConfirmDialog
          label="Confirmar atualização"
          text="Esta versão mudou itens que você já usou."
          detail="Para atualizar, o caso precisa ser reiniciado. O progresso e a pasta do caso serão apagados, com as anotações feitas neste caso."
          action="Atualizar e reiniciar"
          onConfirm={() => {
            resetCase(update.caseId, async () => {
              handleOutcome(await importData(update.data, true));
            }).catch(reportStorageFailure);
          }}
          onClose={() => {
            setUpdate(null);
          }}
        />
      )}
    </div>
  );
}
