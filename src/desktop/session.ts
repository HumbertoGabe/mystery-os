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
  mode: z.enum(["normal", "maximized"]),
  isMinimized: z.boolean(),
  params: z.record(z.string(), z.string()).exactOptional(),
});

const sessionSchema = z.object({
  windows: z.record(z.string(), windowState),
  stack: z.array(z.string()),
  focusedId: z.string().nullable(),
  drafts: z.record(z.string(), z.string()),
});

/** Open windows plus the unsaved text typed in each one, by window ID. */
export type DesktopSession = WindowManagerState & { drafts: Record<string, string> };

export function serializeSession(session: DesktopSession): string {
  const { windows, stack, focusedId, drafts } = session;
  return JSON.stringify({ windows, stack, focusedId, drafts });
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
  if (!parsed.success) return { ...emptyWindowManager, drafts: {} };

  const windows = Object.fromEntries(
    Object.entries(parsed.data.windows).filter(([, window]) => knownAppIds.has(window.appId)),
  );
  const ids = Object.keys(windows);
  const ordered = [...new Set(parsed.data.stack)].filter((id) => ids.includes(id));
  const { focusedId } = parsed.data;
  return {
    windows,
    stack: [...ids.filter((id) => !ordered.includes(id)), ...ordered],
    focusedId: focusedId !== null && windows[focusedId]?.isMinimized === false ? focusedId : null,
    drafts: Object.fromEntries(
      Object.entries(parsed.data.drafts).filter(([id]) => ids.includes(id)),
    ),
  };
}
