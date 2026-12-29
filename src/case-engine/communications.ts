import type { VirtualFile } from "../services/vfs/types.ts";
import type { CaseProgress, MysteryDatabase, StoredCase } from "../storage/database.ts";
import { storedId } from "./ids.ts";
import { INBOX, type Conversation, type Device, type MailMessage } from "./schemas.ts";

type WithFiles<T> = Omit<T, "attachmentIds"> & { attachments: VirtualFile[] };

export type Mail = WithFiles<MailMessage> & {
  /** Not opened by the player yet. `isRead` is what the owner of the mailbox had read. */
  isNew: boolean;
};
export type Mailbox = {
  /** A device ID, or `INBOX` for the investigator's own mailbox. */
  id: string;
  name: string;
  /** Missing in the investigator's own mailbox. */
  deviceKind?: Device["kind"];
  timeZone: string;
  messages: Mail[];
};
export type ChatMessage = WithFiles<Conversation["messages"][number]> & {
  /** Not opened by the player yet. */
  isNew: boolean;
};
export type Chat = Omit<Conversation, "messages"> & {
  deviceName: string;
  deviceKind: Device["kind"];
  timeZone: string;
  messages: ChatMessage[];
};
export type Mailboxes = { caseId: string; mailboxes: Mailbox[] };
export type Chats = { caseId: string; chats: Chat[] };

/** Mail and conversations of the open case, on the devices that the player received. */
export interface Communications {
  /** Null without an open case. The investigator's own mailbox comes first. */
  mail(): Promise<Mailboxes | null>;
  chats(): Promise<Chats | null>;
}

export function createCommunications(db: MysteryDatabase): Communications {
  const read = <T>(
    work: (stored: StoredCase, progress: CaseProgress) => Promise<T>,
  ): Promise<T | null> =>
    db.transaction("r", db.tables, async () => {
      const activeId = (await db.settings.get("activeCaseId"))?.value;
      const stored = activeId === undefined ? undefined : await db.cases.get(activeId);
      const progress = stored && (await db.progress.get(stored.id));
      return stored && progress ? work(stored, progress) : null;
    });

  async function attachments(caseId: string, itemIds: string[]): Promise<VirtualFile[]> {
    const files: VirtualFile[] = [];
    for (const id of itemIds) {
      const entry = await db.entries.get(storedId(caseId, id));
      const volume = entry && (await db.volumes.get(entry.volumeId));
      if (entry?.kind === "file" && volume?.isMounted) files.push(entry);
    }
    return files;
  }

  return {
    mail: () =>
      read(async ({ id: caseId, content }, { revealedDeviceIds, inboxIds, openedIds }) => {
        const withFiles = async (messages: MailMessage[]): Promise<Mail[]> => {
          const list: Mail[] = [];
          for (const { attachmentIds, ...message } of messages) {
            list.push({
              ...message,
              attachments: await attachments(caseId, attachmentIds),
              isNew: !openedIds.includes(message.id),
            });
          }
          return list;
        };
        const delivered = inboxIds.flatMap((id) => content.mail.find((one) => one.id === id) ?? []);
        const mailboxes: Mailbox[] = [
          {
            id: INBOX,
            name: "Minha caixa de entrada",
            timeZone: content.briefing.timeZone,
            messages: await withFiles(delivered),
          },
        ];
        for (const { id, name, kind, timeZone } of content.devices) {
          const messages = content.mail.filter(({ deviceId }) => deviceId === id);
          if (messages.length === 0 || !revealedDeviceIds.includes(id)) continue;
          mailboxes.push({
            id,
            name,
            deviceKind: kind,
            timeZone,
            messages: await withFiles(messages),
          });
        }
        return { caseId, mailboxes };
      }),

    chats: () =>
      read(async ({ id: caseId, content }, { revealedDeviceIds, openedIds }) => {
        const chats: Chat[] = [];
        for (const { messages, ...conversation } of content.conversations) {
          const device = content.devices.find(({ id }) => id === conversation.deviceId);
          if (!device || !revealedDeviceIds.includes(device.id)) continue;
          const list: ChatMessage[] = [];
          for (const { attachmentIds, ...message } of messages) {
            list.push({
              ...message,
              attachments: await attachments(caseId, attachmentIds),
              isNew: !openedIds.includes(message.id),
            });
          }
          const { name: deviceName, kind: deviceKind, timeZone } = device;
          chats.push({ ...conversation, deviceName, deviceKind, timeZone, messages: list });
        }
        return { caseId, chats };
      }),
  };
}
