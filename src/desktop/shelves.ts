export const SHELF_MARGIN = 14;
const MIN_COLUMNS = 3;
const MIN_LINE = 126;
const MAX_LINE = 158;

/** How many shelves the wall takes, so that every icon stays on the screen. Sizes in pixels. */
export function arrangeShelves(
  count: number,
  height: number,
  scale: number,
): { columns: number; lines: number; lineHeight: number } {
  const room = height - 2 * SHELF_MARGIN;
  const most = Math.max(1, Math.floor(room / (MIN_LINE * scale)));
  const columns = Math.max(MIN_COLUMNS, Math.ceil(count / most));
  const lines = Math.max(1, Math.ceil(count / columns));
  const lineHeight = Math.min(MAX_LINE * scale, Math.max(MIN_LINE * scale, room / lines));
  return { columns, lines, lineHeight: Math.floor(lineHeight) };
}
