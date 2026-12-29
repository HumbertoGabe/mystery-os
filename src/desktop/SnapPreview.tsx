import { create } from "zustand";
import { useDesktop } from "./store.ts";
import type { Side } from "./window-manager.ts";

type Target = Side | "maximized";

const usePreview = create<{ target: Target | null }>()(() => ({ target: null }));

export function previewSnap(target: Target | null): void {
  if (usePreview.getState().target !== target) usePreview.setState({ target });
}

const places: Record<Target, string> = {
  left: "right-1/2 left-0",
  right: "right-0 left-1/2",
  maximized: "inset-x-0",
};

/** Where the window being dragged goes if it is released now. */
export function SnapPreview() {
  const target = usePreview((state) => state.target);
  const layers = useDesktop((state) => state.stack.length);
  if (!target) return null;
  return (
    <div
      data-testid="snap-preview"
      aria-hidden="true"
      style={{ zIndex: layers }}
      className={`snap-preview pointer-events-none absolute inset-y-0 p-2 ${places[target]}`}
    >
      <div className="size-full rounded-2xl border-3 border-frame bg-frame/25" />
    </div>
  );
}
