import * as fc from "fast-check";
import { expect, it } from "vitest";
import { isAligned, isInPlace, newRings, RINGS, spin, STEPS, STRANDS } from "./rings.ts";
import { seeded } from "./seeded.test-helper.ts";

it("starts with every disc out of place", async () => {
  await fc.assert(
    fc.property(fc.integer(), (seed) => {
      const { turns, twists } = newRings(seeded(seed));
      expect(turns).toHaveLength(RINGS);
      expect(twists).toHaveLength(RINGS);
      expect(turns.some((turn) => isInPlace(turn))).toBe(false);
    }),
  );
});

it("is solved from the inside out, in at most half a turn for each disc", async () => {
  await fc.assert(
    fc.property(fc.integer(), (seed) => {
      let { turns } = newRings(seeded(seed));
      for (let ring = 0; ring < RINGS; ring += 1) {
        const off = (((turns[ring] ?? 0) % STEPS) + STEPS) % STEPS;
        const direction = off > STEPS / 2 ? 1 : -1;
        for (let step = 0; step < Math.min(off, STEPS - off); step += 1) {
          turns = spin(turns, ring, direction);
        }
      }
      expect(isAligned(turns)).toBe(true);
    }),
  );
});

it("carries the next disc along", () => {
  expect(spin([0, 0, 0], 0, 1)).toEqual([1, 1, 0]);
  expect(spin([0, 0, 0], 2, -1)).toEqual([0, 0, -1]);
});

it("the lines meet in one position only", () => {
  const here = new Set<number>(STRANDS);
  for (let step = 1; step < STEPS; step += 1) {
    expect(STRANDS.every((strand) => here.has((strand + step) % STEPS))).toBe(false);
  }
});
