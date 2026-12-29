import { useState } from "react";
import { openContextMenu } from "../desktop/ContextMenu.tsx";
import { openEntry, openMenuItems, propertiesMenuItem, typeOf } from "../desktop/entries.tsx";
import type { VirtualFile } from "../services/vfs/types.ts";
import { formatSize } from "../shared/text.ts";
import { saveEvidence } from "./investigation-actions.ts";
import { useImageUrl } from "./use-image.ts";

/** Nothing until it loads, or if the bytes are not an image. */
function Preview({ file }: { file: VirtualFile }) {
  const url = useImageUrl(file.id, file.name);
  const [hasFailed, setHasFailed] = useState(false);
  if (url === undefined || hasFailed) return null;
  return (
    <img
      src={url}
      alt=""
      draggable={false}
      onError={() => {
        setHasFailed(true);
      }}
      className="max-h-52 max-w-full rounded-t-lg object-contain"
    />
  );
}

export function Attachments({ files }: { files: VirtualFile[] }) {
  if (files.length === 0) return null;
  return (
    <ul aria-label="Anexos" className="mt-2 flex flex-wrap gap-2">
      {files.map((file) => {
        const { icon: Icon, label } = typeOf(file);
        return (
          <li key={file.id}>
            <button
              type="button"
              title={`Abrir ${file.name}`}
              onClick={() => {
                openEntry(file);
              }}
              onContextMenu={(event) => {
                openContextMenu(event, [
                  ...openMenuItems(file),
                  { label: "Salvar como evidência", onSelect: () => void saveEvidence(file.id) },
                  propertiesMenuItem(file),
                ]);
              }}
              className="flex max-w-72 flex-col items-center rounded-lg border border-border bg-background text-left text-text-primary hover:border-accent"
            >
              <Preview file={file} />
              <span className="flex w-full items-center gap-2 px-3 py-2 text-xs">
                <Icon className="size-6 shrink-0" />
                <span className="min-w-0 flex-1 truncate font-semibold">{file.name}</span>
                <span className="shrink-0 text-text-secondary">
                  {label}, {formatSize(file.size)}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
