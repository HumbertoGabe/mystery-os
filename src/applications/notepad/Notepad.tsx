import { useEffect } from "react";
import { cases, investigation } from "../../case-engine/workspace.ts";
import type { ApplicationProps } from "../../desktop/application.ts";
import { trashEntry } from "../../desktop/entries.tsx";
import { notify } from "../../desktop/notifications.tsx";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { useLive } from "../../desktop/use-live.ts";
import { useWindowFile } from "../../desktop/use-window-file.ts";
import type { Note } from "../../services/evidence/investigation.ts";
import { applicationIds } from "../../desktop/application.ts";
import { Button, IconButton, Message } from "../../shared/components/controls.tsx";
import { TrashIcon } from "../../shared/components/icons.tsx";
import { SpilledCupObject } from "../../shared/components/objects.tsx";
import { errorMessages } from "../../shared/errors.ts";
import { decodeUtf8, formatDateTime } from "../../shared/text.ts";
import { TRASH_ID, TRASH_NAME } from "../explorer/locations.ts";
import { dropSavedDrafts, flushNote, scheduleNote, settleNotes } from "./autosave.ts";

const newKey = () => crypto.randomUUID();
const byLastChange = (a: Note, b: Note) => b.modifiedAt.localeCompare(a.modifiedAt);

async function load() {
  const active = await cases.active();
  const notes = (await investigation.notes()).sort(byLastChange);
  return {
    hasCase: active !== null,
    ofCase: notes.filter(({ isOfCase }) => isOfCase),
    others: notes.filter(({ isOfCase }) => !isOfCase),
  };
}

type Notebook = Awaited<ReturnType<typeof load>>;

function NoteList(props: {
  title: string;
  notes: Note[];
  currentId: string | undefined;
  onOpen: (note: Note) => void;
  onDelete: (note: Note) => void;
}) {
  const { title, notes, currentId, onOpen, onDelete } = props;
  if (notes.length === 0) return null;
  return (
    <section aria-label={title} className="mb-3">
      <h3 className="mb-1 px-2 text-xs font-semibold text-text-secondary">{title}</h3>
      <ul>
        {notes.map((note) => (
          <li key={note.id} className="relative">
            <button
              type="button"
              aria-current={note.id === currentId}
              title={note.name}
              onClick={() => {
                onOpen(note);
              }}
              className="row w-full py-1.5 pr-9 pl-2.5 text-left text-sm"
            >
              <span className="block truncate font-medium">{note.title || "Sem texto"}</span>
              <span className="block truncate text-xs text-text-secondary">
                {formatDateTime(note.modifiedAt)}
              </span>
            </button>
            <IconButton
              label={`Apagar a anotação ${note.title || "sem texto"}`}
              onClick={() => {
                onDelete(note);
              }}
              className="absolute top-1/2 right-1 size-7 -translate-y-1/2"
            >
              <TrashIcon />
            </IconButton>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Editor({
  windowId,
  noteKey,
  hasCase,
}: {
  windowId: string;
  noteKey: string;
  hasCase: boolean;
}) {
  const source = useWindowFile(windowId);
  const draft = useDesktop((state) => state.drafts[windowId]);
  const { setDraft, clearDraft } = useDesktop.getState();

  const fileId = source.status === "ready" ? source.file.id : undefined;
  const isReadOnly = source.status === "ready" && source.isReadOnly;
  const saved =
    source.status === "ready" ? decodeUtf8(source.bytes) : source.status === "none" ? "" : null;
  const canSave = saved !== null && !isReadOnly;

  // The draft leaves only once the file holds the same text, so nothing flickers or is lost.
  useEffect(() => {
    if (!canSave || draft === undefined) return;
    if (draft === saved) clearDraft(windowId);
    else scheduleNote({ windowId, key: noteKey, fileId }, draft);
  }, [canSave, clearDraft, draft, fileId, noteKey, saved, windowId]);

  useEffect(
    () => () => {
      void flushNote({ windowId, key: noteKey });
    },
    [noteKey, windowId],
  );

  // With a draft, the text stays mounted while its new file loads, so the cursor does not move.
  if (source.status === "loading" && draft === undefined) return <div className="flex-1" />;
  if (source.status === "missing" && draft === undefined) {
    return (
      <div className="flex-1">
        <Message art={SpilledCupObject}>{errorMessages.fileMissing}</Message>
      </div>
    );
  }
  if (source.status === "ready" && saved === null) {
    return (
      <div className="flex-1">
        <Message art={SpilledCupObject}>{errorMessages.notText}</Message>
      </div>
    );
  }

  const isSaving = canSave && draft !== undefined && draft !== saved;
  const status = isReadOnly
    ? "Somente leitura. Copie para a estação de trabalho para editar."
    : isSaving
      ? "Salvando…"
      : fileId === undefined
        ? `Será salva ${hasCase ? "na pasta do caso" : "em Documentos"}`
        : "Salvo";

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="arrive paper relative m-3 flex min-h-0 flex-1 overflow-hidden rounded-sm shadow-lg shadow-black/30">
        {/* The spiral of the notebook. */}
        <span
          aria-hidden="true"
          className="w-9 shrink-0 border-r-2 border-stamp/35 bg-[radial-gradient(circle_at_50%_50%,#4c5f69_0.3125rem,transparent_0.34rem)] bg-size-[2.25rem_1.75rem]"
        />
        <textarea
          aria-label="Texto"
          // The player asked for a blank page to write on.
          autoFocus={source.status === "none"}
          value={draft ?? saved ?? ""}
          readOnly={isReadOnly}
          spellCheck={false}
          onChange={(event) => {
            setDraft(windowId, event.target.value);
          }}
          className="ruled min-w-0 flex-1 resize-none px-4 py-3 text-[0.9375rem] outline-none select-text"
        />
      </div>
      <p className="px-4 pb-2 text-xs text-text-secondary">{status}</p>
    </div>
  );
}

/** The last note of the case, or of the workstation when no case is open. */
const lastNote = ({ hasCase, ofCase, others }: Notebook) => (hasCase ? ofCase[0] : others[0]);

export function Notepad({ windowId }: ApplicationProps) {
  const params = useDesktop((state) => state.windows[windowId]?.params);
  const { setDetails } = useDesktop.getState();
  const notebook = useLive("notebook", load);
  const noteKey = params?.key ?? params?.fileId;

  // Opened without saying which note: go back to the last one.
  useEffect(() => {
    if (noteKey !== undefined || !notebook) return;
    const last = lastNote(notebook);
    // Text that never got a file must not land on another note.
    const hasDraft = useDesktop.getState().drafts[windowId] !== undefined;
    setDetails(windowId, {
      params: last && !hasDraft ? { fileId: last.id } : { key: newKey() },
    });
  }, [noteKey, notebook, setDetails, windowId]);

  if (!notebook || noteKey === undefined) return null;

  const goTo = async (next: Record<string, string>) => {
    await flushNote({ windowId, key: noteKey });
    dropSavedDrafts();
    // Still there when it could not be saved. The player was told, and the text stays.
    if (useDesktop.getState().drafts[windowId] !== undefined) return;
    setDetails(windowId, { title: "Bloco de notas", params: next });
  };
  const open = (next: Record<string, string>) => {
    goTo(next).catch(reportStorageFailure);
  };
  const deleteNote = async (note: Note) => {
    // A save that is still waiting would bring the note back.
    await settleNotes();
    if (note.id === params?.fileId) {
      const { hasCase, ofCase, others } = notebook;
      const next = (hasCase ? ofCase : others).find(({ id }) => id !== note.id);
      setDetails(windowId, {
        title: "Bloco de notas",
        params: next ? { fileId: next.id } : { key: newKey() },
      });
    }
    if (!(await trashEntry(note.id))) return;
    notify("Anotação apagada", "Ela está na Lixeira, se você mudar de ideia.", {
      onOpen: () => {
        useDesktop.getState().open(applicationIds.explorer, {
          title: TRASH_NAME,
          params: { directoryId: TRASH_ID },
        });
      },
    });
  };
  const remove = (note: Note) => {
    deleteNote(note).catch(reportStorageFailure);
  };
  const openNote = (note: Note) => {
    if (note.id !== params?.fileId) open({ fileId: note.id });
  };

  return (
    <div className="flex h-full">
      <nav
        aria-label="Anotações"
        className="flex w-46 shrink-0 flex-col border-r border-border text-sm"
      >
        <div className="border-b border-border p-2">
          <Button
            className="w-full"
            onClick={() => {
              open({ key: newKey() });
            }}
          >
            Nova anotação
          </Button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-2">
          <NoteList
            title="Deste caso"
            notes={notebook.ofCase}
            currentId={params?.fileId}
            onOpen={openNote}
            onDelete={remove}
          />
          <NoteList
            title={notebook.hasCase ? "Fora do caso" : "Anotações"}
            notes={notebook.others}
            currentId={params?.fileId}
            onOpen={openNote}
            onDelete={remove}
          />
        </div>
      </nav>
      <Editor key={noteKey} windowId={windowId} noteKey={noteKey} hasCase={notebook.hasCase} />
    </div>
  );
}
