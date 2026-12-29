import { fromBase64 } from "../services/crypto/bytes.ts";
import type { MysteryDatabase } from "../storage/database.ts";
import { decodeUtf8 } from "../shared/text.ts";
import type { DeletedFile } from "./schemas.ts";

export type FoundDeleted = Pick<DeletedFile, "id" | "name" | "path" | "deletedAt" | "lostBytes"> & {
  deviceName: string;
  timeZone: string;
  size: number;
  /** Set when they must be put in order. The text of each, in the order in which they were found. */
  pieces?: string[];
  isRecovered: boolean;
};

export interface Recovery {
  /** What was deleted from the devices that the player received. */
  list(caseId: string): Promise<FoundDeleted[]>;
}

/** The pieces in the given order. Without all of them, once each, it is null. */
export function joinPieces({ pieces }: Pick<DeletedFile, "pieces">, order: number[]) {
  const isWhole = order.length === pieces.length && new Set(order).size === pieces.length;
  const parts = order.flatMap((index) => pieces[index] ?? []).map(fromBase64);
  if (!isWhole || parts.length !== pieces.length) return null;
  const bytes = new Uint8Array(parts.reduce((sum, { length }) => sum + length, 0));
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }
  return bytes;
}

export const createRecovery = (db: MysteryDatabase): Recovery => ({
  list: (caseId) =>
    db.transaction("r", db.cases, db.progress, db.actions, async () => {
      const stored = await db.cases.get(caseId);
      const progress = await db.progress.get(caseId);
      if (!stored || !progress) return [];
      const done = new Set(
        (await db.actions.where("caseId").equals(caseId).toArray())
          .filter(({ action }) => action === "recovered")
          .map(({ itemId }) => itemId),
      );
      return (stored.content.deleted ?? []).flatMap((file) => {
        const device = stored.content.devices.find(({ id }) => id === file.deviceId);
        if (!device || !progress.revealedDeviceIds.includes(device.id)) return [];
        const { id, name, path, deletedAt, lostBytes } = file;
        const pieces = file.pieces.map(fromBase64);
        return [
          {
            id,
            name,
            path,
            deletedAt,
            lostBytes,
            deviceName: device.name,
            timeZone: device.timeZone,
            size: pieces.reduce((sum, { length }) => sum + length, 0),
            ...(pieces.length > 1 && { pieces: pieces.map((one) => decodeUtf8(one) ?? "") }),
            isRecovered: done.has(id),
          },
        ];
      });
    }),
});
