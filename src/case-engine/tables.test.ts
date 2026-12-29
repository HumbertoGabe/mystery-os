import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import source from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import { createInvestigation, type Investigation } from "../services/evidence/investigation.ts";
import { createVfs } from "../services/vfs/vfs.ts";
import { openDatabase, type MysteryDatabase } from "../storage/database.ts";
import { createCases, type Cases } from "./cases.ts";
import type { RecordTable } from "./schemas.ts";
import { createTables, findRows, MAX_ROWS, type Tables } from "./tables.ts";

const ZONE = "America/Sao_Paulo";
const plates: RecordTable = {
  id: "tb-0001",
  title: "Veículos",
  description: "Teste",
  startsHidden: false,
  columns: [
    { label: "Placa", type: "text" },
    { label: "Dono", type: "text" },
    { label: "Visto em", type: "time" },
  ],
  rows: Array.from({ length: 12 }, (_, index) => ({
    id: `rw-00${String(index + 10)}`,
    cells: [`ABC-${String(index + 10)}`, index === 0 ? "José Um" : "Outro", "2026-03-01T14:00:00Z"],
  })),
};

describe("findRows", () => {
  const ids = (filters: string[]) => findRows(plates, filters, ZONE).rows.map(({ id }) => id);

  it("joins the fields, without accents or case", () => {
    expect(ids(["", "jose um", ""])).toEqual(["rw-0010"]);
    expect(ids(["abc-11", "", ""])).toEqual(["rw-0011"]);
    expect(ids(["abc-11", "jose", ""])).toEqual([]);
    // A time is searched as it is shown.
    expect(ids(["ABC-12", "", "01/03/2026, 11:00"])).toEqual(["rw-0012"]);
  });

  it("does not list everything", () => {
    expect(findRows(plates, ["", "", ""], ZONE)).toEqual({ rows: [], total: 0, isVague: true });
    expect(findRows(plates, ["ab", "", ""], ZONE).isVague).toBe(true);
    const many = findRows(plates, ["abc", "", ""], ZONE);
    expect(many).toEqual({ rows: [], total: 12, isVague: false });
    expect(findRows(plates, ["abc", "outro", ""], ZONE).rows).toHaveLength(0);
    expect(MAX_ROWS).toBe(10);
  });
});

const CASE = "smoke-case";
const own = structuredClone(source);
own.tables = [
  plates,
  { ...plates, id: "tb-0002", startsHidden: true, rows: [{ id: "rw-0100", cells: ["X", "Y", ""] }] },
  {
    id: "tb-0003",
    deviceId: "dev-0002",
    title: "Histórico",
    description: "Teste",
    startsHidden: false,
    columns: [{ label: "Endereço", type: "address" }],
    rows: [{ id: "rw-0200", cells: ["paginas.example"] }],
  },
];
own.rules = [
  {
    id: "r-0001",
    when: { type: "opened", targetId: "rw-0010" },
    then: [
      { type: "revealTable", tableId: "tb-0002" },
      { type: "addDevice", deviceId: "dev-0002" },
    ],
  },
];
const packed = await buildCase(own, { kdfIterations: 1 });

describe("tables", () => {
  let count = 0;
  let db: MysteryDatabase;
  let cases: Cases;
  let tables: Tables;
  let investigation: Investigation;

  beforeEach(async () => {
    count += 1;
    db = openDatabase(`tables-${String(count)}`);
    cases = createCases(db);
    tables = createTables(db);
    investigation = createInvestigation(db, createVfs(db), { take: () => 0 });
    await cases.importPackage(packed);
    await cases.open(CASE);
  });

  it("shows only what was received, and rows of the archive only when found", async () => {
    const archive = await tables.archive(CASE);
    expect(archive.map(({ id }) => id)).toEqual(["tb-0001"]);
    expect(archive[0]).not.toHaveProperty("rows");
    expect(await tables.traces(CASE)).toEqual([]);
    expect((await cases.active())?.features).toContain("archive");
    expect((await cases.active())?.features).not.toContain("traces");
    expect(await tables.find(CASE, "tb-0002", ["X", "", ""])).toBeNull();

    expect((await investigation.collectMessage(CASE, "rw-0010")).ok).toBe(false);
    await investigation.openedMessages(CASE, ["rw-0010"]);
    expect(await tables.archive(CASE)).toHaveLength(2);
    // Shorter than three letters, but the whole of what is written there.
    expect((await tables.find(CASE, "tb-0002", ["x", "", ""]))?.rows).toHaveLength(1);
    expect(await tables.traces(CASE)).toMatchObject([
      { id: "tb-0003", deviceName: "Pen drive de teste", rows: [{ id: "rw-0200" }] },
    ]);
    expect((await cases.active())?.notices.map(({ title }) => title)).toContain(
      "Novo registro no arquivo",
    );
  });

  it("keeps rows as evidence, from the archive or from a device", async () => {
    await investigation.openedMessages(CASE, ["rw-0010"]);
    const one = await investigation.collectMessage(CASE, "rw-0010");
    const other = await investigation.collectMessage(CASE, "rw-0200");
    if (!one.ok || !other.ok) throw new Error();
    expect(one.value.evidence.title).toBe("Veículos: ABC-10, José Um, 01/03/2026, 11:00");
    expect((await investigation.custody(one.value.evidence.id))?.deviceName).toBe(
      "Arquivo policial",
    );
    expect((await investigation.custody(other.value.evidence.id))?.deviceName).toBe(
      "Pen drive de teste",
    );
  });
});
