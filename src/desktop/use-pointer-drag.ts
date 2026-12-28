import { useRef, type PointerEvent } from "react";
import type { Point } from "./window-manager.ts";

/**
 * Follows the pointer until it is released, even outside the element.
 * `begin` runs on press and returns the handler for each move, or null to ignore the press.
 */
export function usePointerDrag(
  begin: (event: PointerEvent) => ((delta: Point) => void) | null,
) {
  const drag = useRef<{ origin: Point; onMove: (delta: Point) => void } | null>(null);
  const end = () => {
    drag.current = null;
  };
  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.button !== 0) return;
      const onMove = begin(event);
      if (!onMove) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { origin: { x: event.clientX, y: event.clientY }, onMove };
    },
    onPointerMove: (event: PointerEvent) => {
      if (!drag.current) return;
      const { origin, onMove } = drag.current;
      onMove({ x: event.clientX - origin.x, y: event.clientY - origin.y });
    },
    onPointerUp: end,
    onLostPointerCapture: end,
  };
}
