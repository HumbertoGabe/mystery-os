import { Dexie } from "dexie";
import type { ChatMessage, Communications, Mail } from "../../case-engine/communications.ts";
import { splitStoredId } from "../../case-engine/ids.ts";
import { INBOX } from "../../case-engine/schemas.ts";
import type { MysteryDatabase } from "../../storage/database.ts";
import { decodeText } from "../../shared/text.ts";
import { readPdfText } from "../forensics/pdf.ts";
import { extensionOf, foldText } from "../vfs/names.ts";
import type { VirtualEntry, VirtualFile } from "../vfs/types.ts";

const MAX_TEXT_BYTES = 2 * 1024 * 1024;
const MAX_RESULTS = 100;
const BEFORE = 40;
const EXCERPT = 140;

/** Their names say that they are not text. Finding text in them would reveal a disguise. */
const notText = ["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "zip", "cofre"];

export type SearchKind = "file" | "note" | "mail" | "message";
export type SearchFilters = {
  kind?: SearchKind;
  /** A device, `INBOX` or `DESK`. */
  placeId?: string;
  person?: string;
  /** Days such as 2026-03-01, in the time of the place, both included. */
  from?: string;
  to?: string;
};
export type SearchOrder = "newest" | "oldest" | "name";
/** What is on the player's own computer. */
export const DESK = "desk";

type Found = {
  name: string;
  /** The same date that the player sees in the application of the item. */
  time: string;
  timeZone?: string;
  placeId: string;
  placeName: string;
  /** Missing when only the name matches. */
  excerpt?: string;
};
export type FileMatch = Found & { kind: "file" | "note"; entry: VirtualEntry; path: string };
export type MailMatch = Found & { kind: "mail"; mail: Mail };
export type ChatMatch = Found & { kind: "message"; chatId: string; message: ChatMessage };
export type Match = FileMatch | MailMatch | ChatMatch;
export type SearchResults = {
  matches: Match[];
  /** Before the limit. */
  total: number;
};
/** Everything offered is something that the player already reached. */
export type SearchChoices = { places: { id: string; name: string }[]; people: string[] };

export interface Search {
  /**
   * Everything the player can already reach, ignoring case and accents: names, texts, notes,
   * e-mails and conversations. Hidden items stay out, since finding them is the player's work.
   */
  find(text: string, filters?: SearchFilters, order?: SearchOrder): Promise<SearchResults>;
  choices(): Promise<SearchChoices>;
  /** Every file the player can see, with its whole path, in the order of the paths. */
  files(): Promise<{ file: VirtualFile; path: string }[]>;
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

type Place = { id: string; name: string; timeZone?: string };
type Item = { entry: VirtualEntry; path: string; place: Place };

/**
 * Starts something that is not of the database, for `Dexie.waitFor`. Dexie follows every await of
 * what starts inside a transaction, and those of a library make it lose the transaction.
 */
function apart<T>(work: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      work().then(resolve, reject);
    });
  });
}

const everyone = ({ from, to, cc }: Mail) => [from, ...to, ...cc];

/**
 * "Ana Reis <ana@x.example>" is Ana Reis, and so is "ana@x.example" on its own if some message
 * that the player can read joins the two.
 */
function createNames(messages: Mail[]): (written: string) => string {
  const parse = (written: string) => /^(.*?)\s*<([^>]*)>$/.exec(written.trim());
  const nameOf = new Map<string, string>();
  for (const written of messages.flatMap(everyone)) {
    const [, name = "", address = ""] = parse(written) ?? [];
    if (name !== "" && !nameOf.has(address)) nameOf.set(address, name);
  }
  return (written) => {
    const [, name = "", address = written.trim()] = parse(written) ?? [];
    return name || (nameOf.get(address) ?? address);
  };
}

function dayOf({ time, timeZone }: Found): string {
  // This locale writes the year first.
  return new Date(time).toLocaleDateString("sv-SE", timeZone === undefined ? {} : { timeZone });
}

const orders: Record<SearchOrder, (one: Match, other: Match) => number> = {
  newest: (one, other) => other.time.localeCompare(one.time),
  oldest: (one, other) => one.time.localeCompare(other.time),
  name: (one, other) => one.name.localeCompare(other.name, "pt-BR", { numeric: true }),
};

export function createSearch(db: MysteryDatabase, communications: Communications): Search {
  /** The text of each PDF, by the ID of its content, which never changes. */
  const pdfTexts = new Map<string, string>();

  /** Every visible item of the mounted volumes, with its path. */
  async function visibleItems(): Promise<Item[]> {
    const volumes = await db.volumes.filter(({ isMounted }) => isMounted).toArray();
    const items: Item[] = [];
    const places = new Map<string, Place>();
    for (const { id, name, caseId, timeZone } of volumes) {
      const devices = caseId === undefined ? [] : ((await db.cases.get(caseId))?.content.devices ?? []);
      const itemId = splitStoredId(id)?.itemId ?? "";
      const device = devices.find(({ volumeIds }) => volumeIds.includes(itemId));
      places.set(id, {
        id: device?.id ?? DESK,
        name: device?.name ?? name,
        ...(timeZone !== undefined && { timeZone }),
      });
    }
    let level = volumes.map(({ rootId, name }) => ({ id: rootId, path: `/${name}` }));
    while (level.length > 0) {
      const pathById = new Map(level.map(({ id, path }) => [id, path]));
      const children = await db.entries.where("parentId").anyOf([...pathById.keys()]).toArray();
      const found = children
        .filter(({ isHidden }) => !isHidden)
        .map((entry) => ({
          entry,
          path: `${pathById.get(entry.parentId ?? "") ?? ""}/${entry.name}`,
          place: places.get(entry.volumeId) ?? { id: DESK, name: "" },
        }));
      items.push(...found);
      level = found
        .filter(({ entry }) => entry.kind === "directory")
        .map(({ entry, path }) => ({ id: entry.id, path }));
    }
    return items;
  }

  /** The text of the files that have one, by ID. */
  async function textsOf(items: Item[]): Promise<Map<string, string>> {
    const texts = new Map<string, string>();
    const readable = items.flatMap(({ entry }) =>
      entry.kind === "file" &&
      entry.size <= MAX_TEXT_BYTES &&
      ![...notText, "pdf"].includes(extensionOf(entry.name))
        ? [entry]
        : [],
    );
    const blobs = await db.blobs.bulkGet(readable.map(({ blobId }) => blobId));
    for (const { entry } of items) {
      if (entry.kind !== "file" || extensionOf(entry.name) !== "pdf") continue;
      let text = pdfTexts.get(entry.blobId);
      if (text === undefined) {
        const bytes = (await db.blobs.get(entry.blobId))?.bytes;
        // Another kind of file with this name stays without a text, so the search does not reveal it.
        text = bytes && ((await Dexie.waitFor(apart(() => readPdfText(bytes)))) ?? "");
        if (text === undefined) continue;
        pdfTexts.set(entry.blobId, text);
      }
      texts.set(entry.id, text);
    }
    readable.forEach(({ id }, index) => {
      const bytes = blobs[index]?.bytes;
      if (bytes && !bytes.includes(0)) texts.set(id, decodeText(bytes));
    });
    return texts;
  }

  async function findFiles(wanted: string, person: string | undefined): Promise<FileMatch[]> {
    const items = await visibleItems();
    const texts = await textsOf(items);
    const mentions = (text: string, part: string) => foldText(text).includes(foldText(part));
    return items.flatMap(({ entry, path, place }) => {
      const text = texts.get(entry.id) ?? "";
      if (person !== undefined && !mentions(`${entry.name}\n${text}`, person)) return [];
      const excerpt = excerptOf(text, wanted);
      if (excerpt === null && !mentions(entry.name, wanted)) return [];
      const isNote =
        place.id === DESK &&
        entry.kind === "file" &&
        !entry.origin &&
        ["txt", "md"].includes(extensionOf(entry.name));
      const { timeZone } = place;
      return {
        kind: isNote ? ("note" as const) : ("file" as const),
        entry,
        path,
        name: entry.name,
        time: entry.modifiedAt,
        placeId: place.id,
        placeName: place.name,
        ...(timeZone !== undefined && { timeZone }),
        ...(excerpt !== null && { excerpt }),
      };
    });
  }

  async function findMails(wanted: string, person: string | undefined): Promise<MailMatch[]> {
    const { mailboxes } = (await communications.mail()) ?? { mailboxes: [] };
    const personOf = createNames(mailboxes.flatMap(({ messages }) => messages));
    return mailboxes.flatMap(({ id, name, timeZone, messages }) =>
      messages.flatMap((mail): MailMatch[] => {
        const { subject, body, from, to, cc, sentAt } = mail;
        if (person !== undefined && !everyone(mail).map(personOf).includes(person)) return [];
        const excerpt = firstMatch([body, subject, from, ...to, ...cc], wanted);
        if (excerpt === null) return [];
        return [
          {
            kind: "mail",
            mail,
            name: subject || "(sem assunto)",
            time: sentAt,
            timeZone,
            placeId: id,
            placeName: name,
            excerpt,
          },
        ];
      }),
    );
  }

  async function findMessages(wanted: string, person: string | undefined): Promise<ChatMatch[]> {
    const { chats } = (await communications.chats()) ?? { chats: [] };
    return chats.flatMap(({ id, title, participants, deviceId, deviceName, timeZone, messages }) =>
      messages.flatMap((message): ChatMatch[] => {
        if (person !== undefined && !participants.includes(person)) return [];
        const excerpt = firstMatch([message.text, message.sender], wanted);
        if (excerpt === null) return [];
        return [
          {
            kind: "message",
            chatId: id,
            message,
            name: `${message.sender}, em ${title}`,
            time: message.sentAt,
            timeZone,
            placeId: deviceId,
            placeName: deviceName,
            excerpt,
          },
        ];
      }),
    );
  }

  return {
    files: () =>
      db.transaction("r", db.tables, async () =>
        (await visibleItems())
          .flatMap(({ entry, path }) => (entry.kind === "file" ? [{ file: entry, path }] : []))
          .sort((a, b) => a.path.localeCompare(b.path, "pt-BR", { numeric: true })),
      ),

    find: (text, { kind, placeId, person, from = "", to } = {}, order = "newest") =>
      db.transaction("r", db.tables, async () => {
        const wanted = text.trim();
        if (wanted === "") return { matches: [], total: 0 };
        const matches = [
          ...(await findFiles(wanted, person)),
          ...(await findMails(wanted, person)),
          ...(await findMessages(wanted, person)),
        ].filter((match: Match) => {
          if (kind !== undefined && match.kind !== kind) return false;
          if (placeId !== undefined && match.placeId !== placeId) return false;
          if (from === "" && to === undefined) return true;
          const day = dayOf(match);
          return day >= from && (to === undefined || day <= to);
        });
        matches.sort(orders[order]);
        return { matches: matches.slice(0, MAX_RESULTS), total: matches.length };
      }),

    choices: () =>
      db.transaction("r", db.tables, async () => {
        const { mailboxes } = (await communications.mail()) ?? { mailboxes: [] };
        const { chats } = (await communications.chats()) ?? { chats: [] };
        const activeId = (await db.settings.get("activeCaseId"))?.value;
        const stored = activeId === undefined ? undefined : await db.cases.get(activeId);
        const revealed = stored && (await db.progress.get(stored.id))?.revealedDeviceIds;
        const messages = mailboxes.flatMap((mailbox) => mailbox.messages);
        const people = new Set([
          ...(stored?.content.people ?? []).map(({ name }) => name),
          ...chats.flatMap(({ participants }) => participants),
          ...messages.flatMap(everyone).map(createNames(messages)),
        ]);
        return {
          places: [
            ...(stored?.content.devices ?? []).filter(({ id }) => revealed?.includes(id)),
            ...mailboxes.filter(({ id }) => id === INBOX),
            { id: DESK, name: "Seu computador" },
          ].map(({ id, name }) => ({ id, name })),
          people: [...people].sort((a, b) => a.localeCompare(b, "pt-BR")),
        };
      }),
  };
}
