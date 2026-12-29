import { CASE_FOLDER_PREFIX, type MysteryDatabase } from "../../storage/database.ts";
import type { VirtualEntry } from "./types.ts";

// Building blocks that must run inside a transaction started by the caller.

export function childrenOf(db: MysteryDatabase, directoryId: string): Promise<VirtualEntry[]> {
  return db.entries.where("parentId").equals(directoryId).toArray();
}

/** The folder of a case that is not the open one. Its content must not mix with the open case. */
export const isPutAway = ({ id, isHidden }: VirtualEntry) =>
  isHidden && id.startsWith(CASE_FOLDER_PREFIX);

/** With `isInUse`, stays out of the folders of other cases. */
export async function withDescendants(
  db: MysteryDatabase,
  entry: VirtualEntry,
  { isInUse = false } = {},
): Promise<VirtualEntry[]> {
  const all = [entry];
  for (const current of all) {
    if (current.kind !== "directory" || (isInUse && isPutAway(current))) continue;
    all.push(...(await childrenOf(db, current.id)));
  }
  return all;
}

export function blobIdsOf(entries: VirtualEntry[]): string[] {
  return entries.flatMap((entry) =>
    entry.kind === "file"
      ? [entry.blobId, ...(entry.origin ? [entry.origin.initialBlobId] : [])]
      : [],
  );
}

export async function dropUnusedBlobs(db: MysteryDatabase, ids: Iterable<string>): Promise<void> {
  for (const id of new Set(ids)) {
    const uses =
      (await db.entries.where("blobId").equals(id).count()) +
      (await db.entries.where("origin.initialBlobId").equals(id).count());
    if (uses === 0) await db.blobs.delete(id);
  }
}

/** Deletes entries and any bytes that only they used. */
export async function removeEntries(db: MysteryDatabase, entries: VirtualEntry[]): Promise<void> {
  await db.entries.bulkDelete(entries.map(({ id }) => id));
  await db.trash.bulkDelete(entries.map(({ id }) => id));
  await dropUnusedBlobs(db, blobIdsOf(entries));
}

export function isQuotaError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  if ("name" in error && error.name === "QuotaExceededError") return true;
  if ("inner" in error && isQuotaError(error.inner)) return true;
  return "failures" in error && Array.isArray(error.failures) && error.failures.some(isQuotaError);
}
