import { INBOX, type CasePackage } from "../../src/case-engine/schemas.ts";
import type { LockStory } from "../case-builder/source.ts";

// What makes a case believable, as far as a program can tell. It never returns text of the case.

type Content = CasePackage["content"];
/** A line that something says, for looking for dates and passwords. */
export type ItemText = { id: string; text: string };

/** Everything that somebody of the case left on a device. */
export function belongings(content: Content): string[] {
  const { entries, mail, conversations, tables = [], deleted = [] } = content;
  return [
    ...entries.filter(({ kind }) => kind === "file"),
    ...mail.filter(({ deviceId }) => deviceId !== INBOX),
    ...conversations.flatMap(({ messages }) => messages),
    ...tables.filter(({ deviceId }) => deviceId !== undefined).flatMap(({ rows }) => rows),
    ...deleted,
  ].map(({ id }) => id);
}

const weekdays = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
const WRITTEN_DATE =
  /\b(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:-feira)?,? (?:dia )?(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g;

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** True when a weekday is written beside a date that fell on another one. */
export function hasWrongWeekday(text: string): boolean {
  return [...plain(text).matchAll(WRITTEN_DATE)].some(([, weekday, day, month, year]) => {
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    return weekdays[date.getUTCDay()] !== weekday;
  });
}

const isNumber = (who: string) => /^[\d\s()+-]+$/.test(who);
const digits = (phone: string) => phone.replace(/\D/g, "");

/**
 * What does not fit together. A clue may contradict the rest on purpose, so items in `clues` are left
 * out of what looks at a single item.
 */
export function inconsistencies(content: Content, texts: ItemText[], clues: Set<string>): string[] {
  const { briefing, devices, entries, mail, conversations, tables = [], deleted = [] } = content;
  const problems: string[] = [];
  const isLate = (time: string | undefined) => time !== undefined && time > briefing.startsAt;
  const checkTime = (id: string, times: (string | undefined)[]) => {
    if (!clues.has(id) && times.some(isLate)) problems.push(`${id} is from after the case starts`);
  };

  for (const { id, createdAt, modifiedAt, accessedAt } of entries) {
    checkTime(id, [createdAt, modifiedAt, accessedAt]);
  }
  for (const { id, deviceId, sentAt } of mail) if (deviceId !== INBOX) checkTime(id, [sentAt]);
  for (const { id, deletedAt } of deleted) checkTime(id, [deletedAt]);
  for (const { deviceId, columns, rows } of tables) {
    if (deviceId === undefined) continue;
    for (const { id, cells } of rows) {
      checkTime(
        id,
        cells.filter((cell, index) => columns[index]?.type === "time" && cell !== ""),
      );
    }
  }
  for (const { id, messages } of conversations) {
    for (const message of messages) checkTime(message.id, [message.sentAt]);
    const isOutOfOrder = messages.some(
      ({ sentAt }, index) => index > 0 && sentAt < (messages[index - 1]?.sentAt ?? ""),
    );
    if (isOutOfOrder) problems.push(`${id} has messages out of order`);
  }

  // A pen drive has no screen to dress.
  const withScreen = devices.filter(({ kind }) => kind !== "usb");
  const withProfile = withScreen.filter(({ profile }) => profile);
  if (withProfile.length > 0 && withProfile.length < withScreen.length) {
    problems.push("only some devices have a profile, so they stand out");
  }
  for (const { id, profile } of devices) {
    if (profile?.apps.some(({ lastUsedAt }) => isLate(lastUsedAt))) {
      problems.push(`${id} has an application used after the case starts`);
    }
    const own = conversations.filter(({ deviceId }) => deviceId === id);
    const owners = new Set(own.map(({ participants }) => participants[0]));
    if (profile && own.length > 0) owners.add(profile.owner);
    if (owners.size > 1) problems.push(`${id} has more than one owner in its conversations`);

    const rowsOf = (app: string) =>
      tables
        .filter((table) => table.deviceId === id && table.app === app)
        .flatMap(({ rows }) => rows);
    const contacts = rowsOf("contacts").map(({ cells }) => cells);
    if (contacts.length === 0) continue;
    const names = new Set(contacts.map(([name]) => name));
    const phones = new Set(contacts.map(([, phone = ""]) => digits(phone)));
    for (const { id: rowId, cells } of rowsOf("calls")) {
      const who = cells[1] ?? "";
      if (isNumber(who) ? phones.has(digits(who)) : !names.has(who)) {
        problems.push(`${rowId} does not show the caller as the contacts of the phone would`);
      }
    }
  }

  for (const { id, text } of texts) {
    if (!clues.has(id) && hasWrongWeekday(text))
      problems.push(`${id} has a date on another weekday`);
  }
  return problems;
}

const SAYS_PASSWORD = /\b(senhas?|password|codigo de acesso|pin)\b/;

/** A line that gives the password away instead of letting the player deduce it. */
export function givesPassword(text: string, password: string): boolean {
  const wanted = plain(password);
  return plain(text)
    .split(/\r?\n/)
    .some((line) => line.includes(wanted) && SAYS_PASSWORD.test(line));
}

type StoryContext = {
  people: Set<string>;
  /** Facts with a source inside this protected file. */
  factsInside: Set<string>;
  factIds: Set<string>;
};

/** Why the lock exists and what it gives, which only the author can say. */
export function storyProblems(story: LockStory | undefined, context: StoryContext): string[] {
  if (!story) return ["has no story"];
  const { people, factsInside, factIds } = context;
  const { owner, reason, reveals, then } = story;
  const problems: string[] = [];
  if (!people.has(owner)) problems.push("belongs to nobody of the case");
  if (reason.trim() === "") problems.push("has no reason to exist");
  if (!factsInside.has(reveals)) problems.push("reveals a fact that is not inside it");
  if ("asks" in then) {
    if (!then.asks.trim().endsWith("?")) problems.push("raises no question");
  } else if (!factIds.has(then.rethinks) || factsInside.has(then.rethinks)) {
    problems.push("changes no fact from outside it");
  }
  return problems;
}
