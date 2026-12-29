import "fake-indexeddb/auto";
import * as fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase, type MysteryDatabase, WORKSTATION } from "../../storage/database.ts";
import type { VirtualEntry, VirtualFile, VfsErrorCode } from "./types.ts";
import { createVfs, type Vfs } from "./vfs.ts";

const { rootId, desktopId, documentsId } = WORKSTATION;
const bytes = (text: string) => new TextEncoder().encode(text);
const text = (data: Uint8Array) => new TextDecoder().decode(data);

let db: MysteryDatabase;
let vfs: Vfs;
let count = 0;
let now = "2026-01-01T00:00:00.000Z";

beforeEach(async () => {
  count += 1;
  now = "2026-01-01T00:00:00.000Z";
  db = openDatabase(`test-${String(count)}`);
  vfs = createVfs(db, { now: () => now });

  const base = { volumeId: "dev", createdAt: now, modifiedAt: now, isHidden: false };
  await db.volumes.add({
    id: "dev",
    name: "Notebook",
    access: "read",
    rootId: "dev-root",
    isMounted: true,
  });
  await db.entries.bulkAdd([
    { ...base, id: "dev-root", parentId: null, name: "", kind: "directory" },
    { ...base, id: "f-0001", parentId: "dev-root", name: "pasta", kind: "directory" },
    {
      ...base,
      id: "f-0002",
      parentId: "f-0001",
      name: "a.txt",
      kind: "file",
      size: 3,
      blobId: "b1",
    },
  ]);
  await db.blobs.add({ id: "b1", bytes: bytes("abc") });
});

afterEach(async () => {
  await db.delete();
});

type AnyResult<T> = { ok: true; value: T } | { ok: false; error: { code: VfsErrorCode } };

async function value<T>(result: Promise<AnyResult<T>>): Promise<T> {
  const settled = await result;
  if (!settled.ok) throw new Error(settled.error.code);
  return settled.value;
}

async function code(result: Promise<AnyResult<unknown>>): Promise<VfsErrorCode | "OK"> {
  const settled = await result;
  return settled.ok ? "OK" : settled.error.code;
}

const names = async (directoryId: string) =>
  (await value(vfs.list(directoryId))).map((entry) => entry.name).sort();
const file = (name: string, content = name, parentId: string = documentsId) =>
  value(vfs.createFile(parentId, name, bytes(content)));
const folder = (name: string, parentId: string = documentsId) =>
  value(vfs.createDirectory(parentId, name));

async function snapshot() {
  return {
    entries: await db.entries.toArray(),
    trash: await db.trash.toArray(),
    blobs: (await db.blobs.toArray()).map((blob) => [blob.id, text(blob.bytes)]),
  };
}

describe("reading", () => {
  it("starts with the workstation folders", async () => {
    expect(await names(rootId)).toEqual(["Casos", "Documentos", "Área de trabalho"]);
    expect((await value(vfs.volumes())).map((volume) => volume.id).sort()).toEqual([
      "dev",
      "workstation",
    ]);
  });

  it("lists, gets and reads", async () => {
    const created = await file("nota.txt", "olá");
    expect(created).toMatchObject({
      name: "nota.txt",
      size: 4,
      parentId: documentsId,
      createdAt: now,
    });
    expect(created.origin).toBeUndefined();
    expect(await value(vfs.get(created.id))).toEqual(created);
    expect(text(await value(vfs.read(created.id)))).toBe("olá");
    expect(await names(documentsId)).toEqual(["nota.txt"]);
  });

  it("reports missing entries and wrong kinds", async () => {
    const created = await file("a");
    expect(await code(vfs.list("ghost"))).toBe("NOT_FOUND");
    expect(await code(vfs.get("ghost"))).toBe("NOT_FOUND");
    expect(await code(vfs.read("ghost"))).toBe("NOT_FOUND");
    expect(await code(vfs.list(created.id))).toBe("WRONG_KIND");
    expect(await code(vfs.read(documentsId))).toBe("WRONG_KIND");
    expect(await code(vfs.createFile(created.id, "b", bytes("")))).toBe("WRONG_KIND");
  });

  it.each([
    ["/", "dev-root"],
    ["", "dev-root"],
    ["/pasta", "f-0001"],
    ["pasta/a.txt", "f-0002"],
    ["//pasta/./x/../a.txt", null],
    ["/pasta/../pasta/./a.txt", "f-0002"],
    ["/../../pasta", "f-0001"],
  ])("resolves %j", async (path, expected) => {
    const result = await vfs.resolvePath("dev", path);
    expect(result.ok ? result.value.id : null).toBe(expected);
  });

  it("refuses paths that do not exist or cross a file", async () => {
    expect(await code(vfs.resolvePath("ghost", "/"))).toBe("NOT_FOUND");
    expect(await code(vfs.resolvePath("dev", "/nada"))).toBe("NOT_FOUND");
    expect(await code(vfs.resolvePath("dev", "/pasta/a.txt/b"))).toBe("WRONG_KIND");
  });

  it("gives the ancestors from the root down", async () => {
    const chain = await value(vfs.ancestors("f-0002"));
    expect(chain.map((entry) => entry.id)).toEqual(["dev-root", "f-0001"]);
  });

  it("searches names, ignoring case and accents, but not content or trash", async () => {
    const inner = await folder("Relatório");
    await file("RELATORIO final.txt", "x", inner.id);
    await file("outro.txt", "relatorio");
    const gone = await folder("lixo");
    await file("relatorio velho.txt", "x", gone.id);
    await value(vfs.trash(gone.id));
    const found = await value(vfs.search(["workstation"], "relatorio"));
    expect(found.map((entry) => entry.name).sort()).toEqual(["RELATORIO final.txt", "Relatório"]);
    expect(await value(vfs.search(["workstation", "dev"], "A.TXT"))).toHaveLength(1);
    expect(await value(vfs.search(["workstation"], "  "))).toEqual([]);
  });
});

describe("names", () => {
  it.each(["", "  ", ".", "..", "a/b", "a\u0000", "x".repeat(256)])("rejects %j", async (name) => {
    expect(await code(vfs.createFile(documentsId, name, bytes("")))).toBe("INVALID_NAME");
    expect(await code(vfs.createDirectory(documentsId, name))).toBe("INVALID_NAME");
    const created = await file("ok");
    expect(await code(vfs.rename(created.id, name))).toBe("INVALID_NAME");
  });

  it("rejects duplicates, including the same accent typed another way", async () => {
    await file("ação.txt");
    const other = await file("b");
    expect(await code(vfs.createFile(documentsId, "ação.txt".normalize("NFD"), bytes("")))).toBe(
      "NAME_CONFLICT",
    );
    expect(await code(vfs.createDirectory(documentsId, "ação.txt"))).toBe("NAME_CONFLICT");
    expect(await code(vfs.rename(other.id, "ação.txt"))).toBe("NAME_CONFLICT");
    expect(await code(vfs.rename(other.id, "b"))).toBe("OK");
  });
});

describe("writing", () => {
  it("replaces content without touching a copy that shared the bytes", async () => {
    const original = await file("a", "um");
    const copy = (await value(vfs.copy(original.id, desktopId))) as VirtualFile;
    expect(copy.blobId).toBe(original.blobId);
    now = "2026-02-02T00:00:00.000Z";
    const written = await value(vfs.write(original.id, bytes("dois")));
    expect(written).toMatchObject({ size: 4, modifiedAt: now, createdAt: original.createdAt });
    expect(written.blobId).not.toBe(original.blobId);
    expect(text(await value(vfs.read(copy.id)))).toBe("um");
  });

  it("does not keep bytes nobody uses", async () => {
    const created = await file("a", "um");
    await value(vfs.write(created.id, bytes("dois")));
    expect(await db.blobs.count()).toBe(2);
    await value(vfs.trash(created.id));
    await value(vfs.deletePermanently(created.id));
    expect(await db.blobs.count()).toBe(1);
  });

  it("is not affected by later changes to the array it received", async () => {
    const data = bytes("abc");
    const created = await value(vfs.createFile(documentsId, "a", data));
    data[0] = 0;
    expect(text(await value(vfs.read(created.id)))).toBe("abc");
  });

  it("reports missing entries and wrong kinds", async () => {
    expect(await code(vfs.write("ghost", bytes("")))).toBe("NOT_FOUND");
    expect(await code(vfs.write(documentsId, bytes("")))).toBe("WRONG_KIND");
    expect(await code(vfs.createFile("ghost", "a", bytes("")))).toBe("NOT_FOUND");
    expect(await code(vfs.rename("ghost", "a"))).toBe("NOT_FOUND");
  });

  it("reports a full disk and leaves nothing behind", async () => {
    const before = await snapshot();
    const fail = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
    db.blobs.hook("creating", fail);
    expect(await code(vfs.createFile(documentsId, "a", bytes("abc")))).toBe("QUOTA_EXCEEDED");
    db.blobs.hook("creating").unsubscribe(fail);
    expect(await snapshot()).toEqual(before);
  });
});

describe("read-only volumes", () => {
  it("refuse every change and keep the data", async () => {
    const mine = await file("meu.txt");
    const before = await snapshot();
    const attempts = [
      vfs.createFile("f-0001", "b", bytes("")),
      vfs.createDirectory("f-0001", "b"),
      vfs.write("f-0002", bytes("x")),
      vfs.rename("f-0002", "b"),
      vfs.move("f-0002", documentsId),
      vfs.move(mine.id, "f-0001"),
      vfs.copy(mine.id, "f-0001"),
      vfs.trash("f-0002"),
      vfs.deletePermanently("f-0002"),
    ];
    for (const attempt of attempts) expect(await code(attempt)).toBe("READ_ONLY");
    expect(await snapshot()).toEqual(before);
  });
});

describe("copy", () => {
  it("records where a file from a device came from, through further copies", async () => {
    const origin = { itemId: "f-0002", method: "copy", initialBlobId: "b1" };
    const directory = await value(vfs.copy("f-0001", documentsId));
    const [copied] = (await value(vfs.list(directory.id))) as [VirtualFile];
    expect(copied).toMatchObject({ name: "a.txt", origin });
    const again = (await value(vfs.copy(copied.id, desktopId))) as VirtualFile;
    expect(again.origin).toEqual(origin);
    await value(vfs.write(again.id, bytes("mudou")));
    expect(await value(vfs.get(again.id))).toMatchObject({ origin });
  });

  it("keeps the bytes a modified copy started from", async () => {
    const created = await value(
      vfs.createFile(documentsId, "x", bytes("inicial"), { itemId: "d-1", method: "extract" }),
    );
    await value(vfs.write(created.id, bytes("mudou")));
    expect(await db.blobs.get(created.blobId)).toBeDefined();
  });

  it("accepts another name and refuses conflicts and loops", async () => {
    const parent = await folder("p");
    const child = await folder("c", parent.id);
    const created = await file("a");
    expect(await code(vfs.copy(created.id, documentsId))).toBe("NAME_CONFLICT");
    expect((await value(vfs.copy(created.id, documentsId, "b"))).name).toBe("b");
    expect(await code(vfs.copy(created.id, documentsId, "x/y"))).toBe("INVALID_NAME");
    expect(await code(vfs.copy(parent.id, child.id))).toBe("INVALID_MOVE");
    expect(await code(vfs.copy("ghost", child.id))).toBe("NOT_FOUND");
    expect(await code(vfs.copy(created.id, "ghost"))).toBe("NOT_FOUND");
    expect(await code(vfs.copy(child.id, created.id))).toBe("WRONG_KIND");
  });
});

describe("move", () => {
  it("moves and refuses conflicts and loops", async () => {
    const parent = await folder("p");
    const child = await folder("c", parent.id);
    const created = await file("a");
    expect(await code(vfs.move(parent.id, parent.id))).toBe("INVALID_MOVE");
    expect(await code(vfs.move(parent.id, child.id))).toBe("INVALID_MOVE");
    await value(vfs.move(created.id, child.id));
    expect(await names(child.id)).toEqual(["a"]);
    const twin = await file("a");
    expect(await code(vfs.move(twin.id, child.id))).toBe("NAME_CONFLICT");
    expect(await code(vfs.move(twin.id, documentsId))).toBe("OK");
    expect(await code(vfs.move("ghost", child.id))).toBe("NOT_FOUND");
  });

  it("protects the folders the workstation depends on", async () => {
    for (const id of [rootId, desktopId, documentsId, WORKSTATION.casesId]) {
      expect(await code(vfs.trash(id))).toBe("INVALID_MOVE");
      expect(await code(vfs.rename(id, "x"))).toBe("INVALID_MOVE");
      expect(await code(vfs.move(id, documentsId))).toBe("INVALID_MOVE");
      expect(await code(vfs.deletePermanently(id))).toBe("INVALID_MOVE");
    }
  });
});

describe("trash", () => {
  it("hides, lists and restores an item with everything inside", async () => {
    const parent = await folder("p");
    const inner = await file("a", "a", parent.id);
    now = "2026-03-03T00:00:00.000Z";
    await value(vfs.trash(parent.id));
    expect(await names(documentsId)).toEqual([]);
    const [item] = await value(vfs.listTrash());
    expect(item).toMatchObject({
      entry: { id: parent.id },
      record: { originalParentId: documentsId, deletedAt: now },
    });
    await value(vfs.restore(parent.id));
    expect(await names(documentsId)).toEqual(["p"]);
    expect(await names(parent.id)).toEqual([inner.name]);
    expect(await value(vfs.listTrash())).toEqual([]);
  });

  it("restores to the desktop when the folder is gone or also in the trash", async () => {
    const parent = await folder("p");
    const first = await file("a", "a", parent.id);
    const second = await file("b", "b", parent.id);
    await value(vfs.trash(first.id));
    await value(vfs.trash(second.id));
    await value(vfs.trash(parent.id));
    expect((await value(vfs.restore(first.id))).parentId).toBe(desktopId);
    await value(vfs.deletePermanently(parent.id));
    expect((await value(vfs.restore(second.id))).parentId).toBe(desktopId);
  });

  it("restores beside a new item that took the name", async () => {
    const old = await file("a.txt", "velho");
    await value(vfs.trash(old.id));
    await file("a.txt", "novo");
    expect((await value(vfs.restore(old.id))).name).toBe("a (2).txt");
  });

  it("deletes permanently, with descendants", async () => {
    const before = await snapshot();
    const parent = await folder("p");
    await file("a", "a", parent.id);
    await value(vfs.trash(parent.id));
    await value(vfs.deletePermanently(parent.id));
    expect(await snapshot()).toEqual(before);
  });

  it("reports what is not there", async () => {
    const created = await file("a");
    expect(await code(vfs.trash("ghost"))).toBe("NOT_FOUND");
    expect(await code(vfs.restore(created.id))).toBe("NOT_FOUND");
    expect(await code(vfs.deletePermanently("ghost"))).toBe("NOT_FOUND");
    await value(vfs.trash(created.id));
    expect(await code(vfs.trash(created.id))).toBe("NOT_FOUND");
    expect(await code(vfs.move(created.id, desktopId))).toBe("NOT_FOUND");
  });
});

describe("any sequence of operations", () => {
  type Step = { op: number; a: number; b: number; name: string };
  const step: fc.Arbitrary<Step> = fc.record({
    op: fc.nat(8),
    a: fc.nat(30),
    b: fc.nat(30),
    name: fc.constantFrom("a", "b", "c.txt", "d"),
  });

  const succeeded = new Set<number>();

  async function apply({ op, a, b, name }: Step): Promise<void> {
    const all = await db.entries.toArray();
    const pick = (index: number) => (all[index % all.length] as VirtualEntry).id;
    const operations = [
      () => vfs.createFile(pick(a), name, bytes(name)),
      () => vfs.createDirectory(pick(a), name),
      () => vfs.write(pick(a), bytes(`${name}${String(b)}`)),
      () => vfs.rename(pick(a), name),
      () => vfs.move(pick(a), pick(b)),
      () => vfs.copy(pick(a), pick(b)),
      () => vfs.trash(pick(a)),
      () => vfs.restore(pick(a)),
      () => vfs.deletePermanently(pick(a)),
    ];
    if ((await operations[op]?.())?.ok) succeeded.add(op);
  }

  it("keeps the tree consistent and devices untouched", async () => {
    await fc.assert(
      fc.property(fc.array(step, { minLength: 5, maxLength: 25 }), async (steps) => {
        const device = await db.entries.where("volumeId").equals("dev").toArray();
        for (const one of steps) await apply(one);

        const entries = await db.entries.toArray();
        const byId = new Map(entries.map((entry) => [entry.id, entry]));
        const trashed = new Set((await db.trash.toArray()).map((record) => record.entryId));
        const seen = new Set<string>();
        const blobs = new Set(["b1"]);
        for (const entry of entries) {
          if (entry.parentId === null) {
            expect(["ws-root", "dev-root"].includes(entry.id) || trashed.has(entry.id)).toBe(true);
          } else {
            const key = `${entry.parentId}/${entry.name}`;
            expect(seen.has(key)).toBe(false);
            seen.add(key);
            expect(byId.get(entry.parentId)?.kind).toBe("directory");
          }
          let top: VirtualEntry | undefined = entry;
          for (let depth = 0; top?.parentId; depth += 1) {
            expect(depth).toBeLessThan(entries.length);
            top = byId.get(top.parentId);
          }
          if (entry.kind === "file") {
            const blob = await db.blobs.get(entry.blobId);
            expect(blob?.bytes.length).toBe(entry.size);
            blobs.add(entry.blobId);
            if (entry.origin) blobs.add(entry.origin.initialBlobId);
          }
        }
        expect(new Set(await db.blobs.toCollection().primaryKeys())).toEqual(blobs);
        expect(await db.entries.where("volumeId").equals("dev").toArray()).toEqual(device);
      }),
      { numRuns: 60 },
    );
    // Otherwise the property could hold because every operation was refused.
    expect(succeeded.size).toBe(9);
  }, 60_000);
});
