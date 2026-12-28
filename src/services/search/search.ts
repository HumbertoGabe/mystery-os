import type { Chat, ChatMessage, Communications, Mail, Mailbox } from "../../case-engine/communications.ts";
import type { MysteryDatabase } from "../../storage/database.ts";
import { decodeText } from "../../shared/text.ts";
import { extensionOf, foldText } from "../vfs/names.ts";
import type { VirtualEntry } from "../vfs/types.ts";

const MAX_TEXT_BYTES = 2 * 1024 * 1024;
const MAX_RESULTS = 100;
const BEFORE = 40;
const EXCERPT = 140;

/** Their names say that they are not text. Finding text in them would reveal a disguise. */
const notText = ["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "zip", "cofre", "pdf"];

export type FileMatch = {
  entry: VirtualEntry;
  path: string;
  /** Missing when only the name matches. */
  excerpt?: string;
};
export type MailMatch = { mailbox: Omit<Mailbox, "messages">; mail: Mail; excerpt: string };
export type ChatMatch = { chat: Omit<Chat, "messages">; message: ChatMessage; excerpt: string };
export type SearchResults = {
  files: FileMatch[];
  mails: MailMatch[];
  chats: ChatMatch[];
  /** There was more than what is listed. */
  isPartial: boolean;
};

export interface Search {
  /**
   * Everything the player can already reach, ignoring case and accents: names, texts, e-mails and
   * conversations. Hidden items stay out, since finding them is the player's work.
   */
  find(text: string): Promise<SearchResults>;
}

/** The first line with the text, cut around it. Null when there is none. */
export function excerptOf(text: string, wanted: string): string | null {
  const folded = foldText(wanted);
  if (folded === "" || !foldText(text).includes(folded)) return null;
  const line = text.split(/\r?\n/).find((one) => foldText(one).includes(folded));
  // The text may span two lines only if the player typed a line break, which a field does not take.
  if (line === undefined) return null;
  const composed = line.normalize("NFC").trim();
  const start = Math.max(0, foldText(composed).indexOf(folded) - BEFORE);
  const end = start + EXCERPT;
  return `${start > 0 ? "…" : ""}${composed.slice(start, end)}${end < composed.length ? "…" : ""}`;
}

const firstMatch = (parts: string[], wanted: string) =>
  parts.map((part) => excerptOf(part, wanted)).find((excerpt) => excerpt !== null) ?? null;

export function createSearch(db: MysteryDatabase, communications: Communications): Search {
  /** Every visible item of the mounted volumes, with its path. */
  async function visibleItems(): Promise<{ entry: VirtualEntry; path: string }[]> {
    const volumes = await db.volumes.filter(({ isMounted }) => isMounted).toArray();
    const items: { entry: VirtualEntry; path: string }[] = [];
    let level = volumes.map(({ rootId, name }) => ({ id: rootId, path: `/${name}` }));
    while (level.length > 0) {
      const pathById = new Map(level.map(({ id, path }) => [id, path]));
      const children = await db.entries.where("parentId").anyOf([...pathById.keys()]).toArray();
      const found = children
        .filter(({ isHidden }) => !isHidden)
        .map((entry) => ({ entry, path: `${pathById.get(entry.parentId ?? "") ?? ""}/${entry.name}` }));
      items.push(...found);
      level = found
        .filter(({ entry }) => entry.kind === "directory")
        .map(({ entry, path }) => ({ id: entry.id, path }));
    }
    return items;
  }

  async function findFiles(wanted: string): Promise<FileMatch[]> {
    const items = await visibleItems();
    const readable = items.flatMap(({ entry }) =>
      entry.kind === "file" &&
      entry.size <= MAX_TEXT_BYTES &&
      !notText.includes(extensionOf(entry.name))
        ? [entry]
        : [],
    );
    const blobs = await db.blobs.bulkGet(readable.map(({ blobId }) => blobId));
    const excerpts = new Map<string, string>();
    readable.forEach(({ id }, index) => {
      const bytes = blobs[index]?.bytes;
      if (!bytes || bytes.includes(0)) return;
      const excerpt = excerptOf(decodeText(bytes), wanted);
      if (excerpt !== null) excerpts.set(id, excerpt);
    });
    const folded = foldText(wanted);
    return items.flatMap(({ entry, path }) => {
      const excerpt = excerpts.get(entry.id);
      if (excerpt !== undefined) return [{ entry, path, excerpt }];
      return foldText(entry.name).includes(folded) ? [{ entry, path }] : [];
    });
  }

  return {
    find: (text) =>
      db.transaction("r", db.tables, async () => {
        const wanted = text.trim();
        if (wanted === "") return { files: [], mails: [], chats: [], isPartial: false };
        const files = await findFiles(wanted);
        const { mailboxes } = (await communications.mail()) ?? { mailboxes: [] };
        const { chats: conversations } = (await communications.chats()) ?? { chats: [] };
        const mails = mailboxes.flatMap(({ messages, ...mailbox }) =>
          messages.flatMap((mail): MailMatch[] => {
            const { subject, body, from, to, cc } = mail;
            const excerpt = firstMatch([body, subject, from, ...to, ...cc], wanted);
            return excerpt === null ? [] : [{ mailbox, mail, excerpt }];
          }),
        );
        const chats = conversations.flatMap(({ messages, ...chat }) =>
          messages.flatMap((message): ChatMatch[] => {
            const excerpt = firstMatch([message.text, message.sender], wanted);
            return excerpt === null ? [] : [{ chat, message, excerpt }];
          }),
        );
        return {
          files: files.slice(0, MAX_RESULTS),
          mails: mails.slice(0, MAX_RESULTS),
          chats: chats.slice(0, MAX_RESULTS),
          isPartial: [files, mails, chats].some(({ length }) => length > MAX_RESULTS),
        };
      }),
  };
}
