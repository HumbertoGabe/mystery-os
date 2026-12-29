import type { ReactNode } from "react";
import {
  cardOf,
  relationsOf,
  removeLink,
  updateCard,
  updateLink,
  without,
  type Board,
  type Card,
  type EvidenceCard,
  type Link,
  type LinkKind,
  type Mark,
  type NoteCard,
  type PersonCard,
} from "../../services/board/board.ts";
import type { EvidenceItem } from "../../services/evidence/types.ts";
import { extensionOf } from "../../services/vfs/names.ts";
import { Button, IconButton, inputStyle } from "../../shared/components/controls.tsx";
import { CloseIcon } from "../../shared/components/icons.tsx";
import { imageExtensions } from "../viewer/extensions.ts";
import { Portrait } from "./BoardCard.tsx";
import type { Selection } from "./Canvas.tsx";
import {
  describeLink,
  kindLabels,
  labelOf,
  markLabels,
  relationsOfPeople,
  relationsOfThings,
  titleOf,
  type EvidenceById,
} from "./labels.ts";
import type { ChangeBoard } from "./use-board.ts";

type PanelProps = {
  board: Board;
  evidence: EvidenceById;
  change: ChangeBoard;
  onSelect: (selection: Selection) => void;
};

const fieldLabel = "flex flex-col gap-1 text-text-secondary";
const heading = "mb-1.5 font-serif text-base font-bold";

export function EvidenceSelect(props: {
  label: string;
  none: string;
  value: string | undefined;
  evidence: EvidenceById;
  onChange: (id: string | undefined) => void;
}) {
  return (
    <label className={fieldLabel}>
      {props.label}
      <select
        value={props.value ?? ""}
        onChange={({ target }) => {
          props.onChange(target.value === "" ? undefined : target.value);
        }}
        className={inputStyle}
      >
        <option value="">{props.none}</option>
        {[...props.evidence.values()].map(({ id, number, title }) => (
          <option key={id} value={id}>
            {number}. {title}
          </option>
        ))}
      </select>
    </label>
  );
}

/** What can be the picture of a person: photos that are evidence, and their crops. */
function photosOf({ id, number, title, source, crops = [] }: EvidenceItem) {
  const name = `${String(number)}. ${title}`;
  const isPicture = source.kind === "file" && imageExtensions.includes(extensionOf(title));
  return [
    ...(isPicture ? [{ key: id, name, photo: { evidenceId: id } }] : []),
    ...crops.map(({ label }, crop) => ({
      key: `${id} ${String(crop)}`,
      name: `${name}, recorte: ${label || String(crop + 1)}`,
      photo: { evidenceId: id, crop },
    })),
  ];
}

function PersonFields({ card, evidence, change }: PanelProps & { card: PersonCard }) {
  const set = (changes: Partial<Omit<PersonCard, "id" | "kind">>, tag?: string) => {
    change((board) => updateCard(board, card.id, changes), tag && `${tag} ${card.id}`);
  };
  const photos = [...evidence.values()].flatMap(photosOf);
  const chosen = photos.find(
    ({ photo }) =>
      photo.evidenceId === card.photo?.evidenceId &&
      ("crop" in photo ? photo.crop : undefined) === card.photo.crop,
  );
  return (
    <>
      <div className="flex items-end gap-3">
        <Portrait card={card} evidence={evidence} className="size-20 shrink-0 shadow-md" />
        <label className={`${fieldLabel} min-w-0 flex-1`}>
          Nome
          <input
            value={card.name}
            onChange={({ target }) => {
              set({ name: target.value }, "name");
            }}
            className={`${inputStyle} w-full font-semibold`}
          />
        </label>
      </div>
      <label className={fieldLabel}>
        O que faz
        <input
          value={card.role}
          placeholder="Profissão, papel na história…"
          onChange={({ target }) => {
            set({ role: target.value }, "role");
          }}
          className={inputStyle}
        />
      </label>
      <label className={fieldLabel}>
        Sua opinião sobre ela
        <select
          value={card.mark}
          onChange={({ target }) => {
            set({ mark: target.value as Mark });
          }}
          className={inputStyle}
        >
          {Object.entries(markLabels).map(([mark, label]) => (
            <option key={mark} value={mark}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {photos.length > 0 && (
        <label className={fieldLabel}>
          Foto
          <select
            value={chosen?.key ?? ""}
            onChange={({ target }) => {
              const next = photos.find(({ key }) => key === target.value);
              change((board) => ({
                ...board,
                cards: board.cards.map((one) => {
                  if (one.id !== card.id || one.kind !== "person") return one;
                  const rest = without(one, "photo");
                  return next ? { ...rest, photo: next.photo } : rest;
                }),
              }));
            }}
            className={inputStyle}
          >
            <option value="">Sem foto</option>
            {photos.map(({ key, name }) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className={fieldLabel}>
        O que você sabe
        <textarea
          rows={4}
          value={card.notes}
          placeholder="Álibi, mentiras, motivos…"
          onChange={({ target }) => {
            set({ notes: target.value }, "notes");
          }}
          className={`${inputStyle} resize-y`}
        />
      </label>
    </>
  );
}

function EvidenceFields(props: {
  card: EvidenceCard;
  evidence: EvidenceById;
  onOpen: (card: Card) => void;
}) {
  const { card, evidence, onOpen } = props;
  const item = evidence.get(card.evidenceId);
  if (!item) return null;
  return (
    <>
      <div>
        <p className="font-serif font-bold text-danger">Evidência {item.number}</p>
        <h3 className="font-serif text-xl leading-6 font-bold wrap-anywhere">{item.title}</h3>
        {item.description && (
          <p className="mt-2 whitespace-pre-wrap text-text-secondary">{item.description}</p>
        )}
      </div>
      {item.findings.length > 0 && (
        <ul className="select-text">
          {item.findings.map(({ tool, label, value }) => (
            <li key={`${tool}:${label}:${value}`} className="wrap-anywhere">
              {label}: <span className="font-mono text-xs font-semibold">{value}</span>
            </li>
          ))}
        </ul>
      )}
      <Button
        onClick={() => {
          onOpen(card);
        }}
      >
        Abrir em Evidências
      </Button>
    </>
  );
}

function NoteFields({ card, change }: { card: NoteCard; change: ChangeBoard }) {
  return (
    <label className={fieldLabel}>
      Anotação
      <textarea
        rows={7}
        value={card.text}
        onChange={({ target }) => {
          change((board) => updateCard(board, card.id, { text: target.value }), `text ${card.id}`);
        }}
        className={`${inputStyle} resize-y`}
      />
    </label>
  );
}

function Relations(props: PanelProps & { card: Card; onLink: (from: string, to: string) => void }) {
  const { board, card, evidence, onSelect, onLink } = props;
  const others = board.cards.filter(({ id }) => id !== card.id);
  return (
    <section aria-label="Ligações">
      <h4 className={heading}>Ligações</h4>
      <ul>
        {relationsOf(board, card.id).map(({ link, other, isFrom }) => (
          <li key={link.id} className="border-t border-border">
            <button
              type="button"
              onClick={() => {
                onSelect({ linkId: link.id });
              }}
              className="row block w-full rounded-none px-1 py-1.5 text-left"
            >
              <span className="font-semibold wrap-anywhere">
                {link.isDirected && (isFrom ? "→ " : "← ")}
                {titleOf(other, evidence)}
              </span>
              <span className="block text-text-secondary wrap-anywhere">{labelOf(link)}</span>
            </button>
          </li>
        ))}
      </ul>
      {others.length > 0 ? (
        <select
          aria-label="Ligar a outro cartão"
          value=""
          onChange={({ target }) => {
            onLink(card.id, target.value);
          }}
          className={`${inputStyle} mt-1 w-full`}
        >
          <option value="">Ligar a…</option>
          {others.map((other) => (
            <option key={other.id} value={other.id}>
              {titleOf(other, evidence)}
            </option>
          ))}
        </select>
      ) : (
        <p className="text-text-secondary">Coloque outro cartão no quadro para ligar os dois.</p>
      )}
    </section>
  );
}

function LinkFields({ link, board, evidence, change, onSelect }: PanelProps & { link: Link }) {
  const set = (changes: Partial<Omit<Link, "id">>, tag?: string) => {
    change((now) => updateLink(now, link.id, changes), tag && `${tag} ${link.id}`);
  };
  const ends = [cardOf(board, link.from), cardOf(board, link.to)];
  const areEvidence = ends.every((card) => card?.kind === "evidence");
  const ready = ends.every((card) => card?.kind === "person")
    ? relationsOfPeople
    : relationsOfThings;
  const kinds: LinkKind[] = [
    "known",
    "suspected",
    ...(areEvidence ? ["contradiction" as const] : []),
  ];
  return (
    <>
      <div className="flex flex-col items-start">
        <h3 className={heading}>Ligação</h3>
        {ends.map(
          (card, index) =>
            card && (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  onSelect({ cardId: card.id });
                }}
                className="text-left font-semibold text-accent wrap-anywhere hover:underline"
              >
                {index === 1 && (link.isDirected ? "→ " : "↔ ")}
                {titleOf(card, evidence)}
              </button>
            ),
        )}
      </div>
      <div className="flex flex-col gap-2">
        <label className={fieldLabel}>
          Relação
          <input
            value={link.label}
            placeholder="Escreva ou escolha abaixo"
            onChange={({ target }) => {
              set({ label: target.value }, "label");
            }}
            className={inputStyle}
          />
        </label>
        <div role="group" aria-label="Relações prontas" className="flex flex-wrap gap-1.5">
          {ready.map((label) => (
            <Button
              key={label}
              aria-pressed={link.label === label}
              className="px-2.5 py-0.5"
              onClick={() => {
                set({ label });
              }}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
      <fieldset className="flex flex-col gap-1">
        <legend className={heading}>O quanto você sabe</legend>
        {kinds.map((kind) => (
          <label key={kind} className="flex items-center gap-2">
            <input
              type="radio"
              name={`kind ${link.id}`}
              checked={link.kind === kind}
              onChange={() => {
                set({ kind });
              }}
              className="accent-accent"
            />
            {kindLabels[kind]}
          </label>
        ))}
        {areEvidence && (
          <p className="text-xs text-text-secondary">
            Marque “Não combinam” quando uma evidência desmente a outra. Se isso importar, o caso
            responde.
          </p>
        )}
      </fieldset>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={link.isDirected}
            onChange={({ target }) => {
              set({ isDirected: target.checked });
            }}
            className="accent-accent"
          />
          Só em um sentido
        </label>
        {link.isDirected && (
          <Button
            className="py-0.5"
            onClick={() => {
              set({ from: link.to, to: link.from });
            }}
          >
            Inverter
          </Button>
        )}
      </div>
      {!areEvidence && evidence.size > 0 && (
        <EvidenceSelect
          label="O que comprova"
          none="Nada ainda"
          value={link.evidenceId}
          evidence={evidence}
          onChange={(evidenceId) => {
            change((now) => ({
              ...now,
              links: now.links.map((one) => {
                if (one.id !== link.id) return one;
                const rest = without(one, "evidenceId");
                return evidenceId === undefined ? rest : { ...rest, evidenceId };
              }),
            }));
          }}
        />
      )}
      <Button
        className="self-start"
        onClick={() => {
          onSelect({});
          change((now) => removeLink(now, link.id));
        }}
      >
        Cortar o fio
      </Button>
    </>
  );
}

type InspectorProps = PanelProps & {
  selection: Selection;
  isReadOnly: boolean;
  onLink: (from: string, to: string) => void;
  onOpen: (card: Card) => void;
  onRemove: (id: string) => void;
};

/** The sheet beside the board, about the card or the thread that is chosen. */
export function Inspector(props: InspectorProps) {
  const { board, evidence, change, selection, isReadOnly, onSelect, onLink, onOpen, onRemove } =
    props;
  const link = board.links.find(({ id }) => id === selection.linkId);
  const card = selection.cardId === undefined ? undefined : cardOf(board, selection.cardId);
  if (!link && !card) return null;
  const panel = { board, evidence, change, onSelect };
  let content: ReactNode = null;
  if (link) content = <LinkFields {...panel} link={link} />;
  else if (card) {
    content = (
      <>
        {card.kind === "person" && <PersonFields {...panel} card={card} />}
        {card.kind === "evidence" && (
          <EvidenceFields card={card} evidence={evidence} onOpen={onOpen} />
        )}
        {card.kind === "note" && <NoteFields card={card} change={change} />}
        <Relations {...panel} card={card} onLink={onLink} />
        <Button
          className="self-start"
          onClick={() => {
            onRemove(card.id);
          }}
        >
          Tirar do quadro
        </Button>
      </>
    );
  }
  return (
    <aside
      aria-label={link ? describeLink(link, board, evidence) : card && titleOf(card, evidence)}
      className="side-in paper relative w-76 shrink-0 overflow-auto p-4 pt-10 text-sm shadow-lg shadow-black/30"
    >
      <IconButton
        label="Fechar a ficha"
        className="absolute top-2 right-2"
        onClick={() => {
          onSelect({});
        }}
      >
        <CloseIcon />
      </IconButton>
      <fieldset
        key={link?.id ?? card?.id}
        disabled={isReadOnly}
        className="arrive flex min-w-0 flex-col gap-4"
      >
        {content}
      </fieldset>
    </aside>
  );
}
