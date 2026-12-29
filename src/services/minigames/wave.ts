import { between, type Random } from "./random.ts";

export type Wave = { height: number; waves: number; shift: number };

export const LIMITS = {
  height: { min: 2, max: 10 },
  waves: { min: 1, max: 6 },
  /** Sixteenths of a wave. After the last comes the first. */
  shift: { min: 0, max: 15 },
} as const;
const SHIFTS = LIMITS.shift.max + 1;

const shiftGap = (a: Wave, b: Wave) => {
  const gap = Math.abs(a.shift - b.shift);
  return Math.min(gap, SHIFTS - gap);
};

/** From 0 to 100. Each control helps on its own, so that the player can go one by one. */
export function signal(target: Wave, wave: Wave): number {
  const height = Math.abs(target.height - wave.height) / (LIMITS.height.max - LIMITS.height.min);
  const waves = Math.abs(target.waves - wave.waves) / (LIMITS.waves.max - LIMITS.waves.min);
  const shift = shiftGap(target, wave) / (SHIFTS / 2);
  return Math.round(100 * (1 - (height + waves + shift) / 3));
}

/** One step away is too little to see, except in the number of waves. */
export const isTuned = (target: Wave, wave: Wave) =>
  target.waves === wave.waves &&
  Math.abs(target.height - wave.height) <= 1 &&
  shiftGap(target, wave) <= 1;

/** From -1 to 1 at `x`, which goes from 0 to 1. */
export const heightAt = ({ height, waves, shift }: Wave, x: number) =>
  (height / LIMITS.height.max) * Math.sin(2 * Math.PI * (waves * x + shift / SHIFTS));

const anyWave = (random: Random): Wave => ({
  height: between(random, LIMITS.height.min, LIMITS.height.max),
  waves: between(random, LIMITS.waves.min, LIMITS.waves.max),
  shift: between(random, LIMITS.shift.min, LIMITS.shift.max),
});

export function newWave(random: Random): { target: Wave; start: Wave } {
  // One wave alone is hard to tell from a slope.
  const target = { ...anyWave(random), waves: between(random, 2, LIMITS.waves.max) };
  for (;;) {
    const start = anyWave(random);
    const isFar =
      Math.abs(target.height - start.height) >= 3 &&
      Math.abs(target.waves - start.waves) >= 2 &&
      shiftGap(target, start) >= 3;
    if (isFar) return { target, start };
  }
}
