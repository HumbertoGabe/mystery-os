import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { compareTexts, firstDifference, type DiffRow } from "./compare.ts";

const side = (rows: DiffRow[] | null, which: "left" | "right") =>
  (rows ?? []).flatMap((row) => (row[which] ? [row[which].map(({ text }) => text).join("")] : []));

describe("compareTexts", () => {
  it("marks the words that changed", () => {
    const rows = compareTexts("a\nvalor: 100 reais\nz", "a\nvalor: 900 reais\nz");
    expect(rows?.map(({ isChanged }) => isChanged)).toEqual([false, true, false]);
    expect(rows?.[1]?.left).toEqual([
      { text: "valor: ", isChanged: false },
      { text: "100", isChanged: true },
      { text: " reais", isChanged: false },
    ]);
  });

  it("leaves a space for a line that only one has", () => {
    const rows = compareTexts("a\nb\nc", "a\nc");
    expect(rows).toHaveLength(3);
    expect(rows?.[1]).toMatchObject({ right: null, isChanged: true });
  });

  it("never loses or invents a line", async () => {
    const text = fc.array(fc.constantFrom("a", "b", "c d", "")).map((lines) => lines.join("\n"));
    await fc.assert(
      fc.property(text, text, (one, other) => {
        const rows = compareTexts(one, other);
        expect(side(rows, "left").join("\n")).toBe(one);
        expect(side(rows, "right").join("\n")).toBe(other);
        expect(rows?.every(({ isChanged }) => !isChanged)).toBe(one === other);
      }),
    );
  });

  it("gives up on what is too much", () => {
    const long = (letter: string) =>
      Array.from({ length: 3000 }, (_, index) => `${letter}${String(index)}`).join("\n");
    expect(compareTexts(long("a"), long("b"))).toBeNull();
    expect(compareTexts(long("a"), `${long("a")}\nx`)).toHaveLength(3001);
  });
});

it("finds the first different byte", () => {
  const bytes = (...all: number[]) => Uint8Array.from(all);
  expect(firstDifference(bytes(1, 2), bytes(1, 2))).toBeNull();
  expect(firstDifference(bytes(1, 2), bytes(1, 3))).toBe(1);
  expect(firstDifference(bytes(1, 2), bytes(1, 2, 3))).toBe(2);
});
