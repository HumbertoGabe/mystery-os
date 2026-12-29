import { useState } from "react";
import type { CaseDetails } from "../../case-engine/cases.ts";
import {
  without,
  type Board,
  type PersonCard,
  type TimelineEvent,
} from "../../services/board/board.ts";
import { describeGap, instantOf, sortEvents } from "../../services/board/timeline.ts";
import { Button, inputStyle, Message } from "../../shared/components/controls.tsx";
import { ClipboardObject } from "../../shared/components/objects.tsx";
import { formatDateTime } from "../../shared/text.ts";
import { EvidenceSelect } from "./Inspector.tsx";
import { titleOf, type EvidenceById } from "./labels.ts";
import type { ChangeBoard } from "./use-board.ts";

/** Clocks that the player may have read, by time zone. */
function clocksOf({ devices, briefing }: CaseDetails): { timeZone: string; name: string }[] {
  const zones = [...new Set([...devices.map(({ timeZone }) => timeZone), briefing.timeZone])];
  return zones.map((timeZone) => {
    const names = devices.filter((device) => device.timeZone === timeZone).map(({ name }) => name);
    return { timeZone, name: names.join(", ") || "Investigação" };
  });
}

/** The names of the zones have no accents. */
const accents: Record<string, string> = {
  Sao_Paulo: "São Paulo",
  Belem: "Belém",
  Cuiaba: "Cuiabá",
  Maceio: "Maceió",
};
const placeOf = (timeZone: string) => {
  const city = timeZone.split("/").at(-1) ?? timeZone;
  return accents[city] ?? city.replaceAll("_", " ");
};

const dayOf = (date: string) => date.split("-").reverse().join("/");

type FormProps = {
  event: TimelineEvent;
  isNew: boolean;
  clocks: { timeZone: string; name: string }[];
  people: PersonCard[];
  evidence: EvidenceById;
  onSave: (event: TimelineEvent) => void;
  onRemove: () => void;
  onClose: () => void;
};

function EventForm({
  event,
  isNew,
  clocks,
  people,
  evidence,
  onSave,
  onRemove,
  onClose,
}: FormProps) {
  const [draft, setDraft] = useState(event);
  const item = draft.evidenceId === undefined ? undefined : evidence.get(draft.evidenceId);
  const isWhole = draft.date !== "" && draft.text.trim() !== "";
  const isImpossible = draft.date !== "" && instantOf(draft) === null;
  return (
    <form
      aria-label={isNew ? "Novo acontecimento" : "Mudar acontecimento"}
      onSubmit={(submit) => {
        submit.preventDefault();
        if (isWhole && !isImpossible) onSave(draft);
      }}
      className="side-in paper flex w-76 shrink-0 flex-col gap-3 overflow-auto p-4 text-sm shadow-lg shadow-black/30"
    >
      <h3 className="font-serif text-lg font-bold">
        {isNew ? "Novo acontecimento" : "Mudar acontecimento"}
      </h3>
      <label className="flex flex-col gap-1 text-text-secondary">
        O que aconteceu
        <textarea
          rows={3}
          autoFocus
          value={draft.text}
          onChange={({ target }) => {
            setDraft({ ...draft, text: target.value });
          }}
          className={`${inputStyle} resize-y`}
        />
      </label>
      <div className="flex gap-2">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-text-secondary">
          Dia
          <input
            type="date"
            value={draft.date}
            onChange={({ target }) => {
              setDraft({ ...draft, date: target.value });
            }}
            className={`${inputStyle} w-full`}
          />
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-text-secondary">
          Hora, se souber
          <input
            type="time"
            value={draft.time ?? ""}
            onChange={({ target }) => {
              const rest = without(draft, "time");
              setDraft(target.value === "" ? rest : { ...rest, time: target.value });
            }}
            className={`${inputStyle} w-full`}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-text-secondary">
        De qual relógio é essa hora
        <select
          value={draft.timeZone}
          onChange={({ target }) => {
            setDraft({ ...draft, timeZone: target.value });
          }}
          className={inputStyle}
        >
          {clocks.map(({ timeZone, name }) => (
            <option key={timeZone} value={timeZone}>
              {name} ({placeOf(timeZone)})
            </option>
          ))}
        </select>
      </label>
      {isImpossible && (
        <p role="alert" className="text-danger">
          Essa hora não existiu, ou se repetiu, por causa do horário de verão.
        </p>
      )}
      {people.length > 0 && (
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-text-secondary">Quem estava envolvido</legend>
          {people.map((person) => (
            <label key={person.id} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={draft.cardIds.includes(person.id)}
                onChange={({ target }) => {
                  const others = draft.cardIds.filter((id) => id !== person.id);
                  setDraft({ ...draft, cardIds: target.checked ? [...others, person.id] : others });
                }}
                className="accent-accent"
              />
              {titleOf(person, evidence)}
            </label>
          ))}
        </fieldset>
      )}
      {evidence.size > 0 && (
        <EvidenceSelect
          label="De onde você tirou"
          none="Nenhuma evidência"
          value={draft.evidenceId}
          evidence={evidence}
          onChange={(evidenceId) => {
            const rest = without(draft, "evidenceId");
            setDraft(evidenceId === undefined ? rest : { ...rest, evidenceId });
          }}
        />
      )}
      {item && item.findings.length > 0 && (
        <ul aria-label="Achados desta evidência" className="text-xs select-text">
          {item.findings.map(({ tool, label, value }) => (
            <li key={`${tool}:${label}:${value}`} className="wrap-anywhere">
              {label}: <span className="font-mono font-semibold">{value}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" tone="primary" disabled={!isWhole || isImpossible}>
          Salvar
        </Button>
        <Button onClick={onClose}>Cancelar</Button>
        {!isNew && <Button onClick={onRemove}>Apagar</Button>}
      </div>
    </form>
  );
}

type TimelineProps = {
  details: CaseDetails;
  board: Board;
  evidence: EvidenceById;
  isReadOnly: boolean;
  change: ChangeBoard;
  onOpenEvidence: (evidenceId: string) => void;
};

export function Timeline(props: TimelineProps) {
  const { details, board, evidence, isReadOnly, change, onOpenEvidence } = props;
  const [editing, setEditing] = useState<TimelineEvent | null>(null);
  const [personId, setPersonId] = useState("");
  const clocks = clocksOf(details);
  const home = details.briefing.timeZone;
  const people = board.cards.filter((card) => card.kind === "person");
  const isFiltering = people.some(({ id }) => id === personId);
  const events = sortEvents(
    isFiltering ? board.events.filter(({ cardIds }) => cardIds.includes(personId)) : board.events,
  );
  const add = () => {
    const last = sortEvents(board.events).at(-1)?.event;
    setEditing({
      id: crypto.randomUUID(),
      date: last?.date ?? "",
      timeZone: last?.timeZone ?? clocks[0]?.timeZone ?? home,
      text: "",
      cardIds: isFiltering ? [personId] : [],
    });
  };

  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2 p-3">
          {!isReadOnly && (
            <Button tone="primary" onClick={add}>
              Novo acontecimento
            </Button>
          )}
          {people.length > 0 && board.events.length > 0 && (
            <select
              aria-label="Mostrar de quem"
              value={isFiltering ? personId : ""}
              onChange={({ target }) => {
                setPersonId(target.value);
              }}
              className={`${inputStyle} max-w-60`}
            >
              <option value="">De todo mundo</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  Só de {titleOf(person, evidence)}
                </option>
              ))}
            </select>
          )}
        </div>
        {events.length === 0 ? (
          <Message art={ClipboardObject}>
            <p className="max-w-sm">
              {isFiltering
                ? "Nada anotado sobre esta pessoa ainda."
                : "Anote aqui cada data que encontrar. O jogo põe tudo na ordem certa, mesmo quando os relógios são de fusos diferentes."}
            </p>
          </Message>
        ) : (
          <ol
            aria-label="Acontecimentos"
            className="cascade min-h-0 flex-1 overflow-auto px-5 pb-5"
          >
            {events.map(({ event, instant, gap }) => (
              <li key={event.id} className="relative border-l-3 border-frame pb-4 pl-6">
                {gap !== undefined && (
                  <p className="pb-2 text-xs text-text-secondary">{describeGap(gap)}</p>
                )}
                <article
                  aria-label={event.text}
                  className="paper relative rounded-sm p-3 text-sm shadow-md shadow-black/30"
                >
                  <span
                    aria-hidden="true"
                    className="absolute top-4 -left-8.5 size-4 rounded-full border-3 border-frame bg-stamp"
                  />
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-serif text-base font-bold tabular-nums">
                        {dayOf(event.date)}
                        {event.time !== undefined && `, ${event.time}`}
                      </p>
                      <p className="text-xs text-text-secondary">
                        Relógio de {placeOf(event.timeZone)}
                        {event.timeZone !== home &&
                          event.time !== undefined &&
                          `. Em ${placeOf(home)}: ${formatDateTime(new Date(instant).toISOString(), home)}`}
                      </p>
                    </div>
                    {!isReadOnly && (
                      <Button
                        className="py-0.5"
                        aria-label={`Mudar: ${event.text}`}
                        onClick={() => {
                          setEditing(event);
                        }}
                      >
                        Mudar
                      </Button>
                    )}
                  </div>
                  <p className="mt-1.5 leading-5 whitespace-pre-wrap wrap-anywhere select-text">
                    {event.text}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5 empty:hidden">
                    {people
                      .filter(({ id }) => event.cardIds.includes(id))
                      .map((person) => (
                        <span key={person.id} className="chip">
                          {titleOf(person, evidence)}
                        </span>
                      ))}
                    {event.evidenceId !== undefined && evidence.has(event.evidenceId) && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenEvidence(event.evidenceId ?? "");
                        }}
                        className="font-semibold text-accent hover:underline"
                      >
                        Evidência {evidence.get(event.evidenceId)?.number}
                      </button>
                    )}
                  </div>
                </article>
              </li>
            ))}
          </ol>
        )}
      </div>
      {editing && (
        <EventForm
          key={editing.id}
          event={editing}
          isNew={!board.events.some(({ id }) => id === editing.id)}
          clocks={clocks}
          people={people}
          evidence={evidence}
          onSave={(saved) => {
            change((now) => ({
              ...now,
              events: [...now.events.filter(({ id }) => id !== saved.id), saved],
            }));
            setEditing(null);
          }}
          onRemove={() => {
            change((now) => ({ ...now, events: now.events.filter(({ id }) => id !== editing.id) }));
            setEditing(null);
          }}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}
