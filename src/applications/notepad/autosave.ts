import { cases } from "../../case-engine/workspace.ts";
import { reportVfsError } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { freeName } from "../../services/vfs/names.ts";
import type { VirtualFile } from "../../services/vfs/types.ts";
import { vfs } from "../../services/vfs/workspace.ts";
import { WORKSTATION } from "../../storage/database.ts";

const DELAY_MS = 600;
const NEW_NOTE_NAME = "Anotação.txt";

/** What a window is editing. `key` stays the same when a new note gets its file. */
export type Editing = { windowId: string; key: string; fileId: string | undefined };
type Pending = Editing & { text: string; timer: ReturnType<typeof setTimeout> };

/** All by note, not by window: one window may go from one note to another. */
const pending = new Map<string, Pending>();
/** The last save of each note, resolving to the file it used. */
const running = new Map<string, Promise<string | undefined>>();
/** The text that the file of each note holds, as far as this window saved it. */
const saved = new Map<string, string>();

const keyOf = ({ windowId, key }: Pick<Editing, "windowId" | "key">) => `${windowId}/${key}`;

/** In the folder of the open case, or in Documentos when there is none. */
async function noteFolder(): Promise<string> {
  const active = await cases.active();
  const folder = active && (await vfs.get(active.folderId));
  return folder?.ok ? folder.value.id : WORKSTATION.documentsId;
}

export const placeOf = ({ parentId }: VirtualFile): string =>
  parentId === WORKSTATION.documentsId ? "em Documentos" : "na pasta do caso";

/** Null when it could not be saved, which the player is told. */
export async function createNote(
  data: Uint8Array,
  name = NEW_NOTE_NAME,
): Promise<VirtualFile | null> {
  const directoryId = await noteFolder();
  const siblings = await vfs.list(directoryId);
  const taken = new Set(siblings.ok ? siblings.value.map(({ name }) => name) : []);
  const created = await vfs.createFile(directoryId, freeName(name, taken), data);
  if (created.ok) return created.value;
  reportVfsError(created.error);
  return null;
}

async function createNoteFor(note: Editing, data: Uint8Array): Promise<string | undefined> {
  const { windowId, key } = note;
  const file = await createNote(data);
  if (!file) return undefined;
  const { windows, setDetails } = useDesktop.getState();
  const params = windows[windowId]?.params;
  // The window may have gone to another note in the meantime.
  if ((params?.key ?? params?.fileId) === key) {
    setDetails(windowId, { title: file.name, params: { key, fileId: file.id } });
  }
  return file.id;
}

async function save(note: Pending): Promise<string | undefined> {
  const id = keyOf(note);
  // A note without a file gets one on its first save, so the next save must wait for it.
  const previousId = await running.get(id);
  const targetId = note.fileId ?? previousId;
  const data = new TextEncoder().encode(note.text);
  if (targetId !== undefined) {
    const written = await vfs.write(targetId, data);
    if (written.ok) {
      saved.set(id, note.text);
      return targetId;
    }
    if (written.error.code !== "NOT_FOUND") {
      reportVfsError(written.error);
      return targetId;
    }
    // The file was deleted while it was open here: keep the text in a new one.
  }
  const createdId = await createNoteFor(note, data);
  if (createdId !== undefined) saved.set(id, note.text);
  return createdId;
}

/** Saves now what is waiting, such as when the window closes. */
export async function flushNote(note: Pick<Editing, "windowId" | "key">): Promise<void> {
  const id = keyOf(note);
  const waiting = pending.get(id);
  if (waiting) {
    clearTimeout(waiting.timer);
    pending.delete(id);
    const work = save(waiting).finally(() => {
      if (running.get(id) === work) running.delete(id);
    });
    running.set(id, work);
  }
  await running.get(id);
}

/** Saves everything that is waiting, and resolves when nothing is being written. */
export async function settleNotes(): Promise<void> {
  const waiting = [...pending.values()].map((note) => flushNote(note));
  await Promise.all([...waiting, ...running.values()]);
  dropSavedDrafts();
}

/** A draft is only needed until its file holds the same text. */
export function dropSavedDrafts(): void {
  const { windows, drafts, clearDraft } = useDesktop.getState();
  for (const [windowId, draft] of Object.entries(drafts)) {
    const params = windows[windowId]?.params;
    const key = params?.key ?? params?.fileId;
    if (key !== undefined && saved.get(keyOf({ windowId, key })) === draft) clearDraft(windowId);
  }
}

export function scheduleNote(note: Editing, text: string): void {
  const id = keyOf(note);
  clearTimeout(pending.get(id)?.timer);
  const timer = setTimeout(() => {
    void flushNote(note);
  }, DELAY_MS);
  pending.set(id, { ...note, text, timer });
}
