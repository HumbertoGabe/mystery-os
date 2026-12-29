import type { CaseDevice } from "../../case-engine/cases.ts";
import type { Chat, Mailbox } from "../../case-engine/communications.ts";
import type { TraceTable } from "../../case-engine/tables.ts";
import { cases, communications, tables } from "../../case-engine/workspace.ts";
import type { VirtualEntry, VirtualFile } from "../../services/vfs/types.ts";
import { vfs } from "../../services/vfs/workspace.ts";

export type OwnedDevice = CaseDevice & {
  caseId: string;
  mailbox: Mailbox | undefined;
  chats: Chat[];
  traces: TraceTable[];
};

/** Every device that the player received in the open case. Null without one. */
export async function loadDevices(): Promise<OwnedDevice[] | null> {
  const active = await cases.active();
  if (!active) return null;
  const mail = await communications.mail();
  const talks = await communications.chats();
  const traces = await tables.traces(active.id);
  return active.devices.map((device) => ({
    ...device,
    caseId: active.id,
    mailbox: mail?.mailboxes.find(({ id }) => id === device.id),
    chats: (talks?.chats ?? []).filter(({ deviceId }) => deviceId === device.id),
    traces: traces.filter(({ deviceId }) => deviceId === device.id),
  }));
}

async function visibleChildren(directoryId: string): Promise<VirtualEntry[]> {
  const listed = await vfs.list(directoryId);
  return listed.ok ? listed.value.filter(({ isHidden }) => !isHidden) : [];
}

const byName = (a: VirtualEntry, b: VirtualEntry) => a.name.localeCompare(b.name, "pt-BR");

/** What is at the top of the device. Hidden items stay out, as in the file explorer. */
export async function loadTop(rootIds: string[]): Promise<VirtualEntry[]> {
  return (await Promise.all(rootIds.map(visibleChildren))).flat().sort(byName);
}

/** Every visible file, whatever its folder. */
export async function loadFiles(rootIds: string[]): Promise<VirtualFile[]> {
  const files: VirtualFile[] = [];
  let level = rootIds;
  while (level.length > 0) {
    const entries = (await Promise.all(level.map(visibleChildren))).flat();
    files.push(...entries.filter((one) => one.kind === "file"));
    level = entries.filter(({ kind }) => kind === "directory").map(({ id }) => id);
  }
  return files.sort(byName);
}
