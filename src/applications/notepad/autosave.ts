import { reportVfsError } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { freeName } from "../../services/vfs/names.ts";
import type { VirtualFile } from "../../services/vfs/types.ts";
import { vfs } from "../../services/vfs/workspace.ts";
import { WORKSTATION } from "../../storage/database.ts";

const DELAY_MS = 600;
const NEW_NOTE_NAME = "Anotação.txt";

type Pending = { text: string; fileId: string | undefined; timer: ReturnType<typeof setTimeout> };

const pending = new Map<string, Pending>();
/** The last save of each window, resolving to the file it used. */
const running = new Map<string, Promise<string | undefined>>();

/** In Documentos. Null when it could not be saved, which the player is told. */
export async function createNote(
  data: Uint8Array,
  name = NEW_NOTE_NAME,
): Promise<VirtualFile | null> {
  const directoryId = WORKSTATION.documentsId;
  const siblings = await vfs.list(directoryId);
  const taken = new Set(siblings.ok ? siblings.value.map(({ name }) => name) : []);
  const created = await vfs.createFile(directoryId, freeName(name, taken), data);
  if (created.ok) return created.value;
  reportVfsError(created.error);
  return null;
}

async function createNoteFor(windowId: string, data: Uint8Array): Promise<string | undefined> {
  const note = await createNote(data);
  if (!note) return undefined;
  useDesktop.getState().setDetails(windowId, { title: note.name, params: { fileId: note.id } });
  return note.id;
}

async function save(windowId: string, { text, fileId }: Pending): Promise<string | undefined> {
  // A note without a file gets one on its first save, so the next save must wait for it.
  const previousId = await running.get(windowId);
  const targetId = fileId ?? previousId;
  const data = new TextEncoder().encode(text);
  if (targetId === undefined) return createNoteFor(windowId, data);
  const written = await vfs.write(targetId, data);
  if (written.ok) return targetId;
  // The file was deleted while it was open here: keep the text in a new one.
  if (written.error.code === "NOT_FOUND") return createNoteFor(windowId, data);
  reportVfsError(written.error);
  return targetId;
}

/** Saves now what is waiting, such as when the window closes. */
export function flushNote(windowId: string): void {
  const waiting = pending.get(windowId);
  if (!waiting) return;
  clearTimeout(waiting.timer);
  pending.delete(windowId);
  const work = save(windowId, waiting).finally(() => {
    if (running.get(windowId) === work) running.delete(windowId);
  });
  running.set(windowId, work);
}

/** Saves everything that is waiting, and resolves when nothing is being written. */
export async function settleNotes(): Promise<void> {
  for (const windowId of [...pending.keys()]) flushNote(windowId);
  await Promise.all(running.values());
}

export function scheduleNote(windowId: string, fileId: string | undefined, text: string): void {
  clearTimeout(pending.get(windowId)?.timer);
  const timer = setTimeout(() => {
    flushNote(windowId);
  }, DELAY_MS);
  pending.set(windowId, { text, fileId, timer });
}
