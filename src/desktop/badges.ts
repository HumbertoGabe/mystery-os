import { INBOX } from "../case-engine/schemas.ts";
import { cases, communications, interviews, investigation, requests, sheets, tables } from "../case-engine/workspace.ts";
import { applicationIds } from "./application.ts";
import { useLive } from "./use-live.ts";

export type AppBadge = { count: number; description: string; isNews: boolean };

const describe = (count: number, one: string, many: string) =>
  `${String(count)} ${count === 1 ? one : many}`;

export type Badges = Partial<Record<string, AppBadge>>;

async function load(): Promise<Badges> {
  const active = await cases.active();
  if (!active) return {};
  const mail = await communications.mail();
  const chats = await communications.chats();
  const inbox = mail?.mailboxes.find(({ id }) => id === INBOX)?.messages ?? [];
  const letters = inbox.filter(({ isNew }) => isNew).length;
  const talks = (chats?.chats ?? []).filter(({ messages }) => messages.some(({ isNew }) => isNew));
  const { length: items } = await investigation.list(active.id);
  const devices = active.devices.filter(({ isNew }) => isNew).length;
  const { length: questions } = active.newQuestionIds;
  const people = ((await sheets.list(active.id))?.sheets ?? []).filter(({ isNew }) => isNew).length;
  const voices = (await interviews.list(active.id)).filter(({ isNew }) => isNew).length;
  const forms = (await requests.list(active.id)).filter(({ isNew }) => isNew).length;
  const drawers = (await tables.archive(active.id)).filter(({ isNew }) => isNew).length;
  const badges: Record<string, AppBadge> = {
    [applicationIds.archive]: {
      count: drawers,
      isNews: true,
      description: describe(drawers, "registro novo", "registros novos"),
    },
    [applicationIds.requests]: {
      count: forms,
      isNews: true,
      description: describe(forms, "pedido novo", "pedidos novos"),
    },
    [applicationIds.interviews]: {
      count: voices,
      isNews: true,
      description: describe(voices, "pessoa nova para ouvir", "pessoas novas para ouvir"),
    },
    [applicationIds.sheets]: {
      count: people,
      isNews: true,
      description: describe(people, "ficha nova", "fichas novas"),
    },
    [applicationIds.devices]: {
      count: devices,
      isNews: true,
      description: describe(devices, "dispositivo novo", "dispositivos novos"),
    },
    [applicationIds.report]: {
      count: questions,
      isNews: true,
      description: describe(questions, "quesito novo", "quesitos novos"),
    },
    [applicationIds.mail]: {
      count: letters,
      isNews: true,
      description: describe(letters, "e-mail novo", "e-mails novos"),
    },
    [applicationIds.messages]: {
      count: talks.length,
      isNews: true,
      description: describe(talks.length, "conversa com novidade", "conversas com novidades"),
    },
    [applicationIds.evidence]: {
      count: items,
      isNews: false,
      description: describe(items, "evidência", "evidências"),
    },
  };
  return Object.fromEntries(Object.entries(badges).filter(([, { count }]) => count > 0));
}

/** By application. Counts only what the player already received. */
export const useBadges = (): Badges => useLive("badges", load) ?? {};

/** Everything new together, for the start menu, which is always in sight. */
export function totalNews(badges: Badges): AppBadge | undefined {
  const count = Object.values(badges).reduce(
    (sum, badge) => sum + (badge?.isNews ? badge.count : 0),
    0,
  );
  if (count === 0) return undefined;
  return { count, isNews: true, description: describe(count, "novidade", "novidades") };
}
