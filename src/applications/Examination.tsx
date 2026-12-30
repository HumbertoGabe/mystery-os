import type { ComponentType, ReactNode } from "react";
import { openMenuUnder } from "../desktop/ContextMenu.tsx";
import { examineIn, otherToolItems, typeOf } from "../desktop/entries.tsx";
import { useDesktop } from "../desktop/store.ts";
import { useLive } from "../desktop/use-live.ts";
import { useWindowFile, type WindowFile } from "../desktop/use-window-file.ts";
import type { VirtualFile } from "../services/vfs/types.ts";
import { vfs } from "../services/vfs/workspace.ts";
import { Button, IconButton, Message } from "../shared/components/controls.tsx";
import { BackIcon, ForwardIcon, type IconProps } from "../shared/components/icons.tsx";
import { SpilledCupObject } from "../shared/components/objects.tsx";
import { errorMessages } from "../shared/errors.ts";
import { formatSize } from "../shared/text.ts";
import { EvidenceChip, useCollected } from "./collected.tsx";
import { FilePicker } from "./FilePicker.tsx";
import { neighboursOf } from "./neighbours.ts";
import { saveEvidence } from "./investigation-actions.ts";

/** What is being examined, where it came from, and what can be done with it. */
export function ExaminedFile({ windowId, file }: { windowId: string; file: VirtualFile }) {
  const appId = useDesktop((state) => state.windows[windowId]?.appId);
  const extensions =
    useDesktop((state) => state.applications.find(({ id }) => id === appId)?.opens) ?? [];
  const collected = useCollected().ofEntry(file);
  const place = useLive(`place:${file.id}`, async () => {
    const [above, volumes] = [await vfs.ancestors(file.id), await vfs.volumes()];
    if (!above.ok || !volumes.ok) return "";
    // The root has no name of its own. The player knows it by the name of the volume.
    const volume = volumes.value.find(({ id }) => id === file.volumeId)?.name ?? "";
    return [volume, ...above.value.slice(1).map(({ name }) => name)].join(" › ");
  });
  const around = useLive(`around:${file.id}`, async () => {
    const siblings = file.parentId === null ? null : await vfs.list(file.parentId);
    return siblings?.ok ? neighboursOf(siblings.value, file.id, extensions) : null;
  });
  const { icon: Icon } = typeOf(file);
  return (
    <header
      aria-label="Arquivo examinado"
      className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2 text-sm"
    >
      <Icon className="size-8 shrink-0" />
      <div className="min-w-32 flex-1">
        <h3 className="truncate font-semibold" title={file.name}>
          {file.name}
        </h3>
        <p className="truncate text-xs text-text-secondary" title={place}>
          {formatSize(file.size)}
          {place !== undefined && place !== "" && `, em ${place}`}
        </p>
      </div>
      {around && around.count > 1 && (
        <div className="flex items-center gap-0.5" role="group" aria-label="Arquivos desta pasta">
          <IconButton
            label={around.previous ? `Voltar para ${around.previous.name}` : "Não há arquivo antes"}
            disabled={!around.previous}
            onClick={() => {
              if (around.previous) examineIn(windowId, around.previous);
            }}
          >
            <BackIcon />
          </IconButton>
          <span className="text-xs text-text-secondary tabular-nums">
            {around.place} de {around.count}
          </span>
          <IconButton
            label={around.next ? `Ir para ${around.next.name}` : "Não há arquivo depois"}
            disabled={!around.next}
            onClick={() => {
              if (around.next) examineIn(windowId, around.next);
            }}
          >
            <ForwardIcon />
          </IconButton>
        </div>
      )}
      {collected === undefined ? (
        <Button onClick={() => void saveEvidence(file.id)}>Salvar como evidência</Button>
      ) : (
        <EvidenceChip number={collected} />
      )}
      <Button
        aria-haspopup="menu"
        onClick={(event) => {
          openMenuUnder(event.currentTarget, otherToolItems(file, appId));
        }}
      >
        Outra ferramenta
      </Button>
      <Button
        onClick={() => {
          examineIn(windowId, null);
        }}
      >
        Outro arquivo
      </Button>
    </header>
  );
}

type ExaminationProps = {
  windowId: string;
  art: ComponentType<IconProps>;
  /** What the tool does, for when there is no file yet. */
  prompt: string;
  children: (source: Extract<WindowFile, { status: "ready" }>) => ReactNode;
};

/** The same start for every tool: choose any file, then see which one is on the table. */
export function Examination({ windowId, art, prompt, children }: ExaminationProps) {
  const source = useWindowFile(windowId);
  if (source.status === "loading") return null;
  if (source.status === "missing") {
    return <Message art={SpilledCupObject}>{errorMessages.fileMissing}</Message>;
  }
  if (source.status === "none") {
    return (
      <FilePicker
        art={art}
        onPick={(file) => {
          examineIn(windowId, file);
        }}
      >
        {prompt}
      </FilePicker>
    );
  }
  return (
    <div className="flex h-full flex-col">
      <ExaminedFile windowId={windowId} file={source.file} />
      <div className="min-h-0 flex-1">{children(source)}</div>
    </div>
  );
}
