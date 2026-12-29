import { create } from "zustand";
import { caseFolderId } from "../../case-engine/cases.ts";
import { investigation } from "../../case-engine/workspace.ts";
import { applicationIds } from "../../desktop/application.ts";
import { notify } from "../../desktop/notifications.tsx";
import { reportVfsError } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { freeName } from "../../services/vfs/names.ts";
import type { VfsResult, VirtualEntry } from "../../services/vfs/types.ts";
import { vfs } from "../../services/vfs/workspace.ts";
import { reportInvestigationError } from "../investigation-actions.ts";
import { WORKSTATION } from "../../storage/database.ts";

type Clipboard = { mode: "copy" | "cut"; entryId: string };

/** Shared by all Explorer windows. */
export const useClipboard = create<{ content: Clipboard | null }>()(() => ({ content: null }));

export function putOnClipboard(mode: Clipboard["mode"], entryId: string): void {
  useClipboard.setState({ content: { mode, entryId } });
}

async function settle<T>(result: VfsResult<T>): Promise<T | null> {
  const settled = await result;
  if (settled.ok) return settled.value;
  reportVfsError(settled.error);
  return null;
}

async function freeNameIn(directoryId: string, name: string): Promise<string> {
  const entries = await vfs.list(directoryId);
  return freeName(name, new Set(entries.ok ? entries.value.map((entry) => entry.name) : []));
}

async function copyInto(entryId: string, directoryId: string): Promise<VirtualEntry | null> {
  const source = await settle(vfs.get(entryId));
  if (!source) return null;
  const name = await freeNameIn(directoryId, source.name);
  const copied = await investigation.copy(entryId, directoryId, name);
  if (copied.ok) return copied.value;
  reportInvestigationError(copied.error);
  return null;
}

/** Returns the pasted item, so it can be selected. */
export async function paste(directoryId: string): Promise<VirtualEntry | null> {
  const { content } = useClipboard.getState();
  if (!content) return null;
  if (content.mode === "copy") return copyInto(content.entryId, directoryId);
  const moved = await settle(vfs.move(content.entryId, directoryId));
  if (moved) useClipboard.setState({ content: null });
  return moved;
}

/** Into the folder of the case the item belongs to, or Documentos. */
export async function copyToWorkstation(entryId: string, caseId?: string): Promise<void> {
  const target = caseId === undefined ? WORKSTATION.documentsId : caseFolderId(caseId);
  const copied = await copyInto(entryId, target);
  if (copied) {
    const place = caseId === undefined ? "em Documentos" : "na pasta do caso";
    notify("Cópia criada", `${copied.name} está ${place}.`, {
      onOpen: () => {
        useDesktop.getState().open(applicationIds.explorer, { params: { directoryId: target } });
      },
    });
  }
}

export async function createFolder(directoryId: string): Promise<VirtualEntry | null> {
  return settle(vfs.createDirectory(directoryId, await freeNameIn(directoryId, "Nova pasta")));
}

export async function renameEntry(entry: VirtualEntry, name: string): Promise<boolean> {
  if (name === entry.name) return true;
  return (await settle(vfs.rename(entry.id, name))) !== null;
}

export async function restoreEntry(entryId: string): Promise<void> {
  await settle(vfs.restore(entryId));
}

export async function deleteForever(entryIds: string[]): Promise<void> {
  for (const id of entryIds) await settle(vfs.deletePermanently(id));
}
