import { packageLimits } from "../../case-engine/package.ts";
import { cases } from "../../case-engine/workspace.ts";
import { applicationIds } from "../../desktop/application.ts";
import { notify } from "../../desktop/notifications.tsx";
import { reportStorageFailure } from "../../desktop/report-error.ts";
import { useDesktop } from "../../desktop/store.ts";
import { reportImportError } from "./import-case.ts";

const FOLDER = "/casos/";
const STORAGE_KEY = "mystery-os.case-folder";

type CaseFile = { name: string; stamp: string };

/** Case ID by file, so that a file is read again only if it changed or its case is gone. */
function readKnown(): Record<string, string> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    return typeof value === "object" && value !== null ? (value as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/** Explained once each time the game opens. */
const failed = new Set<string>();

const keyOf = ({ name, stamp }: CaseFile) => `${name}|${stamp}`;

async function install(file: CaseFile): Promise<string | null> {
  const response = await fetch(FOLDER + encodeURIComponent(file.name));
  // Removed or renamed since the list was made.
  if (!response.ok) return null;
  const data = new Uint8Array(await response.arrayBuffer());
  if (data.length > packageLimits.packedBytes) {
    failed.add(keyOf(file));
    reportImportError("TOO_LARGE", "packed", file.name);
    return null;
  }
  const result = await cases.importPackage(data, { onlyIfNewer: true });
  if (result.ok) {
    const installed = (await cases.list()).find(({ id }) => id === result.value);
    notify("Caso na Central de casos", installed?.title ?? "", {
      onOpen: () => {
        useDesktop.getState().showIn(applicationIds.cases, { caseId: result.value });
      },
    });
    return result.value;
  }
  const { code, detail } = result.error;
  if (code === "ALREADY_INSTALLED") return detail;
  failed.add(keyOf(file));
  reportImportError(code, detail, file.name);
  return null;
}

async function sync(): Promise<void> {
  let files: CaseFile[];
  try {
    const response = await fetch(FOLDER);
    if (!response.ok) return;
    files = (await response.json()) as CaseFile[];
  } catch {
    // The window of the game was closed, and the page remains. Everything else still works.
    return;
  }
  const known = readKnown();
  const installed = new Set((await cases.list()).map(({ id }) => id));
  const next: Record<string, string> = {};
  for (const file of files) {
    const key = keyOf(file);
    const before = known[key];
    const caseId =
      before !== undefined && installed.has(before)
        ? before
        : failed.has(key)
          ? null
          : await install(file);
    if (caseId !== null) next[key] = caseId;
  }
  if (JSON.stringify(next) === JSON.stringify(known)) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Without the list, the files are only read again next time.
  }
}

let running: Promise<void> | null = null;

/** Installs what the player put in the folder, now and each time the game is seen again. */
export function watchCaseFolder(): void {
  const check = () => {
    if (document.hidden || running) return;
    running = sync()
      .catch(reportStorageFailure)
      .finally(() => {
        running = null;
      });
  };
  window.addEventListener("focus", check);
  document.addEventListener("visibilitychange", check);
  check();
}
