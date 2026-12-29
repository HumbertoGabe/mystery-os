const DAY = 24 * 60 * 60 * 1000;

const wallClock = (instant: number, timeZone: string) =>
  new Date(instant).toLocaleString("sv-SE", { timeZone });

/**
 * The instant when a clock in that zone showed `wall`, as the package stores it. Write the times of a
 * case as its people saw them: `localTime("2026-03-01 14:30", "America/Manaus")`.
 */
export function localTime(wall: string, timeZone: string): string {
  const full = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(wall) ? `${wall}:00` : wall;
  const asUtc = Date.parse(`${full.replace(" ", "T")}Z`);
  if (Number.isNaN(asUtc) || wallClock(asUtc, "UTC") !== full) {
    throw new Error(`Not a time: ${wall}. Write it as 2026-03-01 14:30`);
  }
  // The offsets before and after any change of the clocks nearby.
  const instants = [asUtc - DAY, asUtc + DAY].map((near) => {
    const offset = Date.parse(`${wallClock(near, timeZone).replace(" ", "T")}Z`) - near;
    return asUtc - offset;
  });
  const matches = [...new Set(instants)].filter((instant) => wallClock(instant, timeZone) === full);
  const [match] = matches;
  if (match === undefined) throw new Error(`${wall} never happened in ${timeZone}`);
  if (matches.length > 1) throw new Error(`${wall} happened twice in ${timeZone}`);
  return new Date(match).toISOString().replace(".000Z", "Z");
}
