import { openProgress, type TimeSource } from "../services/evidence/log.ts";
import type { MapPin, MysteryDatabase } from "../storage/database.ts";
import type { CaseMap } from "./schemas.ts";

export const MAX_PINS = 50;

export interface Maps {
  read(caseId: string): Promise<{ map: CaseMap; pins: MapPin[] } | null>;
  /** Adds a pin, or changes the one with the same ID. */
  savePin(caseId: string, pin: MapPin): Promise<void>;
  removePin(caseId: string, pinId: string): Promise<void>;
}

export function createMaps(db: MysteryDatabase, clock: TimeSource): Maps {
  const change = (caseId: string, work: (pins: MapPin[]) => MapPin[]) =>
    db.transaction("rw", db.tables, async () => {
      const progress = await openProgress(db, clock, caseId);
      if (typeof progress === "string") return;
      progress.mapPins = work(progress.mapPins ?? []).slice(-MAX_PINS);
      await db.progress.put(progress);
    });

  return {
    read: (caseId) =>
      db.transaction("r", db.cases, db.progress, async () => {
        const map = (await db.cases.get(caseId))?.content.map;
        const progress = await db.progress.get(caseId);
        return map ? { map, pins: progress?.mapPins ?? [] } : null;
      }),
    savePin: (caseId, pin) =>
      change(caseId, (pins) =>
        pins.some(({ id }) => id === pin.id)
          ? pins.map((one) => (one.id === pin.id ? pin : one))
          : [...pins, pin],
      ),
    removePin: (caseId, pinId) => change(caseId, (pins) => pins.filter(({ id }) => id !== pinId)),
  };
}
