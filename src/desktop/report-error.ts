import type { VfsErrorCode } from "../services/vfs/types.ts";
import { describeError, logError } from "../services/diagnostics/errors.ts";
import { errorMessages, vfsErrorMessages } from "../shared/errors.ts";
import { notify } from "./notifications.tsx";

export function reportVfsError({ code }: { code: VfsErrorCode }): void {
  logError(code);
  const { title, body } = vfsErrorMessages[code];
  notify(title, body);
}

let hasReportedStorage = false;

/** Once per page load: every open window would repeat the same failure. */
export function reportStorageFailure(error: unknown): void {
  // The error type only: messages could carry case content.
  console.error("storage", error instanceof Error ? error.name : "unknown");
  logError("STORAGE", describeError(error));
  if (hasReportedStorage) return;
  hasReportedStorage = true;
  notify(errorMessages.storageUnavailable.title, errorMessages.storageUnavailable.body);
}
