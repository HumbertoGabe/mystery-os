import { expect, it } from "vitest";
import type { TimelineEvent } from "./board.ts";
import { describeGap, instantOf, sortEvents } from "./timeline.ts";

const event = (id: string, date: string, time?: string, timeZone = "America/Sao_Paulo") =>
  ({ id, date, timeZone, text: "", cardIds: [], ...(time && { time }) }) satisfies TimelineEvent;

it("sorts by the real moment, not by what the clocks showed", () => {
  const events = [
    event("later", "2026-03-01", "14:20"),
    // One hour behind: 13:50 there is 14:50 here.
    event("last", "2026-03-01", "13:50", "America/Manaus"),
    event("day", "2026-03-01"),
    event("before", "2026-02-28", "23:59"),
  ];
  expect(sortEvents(events).map(({ event: { id } }) => id)).toEqual([
    "before",
    "day",
    "later",
    "last",
  ]);
});

it("keeps an event whose time never existed, at the start of its day", () => {
  const odd = event("odd", "2026-03-08", "02:30", "America/New_York");
  expect(instantOf(odd)).toBeNull();
  const sorted = sortEvents([event("next", "2026-03-09", "10:00"), odd]);
  expect(sorted.map(({ event: { id } }) => id)).toEqual(["odd", "next"]);
});

it.each([
  [0, "no mesmo minuto"],
  [60_000, "1 min depois"],
  [59 * 60_000, "59 min depois"],
  [60 * 60_000, "1 h depois"],
  [200 * 60_000, "3 h 20 min depois"],
  [26 * 3_600_000, "1 dia e 2 h depois"],
  [72 * 3_600_000, "3 dias depois"],
])("says %i ms as %s", (gap, text) => {
  expect(describeGap(gap)).toBe(text);
});
