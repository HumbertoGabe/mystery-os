import { expect, it } from "vitest";
import { backupReminder } from "./backup-reminder.ts";

const now = new Date("2026-05-20T12:00:00Z");
const day = (date: number) => `2026-05-${String(date).padStart(2, "0")}T12:00:00Z`;

it.each([
  [null, null, "start"],
  [null, day(19), "none"],
  [null, day(13), "remind"],
  [day(1), null, "remind"],
  [day(18), day(1), "none"],
  // Already reminded this week.
  [day(1), day(16), "none"],
] as const)("backup at %s, reminder at %s: %s", (lastBackupAt, lastReminderAt, expected) => {
  expect(backupReminder(now, { lastBackupAt, lastReminderAt })).toBe(expected);
});
