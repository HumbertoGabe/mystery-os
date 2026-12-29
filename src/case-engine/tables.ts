import { foldText } from "../services/vfs/names.ts";
import type { CaseProgress, MysteryDatabase, StoredCase } from "../storage/database.ts";
import { showCell } from "./places.ts";
import type { RecordRow, RecordTable } from "./schemas.ts";

/** With more than this, the archive only says how many there are. */
export const MAX_ROWS = 10;
const SHORTEST_FILTER = 3;

export type FoundRows = {
  rows: RecordRow[];
  total: number;
  /** Nothing useful was written yet. */
  isVague: boolean;
};
export type ArchiveTable = Omit<RecordTable, "rows"> & { isNew: boolean };
export type TraceTable = RecordTable & { deviceName: string; timeZone: string };

export interface Tables {
  /** The tables of the police archive that the player may search. Never their rows. */
  archive(caseId: string): Promise<ArchiveTable[]>;
  /** One filter for each column, empty when it does not matter. Null without this table. */
  find(caseId: string, tableId: string, filters: string[]): Promise<FoundRows | null>;
  /** What the devices of the player registered by themselves, whole. */
  traces(caseId: string): Promise<TraceTable[]>;
}

/** Rows where every filter is. A short one must be all that is written in the cell. */
export function findRows(
  { columns, rows }: RecordTable,
  filters: string[],
  timeZone: string,
): FoundRows {
  const wanted = filters.flatMap((filter, column) => {
    const text = foldText(filter.trim());
    return text === "" ? [] : [{ text, column }];
  });
  if (wanted.length === 0) return { rows: [], total: 0, isVague: true };
  const found = rows.filter(({ cells }) =>
    wanted.every(({ text, column }) => {
      const cell = foldText(showCell(columns[column], cells[column] ?? "", timeZone)).trim();
      return text.length >= SHORTEST_FILTER ? cell.includes(text) : cell === text;
    }),
  );
  const isVague =
    found.length === 0 && wanted.every(({ text }) => text.length < SHORTEST_FILTER);
  return { rows: found.length > MAX_ROWS ? [] : found, total: found.length, isVague };
}

export const visibleTables = ({ content }: StoredCase, progress: CaseProgress): RecordTable[] =>
  (content.tables ?? []).filter(({ id, deviceId, startsHidden }) =>
    deviceId === undefined
      ? !startsHidden || progress.revealedTableIds?.includes(id)
      : progress.revealedDeviceIds.includes(deviceId),
  );

export function createTables(db: MysteryDatabase): Tables {
  const load = (caseId: string) =>
    db.transaction("r", db.cases, db.progress, async () => {
      const stored = await db.cases.get(caseId);
      const progress = await db.progress.get(caseId);
      if (!stored || !progress) return null;
      return { stored, progress, tables: visibleTables(stored, progress) };
    });

  return {
    archive: async (caseId) => {
      const loaded = await load(caseId);
      return (loaded?.tables ?? [])
        .filter(({ deviceId }) => deviceId === undefined)
        .map(({ id, title, description, startsHidden, columns }) => ({
          id,
          title,
          description,
          startsHidden,
          columns,
          isNew: loaded?.progress.unseenIds?.includes(id) ?? false,
        }));
    },

    find: async (caseId, tableId, filters) => {
      const loaded = await load(caseId);
      const table = loaded?.tables.find((one) => one.id === tableId && !one.deviceId);
      return loaded && table
        ? findRows(table, filters, loaded.stored.content.briefing.timeZone)
        : null;
    },

    traces: async (caseId) => {
      const loaded = await load(caseId);
      return (loaded?.tables ?? []).flatMap((table) => {
        const device = loaded?.stored.content.devices.find(({ id }) => id === table.deviceId);
        return device
          ? [{ ...table, deviceName: device.name, timeZone: device.timeZone }]
          : [];
      });
    },
  };
}
