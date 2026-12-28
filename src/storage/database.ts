import Dexie, { type Table } from "dexie";
import type { StoredBlob, TrashRecord, VirtualEntry, Volume } from "../services/vfs/types.ts";

/** Fixed IDs, so windows and shortcuts can point to these folders. */
export const WORKSTATION = {
  volumeId: "workstation",
  rootId: "ws-root",
  desktopId: "ws-desktop",
  documentsId: "ws-documents",
} as const;

export type MysteryDatabase = Dexie & {
  volumes: Table<Volume, string>;
  entries: Table<VirtualEntry, string>;
  blobs: Table<StoredBlob, string>;
  trash: Table<TrashRecord, string>;
};

function createWorkstation(db: MysteryDatabase): void {
  const { volumeId, rootId, desktopId, documentsId } = WORKSTATION;
  const createdAt = new Date().toISOString();
  const folder = (id: string, parentId: string | null, name: string): VirtualEntry => ({
    id,
    volumeId,
    parentId,
    name,
    kind: "directory",
    createdAt,
    modifiedAt: createdAt,
    isHidden: false,
  });
  void db.volumes.add({
    id: volumeId,
    name: "Estação de trabalho",
    access: "read-write",
    rootId,
  });
  void db.entries.bulkAdd([
    folder(rootId, null, ""),
    folder(desktopId, rootId, "Área de trabalho"),
    folder(documentsId, rootId, "Documentos"),
  ]);
}

/**
 * Never edit a version that was already released: add the next one, with an upgrade.
 * Older saves depend on every step being there.
 */
export function openDatabase(name = "mystery-os"): MysteryDatabase {
  const db = new Dexie(name) as MysteryDatabase;
  db.version(1).stores({
    volumes: "id",
    entries: "id, volumeId, parentId, &[parentId+name], blobId, origin.initialBlobId",
    blobs: "id",
    trash: "entryId",
  });
  db.on("populate", () => {
    createWorkstation(db);
  });
  return db;
}
