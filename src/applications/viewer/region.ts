export type Box = { left: number; top: number; width: number; height: number };
export type Region = { x: number; y: number; width: number; height: number };

/** The part of an image that a window shows, in pixels of the image. Null when none is. */
export function visibleRegion(
  image: Box,
  view: Box,
  natural: { width: number; height: number },
): Region | null {
  const left = Math.max(image.left, view.left);
  const top = Math.max(image.top, view.top);
  const right = Math.min(image.left + image.width, view.left + view.width);
  const bottom = Math.min(image.top + image.height, view.top + view.height);
  if (right <= left || bottom <= top) return null;
  const scaleX = natural.width / image.width;
  const scaleY = natural.height / image.height;
  return {
    x: (left - image.left) * scaleX,
    y: (top - image.top) * scaleY,
    width: (right - left) * scaleX,
    height: (bottom - top) * scaleY,
  };
}
