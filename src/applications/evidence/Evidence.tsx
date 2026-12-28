import { useState } from "react";
import { cases, investigation } from "../../case-engine/workspace.ts";
import { applicationIds, type ApplicationProps } from "../../desktop/application.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import type { EvidenceItem } from "../../services/evidence/types.ts";
import { ConfirmDialog } from "../../shared/components/ConfirmDialog.tsx";
import { Button, IconButton, inputStyle, Message } from "../../shared/components/controls.tsx";
import { CloseIcon } from "../../shared/components/icons.tsx";
import { CustodyLog, toolLabels } from "./CustodyLog.tsx";

const parseTags = (text: string) => [
  ...new Set(
    text
      .split(",")
      .map((tag) => tag.trim())
      .filter((tag) => tag !== ""),
  ),
];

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
                {label}: <span className="font-mono text-[13px]">{value}</span>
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
  const { setDetails, open } = useDesktop.getState();
  const [removing, setRemoving] = useState<EvidenceItem | null>(null);
  const data = useLive("evidence", load);

  if (data === undefined) return null;
  if (data === null) {
    return (
      <Message>
        <p>Abra um caso para reunir evidências.</p>
        <Button
          tone="primary"
          onClick={() => {
            open(applicationIds.cases);
          }}
        >
          Abrir Central de casos
        </Button>
      </Message>
    );
  }
  const { active, items } = data;
  const selected = items.find(({ id }) => id === chosenId) ?? items[0];
  if (!selected) {
    return (
      <Message>
        <p className="max-w-sm">
          Nenhuma evidência ainda. Clique com o botão direito em um arquivo do dispositivo e escolha
          “Salvar como evidência”.
        </p>
      </Message>
    );
  }
  return (
    <div className="relative flex h-full">
      <ul
        aria-label="Lista de evidências"
        className="w-52 shrink-0 overflow-auto border-r border-border p-2"
      >
        {items.map((item) => (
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
