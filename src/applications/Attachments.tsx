import { useEffect, useState } from "react";
import { openContextMenu } from "../desktop/ContextMenu.tsx";
import { openEntry, openMenuItems, propertiesMenuItem, typeOf } from "../desktop/entries.tsx";
import { extensionOf } from "../services/vfs/names.ts";
import type { VirtualFile } from "../services/vfs/types.ts";
import { vfs } from "../services/vfs/workspace.ts";
import { formatSize } from "../shared/text.ts";
import { saveEvidence } from "./investigation-actions.ts";
import { imageExtensions } from "./viewer/Viewer.tsx";

/** Nothing until it loads, or if the bytes are not an image. */
function Preview({ file }: { file: VirtualFile }) {
  const { id, blobId, name } = file;
  const [url, setUrl] = useState<string>();

  useEffect(() => {
    let created: string | undefined;
    let isGone = false;
    const load = async () => {
      const bytes = await vfs.read(id);
      if (!bytes.ok || isGone) return;
      // Inside an image element, even an SVG cannot run scripts or load other files.
      const type = extensionOf(name) === "svg" ? "image/svg+xml" : "";
      created = URL.createObjectURL(new Blob([bytes.value.slice()], { type }));
      setUrl(created);
    };
    // The button below works without the picture, so a failure needs no message.
    load().catch(() => undefined);
    return () => {
      isGone = true;
      if (created !== undefined) URL.revokeObjectURL(created);
    };
  }, [id, blobId, name]);

  if (url === undefined) return null;
  return (
    <img
      src={url}
      alt=""
      draggable={false}
      onError={() => {
        setUrl(undefined);
      }}
      className="max-h-52 max-w-full rounded-t object-contain"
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
              className="flex max-w-72 flex-col items-center rounded border border-border bg-background text-left hover:border-accent"
            >
              {imageExtensions.includes(extensionOf(file.name)) && <Preview file={file} />}
              <span className="flex w-full items-center gap-2 px-3 py-2 text-xs">
                <Icon className="size-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{file.name}</span>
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
