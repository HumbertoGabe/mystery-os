import { useRef, useState } from "react";
import type { View } from "../../services/board/geometry.ts";

/** `glide` for a jump the player did not steer, `quick` for steps of the wheel. */
type Motion = "none" | "quick" | "glide";

/**
 * Where the player is looking at. It moves the element directly: drawing every card again for each
 * movement of the mouse would not be smooth on a full board.
 */
export function useView() {
  const worldRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<View>({ x: 0, y: 0, zoom: 1 });
  const [zoom, setZoom] = useState(1);

  const show = (view: View, motion: Motion = "none") => {
    viewRef.current = view;
    setZoom(view.zoom);
    const world = worldRef.current;
    if (!world) return;
    world.dataset.motion = motion;
    world.style.transform = `translate(${String(view.x)}px, ${String(view.y)}px) scale(${String(view.zoom)})`;
  };
  return { worldRef, viewRef, zoom, show };
}
