const DAY_MS = 24 * 60 * 60 * 1000;
const REMIND_AFTER_DAYS = 7;

type Dates = { lastBackupAt: string | null; lastReminderAt: string | null };

/** `start` begins the count without bothering the player, who has nothing old to lose yet. */
export function backupReminder(
  now: Date,
  { lastBackupAt, lastReminderAt }: Dates,
): "none" | "start" | "remind" {
  const dates = [lastBackupAt, lastReminderAt].flatMap((date) =>
    date === null ? [] : [Date.parse(date)],
  );
  if (dates.length === 0) return "start";
  return now.getTime() - Math.max(...dates) >= REMIND_AFTER_DAYS * DAY_MS ? "remind" : "none";
}
