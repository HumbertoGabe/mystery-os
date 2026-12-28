import type { MysteryDatabase } from "../../storage/database.ts";
import { WORKSTATION } from "../../storage/database.ts";
import { foldText, freeName, normalizeName } from "./names.ts";
import type {
  FileOrigin,
  TrashRecord,
  VfsErrorCode,
  VfsResult,
  VirtualDirectory,
  VirtualEntry,
  VirtualFile,
  Volume,
} from "./types.ts";

export type NewFileOrigin = Omit<FileOrigin, "initialBlobId">;
export type TrashItem = { entry: VirtualEntry; record: TrashRecord };

export interface Vfs {
  volumes(): VfsResult<Volume[]>;
  list(directoryId: string): VfsResult<VirtualEntry[]>;
  get(entryId: string): VfsResult<VirtualEntry>;
  /** From the volume root down to the parent. */
  ancestors(entryId: string): VfsResult<VirtualEntry[]>;
  resolvePath(volumeId: string, path: string): VfsResult<VirtualEntry>;
  read(fileId: string): VfsResult<Uint8Array>;
  createFile(
    parentId: string,
    name: string,
    data: Uint8Array,
    origin?: NewFileOrigin,
  ): VfsResult<VirtualFile>;
  createDirectory(parentId: string, name: string): VfsResult<VirtualDirectory>;
  write(fileId: string, data: Uint8Array): VfsResult<VirtualFile>;
  rename(entryId: string, name: string): VfsResult<VirtualEntry>;
  move(entryId: string, parentId: string): VfsResult<VirtualEntry>;
  copy(entryId: string, parentId: string, name?: string): VfsResult<VirtualEntry>;
  trash(entryId: string): VfsResult<void>;
  listTrash(): VfsResult<TrashItem[]>;
  restore(entryId: string): VfsResult<VirtualEntry>;
  deletePermanently(entryId: string): VfsResult<void>;
  /** Compares names only, ignoring case and accents. */
  search(volumeIds: string[], text: string): VfsResult<VirtualEntry[]>;
}

/** Thrown inside a transaction so that it rolls back, then turned into a result. */
class VfsFailure extends Error {
  readonly code: VfsErrorCode;
  readonly entryId: string | undefined;

  constructor(code: VfsErrorCode, entryId?: string) {
    super(code);
    this.code = code;
    this.entryId = entryId;
  }
}

function isQuotaError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  if ("name" in error && error.name === "QuotaExceededError") return true;
  return "inner" in error && isQuotaError(error.inner);
}

const protectedIds = new Set<string>([
  WORKSTATION.rootId,
  WORKSTATION.desktopId,
  WORKSTATION.documentsId,
]);

type Options = { now?: () => string };

export function createVfs(
  db: MysteryDatabase,
  { now = () => new Date().toISOString() }: Options = {},
): Vfs {
  async function run<T>(mode: "r" | "rw", work: () => Promise<T>): VfsResult<T> {
    try {
      const tables = [db.volumes, db.entries, db.blobs, db.trash];
      // Async on purpose, for the same reason as in workspace.ts: Dexie checks the declaration.
      return { ok: true, value: await db.transaction(mode, tables, async () => work()) };
    } catch (error) {
      if (error instanceof VfsFailure) {
        const { code, entryId } = error;
        return { ok: false, error: entryId === undefined ? { code } : { code, entryId } };
      }
      if (isQuotaError(error)) return { ok: false, error: { code: "QUOTA_EXCEEDED" } };
      throw error;
    }
  }

  // Everything below runs inside a transaction started by `run`.

  async function find(id: string): Promise<VirtualEntry> {
    const entry = await db.entries.get(id);
    if (!entry) throw new VfsFailure("NOT_FOUND", id);
    return entry;
  }

  async function findFile(id: string): Promise<VirtualFile> {
    const entry = await find(id);
    if (entry.kind !== "file") throw new VfsFailure("WRONG_KIND", id);
    return entry;
  }

  async function findDirectory(id: string): Promise<VirtualDirectory> {
    const entry = await find(id);
    if (entry.kind !== "directory") throw new VfsFailure("WRONG_KIND", id);
    return entry;
  }

  async function chainAbove(entry: VirtualEntry): Promise<VirtualEntry[]> {
    const chain: VirtualEntry[] = [];
    let { parentId } = entry;
    while (parentId !== null) {
      const parent = await find(parentId);
      chain.unshift(parent);
      parentId = parent.parentId;
    }
    return chain;
  }

  async function volumeOf(entry: VirtualEntry): Promise<Volume> {
    const volume = await db.volumes.get(entry.volumeId);
    if (!volume) throw new VfsFailure("NOT_FOUND", entry.id);
    return volume;
  }

  async function requireWritable(entry: VirtualEntry): Promise<void> {
    if ((await volumeOf(entry)).access === "read") throw new VfsFailure("READ_ONLY", entry.id);
  }

  async function requireInTree(entry: VirtualEntry): Promise<void> {
    const [top = entry] = await chainAbove(entry);
    if (top.id !== (await volumeOf(entry)).rootId) throw new VfsFailure("NOT_FOUND", entry.id);
  }

  async function writableDirectory(id: string): Promise<VirtualDirectory> {
    const directory = await findDirectory(id);
    await requireWritable(directory);
    await requireInTree(directory);
    return directory;
  }

  /** An entry that may be renamed, moved or deleted. */
  async function changeable(id: string): Promise<VirtualEntry> {
    const entry = await find(id);
    await requireWritable(entry);
    if (protectedIds.has(id)) throw new VfsFailure("INVALID_MOVE", id);
    return entry;
  }

  function childrenOf(directoryId: string): Promise<VirtualEntry[]> {
    return db.entries.where("parentId").equals(directoryId).toArray();
  }

  async function withDescendants(entry: VirtualEntry): Promise<VirtualEntry[]> {
    const all = [entry];
    for (const current of all) {
      if (current.kind === "directory") all.push(...(await childrenOf(current.id)));
    }
    return all;
  }

  async function claimName(parentId: string, name: string, ownId?: string): Promise<string> {
    const valid = normalizeName(name);
    if (valid === null) throw new VfsFailure("INVALID_NAME");
    const holder = await db.entries.where("[parentId+name]").equals([parentId, valid]).first();
    if (holder && holder.id !== ownId) throw new VfsFailure("NAME_CONFLICT", holder.id);
    return valid;
  }

  async function dropUnusedBlobs(ids: Iterable<string>): Promise<void> {
    for (const id of new Set(ids)) {
      const uses =
        (await db.entries.where("blobId").equals(id).count()) +
        (await db.entries.where("origin.initialBlobId").equals(id).count());
      if (uses === 0) await db.blobs.delete(id);
    }
  }

  function newEntry(parent: VirtualDirectory, name: string) {
    const time = now();
    return {
      id: crypto.randomUUID(),
      volumeId: parent.volumeId,
      parentId: parent.id,
      name,
      createdAt: time,
      modifiedAt: time,
      isHidden: false,
    };
  }

  async function saveBlob(bytes: Uint8Array): Promise<string> {
    const id = crypto.randomUUID();
    await db.blobs.add({ id, bytes });
    return id;
  }

  async function copyInto(
    source: VirtualEntry,
    parent: VirtualDirectory,
    name: string,
    isFromDevice: boolean,
  ): Promise<VirtualEntry> {
    const base = {
      ...newEntry(parent, name),
      modifiedAt: source.modifiedAt,
      isHidden: source.isHidden,
    };
    if (source.kind === "directory") {
      const children = await childrenOf(source.id);
      const directory: VirtualDirectory = { ...base, kind: "directory" };
      await db.entries.add(directory);
      for (const child of children) await copyInto(child, directory, child.name, isFromDevice);
      return directory;
    }
    const origin: FileOrigin | undefined =
      source.origin ??
      (isFromDevice
        ? { itemId: source.id, method: "copy", initialBlobId: source.blobId }
        : undefined);
    const file: VirtualFile = {
      ...base,
      kind: "file",
      size: source.size,
      blobId: source.blobId,
      ...(origin && { origin }),
    };
    await db.entries.add(file);
    return file;
  }

  return {
    volumes: () => run("r", () => db.volumes.toArray()),

    list: (directoryId) =>
      run("r", async () => childrenOf((await findDirectory(directoryId)).id)),

    get: (entryId) => run("r", () => find(entryId)),

    ancestors: (entryId) => run("r", async () => chainAbove(await find(entryId))),

    resolvePath: (volumeId, path) =>
      run("r", async () => {
        const volume = await db.volumes.get(volumeId);
        if (!volume) throw new VfsFailure("NOT_FOUND");
        const trail: VirtualEntry[] = [await find(volume.rootId)];
        for (const part of path.split("/")) {
          if (part === "" || part === ".") continue;
          const current = trail.at(-1) as VirtualEntry;
          if (current.kind !== "directory") throw new VfsFailure("WRONG_KIND", current.id);
          if (part === "..") {
            if (trail.length > 1) trail.pop();
            continue;
          }
          const next = await db.entries
            .where("[parentId+name]")
            .equals([current.id, part.normalize("NFC")])
            .first();
          if (!next) throw new VfsFailure("NOT_FOUND");
          trail.push(next);
        }
        return trail.at(-1) as VirtualEntry;
      }),

    read: (fileId) =>
      run("r", async () => {
        const blob = await db.blobs.get((await findFile(fileId)).blobId);
        if (!blob) throw new VfsFailure("NOT_FOUND", fileId);
        return blob.bytes;
      }),

    createFile: (parentId, name, data, origin) => {
      const bytes = data.slice();
      return run("rw", async () => {
        const parent = await writableDirectory(parentId);
        const validName = await claimName(parentId, name);
        const blobId = await saveBlob(bytes);
        const file: VirtualFile = {
          ...newEntry(parent, validName),
          kind: "file",
          size: bytes.length,
          blobId,
          ...(origin && { origin: { ...origin, initialBlobId: blobId } }),
        };
        await db.entries.add(file);
        return file;
      });
    },

    createDirectory: (parentId, name) =>
      run("rw", async () => {
        const parent = await writableDirectory(parentId);
        const directory: VirtualDirectory = {
          ...newEntry(parent, await claimName(parentId, name)),
          kind: "directory",
        };
        await db.entries.add(directory);
        return directory;
      }),

    // Allowed in the trash too: an open note must not lose what was typed.
    write: (fileId, data) => {
      const bytes = data.slice();
      return run("rw", async () => {
        const file = await findFile(fileId);
        await requireWritable(file);
        const next: VirtualFile = {
          ...file,
          blobId: await saveBlob(bytes),
          size: bytes.length,
          modifiedAt: now(),
        };
        await db.entries.put(next);
        await dropUnusedBlobs([file.blobId]);
        return next;
      });
    },

    rename: (entryId, name) =>
      run("rw", async () => {
        const entry = await changeable(entryId);
        await requireInTree(entry);
        const validName = await claimName(entry.parentId ?? "", name, entryId);
        const next = { ...entry, name: validName };
        await db.entries.put(next);
        return next;
      }),

    move: (entryId, parentId) =>
      run("rw", async () => {
        const entry = await changeable(entryId);
        await requireInTree(entry);
        const parent = await writableDirectory(parentId);
        const chain = [...(await chainAbove(parent)), parent];
        if (chain.some(({ id }) => id === entryId)) throw new VfsFailure("INVALID_MOVE", entryId);
        await claimName(parentId, entry.name, entryId);
        const next = { ...entry, parentId };
        await db.entries.put(next);
        return next;
      }),

    copy: (entryId, parentId, name) =>
      run("rw", async () => {
        const source = await find(entryId);
        await requireInTree(source);
        const parent = await writableDirectory(parentId);
        const chain = [...(await chainAbove(parent)), parent];
        if (chain.some(({ id }) => id === entryId)) throw new VfsFailure("INVALID_MOVE", entryId);
        const validName = await claimName(parentId, name ?? source.name);
        const isFromDevice = (await volumeOf(source)).access === "read";
        return copyInto(source, parent, validName, isFromDevice);
      }),

    trash: (entryId) =>
      run("rw", async () => {
        const entry = await changeable(entryId);
        await requireInTree(entry);
        const record = { entryId, originalParentId: entry.parentId ?? "", deletedAt: now() };
        await db.trash.add(record);
        await db.entries.put({ ...entry, parentId: null });
      }),

    listTrash: () =>
      run("r", async () => {
        const items: TrashItem[] = [];
        for (const record of await db.trash.toArray()) {
          items.push({ record, entry: await find(record.entryId) });
        }
        return items;
      }),

    restore: (entryId) =>
      run("rw", async () => {
        const record = await db.trash.get(entryId);
        if (!record) throw new VfsFailure("NOT_FOUND", entryId);
        const entry = await find(entryId);

        let parentId: string = WORKSTATION.desktopId;
        const original = await db.entries.get(record.originalParentId);
        if (original) {
          const [top = original] = await chainAbove(original);
          if (top.id === (await volumeOf(original)).rootId) parentId = original.id;
        }

        const taken = new Set((await childrenOf(parentId)).map(({ name }) => name));
        const next = { ...entry, parentId, name: freeName(entry.name, taken) };
        await db.entries.put(next);
        await db.trash.delete(entryId);
        return next;
      }),

    deletePermanently: (entryId) =>
      run("rw", async () => {
        const all = await withDescendants(await changeable(entryId));
        await db.entries.bulkDelete(all.map(({ id }) => id));
        await db.trash.delete(entryId);
        await dropUnusedBlobs(
          all.flatMap((entry) =>
            entry.kind === "file"
              ? [entry.blobId, ...(entry.origin ? [entry.origin.initialBlobId] : [])]
              : [],
          ),
        );
      }),

    search: (volumeIds, text) =>
      run("r", async () => {
        const wanted = foldText(text.trim());
        if (wanted === "") return [];
        const found: VirtualEntry[] = [];
        for (const volume of await db.volumes.bulkGet(volumeIds)) {
          if (!volume) continue;
          const [, ...inside] = await withDescendants(await find(volume.rootId));
          found.push(...inside.filter((entry) => foldText(entry.name).includes(wanted)));
        }
        return found;
      }),
  };
}
