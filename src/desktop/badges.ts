import { INBOX } from "../case-engine/schemas.ts";
import { cases, communications, investigation } from "../case-engine/workspace.ts";
import { useLive } from "./use-live.ts";

export type AppBadge = { count: number; description: string; isNews: boolean };

const describe = (count: number, one: string, many: string) =>
  `${String(count)} ${count === 1 ? one : many}`;

async function load(): Promise<Partial<Record<string, AppBadge>>> {
  const active = await cases.active();
  if (!active) return {};
  const mail = await communications.mail();
  const chats = await communications.chats();
  const inbox = mail?.mailboxes.find(({ id }) => id === INBOX)?.messages ?? [];
  const letters = inbox.filter(({ isNew }) => isNew).length;
  const talks = (chats?.chats ?? []).filter(({ messages }) => messages.some(({ isNew }) => isNew));
  const { length: items } = await investigation.list(active.id);
  const badges: Record<string, AppBadge> = {
    mail: {
      count: letters,
      isNews: true,
      description: describe(letters, "e-mail novo", "e-mails novos"),
    },
    messages: {
      count: talks.length,
      isNews: true,
      description: describe(talks.length, "conversa com novidade", "conversas com novidades"),
    },
    evidence: {
      count: items,
      isNews: false,
      description: describe(items, "evidência", "evidências"),
    },
  };
  return Object.fromEntries(Object.entries(badges).filter(([, { count }]) => count > 0));
}

/** By application. Counts only what the player already received. */
export const useBadges = () => useLive("badges", load) ?? {};
