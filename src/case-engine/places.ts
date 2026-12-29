import { WEB, type CaseContent, type Interview, type Statement } from "./schemas.ts";

/** Everything that the person may say. */
export const statementsOf = ({ topics, confrontations }: Interview): Statement[] =>
  [...topics, ...confrontations].flatMap(({ statements }) => statements);

type Places = Pick<CaseContent, "devices" | "interviews">;

/** Where an item is from. Not everything comes from a device. */
export function placeName({ devices, interviews = [] }: Places, placeId: string | undefined) {
  if (placeId === WEB) return "Internet";
  const person = interviews.find(({ id }) => id === placeId);
  if (person) return `Depoimento de ${person.name}`;
  return devices.find(({ id }) => id === placeId)?.name;
}
