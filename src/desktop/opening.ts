import type { MouseEvent } from "react";
import { usePreferences } from "./preferences.ts";

/** How long after an opening the second click of a double click may still come. */
const SECOND_CLICK_MS = 500;
const SAME_PLACE = 6;
let opened = { at: -Infinity, x: 0, y: 0 };

/**
 * Opens with the clicks that the player chose. Ctrl and a click only select, and so does any click
 * when `onOpen` is for later.
 */
export function useOpening() {
  const isSingle = usePreferences((state) => state.opensWith === "single");
  return (onOpen: () => void, onSelect?: () => void) => ({
    onClick: (event: MouseEvent) => {
      onSelect?.();
      // Zero clicks means the keyboard or a screen reader activated it.
      const isActivation = event.detail === 0 && !onSelect;
      if (!isActivation && (!isSingle || event.ctrlKey || event.detail > 1)) return;
      opened = { at: performance.now(), x: event.clientX, y: event.clientY };
      onOpen();
    },
    onDoubleClick: () => {
      if (!isSingle) onOpen();
    },
  });
}

/**
 * Whoever is used to double clicks would hit whatever has just opened under the pointer. Call once.
 * Returns the function that stops it.
 */
export function guardSecondClicks(): () => void {
  let isGuarding = false;
  const guard = (event: globalThis.MouseEvent) => {
    if (event.type === "pointerdown") {
      // Only the first press after an opening can be the second of a double click.
      const isSoon = performance.now() - opened.at < SECOND_CLICK_MS;
      const distance = Math.hypot(event.clientX - opened.x, event.clientY - opened.y);
      isGuarding = isSoon && distance < SAME_PLACE;
      opened.at = -Infinity;
    }
    // Zero clicks means the keyboard or a screen reader.
    if (!isGuarding || (event.type === "click" && event.detail === 0)) return;
    // Left alone, the press would take the focus away from what has just opened.
    event.stopPropagation();
    event.preventDefault();
  };
  document.addEventListener("pointerdown", guard, true);
  document.addEventListener("click", guard, true);
  document.addEventListener("dblclick", guard, true);
  return () => {
    document.removeEventListener("pointerdown", guard, true);
    document.removeEventListener("click", guard, true);
    document.removeEventListener("dblclick", guard, true);
  };
}
