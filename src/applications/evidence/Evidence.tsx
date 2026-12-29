import { useState } from "react";
import { boards, cases, investigation } from "../../case-engine/workspace.ts";
import { applicationIds, type ApplicationProps } from "../../desktop/application.ts";
import { openEntry } from "../../desktop/entries.tsx";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import { addCard, freeSpot, type Card } from "../../services/board/board.ts";
import type { Crop, EvidenceItem } from "../../services/evidence/types.ts";
import { ConfirmDialog } from "../../shared/components/ConfirmDialog.tsx";
import { Button, IconButton, inputStyle, Message } from "../../shared/components/controls.tsx";
import { CloseIcon, HashIcon } from "../../shared/components/icons.tsx";
import { EvidenceBagObject } from "../../shared/components/objects.tsx";
import { NoCase } from "../NoCase.tsx";
import { createNote } from "../notepad/autosave.ts";
import { CustodyLog, toolLabels } from "./CustodyLog.tsx";
import { EvidencePicture } from "./EvidencePicture.tsx";

const parseTags = (text: string) => [
  ...new Set(
    text
      .split(",")
      .map((tag) => tag.trim())
      .filter((tag) => tag !== ""),
  ),
];

/** Notes of the player about this evidence. The evidence keeps only which files they are. */
function Notes({ item, isClosed }: { item: EvidenceItem; isClosed: boolean }) {
  const all = useLive("notes", () => investigation.notes()) ?? [];
  const noteIds = item.noteIds ?? [];
  const linked = all.filter(({ id }) => noteIds.includes(id));
  const others = all.filter(({ id }) => !noteIds.includes(id));
  const setNotes = (next: string[]) => {
    investigation.annotate(item.id, { noteIds: next }).catch(reportStorageFailure);
  };
  const addNote = async () => {
    const name = `Nota da evidência ${String(item.number)}.txt`;
    const note = await createNote(new Uint8Array(), name);
    if (!note) return;
    setNotes([...noteIds, note.id]);
    openEntry(note);
  };
  return (
    <section aria-label="Notas">
      <h4 className="mb-1 font-serif text-base font-bold">Notas</h4>
      <ul>
        {linked.map((note) => (
          <li key={note.id} className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                openEntry(note);
              }}
              className="min-w-0 truncate text-accent hover:underline"
            >
              {note.name}
            </button>
            {!isClosed && (
              <IconButton
                label={`Desligar nota: ${note.name}`}
                onClick={() => {
                  setNotes(noteIds.filter((id) => id !== note.id));
                }}
              >
                <CloseIcon />
              </IconButton>
            )}
          </li>
        ))}
      </ul>
      {!isClosed && (
        <div className="mt-1 flex flex-wrap gap-2">
          <Button onClick={() => void addNote()}>Nova nota</Button>
          {others.length > 0 && (
            <select
              aria-label="Ligar uma nota que já existe"
              value=""
              onChange={(event) => {
                setNotes([...noteIds, event.target.value]);
              }}
              className={`${inputStyle} max-w-56`}
            >
              <option value="">Ligar nota existente…</option>
              {others.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
      {isClosed && linked.length === 0 && <p className="text-text-secondary">Nenhuma nota.</p>}
    </section>
  );
}

function Crops({ item, isClosed }: { item: EvidenceItem; isClosed: boolean }) {
  // Typed text lives here: reading it back from the database would move the cursor.
  const [labels, setLabels] = useState<Record<string, string>>({});
  const { crops = [] } = item;
  if (crops.length === 0) return null;
  const setCrops = (next: Crop[]) => {
    investigation.annotate(item.id, { crops: next }).catch(reportStorageFailure);
  };
  return (
    <section aria-label="Recortes">
      <h4 className="mb-2 font-serif text-base font-bold">Recortes</h4>
      <ul className="flex flex-wrap gap-3">
        {crops.map(({ label, image }) => (
          <li key={image} className="w-56">
            <img
              src={image}
              alt={label}
              className="h-36 w-full rounded-lg border border-border bg-background object-contain"
            />
            <div className="mt-1 flex items-center gap-1">
              <input
                aria-label="Legenda do recorte"
                disabled={isClosed}
                value={labels[image] ?? label}
                onChange={(event) => {
                  const { value } = event.target;
                  setLabels({ ...labels, [image]: value });
                  setCrops(
                    crops.map((crop) => (crop.image === image ? { image, label: value } : crop)),
                  );
                }}
                className={`${inputStyle} min-w-0 flex-1`}
              />
              {!isClosed && (
                <IconButton
                  label={`Remover recorte: ${label}`}
                  onClick={() => {
                    setCrops(crops.filter((crop) => crop.image !== image));
                  }}
                >
                  <CloseIcon />
                </IconButton>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Pins it first, if it is not there yet. */
async function showOnBoard({ id, caseId }: EvidenceItem): Promise<void> {
  const isIt = (card: Card) => card.kind === "evidence" && card.evidenceId === id;
  const board = await boards.change(caseId, (now) => {
    if (now.cards.some(isIt)) return now;
    const spot = freeSpot(now, now.cards.at(-1) ?? { x: 0, y: 0 });
    return addCard(now, { id: crypto.randomUUID(), kind: "evidence", evidenceId: id, ...spot });
  });
  const card = board?.cards.find(isIt);
  if (card) useDesktop.getState().showIn(applicationIds.board, { cardId: card.id });
}

function Details(props: { item: EvidenceItem; isClosed: boolean; onRemove: () => void }) {
  const { item, isClosed, onRemove } = props;
  const custody = useLive(`custody:${item.id}`, () => investigation.custody(item.id));
  const [description, setDescription] = useState(item.description);
  const [tags, setTags] = useState(item.tags.join(", "));

  return (
    <article
      aria-label={`Evidência ${String(item.number)}`}
      className="arrive paper m-3 flex min-w-0 flex-1 flex-col gap-5 overflow-auto rounded-sm p-6 text-sm shadow-lg shadow-black/30"
    >
      <header className="flex items-start gap-6">
        <span className="shrink-0 -rotate-3 bg-[#f7f0e2] p-2 pb-6 shadow-md shadow-black/40">
          <EvidencePicture item={item} className="size-28" />
        </span>
        <div className="min-w-0 flex-1 pt-1">
          <p className="font-serif text-lg font-bold text-danger">Evidência {item.number}</p>
          <h3 className="font-serif text-2xl leading-8 font-bold wrap-anywhere">{item.title}</h3>
          <p className="mt-1 text-text-secondary">{custody?.deviceName}</p>
        </div>
        {!isClosed && (
          <div className="flex flex-col gap-2">
            <Button
              onClick={() => {
                showOnBoard(item).catch(reportStorageFailure);
              }}
            >
              Ver no quadro
            </Button>
            <Button onClick={onRemove}>Remover</Button>
          </div>
        )}
      </header>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 select-text">
        <dt className="text-text-secondary">Origem</dt>
        <dd className="wrap-anywhere">{custody?.chain.map(({ name }) => name).join(" → ")}</dd>
        {item.sha256 !== undefined && (
          <>
            <dt className="text-text-secondary">SHA-256</dt>
            <dd className="font-mono text-xs leading-5 wrap-anywhere">{item.sha256}</dd>
          </>
        )}
      </dl>
      <label className="flex flex-col gap-1 text-text-secondary">
        Descrição
        <textarea
          rows={3}
          disabled={isClosed}
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
            void investigation.annotate(item.id, { description: event.target.value });
          }}
          className={`${inputStyle} resize-y`}
        />
      </label>
      <label className="flex flex-col gap-1 text-text-secondary">
        Etiquetas, separadas por vírgula
        <input
          disabled={isClosed}
          value={tags}
          onChange={(event) => {
            setTags(event.target.value);
            void investigation.annotate(item.id, { tags: parseTags(event.target.value) });
          }}
          className={inputStyle}
        />
      </label>
      <section>
        <h4 className="mb-1 font-serif text-base font-bold">Achados</h4>
        {item.findings.length === 0 && (
          <p className="text-text-secondary">Nenhum achado. Salve um a partir das ferramentas.</p>
        )}
        <ul>
          {item.findings.map(({ tool, label, value }, index) => (
            <li
              key={`${tool}:${label}:${value}`}
              className="flex min-h-9 items-center gap-2 border-t border-border"
            >
              <span className="min-w-0 flex-1 wrap-anywhere select-text">
                {label}: <span className="font-mono text-[0.8125rem] font-semibold">{value}</span>
                <span className="text-text-secondary"> ({toolLabels[tool]})</span>
              </span>
              {!isClosed && (
                <IconButton
                  label={`Remover achado: ${label}`}
                  onClick={() => void investigation.removeFinding(item.id, index)}
                >
                  <CloseIcon />
                </IconButton>
              )}
            </li>
          ))}
        </ul>
      </section>
      <Crops item={item} isClosed={isClosed} />
      <Notes item={item} isClosed={isClosed} />
      <section aria-label="Cadeia de custódia">
        <h4 className="mb-2 font-serif text-base font-bold">Cadeia de custódia</h4>
        {custody && <CustodyLog log={custody.log} />}
      </section>
    </article>
  );
}

async function load() {
  const active = await cases.active();
  if (!active) return null;
  const items = await investigation.list(active.id);
  const cards = await Promise.all(
    items.map(async (item) => {
      const custody = await investigation.custody(item.id);
      return {
        item,
        deviceName: custody?.deviceName ?? "",
        // What the player did. The value alone may come from the collection.
        isHashed: custody?.log.some(({ action }) => action === "hashed") ?? false,
      };
    }),
  );
  return { active, cards };
}

const tagColors = [
  "bg-[#5c4f75] text-[#efe8fa]",
  "bg-[#355f6b] text-[#ddf0f2]",
  "bg-[#705a35] text-[#fbebcb]",
];

/** The same tag always gets the same color. */
const colorOf = (tag: string) =>
  tagColors[
    Array.from(tag).reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % tagColors.length
  ] ?? "";

const countFindings = (count: number) =>
  count === 0 ? "Sem achados" : `${String(count)} ${count === 1 ? "achado" : "achados"}`;

type Listed = { item: EvidenceItem; deviceName: string; isHashed: boolean };

function EvidenceCard(props: Listed & { isSelected: boolean; onSelect: () => void }) {
  const { item, deviceName, isHashed, isSelected, onSelect } = props;
  return (
    <button
      type="button"
      aria-current={isSelected}
      onClick={onSelect}
      className="row flex min-h-28 w-full overflow-hidden rounded-xl border-2 border-border bg-background/60 text-left text-sm aria-[current=true]:border-accent"
    >
      <EvidencePicture item={item} className="w-24 shrink-0 self-stretch" />
      <span className="flex min-w-0 flex-1 flex-col gap-1 p-3">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 font-semibold wrap-anywhere">
            <span className="font-serif text-base font-bold text-accent">{item.number}.</span>{" "}
            {item.title}
          </span>
          <span className="shrink-0 text-xs text-text-secondary">
            {countFindings(item.findings.length)}
          </span>
        </span>
        <span className="truncate text-text-secondary">{deviceName}</span>
        {item.tags.length > 0 && (
          <span className="flex flex-wrap gap-1.5">
            {item.tags.map((name) => (
              <span
                key={name}
                className={`max-w-full truncate rounded-full px-2.5 text-xs leading-6 font-semibold ${colorOf(name)}`}
              >
                {name}
              </span>
            ))}
          </span>
        )}
        {isHashed && (
          <span className="flex items-center gap-1 text-xs text-success">
            <HashIcon className="size-3.5" />
            SHA-256 registrado
          </span>
        )}
      </span>
    </button>
  );
}

export function Evidence({ windowId }: ApplicationProps) {
  const chosenId = useDesktop((state) => state.windows[windowId]?.params?.evidenceId);
  const { setDetails } = useDesktop.getState();
  const [tag, setTag] = useState("");
  const [removing, setRemoving] = useState<EvidenceItem | null>(null);
  const data = useLive("evidence", load);

  if (data === undefined) return null;
  if (data === null) {
    return <NoCase>Abra um caso para reunir evidências.</NoCase>;
  }
  const { active, cards } = data;
  const tags = [...new Set(cards.flatMap(({ item }) => item.tags))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
  // A tag may be gone, such as after its last evidence was removed.
  const isFiltering = tag !== "" && tags.includes(tag);
  const listed = isFiltering ? cards.filter(({ item }) => item.tags.includes(tag)) : cards;
  const selected = (listed.find(({ item }) => item.id === chosenId) ?? listed[0])?.item;
  if (!selected) {
    return (
      <Message art={EvidenceBagObject}>
        <p className="max-w-sm">
          Nenhuma evidência ainda. Escolha “Salvar como evidência” no botão direito de um arquivo do
          dispositivo ou ao lado de uma mensagem.
        </p>
      </Message>
    );
  }
  return (
    <div className="relative flex h-full">
      <div className="flex w-[36%] max-w-104 min-w-64 shrink-0 flex-col border-r border-border">
        {tags.length > 0 && (
          <div className="border-b border-border p-3">
            <select
              aria-label="Filtrar por etiqueta"
              value={isFiltering ? tag : ""}
              onChange={(event) => {
                setTag(event.target.value);
              }}
              className={`${inputStyle} w-full`}
            >
              <option value="">Todas as etiquetas</option>
              {tags.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        )}
        <ul
          aria-label="Lista de evidências"
          className="cascade flex min-h-0 flex-1 flex-col gap-2.5 overflow-auto p-3"
        >
          {listed.map((card) => (
            <li key={card.item.id}>
              <EvidenceCard
                {...card}
                isSelected={card.item.id === selected.id}
                onSelect={() => {
                  setDetails(windowId, { params: { evidenceId: card.item.id } });
                }}
              />
            </li>
          ))}
        </ul>
        <p className="border-t border-border px-4 py-2 text-xs text-text-secondary">
          {cards.length === 1 ? "1 evidência" : `${String(cards.length)} evidências`}
        </p>
      </div>
      <Details
        key={selected.id}
        item={selected}
        isClosed={active.status === "closed"}
        onRemove={() => {
          setRemoving(selected);
        }}
      />
      {removing && (
        <ConfirmDialog
          label="Confirmar remoção"
          text={`Remover a evidência ${String(removing.number)}?`}
          detail="As anotações e os achados dela serão apagados, e ela sai do quadro. O arquivo continua onde está."
          action="Remover evidência"
          onConfirm={() => void investigation.remove(removing.id)}
          onClose={() => {
            setRemoving(null);
          }}
        />
      )}
    </div>
  );
}
