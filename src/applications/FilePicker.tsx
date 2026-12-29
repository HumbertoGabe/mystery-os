import { useMemo, useState, type ComponentType, type ReactNode } from "react";
import { applicationIds } from "../desktop/application.ts";
import { typeOf } from "../desktop/entries.tsx";
import { useDesktop } from "../desktop/store.ts";
import { useLive } from "../desktop/use-live.ts";
import { search } from "../case-engine/workspace.ts";
import { foldText } from "../services/vfs/names.ts";
import type { VirtualFile } from "../services/vfs/types.ts";
import { Button, inputStyle, Message } from "../shared/components/controls.tsx";
import type { IconProps } from "../shared/components/icons.tsx";

const SHOWN = 200;

type FilePickerProps = {
  art: ComponentType<IconProps>;
  /** What the tool does with the file. */
  children: ReactNode;
  onPick: (file: VirtualFile) => void;
};

/** Every file that the player can see, in the order of the folders. None stands out. */
export function FilePicker({ art: Art, children, onPick }: FilePickerProps) {
  const files = useLive("picker-files", () => search.files());
  const [filter, setFilter] = useState("");
  const found = useMemo(() => {
    const wanted = foldText(filter.trim());
    return (files ?? []).filter(({ path }) => foldText(path).includes(wanted));
  }, [files, filter]);
  if (!files) return null;
  if (files.length === 0) {
    return (
      <Message art={Art}>
        <p className="max-w-sm">{children}</p>
        <Button
          tone="primary"
          onClick={() => {
            useDesktop.getState().open(applicationIds.cases);
          }}
        >
          Abrir Central de casos
        </Button>
      </Message>
    );
  }
  return (
    <section aria-label="Escolher arquivo" className="flex h-full flex-col text-sm">
      <div className="flex items-center gap-4 border-b border-border px-4 py-3">
        <Art className="h-12 w-auto shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-text-secondary">{children}</p>
          <input
            type="search"
            aria-label="Filtrar arquivos"
            placeholder="Nome ou pasta"
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value);
            }}
            className={`${inputStyle} mt-2 w-full`}
          />
        </div>
      </div>
      <ul aria-label="Arquivos" className="min-h-0 flex-1 overflow-auto p-2">
        {found.slice(0, SHOWN).map(({ file, path }) => {
          const { icon: Icon } = typeOf(file);
          return (
            <li key={file.id}>
              <button
                type="button"
                onClick={() => {
                  onPick(file);
                }}
                className="row flex w-full items-center gap-3 px-2.5 py-1.5 text-left"
              >
                <Icon className="size-7 shrink-0" />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{file.name}</span>
                  <span className="block truncate text-xs text-text-secondary">
                    {path.slice(1, -file.name.length - 1).replaceAll("/", " › ")}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p role="status" className="border-t border-border px-4 py-2 text-xs text-text-secondary">
        {found.length > SHOWN
          ? `${String(SHOWN)} de ${found.length.toLocaleString("pt-BR")} arquivos. Filtre para ver os outros.`
          : `${String(found.length)} ${found.length === 1 ? "arquivo" : "arquivos"}`}
      </p>
    </section>
  );
}
