import Dexie, { type Table, type Transaction } from "dexie";
import type { CaseContent, Manifest } from "../case-engine/schemas.ts";
import { freeName } from "../services/vfs/names.ts";
import type { StoredBlob, TrashRecord, VirtualEntry, Volume } from "../services/vfs/types.ts";

/** Fixed IDs, so windows and shortcuts can point to these folders. */
export const WORKSTATION = {
  volumeId: "workstation",
  rootId: "ws-root",
  desktopId: "ws-desktop",
  documentsId: "ws-documents",
  casesId: "ws-cases",
} as const;

/** The folder of each case has a fixed ID too: this prefix plus the case ID. */
export const CASE_FOLDER_PREFIX = "case-folder:";

/** Files of the devices are not here: they become volumes and entries. */
export type StoredCase = {
  id: string;
  manifest: Manifest;
  content: Omit<CaseContent, "volumes" | "entries">;
};

export type CaseProgress = {
  caseId: string;
  status: "active" | "closed";
  revealedDeviceIds: string[];
};

export type Setting = { key: "activeCaseId"; value: string };

export type MysteryDatabase = Dexie & {
  volumes: Table<Volume, string>;
  entries: Table<VirtualEntry, string>;
  blobs: Table<StoredBlob, string>;
  trash: Table<TrashRecord, string>;
  cases: Table<StoredCase, string>;
  progress: Table<CaseProgress, string>;
  settings: Table<Setting, string>;
};

const CASES_NAME = "Casos";

function folder(id: string, parentId: string | null, name: string): VirtualEntry {
  const createdAt = new Date().toISOString();
  return {
    id,
    volumeId: WORKSTATION.volumeId,
    parentId,
    name,
    kind: "directory",
    createdAt,
    modifiedAt: createdAt,
    isHidden: false,
  };
}

function createWorkstation(db: MysteryDatabase): void {
  const { volumeId, rootId, desktopId, documentsId, casesId } = WORKSTATION;
  void db.volumes.add({
    id: volumeId,
    name: "Estação de trabalho",
    access: "read-write",
    rootId,
    isMounted: true,
  });
  void db.entries.bulkAdd([
    folder(rootId, null, ""),
    folder(desktopId, rootId, "Área de trabalho"),
    folder(documentsId, rootId, "Documentos"),
    folder(casesId, rootId, CASES_NAME),
  ]);
}

async function addCases(transaction: Transaction): Promise<void> {
  const volumes = transaction.table<Volume, string>("volumes");
  const entries = transaction.table<VirtualEntry, string>("entries");
  await volumes.toCollection().modify({ isMounted: true });
  const siblings = await entries.where("parentId").equals(WORKSTATION.rootId).toArray();
  const holder = siblings.find(({ name }) => name === CASES_NAME);
  if (holder) {
    const taken = new Set(siblings.map(({ name }) => name));
    await entries.update(holder.id, { name: freeName(CASES_NAME, taken) });
  }
  await entries.add(folder(WORKSTATION.casesId, WORKSTATION.rootId, CASES_NAME));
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
  db.version(2)
    .stores({ volumes: "id, caseId", cases: "id", progress: "caseId", settings: "key" })
    .upgrade(addCases);
  db.on("populate", () => {
    createWorkstation(db);
  });
  return db;
}
