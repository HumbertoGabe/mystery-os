import { z } from "zod";
import { emptyWindowManager, type WindowManagerState } from "./window-manager.ts";

const bounds = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
});

const windowState = z.object({
  id: z.string(),
  appId: z.string(),
  title: z.string(),
  bounds,
  restoreBounds: bounds.exactOptional(),
  mode: z.enum(["normal", "maximized", "left", "right"]),
  isMinimized: z.boolean(),
  params: z.record(z.string(), z.string()).exactOptional(),
});

const windowsSchema = z.object({
  windows: z.record(z.string(), windowState),
  stack: z.array(z.string()),
  focusedId: z.string().nullable(),
  drafts: z.record(z.string(), z.string()),
  // Missing in sessions from before windows could share the screen.
  split: z.number().min(0).max(1).default(emptyWindowManager.split),
});
const sessionSchema = windowsSchema.extend({
  parked: z.record(z.string(), windowsSchema).default({}),
});

/** Windows plus the unsaved text typed in each one, by window ID. */
export type OpenWindows = WindowManagerState & { drafts: Record<string, string> };

export type DesktopSession = OpenWindows & {
  /** The windows of the cases that are not open, by case. */
  parked: Record<string, OpenWindows>;
};

export function serializeSession(session: DesktopSession): string {
  const { windows, stack, focusedId, drafts, split, parked } = session;
  return JSON.stringify({ windows, stack, focusedId, drafts, split, parked });
}

function only(session: OpenWindows, isKept: (appId: string) => boolean): OpenWindows {
  const windows = Object.fromEntries(
    Object.entries(session.windows).filter(([, { appId }]) => isKept(appId)),
  );
  const has = (id: string) => windows[id] !== undefined;
  const { focusedId } = session;
  return {
    windows,
    split: session.split,
    stack: session.stack.filter(has),
    focusedId: focusedId !== null && has(focusedId) ? focusedId : null,
    drafts: Object.fromEntries(Object.entries(session.drafts).filter(([id]) => has(id))),
  };
}

const without = <T>(record: Record<string, T>, key: string): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([other]) => other !== key));

/**
 * Puts away the windows of one case and brings back those of another. `stays` tells which
 * applications belong to no case. Null when no case was open.
 */
export function changeCase(
  session: DesktopSession,
  from: string | null,
  to: string,
  stays: (appId: string) => boolean,
): DesktopSession {
  const returning = session.parked[to];
  if (from === to || (from === null && !returning)) return session;
  const fixed = only(session, stays);
  const parked = without(session.parked, to);
  if (from !== null) parked[from] = only(session, (appId) => !stays(appId));
  return {
    windows: { ...returning?.windows, ...fixed.windows },
    stack: [...(returning?.stack ?? []), ...fixed.stack],
    focusedId: fixed.focusedId,
    split: returning?.split ?? emptyWindowManager.split,
    drafts: { ...returning?.drafts, ...fixed.drafts },
    parked,
  };
}

/** After a reset, what the windows of the case showed does not exist anymore. */
export function forgetCase(
  session: DesktopSession,
  caseId: string,
  isOpen: boolean,
  stays: (appId: string) => boolean,
): DesktopSession {
  const parked = without(session.parked, caseId);
  return { ...(isOpen ? only(session, stays) : session), parked };
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Never throws: a damaged session must not keep the desktop from opening. */
export function parseSession(
  text: string | null,
  knownAppIds: ReadonlySet<string>,
): DesktopSession {
  const parsed = sessionSchema.safeParse(text === null ? null : parseJson(text));
  if (!parsed.success) return { ...emptyWindowManager, drafts: {}, parked: {} };
  return {
    ...repair(parsed.data, knownAppIds),
    parked: Object.fromEntries(
      Object.entries(parsed.data.parked).map(([id, windows]) => [id, repair(windows, knownAppIds)]),
    ),
  };
}

function repair(data: OpenWindows, knownAppIds: ReadonlySet<string>): OpenWindows {
  const windows = Object.fromEntries(
    Object.entries(data.windows).filter(([, window]) => knownAppIds.has(window.appId)),
  );
  const ids = Object.keys(windows);
  const ordered = [...new Set(data.stack)].filter((id) => ids.includes(id));
  const { focusedId } = data;
  return {
    windows,
    split: data.split,
    stack: [...ids.filter((id) => !ordered.includes(id)), ...ordered],
    focusedId: focusedId !== null && windows[focusedId]?.isMinimized === false ? focusedId : null,
    drafts: Object.fromEntries(Object.entries(data.drafts).filter(([id]) => ids.includes(id))),
  };
}
