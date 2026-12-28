export const IDLE_LIMIT_MS = 5 * 60 * 1000;

export type InvestigationClock = {
  /** The player did something. */
  activity(): void;
  setVisible(isVisible: boolean): void;
  /** Active time since the last call. */
  take(): number;
};

/** Counts only time with the page visible and used in the last five minutes. */
export function createInvestigationClock(now: () => number): InvestigationClock {
  let countedUntil = now();
  let lastActivity = countedUntil;
  let isVisible = true;
  let total = 0;

  const accrue = () => {
    const time = now();
    if (isVisible) {
      total += Math.max(0, Math.min(time, lastActivity + IDLE_LIMIT_MS) - countedUntil);
    }
    countedUntil = time;
  };

  return {
    activity: () => {
      accrue();
      lastActivity = countedUntil;
    },
    setVisible: (next) => {
      accrue();
      isVisible = next;
      if (next) lastActivity = countedUntil;
    },
    take: () => {
      accrue();
      const taken = total;
      total = 0;
      return taken;
    },
  };
}

/** Such as T+00:42:10. */
export function formatInvestigationTime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const parts = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  return `T+${parts.map((part) => String(part).padStart(2, "0")).join(":")}`;
}
