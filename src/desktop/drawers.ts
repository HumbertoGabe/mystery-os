import { applicationIds } from "./application.ts";

/** What every case needs, in the order in which it is usually needed. */
const CORE: readonly string[] = [
  applicationIds.cases,
  applicationIds.devices,
  applicationIds.mail,
  applicationIds.messages,
  applicationIds.evidence,
  applicationIds.board,
  applicationIds.report,
];

const DRAWERS = [
  {
    id: "research",
    title: "Pesquisar",
    appIds: ["search", applicationIds.browser, applicationIds.archive, applicationIds.map],
  },
  {
    id: "files",
    title: "Examinar arquivos",
    appIds: [
      applicationIds.viewer,
      "metadata",
      "vault",
      applicationIds.compare,
      "recovery",
      applicationIds.traces,
      "hash",
      "hex",
      "decoder",
      "terminal",
    ],
  },
  {
    id: "people",
    title: "Pessoas e pedidos",
    appIds: [applicationIds.interviews, applicationIds.sheets, applicationIds.requests],
  },
  {
    id: "office",
    title: "Escritório",
    appIds: [
      applicationIds.explorer,
      applicationIds.notepad,
      applicationIds.hints,
      applicationIds.settings,
    ],
  },
] as const;

export type DrawerId = (typeof DRAWERS)[number]["id"];
export type Drawer<T> = { id: DrawerId; title: string; apps: T[] };

/** Where each application is kept. A pinned one is on the desk and still in its drawer. */
export function arrangeDesk<T extends { id: string }>(
  listed: T[],
  pinnedIds: readonly string[],
): { core: T[]; pinned: T[]; drawers: Drawer<T>[] } {
  const pick = (ids: readonly string[]) =>
    ids.flatMap((id) => listed.find((one) => one.id === id) ?? []);
  const kept = new Set<string>(DRAWERS.flatMap(({ appIds }) => [...appIds]));
  // One that nobody put anywhere must still be reachable.
  const strays = listed.filter(({ id }) => !kept.has(id) && !CORE.includes(id));
  return {
    core: [...pick(CORE), ...strays],
    pinned: pick(pinnedIds.filter((id) => kept.has(id))),
    drawers: DRAWERS.map(({ id, title, appIds }) => ({ id, title, apps: pick(appIds) })).filter(
      ({ apps }) => apps.length > 0,
    ),
  };
}
