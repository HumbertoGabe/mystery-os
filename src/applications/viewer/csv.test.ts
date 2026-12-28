import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { compareCells, parseCsv } from "./csv.ts";

describe("parseCsv", () => {
  it("reads quotes, line breaks inside cells and uneven rows", () => {
    expect(parseCsv('a,b,c\r\n"x, ""y""","1\n2"\n3,4,5,6\n')).toEqual([
      ["a", "b", "c", ""],
      ['x, "y"', "1\n2", "", ""],
      ["3", "4", "5", "6"],
    ]);
  });

  it.each([
    ["data;valor\n01/02/2026;1.234,56", ["data", "valor"]],
    ["a\tb\n1\t2", ["a", "b"]],
    ['"a;b",c\n1,2', ["a;b", "c"]],
    ["\ufeffa,b\n1,2", ["a", "b"]],
    ["só uma coluna\n1", ["só uma coluna"]],
  ])("detects the delimiter of %j", (text, header) => {
    expect(parseCsv(text)[0]).toEqual(header);
  });

  it("handles empty text", () => {
    expect(parseCsv("")).toEqual([]);
  });

  it("returns what was written, for any table and delimiter", async () => {
    const cell = fc.string({ unit: fc.constantFrom("a", "é", '"', ",", ";", "\t", "\n", " ") });
    const table = fc
      .integer({ min: 1, max: 4 })
      .chain((width) => fc.array(fc.array(cell, { minLength: width, maxLength: width }), { minLength: 1 }));
    await fc.assert(
      fc.property(table, fc.constantFrom(",", ";", "\t"), (rows, delimiter) => {
        const text = rows
          .map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(delimiter))
          .join("\r\n");
        expect(parseCsv(text, delimiter)).toEqual(rows);
      }),
    );
  });
});

describe("compareCells", () => {
  it.each([
    [["10", "9", "-1"], ["-1", "9", "10"]],
    [["R$ 1.234,56", "R$ 99,90", "R$ 1.000"], ["R$ 99,90", "R$ 1.000", "R$ 1.234,56"]],
    [["1,234.56", "99.9"], ["99.9", "1,234.56"]],
    [["02/01/2026", "31/12/2025", "02/01/2026 08:00"], ["31/12/2025", "02/01/2026", "02/01/2026 08:00"]],
    [["2026-01-02", "2025-12-31"], ["2025-12-31", "2026-01-02"]],
    [["item 10", "Item 2", "água"], ["água", "Item 2", "item 10"]],
  ])("sorts %j", (cells, expected) => {
    expect([...cells].sort(compareCells)).toEqual(expected);
  });
});
