import * as fc from "fast-check";
import { expect, it } from "vitest";
import { seeded } from "./seeded.test-helper.ts";
import { COLUMNS, isLinked, newWires, poweredBy, ROWS, turn, turned } from "./wires.ts";

it("turns a piece clockwise, and back to the start in four turns", async () => {
  expect(turned(1)).toBe(2);
  expect(turned(8)).toBe(1);
  await fc.assert(
    fc.property(fc.integer({ min: 1, max: 15 }), (sides) => {
      expect(turned(turned(turned(turned(sides))))).toBe(sides);
    }),
  );
});

it("always starts unsolved, and turning the pieces of the route solves it", async () => {
  await fc.assert(
    fc.property(fc.integer(), (seed) => {
      const { board, route } = newWires(seeded(seed));
      expect(board.pieces).toHaveLength(COLUMNS * ROWS);
      expect(isLinked(board)).toBe(false);
      let solved = board;
      for (const { index, sides } of route) {
        for (let turns = 0; turns < 4 && solved.pieces[index] !== sides; turns += 1) {
          solved = turn(solved, index);
        }
      }
      expect(isLinked(solved)).toBe(true);
      expect(route.length).toBeGreaterThanOrEqual(7);
      expect(route.length).toBeLessThanOrEqual(12);
    }),
  );
});

it("lights only what touches the start on both sides", () => {
  const pieces = Array.from({ length: COLUMNS * ROWS }, () => 5);
  pieces[0] = 10;
  // The second piece is vertical, so the light stops at the first.
  expect([...poweredBy({ pieces, startRow: 0, endRow: 0 })]).toEqual([0]);
  pieces[1] = 10;
  expect([...poweredBy({ pieces, startRow: 0, endRow: 0 })]).toEqual([0, 1]);
  expect([...poweredBy({ pieces, startRow: 1, endRow: 0 })]).toEqual([]);
});
