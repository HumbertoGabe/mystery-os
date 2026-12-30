import { applicationIds } from "./application.ts";

/** Always on the taskbar, since a window hides the shelves. Each has a single window at most. */
export const PINNED = [
  applicationIds.devices,
  applicationIds.mail,
  applicationIds.messages,
  applicationIds.evidence,
  applicationIds.board,
  applicationIds.report,
] as const;

/** Without `windowId`, the application is not open. */
export type TaskbarSlot = { appId: string; windowId?: string };

const isPinned = (appId: string) => (PINNED as readonly string[]).includes(appId);

/** What the taskbar shows, in the order that Alt and a number follow. */
export function taskbarSlots(windows: { id: string; appId: string }[]): TaskbarSlot[] {
  const pinned = PINNED.map((appId) => {
    const window = windows.find((one) => one.appId === appId);
    return { appId, ...(window && { windowId: window.id }) };
  });
  const others = windows
    .filter(({ appId }) => !isPinned(appId))
    .map(({ id, appId }) => ({ appId, windowId: id }));
  return [...pinned, ...others];
}
