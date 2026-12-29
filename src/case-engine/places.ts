import { formatDateTime } from "../shared/text.ts";
import {
  ARCHIVE,
  WEB,
  type CaseContent,
  type Interview,
  type RecordColumn,
  type RecordRow,
  type RecordTable,
  type Statement,
} from "./schemas.ts";

/** Everything that the person may say. */
export const statementsOf = ({ topics, confrontations }: Interview): Statement[] =>
  [...topics, ...confrontations].flatMap(({ statements }) => statements);

/** As the player reads it. */
export const showCell = (column: RecordColumn | undefined, cell: string, timeZone: string) =>
  column?.type === "time" && cell !== "" ? formatDateTime(cell, timeZone) : cell;

/** What a row is called as evidence. */
export function rowTitle(
  { title, columns }: Pick<RecordTable, "title" | "columns">,
  { cells }: RecordRow,
  timeZone: string,
): string {
  const parts = cells.map((cell, index) => showCell(columns[index], cell, timeZone));
  return `${title}: ${parts.filter((part) => part !== "").slice(0, 4).join(", ")}`;
}

/** The zone in which a table is read. */
export const zoneOfTable = (
  { devices, briefing }: {
    devices: { id: string; timeZone: string }[];
    briefing: { timeZone: string };
  },
  deviceId: string | undefined,
): string => devices.find(({ id }) => id === deviceId)?.timeZone ?? briefing.timeZone;

type Places = Pick<CaseContent, "devices" | "interviews">;

/** Where an item is from. Not everything comes from a device. */
export function placeName({ devices, interviews = [] }: Places, placeId: string | undefined) {
  if (placeId === WEB) return "Internet";
  if (placeId === ARCHIVE) return "Arquivo policial";
  const person = interviews.find(({ id }) => id === placeId);
  if (person) return `Depoimento de ${person.name}`;
  return devices.find(({ id }) => id === placeId)?.name;
}
