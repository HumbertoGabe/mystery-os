// Item IDs only have to be unique inside one case, so the database stores them with the case ID
// in front. Rules, hints and accepted evidence use the short form.

/** Items extracted or decrypted by the player (blueprint 5.3). */
export const DERIVED_ID = /^d-[0-9a-f]{16}$/;

const SEPARATOR = ":";

export function storedId(caseId: string, itemId: string): string {
  return `${caseId}${SEPARATOR}${itemId}`;
}

/** Null for entries that belong to no case, such as the player's own notes. */
export function splitStoredId(id: string): { caseId: string; itemId: string } | null {
  const at = id.indexOf(SEPARATOR);
  return at === -1 ? null : { caseId: id.slice(0, at), itemId: id.slice(at + 1) };
}
