import "fake-indexeddb/auto";
import { unzipSync, zipSync } from "fflate";
import { beforeEach, describe, expect, it } from "vitest";
import source from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import { createCases, type Cases } from "../case-engine/cases.ts";
import { createReports } from "../case-engine/reports.ts";
import { writeDiagnostics } from "../services/diagnostics/diagnostics.ts";
import { createInvestigation } from "../services/evidence/investigation.ts";
import {
  changePreferences,
  defaultPreferences,
  readPreferences,
} from "../services/settings/preferences.ts";
import { createVfs } from "../services/vfs/vfs.ts";
import { installedSize, readBackup, restoreBackup, writeBackup } from "./backup.ts";
import { openDatabase, WORKSTATION, type MysteryDatabase } from "./database.ts";

const CASE = "smoke-case";
const packed = await buildCase(source, { kdfIterations: 1 });
let count = 0;

async function newDatabase(): Promise<MysteryDatabase> {
  count += 1;
  const db = openDatabase(`backup-${String(count)}`);
  await db.open();
  return db;
}

async function contents(db: MysteryDatabase) {
  const rows: Record<string, unknown> = {};
  for (const table of db.tables) rows[table.name] = await table.toArray();
  return rows;
}

const services = (db: MysteryDatabase) => {
  const vfs = createVfs(db);
  const clock = { take: () => 5 };
  return { vfs, investigation: createInvestigation(db, vfs, clock), reports: createReports(db, clock) };
};

let db: MysteryDatabase;
let cases: Cases;

/** A player halfway through: a note, a changed copy, evidence, an answer and trash. */
beforeEach(async () => {
  db = await newDatabase();
  cases = createCases(db);
  await cases.importPackage(packed);
  await cases.open(CASE);
  const { vfs, investigation, reports } = services(db);
  const text = (value: string) => new TextEncoder().encode(value);
  await vfs.createFile(WORKSTATION.documentsId, "nota.txt", text("Suspeito: João"));
  const copy = await investigation.copy(`${CASE}:f-0002`, WORKSTATION.documentsId, "cópia.txt");
  if (!copy.ok) throw new Error(copy.error.code);
  await vfs.write(copy.value.id, text("mudou"));
  const old = await vfs.createFile(WORKSTATION.documentsId, "velho.txt", text("x"));
  if (old.ok) await vfs.trash(old.value.id);
  await investigation.collect(`${CASE}:f-0006`);
  await investigation.addPassword(CASE, "aguia");
  await reports.saveAnswer({
    caseId: CASE,
    questionId: "q-0001",
    answer: "o-0002",
    explanation: "Porque sim",
    evidenceIds: [],
  });
  await changePreferences(db, { accent: "rose" });
});

async function backup(from: MysteryDatabase, hasCases: boolean) {
  const read = await readBackup(await writeBackup(from, { hasCases }), from.verno);
  if (!read.ok) throw new Error(read.error);
  return read.value;
}

describe("backup", () => {
  it("restores everything in a clean browser", async () => {
    const other = await newDatabase();
    await restoreBackup(other, await backup(db, true));
    expect(await contents(other)).toEqual(await contents(db));
  });

  it("goes on after the case is imported again, when it was left out", async () => {
    const other = await newDatabase();
    const small = await backup(db, false);
    await restoreBackup(other, small);
    expect(await other.cases.count()).toBe(0);
    expect(JSON.stringify(small.tables)).not.toContain("Pen drive de teste");

    expect(await createCases(other).importPackage(packed)).toMatchObject({ ok: true });
    const { reports, investigation, vfs } = services(other);
    expect(await createCases(other).active()).toMatchObject({ id: CASE, status: "active" });
    expect((await vfs.volumes()).ok && (await vfs.volumes())).toMatchObject({ value: { length: 2 } });
    expect((await reports.draft(CASE))?.answers).toMatchObject([{ answer: "o-0002" }]);
    expect(await investigation.list(CASE)).toHaveLength(1);
    // The changed copy still knows its original.
    const copy = await other.entries.filter(({ name }) => name === "cópia.txt").first();
    expect(await investigation.collect(copy?.id ?? "")).toMatchObject({ value: { isModified: true } });
  });

  it("keeps the installed cases when the backup has none", async () => {
    const small = await backup(db, false);
    const before = await contents(db);
    await cases.reset(CASE);
    await restoreBackup(db, small);
    const after = await contents(db);
    for (const name of ["cases", "volumes", "entries", "evidence", "answers", "blobs"]) {
      expect(after[name]).toEqual(before[name]);
    }
  });

  it("hides the content of the cases, and knows their size", async () => {
    const file = await writeBackup(db, { hasCases: true });
    const readable = new TextDecoder("latin1").decode(file);
    for (const secret of ["AB-1234", "leia-me", "Suspeito"]) expect(readable).not.toContain(secret);
    expect(await installedSize(db)).toBeGreaterThan(1000);
  });

  it("refuses other files, damage and newer versions", async () => {
    const good = await writeBackup(db, { hasCases: true });
    const parts = unzipSync(good);
    const content = parts["content.bin"] ?? new Uint8Array();
    content[50] = (content[50] ?? 0) ^ 1;
    expect(await readBackup(zipSync(parts), db.verno)).toMatchObject({ error: "DAMAGED_BACKUP" });
    expect(await readBackup(good, db.verno - 1)).toMatchObject({ error: "NEWER_BACKUP" });
    expect(await readBackup(good.slice(0, -40), db.verno)).toMatchObject({ error: "NOT_A_BACKUP" });
    expect(await readBackup(packed, db.verno)).toMatchObject({ error: "NOT_A_BACKUP" });
  });

  it("changes nothing when restoring fails halfway", async () => {
    const good = await backup(db, true);
    const before = await contents(db);
    const [first] = good.tables.reports.concat(good.tables.evidence);
    if (!first) throw new Error();
    good.tables.evidence.push(first);
    await expect(restoreBackup(db, good)).rejects.toThrow();
    expect(await contents(db)).toEqual(before);
  });
});

describe("preferences", () => {
  it("keeps what is valid, and replaces what is not", async () => {
    expect(await readPreferences(await newDatabase())).toEqual(defaultPreferences);
    await db.settings.put({ key: "preferences", value: '{"accent":"teal","scale":7}' });
    expect(await readPreferences(db)).toEqual({ ...defaultPreferences, accent: "teal" });
    await db.settings.put({ key: "preferences", value: "{" });
    expect(await readPreferences(db)).toEqual(defaultPreferences);
  });
});

it("the diagnostics have events, and nothing that the player or the case wrote", async () => {
  const text = await writeDiagnostics(db, {
    gameVersion: "test",
    userAgent: "test",
    isPersisted: null,
    errors: [],
  });
  expect(JSON.parse(text)).toMatchObject({
    cases: [{ id: CASE, status: "active", events: [{ itemId: "f-0002" }, {}, {}] }],
  });
  for (const secret of ["Caso de teste", "foto", "leia-me", "João", "aguia", "Porque", "o-0002"]) {
    expect(text).not.toContain(secret);
  }
});
