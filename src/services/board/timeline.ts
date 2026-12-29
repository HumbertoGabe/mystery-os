import { localTime } from "../clock/local-time.ts";
import type { TimelineEvent } from "./board.ts";

type When = Pick<TimelineEvent, "date" | "time" | "timeZone">;

/** Null for a time that a change of the clocks skipped or repeated, or for a broken date. */
export function instantOf({ date, time = "00:00", timeZone }: When): number | null {
  try {
    return Date.parse(localTime(`${date} ${time}`, timeZone));
  } catch {
    return null;
  }
}

export type PlacedEvent = {
  event: TimelineEvent;
  instant: number;
  /** Since the event before, if both have a time. */
  gap?: number;
};

/** In the order in which things happened, even if the clocks were in different zones. */
export function sortEvents(events: TimelineEvent[]): PlacedEvent[] {
  const placed = events
    .map((event) => ({ event, instant: instantOf(event) ?? Date.parse(`${event.date}T00:00:00Z`) }))
    .sort((a, b) => a.instant - b.instant);
  return placed.map((one, index) => {
    const before = placed[index - 1];
    const hasTimes = before?.event.time !== undefined && one.event.time !== undefined;
    return hasTimes ? { ...one, gap: one.instant - before.instant } : one;
  });
}

export function describeGap(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes === 0) return "no mesmo minuto";
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const rest = minutes % 60;
  if (days > 0) {
    const text = `${String(days)} ${days === 1 ? "dia" : "dias"}`;
    return `${text}${hours > 0 ? ` e ${String(hours)} h` : ""} depois`;
  }
  const parts = [
    ...(hours > 0 ? [`${String(hours)} h`] : []),
    ...(rest > 0 ? [`${String(rest)} min`] : []),
  ];
  return `${parts.join(" ")} depois`;
}
