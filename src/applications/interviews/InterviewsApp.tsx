import { useEffect, useRef, useState } from "react";
import {
  PATIENCE,
  type InterviewLine,
  type VisibleInterview,
} from "../../case-engine/interviews.ts";
import { cases, interviews, investigation } from "../../case-engine/workspace.ts";
import { applicationIds, type ApplicationProps } from "../../desktop/application.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import type { EvidenceItem } from "../../services/evidence/types.ts";
import { Button, IconButton, Message, NewMark } from "../../shared/components/controls.tsx";
import { EvidenceIcon } from "../../shared/components/icons.tsx";
import { InterviewObject } from "../../shared/components/objects.tsx";
import { EvidenceChip, useCollected } from "../collected.tsx";
import { EvidencePicture } from "../evidence/EvidencePicture.tsx";
import { saveMessage } from "../investigation-actions.ts";
import { NoCase } from "../NoCase.tsx";

async function load() {
  const active = await cases.active();
  if (!active) return null;
  return {
    caseId: active.id,
    isClosed: active.status === "closed",
    people: await interviews.list(active.id),
    evidence: await investigation.list(active.id),
  };
}

type Contested = { id: string; text: string };

type LineProps = {
  line: InterviewLine;
  caseId: string;
  canShow: boolean;
  isContested: boolean;
  onContest: (statement: Contested) => void;
};

function Line({ line, caseId, canShow, isContested, onContest }: LineProps) {
  const collected = useCollected();
  if (line.kind === "question") return <p className="mt-6 font-bold">{line.text}</p>;
  if (line.kind === "returned") {
    return <p className="mt-6 text-center text-xs text-text-secondary">Você chamou de novo.</p>;
  }
  if (line.kind === "shown") {
    return (
      <p className="mt-6 border-l-3 border-danger pl-3 text-text-secondary">
        Você mostrou a evidência {line.number} sobre “{line.about}”
        <span className="block text-sm">{line.title}</span>
      </p>
    );
  }
  if (line.kind === "said") return <p className="mt-2 pl-6 whitespace-pre-line">{line.text}</p>;
  return (
    <div
      className={`-mx-2 mt-2 flex items-start gap-2 rounded-sm py-1 pr-2 pl-8 ${isContested ? "bg-accent/25" : ""}`}
    >
      <p className="min-w-0 flex-1 whitespace-pre-line select-text">
        {line.text} <EvidenceChip number={collected.ofItem(line.id)} />
      </p>
      {canShow && (
        <Button
          aria-label={`Mostrar evidência sobre: ${line.text}`}
          onClick={() => {
            onContest(line);
          }}
        >
          Mostrar evidência
        </Button>
      )}
      <IconButton
        label="Salvar como evidência"
        onClick={() => void saveMessage(caseId, line.id)}
      >
        <EvidenceIcon />
      </IconButton>
    </div>
  );
}

type PickerProps = {
  about: Contested;
  evidence: EvidenceItem[];
  onPick: (evidenceId: string) => void;
  onCancel: () => void;
};

function EvidencePicker({ about, evidence, onPick, onCancel }: PickerProps) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, [about.id]);
  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-label="Escolher evidência"
      onKeyDown={({ key }) => {
        if (key === "Escape") onCancel();
      }}
      className="arrive flex min-h-0 flex-1 flex-col outline-none"
    >
      <div className="border-b border-border p-4">
        <h4 className="font-serif text-lg font-bold">O que desmente isto?</h4>
        <p className="mt-1 line-clamp-4 text-sm wrap-anywhere">“{about.text}”</p>
        <div className="mt-3">
          <Button onClick={onCancel}>Cancelar</Button>
        </div>
      </div>
      {evidence.length === 0 ? (
        <p className="p-4 text-sm text-text-secondary">
          Você ainda não salvou nenhuma evidência. Salve o que prova alguma coisa e volte aqui.
        </p>
      ) : (
        <ul className="min-h-0 flex-1 overflow-auto p-2">
          {evidence.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => {
                  onPick(item.id);
                }}
                className="row flex w-full items-center gap-3 p-2 text-left text-sm"
              >
                <EvidencePicture item={item} className="size-14 shrink-0 rounded-sm [&_svg]:size-9" />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-text-secondary">Evidência {item.number}</span>
                  <span className="line-clamp-2 wrap-anywhere">{item.title}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type RoomProps = {
  caseId: string;
  person: VisibleInterview;
  evidence: EvidenceItem[];
  isClosed: boolean;
};

function Room({ caseId, person, evidence, isClosed }: RoomProps) {
  const { id, name, description, lines, topics, patience, isAway } = person;
  const [contested, setContested] = useState<Contested | null>(null);
  const [message, setMessage] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const { length } = lines;
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [length]);
  const isStopped = isAway || isClosed;
  const pick = async (about: Contested, evidenceId: string) => {
    const result = await interviews.show(caseId, id, about.id, evidenceId);
    setContested(null);
    setMessage(result === "repeated" ? "Você já mostrou isso sobre essa frase." : "");
  };
  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <section aria-label={`Depoimento de ${name}`} className="min-w-0 flex-1 overflow-auto p-5">
        <div className="paper mx-auto max-w-[72ch] rounded-sm p-8 text-[0.95rem] leading-7">
          <header className="mb-4 border-b-3 border-double border-current pb-3">
            <h3 className="font-serif text-2xl font-bold wrap-anywhere">{name}</h3>
            <p className="text-sm text-text-secondary">{description}</p>
          </header>
          {lines.map((line, index) => (
            <Line
              key={index}
              line={line}
              caseId={caseId}
              canShow={!isStopped}
              isContested={line.kind === "statement" && line.id === contested?.id}
              onContest={(statement) => {
                setMessage("");
                setContested(statement);
              }}
            />
          ))}
          <div ref={end} className="h-4" />
        </div>
      </section>
      <aside className="flex w-72 shrink-0 flex-col border-l border-border">
        {contested && !isStopped ? (
          <EvidencePicker
            about={contested}
            evidence={evidence}
            onPick={(evidenceId) => {
              pick(contested, evidenceId).catch(reportStorageFailure);
            }}
            onCancel={() => {
              setContested(null);
            }}
          />
        ) : (
          <div className="min-h-0 flex-1 overflow-auto p-4">
            <p role="status" className="text-sm">
              {isClosed
                ? "Caso encerrado."
                : isAway
                  ? `${name} foi embora.`
                  : patience < PATIENCE
                    ? patience === 1
                      ? "Mais uma prova sem relação e a conversa acaba."
                      : `A conversa aguenta mais ${String(patience)} provas sem relação.`
                    : ""}
              {message !== "" && <span className="mt-2 block text-warning">{message}</span>}
            </p>
            {isAway && !isClosed ? (
              <div className="mt-4 space-y-3 text-sm">
                <p className="text-text-secondary">
                  O que foi dito continua valendo. Chame de novo quando tiver uma prova melhor.
                </p>
                <Button
                  tone="primary"
                  onClick={() => {
                    interviews.callBack(caseId, id).catch(reportStorageFailure);
                  }}
                >
                  Chamar de novo
                </Button>
              </div>
            ) : (
              <>
                <h4 className="mt-2 font-serif text-lg font-bold">Perguntas</h4>
                <ul className="mt-2 space-y-2">
                  {topics.map(({ id: topicId, question, isAsked }) => (
                    <li key={topicId}>
                      {isAsked ? (
                        <p className="px-3 py-1 text-sm text-text-secondary line-through">
                          {question}
                        </p>
                      ) : (
                        <Button
                          disabled={isStopped}
                          className="w-full text-left whitespace-normal"
                          onClick={() => {
                            setMessage("");
                            interviews.ask(caseId, id, topicId).catch(reportStorageFailure);
                          }}
                        >
                          {question}
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

export function InterviewsApp({ windowId }: ApplicationProps) {
  const wanted = useDesktop((state) => state.windows[windowId]?.params?.interview);
  const data = useLive("interviews", load);
  const selected = data?.people.find(({ id }) => id === wanted) ?? data?.people[0];
  const caseId = data?.caseId;
  const newId = selected?.isNew ? selected.id : undefined;
  useEffect(() => {
    if (caseId !== undefined && newId !== undefined) {
      cases.markSeen(caseId, [newId]).catch(reportStorageFailure);
    }
  }, [caseId, newId]);
  if (data === undefined) return null;
  if (data === null) return <NoCase>Abra um caso para ouvir as pessoas.</NoCase>;
  if (!selected) {
    return (
      <Message art={InterviewObject}>
        <p>Neste caso não há ninguém para ouvir até agora.</p>
      </Message>
    );
  }
  return (
    <div className="flex h-full flex-col">
      {data.people.length > 1 && (
        <nav
          aria-label="Pessoas para ouvir"
          className="flex shrink-0 gap-2 overflow-x-auto border-b border-border p-2"
        >
          {data.people.map(({ id, name, isNew }) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === selected.id}
              onClick={() => {
                useDesktop.getState().showIn(applicationIds.interviews, { interview: id });
              }}
              className={`row flex shrink-0 items-center gap-2 px-3 py-1.5 text-sm ${id === selected.id ? "bg-selected font-semibold" : ""}`}
            >
              {name}
              {isNew && <NewMark>Nova</NewMark>}
            </button>
          ))}
        </nav>
      )}
      <Room
        key={selected.id}
        caseId={data.caseId}
        person={selected}
        evidence={data.evidence}
        isClosed={data.isClosed}
      />
    </div>
  );
}
