import { useRef, type PointerEvent } from "react";
import type { Point } from "./window-manager.ts";

export type Drag = {
  /** `delta` since the press, and where the pointer is. */
  onMove: (delta: Point, pointer: Point) => void;
  /** Released. Not called when the browser cancels the drag. */
  onDrop?: () => void;
  onEnd?: () => void;
};

/**
 * Follows the pointer until it is released, even outside the element.
 * `begin` runs on press and returns what each move does, or null to ignore the press.
 */
export function usePointerDrag(begin: (event: PointerEvent) => Drag | null) {
  const current = useRef<{ origin: Point; drag: Drag } | null>(null);
  const end = (isDropped: boolean) => {
    const ended = current.current;
    if (!ended) return;
    current.current = null;
    // Windows follow the pointer at once, without the animation of other moves.
    delete document.documentElement.dataset.dragging;
    if (isDropped) ended.drag.onDrop?.();
    ended.drag.onEnd?.();
  };
  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.button !== 0) return;
      const drag = begin(event);
      if (!drag) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      current.current = { origin: { x: event.clientX, y: event.clientY }, drag };
    },
    onPointerMove: (event: PointerEvent) => {
      if (!current.current) return;
      const { origin, drag } = current.current;
      document.documentElement.dataset.dragging = "yes";
      const pointer = { x: event.clientX, y: event.clientY };
      drag.onMove({ x: pointer.x - origin.x, y: pointer.y - origin.y }, pointer);
    },
    onPointerUp: () => {
      end(true);
    },
    onLostPointerCapture: () => {
      end(false);
    },
  };
}
