import { between, type Random } from "./random.ts";

export const RINGS = 3;
/** Positions in a full turn. */
export const STEPS = 10;
/** Where the lines leave the center. No turn puts this set over itself, so only one position fits. */
export const STRANDS = [0, 1, 3, 6] as const;

export type Rings = {
  /** How far each disc is from its place, from the inside out. Not reduced to one full turn. */
  turns: number[];
  /** How many positions the lines move while they cross each disc. */
  twists: number[];
};

export const isInPlace = (turn: number) => turn % STEPS === 0;

export const isAligned = (turns: number[]) => turns.every(isInPlace);

/** A disc carries the next one, on its outside, along. */
export const spin = (turns: number[], ring: number, direction: 1 | -1) =>
  turns.map((turn, at) => (at === ring || at === ring + 1 ? turn + direction : turn));

export function newRings(random: Random): Rings {
  const twists = Array.from({ length: RINGS }, () => (random() < 0.5 ? -1 : 1));
  const turns = Array.from({ length: RINGS }, () => between(random, 2, STEPS - 2));
  return { turns, twists };
}
