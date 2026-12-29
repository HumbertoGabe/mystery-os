import { useLayoutEffect, type RefObject } from "react";

const wantsMotion = () => matchMedia("(prefers-reduced-motion: no-preference)").matches;

/** What a copy of the element does not bring along. */
function copyState(from: Element, to: Element): void {
  const originals = from.querySelectorAll("*");
  const copies = to.querySelectorAll("*");
  originals.forEach((original, index) => {
    const copy = copies[index];
    if (!copy) return;
    if (original.scrollTop > 0) copy.scrollTop = original.scrollTop;
    if (original instanceof HTMLTextAreaElement && copy instanceof HTMLTextAreaElement) {
      copy.value = original.value;
    }
  });
}

/**
 * Shows an element going away. The element itself leaves at once: only a picture of it, which
 * nothing can click, takes its time.
 */
function animateLeaving(element: HTMLElement, name: string): void {
  const { left, top, width, height } = element.getBoundingClientRect();
  if (width === 0 || !wantsMotion()) return;
  const picture = element.cloneNode(true) as HTMLElement;
  picture.inert = true;
  picture.setAttribute("aria-hidden", "true");
  picture.removeAttribute("aria-label");
  Object.assign(picture.style, {
    position: "fixed",
    margin: "0",
    left: `${String(left)}px`,
    top: `${String(top)}px`,
    width: `${String(width)}px`,
    height: `${String(height)}px`,
  });
  picture.classList.add("leaving", name);
  (element.parentElement ?? document.body).append(picture);
  copyState(element, picture);
  const remove = () => {
    picture.remove();
  };
  picture.addEventListener("animationend", (event) => {
    if (event.target === picture) remove();
  });
  // In case the animation never runs, such as in a hidden tab.
  setTimeout(remove, 600);
}

/** `isGone` tells a real goodbye from React running the effect again. */
export function useLeaving(
  ref: RefObject<HTMLElement | null>,
  name: string,
  isGone: () => boolean,
): void {
  useLayoutEffect(() => {
    const element = ref.current;
    return () => {
      if (element && isGone()) animateLeaving(element, name);
    };
    // Only mounting and unmounting matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
