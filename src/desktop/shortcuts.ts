import { useDesktop } from "./store.ts";
import { taskbarSlots } from "./taskbar-order.ts";

/** Combinations that browsers leave free. Returns the function that stops listening. */
export function listenToShortcuts(onToggleStart: () => void): () => void {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.shiftKey || event.metaKey) return;
    if (event.ctrlKey && !event.altKey && event.code === "Space") {
      event.preventDefault();
      onToggleStart();
      return;
    }
    // With Ctrl it would be AltGr, which types characters.
    const digit = event.altKey && !event.ctrlKey ? /^Digit([1-9])$/.exec(event.code)?.[1] : undefined;
    if (digit === undefined) return;
    event.preventDefault();
    const { windows, focusedId, open, focus, minimize } = useDesktop.getState();
    const slot = taskbarSlots(Object.values(windows))[Number(digit) - 1];
    if (!slot) return;
    if (slot.windowId === undefined) open(slot.appId);
    else if (slot.windowId === focusedId) minimize(slot.windowId);
    else focus(slot.windowId);
  };
  document.addEventListener("keydown", onKeyDown);
  return () => {
    document.removeEventListener("keydown", onKeyDown);
  };
}
