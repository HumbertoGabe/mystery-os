import { useEffect, type RefObject } from "react";

/** Closes something that floats when the player goes elsewhere. The trigger handles its own clicks. */
export function useDismiss(
  ref: RefObject<HTMLElement | null>,
  onClose: () => void,
  isTrigger: (target: Element) => boolean,
): void {
  useEffect(() => {
    const closeOutside = ({ target }: PointerEvent) => {
      if (!(target instanceof Element)) return;
      if (ref.current?.contains(target) || isTrigger(target)) return;
      onClose();
    };
    document.addEventListener("pointerdown", closeOutside, true);
    window.addEventListener("blur", onClose);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("pointerdown", closeOutside, true);
      window.removeEventListener("blur", onClose);
      window.removeEventListener("resize", onClose);
    };
  }, [ref, onClose, isTrigger]);
}
