import * as fc from "fast-check";
import { expect, it } from "vitest";
import { angleAt, isInZone, newLock, PINS, press } from "./lock.ts";
import { seeded } from "./seeded.test-helper.ts";

/** When the needle is at the middle of the zone, after `now`. */
function middle(lock: ReturnType<typeof newLock>, now: number): number {
  for (let ms = now; ms < now + 10_000; ms += 4) {
    const past = (((angleAt(lock, ms) - lock.zoneStart) % 360) + 360) % 360;
    if (Math.abs(past - lock.zoneSize / 2) < 2) return ms;
  }
  throw new Error("never there");
}

it("opens with one good press for each pin", async () => {
  await fc.assert(
    fc.property(fc.integer(), (seed) => {
      const random = seeded(seed);
      let lock = newLock(random, 0);
      let now = 0;
      for (let pin = 1; pin <= PINS; pin += 1) {
        now = middle(lock, now);
        lock = press(lock, now, random);
        expect(lock.open).toBe(pin);
      }
    }),
  );
});

it("gives time to react before the needle first reaches the zone", async () => {
  await fc.assert(
    fc.property(fc.integer(), (seed) => {
      const random = seeded(seed);
      let lock = newLock(random, 0);
      let now = 0;
      for (let pin = 0; pin < PINS; pin += 1) {
        for (let ms = 0; ms < 400; ms += 20) expect(isInZone(lock, now + ms)).toBe(false);
        now = middle(lock, now);
        lock = press(lock, now, random);
      }
    }),
  );
});

it("a miss gives back one pin, and never more than there are", () => {
  const random = seeded(1);
  const start = newLock(random, 0);
  expect(press(start, 0, random)).toMatchObject({ open: 0, misses: 1 });
  const now = middle(start, 0);
  const one = press(start, now, random);
  expect(press(one, now, random)).toMatchObject({ open: 0, misses: 1 });
});
