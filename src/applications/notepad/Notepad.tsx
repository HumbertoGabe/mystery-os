import { useEffect } from "react";
import type { ApplicationProps } from "../../desktop/application.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useWindowFile } from "../../desktop/use-window-file.ts";
import { Button, Message } from "../../shared/components/controls.tsx";
import { errorMessages } from "../../shared/errors.ts";
import { decodeUtf8 } from "../../shared/text.ts";
import { flushNote, scheduleNote } from "./autosave.ts";

export function Notepad({ windowId }: ApplicationProps) {
  const source = useWindowFile(windowId);
  const draft = useDesktop((state) => state.drafts[windowId]);
  const { open, setDraft, clearDraft } = useDesktop.getState();

  const fileId = source.status === "ready" ? source.file.id : undefined;
  const isReadOnly = source.status === "ready" && source.isReadOnly;
  const saved =
    source.status === "ready" ? decodeUtf8(source.bytes) : source.status === "none" ? "" : null;
  const canSave = saved !== null && !isReadOnly;

  // The draft leaves only once the file holds the same text, so nothing flickers or is lost.
  useEffect(() => {
    if (!canSave || draft === undefined) return;
    if (draft === saved) clearDraft(windowId);
    else scheduleNote(windowId, fileId, draft);
  }, [canSave, clearDraft, draft, fileId, saved, windowId]);

  useEffect(
    () => () => {
      flushNote(windowId);
    },
    [windowId],
  );

  // With a draft, the text stays mounted while its new file loads, so the cursor does not move.
  if (source.status === "loading" && draft === undefined) return null;
  if (source.status === "missing" && draft === undefined) {
    return <Message>{errorMessages.fileMissing}</Message>;
  }
  if (source.status === "ready" && saved === null) return <Message>{errorMessages.notText}</Message>;

  const isSaving = canSave && draft !== undefined && draft !== saved;
  const status = isReadOnly
    ? "Somente leitura. Copie para a estação de trabalho para editar."
    : isSaving
      ? "Salvando…"
      : fileId === undefined
        ? "Será salva em Documentos"
        : "Salvo";

  return (
    <div className="flex h-full flex-col">
      <textarea
        aria-label="Texto"
        value={draft ?? saved ?? ""}
        readOnly={isReadOnly}
        spellCheck={false}
        onChange={(event) => {
          setDraft(windowId, event.target.value);
        }}
        className="min-h-0 flex-1 resize-none bg-background p-4 text-sm leading-6 outline-none select-text"
      />
      <footer className="flex items-center justify-between gap-3 border-t border-border p-2 pl-4 text-xs text-text-secondary">
        <span>{status}</span>
        <Button
          onClick={() => {
            open("notepad");
          }}
        >
          Nova anotação
        </Button>
      </footer>
    </div>
  );
}
