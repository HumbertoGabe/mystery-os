import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { plain } from "../../fixtures/smoke-case/plain.ts";
import source from "../../fixtures/smoke-case/source.ts";
import { createInvestigation } from "../services/evidence/investigation.ts";
import { createVfs, type Vfs } from "../services/vfs/vfs.ts";
import { openDatabase, WORKSTATION, type MysteryDatabase } from "../storage/database.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import { caseFolderId, createCases, type Cases } from "./cases.ts";

let db: MysteryDatabase;
let vfs: Vfs;
let cases: Cases;
let count = 0;
const packed = await buildCase(source, { kdfIterations: 1 });
const newer = await buildCase(
  { ...source, manifest: { ...source.manifest, version: "9.0.0" } },
  { kdfIterations: 1 },
);

beforeEach(() => {
  count += 1;
  db = openDatabase(`cases-${String(count)}`);
  vfs = createVfs(db);
  cases = createCases(db);
});

afterEach(async () => {
  await db.delete();
});

async function snapshot() {
  const tables = db.tables;
  return Promise.all(tables.map((table) => table.toArray()));
}

async function mounted() {
  const volumes = await vfs.volumes();
  return volumes.ok ? volumes.value.map(({ id }) => id) : [];
}

async function idAt(volumeId: string, path: string) {
  const entry = await vfs.resolvePath(volumeId, path);
  if (!entry.ok) throw new Error(entry.error.code);
  return entry.value.id;
}

const device = "smoke-case:vol-0001";

describe("importing", () => {
  it("installs a case without mounting anything", async () => {
    expect(await cases.importPackage(packed)).toMatchObject({ ok: true, value: "smoke-case" });
    expect(await cases.list()).toMatchObject([{ id: "smoke-case", status: "new", isActive: false }]);
    expect(await mounted()).toEqual([WORKSTATION.volumeId]);
  });

  it.each([
    ["invalid", new Uint8Array(10), "NOT_A_PACKAGE"],
    ["truncated", packed.slice(0, -100), "NOT_A_PACKAGE"],
  ])("leaves nothing stored after a package that is %s", async (_name, bytes, code) => {
    await db.open();
    const before = await snapshot();
    expect(await cases.importPackage(bytes)).toMatchObject({ ok: false, error: { code } });
    expect(await snapshot()).toEqual(before);
  });

  it("leaves nothing stored when the disk fills halfway", async () => {
    await db.open();
    const before = await snapshot();
    let written = 0;
    db.blobs.hook("creating", () => {
      written += 1;
      if (written === 3) throw new DOMException("full", "QuotaExceededError");
    });
    expect(await cases.importPackage(packed)).toMatchObject({
      ok: false,
      error: { code: "QUOTA_EXCEEDED" },
    });
    expect(await snapshot()).toEqual(before);
  });

  it("refuses the same version twice", async () => {
    await cases.importPackage(packed);
    expect(await cases.importPackage(packed)).toMatchObject({
      ok: false,
      error: { code: "ALREADY_INSTALLED" },
    });
  });
});

describe("opening", () => {
  it("mounts the initial devices only, read-only and in their time zone", async () => {
    await cases.importPackage(packed);
    await cases.open("smoke-case");
    expect((await mounted()).sort()).toEqual([device, WORKSTATION.volumeId]);
    const volumes = await vfs.volumes();
    expect(volumes.ok && volumes.value.find(({ id }) => id === device)).toMatchObject({
      name: "Notebook de teste",
      access: "read",
      timeZone: "America/Manaus",
    });
    const read = await vfs.read(await idAt(device, "/Documentos/leia-me.txt"));
    expect(read.ok && new TextDecoder().decode(read.value)).toBe("Arquivo de texto de teste.\n");
    expect(await cases.list()).toMatchObject([{ status: "active", isActive: true }]);
  });

  it("tells the kinds of the devices only after they are received", async () => {
    await cases.importPackage(packed);
    expect(await cases.list()).toMatchObject([{ status: "new", deviceKinds: [] }]);
    await cases.open("smoke-case");
    expect(await cases.list()).toMatchObject([{ deviceKinds: ["laptop"] }]);
  });

  it("creates a protected folder for the case and keeps it on a second opening", async () => {
    await cases.importPackage(packed);
    await cases.open("smoke-case");
    const folderId = caseFolderId("smoke-case");
    await vfs.createDirectory(folderId, "minha");
    await cases.open("smoke-case");
    expect(await idAt(WORKSTATION.volumeId, "/Casos/Caso de teste/minha")).toBeTruthy();
    expect(await vfs.trash(folderId)).toMatchObject({ error: { code: "INVALID_MOVE" } });
  });
});

describe("two cases", () => {
  const SECOND = "second-case";
  const text = new TextEncoder().encode("\n# Placa do carro\nresto");

  beforeEach(async () => {
    const second = await buildCase(
      { ...source, manifest: { ...source.manifest, id: SECOND, title: "Segundo caso" } },
      { kdfIterations: 1 },
    );
    await cases.importPackage(packed);
    await cases.importPackage(second);
    await cases.open("smoke-case");
    const note = await vfs.createFile(caseFolderId("smoke-case"), "a.txt", text);
    const deleted = await vfs.createFile(caseFolderId("smoke-case"), "b.txt", text);
    if (!note.ok || !deleted.ok) throw new Error("no note");
    await vfs.trash(deleted.value.id);
    await vfs.createFile(WORKSTATION.documentsId, "minha.txt", text);
  });

  const visibleFolders = async () => {
    const folders = await vfs.list(WORKSTATION.casesId);
    return folders.ok ? folders.value.filter(({ isHidden }) => !isHidden).map(({ id }) => id) : [];
  };
  const found = async () => {
    const files = await vfs.search([WORKSTATION.volumeId], ".txt");
    return files.ok ? files.value.map(({ name }) => name).sort() : [];
  };
  const trashed = async () => {
    const items = await vfs.listTrash();
    return items.ok ? items.value.map(({ entry }) => entry.name) : [];
  };
  const notes = async () => {
    const listed = await createInvestigation(db, vfs, { take: () => 0 }).notes();
    return listed.map(({ name, isOfCase, title }) => [name, isOfCase, title]);
  };

  it("keeps the folder, trash and notes of each one apart", async () => {
    expect(await visibleFolders()).toEqual([caseFolderId("smoke-case")]);
    expect(await found()).toEqual(["a.txt", "minha.txt"]);
    expect(await trashed()).toEqual(["b.txt"]);
    expect(await notes()).toEqual([
      ["a.txt", true, "Placa do carro"],
      ["minha.txt", false, "Placa do carro"],
    ]);

    await cases.open(SECOND);
    expect(await visibleFolders()).toEqual([caseFolderId(SECOND)]);
    expect(await found()).toEqual(["minha.txt"]);
    expect(await trashed()).toEqual([]);
    expect(await notes()).toEqual([["minha.txt", false, "Placa do carro"]]);

    await cases.open("smoke-case");
    expect(await found()).toEqual(["a.txt", "minha.txt"]);
    expect(await trashed()).toEqual(["b.txt"]);
  });

  it("shows everything when no case is open", async () => {
    await cases.open(SECOND);
    await cases.reset(SECOND);
    expect(await visibleFolders()).toEqual([caseFolderId("smoke-case")]);
    expect(await trashed()).toEqual(["b.txt"]);
  });

  it("separates folders made before they were kept apart", async () => {
    await cases.open(SECOND);
    await db.entries.where("parentId").equals(WORKSTATION.casesId).modify({ isHidden: false });
    await cases.mount();
    expect(await visibleFolders()).toEqual([caseFolderId(SECOND)]);
  });
});

describe("resetting", () => {
  it("restores the state right after importing", async () => {
    await cases.importPackage(packed);
    const before = await snapshot();
    await cases.open("smoke-case");
    const folderId = caseFolderId("smoke-case");
    const directory = await vfs.createDirectory(folderId, "minha");
    if (!directory.ok) throw new Error();
    const fileId = await idAt(device, "/Documentos/leia-me.txt");
    await vfs.copy(fileId, directory.value.id);
    const second = await vfs.copy(fileId, folderId);
    if (second.ok) await vfs.trash(second.value.id);
    await cases.reset("smoke-case");
    expect(await snapshot()).toEqual(before);
  });

  it("keeps notes outside the case folder", async () => {
    await cases.importPackage(packed);
    await cases.open("smoke-case");
    await vfs.createFile(WORKSTATION.documentsId, "minha nota.txt", new Uint8Array(1));
    await cases.reset("smoke-case");
    expect(await idAt(WORKSTATION.volumeId, "/Documentos/minha nota.txt")).toBeTruthy();
  });
});

describe("removing", () => {
  it("leaves nothing of the case, and lets it be installed again", async () => {
    await db.open();
    const before = await snapshot();
    await cases.importPackage(packed);
    const fresh = await cases.list();
    await cases.open("smoke-case");
    const folderId = caseFolderId("smoke-case");
    const fileId = await idAt(device, "/Documentos/leia-me.txt");
    await vfs.copy(fileId, folderId);
    const second = await vfs.copy(fileId, folderId);
    if (second.ok) await vfs.trash(second.value.id);
    await createInvestigation(db, vfs, { take: () => 0 }).collect(fileId);

    await cases.remove("smoke-case");
    expect(await snapshot()).toEqual(before);
    await cases.remove("smoke-case");
    expect(await snapshot()).toEqual(before);

    expect(await cases.importPackage(packed)).toMatchObject({ ok: true });
    expect(await cases.list()).toEqual(fresh);
  });

  it("keeps copies outside the case folder", async () => {
    await cases.importPackage(packed);
    await cases.open("smoke-case");
    const copy = await vfs.copy(
      await idAt(device, "/Documentos/leia-me.txt"),
      WORKSTATION.documentsId,
    );
    await cases.remove("smoke-case");
    const read = copy.ok && (await vfs.read(copy.value.id));
    expect(read && read.ok && new TextDecoder().decode(read.value)).toBe(
      "Arquivo de texto de teste.\n",
    );
  });

  it("does not touch the case that is open", async () => {
    const second = await buildCase(
      { ...source, manifest: { ...source.manifest, id: "second-case", title: "Segundo caso" } },
      { kdfIterations: 1 },
    );
    await cases.importPackage(second);
    await cases.open("second-case");
    const before = await snapshot();
    await cases.importPackage(packed);
    await cases.remove("smoke-case");
    expect(await snapshot()).toEqual(before);
  });
});

describe("updating", () => {
  it("keeps progress and copies when every item still exists", async () => {
    await cases.importPackage(packed);
    await cases.open("smoke-case");
    const copy = await vfs.copy(
      await idAt(device, "/Documentos/leia-me.txt"),
      caseFolderId("smoke-case"),
    );
    expect(await cases.importPackage(newer)).toMatchObject({ ok: true });
    expect(await cases.list()).toMatchObject([{ version: "9.0.0", status: "active", isActive: true }]);
    expect(await mounted()).toContain(device);
    const read = copy.ok && (await vfs.read(copy.value.id));
    expect(read && read.ok).toBe(true);
  });

  it("goes back to an older version only when asked to", async () => {
    await cases.importPackage(newer);
    expect(await cases.importPackage(packed, { onlyIfNewer: true })).toMatchObject({
      error: { code: "ALREADY_INSTALLED", detail: "smoke-case" },
    });
    expect(await cases.list()).toMatchObject([{ version: "9.0.0" }]);
    expect(await cases.importPackage(packed)).toMatchObject({ ok: true });
    expect(await cases.importPackage(newer, { onlyIfNewer: true })).toMatchObject({ ok: true });
  });

  it("asks before resetting when an item in use disappeared", async () => {
    await cases.importPackage(packed);
    await cases.open("smoke-case");
    await vfs.copy(await idAt(device, "/Documentos"), caseFolderId("smoke-case"));
    const [laptop, usb] = plain(source).devices;
    if (!laptop || !usb) throw new Error();
    const without = await buildCase(
      {
        ...plain(source),
        manifest: { ...source.manifest, version: "10.0.0" },
        questions: [],
        rules: [],
        hints: [],
        mail: [],
        conversations: [],
        endings: [],
        revelations: [],
        devices: [
          { ...laptop, volumes: laptop.volumes.map((volume) => ({ ...volume, children: [] })) },
          usb,
        ],
      },
      { kdfIterations: 1 },
    );
    const before = await snapshot();
    expect(await cases.importPackage(without)).toMatchObject({
      ok: false,
      error: { code: "RESET_REQUIRED" },
    });
    expect(await snapshot()).toEqual(before);
    expect(await cases.importPackage(without, { allowsReset: true })).toMatchObject({ ok: true });
    expect(await cases.list()).toMatchObject([{ version: "10.0.0", status: "new" }]);
  });
});

describe("database upgrade", () => {
  it("keeps files saved by the first version", async () => {
    const name = `old-${String(count)}`;
    const old = new Dexie(name);
    old.version(1).stores({
      volumes: "id",
      entries: "id, volumeId, parentId, &[parentId+name], blobId, origin.initialBlobId",
      blobs: "id",
      trash: "entryId",
    });
    const base = { volumeId: "workstation", kind: "directory", isHidden: false };
    await old.table("volumes").add({
      id: "workstation",
      name: "Estação de trabalho",
      access: "read-write",
      rootId: "ws-root",
    });
    await old.table("entries").bulkAdd([
      { ...base, id: "ws-root", parentId: null, name: "" },
      { ...base, id: "mine", parentId: "ws-root", name: "Casos" },
    ]);
    old.close();

    const upgraded = openDatabase(name);
    const volumes = await createVfs(upgraded).volumes();
    expect(volumes.ok && volumes.value).toHaveLength(1);
    expect(await upgraded.entries.get("mine")).toMatchObject({ name: "Casos (2)" });
    expect(await upgraded.entries.get(WORKSTATION.casesId)).toMatchObject({ name: "Casos" });
    await upgraded.delete();
  });

  it("completes progress saved by the second version", async () => {
    const name = `second-${String(count)}`;
    const old = new Dexie(name);
    old.version(2).stores({
      volumes: "id, caseId",
      entries: "id, volumeId, parentId, &[parentId+name], blobId, origin.initialBlobId",
      blobs: "id",
      trash: "entryId",
      cases: "id",
      progress: "caseId",
      settings: "key",
    });
    const progress = { caseId: "x", status: "active", revealedDeviceIds: ["dev-1"] };
    await old.table("progress").add(progress);
    old.close();

    const upgraded = openDatabase(name);
    expect(await upgraded.progress.get("x")).toEqual({
      ...progress,
      revealedQuestionIds: [],
      investigationMs: 0,
      lastSequence: 0,
      lastEvidenceNumber: 0,
      firedRuleIds: [],
      flags: {},
      openedIds: [],
      unlockedIds: [],
      notices: [],
      inboxIds: [],
      hintsGiven: [],
    });
    await upgraded.delete();
  });
});
