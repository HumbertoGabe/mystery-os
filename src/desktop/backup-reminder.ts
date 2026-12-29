import { applicationIds } from "./application.ts";
import { useDesktop } from "./store.ts";
import { cases } from "../case-engine/workspace.ts";
import { backupReminder } from "../services/settings/backup-reminder.ts";
import { notify } from "./notifications.tsx";
import { setPreferences, usePreferences } from "./preferences.ts";
import { reportStorageFailure } from "./report-error.ts";

/** Call once, when the game opens. Without any case there is little to lose. */
export async function remindOfBackup(): Promise<void> {
  try {
    const list = await cases.list();
    if (!list.some(({ status }) => status !== "new")) return;
  } catch (error) {
    reportStorageFailure(error);
    return;
  }
  const now = new Date();
  const action = backupReminder(now, usePreferences.getState());
  if (action === "none") return;
  setPreferences({ lastReminderAt: now.toISOString() });
  if (action === "remind") {
    notify("Faça um backup", "Já faz dias desde o último. O botão está em Configurações.", {
      onOpen: () => {
        useDesktop.getState().open(applicationIds.settings);
      },
    });
  }
}
