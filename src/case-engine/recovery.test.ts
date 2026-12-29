import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import fixture from "../../fixtures/smoke-case/source.ts";
import { plain } from "../../fixtures/smoke-case/plain.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import { createInvestigation, type Investigation } from "../services/evidence/investigation.ts";
import { decodeText } from "../shared/text.ts";
import { createVfs, type Vfs } from "../services/vfs/vfs.ts";
import { openDatabase, type MysteryDatabase } from "../storage/database.ts";
import { createCases, type Cases } from "./cases.ts";
import { createRecovery, joinPieces, type Recovery } from "./recovery.ts";

const CASE = "smoke-case";
const own = plain(fixture);
const base = { deviceId: "dev-0001", path: "Documentos", deletedAt: "2026-03-01T10:00:00Z" };
own.deleted = [
  { ...base, id: "f-0300", name: "ordem.txt", pieces: ["um ", "dois ", "três"], order: [2, 0, 1] },
  { ...base, id: "f-0301", name: "falta.txt", pieces: ["antes ", { lost: 3 }, " depois"] },
  { ...base, id: "f-0302", name: "pacote.zip", pieces: [{ zip: { "a.txt": "dentro" } }] },
  { ...base, id: "f-0303", deviceId: "dev-0002", name: "outro.txt", pieces: ["x"] },
];
own.rules = [
  {
    id: "r-0001",
    when: { type: "evidenceSaved", targetId: "f-0300" },
    then: [{ type: "addDevice", deviceId: "dev-0002" }],
  },
];
const packed = await buildCase(own, { kdfIterations: 1 });

it("joins every piece once", () => {
  const pieces = [btoa("a"), btoa("b")];
  expect(decodeText(joinPieces({ pieces }, [1, 0]) ?? new Uint8Array())).toBe("ba");
  for (const order of [[], [0], [0, 0], [0, 2], [0, 1, 1]]) {
    expect(joinPieces({ pieces }, order)).toBeNull();
  }
});

it("refuses an order that says nothing, and pieces nobody can read", async () => {
  const change = (pieces: NonNullable<typeof own.deleted>[number]["pieces"], order: number[]) =>
    buildCase(
      { ...own, rules: [], deleted: [{ ...base, id: "f-0300", name: "a.txt", pieces, order }] },
      { kdfIterations: 1 },
    );
  await expect(change(["a", "b"], [0, 1])).rejects.toThrow("f-0300");
  await expect(change(["a", "b"], [1, 1])).rejects.toThrow("f-0300");
  await expect(change(["a", new Uint8Array([255])], [1, 0])).rejects.toThrow("f-0300");
});

describe("recovery", () => {
  let count = 0;
  let db: MysteryDatabase;
  let vfs: Vfs;
  let cases: Cases;
  let recovery: Recovery;
  let investigation: Investigation;

  beforeEach(async () => {
    count += 1;
    db = openDatabase(`recovery-${String(count)}`);
    vfs = createVfs(db);
    cases = createCases(db);
    recovery = createRecovery(db);
    investigation = createInvestigation(db, vfs, { take: () => 0 });
    await cases.importPackage(packed);
    await cases.open(CASE);
  });

  it("lists what the received devices lost, and nothing about the right order", async () => {
    const list = await recovery.list(CASE);
    expect(list.map(({ id }) => id)).toEqual(["f-0300", "f-0301", "f-0302"]);
    expect(list[0]).toMatchObject({ pieces: ["três", "um ", "dois "], isRecovered: false });
    expect(list[1]).toMatchObject({ lostBytes: 3 });
    expect(list[1]).not.toHaveProperty("pieces");
    expect((await cases.active())?.features).toContain("deleted");
    const found = await vfs.search(["smoke-case:vol-0001"], "ordem");
    expect(found.ok && found.value).toEqual([]);
  });

  it("recovers only in the right order, as an item of its device", async () => {
    expect(await investigation.recover(CASE, "f-0300", [0, 1, 2])).toEqual({
      ok: false,
      error: { code: "WRONG_ORDER" },
    });
    const file = await investigation.recover(CASE, "f-0300", [1, 2, 0]);
    if (!file.ok) throw new Error(file.error.code);
    const bytes = await vfs.read(file.value.id);
    expect(bytes.ok && decodeText(bytes.value)).toBe("um dois três");
    expect((await recovery.list(CASE))[0]?.isRecovered).toBe(true);

    const saved = await investigation.collect(file.value.id);
    if (!saved.ok) throw new Error(saved.error.code);
    expect(saved.value.evidence).toMatchObject({
      title: "ordem.txt",
      source: { itemId: "f-0300", deviceId: "dev-0001" },
    });
    const custody = await investigation.custody(saved.value.evidence.id);
    expect(custody?.deviceName).toBe("Notebook de teste");
    expect(custody?.log.map(({ action }) => action)).toEqual(["recovered", "collected", "hashed"]);
    expect(await recovery.list(CASE)).toHaveLength(4);
  });

  it("marks what is gone, and keeps the origin of what comes out", async () => {
    const partial = await investigation.recover(CASE, "f-0301", [0]);
    if (!partial.ok) throw new Error();
    const bytes = await vfs.read(partial.value.id);
    expect(bytes.ok && decodeText(bytes.value)).toBe("antes ▒▒▒ depois");

    const archive = await investigation.recover(CASE, "f-0302", [0]);
    if (!archive.ok) throw new Error();
    const directory = await investigation.extract(archive.value.id);
    if (!directory.ok) throw new Error();
    const inside = await vfs.list(directory.value.id);
    const saved = await investigation.collect((inside.ok && inside.value[0]?.id) || "");
    if (!saved.ok) throw new Error(saved.error.code);
    expect(saved.value.evidence.source.deviceId).toBe("dev-0001");
    const custody = await investigation.custody(saved.value.evidence.id);
    expect(custody?.chain.map(({ name }) => name)).toEqual(["pacote.zip", "a.txt"]);
  });

  it("gives nothing from a device that did not arrive", async () => {
    expect(await investigation.recover(CASE, "f-0303", [0])).toEqual({
      ok: false,
      error: { code: "NO_ORIGIN" },
    });
  });

  it("keeps what was recovered after a new version of the case", async () => {
    await investigation.recover(CASE, "f-0301", [0]);
    const next = structuredClone(own);
    next.manifest.version = "9.0.0";
    const result = await cases.importPackage(await buildCase(next, { kdfIterations: 1 }));
    expect(result.ok).toBe(true);
    expect((await recovery.list(CASE))[1]?.isRecovered).toBe(true);
  });
});
