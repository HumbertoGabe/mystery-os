import * as fc from "fast-check";
import { expect, it } from "vitest";
import { seeded } from "./seeded.test-helper.ts";
import { isTuned, LIMITS, newWave, signal } from "./wave.ts";

const controls = ["height", "waves", "shift"] as const;

it("starts far from tuned", async () => {
  await fc.assert(
    fc.property(fc.integer(), (seed) => {
      const { target, start } = newWave(seeded(seed));
      expect(isTuned(target, start)).toBe(false);
      for (const name of controls) {
        for (const wave of [target, start]) {
          expect(wave[name]).toBeGreaterThanOrEqual(LIMITS[name].min);
          expect(wave[name]).toBeLessThanOrEqual(LIMITS[name].max);
        }
      }
      expect(signal(target, target)).toBe(100);
      expect(isTuned(target, target)).toBe(true);
    }),
  );
});

it("following the signal, one control at a time, always solves it", async () => {
  await fc.assert(
    fc.property(fc.integer(), (seed) => {
      const { target, start } = newWave(seeded(seed));
      let wave = start;
      for (const name of controls) {
        const { min, max } = LIMITS[name];
        for (let value = min; value <= max; value += 1) {
          const next = { ...wave, [name]: value };
          if (signal(target, next) > signal(target, wave)) wave = next;
        }
      }
      expect(isTuned(target, wave)).toBe(true);
    }),
  );
});
