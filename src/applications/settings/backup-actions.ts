import { notify } from "../../desktop/notifications.tsx";
import { setPreferences } from "../../desktop/preferences.ts";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { emptyWindowManager } from "../../desktop/window-manager.ts";
import { investigation } from "../../case-engine/workspace.ts";
import { writeDiagnostics } from "../../services/diagnostics/diagnostics.ts";
import { logError, loggedErrors } from "../../services/diagnostics/errors.ts";
import { database } from "../../services/vfs/workspace.ts";
import { backupErrorMessages } from "../../shared/errors.ts";
import { saveFile, today } from "../../shared/save-file.ts";
import { version } from "../../shared/version.ts";
import { readBackup, restoreBackup, writeBackup, type Backup } from "../../storage/backup.ts";
import { readFolderAgain } from "../cases/case-folder.ts";
import { settleNotes } from "../notepad/autosave.ts";

export async function exportBackup(hasCases: boolean): Promise<void> {
  try {
    await settleNotes();
    await investigation.saveTime();
    const data = await writeBackup(database, { hasCases });
    saveFile(`mystery-os-${today()}.mystery-backup`, data, "application/octet-stream");
    setPreferences({ lastBackupAt: new Date().toISOString() });
    notify("Backup criado", "O arquivo foi para a pasta de downloads do navegador.");
  } catch (error) {
    reportStorageFailure(error);
  }
}

/** Null when the file cannot be used, which the player is told. */
export async function openBackup(file: File): Promise<Backup | null> {
  const read = await readBackup(new Uint8Array(await file.arrayBuffer()), database.verno);
  if (read.ok) return read.value;
  logError(read.error);
  const { title, body } = backupErrorMessages[read.error];
  notify(title, body);
  return null;
}

/** Reloads the page at the end: nothing on the screen is true anymore. */
export async function applyBackup(backup: Backup): Promise<void> {
  try {
    // A note saved later could land on the restored files.
    await settleNotes();
    await restoreBackup(database, backup);
    readFolderAgain();
  } catch (error) {
    reportStorageFailure(error);
    return;
  }
  useDesktop.setState({ ...emptyWindowManager, drafts: {}, parked: {} });
  location.reload();
}

export async function exportDiagnostics(): Promise<void> {
  try {
    const text = await writeDiagnostics(database, {
      gameVersion: version,
      userAgent: navigator.userAgent,
      isPersisted: await navigator.storage.persisted(),
      errors: loggedErrors(),
    });
    saveFile(`mystery-os-diagnostico-${today()}.json`, text, "application/json");
    notify("Diagnóstico criado", "Ele tem só versões, códigos e eventos, sem nada da história.");
  } catch (error) {
    reportStorageFailure(error);
  }
}
