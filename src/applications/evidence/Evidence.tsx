import { useState } from "react";
import { cases, investigation } from "../../case-engine/workspace.ts";
import type { ApplicationProps } from "../../desktop/application.ts";
import { openEntry } from "../../desktop/entries.tsx";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import type { Crop, EvidenceItem } from "../../services/evidence/types.ts";
import { ConfirmDialog } from "../../shared/components/ConfirmDialog.tsx";
import { Button, IconButton, inputStyle, Message } from "../../shared/components/controls.tsx";
import { CloseIcon } from "../../shared/components/icons.tsx";
import { NoCase } from "../NoCase.tsx";
import { createNote } from "../notepad/autosave.ts";
import { CustodyLog, toolLabels } from "./CustodyLog.tsx";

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
      <h4 className="mb-1 font-medium">Notas</h4>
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
      <h4 className="mb-2 font-medium">Recortes</h4>
      <ul className="flex flex-wrap gap-3">
        {crops.map(({ label, image }) => (
          <li key={image} className="w-56">
            <img
              src={image}
              alt={label}
              className="h-36 w-full rounded border border-border bg-background object-contain"
            />
            <div className="mt-1 flex items-center gap-1">
              <input
                aria-label="Legenda do recorte"
                disabled={isClosed}
                value={labels[image] ?? label}
                onChange={(event) => {
                  const { value } = event.target;
                  setLabels({ ...labels, [image]: value });
                  setCrops(crops.map((crop) => (crop.image === image ? { image, label: value } : crop)));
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

function Details(props: { item: EvidenceItem; isClosed: boolean; onRemove: () => void }) {
  const { item, isClosed, onRemove } = props;
  const custody = useLive(`custody:${item.id}`, () => investigation.custody(item.id));
  const [description, setDescription] = useState(item.description);
  const [tags, setTags] = useState(item.tags.join(", "));

  return (
    <article
      aria-label={`Evidência ${String(item.number)}`}
      className="flex min-w-0 flex-1 flex-col gap-5 overflow-auto p-4 text-sm"
    >
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold wrap-anywhere">{item.title}</h3>
          <p className="text-xs text-text-secondary">Evidência {item.number}</p>
        </div>
        {!isClosed && <Button onClick={onRemove}>Remover</Button>}
      </header>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 select-text">
        <dt className="text-text-secondary">Dispositivo</dt>
        <dd>{custody?.deviceName}</dd>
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
        <h4 className="mb-1 font-medium">Achados</h4>
        {item.findings.length === 0 && (
          <p className="text-text-secondary">Nenhum achado. Salve um a partir das ferramentas.</p>
        )}
        <ul>
          {item.findings.map(({ tool, label, value }, index) => (
            <li key={`${tool}:${label}:${value}`} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 wrap-anywhere select-text">
                {label}: <span className="font-mono text-[0.8125rem]">{value}</span>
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
        <h4 className="mb-2 font-medium">Cadeia de custódia</h4>
        {custody && <CustodyLog log={custody.log} />}
      </section>
    </article>
  );
}

async function load() {
  const active = await cases.active();
  return active && { active, items: await investigation.list(active.id) };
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
  const { active, items } = data;
  const tags = [...new Set(items.flatMap((item) => item.tags))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
  // A tag may be gone, such as after its last evidence was removed.
  const isFiltering = tag !== "" && tags.includes(tag);
  const listed = isFiltering ? items.filter((item) => item.tags.includes(tag)) : items;
  const selected = listed.find(({ id }) => id === chosenId) ?? listed[0];
  if (!selected) {
    return (
      <Message>
        <p className="max-w-sm">
          Nenhuma evidência ainda. Escolha “Salvar como evidência” no botão direito de um arquivo do
          dispositivo ou ao lado de uma mensagem.
        </p>
      </Message>
    );
  }
  return (
    <div className="relative flex h-full">
      <div className="flex w-52 shrink-0 flex-col border-r border-border">
        {tags.length > 0 && (
          <div className="border-b border-border p-2">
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
        <ul aria-label="Lista de evidências" className="min-h-0 flex-1 overflow-auto p-2">
        {listed.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              aria-current={item.id === selected.id}
              onClick={() => {
                setDetails(windowId, { params: { evidenceId: item.id } });
              }}
              className="w-full rounded px-3 py-2 text-left text-sm hover:bg-elevated aria-[current=true]:bg-elevated"
            >
              <span className="block truncate">
                {item.number}. {item.title}
              </span>
              {item.tags.length > 0 && (
                <span className="block truncate text-xs text-text-secondary">
                  {item.tags.join(", ")}
                </span>
              )}
            </button>
          </li>
        ))}
        </ul>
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
          detail="As anotações e os achados dela serão apagados. O arquivo continua onde está."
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
