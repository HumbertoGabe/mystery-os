export type LoggedError = { at: string; code: string; detail: string };

const KEY = "mystery-os.errors";
const KEPT = 50;

/** Local storage, because the database may be what is failing. */
export function loggedErrors(): LoggedError[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(stored) ? (stored as LoggedError[]) : [];
  } catch {
    return [];
  }
}

/** `code` and `detail` must have no case content: IDs, error types and code positions only. */
export function logError(code: string, detail = ""): void {
  try {
    const next = [...loggedErrors(), { at: new Date().toISOString(), code, detail }];
    localStorage.setItem(KEY, JSON.stringify(next.slice(-KEPT)));
  } catch {
    // Nothing else can be done about an error in the error log.
  }
}

/** The type and where it happened. The message stays out: it could quote a file. */
export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return "unknown";
  const places = (error.stack ?? "").match(/[\w-]+\.(?:js|tsx?)(?:\?[^:)\s]*)?:\d+:\d+/g) ?? [];
  return [error.name, ...places.slice(0, 4)].join(" ");
}

export function watchErrors(): void {
  window.addEventListener("error", ({ error }) => {
    logError("UNCAUGHT", describeError(error));
  });
  window.addEventListener("unhandledrejection", ({ reason }) => {
    logError("UNHANDLED", describeError(reason));
  });
}
