import "fake-indexeddb/auto";
import * as fc from "fast-check";
import { beforeEach, describe, expect, it } from "vitest";
import source from "../../fixtures/smoke-case/source.ts";
import { buildCase } from "../../tools/case-builder/build.ts";
import { openDatabase, type MysteryDatabase } from "../storage/database.ts";
import { createCases, type Cases } from "./cases.ts";
import { createSheets, groupSize, SHEET_GROUP, type Sheets } from "./sheets.ts";

const CASE = "smoke-case";
const names = ["o-0101", "o-0102", "o-0103", "o-0104", "o-0105"];
const own = structuredClone(source);
own.rules = [
  {
    id: "r-0001",
    when: { type: "identified", count: 3 },
    then: [{ type: "revealSheet", sheetId: "sh-0006" }],
  },
];
own.sheets = {
  lists: [
    { id: "li-0001", label: "Nome", options: names.map((id) => ({ id, label: `Nome ${id}` })) },
    {
      id: "li-0002",
      label: "Papel",
      options: [
        { id: "o-0201", label: "Papel um" },
        { id: "o-0202", label: "Papel dois" },
      ],
    },
  ],
  sheets: [1, 2, 3, 4, 5, 6].map((number) => ({
    id: `sh-000${String(number)}`,
    title: `Pessoa ${String(number)}`,
    startsHidden: number === 6,
    needsFacts: [],
    answers: [names[number % 5] ?? "", "o-0201"],
  })),
};
const packed = await buildCase(own, { kdfIterations: 1 });

let count = 0;
let db: MysteryDatabase;
let cases: Cases;
let sheets: Sheets;

beforeEach(async () => {
  count += 1;
  db = openDatabase(`sheets-${String(count)}`);
  cases = createCases(db);
  sheets = createSheets(db, { take: () => 0 });
  await cases.importPackage(packed);
  await cases.open(CASE);
});

const fill = async (number: number, isRight = true) => {
  const id = `sh-000${String(number)}`;
  await sheets.choose(CASE, id, 0, names[(number + (isRight ? 0 : 1)) % 5] ?? "");
  return sheets.choose(CASE, id, 1, "o-0201");
};
const confirmed = async () =>
  (await sheets.list(CASE))?.sheets.filter(({ isConfirmed }) => isConfirmed).map(({ id }) => id);

describe("groupSize", () => {
  it("never leaves a last group small enough to guess", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 60 }), (total) => {
        let left = total;
        while (left > 0) {
          const size = groupSize(left);
          expect(size).toBeGreaterThanOrEqual(Math.min(total, SHEET_GROUP));
          left -= size;
        }
        expect(left).toBe(0);
      }),
    );
  });
});

describe("sheets", () => {
  it("shows only what the player received, and never the answers", async () => {
    const shown = await sheets.list(CASE);
    expect(shown?.sheets).toHaveLength(5);
    expect(shown).toMatchObject({ nextGroup: 3, confirmed: 0 });
    expect(JSON.stringify(shown)).not.toMatch(/salt|digest/);
  });

  it("confirms three together, and says nothing before", async () => {
    expect(await fill(1)).toEqual([]);
    expect(await fill(2)).toEqual([]);
    expect(await fill(3, false)).toEqual([]);
    expect(await confirmed()).toEqual([]);
    expect(await fill(4)).toEqual(["sh-0001", "sh-0002", "sh-0004"]);
    expect(await confirmed()).toEqual(["sh-0001", "sh-0002", "sh-0004"]);
    const active = await cases.active();
    expect(active?.notices.map(({ title }) => title)).toEqual(["Fichas confirmadas", "Nova ficha"]);
  });

  it("asks for all of the last ones, and keeps the confirmed ones as they are", async () => {
    for (const number of [1, 2, 4]) await fill(number);
    await sheets.choose(CASE, "sh-0001", 0, null);
    expect(await confirmed()).toHaveLength(3);
    await fill(3);
    expect(await fill(5)).toEqual([]);
    expect(await fill(6)).toEqual(["sh-0003", "sh-0005", "sh-0006"]);
  });

  it("ignores what is not a sheet, a list or an option, and a case that is over", async () => {
    expect(await sheets.choose(CASE, "sh-0006", 0, names[0] ?? "")).toEqual([]);
    expect(await sheets.choose(CASE, "sh-0001", 7, names[0] ?? "")).toEqual([]);
    expect(await sheets.choose(CASE, "sh-0001", 0, "o-9999")).toEqual([]);
    expect((await sheets.list(CASE))?.sheets[0]?.choices).toEqual([null, null]);
    await db.progress.update(CASE, { status: "closed" });
    await fill(1);
    expect((await sheets.list(CASE))?.sheets[0]?.choices).toEqual([null, null]);
  });

  it("is absent in a case without sheets", async () => {
    const other = openDatabase(`sheets-none-${String(count)}`);
    const otherCases = createCases(other);
    const plain = structuredClone(source);
    delete plain.sheets;
    delete plain.interviews;
    plain.rules = [];
    await otherCases.importPackage(await buildCase(plain, { kdfIterations: 1 }));
    await otherCases.open(CASE);
    expect(await createSheets(other, { take: () => 0 }).list(CASE)).toBeNull();
    expect((await otherCases.active())?.features).toEqual([]);
  });
});
