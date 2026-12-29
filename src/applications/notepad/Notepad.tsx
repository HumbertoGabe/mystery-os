import { useEffect } from "react";
import type { ApplicationProps } from "../../desktop/application.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useWindowFile } from "../../desktop/use-window-file.ts";
import { Button, Message } from "../../shared/components/controls.tsx";
import { SpilledCupObject } from "../../shared/components/objects.tsx";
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
    return <Message art={SpilledCupObject}>{errorMessages.fileMissing}</Message>;
  }
  if (source.status === "ready" && saved === null)
    return <Message art={SpilledCupObject}>{errorMessages.notText}</Message>;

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
      <div className="paper relative m-3 flex min-h-0 flex-1 overflow-hidden rounded-sm shadow-lg shadow-black/30">
        {/* The spiral of the notebook. */}
        <span
          aria-hidden="true"
          className="w-9 shrink-0 border-r-2 border-stamp/35 bg-[radial-gradient(circle_at_50%_50%,#4c5f69_0.3125rem,transparent_0.34rem)] bg-size-[2.25rem_1.75rem]"
        />
        <textarea
          aria-label="Texto"
          value={draft ?? saved ?? ""}
          readOnly={isReadOnly}
          spellCheck={false}
          onChange={(event) => {
            setDraft(windowId, event.target.value);
          }}
          className="ruled min-w-0 flex-1 resize-none px-4 py-3 text-[0.9375rem] outline-none select-text"
        />
      </div>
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
