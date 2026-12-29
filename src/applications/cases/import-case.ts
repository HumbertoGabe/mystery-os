import { notify } from "../../desktop/notifications.tsx";
import { packageLimits } from "../../case-engine/package.ts";
import type { CaseErrorCode } from "../../case-engine/cases.ts";
import { cases } from "../../case-engine/workspace.ts";
import { logError } from "../../services/diagnostics/errors.ts";
import { caseErrorMessages } from "../../shared/errors.ts";

export function reportImportError(code: CaseErrorCode, detail: string, fileName?: string): void {
  // IDs and field paths only, never titles or content.
  console.warn("case import", code, detail);
  logError(code, detail);
  const { title, body } = caseErrorMessages[code];
  notify(title, fileName === undefined ? body : `${fileName}: ${body}`);
}

export type ImportOutcome =
  | { status: "done"; caseId: string }
  | { status: "needsReset"; caseId: string; data: Uint8Array }
  | { status: "failed" };

export async function importData(data: Uint8Array, allowsReset = false): Promise<ImportOutcome> {
  const result = await cases.importPackage(data, { allowsReset });
  if (result.ok) return { status: "done", caseId: result.value };
  if (result.error.code === "RESET_REQUIRED") {
    return { status: "needsReset", caseId: result.error.detail, data };
  }
  reportImportError(result.error.code, result.error.detail);
  return { status: "failed" };
}

export async function importFile(file: File): Promise<ImportOutcome> {
  if (file.size > packageLimits.packedBytes) {
    reportImportError("TOO_LARGE", "packed");
    return { status: "failed" };
  }
  return importData(new Uint8Array(await file.arrayBuffer()));
}
