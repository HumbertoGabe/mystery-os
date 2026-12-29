import { between, type Random } from "./random.ts";

export const PINS = 3;
/** Each pin has a smaller zone and a faster needle, in degrees and degrees per second. */
const levels = [
  { zoneSize: 58, speed: 150 },
  { zoneSize: 48, speed: 185 },
  { zoneSize: 40, speed: 215 },
];

export type Lock = {
  open: number;
  misses: number;
  /** Degrees, clockwise from the top. */
  zoneStart: number;
  zoneSize: number;
  /** Degrees per second. Negative goes the other way. */
  speed: number;
  needleStart: number;
  startedAt: number;
};

const wrap = (degrees: number) => ((degrees % 360) + 360) % 360;

export const angleAt = ({ needleStart, speed, startedAt }: Lock, now: number) =>
  wrap(needleStart + (speed * (now - startedAt)) / 1000);

export const isInZone = (lock: Lock, now: number) =>
  wrap(angleAt(lock, now) - lock.zoneStart) <= lock.zoneSize;

function prepare(random: Random, now: number, needle: number, open: number, misses: number): Lock {
  const { zoneSize, speed } = levels[Math.min(open, levels.length - 1)] ?? {
    zoneSize: 58,
    speed: 150,
  };
  const direction = open % 2 === 0 ? 1 : -1;
  // Far enough ahead of the needle to be seen before it arrives.
  const ahead = between(random, 120, 230);
  const zoneStart = direction === 1 ? needle + ahead : needle - ahead - zoneSize;
  return {
    open,
    misses,
    zoneStart: wrap(zoneStart),
    zoneSize,
    speed: speed * direction,
    needleStart: needle,
    startedAt: now,
  };
}

export const newLock = (random: Random, now: number) => prepare(random, now, 0, 0, 0);

/** In the zone opens a pin. Outside it closes the last one. */
export function press(lock: Lock, now: number, random: Random): Lock {
  const isHit = isInZone(lock, now);
  const open = isHit ? lock.open + 1 : Math.max(0, lock.open - 1);
  return prepare(random, now, angleAt(lock, now), open, lock.misses + (isHit ? 0 : 1));
}
