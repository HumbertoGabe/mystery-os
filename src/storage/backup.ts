import { unzipSync, zipSync, type Zippable } from "fflate";
import { z } from "zod";
import { mountDevices } from "../case-engine/cases.ts";
import { decrypt, encrypt } from "../services/crypto/aes.ts";
import { fromBase64, toBase64 } from "../services/crypto/bytes.ts";
import { blobIdsOf } from "../services/vfs/tree.ts";
import type { Result, StoredBlob, VirtualEntry } from "../services/vfs/types.ts";
import { WORKSTATION, type MysteryDatabase } from "./database.ts";

const FORMAT_VERSION = 1;

/** The key of each table, enough to know that a row belongs there. */
const row = (...keys: string[]): z.ZodType<Record<string, unknown>[]> =>
  z.array(z.looseObject(Object.fromEntries(keys.map((key) => [key, z.string()]))));

const tablesSchema = z.strictObject({
  volumes: row("id", "rootId"),
  entries: row("id", "volumeId", "name", "kind"),
  trash: row("entryId", "originalParentId"),
  cases: row("id"),
  progress: row("caseId", "status"),
  settings: row("key"),
  evidence: row("id", "caseId"),
  actions: row("caseId", "itemId", "action"),
  derived: row("caseId", "itemId", "parentItemId"),
  passwords: row("caseId", "text"),
  answers: row("caseId", "questionId"),
  reports: row("id", "caseId"),
});
type Tables = z.infer<typeof tablesSchema>;
const tableNames = Object.keys(tablesSchema.shape) as (keyof Tables)[];

const manifestSchema = z.object({
  format: z.literal("mystery-os-backup"),
  formatVersion: z.int(),
  databaseVersion: z.number(),
  createdAt: z.iso.datetime(),
  hasCases: z.boolean(),
  packing: z.object({ key: z.base64(), iv: z.base64() }),
});

export type BackupErrorCode = "NOT_A_BACKUP" | "NEWER_BACKUP" | "DAMAGED_BACKUP";
export type Backup = {
  createdAt: string;
  hasCases: boolean;
  tables: Tables;
  blobs: StoredBlob[];
};

const blobsOf = (entries: Tables["entries"]) => blobIdsOf(entries as unknown as VirtualEntry[]);

const random = (length: number) => crypto.getRandomValues(new Uint8Array(length));
const toJson = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));
const fromJson = (bytes: Uint8Array | undefined): unknown =>
  JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));

/** Splits the rows into those that came with a case and those of the player. */
function split(tables: Pick<Tables, "volumes" | "entries">) {
  const deviceIds = new Set(
    tables.volumes.filter(({ caseId }) => caseId !== undefined).map(({ id }) => id),
  );
  const isDevice = ({ volumeId }: { volumeId?: unknown }) =>
    typeof volumeId === "string" && deviceIds.has(volumeId);
  return {
    volumes: tables.volumes.filter(({ id }) => typeof id === "string" && !deviceIds.has(id)),
    entries: tables.entries.filter((entry) => !isDevice(entry)),
    deviceEntries: tables.entries.filter(isDevice),
  };
}

async function readTables(db: MysteryDatabase): Promise<Tables> {
  const tables: Record<string, unknown[]> = {};
  for (const name of tableNames) tables[name] = await db.table(name).toArray();
  return tables as Tables;
}

/**
 * Everything in one file. Its content is encrypted with a key that travels with it, like a case, so
 * that nobody reads a case by opening the file.
 */
export async function writeBackup(
  db: MysteryDatabase,
  { hasCases }: { hasCases: boolean },
): Promise<Uint8Array> {
  const { tables, blobs } = await db.transaction("r", db.tables, async () => {
    const all = await readTables(db);
    const { volumes, entries } = split(all);
    const kept: Tables = hasCases ? all : { ...all, cases: [], volumes, entries };
    const ids = [...new Set(blobsOf(kept.entries))];
    const found = await db.blobs.bulkGet(ids);
    return { tables: kept, blobs: found.filter((blob) => blob !== undefined) };
  });
  const inner: Zippable = {
    "tables.json": toJson(tables),
    ...Object.fromEntries(blobs.map(({ id, bytes }) => [`blobs/${encodeURIComponent(id)}`, bytes])),
  };
  const key = random(32);
  const iv = random(12);
  const manifest: z.infer<typeof manifestSchema> = {
    format: "mystery-os-backup",
    formatVersion: FORMAT_VERSION,
    databaseVersion: db.verno,
    createdAt: new Date().toISOString(),
    hasCases,
    packing: { key: toBase64(key), iv: toBase64(iv) },
  };
  const content = await encrypt(zipSync(inner, { level: 6 }), key, iv);
  return zipSync({ "manifest.json": toJson(manifest), "content.bin": content }, { level: 0 });
}

function findProblem({ volumes, entries, trash }: Tables, blobIds: Set<string>): boolean {
  const ids = new Set(entries.map(({ id }) => id));
  const { rootId, desktopId, documentsId, casesId, volumeId } = WORKSTATION;
  return (
    !volumes.some(({ id }) => id === volumeId) ||
    [rootId, desktopId, documentsId, casesId].some((id) => !ids.has(id)) ||
    entries.some(({ parentId }) => parentId !== null && !ids.has(parentId)) ||
    trash.some(({ entryId }) => !ids.has(entryId)) ||
    blobsOf(entries).some((id) => !blobIds.has(id))
  );
}

/** Reads and checks the whole file. Changes nothing. */
export async function readBackup(
  data: Uint8Array,
  databaseVersion: number,
): Promise<Result<Backup, BackupErrorCode>> {
  let manifest: z.infer<typeof manifestSchema>;
  let content: Uint8Array | undefined;
  try {
    const outer: Record<string, Uint8Array | undefined> = unzipSync(data);
    manifest = manifestSchema.parse(fromJson(outer["manifest.json"]));
    content = outer["content.bin"];
  } catch {
    return { ok: false, error: "NOT_A_BACKUP" };
  }
  if (manifest.formatVersion > FORMAT_VERSION || manifest.databaseVersion > databaseVersion) {
    return { ok: false, error: "NEWER_BACKUP" };
  }
  try {
    const { key, iv } = manifest.packing;
    const packed = content && (await decrypt(content, fromBase64(key), fromBase64(iv)));
    if (!packed) return { ok: false, error: "DAMAGED_BACKUP" };
    const inner: Record<string, Uint8Array | undefined> = unzipSync(packed);
    const tables = tablesSchema.parse(fromJson(inner["tables.json"]));
    const blobs = Object.entries(inner).flatMap(([name, bytes]) =>
      name.startsWith("blobs/") && bytes
        ? [{ id: decodeURIComponent(name.slice("blobs/".length)), bytes }]
        : [],
    );
    if (findProblem(tables, new Set(blobs.map(({ id }) => id)))) {
      return { ok: false, error: "DAMAGED_BACKUP" };
    }
    const { createdAt, hasCases } = manifest;
    return { ok: true, value: { createdAt, hasCases, tables, blobs } };
  } catch {
    return { ok: false, error: "DAMAGED_BACKUP" };
  }
}

/**
 * Replaces everything, or nothing if it fails. A backup without cases keeps the ones that are
 * installed, so that the restored progress finds them.
 */
export async function restoreBackup(db: MysteryDatabase, backup: Backup): Promise<void> {
  await db.transaction("rw", db.tables, async () => {
    const tables = { ...backup.tables };
    let blobs = backup.blobs;
    if (!backup.hasCases) {
      const current = await readTables(db);
      const { deviceEntries } = split(current);
      tables.cases = current.cases;
      tables.volumes = [
        ...tables.volumes,
        ...current.volumes.filter(({ caseId }) => caseId !== undefined),
      ];
      tables.entries = [...tables.entries, ...deviceEntries];
      const known = new Set(blobs.map(({ id }) => id));
      const wanted = new Set(blobsOf(deviceEntries));
      const kept = await db.blobs.bulkGet([...wanted].filter((id) => !known.has(id)));
      blobs = [...blobs, ...kept.filter((blob) => blob !== undefined)];
    }
    for (const table of db.tables) await table.clear();
    for (const name of tableNames) await db.table(name).bulkAdd(tables[name]);
    await db.blobs.bulkAdd(blobs);
    await mountDevices(db);
  });
}

/** Bytes of the installed cases, before compression. */
export async function installedSize(db: MysteryDatabase): Promise<number> {
  const { deviceEntries } = split(await db.transaction("r", db.tables, async () => readTables(db)));
  return deviceEntries.reduce((sum, { size }) => sum + (typeof size === "number" ? size : 0), 0);
}
